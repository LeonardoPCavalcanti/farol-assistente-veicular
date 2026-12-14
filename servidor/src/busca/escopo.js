// Porteiro de escopo (docs/rodadas/planos/2026-11-27-porteiro-de-escopo.md).
//
// A recusa do manual dependia so de casamento de palavras: BM25 e cobertura.
// Com o texto do manual limpo (indice v2), "que horas sao" passou a casar com
// uma frase sobre tempo de viagem e nenhum limiar separava as duas coisas. O
// porteiro olha o assunto: compara a pergunta com exemplos de pergunta deste
// carro e com exemplos de pedido que nada tem a ver com carro, pelo embedding
// de frase, e veta quando o exemplo mais parecido e de fora.
//
// So veta. Quem responde continua sendo o dominio, com o limiar dele.

/** Minusculas, sem acento e sem pontuacao: os exemplos de dentro tem acento e os de fora nao. */
export function normalizarParaEscopo(texto) {
  return String(texto)
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Maior produto interno de `v` com uma lista de vetores normalizados. */
export function maiorSemelhanca(v, vetores) {
  let maior = -Infinity;
  for (const u of vetores) {
    let s = 0;
    for (let i = 0; i < v.length; i++) s += v[i] * u[i];
    if (s > maior) maior = s;
  }
  return maior;
}

/**
 * Vizinho mais proximo, margem zero. `piso` (opcional) veta tambem a pergunta
 * que nao se parece com nenhum exemplo de dentro. No empate a pergunta passa:
 * vetar e o erro que tira resposta de quem perguntou certo.
 */
export function classificar(v, exemplos, piso = null) {
  const semDentro = maiorSemelhanca(v, exemplos.dentro);
  const semLonge = maiorSemelhanca(v, exemplos.longe);
  const motivo = semLonge > semDentro ? "vizinho de fora"
    : piso !== null && semDentro < piso ? "abaixo do piso"
    : null;
  return { dentro: motivo === null, semDentro, semLonge, motivo };
}

/**
 * Piso tirado so dos exemplos: percentil `p` (0 a 100) da semelhanca de cada
 * exemplo de dentro com o outro exemplo de dentro mais proximo.
 */
export function pisoPorPercentil(dentro, p) {
  const vizinhos = dentro
    .map((v, i) => maiorSemelhanca(v, dentro.filter((_, j) => j !== i)))
    .sort((a, b) => a - b);
  const posicao = Math.min(vizinhos.length - 1, Math.max(0, Math.floor((p / 100) * vizinhos.length)));
  return vizinhos[posicao];
}

/**
 * @param {{dentro: Float32Array[], longe: Float32Array[]}} exemplos
 * @param {{embutir: (textos: string[], papel: string) => Promise<Float32Array[]>}} provedor
 */
export function criarPorteiro(exemplos, provedor, { piso = null, limiteMs = 1500 } = {}) {
  return {
    piso,
    /**
     * Lanca se o servico de embeddings falhar ou nao responder em `limiteMs`:
     * quem chama decide o que fazer sem o porteiro. Sem o limite, um servico
     * que aceita a conexao e nao responde prendia o turno antes do modelo.
     */
    async avaliar(pergunta) {
      let relogio;
      const prazo = new Promise((_, rejeitar) => {
        relogio = setTimeout(() => rejeitar(new Error(`tempo esgotado depois de ${limiteMs} ms`)), limiteMs);
      });
      try {
        const [v] = await Promise.race([provedor.embutir([normalizarParaEscopo(pergunta)], "query"), prazo]);
        return classificar(v, exemplos, piso);
      } finally {
        clearTimeout(relogio);
      }
    },
  };
}

/** Separa o arquivo de vetores (ferramentas/embutir-escopo.mjs) por classe. A classe `perto` nao e exemplo. */
export function exemplosPorClasse(dados) {
  const de = (classe) => dados.exemplos.filter((e) => e.classe === classe).map((e) => Float32Array.from(e.vetor));
  return { dentro: de("dentro"), longe: de("longe") };
}
