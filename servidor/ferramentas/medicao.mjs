// Medicao do gabarito, separada da impressao.
//
// O avaliar, a ablacao e a robustez medem a mesma coisa sobre roteadores (ou
// perguntas) diferentes. Com o calculo duplicado nas ferramentas, bastaria uma
// correcao entrar so numa delas para a tabela da ablacao ou da robustez comparar
// contra um numero que o avaliar nao imprime mais. Aqui fica o calculo por
// pergunta e os agregados; quem chama decide o que imprimir e onde gravar.

import { fixarTexto } from "../src/dominios/base.js";

/** Le o gabarito.csv: campos entre aspas podem ter virgula, aspas e quebra. */
export function lerCsv(texto) {
  const linhas = [];
  let campo = "", reg = [], aspas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (aspas) {
      if (c === '"' && texto[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') aspas = false;
      else campo += c;
    } else if (c === '"') aspas = true;
    else if (c === ",") { reg.push(campo); campo = ""; }
    else if (c === "\n") { reg.push(campo); linhas.push(reg); reg = []; campo = ""; }
    else if (c !== "\r") campo += c;
  }
  if (campo || reg.length) { reg.push(campo); linhas.push(reg); }
  const cab = linhas.shift();
  return linhas.filter((l) => l.length === cab.length && l[0])
    .map((l) => Object.fromEntries(cab.map((c, i) => [c, l[i]])));
}

const paginasDe = (s) => [...String(s).matchAll(/\d+/g)].map((m) => +m[0]);

/**
 * Pontua uma resposta do roteador contra a linha do gabarito.
 * As chaves e a ordem delas sao as colunas do resultado-gabarito.csv.
 */
export function pontuarCaso(caso, r, ms) {
  const obtido = r.dominio ?? "nenhum";
  const esperado = caso.dominio_esperado;
  // Sem o dominio conect2ai no roteador, o certo e recusar, nao inventar. Com
  // ele (31/10, src/dominios/conect2ai.js), o certo e rotear para ele. As
  // ferramentas que montam o proprio roteador sem esse dominio continuam
  // medindo o que mediam: quem diz se ele estava la e `tentados`.
  const comConect2ai = (r.tentados ?? []).includes("conect2ai");
  const esperadoHoje = esperado === "conect2ai" && !comConect2ai ? "nenhum" : esperado;

  const roteamento = obtido === esperadoHoje;
  const recusaOk = caso.fora_de_escopo === "sim" ? obtido === "nenhum" : null;

  let simboloOk = null;
  if (esperado === "simbolos") {
    simboloOk = String(r.resposta.simbolo?.id ?? "") === caso.simbolo_id;
  }

  let paginaOk = null, paginaPerto = null;
  if (caso.fonte_canonica && caso.fonte_canonica !== "a confirmar" && r.dominio) {
    const esperadas = paginasDe(caso.fonte_canonica);
    const citadas = paginasDe(r.resposta.fonte);
    paginaOk = esperadas.some((p) => citadas.includes(p));
    paginaPerto = esperadas.some((p) => citadas.some((c) => Math.abs(c - p) <= 2));
  }

  return { ...caso, obtido, roteamento, recusaOk, simboloOk, paginaOk, paginaPerto, ms,
    texto: (r.resposta.texto ?? "").replace(/\s+/g, " ").slice(0, 160),
    fonte: r.resposta.fonte, confianca: r.resposta.confianca };
}

/**
 * Roda os casos pelo roteador, um por vez, e pontua cada um.
 *
 * `antes(caso, i)` roda antes do relogio comecar e o que ele devolve chega a
 * `depois(caso, i, r, ctx)`, que roda depois do relogio parar. E por ai que o
 * avaliar grava no banco sem que a gravacao entre no `ms`.
 */
export async function medirCasos(roteador, casos, { antes = () => null, depois = async () => {} } = {}) {
  const resultados = [];
  for (const [i, caso] of casos.entries()) {
    const ctx = antes(caso, i);
    const t0 = performance.now();
    const r = await roteador.rotear(caso.pergunta, { idioma: "pt-BR" });
    // Drena o fluxo antes do relogio parar (a geracao conta no tempo) e antes
    // de gravar; o texto inteiro passa a morar em `texto`, que e o que o
    // banco e o CSV leem.
    await fixarTexto(r.resposta);
    const ms = Math.round(performance.now() - t0);
    await depois(caso, i, r, ctx);
    resultados.push(pontuarCaso(caso, r, ms));
  }
  return resultados;
}

export const taxa = (lista, campo) => {
  const v = lista.filter((r) => r[campo] !== null);
  return v.length ? { acertos: v.filter((r) => r[campo]).length, total: v.length,
    pct: Math.round((100 * v.filter((r) => r[campo]).length) / v.length) } : null;
};

/**
 * Os agregados que o avaliar imprime, na mesma ordem.
 *
 * Roteamento sem a fatia conect2ai: as cinco perguntas de telemetria contam
 * hoje como "deve recusar", porque o dominio ainda nao existe. Isso foi
 * levantado numa revisao como possivel inflacao do numero. Medido em 22/10:
 * com elas 86%, sem elas 86% tambem, ou seja a fatia pontua na mesma taxa do
 * conjunto e nao inflava nada. A linha fica assim mesmo, porque quando o C1
 * existir essas cinco viram "deve rotear para conect2ai" e o numero muda de
 * significado. Reportar os dois deixa a comparacao antes e depois honesta.
 */
export function agregar(resultados) {
  const porDominio = (d) => resultados.filter((r) => r.dominio_esperado === d);
  const semC2AI = resultados.filter((r) => r.dominio_esperado !== "conect2ai");

  const ms = resultados.map((r) => r.ms).sort((a, b) => a - b);

  // Sensibilidade ao fraseado: as variantes concordam entre si?
  const grupos = {};
  for (const r of resultados) {
    const base = r.variante_de || r.id;
    (grupos[base] = grupos[base] || []).push(r);
  }
  const comVar = Object.values(grupos).filter((g) => g.length > 1);
  const estaveis = comVar.filter((g) => new Set(g.map((r) => r.simboloOk)).size === 1);

  // Pagina com denominador fixo. A de cima so pontua a pergunta que foi
  // roteada, entao o total muda com o roteamento: uma configuracao que roteia
  // so as perguntas faceis parece citar melhor. Aqui entram todas as perguntas
  // com fonte canonica, e a nao roteada ou roteada para o dominio errado conta
  // como erro. O avaliar nao imprime estas; a ablacao sim.
  const comCanonica = resultados.filter((r) => r.fonte_canonica && r.fonte_canonica !== "a confirmar");
  const fixa = (campo) => taxa(comCanonica.map((r) => ({ v: r.roteamento && r[campo] === true })), "v");

  return {
    roteamento: taxa(resultados, "roteamento"),
    semConect2ai: taxa(semC2AI, "roteamento"),
    simbolos: taxa(porDominio("simbolos"), "roteamento"),
    manual: taxa(porDominio("manual"), "roteamento"),
    recusa: taxa(resultados, "recusaOk"),
    simbolo: taxa(resultados, "simboloOk"),
    paginaExata: taxa(resultados, "paginaOk"),
    paginaPerto: taxa(resultados, "paginaPerto"),
    paginaExataFixa: fixa("paginaOk"),
    paginaPertoFixa: fixa("paginaPerto"),
    latencia: { mediana: ms[Math.floor(ms.length / 2)], p95: ms[Math.floor(ms.length * 0.95)] },
    estabilidade: { acertos: estaveis.length, total: comVar.length },
  };
}

/** Linhas que o avaliar lista em FALHAS, com o motivo de cada uma. */
export function falhas(resultados) {
  return resultados
    .filter((r) => !r.roteamento || r.simboloOk === false || r.paginaOk === false)
    .map((r) => ({
      r,
      quais: [!r.roteamento && `roteou para ${r.obtido}, esperado ${r.dominio_esperado}`,
        r.simboloOk === false && `simbolo errado`, r.paginaOk === false && `pagina ${r.fonte}, esperado ${r.fonte_canonica}`]
        .filter(Boolean).join("; "),
    }));
}
