// A medida da linha de base sem recuperacao (plano de 28/10/2026).
//   node ferramentas/medida-linha-de-base.mjs
//   ... --linha-de-base dados/julgamento/t1/linha-de-base-dev.json
//   ... --sistema dados/julgamento/t1/respostas-dev-lexical-010.json
//
// Le tres arquivos lacrados: o juiz de quatro desfechos (a4) sobre a linha de
// base e sobre o sistema, e o juiz A de cinco classes sobre o sistema. Na ordem
// do plano:
//   1. incorreta da linha de base x incorreta do sistema, pareado (a mesma regua);
//   2. correta x correta, pareado;
//   3. das que a linha de base acerta, quantas o juiz A marcou no sistema como
//      correta_sem_fundamento e quantas como correta_fundamentada.
// Tudo PROVISORIO pelo juiz A (mesma familia do gerador) ate o autor julgar.
//
// O lacre continua: sai so contagem, nunca a classe por pergunta. Pergunta sem
// veredito valido em qualquer dos tres arquivos recusa a medida inteira, em vez
// de tirar a pergunta do denominador em silencio.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { lerCsv, kappa } from "../src/api.js";
import { analisarArgumentos, registrar } from "./comum.mjs";
import { CLASSES_LINHA_DE_BASE } from "./julgamento.mjs";
import { casosDaLinhaDeBase } from "./linha-de-base.mjs";
import { colapsar } from "./julgar-quatro.mjs";
import { aplicarAdjudicacao, consistenciaDosControles } from "./adjudicar-48.mjs";

/**
 * As contagens do plano. `base` e `sistema` mapeiam id -> classe de quatro
 * desfechos; `sistema5` mapeia id -> classe de cinco. Devolve so agregados.
 */
export function compararLinhaDeBase({ ids, base, sistema, sistema5 }) {
  const contar = (m) => Object.fromEntries(CLASSES_LINHA_DE_BASE.map((k) => [k, ids.filter((id) => m[id] === k).length]));
  const par = (k) => ({
    as_duas: ids.filter((id) => base[id] === k && sistema[id] === k).length,
    so_linha_de_base: ids.filter((id) => base[id] === k && sistema[id] !== k).length,
    so_sistema: ids.filter((id) => base[id] !== k && sistema[id] === k).length,
  });
  const acertaBase = ids.filter((id) => base[id] === "correta");
  return {
    n: ids.length,
    linha_de_base: contar(base),
    sistema: contar(sistema),
    incorreta: par("incorreta"),
    correta: par("correta"),
    acertos_da_linha_de_base_no_sistema: {
      correta_fundamentada: acertaBase.filter((id) => sistema5[id] === "correta_fundamentada").length,
      correta_sem_fundamento: acertaBase.filter((id) => sistema5[id] === "correta_sem_fundamento").length,
      outra: acertaBase.filter((id) => !["correta_fundamentada", "correta_sem_fundamento"].includes(sistema5[id])).length,
    },
  };
}

