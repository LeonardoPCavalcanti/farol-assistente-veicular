import { test } from "node:test";
import assert from "node:assert/strict";
import {
  acharCalha,
  agruparLinhas,
  calhaNoLugar,
  calhaTipica,
  desfazerHifens,
  fatiarPorFrase,
  juntarCelulasDeUmaLinha,
  lerBloco,
  limparGlifos,
  ordemDeLeitura,
  palavrasCompostas,
  separarCelulas,
  separarFaixas,
  separarFrases,
  textoDaLinha,
  textoDaPagina,
  tirarMargens,
} from "../ingestao/extrair.js";
import { linhaOrfa, medirGeometria, medirTrechos } from "../ferramentas/conferir-extracao.mjs";

// Geometria de uma pagina par do manual: 419,5 pt de largura, coluna da
// esquerda de x = 20 a 189, a da direita de 204 a 373. O meio (209,8) cai
// DENTRO da coluna da direita, que e o defeito do corte em largura / 2.
const LARGURA = 419.5;
const ALTURA = 595.3;
const ESQ = 20;
const DIR = 204;
const it = (str, x, y, largura = 165, altura = 8) => ({ str, x, y, largura, altura });

/** Duas colunas de `n` linhas, com a entrelinha do corpo do manual (9,6 pt). */
function duasColunas(n, topo = 500, { desvioDireita = 1.9 } = {}) {
  const itens = [];
  for (let i = 0; i < n; i++) {
    itens.push(it(`esquerda ${i}`, ESQ, topo - 9.6 * i));
    // As linhas das duas colunas raramente tem o mesmo y; o desvio garante que
    // o teste nao passe por coincidencia de linha de base.
    itens.push(it(`direita ${i}`, DIR, topo - desvioDireita - 9.6 * i));
  }
  return itens;
}

test("calha fora do meio: achada pela cobertura dos x, nao por largura / 2", () => {
  const calha = acharCalha(duasColunas(12), LARGURA);
  assert.ok(calha, "pagina de duas colunas tem calha");
  assert.ok(calha.inicio >= 185 && calha.fim <= DIR, `calha entre as colunas, veio ${calha.inicio}-${calha.fim}`);
  assert.ok(calha.centro < LARGURA / 2, "o meio da pagina fica a direita da calha");
  assert.equal(calha.travessias, 0);
});

test("duas colunas com calha fora do meio saem esquerda inteira, depois direita", () => {
  const paragrafos = ordemDeLeitura(duasColunas(4), LARGURA);
  assert.deepEqual(paragrafos, [
    "esquerda 0 esquerda 1 esquerda 2 esquerda 3",
    "direita 0 direita 1 direita 2 direita 3",
  ]);
});

test("item recuado no fim da linha da direita fica na coluna da direita", () => {
  // O "45" da carga do teto comeca em x = 358: o corte ao meio o deixava do
  // lado certo e a frase dele do lado errado.
  const itens = [
    ...duasColunas(3),
    it("A carga sobre o teto é de", DIR, 440, 152),
    it("45", 358.4, 440, 9),
    it("kg", DIR, 430.4, 8),
    it(". A carga é composta", 212.6, 430.4, 90),
  ];
  const texto = ordemDeLeitura(itens, LARGURA).join("\n");
  assert.match(texto, /é de 45 kg\. A carga é composta/);
  assert.ok(texto.indexOf("esquerda 2") < texto.indexOf("direita 0"), "esquerda antes da direita");
});

test("pagina de uma coluna so nao tem calha e sai de cima para baixo", () => {
  const itens = [0, 1, 2, 3, 4].map((i) => it(`linha ${i} de largura inteira`, ESQ, 500 - 9.6 * i, 350));
  assert.equal(acharCalha(itens, LARGURA), null);
  assert.deepEqual(ordemDeLeitura(itens, LARGURA), [
    "linha 0 de largura inteira linha 1 de largura inteira linha 2 de largura inteira linha 3 de largura inteira linha 4 de largura inteira",
  ]);
});

test("coluna vazia de um lado nao vira calha", () => {
  const itens = [0, 1, 2].map((i) => it(`curta ${i}`, ESQ, 500 - 9.6 * i, 80));
  assert.equal(acharCalha(itens, LARGURA), null);
});

