import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { compararLinhas, CONFERENCIAS, COMPROMISSOS, lerCompromissos, situacaoLocal } from "../ferramentas/conferir-afirmacoes.mjs";

const servidor = new URL("../", import.meta.url);

const linha = (metrica, acertos, total, configuracao) =>
  ({ metrica, acertos, total, valor: total ? acertos / total : acertos, config: configuracao ? { configuracao } : {} });

test("igual, diferente e falta, casados pela metrica", () => {
  const citadas = [
    { numero: 1, linha: linha("roteamento", 45, 62) },
    { numero: 2, linha: linha("manual", 8, 24) },
    { numero: 3, linha: linha("sumiu", 1, 2) },
  ];
  const novas = [linha("manual", 9, 24), linha("roteamento", 45, 62), linha("nova_nao_citada", 1, 1)];
  const r = compararLinhas(citadas, novas);
  assert.equal(r.iguais, 1);
  assert.deepEqual(r.diferentes.map((d) => d.numero), [2]);
  assert.match(r.diferentes[0].antes, /acertos 8/);
  assert.match(r.diferentes[0].agora, /acertos 9/);
  assert.deepEqual(r.faltam, [3]);
});

test("a ablacao casa tambem pela configuracao, nao so pela metrica", () => {
  const citadas = [{ numero: 1, linha: linha("roteamento", 45, 62, "completa") }];
  const novas = [linha("roteamento", 45, 62, "completa"), linha("roteamento", 30, 62, "sem_vocabulario")];
  assert.equal(compararLinhas(citadas, novas).iguais, 1);
  const soOutra = [linha("roteamento", 45, 62, "sem_vocabulario")];
  assert.deepEqual(compararLinhas(citadas, soOutra).faltam, [1]);
});

test("valor so tolera o ruido de ponto flutuante", () => {
  const c = [{ numero: 1, linha: { metrica: "p", acertos: null, total: 15, valor: 0.25 } }];
  assert.equal(compararLinhas(c, [{ metrica: "p", acertos: null, total: 15, valor: 0.25 + 1e-15 }]).iguais, 1);
  assert.equal(compararLinhas(c, [{ metrica: "p", acertos: null, total: 15, valor: 0.2501 }]).diferentes.length, 1);
});

test("nenhuma conferencia le a reserva nem sobrepoe faixa de linhas", () => {
  const faixas = CONFERENCIAS.map((k) => k.linhas).sort((a, b) => a[0] - b[0]);
  for (let i = 1; i < faixas.length; i++) assert.ok(faixas[i][0] > faixas[i - 1][1], `faixa ${faixas[i]} sobrepoe`);
  for (const k of CONFERENCIAS) assert.ok(!k.args.some((a) => /reserva|tudo/.test(a)), k.ferramenta);
});

test("compromisso: le o formato do sha256sum e distingue confere, diferente, sem e ausente", () => {
  const c = lerCompromissos("abc  dados/gabarito.csv\n\ndef  dados/nao existe.json\n");
  assert.equal(c.get("dados/gabarito.csv"), "abc");
  assert.equal(c.get("dados/nao existe.json"), "def");
  assert.equal(situacaoLocal("dados/gabarito.csv", c, () => "abc"), "hash confere");
  assert.equal(situacaoLocal("dados/gabarito.csv", c, () => "zzz"), "hash DIFERENTE");
  assert.equal(situacaoLocal("dados/gabarito.csv", new Map(), () => "abc"), "sem compromisso");
  assert.equal(situacaoLocal("dados/nao existe.json", c, () => "def"), "ausente");
});

test("toda entrada declarada esta no repositorio ou tem compromisso commitado", () => {
  // Pega a declaracao errada (arquivo que a ferramenta nao le e que nao existe),
  // que na primeira versao contou um juiz inexistente como entrada fora do git.
  const compromissos = lerCompromissos(readFileSync(new URL(COMPROMISSOS, servidor), "utf8"));
  for (const e of new Set(CONFERENCIAS.flatMap((k) => k.entradas))) {
    assert.ok(existsSync(new URL(e, servidor)) || compromissos.has(e), `${e}: nem no disco nem com compromisso`);
    if (/lacrado|dados\/asr/.test(e)) assert.ok(compromissos.has(e), `${e}: entrada local sem compromisso`);
  }
});