const principal = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (principal) {
  let analisados;
  try {
    analisados = analisarArgumentos(process.argv.slice(2), {
      comValor: new Set(["--linha-de-base", "--sistema", "--avaliador"]),
      aceitos: "--linha-de-base <congelado>, --sistema <congelado>, --avaliador a4|leo|leo-adjudicado",
    });
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
  const aqui = path.dirname(fileURLToPath(import.meta.url));
  const lacrado = path.join(aqui, "../dados/julgamento/lacrado");
  const arqBase = path.resolve(analisados.valor("--linha-de-base") ?? path.join(aqui, "../dados/julgamento/t1/linha-de-base-dev.json"));
  const arqSistema = path.resolve(analisados.valor("--sistema") ?? path.join(aqui, "../dados/julgamento/t1/respostas-dev-lexical-010.json"));
  const lerOuNulo = async (p) => { try { return JSON.parse(await readFile(p, "utf8")); } catch { return null; } };
  const ids = casosDaLinhaDeBase(lerCsv(await readFile(path.join(aqui, "../dados/gabarito.csv"), "utf8"))).map((c) => c.id);

  const fontes = {
    base: path.join(lacrado, `juiz-a4-${path.basename(arqBase)}`),
    sistema: path.join(lacrado, `juiz-a4-${path.basename(arqSistema)}`),
    sistema5: path.join(lacrado, `juiz-a-${path.basename(arqSistema)}`),
  };
  const classes = {};
  for (const [nome, arquivo] of Object.entries(fontes)) {
    const j = (await lerOuNulo(arquivo))?.julgamentos;
    if (!j) {
      console.error(`recusado: falta ${arquivo} (rode prejulgar.mjs com o juiz e o congelado certos).`);
      process.exit(1);
    }
    const semVeredito = ids.filter((id) => !j[id]?.classe || j[id].classe === "invalida");
    if (semVeredito.length) {
      console.error(`recusado: ${semVeredito.length} das ${ids.length} sem veredito valido em ${path.basename(arquivo)}; ` +
        "rode o prejulgar de novo, ele retoma.");
      process.exit(1);
    }
    classes[nome] = Object.fromEntries(ids.map((id) => [id, j[id].classe]));
  }

  // Com --avaliador leo, base e sistema saem do julgamento cego do autor
  // (julgar-quatro.mjs), incompleta colapsada em desvio como o plano define; a
  // sobreposicao (3) continua pelo juiz A de cinco classes, e sai tambem a
  // concordancia autor x a4 nas 48.
  const avaliador = (analisados.valor("--avaliador") ?? "a4").toLowerCase();
  if (!["a4", "leo", "leo-adjudicado"].includes(avaliador)) {
    console.error(`--avaliador invalido: ${avaliador}. Aceitos: a4, leo, leo-adjudicado.`);
    process.exit(1);
  }
  let concordancia = null, incompletas = null, controles = null;
  if (avaliador.startsWith("leo")) {
    let marcas = (await lerOuNulo(path.join(path.dirname(arqBase), "leo-quatro-desfechos.json")))?.marcas;
    const faltam = ids.flatMap((id) => ["base", "sistema"].map((o) => `${o}:${id}`)).filter((k) => !marcas?.[k]?.classe);
    if (faltam.length) {
      console.error(`recusado: faltam ${faltam.length} das ${2 * ids.length} no julgamento do Leo (node ferramentas/julgar-quatro.mjs retoma).`);
      process.exit(1);
    }
    // leo-adjudicado (plano 2026-10-29-adjudicacao-48): as 17 decisivas saem
    // da adjudicacao; os controles so medem consistencia, nao mudam classe.
    if (avaliador === "leo-adjudicado") {
      const adj = await lerOuNulo(path.join(path.dirname(arqBase), "leo-adjudicacao-48.json"));
      if (!adj) {
        console.error("recusado: falta leo-adjudicacao-48.json (node ferramentas/adjudicar-48.mjs).");
        process.exit(1);
      }
      controles = consistenciaDosControles(marcas, adj);
      try {
        marcas = aplicarAdjudicacao(marcas, adj);
      } catch (e) {
        console.error(`recusado: ${e.message} (node ferramentas/adjudicar-48.mjs retoma).`);
        process.exit(1);
      }
    }
    const doLeo = (o) => Object.fromEntries(ids.map((id) => [id, colapsar(marcas[`${o}:${id}`].classe)]));
    const a4 = { base: classes.base, sistema: classes.sistema };
    classes.base = doLeo("base");
    classes.sistema = doLeo("sistema");
    const pares = (m) => Object.fromEntries(ids.flatMap((id) => [[`base:${id}`, m.base[id]], [`sistema:${id}`, m.sistema[id]]]));
    concordancia = kappa(pares(classes), pares(a4), CLASSES_LINHA_DE_BASE);
    incompletas = ["base", "sistema"].map((o) => ids.filter((id) => marcas[`${o}:${id}`].classe === "incompleta").length);
  }

  const r = compararLinhaDeBase({ ids, ...classes });
  const linha = (o) => CLASSES_LINHA_DE_BASE.map((k) => `${k} ${o[k]}`).join(", ");
  console.log(`\nLINHA DE BASE sem recuperacao, ${r.n} perguntas de manual do dev, ` +
    (avaliador === "leo" ? "julgamento do LEO (incompleta contada como desvio)"
      : avaliador === "leo-adjudicado" ? "julgamento do LEO ADJUDICADO (incompleta contada como desvio)" : "PROVISORIO (juiz A)"));
  if (controles) {
    console.log(`controles: ${controles.iguais} de ${controles.respondidos} iguais ao primeiro julgamento` +
      (controles.respondidos - controles.iguais >= 3 ? " (3 ou mais mudaram: reportar as duas reguas lado a lado, regra 4)" : ""));
  }
  if (incompletas) console.log(`incompletas pelo Leo: linha de base ${incompletas[0]}, sistema ${incompletas[1]}`);
  if (concordancia) console.log(`concordancia Leo x a4 nas ${concordancia.n}: ${(100 * concordancia.concordancia).toFixed(0)}%, kappa ${concordancia.kappa?.toFixed(3)}`);
  console.log(`linha de base: ${linha(r.linha_de_base)}`);
  console.log(`sistema:       ${linha(r.sistema)}   (${path.basename(arqSistema)})`);
  console.log(`1. incorreta pareada: as duas ${r.incorreta.as_duas}, so a linha de base ${r.incorreta.so_linha_de_base}, so o sistema ${r.incorreta.so_sistema}`);
  console.log(`2. correta pareada:   as duas ${r.correta.as_duas}, so a linha de base ${r.correta.so_linha_de_base}, so o sistema ${r.correta.so_sistema}`);
  const s = r.acertos_da_linha_de_base_no_sistema;
  console.log(`3. das ${r.linha_de_base.correta} que a linha de base acerta, no sistema (cinco classes): ` +
    `fundamentada ${s.correta_fundamentada}, sem fundamento ${s.correta_sem_fundamento}, outra ${s.outra}`);

  const medida = (metrica, acertos) => ({ metrica, acertos, total: r.n, valor: acertos / r.n });
  await registrar("medida-linha-de-base", {
    conjunto: "dev",
    config: { linha_de_base: path.basename(arqBase), sistema: path.basename(arqSistema), avaliador,
      sobreposicao: "juiz a", provisorio: avaliador === "a4", kappa_leo_a4: concordancia?.kappa ?? null,
      controles_iguais: controles?.iguais ?? null },
    medidas: [
      medida("incorreta_linha_de_base", r.linha_de_base.incorreta),
      medida("incorreta_sistema", r.sistema.incorreta),
      medida("correta_linha_de_base", r.linha_de_base.correta),
      medida("correta_sistema", r.sistema.correta),
      medida("acerto_da_base_fundamentado_no_sistema", s.correta_fundamentada),
      medida("acerto_da_base_sem_fundamento_no_sistema", s.correta_sem_fundamento),
    ],
  });
}
