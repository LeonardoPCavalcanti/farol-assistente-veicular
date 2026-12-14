// O dialogo junta a resposta curta do motorista com a pergunta que ficou
// pendente. As frases aqui sao de teste, nao do gabarito.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { criarDominioManual } from "../src/dominios/manual.js";
import { criarDominioSimbolos } from "../src/dominios/simbolos.js";
import { criarRoteador } from "../src/dominios/roteador.js";
import { criarMemoriaDeSessao } from "../src/conversa/memoria.js";
import { criarDialogo, ehPerguntaNova, TEXTO_SEM_RESPOSTA } from "../src/conversa/dialogo.js";

const ler = async (n) => JSON.parse(await readFile(new URL(`../dados/${n}`, import.meta.url), "utf8"));
const catalogo = await ler("simbolos.json");
const aparencias = await ler("aparencia.json");
const orientacoes = await ler("orientacao.json");
const indice = await ler("indice.json");
const vocabulario = await ler("vocabulario.json");

function dialogoReal() {
  const roteador = criarRoteador([
    criarDominioSimbolos(catalogo, aparencias, orientacoes),
    criarDominioManual(indice, null, vocabulario, null),
  ]);
  return criarDialogo({ roteador, memoria: criarMemoriaDeSessao() });
}

test("resposta ao pedido de descricao fecha a pendencia", async () => {
  const d = dialogoReal();
  const a = await d.responder("s1", "acendeu uma luz amarela");
  assert.equal(a.abriu_pendencia, true);
  assert.equal(a.seq, 1);
  const b = await d.responder("s1", "parece um pneu");
  assert.equal(b.fechou_pendencia, true);
  assert.equal(b.resultado.resposta.simbolo.id, 20);
  assert.equal(b.resultado.dominio, "simbolos");
  assert.deepEqual(b.resultado.tentados, ["simbolos"]);
  assert.equal(b.pergunta_combinada, "acendeu uma luz amarela parece um pneu");
  assert.equal(b.seq, 2);
  assert.equal(b.abriu_pendencia, false);
});

test("fala que nao ajuda cai no roteamento normal", async () => {
  const d = dialogoReal();
  await d.responder("s1", "acendeu uma luz amarela");
  const b = await d.responder("s1", "sei la");
  assert.equal(b.fechou_pendencia, false);
  assert.equal(b.pergunta_combinada, null);
});

test("pergunta nova nao e sequestrada", async () => {
  const d = dialogoReal();
  await d.responder("s1", "acendeu uma luz amarela");
  const b = await d.responder("s1", "qual a pressao correta do pneu");
  assert.equal(b.fechou_pendencia, false);
  assert.equal(b.pergunta_combinada, null);
  assert.equal(b.resultado.dominio, "manual");
});

test("continuacao ambigua nao abre pendencia com o texto juntado", async () => {
  // A juntada "...derrapando a primeira" volta ambigua e com pendencia propria.
  // Essa pendencia nao pode ser guardada: senao o turno seguinte juntaria tres
  // falas, e assim por diante.
  const d = dialogoReal();
  const a = await d.responder("s1", "apareceu uma luz amarela de carro derrapando");
  assert.equal(a.abriu_pendencia, true);
  assert.deepEqual(a.resultado.resposta.pendencia.candidatos, [12, 13]);
  const b = await d.responder("s1", "a primeira");
  assert.equal(b.fechou_pendencia, false);
  assert.equal(b.pergunta_combinada, null);
  assert.equal(b.abriu_pendencia, false);
  // Esta fala fecharia contra os candidatos [12, 13]; se fechar aqui, alguma
  // pendencia sobreviveu ao turno de "a primeira".
  const c = await d.responder("s1", "a que tem OFF escrito");
  assert.equal(c.fechou_pendencia, false);
  assert.equal(c.pergunta_combinada, null);
  const pergunta = c.resultado.resposta.pendencia?.pergunta ?? "";
  assert.ok(!pergunta.includes("derrapando a primeira"));
});

test("sessoes diferentes nao compartilham pendencia", async () => {
  const d = dialogoReal();
  await d.responder("s1", "acendeu uma luz amarela");
  const b = await d.responder("s2", "parece um pneu");
  assert.equal(b.fechou_pendencia, false);
  assert.equal(b.pergunta_combinada, null);
  assert.equal(b.seq, 1);
});

test("ehPerguntaNova", () => {
  for (const f of ["qual a pressao", "o que faco", "Posso seguir?"]) {
    assert.equal(ehPerguntaNova(f), true, f);
  }
  for (const f of ["parece um pneu", "como se fosse um pneu", "a que tem OFF"]) {
    assert.equal(ehPerguntaNova(f), false, f);
  }
});