test("numero em linha de base um pouco diferente fica na mesma linha", () => {
  // Negrito e sobrescrito sobem ate 3 pt; a linha seguinte esta a 9,6 pt.
  const linhas = agruparLinhas([
    it("A carga máxima é de", DIR, 461.1, 152),
    it("45", 358.4, 463.6, 9),
    it("1)", 369, 464.1, 5, 5.9),
    it("kg por eixo.", DIR, 451.5, 60),
  ]);
  assert.equal(linhas.length, 2);
  assert.deepEqual(linhas.map(textoDaLinha), ["A carga máxima é de 45 1)", "kg por eixo."]);
});

test("linhas vizinhas com entrelinha de corpo nao se juntam", () => {
  const linhas = agruparLinhas([it("primeira", ESQ, 500), it("segunda", ESQ, 490.4), it("terceira", ESQ, 480.8)]);
  assert.deepEqual(linhas.map(textoDaLinha), ["primeira", "segunda", "terceira"]);
});

test("linhas de celulas vizinhas a 5 pt uma da outra nao viram uma linha", () => {
  // Celulas vizinhas de tabela tem linhas a 5 pt uma da outra e nao se
  // sobrepoem na horizontal: so a tolerancia de y (0,4 da altura, 3,2 pt) separa.
  const linhas = agruparLinhas([it("fim.", ESQ, 500, 16), it("Recuada depois do fim", 60, 495, 90)]);
  assert.deepEqual(linhas.map(textoDaLinha), ["fim.", "Recuada depois do fim"]);
});

test("itens sobrepostos na horizontal com y quase igual sao linhas diferentes", () => {
  // Duas celulas de tabela com linhas a 3 pt uma da outra: mesma faixa de x.
  const linhas = agruparLinhas([it("de cima", 100, 488, 80), it("de baixo", 120, 485, 80)]);
  assert.equal(linhas.length, 2);
});

test("pontuacao colada nao ganha espaco; mudanca de corpo ganha", () => {
  const colada = textoDaLinha({ itens: [it("kg", 204, 0, 8), it(". A carga", 212.5, 0, 40)] });
  assert.equal(colada, "kg. A carga");
  const sobrescrito = textoDaLinha({ itens: [it("relógio", 34, 0, 26), it("1)", 60, 3, 5, 5.9)] });
  assert.equal(sobrescrito, "relógio 1)");
});

test("titulo que atravessa a pagina sai no lugar, entre os dois trechos de colunas", () => {
  const itens = [
    ...duasColunas(3, 500),
    it("Título que atravessa a página inteira", ESQ, 440, 340, 10),
    ...duasColunas(3, 420).map((i) => ({ ...i, str: i.str + " abaixo" })),
  ];
  const calha = acharCalha(itens, LARGURA);
  assert.equal(calha.travessias, 1);
  assert.deepEqual(separarFaixas(itens, calha).map((f) => f.tipo), ["colunas", "larga", "colunas"]);
  assert.deepEqual(ordemDeLeitura(itens, LARGURA), [
    "esquerda 0 esquerda 1 esquerda 2",
    "direita 0 direita 1 direita 2",
    "Título que atravessa a página inteira",
    "esquerda 0 abaixo esquerda 1 abaixo esquerda 2 abaixo",
    "direita 0 abaixo direita 1 abaixo direita 2 abaixo",
  ]);
});

test("tabela larga abaixo das colunas e lida linha por linha, rotulo junto do valor", () => {
  const itens = [
    ...duasColunas(4, 520),
    // Cabecalho atravessa a calha; as linhas seguintes tem celulas estreitas.
    it("Potência do motor e torque em cada combustível", 22, 460, 300),
    it("Código do motor", 22, 448, 58),
    it("CSEB", 247, 448, 18),
    it("Cilindrada", 22, 436, 34),
    it("999 cm", 241, 436, 26),
  ];
  const paragrafos = ordemDeLeitura(itens, LARGURA);
  assert.deepEqual(paragrafos.slice(2), [
    "Potência do motor e torque em cada combustível",
    "Código do motor CSEB",
    "Cilindrada 999 cm",
  ]);
});

