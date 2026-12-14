// Voz pelo Supertonic 3 (Supertone), modelo ONNX que roda em CPU, sem rede
// para fora e sem chave. O servidor dele sobe a parte, na propria maquina:
//   supertonic serve --port 7788
// e este provedor pede uma frase por vez em POST /v1/tts, como o Piper e o
// Voicebox: o turno ja corta o texto em frases, e o primeiro som espera so a
// primeira. O WAV volta em PCM de 16 bits mono a 44,1 kHz.
import { pcmDoWav } from "./voz-voicebox.js";

/**
 * @param {Object} p
 * @param {string} p.base      ex. http://127.0.0.1:7788
 * @param {string} p.voz       estilo do Supertonic: F1 a F5, M1 a M5
 * @param {number} p.taxa      taxa que o turno anuncia
 * @param {number} p.limiteMs  teto por frase
 * @param {typeof fetch} [p.buscar]
 */
export function criarVozSupertonic({ base, voz, taxa = 44100, limiteMs = 20000, buscar = fetch }) {
  const formato = { codificacao: "pcm_s16le", taxa, canais: 1 };
  const emVoo = new Set();
  let fechada = false;

  async function sintetizarUma(frase, sinal) {
    if (fechada) throw new Error("voz supertonic fechada");
    const controle = new AbortController();
    const relogio = setTimeout(() => controle.abort(new Error(`supertonic passou do limite de ${limiteMs} ms na frase`)), limiteMs);
    const aoAbortar = () => controle.abort(sinal.reason ?? new Error("frase abortada"));
    if (sinal?.aborted) aoAbortar();
    sinal?.addEventListener("abort", aoAbortar, { once: true });
    emVoo.add(controle);
    try {
      const r = await buscar(base + "/v1/tts", {
        method: "POST", headers: { "content-type": "application/json" }, signal: controle.signal,
        body: JSON.stringify({ text: frase, voice: voz, lang: "pt", response_format: "wav" }),
      });
      if (!r.ok) throw new Error(`supertonic /v1/tts: HTTP ${r.status}`);
      const wav = pcmDoWav(Buffer.from(await r.arrayBuffer()));
      if (wav.taxa !== taxa) {
        throw new Error(`supertonic falou a ${wav.taxa} Hz e o turno anuncia ${taxa} Hz (SUPERTONIC_TAXA)`);
      }
      return wav.pcm;
    } catch (e) {
      throw controle.signal.aborted && controle.signal.reason instanceof Error ? controle.signal.reason : e;
    } finally {
      clearTimeout(relogio);
      sinal?.removeEventListener("abort", aoAbortar);
      emVoo.delete(controle);
    }
  }

  // Aquecer na criacao tira a carga do modelo do primeiro turno. Quem nao
  // espera `pronta` nao derruba o processo se o servidor de voz estiver
  // fechado: a falha volta em cada frase, com o motivo.
  const pronta = sintetizarUma("Pronto.").then(() => undefined);
  pronta.catch(() => {});

  return {
    nome: "supertonic",
    formato,
    pronta,
    async *sintetizar(frase, { sinal } = {}) {
      yield await sintetizarUma(String(frase), sinal);
    },
    fechar() {
      fechada = true;
      for (const c of emVoo) c.abort(new Error("voz supertonic fechada"));
    },
  };
}
