// Refaz as afirmacoes firmes da tabela e compara com o registro
// (docs/rodadas/planos/2026-10-31-conferencia-de-afirmacoes.md).
//
//   node ferramentas/conferir-afirmacoes.mjs
//
// Cada conferencia roda uma ferramenta que ja existe, no codigo de hoje, com o
// registro desviado para um arquivo temporario, e casa as linhas novas com as
// citadas pela metrica. A saida das ferramentas nao e impressa: as que leem o
// lacrado ja so imprimem agregado, e aqui nem isso passa.

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { registrar } from "./comum.mjs";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const servidor = path.join(aqui, "..");
const T1 = "dados/julgamento/t1";
const LACRADO = "dados/julgamento/lacrado";
// Entrada fora do git (lacrado, dados/asr) se confere pelo SHA-256 commitado
// aqui: o arquivo nao vai para o repositorio, o compromisso vai.
export const COMPROMISSOS = "dados/registro/entradas-locais.sha256";
// Entradas locais citadas pela tabela que nao sao de conferencia (a medida
// depende de rede, como a bancada de latencia), mas cujo arquivo se confere.
// A curva hibrida (linhas 1640 a 1684) tambem fica fora: depende do servidor
// de embeddings no ar.
export const OUTRAS_ENTRADAS_LOCAIS = ["dados/latencia/latencia-2026-10-31-034614.csv",
  "dados/latencia/latencia-2026-11-04-215820.csv", "dados/latencia/latencia-2026-11-04-221640.csv"];
// A rodada 4 le x e c em S3C e S5, e a5 em S3 e S5 (medida-secao e rigor-rodada4).
const JUIZES_RODADA4 = [["x", "s3c"], ["x", "s5"], ["c", "s3c"], ["c", "s5"], ["a5", "s3"], ["a5", "s5"]]
  .map(([j, s]) => `${LACRADO}/juiz-${j}-respostas-dev-lexical-010-${s}.json`);

/** Linhas citadas por faixa do registro, so as da ferramenta da conferencia. */
// A guarda de seguranca virou padrao depois (plano 2026-11-05-guarda-de-
// seguranca); tudo o que foi medido antes dela a desliga.
const SEM_GUARDA = { GUARDA_DE_SEGURANCA: "0" };
// A entrada combinada do dominio de simbolos virou padrao no segundo marco
// (plano 2026-11-27-segundo-marco); todas as conferencias sao de antes dele.
const ENTRADA_ANTERIOR = { CAPTURA_SIMBOLOS: "atual" };

