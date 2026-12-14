import test from "node:test";
import assert from "node:assert/strict";
import { limparTrecho, partirEmFrases, ehFraseBoa, extrairFrases, respostaExtrativa, LIMITE_DE_CARACTERES } from "../src/dominios/extrativa.js";
import { tokenizar } from "../src/busca/lexical.js";

// Trecho no molde dos que o indice traz (remissoes, cabecalho de pagina, palavra partida).
const TRECHO = "tor: tampa do re- Estacionar o veículo em uma superfície plana e firme. Deixar o motor esfriar → . " +
  "Abrir a tampa do compartimento do motor  → Página 185. O reservatório do líquido de arrefecimento do motor é " +
  "reconhecido pelo símbolo  na tampa → Fig. 154. 204 Manual de instruções Com o motor frio, verificar o nível do " +
  "líquido de arrefecimento do motor pela marcação lateral do reserva- tório.";

test("a limpeza tira remissao, cabecalho de pagina e junta palavra partida", () => {
  const limpo = limparTrecho(TRECHO);
  assert.ok(!/→|Página 185|Fig\. 154|Manual de instruções/.test(limpo), limpo);
  assert.ok(limpo.includes("reservatório."), limpo);
  assert.ok(limpo.includes("Abrir a tampa do compartimento do motor."), limpo);
});

test("frase boa e inteira; resto de coluna, legenda e frase curta nao passam", () => {
  assert.equal(ehFraseBoa("Estacionar o veículo em uma superfície plana e firme."), true);
  assert.equal(ehFraseBoa("tor: tampa do reservatório esta aqui agora."), false, "comeca com minuscula");
  assert.equal(ehFraseBoa("Deixar o motor esfriar."), false, "menos de 8 palavras");
  assert.equal(ehFraseBoa("Legenda para a figura do painel de instrumentos do veículo."), false);
  assert.equal(ehFraseBoa("Estacionar o veículo em uma superfície plana e firme"), false, "sem ponto final");
});

test("escolhe a frase com os termos da pergunta e cola a seguinte se couber", () => {
  const termos = tokenizar("onde fica o reservatorio do liquido de arrefecimento");
  const e = extrairFrases(TRECHO, termos);
  assert.match(e.frases[0], /^O reservatório do líquido de arrefecimento do motor é reconhecido/);
  assert.equal(e.frases.length, 2);
  assert.ok(e.frases.join(" ").length <= LIMITE_DE_CARACTERES);
});

test("toda frase devolvida e literal do trecho limpo", () => {
  const limpo = limparTrecho(TRECHO);
  const e = extrairFrases(TRECHO, tokenizar("nivel do liquido com o motor frio"));
  for (const f of e.frases) assert.ok(limpo.includes(f), f);
});

test("sem termo da pergunta em frase boa, nao ha resposta extrativa", () => {
  assert.equal(extrairFrases(TRECHO, tokenizar("pressao dos pneus")), null);
  assert.equal(respostaExtrativa([{ texto: TRECHO, pagina: 190 }], tokenizar("pressao dos pneus")), null);
});

test("o peso dos termos decide entre duas frases, e a pagina e a do trecho usado", () => {
  const dois = "O motor deve estar frio antes de qualquer verificação no veículo. O reservatório fica no compartimento dianteiro do veículo.";
  const termos = tokenizar("motor reservatorio");
  assert.match(extrairFrases(dois, termos, (t) => (t === "reservatorio" ? 5 : 1)).frases[0], /^O reservatório/);
  assert.match(extrairFrases(dois, termos, (t) => (t === "motor" ? 5 : 1)).frases[0], /^O motor/);
  const r = respostaExtrativa([{ texto: "Sem nada que sirva aqui.", pagina: 10 }, { texto: dois, pagina: 77 }], termos);
  assert.equal(r.pagina, 77);
  assert.ok(r.texto.startsWith("Segundo o manual, na página 77: "));
});

