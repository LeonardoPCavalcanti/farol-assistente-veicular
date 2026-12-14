// Expansao de consulta: traduz o vocabulario do motorista para o do manual.
//
// Medido no gabarito: 10 das 11 falhas de manual eram recusa por vocabulario,
// nao por falha de recuperacao. O motorista diz "calibragem", o manual diz
// "pressao". A busca lexical casa palavra, e as palavras sao outras.
//
// A expansao entra na CONSULTA, nunca no indice. Assim o trecho recuperado
// continua sendo o texto literal do manual, e a citacao de pagina continua
// auditavel. Expandir o indice contaminaria a fonte.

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
     * Cobertura por TERMO DO USUARIO, com credito de sinonimo.
     *
     * Medido: calcular cobertura sobre a consulta ja expandida derrubou a
     * recusa de 80% para 65%, porque a expansao injeta justamente o vocabulario
     * do manual, que por construcao aparece no manual. A consulta expandida
     * sempre parece bem coberta, inclusive quando a pergunta e fora de escopo.
     *
     * Aqui cada termo que o usuario realmente disse conta como coberto se ele
     * mesmo aparecer no trecho, ou se qualquer um dos seus sinonimos aparecer.
     * Expansao ajuda a ENCONTRAR, sem inflar a confianca.
     *
     * `massa: false` existe so para a ablacao (ferramentas/ablacao.mjs): tira o
     * fator de massa abaixo e devolve a proporcao sozinha. `constanteMassa`
     * existe so para a curva de operacao (ferramentas/curva-operacao.mjs).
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

      // Ponderada por IDF do corpus do manual.
      //
      // Contar termo por termo dilui: "onde fica o macaco do carro" tem um
      // termo informativo e tres vazios, e recusava com 1 de 4 coberto mesmo
      // tendo recuperado a pagina certa. "Onde", "fica" e "carro" aparecem em
      // quase todo trecho de um manual de carro e nao deveriam pesar como
      // "macaco". Com IDF, termo raro coberto vale muito e termo comum quase
      // nada, dos dois lados da fracao.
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
      // Proporcao sozinha nao basta, porque pergunta curta infla.
      //
      // Medido: "que horas sao" passava com confianca 0.40, porque "horas"
      // aparece no manual e era o unico termo informativo: um de um da 100% de
      // cobertura. A proporcao mede se o trecho fala do que foi perguntado; a
      // MASSA mede se foi perguntado o suficiente para a resposta ser
      // confiavel. Uma pergunta vaga nao carrega informacao bastante para ser
      // respondida de um manual de 271 paginas, e isso vale dizer.
      const proporcao = total > 0 ? cobertos / total : 0;
      const massa = comMassa ? cobertos / (cobertos + constanteMassa) : 1;
      return proporcao * massa;
    },
  };
}
