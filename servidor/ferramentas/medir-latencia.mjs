// Bancada de latencia pelo WebSocket, a mesma porta do aplicativo.
//   npm run latencia
//   npm run latencia -- --voz                     (pede audio: ttfa_artigo_ms)
//   npm run latencia -- --dominio manual --max 5  (amostra, para LLM lento)
//   npm run latencia -- --limite-ms 60000         (limite por pergunta)
//   npm run latencia -- --pausa-ms 25000      (pausa entre perguntas, fora da medida)
//   npm run latencia -- --saida <pasta>           (padrao: dados/latencia)
//
// Manda as perguntas do gabarito DEV, uma por vez, e mede o que o servidor
// cronometrou (ttft, primeira frase, ttfa do artigo, fim). `fim_ms` sai dos
// marcos da telemetria (fim da resposta menos comando reconhecido), nunca de
// relogio do cliente; `ida_e_volta_ms` e o relogio do cliente, so para
// conferir que os dois contam a mesma historia. A reserva nunca e lida.
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import WebSocket from "ws";
import { lerCsv } from "../src/api.js";
import { resumir, motivoDaFalta } from "../src/telemetria/estatistica.js";
import { analisarArgumentos, csvCelula, carimboNatal, registrar, buscaEfetiva } from "./comum.mjs";
import { medidasPorDesfecho } from "./latencia-desfecho.mjs";

