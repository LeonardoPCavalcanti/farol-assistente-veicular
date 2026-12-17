// Expansao de consulta: traduz o vocabulario do motorista para o do manual.
// O motorista diz "calibragem", o manual diz "pressao", e a busca lexical so
// casa palavra igual.
//
// A expansao entra na CONSULTA, nunca no indice: o trecho recuperado continua
// sendo o texto literal do manual, e a citacao de pagina continua auditavel.

import { tokenizar } from "./lexical.js";

export function criarExpansor(vocabulario) {
  const mapa = vocabulario?.expansoes ?? {};
  // Chaves de varias palavras ("piloto automatico") sao casadas na frase
  // inteira; as de uma palavra, por token.
  const frases = Object.keys(mapa).filter((k) => k.includes(" "));
  const palavras = new Map(
    Object.entries(mapa)
      .filter(([k]) => !k.includes(" "))
      .map(([k, v]) => [tokenizar(k)[0], v])
  );

  return {
    /** @returns {{consulta: string, aplicadas: string[]}} */
    expandir(pergunta) {
      const normal = pergunta
        .toLowerCase()
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "");
      const extras = new Set();
      const aplicadas = [];

      for (const f of frases) {
        const alvo = f.normalize("NFD").replace(/[̀-ͯ]/g, "");
        if (normal.includes(alvo)) {
          aplicadas.push(f);
          for (const t of mapa[f]) extras.add(t);
        }
      }
      for (const t of tokenizar(pergunta)) {
        const v = palavras.get(t);
        if (v) {
          aplicadas.push(t);
          for (const e of v) extras.add(e);
        }
      }
      return {
        consulta: extras.size ? `${pergunta} ${[...extras].join(" ")}` : pergunta,
        aplicadas,
      };
    },

    /**
     * Cobertura por TERMO DO USUARIO, com credito de sinonimo. Calcular sobre a
     * consulta expandida inflaria a cobertura, porque a expansao injeta o
     * proprio vocabulario do manual. Aqui cada termo dito conta como coberto se
     * ele ou um sinonimo aparecer no trecho: a expansao ajuda a ENCONTRAR, sem
     * inflar a confianca.
     *
     * `massa: false` (ferramentas/ablacao.mjs) devolve a proporcao sem o fator
     * de massa; `constanteMassa` serve a ferramentas/curva-operacao.mjs.
     */
    cobertura(pergunta, textoTrecho, idf = () => 1, { massa: comMassa = true, constanteMassa = 7 } = {}) {
      const presentes = new Set(tokenizar(textoTrecho));
      const normal = pergunta
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");

      const satisfeitos = new Set();
      for (const f of frases) {
        const alvo = f.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        if (normal.includes(alvo) && mapa[f].some((t) => presentes.has(tokenizar(t)[0]))) {
          for (const t of tokenizar(f)) satisfeitos.add(t);
        }
      }

      // Ponderada por IDF do manual: em "onde fica o macaco do carro", "onde",
      // "fica" e "carro" aparecem em quase todo trecho e nao devem pesar como
      // "macaco".
      const termos = tokenizar(pergunta);
      if (termos.length === 0) return 0;
      let total = 0, cobertos = 0;
      for (const t of termos) {
        const peso = Math.max(0.05, idf(t));
        total += peso;
        if (satisfeitos.has(t) || presentes.has(t)) { cobertos += peso; continue; }
        const sin = palavras.get(t);
        if (sin && sin.some((e) => presentes.has(tokenizar(e)[0]))) cobertos += peso;
      }
      // Proporcao sozinha nao basta, porque pergunta curta infla: em "que horas
      // sao", "horas" e o unico termo informativo e um de um da 100%. A MASSA
      // mede se foi perguntado o suficiente para a resposta ser confiavel.
      const proporcao = total > 0 ? cobertos / total : 0;
      const massa = comMassa ? cobertos / (cobertos + constanteMassa) : 1;
      return proporcao * massa;
    },
  };
}
