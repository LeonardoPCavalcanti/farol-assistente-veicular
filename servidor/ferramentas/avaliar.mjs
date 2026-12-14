// Roda o gabarito contra o sistema e mede o que da para medir sem juiz.
//   node ferramentas/avaliar.mjs
//
// Quatro metricas objetivas, que nao dependem de julgar texto:
//
//   roteamento  o dominio escolhido foi o esperado
//   recusa      a fatia fora de escopo foi recusada (recusar certo e ACERTO)
//   simbolo     o simbolo identificado foi o certo, por id do catalogo
//   pagina      a pagina citada bate com a pagina canonica do gabarito
//
// O que NAO esta aqui: se o texto da resposta esta correto e bem fundamentado.
// Isso exige juiz, humano ou LLM, e e o passo seguinte do cartao A4. Medir
// primeiro o que e objetivo evita confundir erro de recuperacao com erro de
// redacao, que sao problemas diferentes e tem conserto diferente.

import { readFile, writeFile } from "node:fs/promises";
import { criarDominioManual } from "../src/dominios/manual.js";
import { criarDominioSimbolos } from "../src/dominios/simbolos.js";
import { criarRoteador } from "../src/dominios/roteador.js";
import { lerCsv, medirCasos, agregar, falhas } from "./medicao.mjs";

const u = (p) => new URL(p, import.meta.url);
const indice = JSON.parse(await readFile(u("../dados/indice.json"), "utf8"));
const catalogo = JSON.parse(await readFile(u("../dados/simbolos.json"), "utf8"));
const aparencias = JSON.parse(await readFile(u("../dados/aparencia.json"), "utf8"));
const orientacoes = JSON.parse(await readFile(u("../dados/orientacao.json"), "utf8"));
const vocabulario = JSON.parse(await readFile(u("../dados/vocabulario.json"), "utf8"));

let vetorial = null;
if (process.env.EMB_PROVEDOR && process.env.EMB_PROVEDOR !== "nenhum") {
  const { config } = await import("../src/config.js");
  const { criarProvedorEmbeddings } = await import("../src/busca/vetorial.js");
  const dados = JSON.parse(await readFile(u("../dados/vetores.json"), "utf8"));
  vetorial = { dados, provedor: criarProvedorEmbeddings(config.embeddings[config.embeddings.provedor]) };
  console.log(`busca hibrida: ${dados.modelo}`);
}

const TODOS = lerCsv(await readFile(u("../dados/gabarito.csv"), "utf8"));

// Conjunto a medir. Padrao: dev.
//
//   node ferramentas/avaliar.mjs                 dev, o de todo dia
//   node ferramentas/avaliar.mjs dev reserva     a reserva, so em marco
//   node ferramentas/avaliar.mjs dev tudo        os 90, para o registro final
//
// Afinar olhando a reserva e o mesmo que nao ter reserva.
//
//   node ferramentas/avaliar.mjs especificidade dev --gravar
//
// --gravar guarda cada turno no banco (origem gabarito), para o julgamento
// humano e a exportacao partirem das mesmas respostas que geraram os numeros.
// As flags saem de argv antes dos posicionais, para a flag poder vir em
// qualquer posicao sem virar estrategia ou conjunto.
const FLAGS = process.argv.slice(2).filter((a) => a.startsWith("--"));
const POSICIONAIS = process.argv.slice(2).filter((a) => !a.startsWith("--"));
// Flag desconhecida para tudo: "--gravr" rodaria sem gravar e sem aviso, e a
// rodada pareceria gravada.
const DESCONHECIDAS = FLAGS.filter((f) => f !== "--gravar");
if (DESCONHECIDAS.length > 0) {
  console.error(`flag desconhecida: ${DESCONHECIDAS.join(" ")}. A unica aceita e --gravar.`);
  process.exit(1);
}
const GRAVAR = FLAGS.includes("--gravar");
const CONJUNTO = POSICIONAIS[1] ?? "dev";
const casos = CONJUNTO === "tudo" ? TODOS : TODOS.filter((c) => c.conjunto === CONJUNTO);
if (casos.length === 0) {
  console.error(`conjunto "${CONJUNTO}" vazio. Rode npm run gabarito.`);
  process.exit(1);
}

