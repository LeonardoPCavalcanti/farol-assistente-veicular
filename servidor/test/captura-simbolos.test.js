import test from "node:test";
import assert from "node:assert/strict";
import { criarDominioSimbolos, entradaEstrita } from "../src/dominios/simbolos.js";
import { carregarJson } from "../src/config.js";
import { configComIndice } from "../ferramentas/comum.mjs";

test("evento sozinho nao basta; evento com cor, objeto, lugar ou termo do catalogo basta", () => {
  assert.equal(entradaEstrita("surgiu um imprevisto", false, false), false);
  assert.equal(entradaEstrita("apareceu uma coisa vermelha", true, false), true);
  assert.equal(entradaEstrita("acendeu uma luz", false, false), true);
  assert.equal(entradaEstrita("apareceu algo no painel", false, false), true);
  assert.equal(entradaEstrita("acendeu o abs", false, true), true);
});

test("cor sozinha nao basta; cor com objeto ou com lugar basta", () => {
  assert.equal(entradaEstrita("avancar o sinal vermelho", true, false), false);
  assert.equal(entradaEstrita("o carro vermelho", true, true), false);
  assert.equal(entradaEstrita("tem uma luz amarela", true, false), true);
  assert.equal(entradaEstrita("um negocio amarelo no painel", true, false), true);
});

test("objeto so basta com termo do catalogo; lugar, sinal e lampada sozinhos nao bastam", () => {
  assert.equal(entradaEstrita("acende a luz da sala", false, false), false);
  assert.equal(entradaEstrita("o que significa a luz do abs", false, true), true);
  assert.equal(entradaEstrita("como vejo o consumo medio no painel", false, true), false);
  assert.equal(entradaEstrita("o sinal do celular esta fraco", false, false), false);
  assert.equal(entradaEstrita("qual lampada vai no farol", false, true), false);
});

test("a comparacao ignora acento e caixa", () => {
  assert.equal(entradaEstrita("O que significa o Símbolo da bateria", false, true), true);
  assert.equal(entradaEstrita("Tem um ÍCONE amarelo", true, false), true);
});

const dados = async () => [await carregarJson("../dados/simbolos.json"), await carregarJson("../dados/aparencia.json"), await carregarJson("../dados/orientacao.json")];

test("com a captura estrita o dominio deixa passar pergunta que so tem palavra de pista", async () => {
  const d = criarDominioSimbolos(...await dados(), { capturaEstrita: true });
  for (const p of ["acende a luz da sala", "como acerto a hora do relogio do painel",
    "quantos pontos perco se avancar o sinal vermelho", "como vejo o consumo medio no painel"]) {
    assert.equal((await d.responder(p)).suportada, false, p);
  }
});

test("com a captura estrita a pergunta de luz do painel continua no dominio", async () => {
  const d = criarDominioSimbolos(...await dados(), { capturaEstrita: true });
  for (const p of ["acendeu uma luz amarela de pneu no painel", "acendeu uma luz vermelha", "o que significa a luz do abs"]) {
    assert.equal((await d.responder(p)).suportada, true, p);
  }
});

test("com a entrada anterior pedida o dominio captura como antes do segundo marco", async () => {
  const d = criarDominioSimbolos(...await dados(), { capturaCombinada: false });
  assert.equal((await d.responder("acende a luz da sala")).suportada, true);
  assert.equal((await d.responder("como vejo o consumo medio no painel")).suportada, true);
});

test("a linha do registro traz a entrada sempre que ela nao e a anterior ao segundo marco", () => {
  assert.deepEqual(configComIndice({ llm: false }, { CAPTURA_SIMBOLOS: "" }), { llm: false, captura_simbolos: "formas" });
  assert.deepEqual(configComIndice({ llm: false }, {}), { llm: false, captura_simbolos: "formas" });
  assert.deepEqual(configComIndice({ llm: false }, { CAPTURA_SIMBOLOS: "atual" }), { llm: false });
  assert.deepEqual(configComIndice({ llm: false }, { CAPTURA_SIMBOLOS: "estrita" }), { llm: false, captura_simbolos: "estrita" });
});

const { contarCaptura } = await import("../ferramentas/sondas-captura.mjs");

