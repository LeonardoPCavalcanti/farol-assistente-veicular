// Entrada da sessao. Tudo que chega do cliente aqui e entrada nao confiavel:
// vira chave de Map em memoria e, a partir da Task 6, coluna no banco. Por
// isso cada campo e conferido e, quando invalido, trocado por um valor seguro
// em vez de recusar o turno: o motorista nao deve ficar sem resposta porque o
// cliente mandou um id malformado.

import { randomUUID } from "node:crypto";

// 100 caracteres cabem um UUID (36) com folga para ids do aplicativo com
// prefixo. Sem teto, um cliente poderia mandar megabytes como chave do Map e
// como id no banco. O alfabeto exclui espaco, barra e aspas, que nao aparecem
// em UUID e so serviriam para quebrar log ou CSV.
const ID_VALIDO = /^[A-Za-z0-9_.:-]{1,100}$/;

export function idValido(bruto) {
  return typeof bruto === "string" && ID_VALIDO.test(bruto);
}

// Devolve o id do cliente se for valido; senao um UUID novo. `gerado` diz se o
// id foi criado aqui, para o chamador saber que precisa anunciar ou encerrar.
export function idDeSessao(bruto, gerar = randomUUID) {
  if (idValido(bruto)) return { id: bruto, gerado: false };
  return { id: gerar(), gerado: true };
}

// Origem e uma lista fechada: qualquer outra string iria para a coluna origem
// e misturaria teste de bancada com uso real na analise.
// "monitor" e a pagina /monitor perguntando pelo mesmo WebSocket (migracao 004).
const ORIGENS_WS = ["aplicativo", "oculos", "monitor"];
const ORIGENS_HTTP = ["console", "http"];

export function origemWs(bruto) {
  return ORIGENS_WS.includes(bruto) ? bruto : "aplicativo";
}

export function origemHttp(bruto) {
  return ORIGENS_HTTP.includes(bruto) ? bruto : "http";
}

// Confianca do reconhecimento de voz: numero entre 0 e 1, ou nada.
export function confiancaAsr(bruto) {
  return typeof bruto === "number" && Number.isFinite(bruto) && bruto >= 0 && bruto <= 1
    ? bruto
    : null;
}

// Texto livre curto (id_bateria, observacao, id_turno). O teto evita que um
// campo opcional vire o maior dado gravado do turno.
export function textoCurto(bruto, max) {
  if (typeof bruto !== "string") return null;
  const t = bruto.trim();
  return t ? t.slice(0, max) : null;
}

// Teto da pergunta falada. Uma fala de motorista tem dezenas de caracteres e o
// maior item do gabarito tem bem menos de 200; 1000 deixa folga larga e impede
// que uma mensagem de megabytes (o ws aceita ate 100 MB) chegue ao dialogo, ao
// indice de busca e a coluna pergunta do banco.
export const TETO_PERGUNTA = 1000;

// Devolve a pergunta se for string com texto e dentro do teto; senao null, e o
// chamador responde com erro sem chegar ao dialogo.
export function perguntaValida(bruto, max = TETO_PERGUNTA) {
  if (typeof bruto !== "string") return null;
  if (bruto.trim() === "" || bruto.length > max) return null;
  return bruto;
}

// Marcos da mensagem `telemetria`: o que so o aplicativo mede (primeira amostra
// audivel, fim de fala), em ms do relogio dele. Vao para o jsonb do turno, entao
// so passa objeto simples de no maximo 20 numeros finitos, com nome curto no
// alfabeto dos ids; qualquer outra coisa devolve null e a mensagem e ignorada.
// 20 cobre com folga os 4 a 6 marcos que o aplicativo tem.
const TETO_MARCOS = 20;
const NOME_DE_MARCO = /^[A-Za-z0-9_.:-]{1,60}$/;

export function marcosDoAplicativo(bruto) {
  if (bruto === null || typeof bruto !== "object" || Array.isArray(bruto)) return null;
  const pares = Object.entries(bruto);
  if (pares.length === 0 || pares.length > TETO_MARCOS) return null;
  for (const [nome, valor] of pares) {
    if (!NOME_DE_MARCO.test(nome)) return null;
    if (typeof valor !== "number" || !Number.isFinite(valor)) return null;
  }
  return Object.fromEntries(pares);
}

// Chama um gancho do gravador (aoTerminarTurno, aoEncerrarSessao) depois que a
// resposta ja saiu. Uma falha ali, sincrona ou assincrona, so pode aparecer no
// log: nunca pode derrubar a conexao nem atrasar o motorista.
export function entregarTurno(fn, registro, log = console.error) {
  try {
    const p = fn(registro);
    if (p && typeof p.then === "function") {
      p.then(undefined, (e) => log(`${fn.name || "gancho"} falhou: ${e?.message ?? e}`));
    }
  } catch (e) {
    log(`${fn.name || "gancho"} falhou: ${e?.message ?? e}`);
  }
}

// inicio_de_fala_ms e fim_de_fala_ms da pergunta. So numero finito e nao
// negativo: qualquer outra coisa ("1200", -1) viraria um marco NaN ou absurdo
// e um asr_ms ou ttfa_percebido_ms sem sentido, entao e ignorada e o turno
// segue sem esse marco.
export function duracaoDeFala(bruto) {
  return typeof bruto === "number" && Number.isFinite(bruto) && bruto >= 0 ? bruto : null;
}
