// A prova de conceito do detector mede so o dev, como a ablacao.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ferramenta = fileURLToPath(new URL("../ferramentas/mal-ouvido.mjs", import.meta.url));

test("o detector recusa reserva e tudo com mensagem propria", () => {
  for (const arg of ["reserva", "tudo"]) {
    const r = spawnSync(process.execPath, [ferramenta, arg], { encoding: "utf8", timeout: 20000 });
    assert.equal(r.status, 1, arg);
    assert.match(r.stderr, /o detector se mede so no conjunto dev/, arg);
  }
});
