// Corte do fluxo de texto em frases para a voz: cada frase vira uma chamada
// de sintese, entao o ponto de corte decide a entonacao.
import { test } from "node:test";
import assert from "node:assert/strict";
import { emFrases, frasesDoTexto } from "../src/conversa/frases.js";

// Simula tokens: quebra o texto em pedacos de n caracteres, no meio das palavras.
async function* emPedacos(texto, n) {
  for (let i = 0; i < texto.length; i += n) yield texto.slice(i, i + n);
}

async function coletar(fluxo) {
  const saida = [];
  for await (const f of fluxo) saida.push(f);
  return saida;
}

const viaFluxo = (texto, n = 3, opcoes) => coletar(emFrases(emPedacos(texto, n), opcoes));

test("corta em ponto final e exclamacao com pedacos de 3 caracteres", async () => {
  assert.deepEqual(
    await viaFluxo("Pare o carro. Ligue o pisca-alerta!"),
    ["Pare o carro.", "Ligue o pisca-alerta!"],
  );
});

test("corta em interrogacao", async () => {
  assert.deepEqual(
    await viaFluxo("O freio esta acionado? Confirme no painel."),
    ["O freio esta acionado?", "Confirme no painel."],
  );
});

test("nao corta dentro de numero", async () => {
  const f = await viaFluxo("Calibre para 2.5 bar. Depois confira.");
  assert.equal(f.length, 2);
  assert.ok(f[0].endsWith("bar."));
  assert.equal(f[0], "Calibre para 2.5 bar.");
});

test("nao corta em abreviacao antes de numero", async () => {
  assert.deepEqual(
    await viaFluxo("Consulte o manual na p. 57 do capitulo. Pronto."),
    ["Consulte o manual na p. 57 do capitulo.", "Pronto."],
  );
});

test("abreviacao no meio da frase nao corta", async () => {
  assert.deepEqual(
    await viaFluxo("Ande no maximo aprox. 10 km antes de voltar. Depois confira o nivel."),
    ["Ande no maximo aprox. 10 km antes de voltar.", "Depois confira o nivel."],
  );
});

test("abreviacao compara sem acento e sem caixa", async () => {
  assert.deepEqual(
    await viaFluxo("Consulte o manual na p\u00e1g. 12 hoje. Depois volte aqui."),
    ["Consulte o manual na p\u00e1g. 12 hoje.", "Depois volte aqui."],
  );
  assert.deepEqual(
    await viaFluxo("Consulte o manual na pag. 12 hoje. Depois volte aqui."),
    ["Consulte o manual na pag. 12 hoje.", "Depois volte aqui."],
  );
  assert.deepEqual(
    await viaFluxo("Consulte o manual na P\u00c1G. 12 hoje. Depois volte aqui."),
    ["Consulte o manual na P\u00c1G. 12 hoje.", "Depois volte aqui."],
  );
  assert.deepEqual(
    await viaFluxo("Consulte o manual no n\u00ba. 4 hoje. Depois volte aqui."),
    ["Consulte o manual no n\u00ba. 4 hoje.", "Depois volte aqui."],
  );
});

test("termina depois de aspas ou parenteses de fechamento", async () => {
  assert.deepEqual(
    await viaFluxo("Ele disse \"pare.\" Depois siga com calma."),
    ["Ele disse \"pare.\"", "Depois siga com calma."],
  );
  assert.deepEqual(
    await viaFluxo("Confira o nivel (veja o manual.) Depois siga em frente."),
    ["Confira o nivel (veja o manual.)", "Depois siga em frente."],
  );
  assert.deepEqual(
    await viaFluxo("Ele disse \u201cpare.\u201d Depois siga com calma."),
    ["Ele disse \u201cpare.\u201d", "Depois siga com calma."],
  );
  assert.deepEqual(
    await viaFluxo("Ela falou \u00abpare!\u00bb Depois siga com calma."),
    ["Ela falou \u00abpare!\u00bb", "Depois siga com calma."],
  );
});

test("frase curta espera a proxima", async () => {
  assert.deepEqual(
    await viaFluxo("Sim. O freio de m\u00e3o est\u00e1 puxado."),
    ["Sim. O freio de m\u00e3o est\u00e1 puxado."],
  );
});

