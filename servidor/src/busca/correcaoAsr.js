// Correcao de palavra mal ouvida pelo reconhecedor, antes de qualquer dominio.
//
// Teste de voz de 29/10: o Android transcreveu "pneu" como "pleu", "eu" e
// "tunel", e "luz de pneu" virou a luz do cambio. Erro de ASR e a mesma
// incompatibilidade de palavras que o vocabulario resolve, com outra origem;
// mas o vocabulario e escrito como portugues automotivo geral e nao a partir
// de falhas, entao a correcao fica numa camada propria, com regra fixa.
//
// A regra e a "variante com dicionario" que o ADR 12 deixou sem testar: o
// detector de mal ouvida reprovou com 73% de alarme falso porque palavra
// comum ("posso", "troco") fica a uma edicao de alguma palavra do manual. Aqui
// so se corrige o que NAO e palavra do portugues. Fixada antes da medida:
//   - palavra de 4 letras ou mais, sem digito;
//   - fora do lexico do sistema e fora do dicionario geral (dicionario-pt);
//   - corrigida para o termo do lexico mais perto, a 1 edicao ate 6 letras e
//     a 2 a partir de 7, e so se esse termo for o UNICO a essa distancia.
// "eu" e "tunel" sao palavras e ficam de fora por construcao: troca-las sem
// contexto estragaria "eu vi" e "o tunel". Empate tambem fica como esta.

import { distancia, limiteDe, TAMANHO_MINIMO } from "./malOuvido.js";

const normalizar = (w) => w.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

/**
 * @param {Set<string>} lexico  palavras que algum dominio reconhece (lexicoDe)
 * @param {Set<string>} dicionario  palavras do portugues, sem acento
 */
export function criarCorretorAsr(lexico, dicionario) {
  const porTamanho = new Map();
  for (const w of lexico) {
    if (!porTamanho.has(w.length)) porTamanho.set(w.length, []);
    porTamanho.get(w.length).push(w);
  }
  const memo = new Map();

  function alvoDe(w) {
    if (memo.has(w)) return memo.get(w);
    let alvo = null;
    if (w.length >= TAMANHO_MINIMO && !/\d/.test(w) && !lexico.has(w) && !dicionario.has(w)) {
      const teto = limiteDe(w.length);
      let melhor = teto + 1;
      let achados = [];
      for (let n = w.length - teto; n <= w.length + teto; n++) {
        for (const t of porTamanho.get(n) ?? []) {
          const d = distancia(w, t, Math.min(teto, melhor));
          if (d < melhor) { melhor = d; achados = [t]; } else if (d === melhor) achados.push(t);
        }
      }
      if (melhor <= teto && achados.length === 1) alvo = achados[0];
    }
    memo.set(w, alvo);
    return alvo;
  }

  return {
    /** @returns {{ texto: string, trocas: { de: string, para: string }[] }} */
    corrigir(texto) {
      const trocas = [];
      const novo = String(texto).replace(/[\p{L}\p{N}]+/gu, (palavra) => {
        const alvo = alvoDe(normalizar(palavra));
        if (!alvo) return palavra;
        trocas.push({ de: palavra, para: alvo });
        return alvo;
      });
      return { texto: trocas.length ? novo : texto, trocas };
    },
  };
}