// Sem LLM de proposito: esta e a linha de base lexical, sem chave de API.
const estrategia = POSICIONAIS[0] ?? "especificidade";
const roteador = criarRoteador([
  criarDominioSimbolos(catalogo, aparencias, orientacoes),
  criarDominioManual(indice, null, vocabulario, vetorial),
], estrategia);

// Banco so com --gravar e DATABASE_URL. Os imports sao dinamicos para que, sem
// a flag, esta ferramenta rode exatamente como antes, sem nem carregar o pg.
let banco = null;
if (GRAVAR && !process.env.DATABASE_URL) {
  // Rodada pedida como gravada que nao gravou: a medicao segue normal, mas o
  // codigo de saida avisa quem encadeia comandos (mesmo risco da flag errada).
  console.log("--gravar sem DATABASE_URL: banco desligado, nada sera gravado");
  process.exitCode = 1;
} else if (GRAVAR) {
  const { criarGravador } = await import("../src/banco/gravador.js");
  const { linhaDaSessao, linhaDoTurno } = await import("../src/banco/linhas.js");
  const { versaoDoCodigo } = await import("../src/banco/versao.js");
  const { config } = await import("../src/config.js");
  const { Cronometro, Marco } = await import("../src/telemetria/cronometro.js");
  const falhas = [];
  const gravador = criarGravador({
    url: process.env.DATABASE_URL,
    aoErrar: (e, ctx) => {
      falhas.push(ctx?.operacao);
      console.error(`banco: falha ao ${ctx?.operacao}: ${e?.message ?? e}`);
    },
  });
  // Id unico por rodada: duas rodadas do mesmo commit sao duas medicoes, e o
  // upsert da sessao juntaria os turnos de ambas sob a primeira.
  const idSessao = `gabarito-${CONJUNTO}-${new Date().toISOString()}`;
  const commit = versaoDoCodigo();
  await gravador.abrirSessao(linhaDaSessao({
    id: idSessao, origem: "gabarito", commit, config, estrategia,
    // avaliar passa llm null ao dominio do manual: e a linha de base lexical.
    llmLigado: false,
  }));
  banco = { gravador, idSessao, falhas, linhaDoTurno, Cronometro, Marco, commit };

  // Fecha a sessao e confere a rodada. Roda no fim e tambem quando o roteador
  // lanca no meio, para a rodada interrompida nao ficar aberta nem calada.
  // O gravador nunca rejeita, entao o que confirma a rodada e contar no banco:
  // rodada parcial que sai com 0 seria tomada por completa.
  banco.finalizar = async (total) => {
    await gravador.encerrarSessao(idSessao);
    await gravador.fechar();
    let gravados = null;
    const pg = (await import("pg")).default;
    const cliente = new pg.Client({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 3000 });
    try {
      await cliente.connect();
      const { rows } = await cliente.query("select count(*)::int as n from turno where id_sessao = $1", [idSessao]);
      gravados = rows[0].n;
    } catch (e) {
      console.error(`banco: falha ao contar os turnos gravados: ${e.message}`);
    } finally {
      await cliente.end().catch(() => {});
    }
    if (gravados === null) {
      // Sem a contagem nao se sabe quantos faltam; dizer "62 de 62" mentiria.
      console.error(`--gravar: nao foi possivel conferir os turnos gravados (sessao ${idSessao})`);
      process.exitCode = 1;
    } else if (gravados !== total) {
      console.error(`--gravar: ${total - gravados} de ${total} turnos nao gravados (sessao ${idSessao})`);
      process.exitCode = 1;
    } else if (falhas.length > 0) {
      // Turnos completos, mas a sessao nao fechou (encerrada_em nulo).
      console.error(`--gravar: ${gravados} turnos gravados, mas houve falha ao ${falhas.join(", ")} (sessao ${idSessao})`);
      process.exitCode = 1;
    } else {
      console.log(`--gravar: ${gravados} turnos na sessao ${idSessao}`);
    }
  };
}

