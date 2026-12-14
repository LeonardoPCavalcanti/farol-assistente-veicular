// "Nao entendi" contra "nao esta no manual": metade lexical, sem ASR.
//
// Medido na madrugada de 26/10: com ruido pesado o roteamento do manual cai de
// 71% para 23%, e a recusa "sobe" de 79% para 87%. As duas coisas sao a mesma:
// a pergunta mal ouvida perde cobertura e o sistema responde "nao esta no
// manual", que para o motorista e mentira. O certo seria pedir para repetir.
//
// A assinatura de palavra mal ouvida e estar PERTO de um termo que o sistema
// conhece sem ser ele: "calibrage" fica a uma edicao de "calibragem", "peneu" a
// uma de "pneu". Pergunta fora de escopo tende a ter palavra longe de tudo, ou
// palavra conhecida. Esta funcao so marca; quem decide o que falar e o
// roteador, e o ramo fica desligado (ADR 12).
//
// Regras fixadas antes da primeira medida (ferramentas/mal-ouvido.mjs), como
// as do ruido sintetico. O ruido foi gerado por regras que produzem justamente
// distancias de 1 e 2, entao medir este detector naquele ruido mede tambem o
// gerador: e prova de conceito, nao validacao com ASR real.

import { tokenizar } from "./lexical.js";

// Palavra curta demais tem vizinho a uma edicao em quase todo dicionario
// ("copa" e "capa", "luz" e "lua"); abaixo disto o sinal e ruido.
export const TAMANHO_MINIMO = 4;
// Uma edicao ate 6 letras, duas a partir de 7: palavra longa tolera mais erro
// do reconhecedor sem virar outra palavra.
export const limiteDe = (n) => (n <= 6 ? 1 : 2);

/** Distancia de edicao (Levenshtein), parando assim que passa de `teto`. */
export function distancia(a, b, teto = Infinity) {
  if (Math.abs(a.length - b.length) > teto) return teto + 1;
  let anterior = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const atual = [i];
    let menor = i;
    for (let j = 1; j <= b.length; j++) {
      const v = Math.min(anterior[j] + 1, atual[j - 1] + 1, anterior[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      atual.push(v);
      if (v < menor) menor = v;
    }
    if (menor > teto) return teto + 1;
    anterior = atual;
  }
  return anterior[b.length];
}

/**
 * Lexico do sistema: toda palavra que algum dominio reconhece. Textos do
 * manual, vocabulario do motorista (chaves e expansoes), aparencia e
 * significado dos simbolos.
 * @param {string[]} textos
 */
export function lexicoDe(textos) {
  const lexico = new Set();
  for (const t of textos) for (const w of tokenizar(t)) lexico.add(w);
  return lexico;
}

/** @param {Set<string>} lexico */
export function criarDetectorMalOuvido(lexico) {
  // Indexado por tamanho: so compara com palavra de tamanho alcancavel.
  const porTamanho = new Map();
  for (const w of lexico) {
    if (!porTamanho.has(w.length)) porTamanho.set(w.length, []);
    porTamanho.get(w.length).push(w);
  }

  return {
    /** @returns {{malOuvida: boolean, quase: {palavra: string, alvo: string, distancia: number}[]}} */
    avaliar(pergunta) {
      const quase = [];
      for (const w of new Set(tokenizar(pergunta))) {
        if (w.length < TAMANHO_MINIMO || lexico.has(w) || /\d/.test(w)) continue;
        const teto = limiteDe(w.length);
        let melhor = null;
        for (let n = w.length - teto; n <= w.length + teto; n++) {
          for (const alvo of porTamanho.get(n) ?? []) {
            const d = distancia(w, alvo, teto);
            if (d <= teto && (!melhor || d < melhor.distancia)) melhor = { palavra: w, alvo, distancia: d };
          }
        }
        if (melhor) quase.push(melhor);
      }
      return { malOuvida: quase.length > 0, quase };
    },
  };
}