test("celulas de varias linhas saem uma de cada vez, da esquerda para a direita", () => {
  const linha = [
    it("5.", 67, 452, 6),
    it("Desencaixar o conector de", 102, 457, 90),
    it("alimentação da lâmpada.", 104, 447, 86),
    it("Remover o soquete no", 305, 457, 80),
    it("sentido da seta.", 322, 447, 54),
  ];
  assert.equal(separarCelulas(linha).length, 3);
  assert.deepEqual(lerBloco(linha), [
    "5. Desencaixar o conector de alimentação da lâmpada. Remover o soquete no sentido da seta.",
  ]);
});

test("resto da primeira linha depois de um vao nao vira celula", () => {
  // "Observe [desenho] no inicio desse capitulo na pagi-" / "na 149."
  const itens = [
    it("Observe", 217.2, 538.8, 28),
    it("no início desse capítulo na pági-", 257.2, 538.8, 111),
    it("na 149.", 204.1, 529.1, 26),
  ];
  assert.equal(juntarCelulasDeUmaLinha(separarCelulas(itens)).length, 1);
  assert.deepEqual(lerBloco(itens), ["Observe no início desse capítulo na página 149."]);
});

test("branco entre linhas abre paragrafo; marcador de lista tambem", () => {
  const itens = [
    it("Título da seção", ESQ, 520, 80),
    it("Primeira linha do parágrafo", ESQ, 500),
    it("segunda linha do parágrafo.", ESQ, 490.4),
    it("– primeiro item", ESQ, 470),
    it("– segundo item", ESQ, 460.4),
  ];
  assert.deepEqual(lerBloco(itens), [
    "Título da seção",
    "Primeira linha do parágrafo segunda linha do parágrafo.",
    "– primeiro item",
    "– segundo item",
  ]);
});

test("rodape com numero da pagina e titulo corrente sai; numero no corpo fica", () => {
  const itens = [
    it("A pressão é de 150 kPa", ESQ, 300, 120),
    it("150", ESQ, 280, 13),
    it("150", 32.1, 15.6, 13),
    it("Manual de instruções", 62.4, 15.6, 74),
  ];
  const corpo = tirarMargens(itens, { largura: LARGURA, altura: ALTURA });
  assert.deepEqual(corpo.map((i) => i.str), ["A pressão é de 150 kPa", "150"]);
});

test("rodape de pagina impar: nome do capitulo sai junto com o numero", () => {
  const itens = [it("Texto do corpo", 45, 300), it("Autoajuda", 321, 15.6, 36), it("169", 374, 15.6, 13)];
  const corpo = tirarMargens(itens, { largura: LARGURA, altura: ALTURA });
  assert.deepEqual(corpo.map((i) => i.str), ["Texto do corpo"]);
});

test("ultima linha de texto perto do pe da pagina, sem numero, nao e rodape", () => {
  const itens = [it("Texto do corpo", 45, 300), it("linha que desceu até o pé", 45, 20, 150)];
  assert.equal(tirarMargens(itens, { largura: LARGURA, altura: ALTURA }).length, 2);
});

test("codigo de impressao sai da margem e fica quando esta no meio do texto", () => {
  const corpo = [it("Texto do corpo", 45, 300), it("mais texto", 45, 290.4)];
  const naMargem = tirarMargens([...corpo, it("192.5B1.POL.66", 22.3, 41.1, 42, 6)], { largura: LARGURA, altura: ALTURA });
  assert.deepEqual(naMargem.map((i) => i.str), ["Texto do corpo", "mais texto"]);
  const noTexto = tirarMargens([...corpo, it("192.5B1.POL.66", 100, 280, 42)], { largura: LARGURA, altura: ALTURA });
  assert.equal(noTexto.length, 3);
});

test("hifen de fim de linha e desfeito, dentro do paragrafo e entre colunas", () => {
  assert.equal(desfazerHifens("o nível de com-\nbustível"), "o nível de combustível");
  assert.equal(desfazerHifens("com- bustível"), "combustível");
  // Hifen antes de maiuscula ou numero nao e quebra de palavra.
  assert.equal(desfazerHifens("TOTALFLEX -\nTSI"), "TOTALFLEX -\nTSI");
  const itens = [it("Verificar o nível de com-", ESQ, 500), it("bustível antes de sair.", ESQ, 490.4)];
  assert.deepEqual(lerBloco(itens), ["Verificar o nível de combustível antes de sair."]);
});

