// Montagem do roteador como o servidor monta, num lugar so. Existe para o
// congelador de respostas (ferramentas/congelar-respostas.mjs) responder com o
// mesmo LLM, os mesmos dominios na mesma ordem e a mesma busca do console: com
// duas copias, uma mudanca no servidor deixaria o arquivo congelado medindo um
// sistema que ja nao existe.

import { config, carregarJson } from "./config.js";
import { criarDominioManual } from "./dominios/manual.js";
import { criarDominioSimbolos } from "./dominios/simbolos.js";
import { criarDominioConect2ai } from "./dominios/conect2ai.js";
import { criarRoteador } from "./dominios/roteador.js";
import { criarLLM } from "./provedores/llm.js";
import { criarProvedorEmbeddings } from "./busca/vetorial.js";
import { criarPorteiro, exemplosPorClasse, pisoPorPercentil } from "./busca/escopo.js";
import { lexicoDe } from "./busca/malOuvido.js";
import { criarCorretorAsr } from "./busca/correcaoAsr.js";
import { readFile } from "node:fs/promises";
import { gunzipSync } from "node:zlib";

export async function carregarDados() {
  return {
    indice: await carregarIndice(config.indiceArquivo),
    catalogo: await carregarJson("../dados/simbolos.json"),
    aparencias: await carregarJson("../dados/aparencia.json"),
    orientacoes: await carregarJson("../dados/orientacao.json"),
    vocabulario: await carregarJson("../dados/vocabulario.json"),
    // Vai junto dos dados para toda ferramenta que monta o roteador medir o
    // mesmo sistema que o servidor, sem cada uma aprender a ligar o porteiro.
    porteiro: await carregarPorteiro(),
  };
}

// O indice do manual nao vai no repositorio publico (o texto e da Volkswagen).
// Sem ele, o ENOENT cru nao dizia o que fazer; o erro passa a dizer.
export async function carregarIndice(arquivo, carregar = carregarJson) {
  try {
    return await carregar(`../dados/${arquivo}`);
  } catch (e) {
    if (e?.code !== "ENOENT") throw e;
    throw new Error(
      `Falta servidor/dados/${arquivo}, o indice do manual. Baixe o manual do Polo 2019 ` +
      `no site da Volkswagen, salve como servidor/dados/manual-polo-2019.pdf e rode ` +
      `"npm run indexar" dentro de servidor/. Depois, "npm start" de novo.`);
  }
}

// Porteiro de escopo: desligado devolve null. Ligado sem o arquivo de vetores
// e erro, e nao aviso: quem pediu PORTEIRO=embeddings nao pode medir, sem
// saber, o sistema sem ele. O provedor e sempre o local, o dos exemplos.
export async function carregarPorteiro(log = console, { carregar = carregarJson, criarProvedor = criarProvedorEmbeddings } = {}) {
  if (config.porteiro.modo !== "embeddings") return null;
  const dados = await carregar(`../dados/${config.porteiro.arquivo}`);
  const exemplos = exemplosPorClasse(dados);
  const piso = config.porteiro.piso === null ? null : pisoPorPercentil(exemplos.dentro, config.porteiro.piso);
  log.log(`porteiro de escopo: ${exemplos.dentro.length} exemplos de dentro, ${exemplos.longe.length} de fora` +
    (piso === null ? ", sem piso" : `, piso ${piso.toFixed(4)} (percentil ${config.porteiro.piso})`));
  return criarPorteiro(exemplos, criarProvedor(config.embeddings.local), { piso });
}

// Vetores sao opcionais: sem eles o sistema roda em busca lexical, que e a
// linha de base e nao depende de servico nenhum. O log so diz "embeddings"
// depois de o provedor ser criado: antes, um provedor que falhava saia como
// ligado e logo em seguida como desligado. `carregar` e `criarProvedor` so
// mudam no teste.
export async function carregarVetorial(log = console, { carregar = carregarJson, criarProvedor = criarProvedorEmbeddings } = {}) {
  if (config.embeddings.provedor === "nenhum") return null;
  try {
    const dados = await carregar(`../dados/${config.vetoresArquivo}`);
    const cfg = config.embeddings[config.embeddings.provedor];
    const vetorial = { dados, provedor: criarProvedor(cfg) };
    log.log(`embeddings: ${config.embeddings.provedor} (${dados.modelo}, ${dados.total} vetores)`);
    return vetorial;
  } catch (e) {
    log.warn(`sem indice vetorial (${e.message}). Rode npm run embutir.`);
    return null;
  }
}

