// Porta de voz, no mesmo molde de llm.js: trocar de provedor e trocar uma
// variavel de ambiente.
//
//   criarVoz(nome) -> null | { nome, formato, sintetizar(frase, { sinal }), fechar() }
//
// `nenhum` (padrao) devolve null: o servidor nao sintetiza e o aplicativo fala
// as `parcial` com o TTS do Android. `piper` sintetiza local, sem rede e sem
// chave, num processo Python de longa duracao (ferramentas/voz-piper.py), que
// carrega o modelo uma vez: carregar a cada frase custaria o carregamento do
// modelo em todo TTFA. `voicebox` sintetiza local pelo aplicativo Voicebox
// aberto na maquina, com o Kokoro (voz-voicebox.js).

import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { config } from "../config.js";
import { criarVozVoicebox } from "./voz-voicebox.js";
import { criarVozSupertonic } from "./voz-supertonic.js";

// Raiz do servidor/: os caminhos relativos da configuracao valem a partir
// dela, e nao do diretorio de onde o servidor foi chamado.
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

// Protocolo do processo: uma frase por linha no stdin, em JSON; no stdout,
// para cada frase, um cabecalho de 4 bytes (uint32 little-endian) com o tamanho
// e depois o PCM. Este tamanho reservado diz que aquela frase falhou no Python
// e o processo segue vivo.
export const FALHA_DE_FRASE = 0xffffffff;
// Teto do quadro. Uma frase de 60 s a 22050 Hz, 16 bits, mono tem 2,6 MB; 16
// MB so aparece com o stdout dessincronizado (algo escrito fora do protocolo),
// e ai o resto do fluxo ja nao tem sentido.
export const QUADRO_MAXIMO = 16 * 1024 * 1024;

export function criarVoz(nome = config.voz.provedor, opcoes = {}) {
  if (nome === "nenhum") return null;
  if (nome === "piper") {
    const p = config.voz.piper;
    const cfg = {
      python: noServidor(p.python, { soComBarra: true }),
      modelo: noServidor(p.modelo),
      script: path.join(RAIZ, "ferramentas", "voz-piper.py"),
      limiteMs: p.limiteMs,
      ...opcoes,
    };
    // Falta de arquivo falha aqui, na criacao, para o servidor dizer "voz
    // desligada" com o motivo no inicio, e nao a cada frase. Python que nao
    // sobe por outro motivo aparece em `pronta`.
    if (!existsSync(cfg.modelo)) {
      throw new Error(`modelo do piper nao encontrado em ${cfg.modelo}; veja a secao Voz no servidor do README`);
    }
    if (/[\\/]/.test(cfg.python) && !existsSync(cfg.python)) {
      throw new Error(`python do piper nao encontrado em ${cfg.python} (PIPER_PYTHON)`);
    }
    return criarVozPiper(cfg);
  }
  if (nome === "voicebox") return criarVozVoicebox({ ...config.voz.voicebox, ...opcoes });
  if (nome === "supertonic") return criarVozSupertonic({ ...config.voz.supertonic, ...opcoes });
  // A linha de base de nuvem da ADR 4. A porta ja preve; falta a chave.
  if (nome === "elevenlabs") throw new Error("voz elevenlabs ainda nao implementada: falta a chave");
  throw new Error(`provedor de voz desconhecido: ${nome}`);
}

// "python" sozinho e procurado no PATH; um caminho relativo vale a partir de
// servidor/, como o modelo.
function noServidor(caminho, { soComBarra = false } = {}) {
  if (path.isAbsolute(caminho)) return caminho;
  if (soComBarra && !/[\\/]/.test(caminho)) return caminho;
  return path.resolve(RAIZ, caminho);
}

/**
 * Le quadros (tamanho + PCM) de um fluxo que chega partido em pedacos
 * arbitrarios. `aoQuadro(buffer)` por quadro, `aoQuadro(null)` no marcador de
 * falha. Tamanho acima do teto chama `aoErro` uma vez e para de ler.
 */
