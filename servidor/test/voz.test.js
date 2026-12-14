// Porta de voz: escolha do provedor, quadros do stdout do Piper e a fila de
// frases sobre um processo falso (sem Python).
import { test } from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { PassThrough } from "node:stream";
import { criarVoz, criarVozPiper, criarLeitorDeQuadros, FALHA_DE_FRASE, QUADRO_MAXIMO } from "../src/provedores/voz.js";

const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms));

function cabecalho(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32LE(n);
  return b;
}
const quadro = (pcm) => Buffer.concat([cabecalho(pcm.length), pcm]);

test("nenhum devolve null: o aplicativo fala as parcial", () => {
  assert.equal(criarVoz("nenhum"), null);
});

test("elevenlabs lanca com a mensagem da chave", () => {
  assert.throws(() => criarVoz("elevenlabs"), { message: "voz elevenlabs ainda nao implementada: falta a chave" });
});

test("provedor desconhecido lanca", () => {
  assert.throws(() => criarVoz("festival"), /provedor de voz desconhecido: festival/);
});

test("leitor de quadros: cabecalho e PCM partidos em pedacos, dois quadros num pedaco so", () => {
  const recebidos = [];
  const leitor = criarLeitorDeQuadros({ aoQuadro: (q) => recebidos.push(q), aoErro: (e) => assert.fail(e.message) });
  const a = Buffer.from([1, 2, 3, 4, 5, 6]);
  const b = Buffer.from([7, 8]);
  const tudo = Buffer.concat([quadro(a), quadro(b), quadro(Buffer.alloc(0))]);
  // Pedacos de 1, 2 e 3 bytes: o cabecalho chega partido.
  let i = 0;
  for (const t of [1, 2, 3, 1, 5, 2]) { leitor.empurrar(tudo.subarray(i, i + t)); i += t; }
  leitor.empurrar(tudo.subarray(i));
  assert.deepEqual(recebidos.map((q) => [...q]), [[1, 2, 3, 4, 5, 6], [7, 8], []]);
});

test("leitor de quadros: o marcador de falha vira null e a leitura segue", () => {
  const recebidos = [];
  const leitor = criarLeitorDeQuadros({ aoQuadro: (q) => recebidos.push(q), aoErro: (e) => assert.fail(e.message) });
  leitor.empurrar(Buffer.concat([cabecalho(FALHA_DE_FRASE), quadro(Buffer.from([9]))]));
  assert.equal(recebidos[0], null);
  assert.deepEqual([...recebidos[1]], [9]);
});

test("leitor de quadros: tamanho absurdo e erro e para de ler", () => {
  const recebidos = [];
  const erros = [];
  const leitor = criarLeitorDeQuadros({ aoQuadro: (q) => recebidos.push(q), aoErro: (e) => erros.push(e) });
  leitor.empurrar(cabecalho(QUADRO_MAXIMO + 1));
  leitor.empurrar(quadro(Buffer.from([1])));
  assert.equal(erros.length, 1);
  assert.match(erros[0].message, /quadro/);
  assert.equal(recebidos.length, 0);
});

// Processo falso no molde do ChildProcess: o teste le o que foi escrito no
// stdin e responde pelo stdout. Como o voz-piper.py, abre com o quadro vazio
// de "pronto" (modelo carregado); `pronto: false` imita um processo que nunca
// chega la. O "pronto" vai ja na criacao, antes de qualquer quadro do teste:
// num setImmediate, o CI lento soltava o esperar(5) antes dele, e o quadro da
// frase era lido como "pronto".
function processoFalso({ pronto = true } = {}) {
  const p = new EventEmitter();
  p.stdin = new PassThrough();
  p.stdout = new PassThrough();
  if (pronto) p.stdout.write(cabecalho(0));
  p.stderr = new PassThrough();
  p.linhas = [];
  let resto = "";
  p.stdin.on("data", (d) => {
    resto += d.toString("utf8");
    let i;
    while ((i = resto.indexOf("\n")) >= 0) { p.linhas.push(JSON.parse(resto.slice(0, i))); resto = resto.slice(i + 1); p.emit("linha"); }
  });
  p.mortos = 0;
  p.kill = () => { p.mortos += 1; p.emit("exit", null, "SIGTERM"); };
  p.morrer = () => p.emit("exit", 1, null);
  return p;
}