export const CONFERENCIAS = [
  { ferramenta: "ablacao", linhas: [2446, 2451], args: ["ferramentas/ablacao.mjs", "--saida", "{tmp}/ablacao"],
    entradas: ["dados/gabarito.csv", "dados/indice.json", "dados/vocabulario.json", "dados/simbolos.json"] },
  { ferramenta: "medida-conectado", linhas: [834, 837],
    args: ["ferramentas/medida-conectado.mjs", "--congelado", `${T1}/respostas-dev-lexical-010.json`],
    entradas: [`${T1}/respostas-dev-lexical-010.json`, `${T1}/recusas-respostas-dev-lexical-010.json`,
      `${LACRADO}/juiz-a-respostas-dev-lexical-010.json`] },
  { ferramenta: "medida-conectado", linhas: [838, 841],
    args: ["ferramentas/medida-conectado.mjs", "--congelado", `${T1}/respostas-dev-hibrido-010.json`],
    entradas: [`${T1}/respostas-dev-hibrido-010.json`, `${T1}/recusas-respostas-dev-hibrido-010.json`,
      `${LACRADO}/juiz-a-respostas-dev-hibrido-010.json`] },
  { ferramenta: "correcao-asr", linhas: [842, 846], args: ["ferramentas/correcao-asr.mjs"],
    entradas: ["dados/gabarito.csv", "dados/asr/transcricoes-dev-t2.json"] },
  { ferramenta: "posicao-da-pagina", linhas: [2546, 2549], args: ["ferramentas/posicao-da-pagina.mjs"],
    entradas: ["dados/gabarito.csv", "dados/indice.json", "dados/vocabulario.json"] },
  { ferramenta: "medida-secao", linhas: [851, 861], args: ["ferramentas/medida-secao.mjs"],
    entradas: [...["s3", "s3c", "s5"].map((s) => `${T1}/respostas-dev-lexical-010-${s}.json`), ...JUIZES_RODADA4] },
  { ferramenta: "medida-segundo-dominio", linhas: [862, 866], args: ["ferramentas/medida-segundo-dominio.mjs"],
    entradas: ["dados/gabarito.csv", "dados/telemetria/telemetry_trip2.csv"] },
  { ferramenta: "metricas-de-resposta", linhas: [2550, 2556],
    args: ["ferramentas/metricas-de-resposta.mjs", "--congelado", `${T1}/respostas-dev-lexical-010.json`, "--registrar"],
    entradas: [`${T1}/respostas-dev-lexical-010.json`] },
  { ferramenta: "rigor-rodada4", linhas: [874, 885], args: ["ferramentas/rigor-rodada4.mjs"],
    entradas: JUIZES_RODADA4 },
  { ferramenta: "segundo-dominio-sob-ruido", linhas: [889, 918], args: ["ferramentas/segundo-dominio-sob-ruido.mjs"],
    entradas: ["dados/gabarito.csv", "dados/asr/transcricoes-dev-t2.json"] },
  { ferramenta: "rigor-conectado", linhas: [927, 938], args: ["ferramentas/rigor-conectado.mjs"],
    entradas: [`${T1}/recusas-respostas-dev-lexical-010.json`, `${T1}/recusas-respostas-dev-hibrido-010.json`,
      `${LACRADO}/juiz-a-respostas-dev-lexical-010.json`, `${LACRADO}/juiz-a-respostas-dev-hibrido-010.json`] },
  { ferramenta: "vies-asr", linhas: [962, 1196], args: ["ferramentas/vies-asr.mjs"],
    entradas: ["dados/gabarito.csv", "dados/asr/transcricoes-dev-t2.json",
      ...["small", "small-prompt", "turbo", "turbo-prompt"].map((b) => `dados/asr/transcricoes-dev-vies-${b}.json`)] },
  { ferramenta: "voz-asr", linhas: [1203, 1554], args: ["ferramentas/voz-asr.mjs"],
    entradas: ["dados/gabarito.csv", "dados/falas-acentuadas.json",
      ...["small", "turbo"].map((r) => `dados/asr/transcricoes-dev-vies-${r}.json`),
      ...["piper-acento", "kokoro", "kokoro-acento"].flatMap((a) => ["small", "turbo"].map((r) => `dados/asr/transcricoes-dev-voz-${a}-${r}.json`))] },
  { ferramenta: "curva", linhas: [1595, 1639], args: ["ferramentas/curva-operacao.mjs", "--saida", "{tmp}/curva"],
    entradas: ["dados/gabarito.csv", "dados/indice.json", "dados/vocabulario.json", "dados/simbolos.json",
      "dados/aparencia.json", "dados/orientacao.json"] },
  { ferramenta: "cabine-asr", linhas: [1685, 1888], args: ["ferramentas/cabine-asr.mjs"],
    entradas: ["dados/gabarito.csv", ...["kokoro-acento", "kokoro-acento-cabine"]
      .flatMap((a) => ["small", "turbo"].map((r) => `dados/asr/transcricoes-dev-voz-${a}-${r}.json`))] },
  { ferramenta: "interferencia", linhas: [1895, 1936], args: ["ferramentas/interferencia.mjs"], ambiente: SEM_GUARDA,
    entradas: ["dados/gabarito.csv", "dados/sondas/interferencia.csv", "dados/indice.json", "dados/vocabulario.json",
      "dados/simbolos.json", "dados/aparencia.json", "dados/orientacao.json"] },
  { ferramenta: "alerta-de-parada", linhas: [1940, 1983], args: ["ferramentas/alerta-de-parada.mjs"], ambiente: SEM_GUARDA,
    entradas: ["dados/gabarito.csv", "dados/sondas/alerta.csv", "dados/sondas/interferencia.csv", "dados/indice.json",
      "dados/vocabulario.json", "dados/simbolos.json", "dados/aparencia.json", "dados/orientacao.json"] },
  { ferramenta: "reivindicacao", linhas: [2024, 2059], args: ["ferramentas/reivindicacao.mjs"], ambiente: SEM_GUARDA,
    entradas: ["dados/gabarito.csv", "dados/sondas/reivindicacao.csv", "dados/sondas/interferencia.csv", "dados/sondas/alerta.csv",
      "dados/indice.json", "dados/vocabulario.json", "dados/simbolos.json", "dados/aparencia.json", "dados/orientacao.json"] },
  { ferramenta: "banda-asr", linhas: [2063, 2164], args: ["ferramentas/banda-asr.mjs"], ambiente: { ...SEM_GUARDA, ASRS: "turbo" },
    entradas: ["dados/gabarito.csv", "dados/indice.json", "dados/vocabulario.json", "dados/simbolos.json", "dados/aparencia.json",
      "dados/orientacao.json", ...["kokoro-acento-cabine", "kokoro-acento-cabine-estreita"].map((a) => `dados/asr/transcricoes-dev-voz-${a}-turbo.json`)] },
  { ferramenta: "guarda-de-seguranca", linhas: [2168, 2211], args: ["ferramentas/guarda-de-seguranca.mjs"], ambiente: {},
    entradas: ["dados/gabarito.csv", "dados/sondas/guarda.csv", "dados/sondas/reivindicacao.csv", "dados/sondas/interferencia.csv",
      "dados/sondas/alerta.csv", "dados/indice.json", "dados/vocabulario.json", "dados/simbolos.json", "dados/aparencia.json",
      "dados/orientacao.json"] },
  // 2215 a 2220 sao de antes da correcao do dialogo (plano 2026-11-05-alerta-
  // em-dois-turnos): reproduzem em 3b787e1, nao no HEAD.
  { ferramenta: "alerta-dois-turnos", linhas: [2224, 2229], args: ["ferramentas/alerta-dois-turnos.mjs"], ambiente: {},
    entradas: ["dados/sondas/alerta.csv", "dados/indice.json", "dados/vocabulario.json", "dados/simbolos.json",
      "dados/aparencia.json", "dados/orientacao.json"] },
  { ferramenta: "alerta-dois-turnos", linhas: [2233, 2236], args: ["ferramentas/alerta-dois-turnos.mjs", "dados/sondas/dois-turnos.csv"],
    ambiente: {}, entradas: ["dados/sondas/dois-turnos.csv", "dados/indice.json", "dados/vocabulario.json", "dados/simbolos.json",
      "dados/aparencia.json", "dados/orientacao.json"] },
  { ferramenta: "sem-fala-asr", linhas: [2240, 2259], args: ["ferramentas/sem-fala-asr.mjs"], ambiente: { ASRS: "turbo" },
    entradas: ["dados/indice.json", "dados/vocabulario.json", "dados/simbolos.json", "dados/aparencia.json", "dados/orientacao.json",
      "dados/asr/transcricoes-dev-sem-fala-turbo.json"] },
  { ferramenta: "banda-asr", linhas: [2263, 2364], args: ["ferramentas/banda-asr.mjs"], ambiente: { ASRS: "small" },
    entradas: ["dados/gabarito.csv", "dados/indice.json", "dados/vocabulario.json", "dados/simbolos.json", "dados/aparencia.json",
      "dados/orientacao.json", ...["kokoro-acento-cabine", "kokoro-acento-cabine-estreita"].map((a) => `dados/asr/transcricoes-dev-voz-${a}-small.json`)] },
  { ferramenta: "sem-fala-asr", linhas: [2368, 2387], args: ["ferramentas/sem-fala-asr.mjs"], ambiente: { ASRS: "small" },
    entradas: ["dados/indice.json", "dados/vocabulario.json", "dados/simbolos.json", "dados/aparencia.json", "dados/orientacao.json",
      "dados/asr/transcricoes-dev-sem-fala-small.json"] },
  { ferramenta: "vad-portao", linhas: [2391, 2410], args: ["ferramentas/vad-portao.mjs"], ambiente: {},
    entradas: ["dados/asr/vad-portao.json"] },
  { ferramenta: "vad-portao", linhas: [2411, 2414], args: ["ferramentas/vad-portao.mjs"], ambiente: { DEPOIS_DE_VER: "1" },
    entradas: ["dados/asr/vad-portao.json", "dados/gabarito.csv", "dados/indice.json", "dados/vocabulario.json",
      "dados/simbolos.json", "dados/aparencia.json", "dados/orientacao.json",
      ...["kokoro-acento-cabine", "kokoro-acento-cabine-estreita"].map((a) => `dados/asr/transcricoes-dev-voz-${a}-turbo.json`)] },
  // 1987 a 1989 sao da primeira execucao, que lia o csv como texto e so contou
  // os turnos acima de 2 s (valores iguais aos de 1998, 2007 e 2016).
  { ferramenta: "latencia-desfecho", linhas: [1990, 2016], ambiente: SEM_GUARDA,
    args: ["ferramentas/latencia-desfecho.mjs", ...["2026-10-31-034614", "2026-11-04-215820", "2026-11-04-221640"]
      .map((c) => `dados/latencia/latencia-${c}.csv`)],
    entradas: ["2026-10-31-034614", "2026-11-04-215820", "2026-11-04-221640"].map((c) => `dados/latencia/latencia-${c}.csv`) },
];

