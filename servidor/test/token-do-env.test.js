// O API_TOKEN sai do .env sem o resto do arquivo (src/config.js). Ate 06/11 o
// README mandava por o token no .env e o servidor nao o lia: de fora, nada
// entrava, e o telefone so conectava pelo cabo.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { tokenDoEnv, lerTokenDoEnv, escolherToken } from "../src/config.js";

const ENV = [
  "# Outra chave qualquer",
  "OUTRA_CHAVE=nao-e-o-token",
  "LLM_PROVEDOR=groq",
  "GROQ_API_KEY=chave-falsa",
  "",
  "# Chave para o telefone",
  "API_TOKEN=abc-123_XYZ",
].join("\r\n");

test("do .env sai so o API_TOKEN, com CRLF e comentarios", () => {
  assert.equal(tokenDoEnv(ENV), "abc-123_XYZ");
  assert.equal(tokenDoEnv('API_TOKEN="entre aspas"'), "entre aspas");
});

test("API_TOKEN vazio, comentado ou ausente: nenhum token", () => {
  assert.equal(tokenDoEnv("API_TOKEN="), null);
  assert.equal(tokenDoEnv("#API_TOKEN=comentado"), null);
  assert.equal(tokenDoEnv("OUTRA_CHAVE=x\nLLM_PROVEDOR=groq"), null);
});

test("ler o .env nao poe LLM_PROVEDOR nem as chaves no processo", () => {
  const pasta = mkdtempSync(join(tmpdir(), "farol-env-"));
  const antes = { llm: process.env.LLM_PROVEDOR, groq: process.env.GROQ_API_KEY };
  try {
    const caminho = join(pasta, ".env");
    writeFileSync(caminho, ENV);
    assert.equal(lerTokenDoEnv(caminho), "abc-123_XYZ");
    assert.equal(process.env.LLM_PROVEDOR, antes.llm);
    assert.equal(process.env.GROQ_API_KEY, antes.groq);
    assert.equal(lerTokenDoEnv(join(pasta, "nao-existe")), null);
  } finally {
    rmSync(pasta, { recursive: true, force: true });
  }
});

test("o ambiente vale mais que o .env, e vazio no ambiente desliga", () => {
  const doArquivo = () => "do-arquivo";
  assert.equal(escolherToken(undefined, doArquivo), "do-arquivo");
  assert.equal(escolherToken("do-shell", doArquivo), "do-shell");
  assert.equal(escolherToken("", doArquivo), null);
});
