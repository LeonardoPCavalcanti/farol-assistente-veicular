// O servidor de verdade, num processo novo, pega o API_TOKEN do .env ao lado
// de src/ e deixa o resto do arquivo de fora. Roda uma copia do config.js numa
// pasta temporaria, para nao depender do .env desta maquina.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, copyFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const CONFIG = fileURLToPath(new URL("../src/config.js", import.meta.url));

function configEm(envTexto, ambiente = {}) {
  const pasta = mkdtempSync(join(tmpdir(), "farol-config-"));
  try {
    mkdirSync(join(pasta, "src"));
    copyFileSync(CONFIG, join(pasta, "src", "config.js"));
    // O config importa o catalogo de vozes: vai junto na copia.
    mkdirSync(join(pasta, "src", "provedores"), { recursive: true });
    copyFileSync(fileURLToPath(new URL("../src/provedores/vozes.js", import.meta.url)), join(pasta, "src", "provedores", "vozes.js"));
    if (envTexto !== null) writeFileSync(join(pasta, ".env"), envTexto);
    const limpo = { ...process.env, ...ambiente };
    for (const k of ["API_TOKEN", "LLM_PROVEDOR", "GROQ_API_KEY"]) if (!(k in ambiente)) delete limpo[k];
    const r = spawnSync(process.execPath, ["--input-type=module", "-e",
      `const { config } = await import(${JSON.stringify("file:///" + join(pasta, "src", "config.js").replaceAll("\\", "/"))});
       console.log(JSON.stringify({ token: config.tokenApi, llm: process.env.LLM_PROVEDOR ?? null }));`],
    { encoding: "utf8", env: limpo, cwd: pasta });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split("\n").pop());
  } finally {
    rmSync(pasta, { recursive: true, force: true });
  }
}

test("npm start sem API_TOKEN no shell: o token vem do .env, o LLM_PROVEDOR nao", () => {
  assert.deepEqual(configEm("LLM_PROVEDOR=groq\nAPI_TOKEN=do-arquivo\n"), { token: "do-arquivo", llm: null });
});

test("sem .env, ou com API_TOKEN vazio no shell: sem token", () => {
  assert.deepEqual(configEm(null), { token: null, llm: null });
  assert.deepEqual(configEm("API_TOKEN=do-arquivo\n", { API_TOKEN: "" }), { token: null, llm: null });
});
