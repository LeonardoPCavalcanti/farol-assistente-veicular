// Contrato de dominio. Duas regras sustentam a camada de voz reutilizavel:
//   1. O dominio nao conhece voz: recebe texto e devolve texto e fonte.
//   2. O celular nao conhece dominio: fala so com o roteador.

/**
 * @typedef {Object} Resposta
 * @property {string}  texto      O que o motorista ouve, ja em linguagem falada.
 * @property {string}  fonte      De onde veio: "manual, pagina 134".
 * @property {number}  confianca  0 a 1. Abaixo do limiar o roteador recusa.
 * @property {boolean} suportada  false quando a pergunta e de outro dominio.
 * @property {string=} alerta     Aviso de seguranca dito antes da resposta.
 * @property {AsyncIterable<string>=} fluxo  O texto em pedacos, no lugar de
 *   `texto` (que fica ""). Pode ser lido uma vez so.
 * @property {Object=} pendencia  Quando o dominio pergunta de volta:
 *   { dominio, pergunta, cor, candidatos }, com candidatos lista de ids ou null.
 */

/**
 * @typedef {Object} Contexto
 * @property {Buffer=} imagem_jpeg  Foto do painel, quando houver.
 * @property {Object=} veiculo      Modelo, ano, versao.
 * @property {string=} idioma       "pt-BR" ou "en-US".
 * @property {AbortSignal=} sinal  Cancela a chamada ao LLM.
 * @property {Object=} extras       extras.pendencia: a pergunta de volta do
 *   turno anterior, quando houver.
 */

/**
 * @typedef {Object} ProvedorDeDominio
 * @property {string} nome
 * @property {string} rotulo  Nome que o celular mostra ("Manual do carro").
 * @property {() => string} descreve  O que o dominio responde, em uma frase.
 * @property {(pergunta: string, contexto: Contexto) => Promise<Resposta>} responder
 */

/** Resposta para pergunta fora do dominio. */
export function naoSuportada(motivo = "fora do escopo deste dominio") {
  return { texto: "", fonte: motivo, confianca: 0, suportada: false };
}

/** Recusa dita ao motorista. Recusar e preferivel a inventar. */
export function recusa(texto) {
  return { texto, fonte: "recusa", confianca: 1, suportada: true };
}

/**
 * Texto inteiro da resposta, pronta ou em fluxo. Leia `fonte` depois do
 * await: o dialogo pode troca-la no fim do fluxo.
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
 * Le o fluxo inteiro para `texto` e o remove da resposta (HTTP, avaliador).
 * @param {Resposta} resposta  alterada
 * @returns {Promise<string>}
 */
export async function fixarTexto(resposta) {
  resposta.texto = await textoCompleto(resposta);
  delete resposta.fluxo;
  return resposta.texto;
}