// Medido no telefone em 14/12: depois de "como e o desenho da que acendeu?",
// "quem ganhou a copa de 2002" foi juntada a pendencia e voltou o mesmo pedido
// de descricao, em vez da recusa. Ninguem descreve uma luz comecando por "quem".
test("ehPerguntaNova reconhece pergunta que comeca por quem", () => {
  assert.equal(ehPerguntaNova("quem ganhou a copa de 2002"), true);
  assert.equal(ehPerguntaNova("Quem fabrica o carro?"), true);
  assert.equal(ehPerguntaNova("quemquer coisa"), false);
});

test("ehPerguntaNova ignora caixa, espaco e pontuacao no inicio", () => {
  for (const f of ["  QUAL a pressao", "...onde fica o estepe", "  ¿Quando trocar o oleo", "O QUE faco"]) {
    assert.equal(ehPerguntaNova(f), true, f);
  }
});

test("ehPerguntaNova casa palavra inteira", () => {
  for (const f of ["qualquer uma", "quantidade de oleo", "ondeee", "posso?"]) {
    assert.equal(ehPerguntaNova(f), f === "posso?", f);
  }
  // "o que" sao duas palavras: "oque" e "o quero" nao contam.
  assert.equal(ehPerguntaNova("oque faco"), false);
  assert.equal(ehPerguntaNova("o quero"), false);
  assert.equal(ehPerguntaNova(""), false);
});

test("ehPerguntaNova compara sem acento", () => {
  for (const f of ["por quê acendeu", "porquê acendeu", "por que acendeu", "porque acendeu", "Quântos km"]) {
    assert.equal(ehPerguntaNova(f), true, f);
  }
});

test("pendencia de dominio fora do roteador cai no roteamento normal", async () => {
  const chamadas = [];
  const falso = {
    nome: "falso",
    async responder(pergunta, contexto) {
      chamadas.push({ pergunta, pendencia: contexto.extras?.pendencia });
      if (chamadas.length === 1) {
        return {
          suportada: true, ambiguo: true, confianca: 0.9, texto: "qual?",
          pendencia: { dominio: "inexistente", pergunta },
        };
      }
      return { suportada: true, ambiguo: false, confianca: 0.9, texto: "ok" };
    },
  };
  const d = criarDialogo({ roteador: criarRoteador([falso]), memoria: criarMemoriaDeSessao() });
  const r1 = await d.responder("s1", "um");
  assert.equal(r1.abriu_pendencia, true);
  const r2 = await d.responder("s1", "dois");
  assert.equal(r2.fechou_pendencia, false);
  assert.equal(r2.pergunta_combinada, null);
  assert.equal(r2.resultado.dominio, "falso");
  assert.deepEqual(r2.resultado.tentados, ["falso"]);
  assert.equal(chamadas[1].pergunta, "dois");
  assert.equal(chamadas[1].pendencia, undefined);
  await d.responder("s1", "tres");
  assert.equal(chamadas.length, 3);
  assert.equal(chamadas[2].pergunta, "tres");
  assert.equal(chamadas[2].pendencia, undefined);
});

test("erro do dominio na continuacao propaga e consome a pendencia", async () => {
  let n = 0;
  const falso = {
    nome: "falso",
    async responder(pergunta, contexto) {
      n++;
      if (n === 1) {
        return {
          suportada: true, ambiguo: true, confianca: 0.9, texto: "qual?",
          pendencia: { dominio: "falso", pergunta },
        };
      }
      if (contexto.extras?.pendencia) throw new Error("falha simulada");
      return { suportada: false, confianca: 0 };
    },
  };
  const memoria = criarMemoriaDeSessao();
  const d = criarDialogo({ roteador: criarRoteador([falso]), memoria });
  await d.responder("s1", "um");
  await assert.rejects(d.responder("s1", "dois"), /falha simulada/);
  assert.equal(memoria.tomar("s1"), null);
  const r3 = await d.responder("s1", "tres");
  assert.equal(r3.seq, 3);
  assert.equal(r3.fechou_pendencia, false);
});

test("pendencia so vale um turno", async () => {
  const chamadas = [];
  let n = 0;
  const falso = {
    nome: "falso",
    async responder(pergunta, contexto) {
      chamadas.push({ pergunta, pendencia: contexto.extras?.pendencia });
      n++;
      if (n === 1) {
        return {
          suportada: true, ambiguo: true, confianca: 0.9, texto: "qual?",
          pendencia: { dominio: "falso", pergunta },
        };
      }
      return { suportada: false, confianca: 0 };
    },
  };
  const d = criarDialogo({ roteador: criarRoteador([falso]), memoria: criarMemoriaDeSessao() });
  const r1 = await d.responder("s1", "um");
  const r2 = await d.responder("s1", "dois");
  const r3 = await d.responder("s1", "tres");
  assert.deepEqual([r1.abriu_pendencia, r2.abriu_pendencia, r3.abriu_pendencia], [true, false, false]);
  // Turno 2: uma chamada com a pendencia (juntada) e uma sem (roteamento).
  assert.equal(chamadas[1].pergunta, "um dois");
  assert.equal(chamadas[1].pendencia.pergunta, "um");
  const doTerceiro = chamadas.filter((c) => c.pergunta.includes("tres"));
  assert.ok(doTerceiro.length > 0);
  assert.ok(doTerceiro.every((c) => c.pendencia === undefined));
});