// "nenhum" e escolha, nao falha: sem LLM a pergunta do manual responde com a
// pagina. Qualquer caixa vale, para NENHUM no .env nao virar erro.
// O padrao tambem e nenhum, mas padrao nao e escolha: quem pos groq no .env e
// rodou npm start nao sabe que o servidor nao le o .env (README), e o log
// precisa dizer isso em vez de afirmar uma escolha que ninguem fez.
export function ligarLLM(log = console) {
  if (process.env.LLM_PROVEDOR === undefined) {
    log.log("LLM desligado: LLM_PROVEDOR nao definido, padrao nenhum. O servidor nao le o .env; " +
      "para ligar, defina no shell ou rode node --env-file=.env src/servidor.js. Pergunta do manual responde com a pagina.");
    return null;
  }
  if (String(config.llm.provedor).toLowerCase() === "nenhum") {
    log.log("LLM desligado por escolha (LLM_PROVEDOR=nenhum): pergunta do manual responde com a pagina.");
    return null;
  }
  try {
    const llm = criarLLM();
    log.log(`LLM: ${llm.nome} (${llm.modelo})`);
    return llm;
  } catch (e) {
    log.warn(`LLM desligado: ${e.message}`);
    log.warn("O servidor responde mesmo assim: pergunta do manual responde com a pagina.");
    return null;
  }
}

// Ordem importa: simbolos antes do manual, porque "acendeu uma luz amarela"
// recupera trechos do manual com escore alto mas resposta inutil.
//
// `opcoes` existe para o plano 2026-11-05-interferencia-entre-dominios.md
// comparar bracos com a montagem real; o padrao e o que o servidor monta.
export function montarRoteador({ indice, catalogo, aparencias, orientacoes, vocabulario, porteiro = null }, llm, vetorial,
  { casamentoConect2ai = config.casamentoConect2ai, manualAntesDoConect2ai = config.manualAntesDoConect2ai,
    alertaEmTodos = config.alertaEmTodos, alertaNaRecusa = config.alertaNaRecusa,
    reivindicacao = config.reivindicacao, guardaDeSeguranca = config.guardaDeSeguranca,
    extrativa = config.respostaSemLlm === "extrativa",
    capturaEstrita = config.capturaSimbolos === "estrita",
    capturaCombinada = config.capturaSimbolos === "combinada",
    capturaFormas = config.capturaSimbolos === "formas" } = {}) {
  // As chaves vao sempre explicitas: o dominio, sem elas, leria o config.
  const simbolos = criarDominioSimbolos(catalogo, aparencias, orientacoes, { capturaEstrita, capturaCombinada, capturaFormas });
  const conect2ai = criarDominioConect2ai(undefined, undefined, { casamento: casamentoConect2ai });
  const manual = criarDominioManual(indice, llm, vocabulario, vetorial,
    { vizinhos: config.buscaVizinhos, secao: config.buscaSecao, alertaEmTodos, extrativa, porteiro });
  return criarRoteador(manualAntesDoConect2ai ? [simbolos, manual, conect2ai] : [simbolos, conect2ai, manual],
    "especificidade", { alertaNaRecusa, reivindicacao, guardaDeSeguranca });
}

// Corretor de palavra mal ouvida (src/busca/correcaoAsr.js). O lexico e o
// mesmo do detector do ADR 12: o manual e os quatro arquivos de dados, inteiros.
export async function montarCorretorAsr({ indice, catalogo, aparencias, orientacoes, vocabulario }) {
  const lexico = lexicoDe([
    ...indice.trechos.map((t) => t.texto),
    ...[catalogo, aparencias, orientacoes, vocabulario].map((d) => JSON.stringify(d)),
  ]);
  const bruto = gunzipSync(await readFile(new URL("../dados/dicionario-pt.txt.gz", import.meta.url))).toString("ascii");
  return criarCorretorAsr(lexico, new Set(bruto.split("\n").filter(Boolean)));
}