test("frase curta no fim sai mesmo assim", async () => {
  assert.deepEqual(await viaFluxo("Sim."), ["Sim."]);
  assert.deepEqual(
    await viaFluxo("Pare o carro agora. Sim."),
    ["Pare o carro agora.", "Sim."],
  );
});

test("sem pontuacao corta na ultima virgula ou espaco antes de 160", async () => {
  const palavras = Array.from({ length: 60 }, (_, i) => `palavra${i}`);
  const texto = palavras.join(" ");
  const f = await viaFluxo(texto, 5);
  assert.ok(f.length >= 3);
  for (const frase of f) assert.ok(frase.length <= 160, `frase com ${frase.length}`);
  // nada se perde nem e cortado no meio de palavra
  assert.equal(f.join(" "), texto);
});

test("sem pontuacao prefere a virgula quando ela e o ultimo corte", async () => {
  // Virgula seguida de espaco: grudada na palavra seguinte ela e decimal e
  // nao corta (31/10, teste da virgula decimal mais abaixo).
  const inicio = "a".repeat(100) + " " + "b".repeat(40) + ",";
  const texto = inicio + " " + "c".repeat(30) + " resto";
  const f = await viaFluxo(texto, 7);
  assert.equal(f[0], inicio);
  assert.equal(f[1], "c".repeat(30) + " resto");
});

test("palavra sem espaco maior que o limite e cortada no limite", async () => {
  const f = await viaFluxo("x".repeat(400), 9);
  for (const frase of f) assert.ok(frase.length <= 160);
  assert.equal(f.join(""), "x".repeat(400));
});

test("resto sem pontuacao no fim sai como ultima frase", async () => {
  assert.deepEqual(
    await viaFluxo("Pare o carro. Ligue o pisca-alerta"),
    ["Pare o carro.", "Ligue o pisca-alerta"],
  );
});

test("fluxo vazio e so espacos nao produzem nada", async () => {
  assert.deepEqual(await coletar(emFrases(emPedacos("", 3))), []);
  assert.deepEqual(await viaFluxo("   \n  "), []);
  assert.deepEqual(frasesDoTexto(""), []);
  assert.deepEqual(frasesDoTexto("  \t "), []);
});

test("opcoes minimo e maximo valem", async () => {
  assert.deepEqual(
    await viaFluxo("Sim. Nao e assim.", 4, { minimo: 3 }),
    ["Sim.", "Nao e assim."],
  );
  const f = await viaFluxo("um dois tres quatro cinco seis sete", 4, { maximo: 12 });
  for (const frase of f) assert.ok(frase.length <= 12);
  assert.equal(f.join(" "), "um dois tres quatro cinco seis sete");
});

test("frasesDoTexto e emFrases dao o mesmo resultado, qualquer tamanho de pedaco", async () => {
  const textos = [
    "Pare o carro. Ligue o pisca-alerta!",
    "Calibre para 2.5 bar. Depois confira.",
    "Consulte o manual na p. 57 do capitulo. Pronto.",
    "Sim. O freio de m\u00e3o est\u00e1 puxado.",
    "Rode aprox. 10 km. Confira? Tudo certo!!! Fim...  E mais um resto",
    Array.from({ length: 60 }, (_, i) => `palavra${i}`).join(" "),
    "",
    "   ",
  ];
  for (const t of textos) {
    const esperado = frasesDoTexto(t);
    for (const n of [1, 2, 3, 5, 8, 1000]) {
      assert.deepEqual(await viaFluxo(t, n), esperado, `texto ${JSON.stringify(t)} pedaco ${n}`);
    }
  }
});

test("frasesDoTexto devolve array de frases sem espaco nas pontas", () => {
  assert.deepEqual(
    frasesDoTexto("  Pare o carro.   Ligue o pisca-alerta!  "),
    ["Pare o carro.", "Ligue o pisca-alerta!"],
  );
});

// Primeira frase curta (plano de latencia com voz, 29/10): o Piper sintetiza a
// frase inteira antes de mandar o audio, e 155 caracteres levavam ~480 ms ate o
// primeiro som. So a primeira frase e partida, e so numa virgula.
const RESPOSTA_DE_SIMBOLO =
  "A luz amarela que acendeu pode indicar que um ou mais pneus estão com pouco ar, " +
  "ou que o sistema que vigia a calibragem está com defeito. Pare em um lugar seguro e confira.";
