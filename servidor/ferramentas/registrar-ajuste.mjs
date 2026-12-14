// Refaz, do CSV bruto, o ajuste do TTFT contra tokens novos que o medir-contexto
// imprime, e o grava no registro com o hash da entrada.
//
//   node ferramentas/registrar-ajuste.mjs dados/latencia/contexto-<...>.csv
//
// O medir-contexto e de 25/10, anterior ao registro (28/10): os 22 ms por token
// na CPU e os 0,15 ms na nuvem da ADR 11b ficaram so no texto. O CSV e o dado;
// esta conta e a mesma de ajusteDe em contexto-nucleo.mjs.
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { lerCsv } from "../src/api.js";
import { regressaoLinear } from "../src/telemetria/estatistica.js";
import { registrar } from "./comum.mjs";

const NUMERICAS = ["tokens_sistema", "tokens_prompt", "ttft_ms", "ttft_qualquer_ms"];

/** Pontos do ajuste: tokens novos (prompt menos sistema) contra o tempo ate o primeiro token. */
export function pontosDoAjuste(linhas) {
  return linhas
    .map((l) => Object.fromEntries(Object.entries(l).map(([k, v]) => [k, NUMERICAS.includes(k) && v !== "" ? Number(v) : v])))
    .filter((l) => !l.erro && Number.isFinite(l.ttft_qualquer_ms ?? l.ttft_ms) && Number.isFinite(l.tokens_prompt) && Number.isFinite(l.tokens_sistema))
    .map((l) => ({ x: l.tokens_prompt - l.tokens_sistema, y: Number.isFinite(l.ttft_qualquer_ms) ? l.ttft_qualquer_ms : l.ttft_ms }));
}

async function main() {
  const arquivo = process.argv[2];
  if (!arquivo) throw new Error("uso: registrar-ajuste.mjs <csv do medir-contexto>");
  const bruto = await readFile(arquivo);
  const linhas = lerCsv(bruto.toString("utf8"));
  const r = regressaoLinear(pontosDoAjuste(linhas));
  if (r.motivo) throw new Error(`sem ajuste: ${r.motivo}`);
  const provedor = linhas[0]?.provedor ?? "nao registrado";
  const modelo = linhas[0]?.modelo ?? "nao registrado";
  console.log(`${path.basename(arquivo)} (${provedor}, ${modelo}, n ${r.n}): custo por token novo ${r.inclinacao.toFixed(2)} ms `
    + `(HC1 +-${r.ic95InclinacaoRobusto.toFixed(2)}), custo fixo ${Math.round(r.intercepto)} ms (HC1 +-${Math.round(r.ic95InterceptoRobusto)}), R2 ${r.r2.toFixed(2)}`);
  await registrar("ajuste-contexto", {
    conjunto: "dev",
    config: { entrada: path.basename(arquivo), sha256: createHash("sha256").update(bruto).digest("hex"), provedor, modelo, ic: "HC1" },
    medidas: [
      { metrica: "ms_por_token_novo", total: r.n, valor: r.inclinacao,
        ic: [r.inclinacao - r.ic95InclinacaoRobusto, r.inclinacao + r.ic95InclinacaoRobusto] },
      { metrica: "custo_fixo_ms", total: r.n, valor: r.intercepto,
        ic: [r.intercepto - r.ic95InterceptoRobusto, r.intercepto + r.ic95InterceptoRobusto] },
      { metrica: "r2", total: r.n, valor: r.r2 },
    ],
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