test("erro do dominio leva o seq consumido, na continuacao e no roteamento", async () => {
  let n = 0;
  const falso = {
    nome: "falso",
    async responder(pergunta, contexto) {
      n++;
      if (n === 1) {
        return {
          suportada: true, ambiguo: true, confianca: 0.9, texto: "qual?",
          pendencia: { dominio: "falso", pergunta },
        };
      }
      // Turno 2 falha na continuacao; turno 3, sem pendencia, falha no rotear.
      throw new Error(contexto.extras?.pendencia ? "falha na continuacao" : "falha no rotear");
    },
  };
  const d = criarDialogo({ roteador: criarRoteador([falso]), memoria: criarMemoriaDeSessao() });
  await d.responder("s1", "um");
  await assert.rejects(d.responder("s1", "dois"), (e) => {
    assert.match(e.message, /continuacao/);
    assert.equal(e.seq, 2);
    return true;
  });
  await assert.rejects(d.responder("s1", "tres"), (e) => {
    assert.match(e.message, /rotear/);
    assert.equal(e.seq, 3);
    return true;
  });
});

test("resposta sem texto vira um pedido para repetir, nunca silencio", async () => {
  for (const texto of ["", "   \n", undefined]) {
    const falso = {
      nome: "falso",
      async responder() {
        return { suportada: true, ambiguo: false, confianca: 0.9, texto, fonte: "manual, pagina 10", alerta: "pare" };
      },
    };
    const d = criarDialogo({ roteador: criarRoteador([falso]), memoria: criarMemoriaDeSessao() });
    const r = await d.responder("s1", "como prendo a cadeirinha");
    assert.equal(r.resultado.resposta.texto, TEXTO_SEM_RESPOSTA);
    assert.equal(r.resultado.resposta.fonte, "sem resposta");
    assert.equal(r.resultado.resposta.alerta, "pare");
    assert.equal(r.resultado.dominio, "falso");
  }
});

test("resposta com texto passa intacta", async () => {
  const falso = {
    nome: "falso",
    async responder() {
      return { suportada: true, ambiguo: false, confianca: 0.9, texto: "ok", fonte: "manual, pagina 10" };
    },
  };
  const d = criarDialogo({ roteador: criarRoteador([falso]), memoria: criarMemoriaDeSessao() });
  const r = await d.responder("s1", "pergunta");
  assert.equal(r.resultado.resposta.texto, "ok");
  assert.equal(r.resultado.resposta.fonte, "manual, pagina 10");
});

// Teste de voz de 29/10 no Poco: o reconhecedor engoliu o "P" de "ela se
// parece com um P". A juntada nao escolheu a luz e o roteamento normal recusou
// com "nao encontrei no manual", no meio de uma conversa que o proprio
// assistente abriu.
test("resposta que nao escolhe a luz pede a descricao de novo em vez de recusar", async () => {
  const d = dialogoReal();
  const a = await d.responder("s1", "acendeu uma luz vermelha no meu carro");
  assert.equal(a.abriu_pendencia, true);
  const b = await d.responder("s1", "Ela se parece com um");
  assert.notEqual(b.resultado.resposta.fonte, "recusa");
  assert.equal(b.resultado.dominio, "simbolos");
  assert.equal(b.abriu_pendencia, true);
  assert.equal(b.fechou_pendencia, false);
  // A pendencia reaberta e a pergunta original: a fala seguinte junta duas
  // falas, nunca tres.
  const c = await d.responder("s1", "Ela se parece com um P");
  assert.equal(c.fechou_pendencia, true);
  assert.equal(c.pergunta_combinada, "acendeu uma luz vermelha no meu carro Ela se parece com um P");
  assert.equal(c.resultado.resposta.simbolo.id, 2);
});

test("a descricao so e pedida de novo uma vez", async () => {
  const d = dialogoReal();
  await d.responder("s1", "acendeu uma luz vermelha no meu carro");
  const b = await d.responder("s1", "Ela se parece com um");
  assert.equal(b.abriu_pendencia, true);
  const c = await d.responder("s1", "Ela se parece com um");
  assert.equal(c.abriu_pendencia, false);
  assert.equal(c.pergunta_combinada, null);
});