const PRIMEIRA = { primeira: 90 };

test("primeira frase longa parte na virgula dentro da janela", async () => {
  const esperado = [
    "A luz amarela que acendeu pode indicar que um ou mais pneus estão com pouco ar,",
    "ou que o sistema que vigia a calibragem está com defeito.",
    "Pare em um lugar seguro e confira.",
  ];
  assert.deepEqual(frasesDoTexto(RESPOSTA_DE_SIMBOLO, PRIMEIRA), esperado);
  assert.deepEqual(await viaFluxo(RESPOSTA_DE_SIMBOLO, 3, PRIMEIRA), esperado);
});

test("as frases unidas por espaco devolvem o texto", async () => {
  assert.equal(frasesDoTexto(RESPOSTA_DE_SIMBOLO, PRIMEIRA).join(" "), RESPOSTA_DE_SIMBOLO);
});

test("primeira frase curta sai inteira", () => {
  assert.deepEqual(frasesDoTexto("Pare o carro, agora. Depois ligue o pisca.", PRIMEIRA),
    ["Pare o carro, agora.", "Depois ligue o pisca."]);
});

test("primeira frase longa sem virgula na janela nao e cortada no meio", async () => {
  const primeira = "Puxe a alavanca que fica embaixo do painel do lado esquerdo perto da porta do motorista e depois va ate a frente do carro.";
  const texto = primeira + " Depois abra a tampa.";
  assert.deepEqual(frasesDoTexto(texto, PRIMEIRA), [primeira, "Depois abra a tampa."]);
  assert.deepEqual(await viaFluxo(texto, 3, PRIMEIRA), [primeira, "Depois abra a tampa."]);
});

test("virgula cedo demais nao corta: o primeiro pedaco nao fica so 'Sim,'", () => {
  const texto = "Sim, a luz amarela que acendeu pode indicar que um ou mais pneus estão com pouco ar e que é bom conferir.";
  assert.deepEqual(frasesDoTexto(texto, PRIMEIRA), [texto]);
});

test("so a primeira frase e partida: a segunda longa fica inteira", () => {
  const segunda = "Depois disso, com o carro parado e o motor desligado, abra a tampa e confira o nível do óleo na vareta.";
  const frases = frasesDoTexto("Pare o carro. " + segunda, PRIMEIRA);
  assert.deepEqual(frases, ["Pare o carro.", segunda]);
});

test("sem a opcao, a primeira frase longa sai inteira como antes", () => {
  assert.equal(frasesDoTexto(RESPOSTA_DE_SIMBOLO)[0],
    "A luz amarela que acendeu pode indicar que um ou mais pneus estão com pouco ar, ou que o sistema que vigia a calibragem está com defeito.");
});

// Achado pelo teste de ponta a ponta do segundo dominio (31/10): "5,6
// quilometros" saia "5, 6" na tela e na voz, porque o corte da primeira frase
// partia na virgula decimal. A mesma regra do ponto ("2.5") vale para a
// virgula: so corta virgula seguida de espaco. Frases de teste.
test("virgula decimal nao parte a frase, nem a primeira nem a forcada", async () => {
  const texto = "Na sua última viagem você percorreu 5,6 quilômetros em 12 minutos, com velocidade média de 29 quilômetros por hora.";
  const frases = frasesDoTexto(texto, PRIMEIRA);
  assert.ok(frases.every((f) => !/\d,$/.test(f)), JSON.stringify(frases));
  assert.equal(frases.join(" "), texto);
  assert.deepEqual(await viaFluxo(texto, 4, PRIMEIRA), frases);
  const longa = "Calibre os pneus dianteiros com 2,3 bar e os traseiros com 2,1 bar quando o carro estiver vazio e com os pneus frios de manha cedo";
  const forcadas = frasesDoTexto(longa, { maximo: 60 });
  assert.ok(forcadas.every((f) => !/\d,$/.test(f)), JSON.stringify(forcadas));
  assert.equal(forcadas.join(" "), longa);
});