export function criarLeitorDeQuadros({ aoQuadro, aoErro, maximo = QUADRO_MAXIMO }) {
  let acumulado = Buffer.alloc(0);
  let quebrado = false;
  return {
    empurrar(pedaco) {
      if (quebrado) return;
      acumulado = acumulado.length ? Buffer.concat([acumulado, pedaco]) : Buffer.from(pedaco);
      while (acumulado.length >= 4) {
        const tamanho = acumulado.readUInt32LE(0);
        if (tamanho === FALHA_DE_FRASE) {
          acumulado = acumulado.subarray(4);
          aoQuadro(null);
          continue;
        }
        if (tamanho > maximo) {
          quebrado = true;
          acumulado = Buffer.alloc(0);
          aoErro(new Error(`quadro de ${tamanho} bytes passa do teto de ${maximo}; stdout do piper fora do protocolo`));
          return;
        }
        if (acumulado.length < 4 + tamanho) return;
        const pcm = Buffer.from(acumulado.subarray(4, 4 + tamanho));
        acumulado = acumulado.subarray(4 + tamanho);
        aoQuadro(pcm);
      }
    },
  };
}

function erroDeAborto() {
  return new DOMException("sintese abortada", "AbortError");
}

// O processo Python nao precisa das chaves do .env; elas ficam fora do
// ambiente dele.
function ambienteSemSegredos() {
  const env = {};
  for (const [k, v] of Object.entries(process.env)) {
    if (!/KEY|SENHA|SECRET|TOKEN|PASSWORD|DATABASE_URL/i.test(k)) env[k] = v;
  }
  return env;
}

/**
 * Voz Piper sobre um processo de longa duracao. Uma frase por vez: a fila
 * espera o quadro da frase atual antes de escrever a proxima, para que cada
 * quadro do stdout pertenca a uma frase so. Processo que morre rejeita a frase
 * em voo e e recriado na proxima.
 *
 * Cada processo abre com um quadro vazio de "pronto" (modelo carregado e
 * aquecido); `pronta` resolve com o do primeiro processo e rejeita se ele
 * morrer antes, o que deixa o servidor desligar a voz ja no inicio.
 *
 * @param {Object} p
 * @param {string} p.python  executavel do Python (o do venv, de preferencia)
 * @param {string} p.modelo  caminho do .onnx; o .onnx.json fica ao lado
 * @param {string} p.script  ferramentas/voz-piper.py
 * @param {number} [p.taxa]  taxa do modelo; sem ela, lida do .onnx.json
 * @param {number} [p.limiteMs]  teto por frase, do envio ao quadro
 * @param {typeof spawn} [p.gerar]  troca o spawn nos testes
 * @param {(msg: string) => void} [p.log]
 */