let resultados;
// Se o roteador lancar no meio, a sessao ainda fecha e a contagem sai antes
// do erro, que segue e encerra o processo com codigo diferente de zero.
try {
  resultados = await medirCasos(roteador, casos, {
    antes: (caso) => {
      const crono = banco ? new banco.Cronometro(`${caso.id}`) : null;
      crono?.marcar(banco.Marco.COMANDO_RECONHECIDO);
      return crono;
    },
    depois: async (caso, i, r, crono) => {
      crono?.marcar(banco.Marco.ROTEADOR_DECIDIU);
      crono?.marcar(banco.Marco.DOMINIO_RESPONDEU);

      if (banco) {
        // Aguardado turno a turno: numa ferramenta de linha de comando a latencia
        // nao importa, a completude sim. Fica depois do `ms`, entao nao o altera.
        // Sem memoria aqui: cada pergunta do gabarito e independente, e a
        // pendencia so e registrada como aberta, nunca tomada.
        await banco.gravador.gravarTurno(banco.linhaDoTurno({
          idSessao: banco.idSessao, origem: "gabarito", seq: i + 1, pergunta: caso.pergunta,
          confianca_asr: null, idTurnoApp: null, crono, erro: null,
          saida: {
            resultado: r, seq: i + 1, pergunta_combinada: null,
            abriu_pendencia: !!r.resposta?.pendencia, fechou_pendencia: false,
          },
          idPerguntaGabarito: caso.id, commit: banco.commit,
        }));
      }
    },
  });
} catch (e) {
  if (banco) await banco.finalizar(casos.length);
  throw e;
}

const linha = (rot, m) => m ? `${String(rot).padEnd(28)} ${String(m.acertos).padStart(3)}/${String(m.total).padEnd(3)}  ${String(m.pct).padStart(3)}%` : null;

// Os agregados, inclusive o roteamento sem a fatia conect2ai e o porque dele,
// moram em medicao.mjs, para a ablacao medir com a mesma conta.
const ag = agregar(resultados);

console.log(`\nLINHA DE BASE LEXICAL, sem LLM e sem embeddings | roteador: ${estrategia}`);
console.log(`conjunto ${CONJUNTO.toUpperCase()}: ${resultados.length} de ${TODOS.length} perguntas`);
if (CONJUNTO === "reserva") {
  console.log("ATENCAO: a reserva se mede em marco, no maximo uma vez por marco.");
}
console.log("");
console.log(linha("roteamento geral", ag.roteamento));
console.log(linha("  sem a fatia conect2ai", ag.semConect2ai));
console.log(linha("  simbolos", ag.simbolos));
console.log(linha("  manual", ag.manual));
console.log(linha("  fora de escopo", ag.recusa));
console.log(linha("simbolo correto", ag.simbolo));
console.log(linha("pagina citada exata", ag.paginaExata));
console.log(linha("pagina citada +-2", ag.paginaPerto));

console.log(`\nlatencia do roteador  mediana ${ag.latencia.mediana} ms  p95 ${ag.latencia.p95} ms`);
console.log(`estabilidade de fraseado  ${ag.estabilidade.acertos}/${ag.estabilidade.total} grupos com as 3 formulacoes concordando`);

console.log(`\nFALHAS`);
for (const { r, quais } of falhas(resultados)) {
  console.log(`  ${r.id} "${r.pergunta.slice(0, 58)}"\n        ${quais}`);
}

const cab = Object.keys(resultados[0]);
await writeFile(u(`../dados/resultado-gabarito${CONJUNTO === "dev" ? "" : "-" + CONJUNTO}.csv`),
  [cab.join(","), ...resultados.map((r) => cab.map((c) => {
    const s = String(r[c] ?? "");
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }).join(","))].join("\n") + "\n", "utf8");
console.log(`\ndetalhe por pergunta em dados/resultado-gabarito${CONJUNTO === "dev" ? "" : "-" + CONJUNTO}.csv`);

if (banco) await banco.finalizar(resultados.length);