test("palavra composta partida no hifen fica com o hifen que o documento escreve", () => {
  const compostas = palavrasCompostas(["o para-choque dianteiro", "Certificar-se de que", "deve mantê-lo pressionado"]);
  assert.deepEqual([...compostas].sort(), ["certificar-se", "mantê-lo", "para-choque"]);
  assert.equal(desfazerHifens("danificar o para-\nchoque e o com-\nbustível", compostas), "danificar o para-choque e o combustível");
  assert.equal(desfazerHifens("certificar-\nse de que", compostas), "certificar-se de que");
  // Sem o conjunto vale a regra original, que junta tudo.
  assert.equal(desfazerHifens("danificar o para-\nchoque"), "danificar o parachoque");
  const itens = [it("pisar no pedal do freio e mantê-", ESQ, 500), it("lo pressionado.", ESQ, 490.4)];
  assert.deepEqual(lerBloco(itens, { compostas }), ["pisar no pedal do freio e mantê-lo pressionado."]);
});

test("celula de uma linha no x de uma coluna da tabela continua celula", () => {
  // Tabela estreita dentro da coluna: "P", "R", "N" e "M" comecam em x = 291.
  const itens = [
    it("P", 206, 236, 5), it("P", 291, 236, 5),
    it("R", 206, 224, 5), it("R", 291, 224, 5),
    it("N", 206, 212, 5), it("N", 291, 212, 5),
    it("Curso seletor do Tip-", 206, 188, 72), it("M", 291, 188, 6),
    it("tronic", 206, 178.4, 20),
  ];
  assert.deepEqual(lerBloco(itens), ["P P", "R R", "N N", "Curso seletor do Tiptronic M"]);
});

test("glifo de area privada vira espaco e nao sobra no texto", () => {
  assert.equal(limparGlifos("Não prosseguir! \uF0E4 Parar \uF0CC"), "Não prosseguir! Parar");
  assert.equal(limparGlifos("\uF0A3"), "");
  assert.doesNotMatch(limparGlifos("a\uF064b \uF0C8 c"), /[\uE000-\uF8FF]/);
});

test("rotulo de botao na fonte de simbolos e lido; letra solta e desenho saem", () => {
  // U+F04F U+F04B = "OK"; U+F064 e uma luz do painel, nao a letra "d".
  assert.equal(limparGlifos("Pressionar o botão \uF04F\uF04B no volante"), "Pressionar o botão OK no volante");
  assert.equal(limparGlifos("posição \uF04F ou \uF041\uF055\uF054\uF04F"), "posição ou AUTO");
  assert.equal(limparGlifos("luz \uF064 acesa"), "luz acesa");
  assert.equal(limparGlifos("botão \uF04F\uF04B", { rotulos: false }), "botão");
});

test("seta que apontava para um desenho nao fica solta antes da pontuacao", () => {
  assert.equal(limparGlifos("montado de maneira correta → \uF0E4 ."), "montado de maneira correta.");
  assert.equal(limparGlifos("ver → Página 23."), "ver → Página 23.");
});

test("desenho dentro da calha nao impede achar a calha", () => {
  const itens = [...duasColunas(8), it("\uF0CC", 191.9, 482.4, 5.4)];
  const calha = acharCalha(itens, LARGURA);
  assert.ok(calha.inicio <= 190 && calha.fim === DIR, `veio ${calha.inicio}-${calha.fim}`);
});

