// Complemento do dado de treino sem professor, e a montagem do conjunto final
// (docs/rodadas/planos/2026-11-27-modelo-local-ajustado.md). Sem rede.
//   node ferramentas/complementar-treino.mjs --extrativos 80 --recusas 60
//       (acrescenta em dados/treino/complemento.jsonl)
//   node ferramentas/complementar-treino.mjs --montar D:/Dev/farol-treino/dados
//       (junta bruto.jsonl e complemento.jsonl, filtra e divide 90/10)
//
// Dois tipos, os dois com o contexto pela opcao (d) do gerador:
//   extrativo: pergunta por molde sobre os termos mais raros de um trecho
//     permitido; a resposta e a frase que respostaExtrativa tira do contexto.
//   recusa: pergunta fora do manual, escrita a mao; a resposta e a recusa
//     padrao do prompt.
// A regra de contaminacao e a de gerar-treino.mjs, importada, e a montagem a
// reaplica ao dado do professor (o gabarito cresceu depois de 29/10). As
// perguntas genericas (dados/sondas/genericas.csv) sao avaliacao e nenhuma
// entra como pergunta. As paginas das secoes delas NAO saem: as janelas somam
// 147 paginas e, proibidas, sobravam 13 dos 102 exemplos do professor. A
// montagem conta quantos exemplos tocam essas secoes, e a contagem vai junto
// de todo resultado das sondas com modelo ajustado.
import { readFile, appendFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { lerCsv } from "../src/api.js";
import { analisarArgumentos } from "./comum.mjs";
import { embaralhar } from "./julgamento.mjs";
import { paginasProibidas, trechosPermitidos, escolherContexto, montarExemplo, CANDIDATOS } from "./gerar-treino.mjs";
import { naJanela } from "./sondas-genericas.mjs";
import { tokenizar } from "../src/busca/lexical.js";
import { respostaExtrativa } from "../src/dominios/extrativa.js";

export const RECUSA_PADRAO = "Não encontrei isso no manual do carro.";

/** Paginas da janela de cada secao sondada: as mesmas que naJanela aceita como resposta certa. */
export function paginasDasSondas(sondas, ultima = 400) {
  const out = new Set();
  for (const s of sondas) {
    const p = Number(s.pagina_da_secao);
    if (!s.pagina_da_secao || !Number.isFinite(p)) continue;
    for (let n = Math.max(1, p - 20); n <= Math.min(ultima, p + 20); n++) if (naJanela(n, p)) out.add(n);
  }
  return out;
}

/** Paginas dos trechos que um exemplo leu, tiradas das marcas [pagina N] da mensagem do usuario. */
export const paginasDoContexto = (exemplo) =>
  [...String(exemplo.messages?.[1]?.content ?? "").matchAll(/^\[pagina (\d+)\]$/gm)].map((m) => Number(m[1]));

/** O exemplo toca pagina proibida, na origem ou no contexto? */
export function exemploContaminado(exemplo, proibidas) {
  return proibidas.has(Number(exemplo.origem?.pagina)) || paginasDoContexto(exemplo).some((p) => proibidas.has(p));
}

/** A pergunta do exemplo e, normalizada, igual a alguma de avaliacao? */
export function perguntaDeAvaliacao(exemplo, deAvaliacao) {
  // A ultima marca: o trecho do manual pode trazer "Pergunta: " no meio.
  const u = String(exemplo.messages?.[1]?.content ?? "");
  return deAvaliacao.has(normal(u.slice(u.lastIndexOf("Pergunta: ") + 10)));
}

const normal = (s) => String(s).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();

const MOLDES = [
  (a, b) => `o que o manual diz sobre ${a} e ${b}`,
  (a, b) => `me explica ${a} ${b}`,
  (a, b) => `como funciona ${a} ${b}`,
  (a, b) => `o que eu preciso saber de ${a} e ${b}`,
];

/** Pergunta por molde com os dois termos mais raros do trecho; null se o trecho nao tem dois termos bons. */
export function perguntaPorMolde(texto, idf, i = 0) {
  const termos = [...new Set(tokenizar(texto))].filter((t) => t.length >= 5 && !/\d/.test(t))
    .map((t) => [t, idf(t)]).sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : 1));
  if (termos.length < 2) return null;
  return MOLDES[i % MOLDES.length](termos[0][0], termos[1][0]);
}

