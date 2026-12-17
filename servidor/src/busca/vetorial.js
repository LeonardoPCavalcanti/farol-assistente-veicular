// Busca vetorial e fusao com a lexical.
//
// Fala a API de embeddings da OpenAI, que e a mesma do Ollama e do llama.cpp
// em modo servidor: trocar de provedor e configuracao, nao reescrita.
//
// Na medida, o vetorial ganhou da lexical crua, mas perdeu para a lexical com
// o vocabulario escrito a mao. O hibrido empata no top-1 e ganha no top-5,
// que e o que importa: o LLM recebe quatro trechos.

/** Similaridade de cosseno. Os vetores ja chegam normalizados. */
function cosseno(a, b) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

export function criarProvedorEmbeddings({ base, chave, modelo, prefixos = true }) {
  return {
    modelo,
    /**
     * @param {string[]} textos
     * @param {"query"|"passage"} papel
     *   Os modelos da familia e5 exigem o prefixo "query: " ou "passage: ".
     *   Sem ele a qualidade cai bastante, e o erro e silencioso.
     */
    async embutir(textos, papel = "passage") {
      const entrada = prefixos ? textos.map((t) => `${papel}: ${t}`) : textos;
      const r = await fetch(`${base}/embeddings`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...(chave && chave !== "nenhuma" ? { authorization: `Bearer ${chave}` } : {}),
        },
        body: JSON.stringify({ model: modelo, input: entrada }),
      });
      if (!r.ok) throw new Error(`embeddings ${r.status}: ${await r.text()}`);
      const j = await r.json();
      return j.data
        .sort((a, b) => a.index - b.index)
        .map((d) => {
          const v = Float32Array.from(d.embedding);
          let n = 0;
          for (const x of v) n += x * x;
          n = Math.sqrt(n) || 1;
          for (let i = 0; i < v.length; i++) v[i] /= n;
          return v;
        });
    },
  };
}

export class IndiceVetorial {
  /** @param {{vetores: number[][], dim: number, modelo: string}} dados */
  constructor(dados) {
    this.dim = dados.dim;
    this.modelo = dados.modelo;
    this.vetores = dados.vetores.map((v) => Float32Array.from(v));
  }
  buscar(vetorConsulta, k = 5) {
    return this.vetores
      .map((v, indice) => ({ indice, escore: cosseno(v, vetorConsulta) }))
      .sort((a, b) => b.escore - a.escore)
      .slice(0, k);
  }
}

/**
 * Fusao por rank reciproco.
 *
 * Nao tem parametro para ajustar: so olha a POSICAO em cada lista. Somar BM25
 * com cosseno exigiria normalizar duas escalas, e cada normalizacao seria um
 * ajuste ao gabarito. O 60 e o valor padrao da literatura.
 */
export function fundirPorRank(listas, k = 5, constante = 60) {
  const soma = new Map();
  for (const lista of listas) {
    lista.forEach((r, posicao) => {
      soma.set(r.indice, (soma.get(r.indice) ?? 0) + 1 / (constante + posicao));
    });
  }
  return [...soma.entries()]
    .map(([indice, escore]) => ({ indice, escore }))
    .sort((a, b) => b.escore - a.escore)
    .slice(0, k);
}
