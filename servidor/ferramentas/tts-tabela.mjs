// Tabela de TTS do dev: Piper contra Kokoro pelo Voicebox (plano de 28/10/2026,
// trilha 4).
//   node ferramentas/tts-tabela.mjs
//
// Precisa do Voicebox aberto (porta 17493) e da .venv-asr. Rodar com a CPU
// livre: tempo de sintese medido ao lado do Whisper mede a disputa.
// So o dev: as frases saem daqui para o Python, que nunca le o gabarito.
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { lerCsv } from "../src/api.js";
import { carimboNatal, recusaDoConjunto, registrar } from "./comum.mjs";

const { recusa, resto } = recusaDoConjunto(process.argv.slice(2), {
  reserva: "recusado: a tabela de TTS fala so o conjunto dev; a reserva fica intocada, e tudo a contem.",
});
if (recusa || resto.length) {
  console.error(recusa ?? `argumento desconhecido: ${resto[0]}`);
  process.exit(1);
}
const aqui = path.dirname(fileURLToPath(import.meta.url));
const casos = lerCsv(await readFile(path.join(aqui, "../dados/gabarito.csv"), "utf8")).filter((c) => c.conjunto === "dev");
const pasta = path.join(aqui, "../dados/tts");
await mkdir(pasta, { recursive: true });
const carimbo = carimboNatal();
const entrada = path.join(pasta, "entrada-dev.json");
const saida = path.join(pasta, `tts-${carimbo}.json`);
await writeFile(entrada, JSON.stringify({
  voz: path.join(aqui, "voz/pt_BR-faber-medium.onnx"),
  perguntas: casos.map((c) => ({ id: c.id, texto: c.pergunta })),
}), "utf8");

const r = spawnSync(path.join(aqui, ".venv-asr/Scripts/python.exe"), [path.join(aqui, "tts-tabela.py"), entrada, saida],
  { stdio: "inherit", windowsHide: true });
if (r.error || r.status !== 0) {
  console.error(r.error ? `nao subiu o Python da .venv-asr (${r.error.message})` : `tts-tabela.py saiu com ${r.status}`);
  process.exit(1);
}
const res = JSON.parse(await readFile(saida, "utf8"));
await registrar("tts-tabela", {
  conjunto: "dev",
  config: { carimbo, whisper: res.whisper, semente_kokoro: res.semente_kokoro, frases: casos.length },
  medidas: Object.entries(res.resumo).flatMap(([voz, m]) => [
    { metrica: `${voz}/sintese_mediana_ms`, total: m.n, valor: m.sintese_mediana_ms },
    { metrica: `${voz}/sintese_p90_ms`, total: m.n, valor: m.sintese_p90_ms },
    { metrica: `${voz}/fator_tempo_real_mediana`, total: m.n, valor: m.fator_tempo_real_mediana },
    { metrica: `${voz}/wer_media`, total: m.n, valor: m.wer_media },
    { metrica: `${voz}/frases_sem_erro`, acertos: m.frases_sem_erro, total: m.n, valor: m.frases_sem_erro / m.n },
  ]),
});
