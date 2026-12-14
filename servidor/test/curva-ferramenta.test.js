// A curva de operacao mede so o dev, como a ablacao. O segundo teste prende a
// fiacao: se a constante nao chegasse ao dominio, todas as linhas de mesmo
// limiar sairiam iguais e nenhum outro teste reprovaria.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { lerCsv } from "../ferramentas/medicao.mjs";

const ferramenta = fileURLToPath(new URL("../ferramentas/curva-operacao.mjs", import.meta.url));

test("a curva recusa reserva e tudo com mensagem propria", () => {
  for (const arg of ["reserva", "tudo"]) {
    const r = spawnSync(process.execPath, [ferramenta, arg], { encoding: "utf8", timeout: 20000 });
    assert.equal(r.status, 1, arg);
    assert.match(r.stderr, /a curva mede so o conjunto dev/, arg);
  }
});

test("a curva grava a grade, a constante chega ao dominio e o ponto atual e o da avaliacao", () => {
  const pasta = mkdtempSync(path.join(tmpdir(), "curva-"));
  try {
    const r = spawnSync(process.execPath, [ferramenta, "--saida", pasta], { encoding: "utf8", timeout: 120000 });
    assert.equal(r.status, 0, r.stderr);
    const [arquivo] = readdirSync(pasta).filter((f) => /^curva-.*\.csv$/.test(f));
    const linhas = lerCsv(readFileSync(path.join(pasta, arquivo), "utf8"));
    assert.equal(linhas.length, 10 * 15);
    // "sem" fica fora: ela desliga a massa por outra chave e difere mesmo sem a
    // constante chegar ao dominio.
    const noLimiar = linhas.filter((l) => l.limiar === "0.15" && l.constante !== "sem");
    assert.ok(new Set(noLimiar.map((l) => l.recusa_acertos + "/" + l.manual_acertos)).size > 1,
      "todas as constantes iguais no mesmo limiar");
    const atual = linhas.filter((l) => l.atual === "true");
    assert.equal(atual.length, 1);
    assert.equal(atual[0].constante, "7");
  } finally {
    rmSync(pasta, { recursive: true, force: true });
  }
});

test("a varredura antiga do limiar tambem recusa reserva e tudo", () => {
  const varrer = fileURLToPath(new URL("../ferramentas/varrer-limiar.mjs", import.meta.url));
  for (const arg of ["reserva", "tudo"]) {
    const r = spawnSync(process.execPath, [varrer, arg], { encoding: "utf8", timeout: 20000 });
    assert.equal(r.status, 1, arg);
    assert.match(r.stderr, /a varredura do limiar mede so o conjunto dev/, arg);
  }
  const r = spawnSync(process.execPath, [varrer], { encoding: "utf8", timeout: 60000 });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /^dev, \d+ perguntas/);
});
