// As tres ferramentas do julgamento pela linha de comando. O que importa aqui e
// o que sai no terminal: a concordancia sem o julgamento do autor nao pode
// imprimir rotulo nem id por pergunta, e o congelador recusa a reserva antes de
// carregar qualquer coisa. Nenhum teste chama rede: o congelador e o
// prejulgador param na validacao dos argumentos.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { CLASSES } from "../src/api.js";

const ferramenta = (n) => fileURLToPath(new URL(`../ferramentas/${n}`, import.meta.url));
const rodar = (n, args) => spawnSync(process.execPath, [ferramenta(n), ...args], { encoding: "utf8", timeout: 30000 });

function montarPasta() {
  const dir = mkdtempSync(path.join(tmpdir(), "concordancia-"));
  const lacrado = path.join(dir, "lacrado");
  mkdirSync(lacrado);
  const congelado = path.join(dir, "respostas-dev-x.json");
  const ids = ["G001", "G002", "G003", "G004"];
  writeFileSync(congelado, JSON.stringify({ respostas: ids.map((id) => ({ id, texto: "t" })) }));
  const juiz = (modelo, classes) => JSON.stringify({
    modelo, julgamentos: Object.fromEntries(ids.map((id, i) => [id, { classe: classes[i], texto_julgado: "t" }])),
  });
  writeFileSync(path.join(lacrado, "juiz-a-respostas-dev-x.json"),
    juiz("ma", ["correta_fundamentada", "incorreta", "recusa_correta", "recusa_incorreta"]));
  writeFileSync(path.join(lacrado, "juiz-b-respostas-dev-x.json"),
    juiz("mb", ["correta_fundamentada", "correta_sem_fundamento", "recusa_correta", "incorreta"]));
  return { dir, lacrado, congelado };
}

const semRotulo = (saida) => {
  for (const c of CLASSES) assert.equal(saida.includes(c), false, `imprimiu ${c}`);
  for (const id of ["G001", "G002", "G003", "G004"]) assert.equal(saida.includes(id), false, `imprimiu ${id}`);
};

test("concordancia sem o julgamento do Leo imprime kappa e nenhum rotulo", () => {
  const { dir, lacrado, congelado } = montarPasta();
  try {
    const r = rodar("concordancia.mjs", ["--congelado", congelado, "--lacrado", lacrado]);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /A x B: n 4, kappa/);
    assert.match(r.stdout, /discordancias 2/);
    semRotulo(r.stdout + r.stderr);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("concordancia com o julgamento do Leo imprime Leo x A, Leo x B e a lista", () => {
  const { dir, lacrado, congelado } = montarPasta();
  try {
    writeFileSync(path.join(dir, "julgamentos-respostas-dev-x.json"),
      JSON.stringify({ leo: { G002: { classe: "incorreta", texto_julgado: "t" } } }));
    const r = rodar("concordancia.mjs", ["--congelado", congelado, "--lacrado", lacrado]);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /leo x A/);
    assert.match(r.stdout, /G002\s+leo incorreta \| A incorreta \| B correta_sem_fundamento/);
    assert.equal(r.stdout.includes("G004"), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a amostra sorteia sem abrir a pasta dos juizes", () => {
  const { dir, congelado } = montarPasta();
  try {
    const args = ["--congelado", congelado, "--lacrado", path.join(dir, "nao-existe"), "--amostra", "2", "--semente", "7"];
    const r = rodar("concordancia.mjs", args);
    assert.equal(r.status, 0, r.stderr);
    const ids = r.stdout.trim().split("\n").at(-1).split(" ");
    assert.equal(ids.length, 2);
    assert.deepEqual(rodar("concordancia.mjs", args).stdout, r.stdout);
    for (const c of CLASSES) assert.equal(r.stdout.includes(c), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("o congelador recusa reserva e tudo com mensagem propria", () => {
  // Ambiente sem LLM, sem chave e sem embeddings, e saida numa pasta temporaria:
  // se a recusa quebrar, a ferramenta nao chega a Groq nem grava em dados/.
  const env = { ...process.env };
  for (const k of ["LLM_PROVEDOR", "GROQ_API_KEY", "EMB_PROVEDOR"]) delete env[k];
  const saida = mkdtempSync(path.join(tmpdir(), "congelar-recusa-"));
  try {
    for (const arg of ["reserva", "RESERVA", "tudo"]) {
      const r = spawnSync(process.execPath, [ferramenta("congelar-respostas.mjs"), arg, "--max", "1", "--saida", saida],
        { encoding: "utf8", timeout: 30000, env });
      assert.equal(r.status, 1, arg);
      assert.match(r.stderr, /recusado: o congelador/, arg);
    }
  } finally {
    rmSync(saida, { recursive: true, force: true });
  }
});

test("o prejulgador exige --congelado", () => {
  const r = rodar("prejulgar.mjs", []);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /falta --congelado/);
});
