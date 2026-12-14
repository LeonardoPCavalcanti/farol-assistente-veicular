// Busca lexical BM25 sobre os trechos do manual.
//
// Existe por dois motivos. O primeiro e pratico: funciona sem nenhuma chave de
// API, entao o servidor responde no primeiro dia. O segundo e metodologico: e a
// linha de base contra a qual a busca vetorial precisa provar que vale o custo
// e a latencia que acrescenta. Reportar as duas no capitulo de resultados e
// mais honesto do que assumir que embedding sempre ganha.

const K1 = 1.5;
const B = 0.75;

// Palavras funcionais do portugues que so adicionam ruido ao escore.
const VAZIAS = new Set(
  ("a o as os um uma uns umas de do da dos das em no na nos nas por para com sem sob " +
   "sobre ao aos à às e ou que se como quando onde qual quais meu minha seu sua este " +
   "esta esse essa isso aquilo ser estar ter haver foi era e'").split(" ")
);

/** Minusculas, sem acento, so letras e digitos. */
export function tokenizar(texto) {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length > 2 && !VAZIAS.has(t));
}

export class IndiceLexical {
  /** @param {{id:string,texto:string}[]} documentos */
  constructor(documentos) {
    this.docs = documentos;
    this.tokens = documentos.map((d) => tokenizar(d.texto));
    this.tamanhos = this.tokens.map((t) => t.length);
    this.tamanhoMedio =
      this.tamanhos.reduce((a, b) => a + b, 0) / (this.tamanhos.length || 1);

    this.df = new Map();
    this.tf = this.tokens.map((toks) => {
      const m = new Map();
      for (const t of toks) m.set(t, (m.get(t) ?? 0) + 1);
      for (const t of m.keys()) this.df.set(t, (this.df.get(t) ?? 0) + 1);
      return m;
    });
    this.N = documentos.length;
  }

  idf(termo) {
    const n = this.df.get(termo) ?? 0;
    return Math.log(1 + (this.N - n + 0.5) / (n + 0.5));
  }

  /** @returns {{indice:number, escore:number}[]} ordenado do maior para o menor */
  buscar(consulta, k = 5) {
    const termos = tokenizar(consulta);
    if (termos.length === 0) return [];
    const escores = new Float64Array(this.N);
    for (const termo of termos) {
      const idf = this.idf(termo);
      if (idf === 0) continue;
      for (let i = 0; i < this.N; i++) escores[i] += this.#parcela(termo, i, idf);
    }
    return [...escores]
      .map((escore, indice) => ({ indice, escore }))
      .filter((r) => r.escore > 0)
      .sort((a, b) => b.escore - a.escore)
      .slice(0, k);
  }

  /**
   * BM25 de um documento so, na mesma escala de buscar(). Existe para a
   * confianca do manual: com a busca hibrida o trecho vencedor vem da fusao
   * por rank, cujo escore e de outra escala, e a confianca precisa do BM25
   * dele (ver confiancaHeuristica em dominios/manual.js).
   */
  escoreDe(consulta, indice) {
    let s = 0;
    for (const termo of tokenizar(consulta)) s += this.#parcela(termo, indice, this.idf(termo));
    return s;
  }

  #parcela(termo, i, idf) {
    const f = this.tf[i].get(termo);
    if (!f || idf === 0) return 0;
    const norm = 1 - B + (B * this.tamanhos[i]) / this.tamanhoMedio;
    return (idf * (f * (K1 + 1))) / (f + K1 * norm);
  }
}
