// Continuacao de procedimento: "Quer que eu continue?" no fim da fala abre a
// oferta; "sim" pede os passos seguintes da mesma pergunta, com o que ja foi
// dito; qualquer outra fala segue o roteamento normal.
import { test } from "node:test";
import assert from "node:assert/strict";
import { criarRoteador } from "../src/dominios/roteador.js";
import { criarMemoriaDeSessao } from "../src/conversa/memoria.js";
import { criarDialogo, ehAfirmacao, OFERTA_DE_CONTINUAR } from "../src/conversa/dialogo.js";
import { montarMensagens } from "../src/dominios/contexto-manual.js";

/** Dominio falso que fala o roteiro em ordem e anota cada chamada. */
function dominioRoteirizado(roteiro) {
  const chamadas = [];
  return {
    chamadas,
    dominio: {
      nome: "manual",
      descreve: () => "manual de teste",
      async responder(pergunta, contexto = {}) {
        chamadas.push({ pergunta, continuar: contexto.extras?.continuar ?? null });
        const texto = roteiro.shift() ?? "Fim.";
        return {
          suportada: true, confianca: 1, fonte: "manual, pagina 1",
          texto: "", fluxo: (async function* () { for (const p of texto.split(/(?<= )/)) yield p; })(),
        };
      },
    },
  };
}

async function falar(d, sessao, fala) {
  const r = await d.responder(sessao, fala);
  let texto = "";
  for await (const p of r.resultado.resposta.fluxo) texto += p;
  return { ...r, texto };
}

const PASSOS_1 = "Primeiro, pare em local plano. Depois, puxe o freio. Quer que eu continue?";
const PASSOS_2 = "Depois, solte os parafusos uma volta. Por fim, encaixe o macaco. Quer que eu continue?";

test("sim depois da oferta pede os passos seguintes da mesma pergunta, com o que ja foi dito", async () => {
  const f = dominioRoteirizado([PASSOS_1, PASSOS_2, "O procedimento terminou.", "Outra coisa."]);
  const d = criarDialogo({ roteador: criarRoteador([f.dominio]), memoria: criarMemoriaDeSessao() });
  await falar(d, "s", "como troco o pneu");
  const b = await falar(d, "s", "sim, pode continuar");
  assert.equal(b.fechou_pendencia, true);
  assert.equal(b.pergunta_combinada, "como troco o pneu (continuacao)");
  assert.deepEqual(f.chamadas[1], { pergunta: "como troco o pneu", continuar: { dito: PASSOS_1 } });
  // A segunda oferta acumula o que ja foi dito nas duas falas.
  await falar(d, "s", "continua");
  assert.deepEqual(f.chamadas[2], { pergunta: "como troco o pneu", continuar: { dito: `${PASSOS_1} ${PASSOS_2}` } });
  // Sem oferta no fim, nao ha o que continuar: "sim" vira pergunta comum.
  await falar(d, "s", "sim");
  assert.deepEqual(f.chamadas[3], { pergunta: "sim", continuar: null });
});

test("fala que nao e sim mata a oferta e segue o roteamento normal", async () => {
  const f = dominioRoteirizado([PASSOS_1, "Resposta nova.", "Mais uma."]);
  const d = criarDialogo({ roteador: criarRoteador([f.dominio]), memoria: criarMemoriaDeSessao() });
  await falar(d, "s", "como troco o pneu");
  // "nao, obrigado" nao e pergunta nova: so a checagem do sim a separa da oferta.
  const b = await falar(d, "s", "nao, obrigado");
  assert.equal(b.fechou_pendencia, false);
  assert.deepEqual(f.chamadas[1], { pergunta: "nao, obrigado", continuar: null });
  await falar(d, "s", "sim");
  assert.deepEqual(f.chamadas[2], { pergunta: "sim", continuar: null });
});

