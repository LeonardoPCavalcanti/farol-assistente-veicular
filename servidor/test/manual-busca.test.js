// A busca do manual exposta em pecas (criarBuscaManual) para a bancada de
// robustez medir cada metodo com os mesmos componentes do dominio. O teste
// prende que o dominio continua montando a ordem com essas mesmas pecas: se
// um dos dois mudasse sozinho, a robustez mediria um metodo que o dominio nao
// usa.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import * as manual from "../src/dominios/manual.js";

const ler = async (n) => JSON.parse(await readFile(new URL(`../dados/${n}`, import.meta.url), "utf8"));
const PERGUNTAS = [
  "como calibrar o pneu",
  "onde fica o macaco do carro",
  "qual oleo usar no motor",
  "como ligar o farol de neblina",
];

// Vetores falsos, deterministicos, so para a fusao ter o que fundir.
function vetorialFalso(indice) {
  const dim = 8;
  const vetor = (n) => {
    const v = Array.from({ length: dim }, (_, i) => Math.sin(n * 7.13 + i * 1.7));
    const m = Math.hypot(...v) || 1;
    return v.map((x) => x / m);
  };
  return {
    dados: { trechos_fonte: indice.total_trechos, dim, modelo: "falso", vetores: indice.trechos.map((_, i) => vetor(i + 1)) },
    provedor: { modelo: "falso", embutir: async (textos) => textos.map((t) => Float32Array.from(vetor(t.length))) },
  };
}

test("criarBuscaManual e exportada", () => {
  assert.equal(typeof manual.criarBuscaManual, "function");
});

test("lexical com vocabulario: o dominio recupera a mesma ordem das pecas", async () => {
  const indice = await ler("indice.json");
  const vocabulario = await ler("vocabulario.json");
  const dominio = manual.criarDominioManual(indice, null, vocabulario);
  const busca = manual.criarBuscaManual?.(indice, vocabulario);
  assert.ok(busca, "sem criarBuscaManual");
  for (const p of PERGUNTAS) {
    const ids = (await dominio.recuperar(p, 4)).map((a) => a.id);
    const pecas = busca.lexical(p, 4).slice(0, 4).map((r) => indice.trechos[r.indice].id);
    assert.deepEqual(pecas, ids, p);
  }
});

test("sem vocabulario a busca lexical nao expande", async () => {
  const indice = await ler("indice.json");
  const vocabulario = await ler("vocabulario.json");
  const busca = manual.criarBuscaManual?.(indice, vocabulario);
  assert.ok(busca, "sem criarBuscaManual");
  const crua = manual.criarDominioManual(indice, null, null);
  for (const p of PERGUNTAS) {
    const ids = (await crua.recuperar(p, 4)).map((a) => a.id);
    const pecas = busca.lexical(p, 4, { vocabulario: false }).slice(0, 4).map((r) => indice.trechos[r.indice].id);
    assert.deepEqual(pecas, ids, p);
  }
});

test("hibrido: o dominio funde a lexical com vocabulario e a vetorial", async () => {
  const indice = await ler("indice.json");
  const vocabulario = await ler("vocabulario.json");
  const vetorial = vetorialFalso(indice);
  const dominio = manual.criarDominioManual(indice, null, vocabulario, vetorial);
  const busca = manual.criarBuscaManual?.(indice, vocabulario, vetorial);
  assert.ok(busca, "sem criarBuscaManual");
  assert.equal(busca.temVetorial, true);
  for (const p of PERGUNTAS) {
    const ids = (await dominio.recuperar(p, 4)).map((a) => a.id);
    const vet = await busca.vetorial(p);
    const pecas = busca.fundir(busca.lexical(p, 4), vet, 4).map((r) => indice.trechos[r.indice].id);
    assert.deepEqual(pecas, ids, p);
  }
});

test("o BM25 de um trecho avulso e o mesmo que a busca lexical da a ele", async () => {
  const indice = await ler("indice.json");
  const vocabulario = await ler("vocabulario.json");
  const busca = manual.criarBuscaManual(indice, vocabulario);
  for (const p of PERGUNTAS) {
    const lista = busca.lexical(p, 5);
    for (const r of lista.slice(0, 5)) {
      assert.ok(Math.abs(busca.indiceLexical.escoreDe(lista.consulta, r.indice) - r.escore) < 1e-9, p);
    }
  }
});

test("confianca le o BM25 do vencedor, tambem no hibrido, e recusa escore sem escala", async () => {
  assert.throws(() => manual.confiancaHeuristica({ cobertura: 0.5, escore: 0.03 }), /BM25/);
  const indice = await ler("indice.json");
  const vocabulario = await ler("vocabulario.json");
  const lexico = manual.criarDominioManual(indice, null, vocabulario);
  const hibrido = manual.criarDominioManual(indice, null, vocabulario, vetorialFalso(indice));
  // Mesmo trecho vencedor, mesma cobertura e mesmo BM25: a confianca tem de ser
  // a mesma. Com o escore da fusao (perto de 0,03) no lugar do BM25 ela caia
  // pela metade, que e o defeito de 26/10.
  let comparadas = 0;
  for (const p of [...PERGUNTAS, "qual a pressao dos pneus", "como trocar a lampada do farol", "o que significa a luz do oleo"]) {
    const [a] = await lexico.recuperar(p, 4);
    const [b] = await hibrido.recuperar(p, 4);
    if (!a || !b || a.id !== b.id) continue;
    assert.ok(b.escore < 0.1, `${p}: o escore do hibrido devia ser o da fusao`);
    const ra = await lexico.responder(p, {});
    const rb = await hibrido.responder(p, {});
    assert.ok(Math.abs(ra.confianca - rb.confianca) < 1e-12, `${p}: ${ra.confianca} contra ${rb.confianca}`);
    comparadas++;
  }
  assert.ok(comparadas > 0, "nenhuma pergunta com o mesmo vencedor nos dois; o teste nao provou nada");
});

