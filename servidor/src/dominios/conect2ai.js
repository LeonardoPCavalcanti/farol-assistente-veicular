// Dominio de telemetria: responde sobre a viagem a partir de uma gravacao do
// App2Car. E o segundo dominio do trabalho.
//
// Existe para provar que a camada e reutilizavel: a natureza e outra (numero
// de sensor, sem busca de texto e sem LLM), e plugar este arquivo nao muda
// nenhuma linha do aplicativo Android.
//
// A fonte sao as viagens publicadas pelo laboratorio em
// conect2ai/WPMC-2026-Glasses2Car (licenca em dados/telemetria/LICENSE),
// copiadas para dados/telemetria e lidas do disco. O Farol nao se conecta ao
// App2Car nem a nenhuma API do laboratorio; "conect2ai" e so o id do dominio.
//
// So se diz o que a gravacao mede. Emissao nao esta nela, e o comportamento
// vem como codigo sem legenda: nos dois casos a resposta diz que nao foi
// registrado, em vez de traduzir ou estimar.

import { readFileSync } from "node:fs";
import { naoSuportada } from "./base.js";
import { tokenizar } from "../busca/lexical.js";

// Vocabulario portado sem acrescimo de VoiceIntent.swift do Glasses2Car, na
// mesma ordem de prioridade e com o mesmo casamento por substring do texto em
// minusculas e sem acento. Nao foi escrito olhando o gabarito.
const INTENCOES = [
  ["comportamento", ["dirigindo", "direcao", "conducao", "comportamento",
    "driving", "drive", "behavior"]],
  ["emissao", ["emitindo", "emissao", "emissoes", "emissa", "poluindo", "co2",
    "emitting", "emission", "polluting", "carbon", "meeting", "mission"]],
  ["resumo", ["resumo", "viagem", "ultima", "summary", "trip", "last"]],
];

// casamento "substring" e o do Glasses2Car; "palavra" exige a palavra
// inteira: por substring, "last" casa "plastico" e "direcao" casa "direcao
// eletrica".
export function intencaoDe(pergunta, casamento = "substring") {
  const t = String(pergunta ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const palavrasDoTexto = new Set(t.split(/[^a-z0-9]+/).filter(Boolean));
  const casa = casamento === "palavra" ? (p) => palavrasDoTexto.has(p) : (p) => t.includes(p);
  for (const [nome, palavras] of INTENCOES) {
    if (palavras.some(casa)) return nome;
  }
  return null;
}

/**
 * Fracao dos termos da pergunta (tokenizar, o mesmo de todos os dominios) que
 * o vocabulario da intencao explica. E o lado deste dominio na reivindicacao
 * por cobertura (roteador.js).
 */
export function coberturaDaIntencao(pergunta, intencao, casamento = "substring") {
  const palavras = INTENCOES.find(([nome]) => nome === intencao)?.[1] ?? [];
  const termos = tokenizar(String(pergunta ?? ""));
  if (termos.length === 0) return 0;
  const casa = casamento === "palavra" ? (t) => palavras.includes(t) : (t) => palavras.some((p) => t.includes(p));
  return termos.filter(casa).length / termos.length;
}

/** Medidas de uma viagem gravada, a partir do CSV do App2Car (~1 Hz). */
export function resumirViagem(csv) {
  const linhas = csv.trim().split(/\r?\n/);
  const cab = linhas[0].split(",");
  const col = (nome) => cab.indexOf(nome);
  const [iT, iV, iC] = [col("time_sensor"), col("speed"), col("fuel_level")];
  const amostras = linhas.slice(1).map((l) => l.split(",")).map((c) => ({
    t: Date.parse(c[iT]),
    v: c[iV] === "" ? null : Number(c[iV]),
    combustivel: c[iC] === "" ? null : Number(c[iC]),
  })).filter((a) => !Number.isNaN(a.t));

  let km = 0, maxima = 0;
  for (let i = 1; i < amostras.length; i++) {
    const v = amostras[i].v;
    if (v == null) continue;
    km += (v * (amostras[i].t - amostras[i - 1].t)) / 3.6e6;
    maxima = Math.max(maxima, v);
  }
  const segundos = (amostras.at(-1).t - amostras[0].t) / 1000;
  const tanque = amostras.map((a) => a.combustivel).filter((c) => c != null);
  return {
    km,
    segundos,
    media: segundos > 0 ? km / (segundos / 3600) : 0,
    maxima,
    tanqueInicio: tanque[0] ?? null,
    tanqueFim: tanque.at(-1) ?? null,
  };
}

const num = (x, casas = 0) => x.toLocaleString("pt-BR", { maximumFractionDigits: casas });

export function criarDominioConect2ai(
  csv = readFileSync(new URL("../../dados/telemetria/telemetry_trip2.csv", import.meta.url), "utf8"),
  fonte = "telemetria gravada pelo App2Car, viagem de 12/08/2026",
  { casamento = "substring" } = {}
) {
  const v = resumirViagem(csv);
  const minutos = Math.round(v.segundos / 60);

  const falas = {
    resumo: () => {
      let texto = `Na sua última viagem você percorreu ${num(v.km, 1)} quilômetros em ${minutos} minutos, ` +
        `com velocidade média de ${num(v.media)} quilômetros por hora, contando as paradas, e máxima de ${num(v.maxima)}.`;
      if (v.tanqueInicio != null && v.tanqueFim != null) {
        texto += ` O tanque foi de ${num(v.tanqueInicio)} para ${num(v.tanqueFim)} por cento.`;
      }
      return texto;
    },
    comportamento: () =>
      "A gravação da sua última viagem não registra uma avaliação da condução que eu saiba ler, então prefiro não opinar sobre ela.",
    emissao: () => "A gravação da sua última viagem não registra emissões.",
  };

  return {
    nome: "conect2ai",
    rotulo: "Sua viagem",
    descreve: () => "Responde sobre a última viagem gravada: distância, tempo, velocidade e nível do tanque.",
    async responder(pergunta) {
      const intencao = intencaoDe(pergunta, casamento);
      if (!intencao) return naoSuportada();
      return { texto: falas[intencao](), fonte, confianca: 1, suportada: true, intencao,
        cobertura_termos: coberturaDaIntencao(pergunta, intencao, casamento) };
    },
  };
}
