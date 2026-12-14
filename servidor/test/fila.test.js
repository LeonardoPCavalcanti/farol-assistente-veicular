import { test } from "node:test";
import assert from "node:assert/strict";
import { criarFilaPorChave } from "../src/banco/fila.js";

const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms));

test("tarefas da mesma chave rodam na ordem pedida mesmo quando a primeira e mais lenta", async () => {
  const fila = criarFilaPorChave();
  const ordem = [];
  // Reproduz o ultimo turno: o abrir demora, o encerrar chega logo depois.
  fila.enfileirar("s1", async () => { await esperar(30); ordem.push("abrir"); });
  fila.enfileirar("s1", async () => { ordem.push("encerrar"); });
  await fila.esvaziar();
  assert.deepEqual(ordem, ["abrir", "encerrar"]);
});

test("chaves diferentes nao esperam uma pela outra", async () => {
  const fila = criarFilaPorChave();
  const ordem = [];
  fila.enfileirar("lenta", async () => { await esperar(30); ordem.push("lenta"); });
  fila.enfileirar("rapida", async () => { ordem.push("rapida"); });
  await fila.esvaziar();
  assert.deepEqual(ordem, ["rapida", "lenta"]);
});

test("tarefa que lanca vai para aoErrar e nao trava a seguinte", async () => {
  const erros = [];
  const fila = criarFilaPorChave((e) => erros.push(e.message));
  const ordem = [];
  const p = fila.enfileirar("s1", async () => { throw new Error("banco caiu"); });
  fila.enfileirar("s1", async () => { ordem.push("depois"); });
  await p; // nao rejeita
  await fila.esvaziar();
  assert.deepEqual(erros, ["banco caiu"]);
  assert.deepEqual(ordem, ["depois"]);
});

test("a chave sai do Map quando a ultima tarefa termina", async () => {
  const fila = criarFilaPorChave();
  fila.enfileirar("s1", async () => esperar(10));
  fila.enfileirar("s2", async () => {});
  assert.equal(fila.pendentes, 2);
  await fila.esvaziar();
  assert.equal(fila.pendentes, 0);
});

test("A, B e C na mesma chave: a entrada fica enquanto B esta pendente e sai so depois de C", async () => {
  const fila = criarFilaPorChave();
  let soltarB;
  const bPendente = new Promise((ok) => { soltarB = ok; });
  const a = fila.enfileirar("s1", async () => {});
  fila.enfileirar("s1", async () => bPendente);
  const c = fila.enfileirar("s1", async () => {});
  await a;
  // A terminou, mas B segura a fila: apagar a entrada aqui deixaria a proxima
  // tarefa da sessao correr em paralelo com B.
  assert.equal(fila.pendentes, 1);
  soltarB();
  await c;
  await fila.esvaziar();
  assert.equal(fila.pendentes, 0);
});

test("turno em voo depois do close: o segundo encerrar deixa a sessao encerrada", async () => {
  // Modelo do banco: o upsert do turno zera encerrada, o encerrar marca.
  const banco = { encerrada: false };
  const fila = criarFilaPorChave();
  const encerrar = () => fila.enfileirar("s1", async () => { banco.encerrada = true; });
  const turno = () => fila.enfileirar("s1", async () => { await esperar(5); banco.encerrada = false; });
  encerrar();   // o close do WS chega antes de o turno em voo terminar
  turno();      // o gancho do turno entra na fila depois do close
  await fila.esvaziar();
  assert.equal(banco.encerrada, false, "sem o segundo encerrar a sessao reabre");
  encerrar();   // o que servidor.js faz quando o socket ja nao esta OPEN
  await fila.esvaziar();
  assert.equal(banco.encerrada, true);
});
