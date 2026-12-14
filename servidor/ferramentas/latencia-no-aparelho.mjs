// Latencia medida no aparelho, lida da telemetria que o aplicativo manda e o
// banco guarda (docs/rodadas/planos/2026-11-26-latencia-no-aparelho.md).
//   node ferramentas/latencia-no-aparelho.mjs --braco A --desde 2026-11-27T01:56:00Z --ate 2026-11-27T02:40:00Z
//
// Le os turnos de origem "aplicativo" na janela, separa as repeticoes pela
// pergunta de aquecimento (descartada) e mede, no relogio do telefone:
//   ttfa_envio        primeiro_som_ms - pergunta_enviada_ms
//   primeira_parcial  primeira_parcial_ms - pergunta_enviada_ms (rede + servidor)
// por desfecho (resposta ou recusa), por dominio e por repeticao.
import pg from "pg";
import { analisarArgumentos, registrar } from "./comum.mjs";
import { percentil } from "../src/telemetria/estatistica.js";

const AQUECIMENTO = "aquecimento do farol";

/** Mediana e p90 com o percentil do projeto (interpolacao linear, src/telemetria/estatistica.js). */
export function resumo(valores) {
  const v = valores.filter((x) => Number.isFinite(x));
  if (!v.length) return null;
  return { n: v.length, mediana: Math.round(percentil(v, 50)), p90: Math.round(percentil(v, 90)), min: Math.min(...v), max: Math.max(...v) };
}

/** Parte a sequencia de turnos em repeticoes; cada aquecimento abre uma e sai da conta. */
export function repeticoes(turnos) {
  const reps = [];
  for (const t of turnos) {
    if (t.pergunta.trim().toLowerCase() === AQUECIMENTO) { reps.push([]); continue; }
    if (reps.length) reps[reps.length - 1].push(t);
  }
  return reps.filter((r) => r.length);
}

export function medidasDoTurno(t) {
  const a = t.marcos?.aplicativo ?? {};
  const base = a.pergunta_enviada_ms;
  const dif = (k) => (Number.isFinite(a[k]) && Number.isFinite(base) ? a[k] - base : null);
  return { ttfa: dif("primeiro_som_ms"), parcial: dif("primeira_parcial_ms"),
    desfecho: t.dominio ? "resposta" : "recusa", dominio: t.dominio ?? "nenhum" };
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, "/").split("/").pop())) {
  const args = analisarArgumentos(process.argv.slice(2), {
    comValor: new Set(["--braco", "--desde", "--ate"]), aceitos: "--braco, --desde, --ate" });
  const braco = args.valor("--braco"), desde = args.valor("--desde"), ate = args.valor("--ate");
  if (!braco || !desde || !ate) { console.error("uso: --braco <A|B> --desde <ISO> --ate <ISO>"); process.exit(1); }
  if (!process.env.DATABASE_URL) { console.error("DATABASE_URL ausente"); process.exit(1); }
  const c = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();
  const { rows } = await c.query(
    `select t.pergunta, t.dominio, t.marcos, t.em, t.commit_git from turno t join sessao s on s.id = t.id_sessao
     where s.origem = 'aplicativo' and t.em >= $1 and t.em <= $2 order by t.em`, [desde, ate]);
  await c.end();
  const reps = repeticoes(rows);
  console.log(`braco ${braco}: ${rows.length} turnos na janela, ${reps.length} repeticoes de ${reps.map((r) => r.length).join(", ")} perguntas`);

  const medidas = [];
  const fmt = (r) => (r ? `n=${String(r.n).padStart(2)} mediana ${String(r.mediana).padStart(5)} ms  p90 ${String(r.p90).padStart(5)} ms  [${r.min}, ${r.max}]` : "sem medida");
  const grava = (metrica, r) => { if (r) { medidas.push({ metrica: `${braco}/${metrica}/mediana_ms`, total: r.n, valor: r.mediana });
    medidas.push({ metrica: `${braco}/${metrica}/p90_ms`, total: r.n, valor: r.p90 }); } };
  const todos = reps.flat().map(medidasDoTurno);
  const semSom = todos.filter((m) => m.ttfa === null).length;
  console.log(`turnos sem primeiro_som_ms: ${semSom} de ${todos.length}`);
  medidas.push({ metrica: `${braco}/sem_primeiro_som`, acertos: semSom, total: todos.length, valor: todos.length ? semSom / todos.length : 0 });

  const linha = (rot, lista, campo, chave) => { const r = resumo(lista.map((m) => m[campo])); console.log(`  ${rot.padEnd(34)} ${fmt(r)}`); grava(chave, r); };
  console.log("TTFA do envio (primeiro som):");
  linha("todas", todos, "ttfa", "ttfa/todas");
  for (const d of ["resposta", "recusa"]) linha(d, todos.filter((m) => m.desfecho === d), "ttfa", `ttfa/${d}`);
  for (const d of [...new Set(todos.map((m) => m.dominio))].sort()) linha(`dominio ${d}`, todos.filter((m) => m.dominio === d), "ttfa", `ttfa/dominio_${d}`);
  reps.forEach((r, i) => linha(`repeticao ${i + 1}`, r.map(medidasDoTurno), "ttfa", `ttfa/rep${i + 1}`));
  console.log("Primeira parcial (rede e servidor, sem a sintese):");
  linha("todas", todos, "parcial", "parcial/todas");
  for (const d of [...new Set(todos.map((m) => m.dominio))].sort()) linha(`dominio ${d}`, todos.filter((m) => m.dominio === d), "parcial", `parcial/dominio_${d}`);
  reps.forEach((r, i) => linha(`repeticao ${i + 1}`, r.map(medidasDoTurno), "parcial", `parcial/rep${i + 1}`));

  const commits = [...new Set(rows.map((r) => r.commit_git))].join(",");
  await registrar("latencia-no-aparelho", { conjunto: "aparelho",
    config: { braco, desde, ate, rede: "wifi", entrada: "digitada", tts: "telefone", aparelho: "Xiaomi 2311DRK48G", commit_servidor: commits, app: "app-congelado-c2" },
    medidas });
}
