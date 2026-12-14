// A bancada de robustez mede so o conjunto dev, como a ablacao. O teste prende
// a recusa pela mensagem propria, e uma rodada sem embeddings: as colunas
// vetoriais tem de faltar com o motivo dito, nao sair zeradas.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { lerCsv } from "../ferramentas/medicao.mjs";

const ferramenta = fileURLToPath(new URL("../ferramentas/robustez.mjs", import.meta.url));
const semEmbeddings = () => {
  const env = { ...process.env };
  delete env.EMB_PROVEDOR;
  return env;
};

test("a robustez recusa reserva e tudo com mensagem propria", () => {
  for (const arg of ["reserva", "RESERVA", "tudo"]) {
    const r = spawnSync(process.execPath, [ferramenta, arg], { encoding: "utf8", timeout: 20000, env: semEmbeddings() });
    assert.equal(r.status, 1, arg);
    assert.match(r.stderr, /a robustez mede so o conjunto dev/, arg);
  }
});

test("sem EMB_PROVEDOR mede os dois metodos lexicais, grava os tres CSV e diz por que falta o vetorial", () => {
  const pasta = mkdtempSync(path.join(tmpdir(), "robustez-"));
  try {
    const r = spawnSync(process.execPath, [ferramenta, "--saida", pasta], { encoding: "utf8", timeout: 120000, env: semEmbeddings() });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /vetorial e hibrido fora: EMB_PROVEDOR/);
    const achar = (re) => {
      const f = readdirSync(pasta).filter((n) => re.test(n));
      assert.equal(f.length, 1, String(re));
      return lerCsv(readFileSync(path.join(pasta, f[0]), "utf8"));
    };
    const porSemente = achar(/^robustez-\d{4}-.*\.csv$/);
    const resumo = achar(/^robustez-resumo-.*\.csv$/);
    const perguntas = achar(/^robustez-perguntas-.*\.csv$/);

    const metricas = new Set(resumo.map((l) => l.metrica));
    for (const m of ["lexical_top1", "lexical_top4", "lexical_top5", "vocabulario_top1", "vocabulario_top4", "vocabulario_top5",
      "roteamento", "roteamento_simbolos", "identificacao", "recusa", "pagina_exata_fixa"]) assert.ok(metricas.has(m), m);
    // O top-4 e o que o LLM le; fica entre o top-1 e o top-5 em toda condicao.
    for (const l of porSemente.filter((x) => x.metrica === "vocabulario_top4")) {
      const de = (k) => Number(porSemente.find((x) => x.nivel === l.nivel && x.semente === l.semente && x.metrica === k).acertos);
      assert.ok(de("vocabulario_top1") <= Number(l.acertos) && Number(l.acertos) <= de("vocabulario_top5"), `${l.nivel} ${l.semente}`);
    }
    assert.ok(![...metricas].some((m) => /vetorial|hibrido/.test(m)), [...metricas].join(" "));

    for (const nivel of ["limpo", "leve", "medio", "pesado"]) {
      const sementes = new Set(porSemente.filter((l) => l.nivel === nivel).map((l) => l.semente));
      assert.equal(sementes.size, 5, nivel);
    }
    // limpo nao depende da semente: faixa nula e pergunta intacta.
    for (const l of resumo.filter((x) => x.nivel === "limpo")) assert.equal(l.minimo, l.maximo, l.metrica);
    for (const l of perguntas.filter((x) => x.nivel === "limpo")) assert.equal(l.ruidosa, l.pergunta);
    // O pesado sempre insere muleta, entao nenhuma pergunta passa intacta.
    for (const l of perguntas.filter((x) => x.nivel === "pesado")) assert.notEqual(l.ruidosa, l.pergunta, l.id);
  } finally {
    rmSync(pasta, { recursive: true, force: true });
  }
});

// O denominador fixo e a garantia central da tabela: se o total mudasse com o
// nivel, a pergunta que o ruido tira do roteamento sairia da conta e a perda
// sumiria. Cada metrica tem o mesmo total em todo nivel e semente.
test("o total de cada metrica e o mesmo em todos os niveis, igual ao do limpo", () => {
  const pasta = mkdtempSync(path.join(tmpdir(), "robustez-"));
  try {
    const r = spawnSync(process.execPath, [ferramenta, "--saida", pasta], { encoding: "utf8", timeout: 120000, env: semEmbeddings() });
    assert.equal(r.status, 0, r.stderr);
    const f = readdirSync(pasta).filter((n) => /^robustez-\d{4}-.*\.csv$/.test(n));
    const linhas = lerCsv(readFileSync(path.join(pasta, f[0]), "utf8"));
    for (const metrica of ["lexical_top5", "vocabulario_top1", "pagina_exata_fixa", "pagina_perto_fixa"]) {
      const ls = linhas.filter((l) => l.metrica === metrica);
      const limpo = ls.find((l) => l.nivel === "limpo").total;
      for (const l of ls) assert.equal(l.total, limpo, `${metrica} ${l.nivel} semente ${l.semente}`);
    }
  } finally {
    rmSync(pasta, { recursive: true, force: true });
  }
});
