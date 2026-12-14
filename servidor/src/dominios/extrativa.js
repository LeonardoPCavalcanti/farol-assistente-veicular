// Resposta extrativa: sem LLM, fala uma ou duas frases inteiras do manual em
// vez de so a pagina (docs/rodadas/planos/2026-11-27-resposta-extrativa.md).
//
// Nada aqui gera texto. Toda frase devolvida e literal do trecho, depois de
// limpo: o que o motorista ouve esta escrito no manual, na pagina citada.

import { tokenizar } from "../busca/lexical.js";

export const LIMITE_DE_CARACTERES = 320;
// Oito: legenda de figura ("Perfil do pneu: indicadores de desgaste.") fica de fora.
const MIN_PALAVRAS = 8;
const MAX_PALAVRAS = 45;

/**
 * Tira do trecho o que e marca de diagramacao do PDF e nao fala do manual.
 * So remove e junta; nunca reescreve palavra.
 */
export function limparTrecho(texto) {
  return String(texto ?? "")
    // Remissoes: "→ Página 185", "→ Fig. 154", "→ Tab. 3", e a seta solta.
    .replace(/→\s*(?:P[áa]gina|Fig\.|Tab\.)\s*\d+/gi, " ")
    .replace(/→/g, " ")
    // Cabecalho e rodape de pagina que entram no meio do texto.
    .replace(/\b\d{1,3}\s+Manual de instru[çc][õo]es\b/gi, " ")
    .replace(/\bManual de instru[çc][õo]es\s+\d{1,3}\b/gi, " ")
    // Rotulos de caixa do manual, que nao pertencem a frase.
    .replace(/\b(?:NOTA|ATEN[ÇC][ÃA]O|ADVERT[ÊE]NCIA|CUIDADO)\b/g, ". ")
    // Glifos de icone (area de uso privado) viram vazio.
    .replace(/[-]/g, " ")
    // Palavra partida por hifen de fim de linha: "re- servatorio".
    .replace(/([a-zà-ú])-\s+([a-zà-ú])/g, "$1$2")
    // A marca "Think Blue." leva ponto proprio, que nao e fim de frase.
    .replace(/\b(Think Blue)\.(?=\s+[a-zà-ú])/g, "$1")
    // Marcador de lista do manual vira fim de frase.
    .replace(/\s[–•]\s/g, ". ")
    .replace(/\s+/g, " ")
    .replace(/\s+([.,;:!?])/g, "$1")
    .replace(/\.(?:\s*\.)+/g, ".")
    .trim();
}