const args = process.argv.slice(2);
if (args.some((a) => a.toLowerCase() === "reserva")) {
  console.error("recusado: a bancada de latencia mede so o conjunto dev; a reserva fica intocada.");
  process.exit(1);
}
let analisados;
try {
  analisados = analisarArgumentos(args, {
    comValor: new Set(["--dominio", "--max", "--limite-ms", "--pausa-ms", "--saida"]),
    booleanas: new Set(["--voz"]),
    aceitos: "--voz, --dominio <nome>, --max <n>, --limite-ms <ms>, --pausa-ms <ms>, --saida <pasta>",
  });
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
const opcao = (nome) => analisados.valor(nome);
const comVoz = analisados.tem("--voz");
const filtroDominio = opcao("--dominio");
const maximo = opcao("--max") === null ? null : Number(opcao("--max"));
const limiteMs = Number(opcao("--limite-ms") ?? 120000);
// A chave gratuita da Groq tem 8.000 tokens por minuto e o prompt de 4 trechos
// passa de 2.000: sem pausa, da quarta pergunta em diante a rodada mede 429.
const pausaMs = Number(opcao("--pausa-ms") ?? 0);
if (maximo !== null && !(Number.isInteger(maximo) && maximo > 0)) {
  console.error(`--max invalido: ${opcao("--max")}`);
  process.exit(1);
}
if (!(Number.isFinite(limiteMs) && limiteMs > 0)) {
  console.error(`--limite-ms invalido: ${opcao("--limite-ms")}`);
  process.exit(1);
}
if (!(Number.isFinite(pausaMs) && pausaMs >= 0)) {
  console.error(`--pausa-ms invalido: ${opcao("--pausa-ms")}`);
  process.exit(1);
}

const porta = Number(process.env.PORTA ?? 8787);
const base = `localhost:${porta}`;

const lerSaude = async () => (await fetch(`http://${base}/saude`, { signal: AbortSignal.timeout(5000) })).json();
let saude;
try {
  saude = await lerSaude();
} catch (e) {
  console.error(`servidor fora do ar em ${base} (${e.message}). Suba com npm start.`);
  process.exit(1);
}

const gabarito = lerCsv(await readFile(new URL("../dados/gabarito.csv", import.meta.url), "utf8"));
let casos = gabarito.filter((c) => c.conjunto === "dev");
const totalDev = casos.length;
if (filtroDominio) casos = casos.filter((c) => c.dominio_esperado === filtroDominio);
const aposFiltro = casos.length;
if (maximo !== null) casos = casos.slice(0, maximo);
if (casos.length === 0) {
  console.error(`nenhuma pergunta dev com dominio "${filtroDominio}".`);
  process.exit(1);
}

const ws = new WebSocket(`ws://${base}/ws/dialogo`);
await new Promise((ok, falha) => {
  ws.once("open", ok);
  ws.once("error", falha);
}).catch((e) => { console.error(`servidor fora do ar em ${base} (${e.message}).`); process.exit(1); });

const idSessao = randomUUID();
let turnoAtual = null;
let acumulado = null;
let terminar = null;
let caiu = false;
ws.on("message", (bruto) => {
  let m;
  try { m = JSON.parse(bruto.toString()); } catch { return; }
  if (!acumulado) return;
  // `erro` sem id_turno com um turno pendente (JSON invalido, pergunta sem
  // texto, id repetido; README) e a resposta a esta pergunta: sem tratar, a
  // bancada esperaria o limite inteiro por um fim que nunca vem.
  if (m.tipo === "erro" && !m.id_turno) {
    acumulado.erro = String(m.erro ?? "erro sem texto");
    return terminar?.();
  }
  // Mensagem de turno que estourou o limite chega atrasada: nao pode sujar o seguinte.
  if (m.id_turno !== turnoAtual) return;
  if (m.tipo === "parcial") acumulado.frases++;
  else if (m.tipo === "audio") acumulado.audios++;
  // Recusa do roteador chega sem dominio; "nenhum" e o nome do gabarito para ela.
  else if (m.tipo === "resposta") acumulado.dominio = m.dominio ?? "nenhum";
  else if (m.tipo === "fim") { acumulado.fim = m; terminar?.(); }
  else if (m.tipo === "erro") { acumulado.erro = String(m.erro ?? "erro sem texto"); terminar?.(); }
});
// `encerrando` separa o fechamento nosso, ao fim da rodada, de uma queda.
let encerrando = false;
ws.on("close", () => {
  if (!encerrando) caiu = true;
  if (acumulado && !acumulado.fim && !acumulado.erro) acumulado.erro = "conexao fechada pelo servidor";
  terminar?.();
});

// Por que um campo pode faltar neste cenario, em palavras. Nunca traco nem vazio.
// O mesmo motivo que o terminal de conversa imprime.
const ligados = { llm: !!saude.llm, voz: comVoz && !!saude.voz && saude.voz !== "nenhum" };
const motivo = (campo) => motivoDaFalta(campo, ligados);

const linhas = [];
for (const [i, c] of casos.entries()) {
  turnoAtual = randomUUID();
  acumulado = { frases: 0, audios: 0, dominio: null, fim: null, erro: null };
  const msg = { tipo: "pergunta", texto: c.pergunta, id_sessao: idSessao, id_turno: turnoAtual };
  if (comVoz) msg.voz = true;
  const feito = new Promise((ok) => { terminar = ok; });
  const t0 = performance.now();
  // send em socket fechado nao lanca (ws 8): a queda chega pelo evento close.
  ws.send(JSON.stringify(msg));
  let relogio;
  const estouro = new Promise((ok) => { relogio = setTimeout(() => ok("timeout"), limiteMs); });
  const resultado = await Promise.race([feito.then(() => "ok"), estouro]);
  clearTimeout(relogio);
  const ida = Math.round(performance.now() - t0);
  const a = acumulado;
  if (resultado === "timeout") {
    a.erro = `timeout de ${limiteMs} ms`;
    // Corta o turno no servidor para ele nao seguir gastando LLM e voz.
    ws.send(JSON.stringify({ tipo: "interromper", id_turno: turnoAtual }));
  }
  const t = a.fim?.telemetria;
  const m = t?.marcos ?? {};
  const fim = m.fim_da_resposta != null && m.comando_reconhecido != null
    ? m.fim_da_resposta - m.comando_reconhecido : null;
  // Turno com erro fica no CSV com o motivo e sem tempos: o que ele mediu nao
  // e uma resposta e nao entra nas estatisticas. Celula vazia no CSV = nao medido.
  const linha = {
    id: c.id, dominio_esperado: c.dominio_esperado, dominio: a.dominio ?? "",
    ttft_ms: a.erro ? null : t?.ttft_ms ?? null,
    primeira_frase_ms: a.erro ? null : t?.primeira_frase_ms ?? null,
    ttfa_artigo_ms: a.erro ? null : t?.ttfa_artigo_ms ?? null,
    fim_ms: a.erro ? null : fim,
    ida_e_volta_ms: a.erro ? null : ida,
    frases: a.frases, audios: a.audios, erro: a.erro ?? "",
  };
  linhas.push(linha);
  const v = (campo) => (linha[campo] === null ? motivo(campo) : `${linha[campo]} ms`);
  console.log(`${i + 1}/${casos.length} ${c.id} [${linha.dominio || "sem resposta"}] ` +
    (a.erro ? `ERRO ${a.erro}` : `ttft ${v("ttft_ms")}, ttfa ${v("ttfa_artigo_ms")}, fim ${v("fim_ms")}`));
  if (caiu) break;
  if (resultado === "timeout") await new Promise((r) => setTimeout(r, 500));
  // Depois do turno e antes do proximo t0: a pausa nunca entra em tempo medido.
  if (pausaMs > 0 && i < casos.length - 1) await new Promise((r) => setTimeout(r, pausaMs));
}
acumulado = null;
encerrando = true;
if (!caiu) ws.close();

const CAMPOS = ["id", "dominio_esperado", "dominio", "ttft_ms", "primeira_frase_ms", "ttfa_artigo_ms",
  "fim_ms", "ida_e_volta_ms", "frases", "audios", "erro"];
// Natal (UTC-3) tambem aqui, como a bancada de contexto: o nome do arquivo nao
// pode depender do fuso da maquina.
const carimbo = carimboNatal();
// --saida existe para os testes nao sujarem a pasta das medidas reais.
const pasta = opcao("--saida") ? path.resolve(opcao("--saida")) : fileURLToPath(new URL("../dados/latencia/", import.meta.url));
await mkdir(pasta, { recursive: true });
const arquivo = path.join(pasta, `latencia-${carimbo}.csv`);
await writeFile(arquivo, [CAMPOS.join(","), ...linhas.map((l) => CAMPOS.map((k) => csvCelula(l[k])).join(","))].join("\n") + "\n");

// O /saude de novo, para gravar a busca que rodou e nao a configurada.
const saudeDepois = await lerSaude().catch(() => null);
const busca = buscaEfetiva(saude, saudeDepois);

const boas = linhas.filter((l) => !l.erro);
const excluidas = linhas.filter((l) => l.erro);
const METRICAS = ["ttft_ms", "primeira_frase_ms", "ttfa_artigo_ms", "fim_ms", "ida_e_volta_ms"];
const obtidoDe = (l) => l.dominio || "sem resposta";
console.log("");
console.log(`LLM: ${saude.llm ?? "nenhum"} | voz do servidor: ${saude.voz ?? "(servidor antigo, sem campo voz)"} | pedido de audio: ${comVoz ? "sim" : "nao"}`);
console.log(`busca: ${busca}`);
console.log(`filtros: conjunto dev (${totalDev})` +
  (filtroDominio ? `, --dominio ${filtroDominio} (${aposFiltro})` : "") +
  (maximo !== null ? `, --max ${maximo}` : "") + `, limite ${limiteMs} ms` +
  (pausaMs > 0 ? `, pausa ${pausaMs} ms` : "") + ` | perguntas enviadas: ${linhas.length}` +
  (linhas.length < totalDev ? " (AMOSTRA, nao o conjunto inteiro)" : ""));
console.log(`excluidas das estatisticas: ${excluidas.length}`);
for (const l of excluidas) console.log(`  ${l.id} [${l.dominio_esperado}]: ${l.erro}`);

// Quem o gabarito esperava num dominio e outro respondeu fica no grupo do
// esperado (a comparacao com o gabarito), mas o desvio e dito, para a mediana
// de um grupo nao esconder uma recusa que respondeu em 100 ms.
const esperados = [...new Set(boas.map((l) => l.dominio_esperado))].sort();
const obtidos = [...new Set(boas.map(obtidoDe))].sort();
for (const nome of esperados) {
  const grupo = boas.filter((l) => l.dominio_esperado === nome);
  const fora = grupo.filter((l) => obtidoDe(l) !== nome);
  if (fora.length) {
    console.log(`${nome}: ${fora.length} de ${grupo.length} respondida por outro dominio (` +
      `${fora.map((l) => `${l.id} -> ${obtidoDe(l)}`).join(", ")})`);
  }
}

// Grupo sem nenhum valor diz o porque em vez de traco.
const fmt = (valor, r, campo) => (r.n === 0 ? motivo(campo) : String(Math.round(valor)));
function linhaDeResumo(rotulo, r, campo, total) {
  console.log(`  ${rotulo.padEnd(20)} ${fmt(r.mediana, r, campo).padStart(10)} / ${fmt(r.p90, r, campo).padStart(10)}   n ${r.n} de ${total}`);
}
for (const metrica of METRICAS) {
  console.log(`\n${metrica} (mediana / p90 em ms; n = valores medidos de tantas perguntas)`);
  const vazio = { n: 0, mediana: null, p90: null };
  const porEsperado = resumir(boas, metrica, (l) => l.dominio_esperado);
  for (const nome of esperados) {
    linhaDeResumo(`esperado ${nome}`, porEsperado[nome], metrica, boas.filter((l) => l.dominio_esperado === nome).length);
  }
  linhaDeResumo("geral", resumir(boas, metrica).geral ?? vazio, metrica, boas.length);
  const porObtido = resumir(boas, metrica, obtidoDe);
  for (const nome of obtidos) {
    linhaDeResumo(`obtido ${nome}`, porObtido[nome], metrica, boas.filter((l) => obtidoDe(l) === nome).length);
  }
}
console.log(`\ncsv: ${arquivo}`);
// Mediana e p90 por dominio esperado e no geral; o p90 e o de estatistica.js
// (interpolacao), o mesmo da tabela acima.
const medidasLatencia = [];
for (const metrica of METRICAS) {
  const grupos = { ...resumir(boas, metrica, (l) => l.dominio_esperado), geral: resumir(boas, metrica).geral };
  for (const [grupo, r] of Object.entries(grupos)) {
    if (!r?.n) continue;
    medidasLatencia.push({ metrica: `${grupo}/${metrica}/mediana`, total: r.n, valor: r.mediana });
    medidasLatencia.push({ metrica: `${grupo}/${metrica}/p90`, total: r.n, valor: r.p90 });
  }
}
// A recusa nao chama o LLM e sai em menos de 200 ms: comparar configuracoes
// pelo TTFA de todas mistura a taxa de recusa com a latencia (auditoria de
// 05/11). Por desfecho, e quantos turnos passam dos 2 s da ADR 7.
medidasLatencia.push(...medidasPorDesfecho(boas));
await registrar("latencia", {
  conjunto: "dev",
  config: { carimbo, llm: saude.llm ?? null, voz: saude.voz ?? null, limiar: saude.limiar ?? null, busca,
    pedido_de_audio: comVoz, dominio: filtroDominio, max: maximo, pausa_ms: pausaMs, enviadas: linhas.length,
    excluidas: excluidas.length, interrompida: caiu },
  medidas: medidasLatencia,
});
// Queda na ultima pergunta tambem conta: o turno dela fica como erro e a
// rodada nao pode terminar em exit 0.
if (caiu) {
  console.error(`conexao fechada pelo servidor na pergunta ${linhas.length} de ${casos.length}: rodada interrompida; o que foi medido ate aqui esta no csv.`);
  process.exit(1);
}
process.exit(0);
