// Regra de contaminacao do dado de treino: pagina canonica do gabarito e as
// vizinhas ficam fora, como origem e como contexto.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { lerCsv } from "../src/api.js";
import { paginasProibidas, trechosPermitidos, contextoLimpo, montarExemplo, mensagemDeCota, escolherContexto } from "../ferramentas/gerar-treino.mjs";

test("pagina canonica e as vizinhas sao proibidas, de dev e de reserva", () => {
  const g = [{ fonte_canonica: "manual p.211" }, { fonte_canonica: "manual p.163 e p.164" }, { fonte_canonica: "" }];
  assert.deepEqual([...paginasProibidas(g)].sort((a, b) => a - b), [162, 163, 164, 165, 210, 211, 212]);
  assert.deepEqual([...paginasProibidas(g, 0)].sort((a, b) => a - b), [163, 164, 211]);
});

test("no gabarito real, nenhum trecho permitido e de pagina citada por pergunta alguma", async () => {
  const g = lerCsv(await readFile(new URL("../dados/gabarito.csv", import.meta.url), "utf8"));
  const indice = JSON.parse(await readFile(new URL("../dados/indice.json", import.meta.url), "utf8"));
  const proibidas = paginasProibidas(g);
  const permitidos = trechosPermitidos(indice.trechos, proibidas);
  assert.ok(g.some((c) => c.conjunto === "reserva" && /p\.\d+/.test(c.fonte_canonica)), "a reserva entra na regra");
  for (const c of g) {
    for (const m of String(c.fonte_canonica).matchAll(/p\.\s*(\d+)/g)) {
      assert.ok(!permitidos.some((t) => Math.abs(t.pagina - Number(m[1])) <= 1), `${c.id} p.${m[1]}`);
    }
  }
  assert.ok(permitidos.length > 400, `sobram ${permitidos.length} trechos para gerar`);
});

test("contexto com qualquer trecho de pagina proibida e descartado", () => {
  const proibidas = new Set([211]);
  assert.equal(contextoLimpo([{ pagina: 50 }, { pagina: 80 }], proibidas), true);
  assert.equal(contextoLimpo([{ pagina: 50 }, { pagina: 211 }], proibidas), false);
});

test("exemplo e a conversa de producao mais a resposta, e resposta vazia nao entra", () => {
  const mensagens = [{ role: "system", content: "S" }, { role: "user", content: "U" }];
  const ex = montarExemplo({ mensagens, resposta: "  Fica no porta-malas.  ", origem: { trecho: "p50-1" } });
  assert.deepEqual(ex.messages, [...mensagens, { role: "assistant", content: "Fica no porta-malas." }]);
  assert.equal(ex.origem.trecho, "p50-1");
  assert.throws(() => montarExemplo({ mensagens, resposta: "  ", origem: {} }), /sem resposta/);
});

// A cota diaria do professor acaba no meio da rodada longa (29/10, 200 mil
// tokens no gpt-oss-120b): isso e o fim da rodada, nao queda com stack trace.
test("cota esgotada para limpo e diz que retoma; outro erro nao e engolido", () => {
  const m = mensagemDeCota({ status: 429, message: "rate limit" }, 4, "dados/treino/bruto.jsonl");
  assert.match(m, /cota do professor esgotada depois de 4 exemplo/);
  assert.match(m, /retoma de onde parou/);
  assert.equal(mensagemDeCota({ status: 500 }, 4, "x"), null);
  assert.equal(mensagemDeCota(new TypeError("bug"), 0, "x"), null);
});

// Opcao (d): o proibido sai, o proximo da busca entra, na ordem, e o ruido fica.
test("opcao d repoe o trecho proibido pelo proximo da busca, mantendo a ordem", () => {
  const proibidas = new Set([20, 30]);
  const c = [10, 20, 11, 30, 12, 13, 14].map((pagina, i) => ({ id: `t${i}`, pagina }));
  const e = escolherContexto(c, proibidas);
  assert.deepEqual(e.contexto.map((x) => x.pagina), [10, 11, 12, 13]);
  assert.equal(e.substituidos, 2);
  assert.ok(e.contexto.every((x) => !proibidas.has(x.pagina)));
  // Sem 4 permitidos nao ha exemplo: contexto menor mudaria o molde.
  assert.equal(escolherContexto(c.slice(0, 4), proibidas), null);
  assert.deepEqual(escolherContexto([{ pagina: 1 }, { pagina: 2 }, { pagina: 3 }, { pagina: 4 }], proibidas).substituidos, 0);
});