/** Parte o trecho limpo em frases, no ponto seguido de maiuscula. */
export function partirEmFrases(limpo) {
  return limpo.split(/(?<=[.!?])\s+(?=[A-ZÀ-Ú0-9"“])/).map((f) => f.trim()).filter(Boolean);
}

/** Frase que da para falar sozinha: inteira, de tamanho razoavel, sem legenda nem remissao. */
export function ehFraseBoa(frase) {
  if (!/^[A-ZÀ-Ú]/.test(frase) || !/[.!?]$/.test(frase)) return false;
  const palavras = frase.split(/\s+/);
  if (palavras.length < MIN_PALAVRAS || palavras.length > MAX_PALAVRAS) return false;
  if (/\bFig\.|\bTab\.|\bLegenda\b|no in[íi]cio desse cap[íi]tulo/i.test(frase)) return false;
  // Coluna misturada costuma deixar muito numero ou sigla solta.
  const letras = frase.replace(/[^A-Za-zÀ-ú]/g, "").length;
  return letras / frase.length >= 0.7;
}

// Palavras que, antes de uma maiuscula no meio da frase, dizem que outra
// coluna do PDF entrou ali ("troca de marchas na Luzes de frenagem").
const LIGAM = new Set(["na", "no", "nas", "nos", "da", "do", "das", "dos", "de", "em", "a", "o", "as", "os",
  "ao", "aos", "para", "com", "por", "e", "ou", "um", "uma"]);

/**
 * Tira o titulo de secao colado na frente da frase e descarta a frase em que
 * outra coluna do PDF entrou no meio. O sinal e uma palavra comum do manual
 * (que aparece em minuscula em algum trecho) escrita com maiuscula no meio da
 * frase, sem pontuacao antes: nome proprio ("Polo", "Think Blue") nao e comum
 * e nao conta. Devolve a frase, o fim dela, ou nulo.
 * @param {(palavraMinuscula:string)=>boolean} ehComum
 */
export function apararFrase(frase, ehComum = () => false) {
  // Numero solto no fim: pagina ("medida na 207.") ou item de lista ("com sistema 5.").
  if (/\s\d+\.$/.test(frase)) return null;
  // Ponto no meio seguido de minuscula, ou hifen solto: duas colunas na mesma linha.
  if (/\.\s+[a-zà-ú]/.test(frase) || /[a-zà-ú]-\s/.test(frase)) return null;
  const palavras = frase.split(" ");
  let corte = -1;
  for (let i = 1; i < palavras.length; i++) {
    const nua = palavras[i].replace(/[.,;:!?)"”]+$/, "");
    if (!/^[A-ZÀ-Ú][a-zà-ú]*$/.test(nua) || !ehComum(nua.toLowerCase())) continue;
    if (/[.:;!?"“(]$/.test(palavras[i - 1])) continue;
    // Seguida de nome proprio, faz parte do nome ("Treino Think Blue").
    const depois = (palavras[i + 1] ?? "").replace(/[.,;:!?)"”]+$/, "");
    if (/^[A-ZÀ-Ú][a-zà-ú]+$/.test(depois) && !ehComum(depois.toLowerCase())) continue;
    corte = i;
  }
  if (corte < 0) return frase;
  if (LIGAM.has(palavras[corte - 1].toLowerCase())) return null;
  return palavras.slice(corte).join(" ");
}

/**
 * Escolhe as frases do trecho que respondem a pergunta.
 * @param {string} texto trecho cru do indice
 * @param {string[]} termos termos da pergunta ja tokenizados (com a expansao do vocabulario)
 * @param {(termo:string)=>number} [peso] peso de cada termo (o IDF do indice)
 * @param {(palavraMinuscula:string)=>boolean} [ehComum] ver apararFrase
 * @returns {{frases:string[], pontos:number, termos:string[]}|null} nulo quando nenhuma frase boa tem termo da pergunta
 */
export function extrairFrases(texto, termos, peso = () => 1, ehComum = () => false) {
  // Frase descartada vira vazia e mantem a posicao, para a "seguinte" continuar sendo a vizinha.
  const frases = partirEmFrases(limparTrecho(texto)).map((f) => apararFrase(f, ehComum) ?? "");
  const alvo = new Set(termos);
  let melhor = null;
  frases.forEach((frase, i) => {
    if (!ehFraseBoa(frase)) return;
    const casados = [...new Set(tokenizar(frase))].filter((t) => alvo.has(t));
    if (!casados.length) return;
    const pontos = casados.reduce((s, t) => s + peso(t), 0);
    // Empate fica com a que vem primeiro no trecho.
    if (!melhor || pontos > melhor.pontos) melhor = { i, pontos, termos: casados };
  });
  if (!melhor) return null;
  const escolhidas = [frases[melhor.i]];
  const seguinte = frases[melhor.i + 1];
  if (seguinte && ehFraseBoa(seguinte) && (escolhidas[0].length + 1 + seguinte.length) <= LIMITE_DE_CARACTERES) {
    escolhidas.push(seguinte);
  }
  return { frases: escolhidas, pontos: melhor.pontos, termos: melhor.termos };
}

/**
 * A resposta falada a partir dos achados da busca: o primeiro trecho com frase
 * boa responde, e a pagina citada e a dele.
 * @param {{texto:string, pagina:number}[]} achados
 * @returns {{texto:string, pagina:number, frases:string[]}|null}
 */
export function respostaExtrativa(achados, termos, peso, ehComum) {
  for (const a of achados) {
    const e = extrairFrases(a.texto, termos, peso, ehComum);
    if (e) return { texto: `Segundo o manual, na página ${a.pagina}: ${e.frases.join(" ")}`, pagina: a.pagina, frases: e.frases };
  }
  return null;
}
