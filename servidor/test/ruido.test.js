// Ruido de ASR sintetico (ferramentas/ruido.mjs). Os testes prendem as
// propriedades que a bancada de robustez assume: mesma semente, mesmo texto;
// limpo intacto; cada regra dispara no exemplo construido para ela; e nivel
// mais alto nunca altera menos que o anterior, senao a curva por nivel
// misturaria ruido diferente em cada ponto.
import { test } from "node:test";
import assert from "node:assert/strict";
import { aplicarRuido, aplicarRuidoDetalhado, NIVEIS } from "../ferramentas/ruido.mjs";

// Com certeza ligada toda regra por ocorrencia dispara; as regras de uma
// palavra so (pesado) escolhem entre os candidatos, entao os exemplos tem um.
const certo = (texto, nivel) => aplicarRuidoDetalhado(texto, nivel, 1, { certeza: true });
const regras = (r) => r.alteracoes.map((a) => a.regra);

const FRASES = [
  "Como calibrar a press\u00e3o do pneu do carro?",
  "O que significa a luz do painel acesa em vermelho?",
  "Qual o \u00f3leo certo para o motor, e de quanto em quanto tempo trocar?",
  "Posso dirigir com a luz de temperatura acesa no painel?",
  "Onde fica a caixa de fusiveis do veiculo na parte de dentro?",
  "Como acender o farol de neblina quando chove muito?",
];

test("os niveis sao os quatro do plano, em ordem", () => {
  assert.deepEqual(NIVEIS, ["limpo", "leve", "medio", "pesado"]);
});

test("limpo devolve o texto intacto", () => {
  for (const f of FRASES) assert.equal(aplicarRuido(f, "limpo", 7), f);
});

test("mesma semente da o mesmo texto, e sementes diferentes variam", () => {
  for (const nivel of ["leve", "medio", "pesado"]) {
    const saidas = new Set();
    for (const f of FRASES) {
      for (let s = 1; s <= 5; s++) {
        assert.equal(aplicarRuido(f, nivel, s), aplicarRuido(f, nivel, s), `${nivel} ${s}`);
        saidas.add(aplicarRuido(FRASES[0], nivel, s));
      }
    }
    assert.ok(saidas.size > 1, `${nivel}: cinco sementes deram o mesmo texto`);
  }
});

test("nivel desconhecido e erro, nao texto limpo", () => {
  assert.throws(() => aplicarRuido("oi", "medonho", 1), /nivel/);
});

test("leve: queda do -r final de infinitivo", () => {
  const r = certo("vou calibrar", "leve");
  assert.equal(r.texto, "vou calibra");
  assert.ok(regras(r).includes("r_final"));
});

test("leve: ss vira c ou cedilha, com e sem acento na entrada", () => {
  assert.equal(certo("pressao", "leve").texto, "pre\u00e7ao");
  assert.equal(certo("press\u00e3o", "leve").texto, "pre\u00e7\u00e3o");
  assert.equal(certo("passei", "leve").texto, "pacei");
});

test("leve: s intervocalico vira z, z vira s, cedilha vira ss, c antes de e/i vira s", () => {
  assert.equal(certo("casa", "leve").texto, "caza");
  assert.equal(certo("fazia", "leve").texto, "fasia");
  assert.equal(certo("ca\u00e7a", "leve").texto, "cassa");
  assert.equal(certo("acende", "leve").texto, "assende");
  assert.equal(certo("cedo", "leve").texto, "sedo");
  assert.ok(regras(certo("casa", "leve")).includes("s_z"));
});

test("leve: epentese em encontro consonantal", () => {
  const r = certo("pneu", "leve");
  assert.equal(r.texto, "peneu");
  assert.ok(regras(r).includes("epentese"));
  assert.equal(certo("ritmo", "leve").texto, "ritemo");
});

test("leve preserva a maiuscula inicial e a pontuacao", () => {
  assert.equal(certo("Calibrar?", "leve").texto, "Calibra?");
});

test("medio: troca de palavra curta pela vizinha da tabela", () => {
  const r = certo("o painel", "medio");
  assert.equal(r.texto, "o panel");
  assert.ok(regras(r).includes("tabela"));
  assert.equal(certo("\u00f3leo", "medio").texto, "olho");
  assert.equal(certo("luz", "medio").texto, "lus");
});

