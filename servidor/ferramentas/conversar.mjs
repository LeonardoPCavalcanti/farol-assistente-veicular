// Conversa pelo terminal com o servidor, pelo mesmo WebSocket do aplicativo.
// Serve para testar a pergunta de volta antes de o aplicativo existir: todas
// as linhas vao com o mesmo id_sessao, como o aplicativo fara.
//   npm run conversar
//   npm run conversar -- --bateria B1 --obs "carro parado, sem ruido"
//   printf 'acendeu uma luz amarela\nparece um pneu\n' | npm run conversar
//   npm run conversar -- --interromper-depois 1   (interrompe cada turno na 1a parcial)
//   npm run conversar -- --voz --wav resposta.wav (pede audio do servidor e grava)
// Cada linha espera a resposta da anterior; no fim da entrada (EOF) sai. Cada
// `parcial` (uma por frase) e impressa assim que chega, como o aplicativo a
// falaria; o `fim` mostra se o turno foi interrompido e os tempos do servidor.
import { randomUUID } from "node:crypto";
import { writeFileSync } from "node:fs";
import readline from "node:readline";
import WebSocket from "ws";
import { motivoDaFalta } from "../src/telemetria/estatistica.js";

function argumento(nome) {
  const i = process.argv.indexOf(nome);
  return i >= 0 ? process.argv[i + 1] ?? null : null;
}

const porta = Number(process.env.PORTA ?? 8787);
const url = argumento("--url") ?? `ws://localhost:${porta}/ws/dialogo`;
const idBateria = argumento("--bateria");
const observacao = argumento("--obs");
// Testa o `interromper` do protocolo: manda depois da n-esima parcial.
const interromperDepois = argumento("--interromper-depois") === null ? null : Number(argumento("--interromper-depois"));
const idSessao = randomUUID();
// Voz do servidor (VOZ_PROVEDOR no servidor): --voz manda `voz: true` e
// imprime uma linha por `audio`; --wav grava o PCM de todos os turnos num
// .wav, no formato que veio nas mensagens. --wav sozinho ja liga --voz.
const arquivoWav = argumento("--wav");
const comVoz = process.argv.includes("--voz") || arquivoWav !== null;
const pcmDoWav = [];
let formatoDoWav = null;

const ws = new WebSocket(url);
await new Promise((ok, falha) => {
  ws.once("open", ok);
  ws.once("error", (e) => falha(new Error(`sem conexao com ${url}: ${e.message}`)));
}).catch((e) => { console.error(e.message); process.exit(1); });

console.log(`sessao ${idSessao}`);

// Um turno por vez: a promessa resolve no `fim` ou no `erro` daquele turno.
let terminarTurno = null;
let turnoAtual = null;

// O /saude diz se o servidor tem LLM e voz, para o tempo que falta dizer por
// que falta. Sem /saude (servidor antigo, --url de outro lugar) nada e
// presumido: o motivo fica "nao medido", exceto a voz que nao foi pedida.
let saude = null;
try {
  const u = new URL(url);
  u.protocol = u.protocol === "wss:" ? "https:" : "http:";
  u.pathname = "/saude";
  saude = await (await fetch(u, { signal: AbortSignal.timeout(3000) })).json();
} catch { /* sem /saude: motivos genericos */ }
const ligados = {
  llm: saude ? !!saude.llm : true,
  voz: comVoz && (saude ? !!saude.voz && saude.voz !== "nenhum" : true),
};

// Os tempos que importam para o TTFA, em ms desde o comando reconhecido. O que
// falta sai com o motivo, nunca com traco.
function tempos(t) {
  const m = t?.marcos ?? {};
  const fim = m.fim_da_resposta != null && m.comando_reconhecido != null
    ? m.fim_da_resposta - m.comando_reconhecido : null;
  const ms = (valor, campo) => (valor == null ? motivoDaFalta(campo, ligados) : `${valor} ms`);
  return `ttft ${ms(t?.ttft_ms, "ttft_ms")}, primeira frase ${ms(t?.primeira_frase_ms, "primeira_frase_ms")}, ` +
    `ttfa artigo ${ms(t?.ttfa_artigo_ms, "ttfa_artigo_ms")}, fim ${ms(fim, "fim")}`;
}