// Defeitos do PDF vistos nas respostas do dev em 27/11 (G044, G059, G062).
const comum = (p) => new Set(["sistema", "sistemas", "introdução", "o", "luzes", "danos", "na", "profundidade"]).has(p);

test("titulo de secao colado na frente sai, e fica a frase que comeca depois dele", () => {
  const t = "Sistemas de assistência ao condutor Sistema regulador de velocidade (GRA) Introdução ao tema O sistema regulador de velocidade (GRA) auxilia o condutor a manter constante uma velocidade configurada.";
  const e = extrairFrases(t, tokenizar("regulador de velocidade"), () => 1, comum);
  assert.equal(e.frases[0], "O sistema regulador de velocidade (GRA) auxilia o condutor a manter constante uma velocidade configurada.");
});

test("frase com outra coluna intercalada depois de preposicao e descartada", () => {
  const t = "Colocar a alavanca da troca de marchas na Luzes de frenagem de emergência seletora na posição neutra do veículo. As luzes de frenagem de emergência piscam em uma frenagem brusca do veículo.";
  const e = extrairFrases(t, tokenizar("luzes de frenagem de emergencia"), () => 1, comum);
  assert.match(e.frases[0], /^As luzes de frenagem de emergência piscam/);
});

test("frase que termina em numero de pagina solto e descartada", () => {
  const t = "Na maioria dos países, a profundidade mínima do perfil determinada em lei é de 1,6 mm medida na 207. O pneu deve ser trocado quando o perfil chegar aos indicadores de desgaste.";
  const e = extrairFrases(t, tokenizar("profundidade perfil pneu"), () => 1, comum);
  assert.match(e.frases[0], /^O pneu deve ser trocado/);
});

test("nome proprio no meio da frase nao e tomado por titulo", () => {
  const t = "O treino Think Blue analisa e visualiza a forma de condução do motorista do Polo.";
  assert.equal(extrairFrases(t, tokenizar("think blue"), () => 1, comum).frases[0], t);
});

test("frase com ponto no meio seguido de minuscula, ou hifen solto, e descartada", () => {
  const t = "Na maioria dos países, a profundidade mínima é de 1,6 mm medida na 207. nos sulcos do perfil ao lado dos indicadores. O pneu deve ser trocado quando o perfil chegar aos indicadores de desgaste.";
  assert.match(extrairFrases(t, tokenizar("profundidade perfil pneu"), () => 1, comum).frases[0], /^O pneu deve ser trocado/);
  const h = "Durante uma frenagem brusca e contínua e em velocidades superio- 6 as luzes piscam. As luzes de frenagem piscam em uma frenagem brusca do veículo.";
  assert.match(extrairFrases(h, tokenizar("luzes frenagem"), () => 1, comum).frases[0], /^As luzes de frenagem piscam/);
});

test("item de lista que termina em numero solto e descartado", () => {
  const t = "Para veículos com a função ESS e com sistema 5. As luzes de frenagem de emergência piscam em uma frenagem brusca.";
  assert.match(extrairFrases(t, tokenizar("ESS luzes frenagem"), () => 1, comum).frases[0], /^As luzes de frenagem/);
});

test("palavra comum com maiuscula seguida de nome proprio faz parte do nome", () => {
  const c = (p) => new Set(["treino", "o"]).has(p);
  const t = "O Treino Think Blue. analisa e visualiza sua forma de condução e lhe ajuda a conduzir de modo mais econômico.";
  const e = extrairFrases(t, tokenizar("think blue"), () => 1, c);
  assert.equal(e.frases[0], "O Treino Think Blue analisa e visualiza sua forma de condução e lhe ajuda a conduzir de modo mais econômico.");
});

test("legenda curta de figura nao e frase de resposta", () => {
  assert.equal(ehFraseBoa("Perfil do pneu: indicadores de desgaste."), false);
  assert.equal(ehFraseBoa("No sistema do rádio: treino Think Blue."), false);
});
