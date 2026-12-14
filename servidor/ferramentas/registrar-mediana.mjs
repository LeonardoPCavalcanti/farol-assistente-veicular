// Mediana de uma coluna de um CSV de latencia, por dominio, gravada no registro
// com o hash da entrada.
//
//   node ferramentas/registrar-mediana.mjs <csv> <coluna> [<dominio>]
//
// Para rodadas do medir-latencia anteriores ao registro (28/10), como a de
// 26/10 que deu os 153 ms do manual sem LLM citados na ADR 4b.
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { lerCsv } from "../src/api.js";
import { mediana } from "../src/telemetria/estatistica.js";
import { registrar } from "./comum.mjs";

const [arquivo, coluna, dominio] = process.argv.slice(2);
if (!arquivo || !coluna) throw new Error("uso: registrar-mediana.mjs <csv> <coluna> [<dominio>]");
const bruto = await readFile(arquivo);
const linhas = lerCsv(bruto.toString("utf8")).filter((l) => !l.erro && (!dominio || l.dominio === dominio));
const valores = linhas.map((l) => (l[coluna] === "" ? NaN : Number(l[coluna]))).filter(Number.isFinite);
if (!valores.length) throw new Error(`nenhum valor em ${coluna}${dominio ? ` no dominio ${dominio}` : ""}`);
const m = mediana(valores);
console.log(`${path.basename(arquivo)}: ${coluna}${dominio ? ` (${dominio})` : ""} mediana ${m} ms, n ${valores.length}`);
await registrar("mediana-de-latencia", {
  conjunto: "dev",
  config: { entrada: path.basename(arquivo), sha256: createHash("sha256").update(bruto).digest("hex"), coluna, dominio: dominio ?? "todos" },
  medidas: [{ metrica: `${coluna}/mediana_ms`, total: valores.length, valor: m }],
});
