// A porta de dominio. Este arquivo e o contrato que sustenta a tese do trabalho.
//
// A afirmacao do TCC e que os oculos sao uma camada de voz reutilizavel. Essa
// afirmacao so vale se acrescentar um dominio novo custar zero linha no
// aplicativo Android. Para isso valer, duas regras valem aqui e nao podem ser
// quebradas por conveniencia:
//
//   1. O dominio nao conhece voz. Nao sabe o que e TTS, nem HFP, nem oculos.
//      Recebe texto e contexto, devolve texto e procedencia.
//   2. O aplicativo nao conhece dominio. Ele fala com o roteador, nunca com o
//      manual nem com a telemetria.
//
// Quando o cartao C1 for medido, o numero que importa e quantas linhas mudaram
// no Android ao plugar o segundo dominio. O alvo e zero. Se der diferente de
// zero, descreva exatamente o que vazou: isso e um resultado melhor do que o
// sucesso, porque mostra onde a abstracao falha.

/**
 * @typedef {Object} Resposta
 * @property {string}  texto      O que o motorista vai ouvir. Ja em linguagem falada.
 * @property {string}  fonte      Procedencia auditavel: "manual, pagina 134".
 * @property {number}  confianca  0 a 1. Abaixo do limiar o roteador degrada.
 * @property {boolean} suportada  false quando a pergunta esta fora do dominio.
 * @property {string=} alerta     Aviso de seguranca que precede a resposta.
 * @property {AsyncIterable<string>=} fluxo  Opcional. O texto chega em pedacos,
 *   na ordem, em vez de pronto em `texto` (que fica ""). Consumo unico: use
 *   `textoCompleto` ou itere uma vez. Pode lancar no meio.
 * @property {Object=} pendencia  Opcional. Presente quando o dominio perguntou de
 *   volta e espera a proxima fala: { dominio, pergunta, cor, candidatos }, com
 *   `candidatos` lista de ids ou null. Sem `aberta_em`: quem guarda carimba.
 *   Dominio que nao pergunta de volta nao devolve nada e nada muda.
 */

/**
 * @typedef {Object} Contexto
 * @property {Buffer=} imagem_jpeg  Foto do painel, quando a modalidade for imagem.
 * @property {Object=} veiculo      Modelo, ano, versao.
 * @property {string=} idioma       "pt-BR" ou "en-US". Ver ADR 10.
 * @property {AbortSignal=} sinal  Cancela o trabalho do fluxo (a chamada ao LLM).
 * @property {Object=} extras       `extras.pendencia` e a pendencia guardada do
 *   mesmo dominio, quando o turno anterior perguntou de volta. Opcional.
 */

/**
 * Todo dominio implementa esta interface.
 *
 * @typedef {Object} ProvedorDeDominio
 * @property {string} nome
 * @property {string} rotulo
 *   Nome legivel do dominio, que o turno manda ao aplicativo junto da resposta
 *   ("Manual do carro"). Nao e o nome interno. Faltava neste contrato ate
 *   31/10, quando o segundo dominio o descobriu pelo teste de pronuncia.
 * @property {() => string} descreve
 *   Uma frase dizendo o que o dominio responde. O roteador usa isto para
 *   decidir, entao escreva pensando em quem le, nao em quem implementa.
 * @property {(pergunta: string, contexto: Contexto) => Promise<Resposta>} responder
 */

/** Resposta padrao para pergunta fora do escopo do dominio. */
export function naoSuportada(motivo = "fora do escopo deste dominio") {
  return { texto: "", fonte: motivo, confianca: 0, suportada: false };
}

/**
 * Recusa explicita, dita ao motorista.
 *
 * Recusar corretamente conta como acerto no gabarito (cartao A3). Um assistente
 * veicular que inventa resposta sobre luz de advertencia e pior do que um que
 * admite nao saber, entao a recusa e um caminho de primeira classe e nao um
 * caso de erro.
 */
export function recusa(texto) {
  return { texto, fonte: "recusa", confianca: 1, suportada: true };
}

/**
 * Texto inteiro de uma resposta, venha ela pronta ou em fluxo.
 *
 * O fluxo so pode ser consumido uma vez. Quem chama guarda o resultado e le
 * `fonte` DEPOIS do await: o dialogo troca a fonte no fim do fluxo, quando
 * descobre que nada visivel foi dito.
 *
 * @param {Resposta} resposta
 * @returns {Promise<string>}
 */
export async function textoCompleto(resposta) {
  if (!resposta.fluxo) return resposta.texto ?? "";
  let texto = "";
  for await (const pedaco of resposta.fluxo) texto += pedaco;
  return texto;
}

/**
 * Drena o fluxo para `texto` e tira o fluxo da resposta, para quem precisa do
 * texto inteiro de uma vez (HTTP, avaliador): o banco le `texto`, e um fluxo ja
 * consumido pendurado na resposta so confundiria quem a recebe depois.
 *
 * @param {Resposta} resposta  mutada
 * @returns {Promise<string>}
 */
export async function fixarTexto(resposta) {
  resposta.texto = await textoCompleto(resposta);
  delete resposta.fluxo;
  return resposta.texto;
}