function vozComProcessos({ limiteMs, fabrica = () => processoFalso() } = {}) {
  const processos = [];
  const chamadas = [];
  const voz = criarVozPiper({
    python: "python-falso", modelo: "modelo.onnx", script: "voz-piper.py", taxa: 22050, limiteMs,
    gerar: (cmd, args, opcoes) => { chamadas.push({ cmd, args, opcoes }); const p = fabrica(processos.length); processos.push(p); return p; },
    log: () => {},
  });
  return { voz, processos, chamadas };
}

async function coletar(voz, frase, opcoes) {
  const partes = [];
  for await (const b of voz.sintetizar(frase, opcoes)) partes.push(b);
  return Buffer.concat(partes);
}

test("piper: formato vem da taxa do modelo, processo sem shell, frase so pelo stdin", () => {
  const { voz, chamadas } = vozComProcessos();
  assert.deepEqual(voz.formato, { codificacao: "pcm_s16le", taxa: 22050, canais: 1 });
  assert.equal(voz.nome, "piper");
  assert.equal(chamadas.length, 1, "o processo sobe na criacao, para o modelo carregar antes da 1a frase");
  assert.equal(chamadas[0].cmd, "python-falso");
  assert.deepEqual(chamadas[0].args, ["voz-piper.py", "modelo.onnx"]);
  assert.notEqual(chamadas[0].opcoes?.shell, true);
  voz.fechar();
});

test("piper: uma frase por vez, em ordem, e a frase vai em JSON numa linha", async () => {
  const { voz, processos } = vozComProcessos();
  const p = processos[0];
  const frase1 = "Aspas \" e quebra\nde linha; rm -rf";
  const a = coletar(voz, frase1);
  const b = coletar(voz, "Segunda.");
  await esperar(5);
  // A segunda so vai para o processo depois de o quadro da primeira voltar.
  assert.deepEqual(p.linhas, [{ texto: frase1 }]);
  p.stdout.write(quadro(Buffer.from([1, 2])).subarray(0, 3));
  p.stdout.write(quadro(Buffer.from([1, 2])).subarray(3));
  assert.deepEqual([...(await a)], [1, 2]);
  await esperar(5);
  assert.deepEqual(p.linhas, [{ texto: frase1 }, { texto: "Segunda." }]);
  p.stdout.write(quadro(Buffer.from([3])));
  assert.deepEqual([...(await b)], [3]);
  voz.fechar();
});

test("piper: falha de frase no Python rejeita so aquela frase", async () => {
  const { voz, processos } = vozComProcessos();
  const p = processos[0];
  const a = coletar(voz, "Um.");
  const b = coletar(voz, "Dois.");
  await esperar(5);
  p.stdout.write(cabecalho(FALHA_DE_FRASE));
  await assert.rejects(a, /piper/);
  await esperar(5);
  p.stdout.write(quadro(Buffer.from([5])));
  assert.deepEqual([...(await b)], [5]);
  voz.fechar();
});

test("piper: processo morto rejeita a frase atual e recria na proxima", async () => {
  const { voz, processos } = vozComProcessos();
  const a = coletar(voz, "Um.");
  await esperar(5);
  processos[0].morrer();
  await assert.rejects(a, /processo/);
  const b = coletar(voz, "Dois.");
  await esperar(5);
  assert.equal(processos.length, 2);
  assert.deepEqual(processos[1].linhas, [{ texto: "Dois." }]);
  processos[1].stdout.write(quadro(Buffer.from([4])));
  assert.deepEqual([...(await b)], [4]);
  voz.fechar();
});

test("piper: quadro absurdo mata o processo e rejeita a frase", async () => {
  const { voz, processos } = vozComProcessos();
  const a = coletar(voz, "Um.");
  await esperar(5);
  processos[0].stdout.write(cabecalho(QUADRO_MAXIMO + 1));
  await assert.rejects(a);
  assert.equal(processos[0].mortos, 1);
  voz.fechar();
});

