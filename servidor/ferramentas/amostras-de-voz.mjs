// Fala as mesmas frases em cada voz do catalogo (src/provedores/vozes.js),
// grava um WAV por voz para ouvir e mede o tempo de sintese.
//   node ferramentas/amostras-de-voz.mjs            todas
//   node ferramentas/amostras-de-voz.mjs alex cadu  so essas
//
// Precisa do Voicebox aberto para as vozes do Kokoro e da .venv de
// ferramentas/voz para as do Piper. Rodar com a CPU livre. Os WAV vao para
// dados/tts/amostras/, fora do git. O que se mede: tempo da primeira frase
// (fria, com a carga do modelo), mediana das seguintes (aquecida) e o fator de
// tempo real (tempo de sintese dividido pela duracao do audio; abaixo de 1
// sintetiza mais rapido do que fala). Naturalidade nao se mede aqui: e para o
// ouvido de quem escuta os arquivos.
import { writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { criarVoz } from "../src/provedores/voz.js";
import { CATALOGO, resolverVoz } from "../src/provedores/vozes.js";
import { registrar } from "./comum.mjs";
import { percentil } from "../src/telemetria/estatistica.js";

// O que o assistente de fato fala: resposta do manual, alerta, luz do painel, recusa e telemetria.
export const FRASES = [
  "Segundo o manual, na página 196: O reservatório do líquido de arrefecimento do motor é reconhecido pelo símbolo na tampa.",
  "O manual marca esta luz como não prosseguir. Pare em local seguro.",
  "A luz amarela que acendeu pode indicar que um ou mais pneus estão com pouco ar.",
  "Não encontrei isso no manual do carro. Prefiro não arriscar um palpite.",
  "Na sua última viagem você percorreu 5,6 quilômetros em 12 minutos, com velocidade média de 29 quilômetros por hora.",
  "Com os pneus frios, calibre na pressão indicada na etiqueta do carro.",
];

/** Cabecalho WAV de PCM 16 bits mono. */
export function wav(pcm, taxa) {
  const c = Buffer.alloc(44);
  c.write("RIFF", 0); c.writeUInt32LE(36 + pcm.length, 4); c.write("WAVEfmt ", 8);
  c.writeUInt32LE(16, 16); c.writeUInt16LE(1, 20); c.writeUInt16LE(1, 22);
  c.writeUInt32LE(taxa, 24); c.writeUInt32LE(taxa * 2, 28); c.writeUInt16LE(2, 32); c.writeUInt16LE(16, 34);
  c.write("data", 36); c.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([c, pcm]);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const pedidas = process.argv.slice(2);
  const nomes = pedidas.length ? pedidas.map((n) => resolverVoz(n).nome) : Object.keys(CATALOGO);
  const pasta = path.join(raiz, "dados/tts/amostras");
  await mkdir(pasta, { recursive: true });
  const medidas = [];
  for (const nome of nomes) {
    const v = resolverVoz(nome);
    const opcoes = v.provedor === "piper"
      ? { modelo: path.join(raiz, v.modelo), python: path.join(raiz, "ferramentas/voz/.venv/Scripts/python.exe") }
      : { voz: v.voz };
    let voz;
    try {
      voz = criarVoz(v.provedor, opcoes);
      if (voz.pronta) await voz.pronta;
      const taxa = voz.formato.taxa;
      const pedacos = [], tempos = [], duracoes = [];
      for (const frase of FRASES) {
        const t0 = performance.now();
        const partes = [];
        for await (const p of voz.sintetizar(frase)) partes.push(Buffer.from(p.pcm ?? p));
        const pcm = Buffer.concat(partes);
        tempos.push(performance.now() - t0);
        duracoes.push(pcm.length / 2 / taxa * 1000);
        pedacos.push(pcm, Buffer.alloc(Math.round(taxa * 0.4) * 2));
      }
      await writeFile(path.join(pasta, `${nome}.wav`), wav(Buffer.concat(pedacos), taxa));
      const aquecidos = tempos.slice(1), durAq = duracoes.slice(1);
      const fator = aquecidos.reduce((s, t) => s + t, 0) / durAq.reduce((s, d) => s + d, 0);
      const mediana = Math.round(percentil(aquecidos, 50));
      console.log(`${nome.padEnd(9)} ${v.motor.padEnd(6)} ${String(taxa).padStart(5)} Hz  fria ${String(Math.round(tempos[0])).padStart(5)} ms  aquecida ${String(mediana).padStart(5)} ms  fator ${fator.toFixed(2)}  audio ${(duracoes.reduce((s, d) => s + d, 0) / 1000).toFixed(1)} s`);
      medidas.push({ metrica: `${nome}/primeira_frase_fria_ms`, valor: Math.round(tempos[0]) },
        { metrica: `${nome}/frase_aquecida_mediana_ms`, total: aquecidos.length, valor: mediana },
        { metrica: `${nome}/fator_de_tempo_real`, total: aquecidos.length, valor: +fator.toFixed(3) });
    } catch (e) {
      console.log(`${nome.padEnd(9)} FALHOU: ${e.message}`);
    } finally {
      voz?.fechar?.();
    }
  }
  await registrar("amostras-de-voz", { conjunto: "bancada", config: { frases: FRASES.length, vozes: nomes }, medidas });
  console.log(`amostras em ${path.relative(process.cwd(), pasta)}`);
}