test("comVizinhos poe o anterior e o seguinte do primeiro achado no lugar dos ultimos, sem repetir", async () => {
  const { comVizinhos } = await import("../src/dominios/manual.js");
  const trechos = ["t0", "t1", "t2", "t3", "t4", "t5", "t6"].map((id) => ({ id }));
  const pos = new Map(trechos.map((t, i) => [t.id, i]));
  const ids = (xs) => xs.map((x) => x.id);
  assert.deepEqual(ids(comVizinhos(ids2(["t3", "t6", "t0", "t5"]), trechos, pos)), ["t3", "t2", "t4", "t6"]);
  // vizinho que ja e achado nao repete, e o total se mantem
  assert.deepEqual(ids(comVizinhos(ids2(["t3", "t4", "t0", "t6"]), trechos, pos)), ["t3", "t2", "t4", "t0"]);
  // na borda do indice so ha um vizinho
  assert.deepEqual(ids(comVizinhos(ids2(["t0", "t5", "t6", "t3"]), trechos, pos)), ["t0", "t1", "t5", "t6"]);
  assert.deepEqual(comVizinhos([], trechos, pos), []);
  function ids2(xs) { return xs.map((id) => ({ id })); }
});

test("com vizinhos ligado, o responder entrega ao LLM o primeiro achado e os vizinhos dele", async () => {
  const { readFile } = await import("node:fs/promises");
  const { criarDominioManual } = await import("../src/dominios/manual.js");
  const ler = async (n) => JSON.parse(await readFile(new URL(`../dados/${n}`, import.meta.url)));
  const [indice, vocab] = await Promise.all([ler("indice.json"), ler("vocabulario.json")]);
  const pos = new Map(indice.trechos.map((t, i) => [t.id, i]));
  const q = "como troco um pneu furado";
  const sem = await criarDominioManual(indice, null, vocab).responder(q, {});
  const com = await criarDominioManual(indice, null, vocab, null, { vizinhos: true }).responder(q, {});
  const p = pos.get(sem.trechos[0].id);
  assert.equal(com.trechos[0].id, sem.trechos[0].id);
  assert.deepEqual(com.trechos.slice(1, 3).map((t) => t.id), [indice.trechos[p - 1].id, indice.trechos[p + 1].id]);
  // a confianca le so o primeiro achado, que e o mesmo
  assert.equal(com.confianca, sem.confianca);
});

// Em 31/10 a bancada de latencia gravou "hibrido" numa rodada que, pelo
// padrao de recusas (so a G052), correu na lexical: o provedor de embeddings
// estava fora e a queda e silenciosa por desenho (offline-first). O dominio
// conta as buscas vetoriais feitas e as que cairam, e o /saude expoe a
// contagem, para a bancada gravar a busca que de fato rodou.
test("o dominio conta as buscas vetoriais feitas e as que cairam para a lexical", async () => {
  const indice = await ler("indice.json");
  const vocabulario = await ler("vocabulario.json");
  const bom = vetorialFalso(indice);
  const quebrado = { ...bom, provedor: { modelo: "falso", embutir: async () => { throw new Error("fetch failed"); } } };
  const avisos = console.warn;
  console.warn = () => {};
  try {
    const a = manual.criarDominioManual(indice, null, vocabulario, bom);
    const b = manual.criarDominioManual(indice, null, vocabulario, quebrado);
    const c = manual.criarDominioManual(indice, null, vocabulario);
    for (const d of [a, b, c]) { await d.recuperar("como calibrar o pneu"); await d.recuperar("onde fica o estepe"); }
    assert.deepEqual(a.buscaVetorial, { feitas: 2, quedas: 0 });
    assert.deepEqual(b.buscaVetorial, { feitas: 0, quedas: 2 });
    assert.deepEqual(c.buscaVetorial, { feitas: 0, quedas: 0 });
  } finally {
    console.warn = avisos;
  }
});

// Auditoria de 05/11: com os vetores fora de sincronia o dominio desliga o
// vetorial so com um aviso, e o /saude e o congelador rotulavam "hibrido"
// pelo objeto configurado. Os dois leem agora `hibrido`, que diz o que o
// dominio montou.
test("vetores fora de sincronia: o dominio diz que nao e hibrido", async () => {
  const indice = await ler("indice.json");
  const bom = vetorialFalso(indice);
  const fora = { ...bom, dados: { ...bom.dados, trechos_fonte: indice.total_trechos + 1 } };
  const avisos = console.warn;
  console.warn = () => {};
  try {
    assert.equal(manual.criarDominioManual(indice, null, null, bom).hibrido, true);
    assert.equal(manual.criarDominioManual(indice, null, null, fora).hibrido, false);
  } finally {
    console.warn = avisos;
  }
});