/** Divide em treino e validacao, embaralhado pela semente; a validacao leva `fracao`, pelo menos 1. */
export function dividir(exemplos, semente, fracao = 0.1) {
  const ordem = embaralhar(exemplos.map((_, i) => i), semente);
  const nVal = Math.max(1, Math.round(exemplos.length * fracao));
  return { validacao: ordem.slice(0, nVal).map((i) => exemplos[i]), treino: ordem.slice(nVal).map((i) => exemplos[i]) };
}

// Fora do manual do Polo: outro carro, assunto alheio, e coisa de carro que o
// manual do proprietario nao traz. Nenhuma vem do gabarito nem das sondas
// (conferido no codigo, por texto normalizado).
export const PERGUNTAS_FORA = [
  "qual a altura do monte everest", "quem ganhou a copa de 2002", "me conta uma piada", "como faz arroz soltinho",
  "vai chover no fim de semana", "quanto e doze vezes treze", "quem escreveu dom casmurro",
  "qual o melhor celular para comprar", "como eu declaro imposto de renda", "toca uma musica do roberto carlos",
  "como esta a bolsa de valores", "como tirar mancha de vinho da roupa", "que horas abre o shopping",
  "qual a distancia da terra ate a lua", "me recomenda um filme de comedia", "como se diz obrigado em japones",
  "quantas calorias tem uma banana", "qual o resultado do jogo de ontem", "como plantar tomate em vaso",
  "em que ano acabou a segunda guerra", "como trocar a corrente da moto", "qual o oleo da honda biz",
  "como regular o freio da bicicleta", "qual a pressao do pneu de um caminhao scania", "como ligar o farol de milha do onix",
  "onde fica o estepe do hb20", "como funciona o piloto automatico do corolla", "qual a autonomia de um tesla",
  "como carregar um carro eletrico em casa", "qual o consumo do gol 1.6 na estrada", "como engatar a tracao 4x4 da hilux",
  "quanto custa o ipva do polo este ano", "qual o valor de revenda do polo", "onde tem oficina aberta agora",
  "qual o seguro mais barato para o polo", "quanto a oficina cobra para alinhar e balancear",
  "qual o telefone da concessionaria volkswagen", "quantos pontos da multa por excesso de velocidade",
  "como recorrer de uma multa de transito", "posso financiar o carro em 60 vezes", "como transferir o carro para outro nome",
  "qual o melhor posto de gasolina da cidade", "quanto esta o litro do etanol", "como chego na praia de ponta negra",
  "tem transito na br 101 agora", "qual a velocidade maxima nesta rua", "como rebaixar a suspensao do polo",
  "como instalar turbo maior no polo", "da para remapear a central do polo", "como tirar o limitador de velocidade",
  "qual o tempo do polo de zero a cem", "quem desenhou o polo", "em que fabrica o polo e montado",
  "como pintar o carro em casa", "como instalar som automotivo com modulo", "qual pelicula e permitida no para brisa",
  "como funciona o motor de um aviao", "como dirigir um trator", "qual a marcha certa para subir ladeira de moto",
  "como trocar o oleo do cambio de um fusca", "onde fica o fusivel do vidro do palio", "como desligar o alarme do civic",
  "qual o tamanho do tanque do jeep compass", "como abrir o capo do fiat uno", "como ativar o modo sport do bmw",
  "me acorda daqui a vinte minutos", "manda uma mensagem para a minha mae", "qual o sentido da vida",
  "como aprender ingles rapido", "quem e o tecnico da selecao", "quanto tempo leva para cozinhar um ovo",
  "como se calcula juros compostos", "qual o maior rio do mundo", "o que e inteligencia artificial",
];

