// Texto para a sintese, separado do texto gravado (campo `texto_falado` do
// protocolo). As constantes do servidor estao em ASCII ("Nao prosseguir"), e
// o TTS le "Nao" sem o til. A correcao vale so para o que vai a voz, num lugar
// so, para o Piper e o TTS do aparelho falarem igual.
//
// O aplicativo tambem MOSTRA este texto: so entra aqui troca que esteja certa
// por escrito (acento), nunca truque de pronuncia. E so palavras sem outra
// leitura sem acento: "esta" e "e" ficam de fora.

const PALAVRAS = new Map([
  ["nao", "não"],
  ["voce", "você"],
  ["pagina", "página"],
  ["paginas", "páginas"],
  ["tambem", "também"],
  ["ate", "até"],
  ["proximo", "próximo"],
  ["proxima", "próxima"],
  ["possivel", "possível"],
  ["seguranca", "segurança"],
  ["atencao", "atenção"],
]);

// \b do JavaScript nao conhece letra acentuada, entao a fronteira e explicita:
// nao pode haver letra (com ou sem acento) antes nem depois.
const PALAVRA = /(?<![\p{L}])[\p{L}]+(?![\p{L}])/gu;

function comCaixa(original, trocada) {
  if (original === original.toUpperCase()) return trocada.toUpperCase();
  if (original[0] === original[0].toUpperCase()) return trocada[0].toUpperCase() + trocada.slice(1);
  return trocada;
}

/**
 * O texto pronto para a voz. Devolve o proprio texto quando nada muda, para
 * quem monta a mensagem omitir o campo.
 * @param {string} texto
 */
export function textoFalado(texto) {
  return String(texto ?? "").replace(PALAVRA, (p) => {
    const t = PALAVRAS.get(p.toLowerCase());
    return t ? comCaixa(p, t) : p;
  });
}

/** `{ texto_falado }` quando a voz le diferente da tela, ou `{}`. */
export function campoFalado(texto) {
  const falado = textoFalado(texto);
  return falado === texto ? {} : { texto_falado: falado };
}
