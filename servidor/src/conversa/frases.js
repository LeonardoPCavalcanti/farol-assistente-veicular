// Corta o texto que chega em fluxo (tokens do LLM) em frases. A frase e a
// unidade da voz: sintetizar token a token quebra a entonacao e esperar o texto
// inteiro joga fora o ganho do fluxo.

// Palavras do manual que terminam em ponto sem encerrar a frase. Comparadas sem
// acento e sem caixa, entao "pag." e "PAG." valem as duas.
const ABREVIACOES = new Set([
  "p", "pag", "aprox", "n\u00ba", "n", "km", "sr", "sra", "dr", "ex", "obs",
]);

const FIM_DE_FRASE = new Set([".", "!", "?"]);
// aspas e parenteses que fecham junto do ponto: o corte vem depois deles
const FECHAMENTOS = new Set(['"', "'", ")", "\u201d", "\u00bb"]);
const ESPACO = /\s/;
const PALAVRA_NO_FIM = /[\p{L}\p{N}]+$/u;
// Virgula antes disto nao parte a primeira frase: "Sim," sozinho nao e fala.
const ANTES_DA_VIRGULA = 20;

function semAcento(s) {
  return s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

function ehAbreviacao(texto, posPonto) {
  const palavra = texto.slice(0, posPonto).match(PALAVRA_NO_FIM);
  return palavra !== null && ABREVIACOES.has(semAcento(palavra[0]));
}

/**
 * Cortador sincrono: recebe pedacos com push() e devolve as frases que ja
 * fecharam; fim() devolve o que restou. emFrases e frasesDoTexto usam este
 * mesmo corpo para a regra nao divergir entre fluxo e texto inteiro.
 * O resultado nao depende de como o texto foi fatiado em pedacos.
 */
class Cortador {
  constructor({ minimo = 12, maximo = 160, primeira = null } = {}) {
    this.minimo = minimo;
    this.maximo = maximo;
    // Janela da primeira frase, ou null para tratar todas igual. A voz do
    // servidor sintetiza a frase inteira antes do primeiro som, entao uma
    // primeira frase longa atrasa tudo (155 caracteres, ~480 ms no Piper, 29/10).
    this.primeira = primeira;
    this.saiuPrimeira = false;
    this.buf = "";
    // frase curta esperando a proxima, para nao sintetizar "Sim." isolado
    this.espera = "";
  }

  push(pedaco) {
    this.buf += pedaco;
    const prontas = [];
    for (;;) {
      this.buf = this.buf.trimStart();
      if (this.buf === "") break;
      const limite = this.limite();
      let corte = this.acharCorte(limite);
      const cedo = this.corteDaPrimeira(corte);
      if (cedo > 0) corte = cedo;
      else if (corte < 0) {
        // sem pontuacao: so forca o corte quando passa do limite, senao espera mais texto
        if (this.buf.length <= limite) break;
        corte = this.corteForcado(limite);
      }
      this.fechar(this.buf.slice(0, corte), prontas);
      this.buf = this.buf.slice(corte);
    }
    return prontas;
  }

  fim() {
    const prontas = [];
    const resto = this.buf.trim();
    this.buf = "";
    if (resto !== "") {
      // push() ja deixou o resto dentro do limite, entao sai inteiro
      this.espera = this.espera ? `${this.espera} ${resto}` : resto;
    }
    if (this.espera !== "") prontas.push(this.espera);
    this.espera = "";
    return prontas;
  }

  // O limite desconta a frase curta que vai grudar na proxima, para a soma
  // tambem caber em `maximo`.
  limite() {
    const gasto = this.espera ? this.espera.length + 1 : 0;
    return Math.max(1, this.maximo - gasto);
  }

  // Posicao logo depois do primeiro ponto final valido dentro de `limite`, ou -1.
  // O ponto precisa de um caractere depois dele: sem ele ainda nao se sabe se
  // e fim de frase ("2." pode virar "2.5").
  acharCorte(limite) {
    const ate = Math.min(this.buf.length, limite);
    for (let i = 0; i < ate; i++) {
      const c = this.buf[i];
      if (!FIM_DE_FRASE.has(c)) continue;
      let j = i + 1;
      while (FECHAMENTOS.has(this.buf[j])) j++;
      const prox = this.buf[j];
      if (prox === undefined) return -1;
      if (!ESPACO.test(prox)) continue; // 2.5, "...", "?!"
      if (c === "." && ehAbreviacao(this.buf, i)) continue;
      if (j > limite) return -1; // fechamento passa do limite: corte forcado resolve
      return j;
    }
    return -1;
  }

  // Primeira frase que nao fecha dentro da janela: corta na primeira virgula da
  // janela, nunca num espaco, porque cortar no meio da oracao muda o que se
  // ouve primeiro. So decide depois de ver a janela inteira (um ponto dentro
  // dela fecha uma frase que ja e curta). -1 quando nao se aplica.
  corteDaPrimeira(corte) {
    if (this.primeira === null || this.saiuPrimeira) return -1;
    const janela = this.primeira - (this.espera ? this.espera.length + 1 : 0);
    if (corte >= 0 && corte <= janela) return -1;
    if (this.buf.length <= janela) return -1;
    const virgula = this.virgulaQueCorta(ANTES_DA_VIRGULA, janela);
    return virgula >= 0 ? virgula + 1 : -1;
  }

  // Primeira virgula em [de, ate) seguida de espaco, ou -1. A regra e a do
  // ponto ("2.5"): virgula grudada no numero e decimal ("5,6 quilometros"), e
  // partir nela fazia a tela e a voz dizerem "5, 6" (achado em 31/10).
  virgulaQueCorta(de, ate) {
    for (let i = this.buf.indexOf(",", de); i >= 0 && i < ate; i = this.buf.indexOf(",", i + 1)) {
      if (ESPACO.test(this.buf[i + 1] ?? "")) return i;
    }
    return -1;
  }

  // Ultima virgula (corta depois dela) ou espaco (corta nele) dentro de `limite`;
  // sem nenhum dos dois, corta seco no limite.
  corteForcado(limite) {
    const janela = this.buf.slice(0, limite + 1);
    let virgula = 0; // posicao apos a ultima virgula seguida de espaco, 0 se nao ha
    for (let i = this.virgulaQueCorta(0, limite + 1); i >= 0; i = this.virgulaQueCorta(i + 1, limite + 1)) virgula = i + 1;
    const espaco = janela.search(/\s\S*$/); // ultimo espaco, -1 se nao ha
    const corte = Math.max(virgula <= limite ? virgula : 0, espaco);
    return corte > 0 ? corte : limite;
  }

  fechar(trecho, prontas) {
    const frase = trecho.trim();
    if (frase === "") return;
    const junta = this.espera ? `${this.espera} ${frase}` : frase;
    if (junta.length < this.minimo) {
      this.espera = junta;
      return;
    }
    this.espera = "";
    this.saiuPrimeira = true;
    prontas.push(junta);
  }
}

/**
 * Transforma um fluxo de pedacos de texto em fluxo de frases (sem espaco nas pontas).
 * @param {AsyncIterable<string>} pedacos
 * @param {{minimo?: number, maximo?: number}} [opcoes]
 */
export async function* emFrases(pedacos, opcoes) {
  const cortador = new Cortador(opcoes);
  for await (const pedaco of pedacos) yield* cortador.push(pedaco);
  yield* cortador.fim();
}

/**
 * Mesma regra de emFrases para um texto que ja esta inteiro.
 * @param {string} texto
 * @param {{minimo?: number, maximo?: number}} [opcoes]
 * @returns {string[]}
 */
export function frasesDoTexto(texto, opcoes) {
  const cortador = new Cortador(opcoes);
  return [...cortador.push(texto), ...cortador.fim()];
}