test("a contagem de captura separa simbolos, manual, telemetria e recusa por grupo", () => {
  const c = contarCaptura([
    { grupo: "fora-com-pista", dominio: "simbolos" }, { grupo: "fora-com-pista", dominio: "nenhum" },
    { grupo: "manual-com-pista", dominio: "manual" }, { grupo: "manual-com-pista", dominio: "conect2ai" },
  ]);
  assert.deepEqual(c["fora-com-pista"], { total: 2, simbolos: 1, manual: 0, conect2ai: 0, recusadas: 1 });
  assert.deepEqual(c["manual-com-pista"], { total: 2, simbolos: 0, manual: 1, conect2ai: 1, recusadas: 0 });
  assert.deepEqual(c["simbolo-novo"], { total: 0, simbolos: 0, manual: 0, conect2ai: 0, recusadas: 0 });
});

const { entradaCombinada } = await import("../src/dominios/simbolos.js");

test("na combinada o painel que avisa, diz ou acusa entra; o painel que so e lugar nao", () => {
  assert.equal(entradaCombinada("o painel avisa que o fluido de freio esta baixo", false, true), true);
  assert.equal(entradaCombinada("o painel diz que o freio de estacionamento esta puxado", false, true), true);
  assert.equal(entradaCombinada("o quadro esta acusando alguma coisa", false, false), true);
  assert.equal(entradaCombinada("como vejo o consumo medio no painel", false, true), false);
  assert.equal(entradaCombinada("o que mostra o painel de instrumentos", false, true), false);
  assert.equal(entradaCombinada("o painel mostrou falha na direcao eletromecanica", false, true), true);
  assert.equal(entradaCombinada("o medico avisa que preciso emagrecer", false, false), false);
});

test("na combinada o ponteiro com cor entra", () => {
  assert.equal(entradaCombinada("o ponteiro da temperatura subiu ate o vermelho", true, true), true);
});

test("na combinada objeto com termo do catalogo nao basta em pergunta de procedimento", () => {
  assert.equal(entradaCombinada("como desligo a luz do porta malas", false, true), false);
  assert.equal(entradaCombinada("o que significa a luz do abs", false, true), true);
  assert.equal(entradaCombinada("acendeu a luz do oleo como procedo", false, true), true);
});

test("com a entrada combinada as sondas de alerta descritas sem luz ficam no dominio", async () => {
  const d = criarDominioSimbolos(...await dados(), { capturaCombinada: true });
  for (const p of ["o painel avisa que o fluido de freio esta baixo", "o painel avisa que a transmissao esta avariada",
    "o ponteiro da temperatura subiu ate o vermelho", "o painel avisa que o capo esta aberto"]) {
    assert.equal((await d.responder(p)).suportada, true, p);
  }
  for (const p of ["acende a luz da sala", "como acerto a hora do relogio do painel", "como desligo a luz do porta malas"]) {
    assert.equal((await d.responder(p)).suportada, false, p);
  }
});

test("na combinada a fala que responde a uma pergunta do dominio dispensa a entrada", async () => {
  const d = criarDominioSimbolos(...await dados(), { capturaCombinada: true });
  assert.equal((await d.responder("e vermelha")).suportada, false);
  assert.equal((await d.responder("e vermelha", { extras: { respondeA: "simbolos" } })).suportada, true);
  assert.equal((await d.responder("e vermelha", { extras: { respondeA: "manual" } })).suportada, false);
  // A dispensa devolve a entrada anterior, nao entrada nenhuma: fala sem cor
  // e sem pista continua fora, como sempre esteve (teste de dialogo "a
  // descricao so e pedida de novo uma vez").
  assert.equal((await d.responder("a primeira", { extras: { respondeA: "simbolos" } })).suportada, false);
});

test("o registro guarda a combinada com o nome dela", () => {
  assert.deepEqual(configComIndice({ llm: false }, { CAPTURA_SIMBOLOS: "combinada" }), { llm: false, captura_simbolos: "combinada" });
});