test("piper: frase abortada na fila nao vai ao processo; abortada em voo rejeita na hora e o quadro e descartado", async () => {
  const { voz, processos } = vozComProcessos();
  const p = processos[0];
  const emVoo = new AbortController();
  const naFila = new AbortController();
  const a = coletar(voz, "Um.", { sinal: emVoo.signal });
  const b = coletar(voz, "Dois.", { sinal: naFila.signal });
  const c = coletar(voz, "Tres.");
  await esperar(5);
  naFila.abort();
  emVoo.abort();
  await assert.rejects(a, { name: "AbortError" });
  await assert.rejects(b, { name: "AbortError" });
  // O quadro de "Um." ainda chega e e descartado; "Dois." nunca e escrito.
  p.stdout.write(quadro(Buffer.from([1])));
  await esperar(5);
  assert.deepEqual(p.linhas.map((l) => l.texto), ["Um.", "Tres."]);
  p.stdout.write(quadro(Buffer.from([3])));
  assert.deepEqual([...(await c)], [3]);
  voz.fechar();
});

test("piper: fechar mata o processo e rejeita o que estava pendente", async () => {
  const { voz, processos } = vozComProcessos();
  const a = coletar(voz, "Um.");
  await esperar(5);
  voz.fechar();
  await assert.rejects(a);
  assert.equal(processos[0].mortos, 1);
  assert.equal(processos.length, 1, "fechar nao recria o processo");
});

test("piper: frase que passa do limite rejeita, mata o processo e a proxima sobe num processo novo", async () => {
  const { voz, processos } = vozComProcessos({ limiteMs: 50 });
  // O processo falso nunca responde: imita um Python travado. A corrida com
  // 1 s faz o defeito aparecer como asercao, e nao como teste pendurado.
  const r = await Promise.race([
    coletar(voz, "Um.").then(() => "resolveu", (e) => e.message),
    esperar(1000).then(() => "pendurou"),
  ]);
  assert.match(r, /limite de 50 ms/);
  assert.equal(processos[0].mortos, 1);
  const b = coletar(voz, "Dois.");
  await esperar(5);
  assert.equal(processos.length, 2);
  assert.deepEqual(processos[1].linhas, [{ texto: "Dois." }]);
  processos[1].stdout.write(quadro(Buffer.from([2])));
  assert.deepEqual([...(await b)], [2]);
  voz.fechar();
});

test("piper: quadro tardio de um processo morto nao vai para o pedido seguinte", async () => {
  const { voz, processos } = vozComProcessos();
  const a = coletar(voz, "Um.");
  await esperar(5);
  processos[0].morrer();
  await assert.rejects(a, /processo/);
  const b = coletar(voz, "Dois.");
  await esperar(5);
  // O stdout do processo morto ainda despeja um quadro inteiro.
  processos[0].stdout.write(quadro(Buffer.from([9])));
  await esperar(5);
  processos[1].stdout.write(quadro(Buffer.from([4])));
  assert.deepEqual([...(await b)], [4]);
  voz.fechar();
});

test("piper: pronta resolve com o quadro de pronto e rejeita se o Python nao sobe", async () => {
  const ok = vozComProcessos({ fabrica: () => processoFalso({ pronto: true }) });
  assert.equal(typeof ok.voz.pronta?.then, "function", "falta voz.pronta");
  await ok.voz.pronta;
  ok.voz.fechar();
  const falha = vozComProcessos({
    fabrica: () => {
      const p = processoFalso({ pronto: false });
      setImmediate(() => p.emit("error", Object.assign(new Error("spawn python-falso ENOENT"), { code: "ENOENT" })));
      return p;
    },
  });
  await assert.rejects(Promise.resolve(falha.voz.pronta), /ENOENT/);
  falha.voz.fechar();
});

test("criarVoz piper sem o .onnx falha na criacao, sem subir processo", async () => {
  const { mkdtempSync, writeFileSync, rmSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const dir = mkdtempSync(join(tmpdir(), "voz-"));
  try {
    // So o .onnx.json existe: a taxa seria lida, mas o modelo nao.
    const modelo = join(dir, "faltando.onnx");
    writeFileSync(`${modelo}.json`, JSON.stringify({ audio: { sample_rate: 22050 } }));
    let subiu = 0;
    assert.throws(
      () => criarVoz("piper", { modelo, gerar: () => { subiu += 1; return processoFalso(); }, log: () => {} }),
      /modelo do piper nao encontrado/,
    );
    assert.equal(subiu, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
