// Leva ao registro de experimentos a perda de treino e de validacao que
// qlora_local.py gravou em registro.json.
//   node ferramentas/treino/registrar-treino.mjs D:/Dev/farol-treino/adaptador/registro.json
import { readFile } from "node:fs/promises";
import { registrar } from "../comum.mjs";

const r = JSON.parse(await readFile(process.argv[2], "utf8"));
const medidas = [
  { metrica: "exemplos_de_treino", total: r.treino + r.validacao, acertos: r.treino, valor: r.treino },
  { metrica: "recusados_por_tamanho", total: r.treino + r.validacao + r.recusados_por_tamanho, acertos: r.recusados_por_tamanho, valor: r.recusados_por_tamanho },
  { metrica: "perda_validacao_antes", total: r.validacao, valor: +r.validacao_antes.toFixed(4) },
  ...r.epocas_medidas.flatMap((e) => [
    { metrica: `epoca_${e.epoca}/perda_treino`, total: r.treino, valor: +e.perda_treino.toFixed(4) },
    { metrica: `epoca_${e.epoca}/perda_validacao`, total: r.validacao, valor: +e.perda_validacao.toFixed(4) },
  ]),
  { metrica: "segundos", valor: r.segundos },
  { metrica: "pico_gpu_mib", valor: r.pico_gpu_mib },
];
await registrar("treino-qlora-local", { conjunto: "treino",
  config: { base: r.base, ctx: r.ctx, epocas: r.epocas, taxa: r.taxa, rank: r.rank, alpha: r.alpha, acumular: r.acumular, gpu: r.gpu }, medidas });