// As linhas anteriores a 1a07c0b mediram o roteador de 31/10: casamento por
// substring e o conect2ai antes do manual. O padrao mudou em 05/11 (plano
// 2026-11-05-interferencia-entre-dominios), e sob ruido uma transcricao muda
// de dominio; refazer a linha antiga com o padrao novo mediria outro sistema.
// Conferencia medida depois da mudanca e antes da guarda de seguranca declara
// `ambiente: SEM_GUARDA`; a medida depois da guarda declara `ambiente: {}`.
const ROTEAMENTO_DE_31_10 = { ...SEM_GUARDA, CONECT2AI_CASAMENTO: "substring", CONECT2AI_ANTES_DO_MANUAL: "1" };

// `config.csv` separa as rodadas da latencia-desfecho, que gravam as mesmas metricas.
const chave = (l) => `${l.metrica}|${l.config?.configuracao ?? ""}|${l.config?.csv ?? ""}`;
const mesmo = (a, b) => a === b || (Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) < 1e-12);

/**
 * Casa as linhas citadas com as novas pela metrica (e configuracao da
 * ablacao). Linha nova que nao foi citada e ignorada; citada sem par e falta.
 * @returns {{iguais:number, diferentes:Array, faltam:Array}}
 */
export function compararLinhas(citadas, novas) {
  const porChave = new Map(novas.map((l) => [chave(l), l]));
  const r = { iguais: 0, diferentes: [], faltam: [] };
  for (const c of citadas) {
    const n = porChave.get(chave(c.linha));
    if (!n) { r.faltam.push(c.numero); continue; }
    const campos = ["acertos", "total", "valor"].filter((k) => !mesmo(c.linha[k] ?? null, n[k] ?? null));
    if (campos.length) r.diferentes.push({ numero: c.numero, metrica: c.linha.metrica,
      antes: campos.map((k) => `${k} ${c.linha[k]}`).join(", "), agora: campos.map((k) => `${k} ${n[k]}`).join(", ") });
    else r.iguais++;
  }
  return r;
}

