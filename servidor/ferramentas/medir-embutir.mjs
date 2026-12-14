// Quanto do TTFA do modo hibrido e embutir a pergunta no e5 (plano de
// 28/10/2026, trilha 1).
//   EMB_PROVEDOR=local node ferramentas/medir-embutir.mjs
//
// Embute cada pergunta do dev uma vez, em serie, como o servidor faz por turno,
// e da mediana e p90 do tempo de parede da chamada (HTTP local incluido). A
// primeira chamada aquece e e descartada. Rodar com a CPU livre.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { lerCsv } from "../src/api.js";
import { config } from "../src/config.js";
import { criarProvedorEmbeddings } from "../src/busca/vetorial.js";
import { percentil } from "../src/telemetria/estatistica.js";
import { recusaDoConjunto, registrar } from "./comum.mjs";

const { recusa, resto } = recusaDoConjunto(process.argv.slice(2), {
  reserva: "recusado: mede so o conjunto dev; a reserva fica intocada, e tudo a contem.",
});
if (recusa || resto.length) {
  console.error(recusa ?? `argumento desconhecido: ${resto[0]}`);
  process.exit(1);
}
const cfg = config.embeddings[config.embeddings.provedor];
if (!cfg) {
  console.error("EMB_PROVEDOR nao definido ou desconhecido; rode com EMB_PROVEDOR=local e o servidor de embeddings no ar.");
  process.exit(1);
}
const aqui = path.dirname(fileURLToPath(import.meta.url));
const casos = lerCsv(await readFile(path.join(aqui, "../dados/gabarito.csv"), "utf8")).filter((c) => c.conjunto === "dev");
const provedor = criarProvedorEmbeddings(cfg);
try {
  await provedor.embutir(["aquecimento"], "query");
} catch (e) {
  console.error(`servidor de embeddings fora do ar em ${cfg.base} (${e.message})`);
  process.exit(1);
}
const ms = [];
for (const c of casos) {
  const t0 = performance.now();
  await provedor.embutir([c.pergunta], "query");
  ms.push(performance.now() - t0);
}
const ordenados = [...ms].sort((a, b) => a - b);
const mediana = percentil(ordenados, 50);
const p90 = percentil(ordenados, 90);
console.log(`embutir a pergunta (${cfg.modelo}, ${cfg.base}): mediana ${mediana.toFixed(1)} ms, p90 ${p90.toFixed(1)} ms, n ${ms.length}`);
await registrar("medir-embutir", {
  conjunto: "dev",
  config: { modelo: cfg.modelo, base: cfg.base },
  medidas: [
    { metrica: "embutir_pergunta_ms/mediana", total: ms.length, valor: mediana },
    { metrica: "embutir_pergunta_ms/p90", total: ms.length, valor: p90 },
  ],
});
