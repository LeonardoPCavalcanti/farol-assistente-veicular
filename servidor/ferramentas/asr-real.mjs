// Corpus de ASR real do dev: Piper fala, ruido rosa em SNR declarada, Whisper
// transcreve (plano de 28/10/2026, trilha 2).
//   node ferramentas/asr-real.mjs                      (grava em dados/asr)
//   node ferramentas/asr-real.mjs --arquivo <caminho>  (retoma uma rodada)
//
// Depois: npm run robustez -- --transcricoes <arquivo> mede os quatro metodos
// de recuperacao sobre as transcricoes no lugar do ruido sintetico.
//
// Precisa da venv ferramentas/.venv-asr com faster-whisper e piper-tts (ver o
// README). O modelo small do Whisper baixa na primeira rodada.
//
// So o dev. As perguntas saem daqui para o Python; ele nunca le o gabarito,
// entao nao tem como ler a reserva.
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { lerCsv } from "../src/api.js";
import { analisarArgumentos, carimboNatal, recusaDoConjunto } from "./comum.mjs";

const { recusa, resto: args } = recusaDoConjunto(process.argv.slice(2), {
  reserva: "recusado: o corpus de ASR fala so o conjunto dev; a reserva fica intocada, e tudo a contem.",
});
if (recusa) {
  console.error(recusa);
  process.exit(1);
}
let analisados;
try {
  analisados = analisarArgumentos(args, { comValor: new Set(["--arquivo"]), aceitos: "--arquivo <caminho>" });
} catch (e) {
  console.error(e.message);
  process.exit(1);
}

const aqui = path.dirname(fileURLToPath(import.meta.url));
const gabarito = lerCsv(await readFile(path.join(aqui, "../dados/gabarito.csv"), "utf8"));
const casos = gabarito.filter((c) => c.conjunto === "dev");
if (casos.length === 0) {
  console.error('conjunto "dev" vazio. Rode npm run gabarito.');
  process.exit(1);
}

const pasta = path.join(aqui, "../dados/asr");
await mkdir(pasta, { recursive: true });
const saida = analisados.valor("--arquivo")
  ? path.resolve(analisados.valor("--arquivo"))
  : path.join(pasta, `transcricoes-dev-${carimboNatal()}.json`);
const entrada = path.join(pasta, "entrada-dev.json");
await writeFile(entrada, JSON.stringify({
  voz: path.join(aqui, "voz/pt_BR-faber-medium.onnx"),
  perguntas: casos.map((c) => ({ id: c.id, texto: c.pergunta })),
}), "utf8");

const python = path.join(aqui, ".venv-asr/Scripts/python.exe");
console.log(`${casos.length} perguntas do dev -> ${saida}`);
const filho = spawn(python, [path.join(aqui, "asr-corpus.py"), entrada, saida], { stdio: "inherit", windowsHide: true });
filho.on("error", (e) => {
  console.error(`nao subiu o Python da .venv-asr (${e.message}). Crie a venv como diz o README.`);
  process.exit(1);
});
filho.on("exit", (codigo) => process.exit(codigo ?? 1));