test("sem opcao nenhuma o dominio usa a entrada de formas, padrao desde o terceiro marco", async () => {
  const d = criarDominioSimbolos(...await dados());
  assert.equal((await d.responder("tem uma luz no painel")).suportada, true);
  assert.equal((await d.responder("as luzes do painel estao acesas")).suportada, true);
  assert.equal((await d.responder("acende a luz da sala")).suportada, false);
  assert.equal((await d.responder("o painel avisa que o fluido de freio esta baixo")).suportada, true);
});

test("CAPTURA_SIMBOLOS escolhe a entrada, e sem a variavel vale a de formas", async () => {
  const { execFileSync } = await import("node:child_process");
  const { fileURLToPath } = await import("node:url");
  const raiz = fileURLToPath(new URL("..", import.meta.url));
  const ler = (valor) => {
    const env = { ...process.env };
    delete env.CAPTURA_SIMBOLOS;
    if (valor !== null) env.CAPTURA_SIMBOLOS = valor;
    return execFileSync(process.execPath, ["-e", "import('./src/config.js').then(m => console.log(m.config.capturaSimbolos))"],
      { cwd: raiz, env, encoding: "utf8" }).trim();
  };
  assert.equal(ler(null), "formas");
  assert.equal(ler("atual"), "atual");
  assert.equal(ler("estrita"), "estrita");
  assert.equal(ler("combinada"), "combinada");
  assert.equal(ler("qualquer"), "formas");
});

test("na combinada a resposta sem cor a uma pergunta aceita por indicador ou ponteiro continua no dominio", async () => {
  const d = criarDominioSimbolos(...await dados(), { capturaCombinada: true });
  const primeira = await d.responder("o indicador do oleo");
  assert.equal(primeira.suportada, true);
  const juntada = await d.responder("o indicador do oleo nao sei", { extras: { pendencia: primeira.pendencia } });
  assert.equal(juntada.suportada, true);
});

const { entradaFormas } = await import("../src/dominios/simbolos.js");

test("na entrada de formas o plural e a flexao contam", () => {
  assert.equal(entradaFormas("as luzes do painel estao acesas", false, false), true);
  assert.equal(entradaFormas("apareceram umas coisas vermelhas", false, false), true);
  assert.equal(entradaFormas("acenderam os avisos", false, false), false);
  assert.equal(entradaFormas("umas luzes amarelas", false, false), true);
});

test("na entrada de formas objeto e lugar bastam, menos em pergunta de procedimento", () => {
  assert.equal(entradaFormas("tem uma luz no painel", false, false), true);
  assert.equal(entradaFormas("que luz e essa no painel", false, false), true);
  assert.equal(entradaFormas("como diminuo a luz do painel a noite", false, false), false);
  assert.equal(entradaFormas("como vejo o consumo medio no painel", false, true), false);
});

test("na entrada de formas so e procedimento o como seguido de verbo de operar", () => {
  assert.equal(entradaFormas("a luz do oleo como procedo", false, true), true);
  assert.equal(entradaFormas("o simbolo do airbag nao apaga como resolvo", false, true), true);
  assert.equal(entradaFormas("como desligo a luz do porta malas", false, true), false);
  assert.equal(entradaFormas("a luz de leitura nao funciona como troco", false, true), false);
});

test("na entrada de formas indicou e relato, e o que a combinada recusava de fora continua fora", () => {
  assert.equal(entradaFormas("o painel indicou falha no freio", false, true), true);
  assert.equal(entradaFormas("acende a luz da sala", false, false), false);
  assert.equal(entradaFormas("o medico avisa que preciso emagrecer", false, false), false);
  assert.equal(entradaFormas("quantos pontos perco se avancar o sinal vermelho", true, false), false);
});

test("com a entrada de formas o dominio aceita as variacoes e solta o procedimento", async () => {
  const d = criarDominioSimbolos(...await dados(), { capturaFormas: true });
  for (const p of ["as luzes do painel estao acesas", "tem uma luz no painel", "a luz do oleo como procedo"]) {
    assert.equal((await d.responder(p)).suportada, true, p);
  }
  assert.equal((await d.responder("como desligo a luz do porta malas")).suportada, false);
  const combinada = criarDominioSimbolos(...await dados(), { capturaCombinada: true });
  assert.equal((await combinada.responder("tem uma luz no painel")).suportada, false);
});