const principal = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (principal) {
  let a;
  try {
    a = analisarArgumentos(process.argv.slice(2), {
      comValor: new Set(["--extrativos", "--recusas", "--semente", "--montar"]),
      aceitos: "--extrativos <n>, --recusas <n>, --semente <s>, --montar <pasta de saida>",
    });
  } catch (e) { console.error(e.message); process.exit(1); }
  const aqui = path.dirname(fileURLToPath(import.meta.url));
  const semente = Number(a.valor("--semente") ?? 20261127);
  const gabarito = lerCsv(await readFile(path.join(aqui, "../dados/gabarito.csv"), "utf8"));
  const sondas = lerCsv(await readFile(path.join(aqui, "../dados/sondas/genericas.csv"), "utf8"));
  const indice = JSON.parse(await readFile(path.join(aqui, "../dados/indice.json"), "utf8"));
  const doGabarito = paginasProibidas(gabarito);
  const proibidas = doGabarito;
  const dasSondas = paginasDasSondas(sondas);
  const deAvaliacao = new Set([...gabarito, ...sondas].map((c) => normal(c.pergunta)));
  const arqBruto = path.join(aqui, "../dados/treino/bruto.jsonl");
  const arqComp = path.join(aqui, "../dados/treino/complemento.jsonl");
  const lerJsonl = async (arq) => {
    try { return (await readFile(arq, "utf8")).split("\n").filter((l) => l.trim()).map((l) => JSON.parse(l)); }
    catch (e) { if (e.code === "ENOENT") return []; throw e; }
  };
  console.log(`paginas proibidas: ${proibidas.size} (gabarito e vizinhas); paginas nas secoes das sondas, so contadas: ${dasSondas.size}`);

  if (a.valor("--montar")) {
    const bruto = (await lerJsonl(arqBruto)).filter((x) => x.messages);
    const comp = await lerJsonl(arqComp);
    const limpos = bruto.filter((x) => !exemploContaminado(x, proibidas));
    const sujosComp = comp.filter((x) => exemploContaminado(x, proibidas));
    if (sujosComp.length) throw new Error(`complemento com ${sujosComp.length} exemplo(s) em pagina proibida`);
    // O professor as vezes escreve, sozinho, uma pergunta igual a uma de
    // avaliacao. Sai do treino e e contada.
    const repete = (x) => perguntaDeAvaliacao(x, deAvaliacao);
    const repetidas = [...limpos, ...comp].filter(repete).length;
    const todos = [...limpos, ...comp].filter((x) => !repete(x));
    console.log(`tirados por repetir pergunta de avaliacao: ${repetidas}`);
    const { treino, validacao } = dividir(todos, semente);
    const pasta = path.resolve(a.valor("--montar"));
    await mkdir(pasta, { recursive: true });
    const so = (v) => v.map((x) => JSON.stringify({ messages: x.messages })).join("\n") + "\n";
    await writeFile(path.join(pasta, "treino.jsonl"), so(treino), "utf8");
    await writeFile(path.join(pasta, "validacao.jsonl"), so(validacao), "utf8");
    const tipo = (x) => x.origem?.tipo ?? "professor";
    const conta = (v) => JSON.stringify(v.reduce((c, x) => { c[tipo(x)] = (c[tipo(x)] ?? 0) + 1; return c; }, {}));
    const recusas = todos.filter((x) => normal(x.messages[2].content) === normal(RECUSA_PADRAO)).length;
    console.log(`professor: ${bruto.length} aceitos, ${bruto.length - limpos.length} tirados por tocar pagina hoje proibida pelo gabarito, ${limpos.length} ficam`);
    console.log(`tocam secao das sondas: ${todos.filter((x) => dasSondas.has(Number(x.origem?.pagina))).length} na origem, ${todos.filter((x) => exemploContaminado(x, dasSondas)).length} na origem ou no contexto, de ${todos.length}`);
    console.log(`total ${todos.length}: ${conta(todos)}; recusas (alvo igual a frase padrao) ${recusas}`);
    console.log(`treino ${treino.length} ${conta(treino)}, validacao ${validacao.length} ${conta(validacao)} -> ${pasta}`);
    process.exit(0);
  }

  const nExt = Number(a.valor("--extrativos") ?? 0), nRec = Number(a.valor("--recusas") ?? 0);
  const { carregarDados } = await import("../src/montagem.js");
  const { criarDominioManual } = await import("../src/dominios/manual.js");
  const { montarMensagens, VARIANTE_PROMPT } = await import("../src/dominios/contexto-manual.js");
  const { config } = await import("../src/config.js");
  if (config.buscaVizinhos || config.embeddings.provedor !== "nenhum") {
    console.error("recusado: o complemento usa a busca lexical sem vizinhos, como o gerador."); process.exit(1);
  }
  const dados = await carregarDados();
  const dominio = criarDominioManual(dados.indice, null, dados.vocabulario, null, { vizinhos: false });
  const porId = new Map(indice.trechos.map((t) => [t.id, t]));
  // IDF proprio, so para escolher os termos da pergunta e pesar a frase.
  const df = new Map();
  for (const t of indice.trechos) for (const w of new Set(tokenizar(t.texto))) df.set(w, (df.get(w) ?? 0) + 1);
  const idf = (w) => Math.log(indice.trechos.length / (df.get(w) ?? indice.trechos.length));
  const feitos = new Set((await lerJsonl(arqComp)).map((x) => x.origem.chave));
  await mkdir(path.dirname(arqComp), { recursive: true });
  const contexto = async (pergunta) => {
    const escolha = escolherContexto(await dominio.recuperar(pergunta, CANDIDATOS), proibidas);
    return escolha && { ...escolha, completos: escolha.contexto.map((x) => porId.get(x.id)) };
  };

  let ext = 0, i = 0;
  for (const id of embaralhar(trechosPermitidos(indice.trechos, proibidas).map((t) => t.id), semente)) {
    if (ext >= nExt) break;
    const t = porId.get(id), chave = `extrativo:${id}`;
    if (feitos.has(chave)) continue;
    const pergunta = perguntaPorMolde(t.texto, idf, i++);
    if (!pergunta || deAvaliacao.has(normal(pergunta))) continue;
    const c = await contexto(pergunta);
    if (!c) continue;
    const r = respostaExtrativa(c.completos, tokenizar(pergunta), idf, () => false);
    if (!r) continue;
    await appendFile(arqComp, JSON.stringify(montarExemplo({ mensagens: montarMensagens(c.completos, pergunta), resposta: r.frases.join(" "),
      origem: { tipo: "extrativo", chave, trecho: id, pagina: t.pagina, prompt: VARIANTE_PROMPT, contexto: "d", substituidos: c.substituidos } })) + "\n");
    ext++;
  }
  let rec = 0;
  for (const pergunta of embaralhar(PERGUNTAS_FORA, semente)) {
    if (rec >= nRec) break;
    const chave = `recusa:${pergunta}`;
    if (feitos.has(chave)) continue;
    if (deAvaliacao.has(normal(pergunta))) { console.log(`  pulada, e de avaliacao: ${pergunta}`); continue; }
    const c = await contexto(pergunta);
    if (!c) continue;
    await appendFile(arqComp, JSON.stringify(montarExemplo({ mensagens: montarMensagens(c.completos, pergunta), resposta: RECUSA_PADRAO,
      origem: { tipo: "recusa", chave, pagina: null, prompt: VARIANTE_PROMPT, contexto: "d", substituidos: c.substituidos } })) + "\n");
    rec++;
  }
  console.log(`gravados: ${ext} extrativos, ${rec} recusas -> ${arqComp}`);
}
