// Voz pelo Voicebox (jamiepine/voicebox), o estudio local da ADR 4: Kokoro em
// CPU, sem rede para fora e sem chave, atras da mesma porta do Piper.
//
// O /generate/stream do Voicebox (API 0.5.0) nao e incremental: medido em
// 28/10, o primeiro byte sai junto com o ultimo (1,3 s para uma frase curta e
// 9 s para quatro passos, em CPU e aquecido). Por isso a unidade aqui e a
// frase, como no Piper: o turno ja corta o texto do LLM em frases, e o primeiro
// som espera so a sintese da primeira.
//
// O Voicebox fala por perfil de voz. O perfil deste servidor e criado uma vez,
// com nome fixo, e reaproveitado; o Voicebox fica com ele entre execucoes.

export const PREFIXO_DO_PERFIL = "assistente-veicular-";

/**
 * O PCM de um WAV, com a taxa lida do cabecalho. Lanca se nao for PCM de 16
 * bits mono: o turno manda os bytes ao aplicativo como pcm_s16le, e um WAV de
 * outro formato tocaria como ruido.
 */
export function pcmDoWav(buf) {
  if (buf.length < 12 || buf.toString("ascii", 0, 4) !== "RIFF" || buf.toString("ascii", 8, 12) !== "WAVE") {
    throw new Error("voicebox devolveu algo que nao e WAV");
  }
  let fmt = null;
  for (let p = 12; p + 8 <= buf.length;) {
    const id = buf.toString("ascii", p, p + 4);
    const tam = buf.readUInt32LE(p + 4);
    const corpo = p + 8;
    if (id === "fmt ") {
      fmt = { formato: buf.readUInt16LE(corpo), canais: buf.readUInt16LE(corpo + 2),
        taxa: buf.readUInt32LE(corpo + 4), bits: buf.readUInt16LE(corpo + 14) };
    } else if (id === "data") {
      if (!fmt) throw new Error("WAV do voicebox sem bloco fmt antes do data");
      if (fmt.formato !== 1 || fmt.bits !== 16 || fmt.canais !== 1) {
        throw new Error(`WAV do voicebox fora do formato esperado (formato ${fmt.formato}, ${fmt.bits} bits, ${fmt.canais} canais)`);
      }
      // Gerado em fluxo, o tamanho do data pode vir 0 ou 0xffffffff: vale o que chegou.
      const fim = tam > 0 && corpo + tam <= buf.length ? corpo + tam : buf.length;
      return { taxa: fmt.taxa, pcm: buf.subarray(corpo, fim) };
    }
    p = corpo + tam + (tam % 2);
  }
  throw new Error("WAV do voicebox sem bloco data");
}

/**
 * @param {Object} p
 * @param {string} p.base      ex. http://127.0.0.1:17493
 * @param {string} p.voz       voz do Kokoro, ex. pf_dora
 * @param {number} p.taxa      taxa que o turno anuncia; o Kokoro fala a 24 kHz
 * @param {number} p.limiteMs  teto por frase
 * @param {typeof fetch} [p.buscar]
 */
export function criarVozVoicebox({ base, voz, taxa = 24000, limiteMs = 20000, buscar = fetch }) {
  const formato = { codificacao: "pcm_s16le", taxa, canais: 1 };
  const nomeDoPerfil = PREFIXO_DO_PERFIL + voz;
  const emVoo = new Set();
  let fechada = false;
  let perfil = null;

  async function pedirJson(caminho, opcoes = {}) {
    const r = await buscar(base + caminho, opcoes);
    if (!r.ok) throw new Error(`voicebox ${opcoes.method ?? "GET"} ${caminho}: HTTP ${r.status}`);
    return r.json();
  }

  // Uma promessa so: duas frases do primeiro turno nao criam dois perfis.
  function obterPerfil() {
    perfil ??= (async () => {
      const lista = await pedirJson("/profiles");
      const achado = lista.find((x) => x.name === nomeDoPerfil);
      if (achado) return achado.id;
      const novo = await pedirJson("/profiles", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: nomeDoPerfil, language: "pt", voice_type: "preset",
          preset_engine: "kokoro", preset_voice_id: voz, default_engine: "kokoro" }),
      });
      return novo.id;
    })().catch((e) => { perfil = null; throw e; });
    return perfil;
  }

  async function sintetizarUma(frase, sinal) {
    if (fechada) throw new Error("voz voicebox fechada");
    const controle = new AbortController();
    const relogio = setTimeout(() => controle.abort(new Error(`voicebox passou do limite de ${limiteMs} ms na frase`)), limiteMs);
    const aoAbortar = () => controle.abort(sinal.reason ?? new Error("frase abortada"));
    if (sinal?.aborted) aoAbortar();
    sinal?.addEventListener("abort", aoAbortar, { once: true });
    emVoo.add(controle);
    try {
      const id = await obterPerfil();
      // Cancelada enquanto o perfil era criado: nao vale sintetizar.
      controle.signal.throwIfAborted();
      const r = await buscar(base + "/generate/stream", {
        method: "POST", headers: { "content-type": "application/json" }, signal: controle.signal,
        body: JSON.stringify({ profile_id: id, text: frase, language: "pt", engine: "kokoro" }),
      });
      if (!r.ok) throw new Error(`voicebox /generate/stream: HTTP ${r.status}`);
      const wav = pcmDoWav(Buffer.from(await r.arrayBuffer()));
      if (wav.taxa !== taxa) {
        throw new Error(`voicebox falou a ${wav.taxa} Hz e o turno anuncia ${taxa} Hz (VOICEBOX_TAXA)`);
      }
      return wav.pcm;
    } catch (e) {
      // O motivo do abort (limite ou cancelamento) diz mais que o AbortError do fetch.
      throw controle.signal.aborted && controle.signal.reason instanceof Error ? controle.signal.reason : e;
    } finally {
      clearTimeout(relogio);
      sinal?.removeEventListener("abort", aoAbortar);
      emVoo.delete(controle);
    }
  }

  // A primeira sintese do Kokoro carrega o modelo (6,5 s medidos); aquecer na
  // criacao tira esse custo do primeiro turno. Quem nao espera `pronta` nao
  // pode derrubar o processo com rejeicao sem tratamento quando o Voicebox
  // esta fechado: a falha volta em cada frase, com o motivo.
  const pronta = sintetizarUma("Pronto.").then(() => undefined);
  pronta.catch(() => {});

  return {
    nome: "voicebox",
    formato,
    pronta,
    async *sintetizar(frase, { sinal } = {}) {
      yield await sintetizarUma(String(frase), sinal);
    },
    fechar() {
      fechada = true;
      for (const c of emVoo) c.abort(new Error("voz voicebox fechada"));
    },
  };
}
