// Contrato do fluxo: uma resposta de dominio pode chegar em pedacos.
import { test } from "node:test";
import assert from "node:assert/strict";
import { textoCompleto, fixarTexto } from "../src/dominios/base.js";
import { criarDominioManual } from "../src/dominios/manual.js";
import { criarRoteador } from "../src/dominios/roteador.js";
import { criarMemoriaDeSessao } from "../src/conversa/memoria.js";
import { criarDialogo, TEXTO_SEM_RESPOSTA } from "../src/conversa/dialogo.js";

async function* de(...pedacos) { for (const p of pedacos) yield p; }

function dominioFalso(fluxo, extra = {}) {
  return {
    nome: "falso",
    async responder() {
      return { suportada: true, ambiguo: false, confianca: 0.9, texto: "", fluxo, fonte: "manual, pagina 10", ...extra };
    },
  };
}

test("textoCompleto devolve o texto quando nao ha fluxo", async () => {
  assert.equal(await textoCompleto({ texto: "a" }), "a");
  assert.equal(await textoCompleto({}), "");
});

test("textoCompleto junta os pedacos do fluxo", async () => {
  assert.equal(await textoCompleto({ texto: "", fluxo: de("a", "b") }), "ab");
  assert.equal(await textoCompleto({ texto: "", fluxo: de() }), "");
});

test("fluxo so com espacos vira pedido para repetir e troca a fonte depois de consumido", async () => {
  const d = criarDialogo({ roteador: criarRoteador([dominioFalso(de("  ", "\n"))]), memoria: criarMemoriaDeSessao() });
  const r = await d.responder("s1", "como prendo a cadeirinha");
  const resposta = r.resultado.resposta;
  assert.equal(resposta.fonte, "manual, pagina 10"); // ainda nao se sabe que veio vazio
  assert.equal(await textoCompleto(resposta), TEXTO_SEM_RESPOSTA);
  assert.equal(resposta.fonte, "sem resposta");
});

test("fluxo vazio tambem vira pedido para repetir", async () => {
  const d = criarDialogo({ roteador: criarRoteador([dominioFalso(de())]), memoria: criarMemoriaDeSessao() });
  const r = await d.responder("s1", "pergunta");
  assert.equal(await textoCompleto(r.resultado.resposta), TEXTO_SEM_RESPOSTA);
  assert.equal(r.resultado.resposta.fonte, "sem resposta");
});

test("fluxo com texto passa intacto e a fonte nao muda", async () => {
  const d = criarDialogo({ roteador: criarRoteador([dominioFalso(de("Ola", " mundo."), { alerta: "pare" })]), memoria: criarMemoriaDeSessao() });
  const r = await d.responder("s1", "pergunta");
  assert.equal(await textoCompleto(r.resultado.resposta), "Ola mundo.");
  assert.equal(r.resultado.resposta.fonte, "manual, pagina 10");
  assert.equal(r.resultado.resposta.alerta, "pare");
});

test("manual com llm: responder nao chama o llm, consumir chama uma vez e leva o sinal", async () => {
  const indice = { total_trechos: 1, trechos: [{ id: "t1", pagina: 163, texto: "O macaco fica no porta-malas, ao lado do estepe." }] };
  let chamadas = 0, opcoes = null;
  const llm = {
    async *responder(mensagens, o) { chamadas++; opcoes = o; yield "Fica "; yield "no porta-malas."; },
  };
  const manual = criarDominioManual(indice, llm);
  const sinal = new AbortController().signal;
  const r = await manual.responder("onde fica o macaco", { sinal });
  assert.equal(chamadas, 0);
  assert.equal(r.texto, "");
  assert.equal(r.suportada, true);
  assert.match(r.fonte, /pagina 163/);
  assert.equal(await textoCompleto(r), "Fica no porta-malas.");
  assert.equal(chamadas, 1);
  assert.equal(opcoes.sinal, sinal);
});

test("fixarTexto drena o fluxo para texto e tira o fluxo da resposta", async () => {
  const r = { texto: "", fonte: "f", fluxo: de("Fica ", "no porta-malas.") };
  assert.equal(await fixarTexto(r), "Fica no porta-malas.");
  assert.equal(r.texto, "Fica no porta-malas.");
  assert.equal("fluxo" in r, false);
  const pronta = { texto: "ja pronto" };
  assert.equal(await fixarTexto(pronta), "ja pronto");
  assert.deepEqual(pronta, { texto: "ja pronto" });
});

const INDICE_MACACO = { total_trechos: 1, trechos: [{ id: "t1", pagina: 163, texto: "O macaco fica no porta-malas,\n  ao lado do estepe. ".repeat(20) }] };

test("manual sem llm: fala a pagina do primeiro achado e guarda o trecho cru fora da fala", async () => {
  const manual = criarDominioManual(INDICE_MACACO, null);
  const r = await manual.responder("onde fica o macaco");
  assert.equal(r.texto, "Isso est\u00e1 no manual do Polo, na p\u00e1gina 163.");
  assert.equal(r.suportada, true);
  assert.equal(r.fonte, "manual, pagina 163 (sem LLM)");
  assert.equal(r.trecho.length, 400);
  assert.match(r.trecho, /^O macaco fica no porta-malas, ao lado do estepe\. O macaco/);
  assert.equal(r.trechos[0].pagina, 163);
});

test("manual com llm: nao ganha campo trecho e o texto segue vazio", async () => {
  const llm = { async *responder() { yield "Fica no porta-malas."; } };
  const r = await criarDominioManual(INDICE_MACACO, llm).responder("onde fica o macaco");
  assert.equal(r.texto, "");
  assert.ok(r.fluxo);
  assert.equal("trecho" in r, false);
});

test("manual sem llm e sem achado continua na resposta nao suportada", async () => {
  const vazio = criarDominioManual({ total_trechos: 0, trechos: [] }, null);
  const r = await vazio.responder("onde fica o macaco");
  assert.equal(r.suportada, false);
  assert.equal(r.confianca, 0);
  assert.equal(r.fonte, "nenhum trecho do manual casou com a pergunta");
  // O dominio devolve texto vazio de proposito; quem garante a fala e o
  // dialogo. Conferir pela ponta que o motorista ouve, nao so pelo dominio.
  const d = criarDialogo({ roteador: criarRoteador([vazio]), memoria: criarMemoriaDeSessao() });
  const falado = await textoCompleto((await d.responder("s1", "onde fica o macaco")).resultado.resposta);
  assert.ok(falado.trim().length > 0);
});