test("calha tipica e a moda; pagina de tabela foge dela e e lida como bloco largo", () => {
  const calhas = [{ fim: 204 }, { fim: 204 }, { fim: 204 }, { fim: 207 }, null, { fim: 149 }];
  assert.equal(calhaTipica(calhas), 204);
  assert.equal(calhaTipica([{ fim: 1 }, { fim: 2 }]), null);
  assert.equal(calhaNoLugar({ fim: 207 }, 204), true);
  assert.equal(calhaNoLugar({ fim: 196 }, 204), false);
  assert.equal(calhaNoLugar({ fim: 149 }, 204), false);

  // Tabela com o vao em x = 130-149: pela calha da propria pagina os rotulos
  // saem todos antes dos valores; pela calha esperada (198-204), a linha de
  // cima passa sobre ela, a tabela vira bloco largo e sai linha por linha.
  const tabela = [
    it("Potência do motor", 22, 492, 64), it("55 kW (75 cv) a 6.250 rpm", 152, 492, 91),
    it("Código do motor", 22, 480, 58), it("CSEB", 247, 480, 18),
    it("Cilindrada", 22, 468, 34), it("999 cm", 241, 468, 26),
    it("Velas de ignição", 22, 456, 55), it("04C.905.607", 232, 456, 44),
  ];
  assert.deepEqual(ordemDeLeitura(tabela, LARGURA), [
    "Potência do motor", "Código do motor", "Cilindrada", "Velas de ignição",
    "55 kW (75 cv) a 6.250 rpm", "CSEB", "999 cm", "04C.905.607",
  ]);
  assert.deepEqual(ordemDeLeitura(tabela, LARGURA, { fimDaCalhaEsperado: 204 }), [
    "Potência do motor 55 kW (75 cv) a 6.250 rpm",
    "Código do motor CSEB",
    "Cilindrada 999 cm",
    "Velas de ignição 04C.905.607",
  ]);
});

test("pagina com tabela e texto em colunas: cada parte lida do seu jeito", () => {
  // Nota em duas colunas, titulo so na esquerda depois de um branco grande, e
  // a tabela larga. O titulo tem que sair junto da tabela, depois da nota toda.
  const itens = [
    ...duasColunas(4, 520),
    it("Desempenhos", ESQ, 440, 78, 12),
    it("Potência do motor", 22, 420, 64), it("Tipo de transmissão", 171, 420, 70), it("Velocidade máxima", 264, 420, 68),
    it("1.0 TOTALFLEX", 22, 408, 60), it("MQ 200", 182, 408, 27), it("166 km/h", 247, 408, 33),
  ];
  assert.deepEqual(ordemDeLeitura(itens, LARGURA, { fimDaCalhaEsperado: 204 }), [
    "esquerda 0 esquerda 1 esquerda 2 esquerda 3",
    "direita 0 direita 1 direita 2 direita 3",
    "Desempenhos",
    "Potência do motor Tipo de transmissão Velocidade máxima",
    "1.0 TOTALFLEX MQ 200 166 km/h",
  ]);
});

test("ultima linha de um paragrafo de largura inteira fica no paragrafo", () => {
  const itens = [
    ...duasColunas(4, 520),
    it("1) Nota de rodapé que atravessa a página de um lado ao outro e continua", ESQ, 440, 340, 6),
    it("na linha de baixo.", ESQ, 433, 60, 6),
  ];
  assert.deepEqual(ordemDeLeitura(itens, LARGURA).slice(2), [
    "1) Nota de rodapé que atravessa a página de um lado ao outro e continua na linha de baixo.",
  ]);
});

test("pagina inteira: colunas, rodape, glifo e hifen de uma vez", () => {
  const itens = [
    it("ATENÇÃO", 38.4, 557.6, 38, 9),
    it("A fixação incorreta dos suportes de base do ba-", ESQ, 544.9, 162),
    it("gageiro pode causar acidentes.", ESQ, 535.3, 120),
    it("Carga máxima admissível sobre o teto", DIR, 472.8, 140),
    it("A carga máxima admissível sobre o teto é de", DIR, 461.1, 152),
    it("45", 358.4, 461.1, 9),
    it("kg", DIR, 451.6, 8),
    it(". A carga sobre o teto é composta pelo peso do", 212.6, 451.6, 161),
    it("bagageiro do teto.", DIR, 441.9, 60),
    it("\uF0A3", 376.2, 441.9, 5),
    it("150", 32.1, 15.6, 13),
    it("Manual de instruções", 62.4, 15.6, 74),
  ];
  assert.equal(
    textoDaPagina(itens, { largura: LARGURA, altura: ALTURA }),
    [
      "ATENÇÃO",
      "A fixação incorreta dos suportes de base do bagageiro pode causar acidentes.",
      "Carga máxima admissível sobre o teto",
      "A carga máxima admissível sobre o teto é de 45 kg. A carga sobre o teto é composta pelo peso do bagageiro do teto.",
    ].join("\n")
  );
});