/** Le um arquivo no formato do sha256sum: "<hash>  <caminho>" por linha. */
export const lerCompromissos = (texto) => new Map(texto.split("\n").filter(Boolean).map((l) => {
  const [hash, ...resto] = l.trim().split(/\s+/);
  return [resto.join(" "), hash];
}));

/** Situacao de uma entrada fora do git contra o compromisso commitado. */
export function situacaoLocal(caminho, compromissos, hashDe) {
  if (!existsSync(path.join(servidor, caminho))) return "ausente";
  const esperado = compromissos.get(caminho);
  if (!esperado) return "sem compromisso";
  return hashDe(caminho) === esperado ? "hash confere" : "hash DIFERENTE";
}

export const sha256 = (caminho) => createHash("sha256").update(readFileSync(path.join(servidor, caminho))).digest("hex");

function noGit(caminho) {
  try {
    return execFileSync("git", ["ls-files", "--error-unmatch", caminho], { cwd: servidor, stdio: "pipe" }).length > 0;
  } catch { return false; }
}

const principal = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (principal && process.argv.includes("--comprometer")) {
  // Grava o SHA-256 das entradas fora do git que existem nesta maquina. So se
  // roda quando uma entrada local nova entra numa conferencia.
  const { writeFile } = await import("node:fs/promises");
  const locais = [...new Set([...CONFERENCIAS.flatMap((k) => k.entradas), ...OUTRAS_ENTRADAS_LOCAIS])].filter((e) => !noGit(e)).sort();
  const ausentes = locais.filter((e) => !existsSync(path.join(servidor, e)));
  if (ausentes.length) {
    console.error(`recusado: entrada declarada que nao existe: ${ausentes.join(", ")}`);
    process.exit(1);
  }
  await writeFile(path.join(servidor, COMPROMISSOS), locais.map((e) => `${sha256(e)}  ${e}`).join("\n") + "\n", "utf8");
  console.log(`${locais.length} compromissos em ${COMPROMISSOS}`);
} else if (principal) {
  const registro = (await readFile(path.join(servidor, "dados/registro/experimentos.jsonl"), "utf8")).split("\n");
  const compromissos = lerCompromissos(await readFile(path.join(servidor, COMPROMISSOS), "utf8").catch(() => ""));
  const tmp = await mkdtemp(path.join(tmpdir(), "conferir-"));
  const totais = { citadas: 0, iguais: 0, diferentes: 0, naoConferiveis: 0, foraDoGit: 0, locais: 0, hashConfere: 0 };
  try {
    for (const [i, k] of CONFERENCIAS.entries()) {
      const citadas = [];
      for (let n = k.linhas[0]; n <= k.linhas[1]; n++) {
        const linha = JSON.parse(registro[n - 1]);
        if (linha.ferramenta === k.ferramenta) citadas.push({ numero: n, linha });
      }
      totais.citadas += citadas.length;
      const fora = k.entradas.filter((e) => !noGit(e));
      totais.foraDoGit += fora.length ? 1 : 0;
      const situacoes = fora.map((e) => [e, situacaoLocal(e, compromissos, sha256)]);
      totais.locais += situacoes.length;
      totais.hashConfere += situacoes.filter(([, s]) => s === "hash confere").length;
      const desvio = path.join(tmp, `registro-${i}.jsonl`);
      const rotulo = `${k.ferramenta} (linhas ${k.linhas[0]} a ${k.linhas[1]})`;
      try {
        execFileSync(process.execPath, k.args.map((a) => a.replace("{tmp}", tmp)),
          { cwd: servidor, stdio: "pipe", env: { ...process.env, ...ENTRADA_ANTERIOR, ...(k.ambiente ?? ROTEAMENTO_DE_31_10), REGISTRO_EXPERIMENTOS: desvio, NODE_TEST_CONTEXT: "" } });
      } catch (e) {
        totais.naoConferiveis += citadas.length;
        console.log(`${rotulo}: NAO CONFERIVEL (${String(e.stderr ?? e.message).trim().split("\n")[0].slice(0, 120)})`);
        continue;
      }
      const novas = (await readFile(desvio, "utf8").catch(() => "")).split("\n").filter(Boolean).map((l) => JSON.parse(l));
      const r = compararLinhas(citadas, novas);
      totais.iguais += r.iguais;
      totais.diferentes += r.diferentes.length + r.faltam.length;
      const estado = r.diferentes.length || r.faltam.length ? "DIFERENTE" : "igual";
      console.log(`${rotulo}: ${estado}, ${r.iguais}/${citadas.length} iguais` +
        (fora.length ? `; fora do git: ${fora.length} de ${k.entradas.length} entradas` : "; entradas todas no git"));
      for (const d of r.diferentes) console.log(`   linha ${d.numero} ${d.metrica}: registro ${d.antes}, agora ${d.agora}`);
      for (const n of r.faltam) console.log(`   linha ${n}: a ferramenta de hoje nao produz mais esta metrica`);
      for (const [e, s] of situacoes) if (s !== "hash confere") console.log(`   entrada ${e}: ${s}`);
    }
    for (const e of OUTRAS_ENTRADAS_LOCAIS) {
      const sit = situacaoLocal(e, compromissos, sha256);
      totais.locais++;
      if (sit === "hash confere") totais.hashConfere++;
      else console.log(`entrada local ${e}: ${sit}`);
    }
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
  console.log(`\n${totais.iguais}/${totais.citadas} linhas iguais, ${totais.diferentes} diferentes, ` +
    `${totais.naoConferiveis} nao conferiveis; ${totais.foraDoGit} de ${CONFERENCIAS.length} conferencias com entrada fora do git; ` +
    `${totais.hashConfere}/${totais.locais} entradas locais com hash igual ao compromisso`);
  await registrar("conferir-afirmacoes", { conjunto: "dev", config: { base: "HEAD", conferencias: CONFERENCIAS.length },
    medidas: [
      { metrica: "linhas_iguais", acertos: totais.iguais, total: totais.citadas, valor: totais.iguais / totais.citadas },
      { metrica: "conferencias_com_entrada_fora_do_git", acertos: totais.foraDoGit, total: CONFERENCIAS.length,
        valor: totais.foraDoGit / CONFERENCIAS.length },
      { metrica: "entradas_locais_com_hash_igual", acertos: totais.hashConfere, total: totais.locais,
        valor: totais.locais ? totais.hashConfere / totais.locais : 0 },
    ] });
  process.exitCode = totais.diferentes || totais.naoConferiveis || totais.hashConfere < totais.locais ? 1 : 0;
}