ws.on("message", (bruto) => {
  let m;
  try { m = JSON.parse(bruto.toString()); }
  catch { return console.log(`  (mensagem invalida do servidor: ${bruto.toString().slice(0, 80)})`); }
  // Um turno por vez, entao mensagem de outro id_turno indica defeito no servidor.
  if (m.id_turno && turnoAtual && m.id_turno !== turnoAtual) {
    return console.log(`  (mensagem de outro turno ${m.id_turno}: ${m.tipo})`);
  }
  if (m.tipo === "alerta") console.log(`  ALERTA: ${m.texto}`);
  else if (m.tipo === "parcial") {
    console.log(`  ${m.seq}: ${m.texto}`);
    if (interromperDepois !== null && m.seq === interromperDepois) {
      console.log(`  (interrompendo ${m.id_turno})`);
      ws.send(JSON.stringify({ tipo: "interromper", id_turno: m.id_turno }));
    }
  } else if (m.tipo === "audio") {
    const pcm = Buffer.from(m.dados ?? "", "base64");
    console.log(`  audio ${m.seq}: ${pcm.length} bytes`);
    if (arquivoWav) {
      formatoDoWav ??= m.formato;
      // Formato diferente no meio misturaria taxas num arquivo so.
      if (JSON.stringify(m.formato) === JSON.stringify(formatoDoWav)) pcmDoWav.push(pcm);
      else console.log(`  (audio ${m.seq} em outro formato, fora do wav)`);
    }
  } else if (m.tipo === "resposta") {
    console.log(`  [${m.dominio ?? "recusou"}] ${m.fonte ?? "sem fonte"}: ${m.texto || "(sem texto)"}`);
  } else if (m.tipo === "sessao") console.log(`  sessao do servidor: ${m.id_sessao}`);
  else if (m.tipo === "fim") {
    console.log(`  fim${m.interrompido ? " (interrompido)" : ""}: ${tempos(m.telemetria)}`);
    terminarTurno?.();
  } else if (m.tipo === "erro") {
    console.log(`  ERRO: ${m.erro}${m.fala ? ` (o aplicativo fala: ${m.fala})` : ""}`);
    terminarTurno?.();
  }
});
// Fechamento pelo servidor (reinicio, queda) com o terminal ocioso: sem sair
// aqui, o laco ficaria esperando a proxima linha de um socket morto.
let saindo = false;
ws.on("close", () => {
  terminarTurno?.();
  if (!saindo) {
    console.log("  conexao fechada pelo servidor");
    process.exit(1);
  }
});

const rl = readline.createInterface({ input: process.stdin, terminal: process.stdin.isTTY });
let primeiro = true;
if (process.stdin.isTTY) process.stdout.write("> ");
for await (const linha of rl) {
  const texto = linha.trim();
  if (texto) {
    if (!process.stdin.isTTY) console.log(`> ${texto}`);
    const msg = { tipo: "pergunta", texto, id_sessao: idSessao, id_turno: randomUUID() };
    if (comVoz) msg.voz = true;
    turnoAtual = msg.id_turno;
    if (primeiro) {
      if (idBateria) msg.id_bateria = idBateria;
      if (observacao) msg.observacao = observacao;
      primeiro = false;
    }
    if (ws.readyState !== WebSocket.OPEN) break;
    const pronto = new Promise((ok) => { terminarTurno = ok; });
    ws.send(JSON.stringify(msg));
    await pronto;
    terminarTurno = null;
    if (ws.readyState !== WebSocket.OPEN) break;
  }
  if (process.stdin.isTTY) process.stdout.write("> ");
}
saindo = true;
ws.close();
rl.close();
if (arquivoWav) {
  if (!pcmDoWav.length) console.log("sem audio para gravar: o servidor esta com VOZ_PROVEDOR=nenhum?");
  else {
    writeFileSync(arquivoWav, wav(Buffer.concat(pcmDoWav), formatoDoWav));
    console.log(`wav: ${arquivoWav}`);
  }
}

// Cabecalho WAV de 44 bytes para PCM de 16 bits (pcm_s16le, o unico formato
// que a voz do servidor manda hoje).
function wav(pcm, { taxa, canais = 1 }) {
  const h = Buffer.alloc(44);
  h.write("RIFF", 0); h.writeUInt32LE(36 + pcm.length, 4); h.write("WAVE", 8);
  h.write("fmt ", 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(canais, 22);
  h.writeUInt32LE(taxa, 24); h.writeUInt32LE(taxa * canais * 2, 28); h.writeUInt16LE(canais * 2, 32); h.writeUInt16LE(16, 34);
  h.write("data", 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}