export function criarVozPiper({ python, modelo, script, taxa, limiteMs, gerar = spawn, log = console.error }) {
  const formato = { codificacao: "pcm_s16le", taxa: taxa ?? taxaDoModelo(modelo), canais: 1 };
  // Teto por frase. Medido em 25/10 nesta CPU: uma frase de 150 caracteres
  // sai em cerca de 600 ms aquecida e levou 3,7 s fria. 10 s so estoura com o
  // Python travado, e sem teto um Python travado prende a fila de todos os
  // turnos seguintes para sempre.
  const limite = Number.isFinite(limiteMs) && limiteMs > 0 ? limiteMs : 10000;
  const fila = [];
  let atual = null;
  let processo = null;
  let fechada = false;
  let avisarPronta = null;
  const pronta = new Promise((ok, falha) => { avisarPronta = { ok, falha }; });
  // Ninguem e obrigado a esperar a prontidao (os testes nao esperam).
  pronta.catch(() => {});

  // Tira o processo de servico antes de matar: dai em diante nada que ele
  // escreva ou emita conta para pedido nenhum.
  function descartar(filho) {
    if (processo === filho) processo = null;
    filho.kill();
  }

  function subir(primeiro = false) {
    // Sem shell: a frase nunca vira linha de comando, so viaja pelo stdin.
    const filho = gerar(python, [script, modelo], {
      stdio: ["pipe", "pipe", "pipe"], shell: false, windowsHide: true, env: ambienteSemSegredos(),
    });
    let morto = false;
    let pronto = false;
    // Dado de um processo morto ou substituido seria casado com o pedido do
    // processo novo; so vale o do processo em servico.
    const vivo = () => !morto && processo === filho;
    const leitor = criarLeitorDeQuadros({
      aoQuadro: (pcm) => {
        if (!vivo()) return;
        if (!pronto) {
          pronto = true;
          if (primeiro) avisarPronta.ok();
          return;
        }
        if (atual?.filho === filho) terminarAtual(pcm);
      },
      aoErro: (e) => {
        if (atual?.filho === filho) terminarAtual(null, e);
        descartar(filho);
      },
    });
    filho.stdout.on("data", (d) => { if (vivo()) leitor.empurrar(d); });
    // stderr do Python e so diagnostico (avisos do onnxruntime, falha de uma
    // frase); vai para o log, cortado.
    let restoErr = "";
    filho.stderr?.on("data", (d) => {
      restoErr += d.toString("utf8");
      let i;
      while ((i = restoErr.indexOf("\n")) >= 0) {
        const linha = restoErr.slice(0, i).trim();
        restoErr = restoErr.slice(i + 1);
        if (linha) log(`voz piper: ${linha.slice(0, 300)}`);
      }
      if (restoErr.length > 4096) restoErr = "";
    });
    // EPIPE ao escrever num processo que acabou de morrer: quem trata e o exit.
    filho.stdin.on("error", () => {});
    const aoMorrer = (motivo) => {
      if (morto) return;
      morto = true;
      if (processo === filho) processo = null;
      const erro = new Error(`processo do piper terminou (${motivo})`);
      if (primeiro && !pronto) avisarPronta.falha(erro);
      if (atual?.filho === filho) terminarAtual(null, erro);
    };
    filho.on("exit", (codigo, sinalSo) => aoMorrer(sinalSo ?? `codigo ${codigo}`));
    filho.on("error", (e) => aoMorrer(e.message));
    return filho;
  }

  function terminarAtual(pcm, erro = null) {
    const p = atual;
    if (!p) return;
    atual = null;
    clearTimeout(p.relogio);
    if (erro) p.falha(erro);
    else if (pcm === null) p.falha(new Error("piper nao sintetizou a frase"));
    else p.ok(pcm);
    // Com o processo vivo segue na mesma; morto, a proxima frase o recria.
    queueMicrotask(processar);
  }

  function processar() {
    if (atual || fechada) return;
    while (fila.length) {
      const p = fila.shift();
      if (p.resolvido) continue; // abortada enquanto esperava
      if (!processo) processo = subir();
      atual = p;
      p.filho = processo;
      // Estourou: rejeita a frase e mata o processo, que a proxima recria. O
      // turno segue o caminho de voz que falhou: para o audio, segue o texto.
      p.relogio = setTimeout(() => {
        if (atual !== p) return;
        terminarAtual(null, new Error(`piper passou do limite de ${limite} ms na frase`));
        descartar(p.filho);
      }, limite);
      processo.stdin.write(JSON.stringify({ texto: p.frase }) + "\n");
      return;
    }
  }

  function pedir(frase, sinal) {
    return new Promise((ok, falha) => {
      if (fechada) return falha(new Error("voz piper fechada"));
      if (sinal?.aborted) return falha(erroDeAborto());
      const pedido = { frase, resolvido: false };
      const soltar = () => sinal?.removeEventListener("abort", aoAbortar);
      pedido.ok = (v) => { if (!pedido.resolvido) { pedido.resolvido = true; soltar(); ok(v); } };
      pedido.falha = (e) => { if (!pedido.resolvido) { pedido.resolvido = true; soltar(); falha(e); } };
      // Na fila: sai sem chegar ao processo. Em voo: rejeita na hora, e o
      // quadro dela, quando chegar, e descartado (o pedido ja esta resolvido),
      // o que mantem o stdout em passo com a fila.
      function aoAbortar() { pedido.falha(erroDeAborto()); }
      sinal?.addEventListener("abort", aoAbortar, { once: true });
      fila.push(pedido);
      processar();
    });
  }

  // Sobe ja na criacao: o modelo carrega antes da primeira pergunta.
  processo = subir(true);

  return {
    nome: "piper",
    formato,
    pronta,
    async *sintetizar(frase, { sinal } = {}) {
      yield await pedir(String(frase), sinal);
    },
    fechar() {
      fechada = true;
      const erro = new Error("voz piper fechada");
      avisarPronta.falha(erro);
      for (const p of fila.splice(0)) p.falha(erro);
      if (atual) { clearTimeout(atual.relogio); atual.falha(erro); }
      atual = null;
      const p = processo;
      processo = null;
      p?.kill();
    },
  };
}

function taxaDoModelo(modelo) {
  const caminho = `${modelo}.json`;
  let cfg;
  try {
    cfg = JSON.parse(readFileSync(caminho, "utf8"));
  } catch (e) {
    throw new Error(`configuracao do modelo do piper ilegivel em ${caminho} (${e.code ?? e.message}); veja a secao Voz no servidor do README`);
  }
  const taxa = cfg?.audio?.sample_rate;
  if (!Number.isInteger(taxa) || taxa <= 0) throw new Error(`sample_rate invalido em ${caminho}`);
  return taxa;
}