test("fala interrompida antes do fim nao deixa oferta", async () => {
  const f = dominioRoteirizado([PASSOS_1, "Outra."]);
  const d = criarDialogo({ roteador: criarRoteador([f.dominio]), memoria: criarMemoriaDeSessao() });
  const a = await d.responder("s", "como troco o pneu");
  await a.resultado.resposta.fluxo.next(); // so o primeiro pedaco, e o motorista interrompe
  await falar(d, "s", "sim");
  assert.deepEqual(f.chamadas[1], { pergunta: "sim", continuar: null });
});

test("a oferta vale por sessao", async () => {
  const f = dominioRoteirizado([PASSOS_1, "Outra."]);
  const d = criarDialogo({ roteador: criarRoteador([f.dominio]), memoria: criarMemoriaDeSessao() });
  await falar(d, "a", "como troco o pneu");
  await falar(d, "b", "sim");
  assert.deepEqual(f.chamadas[1], { pergunta: "sim", continuar: null });
});

test("so o sim curto continua", () => {
  for (const s of ["sim", "Sim!", "pode", "pode continuar", "continua", "quero", "claro", "isso", "próximo"]) {
    assert.equal(ehAfirmacao(s), true, s);
  }
  for (const s of ["nao", "não, obrigado", "onde fica o estepe", "simbolo amarelo", "possivel", ""]) {
    assert.equal(ehAfirmacao(s), false, s);
  }
  assert.match("Por fim, desligue. Quer que eu continue?", OFERTA_DE_CONTINUAR);
  assert.match("Quer que eu continue ?  ", OFERTA_DE_CONTINUAR);
  assert.doesNotMatch("Quer que eu continue? Depois volte.", OFERTA_DE_CONTINUAR);
});

test("a mensagem da continuacao leva o que ja foi dito; sem continuacao, nada muda", () => {
  const achados = [{ pagina: 1, texto: "trecho" }];
  const sem = montarMensagens(achados, "como troco o pneu");
  const com = montarMensagens(achados, "como troco o pneu", { continuar: PASSOS_1 });
  assert.equal(sem[1].content.endsWith("Pergunta: como troco o pneu"), true);
  assert.ok(com[1].content.startsWith(sem[1].content));
  assert.ok(com[1].content.includes(JSON.stringify(PASSOS_1)));
  assert.match(com[1].content, /sem repetir os que ja foram ditos/);
  assert.deepEqual(com[0], sem[0]);
});

test("o dominio do manual entrega ao LLM o que ja foi dito, quando e continuacao", async () => {
  const { readFile } = await import("node:fs/promises");
  const { criarDominioManual } = await import("../src/dominios/manual.js");
  const ler = async (n) => JSON.parse(await readFile(new URL(`../dados/${n}`, import.meta.url), "utf8"));
  const [indice, vocab] = await Promise.all([ler("indice.json"), ler("vocabulario.json")]);
  const vistas = [];
  const llm = { nome: "falso", async *responder(mensagens) { vistas.push(mensagens); yield "ok"; } };
  const dom = criarDominioManual(indice, llm, vocab);
  for (const extras of [{ continuar: { dito: "PASSOS_JA_DITOS" } }, {}]) {
    const r = await dom.responder("como troco um pneu furado", { extras });
    for await (const _ of r.fluxo);
  }
  assert.match(vistas[0][1].content, /PASSOS_JA_DITOS/);
  assert.doesNotMatch(vistas[1][1].content, /PASSOS_JA_DITOS|Ele pediu para continuar/);
});

test("frases repetidas entre falas sao contadas; a oferta e repeticao dentro da mesma fala nao", async () => {
  const { frasesRepetidas } = await import("../ferramentas/congelar-continuacao.mjs");
  assert.deepEqual(frasesRepetidas([
    "Primeiro, pare. Depois, puxe o freio. Quer que eu continue?",
    "Depois, puxe o freio. Por fim, solte os parafusos. Quer que eu continue?",
  ]), ["depois, puxe o freio."]);
  assert.deepEqual(frasesRepetidas(["Pare. Pare.", "Siga."]), []);
});
