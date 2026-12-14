// Segundo dominio (31/10): telemetria gravada do App2Car. As frases sao de
// teste, nao do gabarito; o CSV pequeno abaixo e inventado para o teste e so
// serve para conferir a conta, a viagem real fica em dados/telemetria.
import { test } from "node:test";
import assert from "node:assert/strict";
import { criarDominioConect2ai, intencaoDe, resumirViagem } from "../src/dominios/conect2ai.js";
import { carregarDados, montarRoteador } from "../src/montagem.js";
import { pontuarCaso } from "../ferramentas/medicao.mjs";

const CSV = [
  "device,time_sensor,speed,fuel_level",
  "x,2026-08-12T17:00:00.000,0,50",
  "x,2026-08-12T17:00:30.000,36,",
  "x,2026-08-12T17:01:00.000,72,48",
].join("\n");

test("intencao pelo vocabulario do Glasses2Car, comportamento antes do resumo", () => {
  assert.equal(intencaoDe("como foi minha conducao nessa viagem"), "comportamento");
  assert.equal(intencaoDe("estou poluindo muito"), "emissao");
  assert.equal(intencaoDe("me da o resumo"), "resumo");
  assert.equal(intencaoDe("como troco o pneu"), null);
});

test("viagem: distancia integrada no tempo, media com paradas, maxima e tanque", () => {
  const v = resumirViagem(CSV);
  // 30 s a 36 km/h + 30 s a 72 km/h = 0,3 + 0,6 km
  assert.ok(Math.abs(v.km - 0.9) < 1e-9, String(v.km));
  assert.equal(v.segundos, 60);
  assert.ok(Math.abs(v.media - 54) < 1e-9, String(v.media));
  assert.equal(v.maxima, 72);
  assert.deepEqual([v.tanqueInicio, v.tanqueFim], [50, 48]);
});

test("o dominio responde com a fonte, e o que a gravacao nao mede ele diz que nao registrou", async () => {
  const d = criarDominioConect2ai(CSV, "teste");
  const r = await d.responder("resumo da viagem");
  assert.equal(r.suportada, true);
  assert.equal(r.fonte, "teste");
  assert.match(r.texto, /0,9 quilômetros em 1 minutos/);
  assert.match(r.texto, /de 50 para 48 por cento/);
  assert.match((await d.responder("minhas emissoes")).texto, /não registra emissões/);
  assert.equal((await d.responder("como troco o pneu")).suportada, false);
});

// Desde 05/11 o conect2ai vem depois do manual (plano
// 2026-11-05-interferencia-entre-dominios, braco A3).
test("montagem: o dominio entra depois do manual e a telemetria ainda chega a ele", async () => {
  const roteador = montarRoteador(await carregarDados(), null, null);
  assert.deepEqual(roteador.dominios, ["simbolos", "manual", "conect2ai"]);
  const r = await roteador.rotear("me da o resumo da ultima viagem");
  assert.equal(r.dominio, "conect2ai");
  assert.match(r.resposta.texto, /última viagem/);
});

test("medicao: conect2ai so e esperado quando o dominio estava no roteador", () => {
  const caso = { dominio_esperado: "conect2ai", fora_de_escopo: "nao", fonte_canonica: "" };
  const recusa = (tentados) => ({ dominio: null, tentados, resposta: { texto: "nao", fonte: "recusa" } });
  assert.equal(pontuarCaso(caso, recusa(["simbolos", "manual"]), 0).roteamento, true);
  assert.equal(pontuarCaso(caso, recusa(["simbolos", "conect2ai", "manual"]), 0).roteamento, false);
  const certo = { dominio: "conect2ai", tentados: ["simbolos", "conect2ai"], resposta: { texto: "x", fonte: "t" } };
  assert.equal(pontuarCaso(caso, certo, 0).roteamento, true);
});