test("frases: ponto de abreviatura e de marcador de lista nao cortam", () => {
  assert.deepEqual(separarFrases("Ver a Fig. 12 antes. Depois seguir."), ["Ver a Fig. 12 antes. ", "Depois seguir."]);
  assert.deepEqual(separarFrases("1. Abrir a tampa. Fechar."), ["1. Abrir a tampa. ", "Fechar."]);
  const p = "Código 192.5B1 no meio! E depois? Fim";
  assert.equal(separarFrases(p).join(""), p);
});

test("fatiamento: trecho termina em fim de frase e nenhum texto se perde", () => {
  const frases = Array.from({ length: 40 }, (_, i) => `Frase número ${i} com algum texto de enchimento para dar tamanho.`);
  const texto = [frases.slice(0, 15).join(" "), frases.slice(15, 30).join(" "), frases.slice(30).join(" ")].join("\n");
  const trechos = fatiarPorFrase(texto, 400, 100);
  assert.ok(trechos.length > 3);
  for (const t of trechos) {
    assert.ok(t.length <= 400, `trecho de ${t.length} caracteres`);
    assert.match(t, /^Frase número \d+ /, "comeca em comeco de frase");
    assert.match(t, /tamanho\.$/, "termina em fim de frase");
  }
  // Toda frase aparece, e na ordem.
  const junto = trechos.join(" ");
  let pos = 0;
  for (const f of frases) {
    const em = junto.indexOf(f, pos);
    assert.ok(em >= 0, `faltou: ${f}`);
    pos = em;
  }
});

test("fatiamento: sobreposicao em frases inteiras e sempre avanca", () => {
  const frases = Array.from({ length: 12 }, (_, i) => `Frase ${String(i).padStart(2, "0")} de exatamente quarenta letras.`);
  const trechos = fatiarPorFrase(frases.join(" "), 200, 80);
  for (let i = 1; i < trechos.length; i++) {
    const primeira = trechos[i].match(/^Frase \d\d[^.]*\./)[0];
    assert.ok(trechos[i - 1].includes(primeira), "o trecho seguinte recomeca numa frase do anterior");
    assert.notEqual(trechos[i], trechos[i - 1]);
  }
  assert.ok(trechos.at(-1).endsWith(frases.at(-1)));
});

test("fatiamento: frase maior que o alvo e cortada em palavra; resto curto nao some", () => {
  const longa = Array.from({ length: 80 }, (_, i) => `palavra${i}`).join(" ");
  const trechos = fatiarPorFrase(longa, 200, 0);
  assert.equal(trechos.join(" "), longa);
  for (const t of trechos) assert.ok(t.length <= 200);

  const comResto = `${"Uma frase de enchimento bem comprida para passar do alvo. ".repeat(4)}Fim curto.`;
  const partes = fatiarPorFrase(comResto, 200, 0);
  assert.ok(partes.at(-1).endsWith("Fim curto."), "o resto curto entra no ultimo trecho");
});

test("conferencia: linha orfa, glifo e rodape contados no texto dos trechos", () => {
  assert.equal(linhaOrfa("kg"), true);
  assert.equal(linhaOrfa("km/h"), true);
  assert.equal(linhaOrfa("45"), true);
  assert.equal(linhaOrfa("A carga máxima é de 45 kg."), false);
  const m = medirTrechos([
    { pagina: 1, texto: "sobre o teto é de\nkg\nbagageiro do teto" },
    { pagina: 1, texto: "Texto limpo, com fim de frase." },
    { pagina: 2, texto: "Luz \uF0E4 acesa.\n192.5B1.POL.66\n150 Manual de instruções" },
  ]);
  assert.equal(m.trechos, 3);
  assert.equal(m.paginas, 2);
  assert.equal(m.com_linha_orfa, 1);
  assert.equal(m.com_glifo_privado, 1);
  assert.equal(m.com_codigo_de_rodape, 1);
  assert.equal(m.com_rodape_manual_de_instrucoes, 1);
  assert.equal(m.comeca_em_minuscula, 1);
});

test("conferencia: corte ao meio poe a coluna da direita do lado errado", () => {
  const g = medirGeometria([{ pdf: 2, largura: LARGURA, altura: ALTURA, itens: duasColunas(10) }]);
  assert.equal(g.com_calha, 1);
  assert.equal(g.meio_da_pagina_fora_da_calha, 1);
  assert.equal(g.itens_do_lado_errado_no_corte_ao_meio, 10);
});
