// A recusa do conjunto, uma so para as tres ferramentas que medem o dev
// (ablacao, robustez, congelador). Com tres copias, cada uma recusava de um
// jeito: a ablacao e a robustez nem aceitavam o "dev" escrito, e so o
// congelador conhecia --marco.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import * as comum from "../ferramentas/comum.mjs";

const MSG = { reserva: "recusado: reserva", tudo: "recusado: tudo" };

test("recusaDoConjunto aceita dev escrito e o tira dos argumentos", () => {
  const r = comum.recusaDoConjunto?.(["dev", "--max", "2"], MSG);
  assert.deepEqual(r, { recusa: null, conjunto: "dev", resto: ["--max", "2"] });
  assert.deepEqual(comum.recusaDoConjunto?.(["--saida", "x"], MSG), { recusa: null, conjunto: "dev", resto: ["--saida", "x"] });
});

test("recusaDoConjunto recusa reserva e tudo, cada um com a mensagem da ferramenta", () => {
  assert.equal(comum.recusaDoConjunto?.(["reserva"], MSG)?.recusa, "recusado: reserva");
  assert.equal(comum.recusaDoConjunto?.(["RESERVA", "--marco"], MSG)?.recusa, "recusado: reserva");
  assert.equal(comum.recusaDoConjunto?.(["tudo"], MSG)?.recusa, "recusado: tudo");
  // Sem mensagem propria para tudo, vale a da reserva.
  assert.equal(comum.recusaDoConjunto?.(["tudo"], { reserva: "so dev" })?.recusa, "so dev");
});

test("recusaDoConjunto com aceitaMarco: reserva so com --marco, tudo nunca", () => {
  const opc = { ...MSG, aceitaMarco: true };
  assert.deepEqual(comum.recusaDoConjunto?.(["reserva", "--marco", "--max", "1"], opc),
    { recusa: null, conjunto: "reserva", resto: ["--marco", "--max", "1"] });
  assert.equal(comum.recusaDoConjunto?.(["reserva"], opc)?.recusa, "recusado: reserva");
  assert.equal(comum.recusaDoConjunto?.(["tudo", "--marco"], opc)?.recusa, "recusado: tudo");
});

// Sem LLM, sem chave e sem embeddings: nenhuma destas ferramentas pode chegar
// a rede mesmo que a recusa quebre.
const ambienteSeguro = () => {
  const env = { ...process.env };
  for (const k of ["LLM_PROVEDOR", "GROQ_API_KEY", "OPENAI_API_KEY", "EMB_PROVEDOR"]) delete env[k];
  return env;
};
const rodar = (n, args) => spawnSync(process.execPath, [fileURLToPath(new URL(`../ferramentas/${n}`, import.meta.url)), ...args],
  { encoding: "utf8", timeout: 30000, env: ambienteSeguro() });

test("ablacao e robustez aceitam dev escrito (param no argumento seguinte, nao no dev)", () => {
  for (const n of ["ablacao.mjs", "robustez.mjs"]) {
    const r = rodar(n, ["dev", "--nada"]);
    assert.equal(r.status, 1, n);
    assert.match(r.stderr, /argumento desconhecido: --nada/, n);
  }
});

test("a ajuda de argumentos do congelador cita --marco", () => {
  const r = rodar("congelar-respostas.mjs", ["--nada"]);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /--marco/);
});
