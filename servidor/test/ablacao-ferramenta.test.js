// A ablacao mede so o conjunto dev. O teste prende a recusa pela mensagem
// propria, como o da bancada de latencia: "tudo" contem a reserva, entao
// tambem e recusado, e so a mensagem distingue a recusa de um erro qualquer.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { lerCsv } from "../ferramentas/medicao.mjs";

const ferramenta = fileURLToPath(new URL("../ferramentas/ablacao.mjs", import.meta.url));

test("a ablacao recusa reserva e tudo com mensagem propria", () => {
  for (const arg of ["reserva", "RESERVA", "tudo"]) {
    const r = spawnSync(process.execPath, [ferramenta, arg], { encoding: "utf8", timeout: 20000 });
    assert.equal(r.status, 1, arg);
    assert.match(r.stderr, /a ablacao mede so o conjunto dev/, arg);
  }
});

// A fiacao das chaves. Os testes de dominio provam que cada chave age; este
// prova que a ferramenta passa a chave certa a cada linha. Se ela passasse {}
// a todas, a tabela sairia com linhas iguais e nenhum outro teste reprovaria.
// coringa e idf dos simbolos ficam de fora da comparacao: no dev nao movem
// nenhuma metrica, medido em 26/10.
const LINHAS = [
  "completa", "sem vocabulario", "sem aparencia", "sem corMultiplicativa", "sem coringa",
  "sem idf", "sem coberturaIdf", "sem massa", "sem idf e sem massa", "todas desligadas",
];

test("a ablacao grava todas as linhas, e as chaves chegam a cada uma", () => {
  const pasta = mkdtempSync(path.join(tmpdir(), "ablacao-"));
  try {
    const r = spawnSync(process.execPath, [ferramenta, "--saida", pasta], { encoding: "utf8", timeout: 60000 });
    assert.equal(r.status, 0, r.stderr);
    const arquivos = readdirSync(pasta).filter((f) => /^ablacao-.*\.csv$/.test(f));
    assert.equal(arquivos.length, 1);
    const linhas = lerCsv(readFileSync(path.join(pasta, arquivos[0]), "utf8"));
    assert.deepEqual(linhas.map((l) => l.configuracao), LINHAS);
    const metricas = Object.keys(linhas[0]).filter((c) => /_(acertos|total)$/.test(c));
    const completa = linhas[0];
    for (const nome of ["sem vocabulario", "sem aparencia", "sem massa"]) {
      const l = linhas.find((x) => x.configuracao === nome);
      assert.ok(metricas.some((c) => l[c] !== completa[c]), `${nome} igual a completa em todas as metricas`);
    }
  } finally {
    rmSync(pasta, { recursive: true, force: true });
  }
});
