// O registro de experimentos e de onde o capitulo de resultados se gera: uma
// linha por metrica, so acrescentada, e com a procedencia em toda linha.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { registrar, configComIndice } from "../ferramentas/comum.mjs";
import { temMudancaRelevante } from "../src/banco/versao.js";

const rodada = {
  conjunto: "dev",
  config: { limiar: 0.275, constanteMassa: 7 },
  medidas: [
    { metrica: "manual", acertos: 8, total: 24, valor: 8 / 24 },
    { metrica: "recusa", acertos: 14, total: 14, valor: 1 },
  ],
};

test("registrar acrescenta uma linha por metrica, com data, commit e configuracao", async () => {
  const arquivo = path.join(await mkdtemp(path.join(tmpdir(), "registro-")), "sub", "experimentos.jsonl");
  await registrar("ablacao", rodada, arquivo);
  const linhas = (await readFile(arquivo, "utf8")).trim().split("\n").map((l) => JSON.parse(l));
  assert.equal(linhas.length, 2);
  assert.deepEqual(linhas.map((l) => l.metrica), ["manual", "recusa"]);
  for (const l of linhas) {
    assert.equal(l.ferramenta, "ablacao");
    assert.equal(l.conjunto, "dev");
    // Desde o segundo marco a entrada de simbolos padrao vai na linha.
    assert.deepEqual(l.config, configComIndice(rodada.config));
    assert.match(l.commit, /^([0-9a-f]{7,}(\+mod)?|desconhecida)$/);
    assert.match(l.data, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/);
  }
  assert.deepEqual([linhas[0].acertos, linhas[0].total], [8, 24]);
});

test("registrar nunca reescreve: a segunda rodada vem embaixo da primeira", async () => {
  const arquivo = path.join(await mkdtemp(path.join(tmpdir(), "registro-")), "experimentos.jsonl");
  await writeFile(arquivo, '{"antiga":true}\n', "utf8");
  await registrar("ablacao", rodada, arquivo);
  const linhas = (await readFile(arquivo, "utf8")).trim().split("\n");
  assert.equal(linhas.length, 3);
  assert.equal(linhas[0], '{"antiga":true}');
});

test("registrar recusa metrica sem valor numerico em vez de gravar null", async () => {
  const arquivo = path.join(await mkdtemp(path.join(tmpdir(), "registro-")), "experimentos.jsonl");
  await assert.rejects(
    registrar("ablacao", { ...rodada, medidas: [{ metrica: "manual", valor: NaN }] }, arquivo),
    /manual sem valor numerico/,
  );
});

test("ferramenta subida por um teste nao grava no registro real", async () => {
  const real = fileURLToPath(new URL("../dados/registro/experimentos.jsonl", import.meta.url));
  const antes = existsSync(real) ? await readFile(real, "utf8") : null;
  const env = { ...process.env };
  delete env.REGISTRO_EXPERIMENTOS;
  const codigo = `import { registrar } from ${JSON.stringify(new URL("../ferramentas/comum.mjs", import.meta.url).href)};
    await registrar("teste", { conjunto: "dev", config: {}, medidas: [{ metrica: "x", valor: 1 }] });`;
  const r = spawnSync(process.execPath, ["--input-type=module", "-e", codigo], { encoding: "utf8", env });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /fora do registro/);
  assert.equal(existsSync(real) ? await readFile(real, "utf8") : null, antes);
});

test("o registro modificado nao suja a arvore: a segunda rodada nao sai +mod pela primeira", () => {
  assert.equal(temMudancaRelevante(" M servidor/dados/registro/experimentos.jsonl\n"), false);
});