test("medio: queda de preposicao e para vira pra", () => {
  const r = certo("tampa do tanque", "medio");
  assert.equal(r.texto, "tampa tanque");
  assert.ok(regras(r).includes("preposicao"));
  assert.equal(certo("serve para isto", "medio").texto, "serve pra isto");
});

test("pesado: uma palavra de conteudo trocada e uma muleta inserida", () => {
  // "tanque" e a unica palavra de conteudo e nenhuma regra leve ou media a
  // toca; a troca de consoante e a unica alteracao possivel nela.
  const r = certo("tanque", "pesado");
  const rs = regras(r);
  assert.equal(rs.filter((x) => x === "conteudo").length, 1);
  assert.equal(rs.filter((x) => x === "muleta").length, 1);
  const palavras = r.texto.split(" ");
  assert.equal(palavras.length, 2);
  assert.ok(["e", "tipo", "assim", "n\u00e9"].some((m) => palavras.includes(m)), r.texto);
  // t e n sao as consoantes com par proximo (t/d, n/m); q fica de fora.
  assert.ok(["danque", "tamque"].some((t) => palavras.includes(t)), r.texto);
});

test("nivel mais alto nunca tem menos alteracoes que o anterior", () => {
  for (const f of FRASES) {
    for (let s = 1; s <= 20; s++) {
      const n = NIVEIS.map((nv) => aplicarRuidoDetalhado(f, nv, s).alteracoes.length);
      for (let i = 1; i < n.length; i++) assert.ok(n[i] >= n[i - 1], `${f} semente ${s}: ${n}`);
      assert.ok(n[3] > n[0], `${f} semente ${s}: pesado sem alteracao`);
    }
  }
});

test("as alteracoes do nivel anterior continuam no seguinte", () => {
  // Conta o que foi conferido: sem nenhuma alteracao leve o teste passaria
  // sem provar nada.
  let conferidas = 0;
  for (const f of FRASES) {
    for (let s = 1; s <= 20; s++) {
      const chave = (a) => `${a.regra}|${a.indice}|${a.de}|${a.para}`;
      const leve = new Set(aplicarRuidoDetalhado(f, "leve", s).alteracoes.map(chave));
      const medio = new Set(aplicarRuidoDetalhado(f, "medio", s).alteracoes.map(chave));
      for (const a of leve) assert.ok(medio.has(a), `${f} ${s}: ${a}`);
      conferidas += leve.size;
    }
  }
  assert.ok(conferidas > 0, "nenhuma alteracao leve em 120 frases");
});

// Achado depois da primeira medida (26/10): o sorteio nao levava o texto na
// chave, entao todas as perguntas de uma semente recebiam a mesma muleta na
// mesma fracao de posicao, e a palavra de mesmo indice o mesmo sorteio. Com
// 62 perguntas, cada semente media uma muleta so. O sorteio tem de ser
// independente entre perguntas.
test("perguntas diferentes na mesma semente sorteiam independente", () => {
  const frases = Array.from({ length: 40 }, (_, i) => `pergunta numero ${i} sobre o motor do carro`);
  const muletas = new Set();
  for (const f of frases) {
    const m = aplicarRuidoDetalhado(f, "pesado", 1).alteracoes.find((a) => a.regra === "muleta");
    muletas.add(m.para);
  }
  assert.ok(muletas.size > 1, `uma muleta so em 40 perguntas: ${[...muletas]}`);
});

// O mesmo defeito correlacionava as regras por ocorrencia, nao so a muleta:
// a palavra de mesmo indice tinha o mesmo sorteio em toda pergunta. Duas
// perguntas que comecam com a mesma palavra nao podem decidir sempre igual.
test("regra por ocorrencia sorteia independente entre perguntas com a mesma palavra no mesmo indice", () => {
  const dispara = (texto, s) => aplicarRuidoDetalhado(texto, "leve", s).alteracoes
    .some((a) => a.regra === "s_z" && a.indice === 0);
  let diferentes = 0;
  for (let s = 1; s <= 50; s++) if (dispara("casa amarela", s) !== dispara("casa azul", s)) diferentes++;
  assert.ok(diferentes > 0, "casa decidiu igual nas duas perguntas em 50 sementes");
});
