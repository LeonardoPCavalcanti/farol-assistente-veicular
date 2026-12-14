// Complemento do treino: as secoes das perguntas genericas ficam fora, o
// filtro pega pagina proibida na origem e no contexto, e nenhuma pergunta de
// recusa escrita a mao repete pergunta de avaliacao.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { lerCsv } from "../src/api.js";
import { paginasDasSondas, paginasDoContexto, exemploContaminado, perguntaPorMolde, dividir, PERGUNTAS_FORA, perguntaDeAvaliacao } from "../ferramentas/complementar-treino.mjs";

const exemplo = (paginaOrigem, paginas) => ({
  messages: [{ role: "system", content: "s" },
    { role: "user", content: `Trechos do manual:\n\n${paginas.map((p) => `[pagina ${p}]\ntexto que cita a → Página 87.`).join("\n\n")}\n\nPergunta: x` },
    { role: "assistant", content: "r" }],
  origem: { pagina: paginaOrigem },
});

test("a janela da secao sondada e a mesma de naJanela: 2 antes a 12 depois", () => {
  const p = paginasDasSondas([{ pagina_da_secao: "29" }, { pagina_da_secao: "" }, { pagina_da_secao: "100" }]);
  assert.deepEqual([...p].filter((n) => n < 60).sort((a, b) => a - b), [27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41]);
  assert.ok(p.has(98) && p.has(112) && !p.has(97) && !p.has(113));
  // fora de escopo nao tem secao: nao proibe pagina nenhuma (nem a pagina 0 a 12)
  assert.equal(paginasDasSondas([{ pagina_da_secao: "" }]).size, 0);
});

test("contexto: so as marcas [pagina N] contam, nao a remissao dentro do texto", () => {
  assert.deepEqual(paginasDoContexto(exemplo(10, [167, 20])), [167, 20]);
});

test("exemplo contaminado pela origem ou por qualquer trecho do contexto", () => {
  const proibidas = new Set([30, 87]);
  assert.equal(exemploContaminado(exemplo(30, [10, 11]), proibidas), true);
  assert.equal(exemploContaminado(exemplo(10, [11, 30]), proibidas), true);
  // A pagina 87 so aparece como remissao no texto: nao foi lida como trecho.
  assert.equal(exemploContaminado(exemplo(10, [11, 12]), proibidas), false);
  assert.equal(exemploContaminado({ ...exemplo(null, [11]), origem: { pagina: null } }, proibidas), false);
});

test("pergunta por molde usa os dois termos mais raros e desiste de trecho pobre", () => {
  const idf = (t) => ({ calibragem: 5, estepe: 4, pneus: 1 }[t] ?? 0.5);
  assert.equal(perguntaPorMolde("Os pneus e o estepe pedem calibragem", idf, 0), "o que o manual diz sobre calibragem e estepe");
  assert.equal(perguntaPorMolde("12 34 de a o", idf, 0), null);
});

test("divisao: validacao de 10%, sem perder nem repetir exemplo, igual com a mesma semente", () => {
  const ex = Array.from({ length: 50 }, (_, i) => i);
  const d = dividir(ex, 7);
  assert.equal(d.validacao.length, 5);
  assert.deepEqual([...d.treino, ...d.validacao].sort((a, b) => a - b), ex);
  assert.deepEqual(dividir(ex, 7), d);
});

test("nenhuma pergunta de recusa repete o gabarito ou as sondas", async () => {
  const normal = (s) => String(s).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  const palavras = (s) => new Set(normal(s).split(" ").filter((w) => w.length > 3));
  const avaliacao = [
    ...lerCsv(await readFile(new URL("../dados/gabarito.csv", import.meta.url), "utf8")),
    ...lerCsv(await readFile(new URL("../dados/sondas/genericas.csv", import.meta.url), "utf8")),
  ].map((c) => c.pergunta);
  const parecidas = [];
  for (const p of PERGUNTAS_FORA) {
    const a = palavras(p);
    for (const q of avaliacao) {
      const b = palavras(q);
      const comuns = [...a].filter((w) => b.has(w)).length;
      const uniao = new Set([...a, ...b]).size;
      // So a pergunta do treino vai na mensagem: o teste nao imprime a reserva.
      if (normal(p) === normal(q) || (uniao && comuns / uniao >= 0.6)) parecidas.push(p);
    }
  }
  assert.deepEqual(parecidas, []);
  assert.equal(new Set(PERGUNTAS_FORA).size, PERGUNTAS_FORA.length);
});

test("pergunta do professor igual a uma de avaliacao e reconhecida, com acento e pontuacao", () => {
  const ex = (q) => ({ messages: [{ role: "system", content: "s" }, { role: "user", content: `Trechos do manual:

[pagina 9]
Pergunta: de dentro do trecho

Pergunta: ${q}` }] });
  const avaliacao = new Set(["como troco a lampada do farol"]);
  assert.equal(perguntaDeAvaliacao(ex("Como troco a lâmpada do farol?"), avaliacao), true);
  assert.equal(perguntaDeAvaliacao(ex("como troco a lampada da lanterna"), avaliacao), false);
});
