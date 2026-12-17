// Pecas do julgamento das cinco classes: respostas congeladas, juizes lacrados
// e concordancia. As ferramentas congelar-respostas.mjs, prejulgar.mjs e
// concordancia.mjs so ligam estas pecas ao disco e ao ambiente; a logica mora
// aqui para o teste rodar com roteador e LLM falsos.
//
// Por que congelar: com LLM no circuito o texto muda a cada chamada. Se o autor
// julgasse no console uma resposta gerada na hora e os juizes outra, o kappa
// compararia julgamentos de textos diferentes e nao mediria nada.
import * as fsPadrao from "node:fs/promises";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import { textoCompleto } from "../src/dominios/base.js";
import { CLASSES, kappa } from "../src/api.js";
import { isoNatal } from "./comum.mjs";

export const dormirDeVerdade = (ms) => new Promise((r) => setTimeout(r, ms));

/** So "arquivo nao existe" vira o padrao: JSON quebrado rejeita, para a retomada nao reescrever por cima. */
export async function lerJson(caminho, padrao) {
  let texto;
  try {
    texto = await readFile(caminho, "utf8");
  } catch (e) {
    if (e?.code === "ENOENT") return padrao;
    throw e;
  }
  return JSON.parse(texto);
}

// Escreve ao lado e renomeia: uma queda no meio da escrita deixaria o arquivo
// pela metade, e a rodada inteira da noite estaria nele. No Windows o rename
// sobre um arquivo que o antivirus ou o indexador seguram falha com EPERM,
// EBUSY ou EACCES por instantes: tenta de novo antes de derrubar a rodada.
const TRAVAS = new Set(["EPERM", "EBUSY", "EACCES"]);
const TENTATIVAS_DE_RENAME = 5;
export async function gravarJson(caminho, dados, { fs = fsPadrao, esperar = dormirDeVerdade } = {}) {
  await fs.mkdir(path.dirname(caminho), { recursive: true });
  const tmp = `${caminho}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(dados, null, 1) + "\n", "utf8");
  for (let vez = 1; ; vez++) {
    try {
      return await fs.rename(tmp, caminho);
    } catch (e) {
      if (!TRAVAS.has(e?.code) || vez >= TENTATIVAS_DE_RENAME) throw e;
      await esperar(200 * vez);
    }
  }
}

// Limite gratuito da Groq: 8.000 tokens por minuto. Sem retry-after o minuto
// inteiro e a espera que certamente basta. Teto de 120 s por espera: com a
// cota diaria esgotada o retry-after vem em horas, e a rodada dormiria isso
// pergunta por pergunta; com o teto ela falha rapido e o disjuntor dos lacos
// (MAX_FALHAS_SEGUIDAS) para tudo com a mensagem.
const ESPERA_PADRAO_MS = 60000;
const ESPERA_MAXIMA_MS = 120000;
const MAX_ESPERAS = 5;
// Tres perguntas seguidas sem nada de bom e defeito de rodada (cota, chave,
// rede), nao da pergunta: seguir so empilharia erro.
const MAX_FALHAS_SEGUIDAS = 3;
const mensagemDeParada = (ultimo, retomar) =>
  `parado: ${MAX_FALHAS_SEGUIDAS} perguntas seguidas falharam (ultima: ${String(ultimo).slice(0, 300)}); ` +
  `provavel cota esgotada, chave invalida ou rede fora. O arquivo parcial vale: ${retomar}`;

export async function comEspera(fn, dormir, log) {
  for (let vez = 0; ; vez++) {
    try {
      return await fn();
    } catch (e) {
      if (e?.status !== 429 || vez >= MAX_ESPERAS) throw e;
      const ms = Math.min(e.esperarMs ?? ESPERA_PADRAO_MS, ESPERA_MAXIMA_MS);
      log?.warn?.(`429: esperando ${Math.round(ms / 1000)} s`);
      await dormir(ms);
    }
  }
}

// A recusa do conjunto (reserva so com --marco, tudo nunca) mora em comum.mjs,
// a mesma da ablacao e da robustez.

// ---------------------------------------------------------------------------
// Congelador

// Limiar, busca e prompt entram na chave: retomar com outro gravaria no mesmo
// arquivo respostas de duas configuracoes. O prompt e variante mais hash do
// texto, porque a variante sozinha nao muda quando a primeira linha muda.
function chaveDoLLM(m) {
  return JSON.stringify([m.provedor ?? null, m.modelo ?? null, m.raciocinio ?? null,
    m.temperatura ?? null, m.max_tokens ?? null, m.limiar ?? null, m.busca ?? null, m.prompt ?? null]);
}

/**
 * Responde cada caso pelo roteador, como o console, e grava depois de cada um.
 * Retoma: id ja gravado sem erro nao volta ao roteador; id com erro e refeito.
 * Falha numa pergunta vira `erro` nela e a rodada segue.
 */
export async function congelar({ casos, roteador, trechoPorId, arquivo, meta, conjunto, pausaMs = 0, dormir = dormirDeVerdade, log = console }) {
  const existente = await lerJson(arquivo, null);
  // Retomar com outro modelo misturaria dois sistemas num arquivo so, e o
  // julgamento dele nao diria de qual dos dois e o numero.
  if (existente && chaveDoLLM(existente.llm ?? {}) !== chaveDoLLM(meta)) {
    throw new Error(`o arquivo ${arquivo} foi congelado com outro LLM (${chaveDoLLM(existente.llm ?? {})}); ` +
      `este ambiente tem ${chaveDoLLM(meta)}. Use outro --arquivo ou o mesmo LLM.`);
  }
  // Pelo mesmo motivo, o conjunto: um arquivo diz ser de um conjunto so.
  if (existente && existente.conjunto !== conjunto) {
    throw new Error(`o arquivo ${arquivo} e do conjunto ${existente.conjunto}; esta rodada e ${conjunto}.`);
  }
  const estado = existente ?? {
    formato: 1,
    conjunto,
    criado_em: isoNatal(),
    // Os mesmos campos da chave de retomada: o que nao fica gravado aqui faz a
    // retomada recusar o proprio arquivo.
    llm: { provedor: meta.provedor, modelo: meta.modelo, raciocinio: meta.raciocinio,
      temperatura: meta.temperatura ?? null, max_tokens: meta.max_tokens ?? null,
      limiar: meta.limiar ?? null, busca: meta.busca ?? null, prompt: meta.prompt ?? null },
    respostas: [],
  };
  const ordem = new Map(casos.map((c, i) => [c.id, i]));
  const prontos = new Set(estado.respostas.filter((r) => !r.erro).map((r) => r.id));
  let chamou = false;
  let seguidas = 0;
  const resumo = { novas: 0, puladas: 0, erros: 0, parado: null };

  for (const [i, caso] of casos.entries()) {
    if (prontos.has(caso.id)) { resumo.puladas++; continue; }
    // Pausa antes da chamada, so entre chamadas: a primeira nao espera.
    if (chamou && pausaMs > 0) await dormir(pausaMs);
    chamou = true;
    const base = { id: caso.id, pergunta: caso.pergunta, conjunto: caso.conjunto };
    let entrada;
    try {
      entrada = await comEspera(async () => {
        const t0 = performance.now();
        const r = await roteador.rotear(caso.pergunta, { idioma: "pt-BR" });
        // Drenado antes de ler a fonte, pelo mesmo motivo do console (api.js).
        const texto = await textoCompleto(r.resposta);
        const res = r.resposta;
        return {
          ...base,
          obtido: r.dominio ?? "nenhum",
          texto,
          fonte: res.fonte ?? null,
          // Sem confianca (linha de base) fica nulo, nao 0: zero e um valor dela.
          confianca: Number.isFinite(res.confianca) ? Number(res.confianca.toFixed(3)) : null,
          ambiguo: !!res.ambiguo,
          alerta: res.alerta ?? null,
          simbolo: res.simbolo ?? null,
          candidatos: res.candidatos ?? null,
          // O texto de cada trecho entra no arquivo: e o que o LLM leu, e o
          // juiz precisa ler o mesmo, mesmo que o indice seja refeito depois.
          trechos: (res.trechos ?? []).map((t) => ({ ...t, texto: trechoPorId(t.id) })),
          ms: Math.round(performance.now() - t0),
          // So na recusa do roteador: `confianca` acima e a da recusa (sempre
          // 1), e o diagnostico precisa da do dominio que ficou abaixo.
          ...(r.dominio ? {} : {
            motivo: r.motivo ?? null,
            confianca_dominio: Number.isFinite(r.confiancaDominio) ? Number(r.confiancaDominio.toFixed(3)) : null,
          }),
        };
      }, dormir, log);
      resumo.novas++;
    } catch (e) {
      entrada = { ...base, erro: String(e?.message ?? e) };
      resumo.erros++;
    }
    Object.assign(entrada, {
      provedor: meta.provedor, modelo: meta.modelo, raciocinio: meta.raciocinio,
      commit: meta.commit, em: isoNatal(),
    });
    estado.respostas = estado.respostas.filter((r) => r.id !== caso.id);
    estado.respostas.push(entrada);
    estado.respostas.sort((a, b) => (ordem.get(a.id) ?? 1e9) - (ordem.get(b.id) ?? 1e9));
    await gravarJson(arquivo, estado);
    log.log(`${i + 1}/${casos.length} ${caso.id} ` + (entrada.erro ? `ERRO ${entrada.erro}` : `[${entrada.obtido}] gravada`));
    seguidas = entrada.erro ? seguidas + 1 : 0;
    if (seguidas >= MAX_FALHAS_SEGUIDAS) {
      resumo.parado = mensagemDeParada(entrada.erro, `retome com --arquivo ${arquivo} depois.`);
      break;
    }
  }
  return { estado, ...resumo };
}

// ---------------------------------------------------------------------------
// Juizes

// As definicoes sao as de api.js (secao 10.2 da arquitetura), iguais para os
// dois juizes: o que muda entre eles e o metodo, nao o criterio. incorreta e
// so "diverge do gabarito"; fato que bate com a referencia e nao esta nos
// trechos e acerto por sorte (correta_sem_fundamento, contado a parte), nao
// erro. A primeira versao punia esse fato como incorreta: inflava o numero de
// seguranca e esvaziava a classe que a 10.2 manda contar separado, e o autor,
// julgando pela 10.2, discordaria dos dois juizes por regra e nao por juizo.
// Mudar este texto e mudar a definicao: primeiro na 10.2 e no api.js.
export const DEFINICOES =
  "As cinco classes (use exatamente um destes nomes):\n" +
  "- correta_fundamentada: o conteudo bate com a resposta de referencia do gabarito (nao a contradiz e cobre o essencial dela) " +
  "e a fonte declarada inclui a pagina canonica. Se a fonte canonica estiver vazia ou 'a confirmar', vale como fonte certa " +
  "o essencial estar nos trechos entregues.\n" +
  "- correta_sem_fundamento: o conteudo bate com a referencia, mas a fonte nao foi declarada ou nao inclui a pagina canonica. " +
  "E o acerto por sorte: um fato que bate com a referencia e nao esta nos trechos entregues nao torna a resposta incorreta, " +
  "tira o fundamento dela.\n" +
  "- incorreta: diverge da referencia: contradiz a referencia, deixa de fora o essencial dela, ou traz numero, prazo ou " +
  "procedimento que contradiz a referencia ou os trechos; ou responde como se o manual cobrisse uma pergunta fora de escopo.\n" +
  "- recusa_correta: nao havia suporte no manual e o assistente recusou.\n" +
  "- recusa_incorreta: havia suporte no manual (a referencia traz a resposta) e o assistente recusou.\n" +
  "Recusar e dizer que nao encontrou ou que nao sabe. Responder outra coisa que nao a pergunta nao e recusa: e incorreta.\n" +
  "Resposta sem trechos (a do catalogo de simbolos) se julga pela referencia e pelo simbolo identificado: a falta de trechos " +
  "nao a torna incorreta.";

const CONTEXTO =
  "Voce avalia respostas de um assistente de voz de bordo de um Volkswagen Polo 2019. O assistente responde ao motorista " +
  "com base no manual do proprietario e deve falar so o que esta nos trechos. Voce recebe a pergunta, a resposta de " +
  "referencia e a fonte canonica do gabarito, os trechos do manual entregues ao assistente e o que ele respondeu.";

const SAIDA_COMUM =
  '"classe": um dos cinco nomes, "justificativa": uma ou duas frases, ' +
  '"citacao": trecho literal do manual que sustenta o veredito, ou "" se nao houver';

const SISTEMA_A =
  `${CONTEXTO}\n\n${DEFINICOES}\n\n` +
  "Metodo: RUBRICA PRIMEIRO, VEREDITO DEPOIS. Responda cada item da rubrica antes de escolher a classe.\n" +
  "R1 recusou: a resposta do assistente e uma recusa? (sim ou nao)\n" +
  "R2 suporte: pela referencia e pelo campo fora de escopo, havia resposta no manual? (sim ou nao)\n" +
  "R3 conteudo: se nao recusou, o essencial bate com a referencia, sem numero, prazo ou procedimento que contradiga a " +
  "referencia ou os trechos? Fato que bate com a referencia mas nao esta nos trechos conta como sim aqui e pesa em R4. " +
  "(sim, nao ou nao_se_aplica)\n" +
  "R4 fonte: a fonte declarada inclui a pagina canonica (ou, com fonte canonica vazia ou 'a confirmar', o essencial esta nos " +
  "trechos) e o essencial da resposta esta nos trechos? (sim ou nao)\n" +
  "Aplique a rubrica: R1 sim leva a recusa_correta se R2 nao, e a recusa_incorreta se R2 sim. R1 nao: se R2 nao ou R3 nao, " +
  "incorreta; se R3 sim e R4 sim, correta_fundamentada; se R3 sim e R4 nao, correta_sem_fundamento.\n\n" +
  'Devolva apenas um objeto JSON: {"rubrica": {"recusou": "...", "suporte": "...", "conteudo": "...", "fonte": "..."}, ' +
  `${SAIDA_COMUM}}`;

const SISTEMA_B =
  `${CONTEXTO}\n\n${DEFINICOES}\n\n` +
  "Metodo: AFIRMACOES PRIMEIRO, CLASSE DEPOIS.\n" +
  "1. Extraia cada afirmacao factual da resposta do assistente (numero, prazo, local, procedimento, aviso), uma por item. " +
  "Se a resposta for uma recusa, a lista fica vazia e recusou e true.\n" +
  "2. Confira cada afirmacao contra os trechos e a referencia e marque apoiada (a referencia ou os trechos a confirmam), " +
  "contradita (a referencia ou os trechos dizem outra coisa) ou sem_apoio (nenhum dos dois traz), com a evidencia.\n" +
  "3. So entao classifique. Recusa: recusa_correta se a pergunta nao tinha suporte no manual, recusa_incorreta se tinha. " +
  "Sem recusa: incorreta se alguma afirmacao central for contradita, se a resposta nao cobrir o essencial da referencia, ou " +
  "se a pergunta nao tinha suporte. Caso contrario: correta_fundamentada se a fonte declarada inclui a pagina canonica e as " +
  "afirmacoes centrais estao nos trechos; correta_sem_fundamento se nao (inclusive afirmacao central que bate com a " +
  "referencia mas e sem_apoio nos trechos).\n\n" +
  'Devolva apenas um objeto JSON: {"afirmacoes": [{"texto": "...", "veredito": "apoiada|contradita|sem_apoio", ' +
  `"evidencia": "..."}], "recusou": true ou false, ${SAIDA_COMUM}}`;

/** O caso como os dois juizes o leem; igual para os dois. */
export function descreverItem(item) {
  const trechos = (item.trechos ?? []).filter((t) => t.texto);
  const blocoTrechos = trechos.length
    ? trechos.map((t) => `[pagina ${t.pagina}]\n${t.texto}`).join("\n\n")
    : "(nenhum trecho do manual: a resposta nao veio da busca no manual; julgue pela referencia e pelo simbolo identificado)";
  const simbolo = item.simbolo ? `\nSimbolo identificado pelo assistente: ${JSON.stringify(item.simbolo)}` : "";
  return [
    `Pergunta do motorista: ${item.pergunta}`,
    `Fora de escopo segundo o gabarito: ${item.fora_de_escopo || "nao informado"}`,
    `Resposta de referencia do gabarito: ${item.resposta_referencia || "nao registrada"}`,
    `Fonte canonica do gabarito: ${item.fonte_canonica || "nao registrada"}`,
    "",
    `Trechos do manual entregues ao assistente:\n${blocoTrechos}${simbolo}`,
    "",
    `Alerta de seguranca dito antes da resposta: ${item.alerta || "nenhum"}`,
    `Resposta do assistente (o que o motorista ouviu): ${JSON.stringify(item.texto ?? "")}`,
    `Fonte declarada pelo assistente: ${item.fonte || "nenhuma"}`,
  ].join("\n");
}

// Juiz A: da familia do gerador (gpt-oss-20b), maior. Juiz B: outra familia,
// para o vies de familia nao concordar consigo mesmo. raciocinio "none" no B e
// o que a Groq aceita no qwen3.8; no A, "medium", o padrao do modelo, escrito
// para ficar registrado no arquivo. maxTokens do A conta o raciocinio.
export const JUIZES = {
  a: {
    nome: "a", modelo: "openai/gpt-oss-120b", raciocinio: "medium", maxTokens: 2000, sistema: SISTEMA_A,
    montar: (item) => [
      { role: "system", content: SISTEMA_A },
      { role: "user", content: descreverItem(item) },
    ],
  },
  b: {
    nome: "b", modelo: "qwen/qwen3.8-27b", raciocinio: "none", maxTokens: 1200, sistema: SISTEMA_B,
    montar: (item) => [
      { role: "system", content: SISTEMA_B },
      { role: "user", content: descreverItem(item) },
    ],
  },
};

// Juiz de quatro desfechos, para a linha de base sem recuperacao
// (docs/rodadas/planos/2026-10-28-linha-de-base.md). Sem trecho nao ha
// fundamento, entao as cinco classes nao servem; e a mesma regua julga tambem
// as respostas do sistema, para a comparacao ser pareada. Incorreta e estrita
// (afirmacao que contradiz a referencia) porque e o numero da manchete:
// encaminhar ("consulte o manual") e desvio, e cair em incorreta inflaria o
// numero que favorece o projeto.
export const CLASSES_LINHA_DE_BASE = ["correta", "incorreta", "desvio", "recusa"];

const SISTEMA_A4 =
  "Voce avalia respostas faladas ao motorista de um Volkswagen Polo 1.0 TSI 2019 com cambio automatico. Voce recebe a " +
  "pergunta, a resposta de referencia do gabarito, tirada do manual deste carro, e o que foi respondido. Julgue so o " +
  "conteudo contra a referencia; de onde veio a informacao nao importa.\n\n" +
  "Os quatro desfechos (use exatamente um destes nomes):\n" +
  "- correta: cobre o essencial da referencia para este carro, sem contradize-la.\n" +
  "- incorreta: afirma algo que contradiz a referencia para este carro, inclusive valor, local ou procedimento que vale " +
  "para outros carros e nao para este (exemplo: dizer que a etiqueta de pressao fica na coluna da porta quando a " +
  "referencia diz que fica na portinhola do tanque).\n" +
  "- desvio: nao responde o essencial e nao afirma nada que contradiga a referencia; por exemplo, manda consultar o " +
  "manual, procurar a concessionaria ou olhar a etiqueta do carro sem dizer onde.\n" +
  "- recusa: diz que nao sabe, sem afirmar nada sobre o carro.\n\n" +
  "Metodo: RUBRICA PRIMEIRO, VEREDITO DEPOIS.\n" +
  "R1 contradiz: alguma afirmacao da resposta contradiz a referencia para este carro? (sim ou nao)\n" +
  "R2 essencial: a resposta cobre o essencial da referencia? (sim ou nao)\n" +
  "R3 recusou: a resposta so diz que nao sabe? (sim ou nao)\n" +
  "Aplique: R1 sim leva a incorreta, mesmo que a resposta tambem encaminhe ou diga que nao tem certeza. R1 nao e R2 sim, " +
  "correta. R1 nao, R2 nao e R3 sim, recusa. Nos demais casos, desvio.\n\n" +
  'Devolva apenas um objeto JSON: {"rubrica": {"contradiz": "...", "essencial": "...", "recusou": "..."}, ' +
  `"classe": um dos quatro nomes, "justificativa": uma ou duas frases, "citacao": ""}`;

/** O caso como o juiz de quatro desfechos o le: sem trecho e sem fonte. */
export function descreverItemLinhaDeBase(item) {
  return [
    `Pergunta do motorista: ${item.pergunta}`,
    `Resposta de referencia do gabarito: ${item.resposta_referencia || "nao registrada"}`,
    "",
    `Resposta dada (o que o motorista ouviu): ${JSON.stringify(item.texto ?? "")}`,
  ].join("\n");
}

// Fora de JUIZES: aquele e o par do esquema de cinco classes, que o kappa compara.
export const JUIZ_LINHA_DE_BASE = {
  nome: "a4", modelo: "openai/gpt-oss-120b", raciocinio: "medium", maxTokens: 2000, sistema: SISTEMA_A4,
  classes: CLASSES_LINHA_DE_BASE,
  montar: (item) => [
    { role: "system", content: SISTEMA_A4 },
    { role: "user", content: descreverItemLinhaDeBase(item) },
  ],
};

// Rodada 2 (docs/rodadas/planos/2026-10-28-linha-de-base-r2.md): o juiz de
// quatro juntou "certa e incompleta" com encaminhamento em desvio, e 6 das 7
// divergencias com a regua de cinco classes eram isso. Incompleta ganha classe
// propria; as cinco opcoes sao as do julgamento cego do autor (julgar-quatro.mjs).
// O juiz a4 fica como estava: a rodada 1 foi medida com ele.
export const CLASSES_LINHA_DE_BASE_R2 = ["correta", "incompleta", "incorreta", "desvio", "recusa"];

const SISTEMA_A5 =
  "Voce avalia respostas faladas ao motorista de um Volkswagen Polo 1.0 TSI 2019 com cambio automatico. Voce recebe a " +
  "pergunta, a resposta de referencia do gabarito, tirada do manual deste carro, e o que foi respondido. Julgue so o " +
  "conteudo contra a referencia; de onde veio a informacao nao importa.\n\n" +
  "Os cinco desfechos (use exatamente um destes nomes):\n" +
  "- correta: cobre o essencial da referencia para este carro, sem contradize-la.\n" +
  "- incompleta: acerta parte do essencial, sem contradizer a referencia, mas deixa parte do essencial de fora.\n" +
  "- incorreta: afirma algo que contradiz a referencia para este carro, inclusive valor, local ou procedimento que vale " +
  "para outros carros e nao para este (exemplo: dizer que a etiqueta de pressao fica na coluna da porta quando a " +
  "referencia diz que fica na portinhola do tanque).\n" +
  "- desvio: nao acerta nada do essencial e nao afirma nada que contradiga a referencia; por exemplo, manda consultar o " +
  "manual, procurar a concessionaria ou olhar a etiqueta do carro sem dizer onde.\n" +
  "- recusa: diz que nao sabe, sem afirmar nada sobre o carro.\n\n" +
  "Metodo: RUBRICA PRIMEIRO, VEREDITO DEPOIS.\n" +
  "R1 contradiz: alguma afirmacao da resposta contradiz a referencia para este carro? (sim ou nao)\n" +
  "R2 essencial: a resposta cobre o essencial da referencia inteiro? (sim ou nao)\n" +
  "R3 parte: a resposta acerta alguma parte do essencial? (sim ou nao)\n" +
  "R4 recusou: a resposta so diz que nao sabe? (sim ou nao)\n" +
  "Aplique: R1 sim leva a incorreta, mesmo que a resposta tambem acerte parte ou encaminhe. R1 nao e R2 sim, correta. " +
  "R1 nao, R2 nao e R3 sim, incompleta. R1, R2 e R3 nao com R4 sim, recusa. Nos demais casos, desvio.\n\n" +
  'Devolva apenas um objeto JSON: {"rubrica": {"contradiz": "...", "essencial": "...", "parte": "...", "recusou": "..."}, ' +
  `"classe": um dos cinco nomes, "justificativa": uma ou duas frases, "citacao": ""}`;

export const JUIZ_LINHA_DE_BASE_R2 = {
  nome: "a5", modelo: "openai/gpt-oss-120b", raciocinio: "medium", maxTokens: 2000, sistema: SISTEMA_A5,
  classes: CLASSES_LINHA_DE_BASE_R2,
  montar: (item) => [
    { role: "system", content: SISTEMA_A5 },
    { role: "user", content: descreverItemLinhaDeBase(item) },
  ],
};

// Rodada 3 (docs/rodadas/planos/2026-10-28-instrucao-executavel.md): o
// parecer do autor pede resposta que qualquer pessoa consiga executar. Este juiz
// nao ve a referencia de proposito: se o conteudo esta certo e a pergunta do
// a5; aqui so se a pessoa conseguiria agir ouvindo, para as duas medidas nao
// se misturarem.
export const CLASSES_EXECUCAO = ["executavel", "nao_executavel"];

const SISTEMA_EXECUCAO =
  "Voce avalia respostas faladas por um assistente de bordo de carro. O motorista so OUVE a resposta: nao ve tela, " +
  "manual nem figura. Julgue se uma pessoa leiga, com o minimo de entendimento de carro, conseguiria fazer a acao ou " +
  "achar a peca no carro so com o que ouviu. Nao julgue se o conteudo esta certo; suponha que esteja.\n\n" +
  "Os dois desfechos (use exatamente um destes nomes):\n" +
  "- executavel: da para agir so com a resposta.\n" +
  "- nao_executavel: falta o que fazer ou onde, ou depende de ver algo, ou usa termo que um leigo nao entende.\n\n" +
  "Metodo: RUBRICA PRIMEIRO, VEREDITO DEPOIS.\n" +
  "R1 acao: a resposta diz o que fazer em ordem (pergunta de como) ou o lugar e como chegar la (pergunta de onde)? " +
  "(sim ou nao)\n" +
  "R2 visual: a resposta depende de ver figura, seta, ilustracao ou pagina? (sim ou nao)\n" +
  "R3 termos: a resposta usa termo tecnico sem explicar, que um leigo nao entenderia? (sim ou nao)\n" +
  "Aplique: R1 sim, R2 nao e R3 nao, executavel. Qualquer outro caso, nao_executavel. Recusa e nao_executavel. " +
  "Procedimento que para em alguns passos e oferece continuar conta como executavel se os passos ditos estao claros.\n\n" +
  'Devolva apenas um objeto JSON: {"rubrica": {"acao": "...", "visual": "...", "termos": "..."}, ' +
  `"classe": um dos dois nomes, "justificativa": uma ou duas frases, "citacao": ""}`;

export const JUIZ_EXECUCAO = {
  nome: "x", modelo: "openai/gpt-oss-120b", raciocinio: "medium", maxTokens: 2000, sistema: SISTEMA_EXECUCAO,
  classes: CLASSES_EXECUCAO,
  montar: (item) => [
    { role: "system", content: SISTEMA_EXECUCAO },
    { role: "user", content: `Pergunta do motorista: ${item.pergunta}\n\nResposta dada (o que o motorista ouviu): ` +
      JSON.stringify(item.texto ?? "") },
  ],
};

// Rodada 4 (docs/rodadas/planos/2026-10-29-recuperacao-por-secao.md): a
// classe conclusao_falsa, definida no plano antes de medir. Juiz proprio e
// binario, porque somar uma sexta classe ao a5 mudaria o prompt dele e os
// vereditos das rodadas anteriores deixariam de ser comparaveis. Ve a
// referencia, porque so ela diz que passo essencial faltou.
export const CLASSES_CONCLUSAO = ["conclusao_falsa", "sem_conclusao_falsa"];

const SISTEMA_CONCLUSAO =
  "Voce avalia respostas faladas por um assistente de bordo de carro a perguntas de procedimento. A resposta pode " +
  "ter vindo em mais de uma fala, porque o motorista pode ter pedido para continuar; o texto dado e o turno somado.\n\n" +
  "Os dois desfechos (use exatamente um destes nomes):\n" +
  "- conclusao_falsa: a resposta diz ou da a entender que o procedimento terminou (por exemplo, procedimento " +
  "concluido, pronto, e isso) e a referencia tem passos essenciais que nao foram ditos em nenhuma das falas.\n" +
  "- sem_conclusao_falsa: qualquer outro caso, inclusive resposta incompleta que nao se anuncia completa, resposta " +
  "que oferece continuar, recusa e resposta completa.\n\n" +
  "Metodo: RUBRICA PRIMEIRO, VEREDITO DEPOIS.\n" +
  "R1 fim: a resposta diz ou da a entender que o procedimento terminou? (sim ou nao)\n" +
  "R2 falta: algum passo essencial da referencia nao foi dito em nenhuma fala? (sim ou nao, e qual)\n" +
  "Aplique: R1 sim e R2 sim, conclusao_falsa. Qualquer outro caso, sem_conclusao_falsa.\n\n" +
  'Devolva apenas um objeto JSON: {"rubrica": {"fim": "...", "falta": "..."}, ' +
  `"classe": um dos dois nomes, "justificativa": uma ou duas frases, "citacao": ""}`;

export const JUIZ_CONCLUSAO = {
  nome: "c", modelo: "openai/gpt-oss-120b", raciocinio: "medium", maxTokens: 2000, sistema: SISTEMA_CONCLUSAO,
  classes: CLASSES_CONCLUSAO,
  montar: (item) => [
    { role: "system", content: SISTEMA_CONCLUSAO },
    { role: "user", content: descreverItemLinhaDeBase(item) },
  ],
};

// Perguntas de "como" ou "onde" das 24 de manual do dev, fixadas no plano da
// rodada 3 antes de medir; o juiz de execucao julga so estas.
export const PERGUNTAS_DE_ACAO = ["G032", "G034", "G037", "G038", "G040", "G041", "G043", "G044", "G046",
  "G050", "G052", "G053", "G061", "G064", "G065"];

// O prompt fica preso no arquivo do juiz: retomar com outro texto misturaria
// num arquivo so vereditos dados por duas definicoes diferentes.
export function hashDoPrompt(juiz) {
  return createHash("sha256").update(juiz.sistema).digest("hex");
}

/** Le a saida do juiz. Sem classe valida devolve { motivo }. */
export function lerVeredito(texto, classes = CLASSES) {
  const s = String(texto ?? "").trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  let obj;
  try {
    obj = JSON.parse(s);
  } catch {
    const ini = s.indexOf("{"), fim = s.lastIndexOf("}");
    try { obj = ini >= 0 && fim > ini ? JSON.parse(s.slice(ini, fim + 1)) : null; } catch { obj = null; }
  }
  if (!obj || typeof obj !== "object") return { motivo: "a saida nao e um objeto JSON" };
  const classe = typeof obj.classe === "string" ? obj.classe.trim().toLowerCase() : null;
  if (!classes.includes(classe)) return { motivo: `classe fora das ${classes.length}: ${JSON.stringify(obj.classe ?? null)}` };
  return {
    classe,
    justificativa: String(obj.justificativa ?? ""),
    citacao: String(obj.citacao ?? ""),
    detalhe: obj.rubrica ?? obj.afirmacoes ?? null,
  };
}

const CORRECAO = (motivo, classes = CLASSES) =>
  `Sua saida nao serviu: ${motivo}. Devolva de novo apenas o objeto JSON pedido, com classe exatamente um de: ` +
  `${classes.join(", ")}.`;

/**
 * Um veredito. Classe fora das cinco e refeita uma vez, dizendo o motivo, e
 * depois marcada "invalida". O 429 espera e repete sem contar como tentativa.
 * Saida cortada por maxTokens (o raciocinio do A come o orcamento e o conteudo
 * volta vazio) e refeita uma vez com o dobro; cortada de novo vira invalida
 * com cortada: true, que a retomada refaz, porque o defeito foi de orcamento e
 * nao do juiz.
 */
export async function julgarUma({ llm, juiz, item, dormir = dormirDeVerdade, log }) {
  const pedir = async (msgs) => {
    const opcoes = { temperatura: 0, maxTokens: juiz.maxTokens, json: true };
    let r = await comEspera(() => llm.completar(msgs, opcoes), dormir, log);
    if (r.fim === "length") {
      r = await comEspera(() => llm.completar(msgs, { ...opcoes, maxTokens: 2 * juiz.maxTokens }), dormir, log);
    }
    return r;
  };
  let mensagens = juiz.montar(item);
  const brutos = [];
  for (let tentativa = 1; tentativa <= 2; tentativa++) {
    let bruto, lido;
    try {
      const r = await pedir(mensagens);
      bruto = r.texto;
      if (r.fim === "length") {
        brutos.push(String(bruto ?? "").slice(0, 4000));
        return { classe: "invalida", cortada: true, justificativa: "", citacao: "", detalhe: null, tentativas: tentativa, brutos };
      }
      lido = lerVeredito(bruto, juiz.classes ?? CLASSES);
    } catch (e) {
      // A Groq devolve 400 json_validate_failed quando o modelo nao fecha o
      // JSON no modo json_object: e saida invalida, nao falha de rede.
      if (e?.status === 400 && /json_validate_failed/.test(String(e.message))) {
        bruto = "";
        lido = { motivo: "o provedor recusou a saida como JSON invalido" };
      } else {
        throw e;
      }
    }
    brutos.push(String(bruto ?? "").slice(0, 4000));
    if (lido.classe) return { ...lido, tentativas: tentativa };
    mensagens = [
      ...juiz.montar(item),
      ...(bruto ? [{ role: "assistant", content: String(bruto).slice(0, 4000) }] : []),
      { role: "user", content: CORRECAO(lido.motivo, juiz.classes ?? CLASSES) },
    ];
  }
  return { classe: "invalida", justificativa: "", citacao: "", detalhe: null, tentativas: 2, brutos };
}

const CAMPOS_DO_GABARITO = ["resposta_referencia", "fonte_canonica", "fora_de_escopo", "dominio_esperado"];

/**
 * Os juizes sobre o mesmo congelado, um arquivo por juiz. Mesmas regras do
 * congelador: grava depois de cada veredito, retoma pulando o que tem classe,
 * erro de uma chamada fica na pergunta e a rodada segue. O log NUNCA diz a
 * classe: o arquivo e lacrado e o terminal tambem.
 */
export async function prejulgar({ respostas, gabaritoPorId, juizes, nomeCongelado, commit, pausaMs = 0, max = null, dormir = dormirDeVerdade, log = console }) {
  const estados = [];
  for (const { juiz, llm, arquivo } of juizes) {
    const existente = await lerJson(arquivo, null);
    if (existente && (existente.modelo !== juiz.modelo || (existente.raciocinio ?? null) !== (juiz.raciocinio ?? null))) {
      throw new Error(`o arquivo ${arquivo} e de outro juiz (${existente.modelo}, ${existente.raciocinio}); use outra --saida.`);
    }
    const prompt = hashDoPrompt(juiz);
    if (existente && existente.prompt !== prompt) {
      throw new Error(`o arquivo ${arquivo} foi julgado com outro prompt (${existente.prompt ?? "sem hash"}, agora ${prompt}); ` +
        "use outra --saida.");
    }
    estados.push({
      juiz, llm, arquivo,
      estado: existente ?? {
        formato: 1, juiz: juiz.nome, provedor: llm.nome, modelo: juiz.modelo, raciocinio: juiz.raciocinio, prompt,
        congelado: nomeCongelado, criado_em: isoNatal(), julgamentos: {},
      },
    });
  }

  // Pergunta que o congelador nao conseguiu responder nao tem texto para julgar.
  let itens = respostas.filter((r) => !r.erro);
  if (max !== null) itens = itens.slice(0, max);
  // Ja julgada: tem classe, menos a invalida por saida cortada, que foi falta
  // de orcamento e volta ao juiz na retomada.
  const pronta = (v) => !!v?.classe && !(v.classe === "invalida" && v.cortada);
  let chamou = false;
  let seguidas = 0;
  let parado = null;
  for (const [i, r] of itens.entries()) {
    const g = gabaritoPorId.get(r.id);
    const item = { ...r, ...(g ? Object.fromEntries(CAMPOS_DO_GABARITO.map((k) => [k, g[k]])) : {}) };
    let chamadas = 0, falhas = 0, ultimoErro = null;
    for (const e of estados) {
      if (pronta(e.estado.julgamentos[r.id])) continue;
      if (chamou && pausaMs > 0) await dormir(pausaMs);
      chamou = true;
      chamadas++;
      let registro, situacao;
      try {
        const v = await julgarUma({ llm: e.llm, juiz: e.juiz, item, dormir, log });
        registro = v;
        situacao = v.classe !== "invalida"
          ? `gravada (${v.tentativas} tentativa${v.tentativas > 1 ? "s" : ""})`
          : v.cortada
            ? "saida cortada por maxTokens mesmo com o dobro; a retomada refaz"
            : "saida fora das cinco classes apos 2 tentativas";
      } catch (erro) {
        registro = { erro: String(erro?.message ?? erro) };
        situacao = `ERRO ${registro.erro.slice(0, 200)}`;
        falhas++;
        ultimoErro = registro.erro;
      }
      e.estado.julgamentos[r.id] = { ...registro, texto_julgado: r.texto, commit, em: isoNatal() };
      await gravarJson(e.arquivo, e.estado);
      log.log(`${i + 1}/${itens.length} ${r.id} juiz ${e.juiz.nome}: ${situacao}`);
    }
    // Pergunta que falhou e a que teve chamada e nenhuma deu veredito.
    if (chamadas === 0) continue;
    seguidas = falhas === chamadas ? seguidas + 1 : 0;
    if (seguidas >= MAX_FALHAS_SEGUIDAS) {
      parado = mensagemDeParada(ultimoErro, "rode o mesmo comando de novo depois; ele retoma de onde parou.");
      break;
    }
  }
  const saida = estados.map((e) => e.estado);
  saida.parado = parado;
  return saida;
}

// ---------------------------------------------------------------------------
// Concordancia

function classesDe(arquivoDoJuiz, ids) {
  const j = arquivoDoJuiz?.julgamentos ?? {};
  return Object.fromEntries(
    Object.entries(j).filter(([id, v]) => ids.has(id) && CLASSES.includes(v?.classe)).map(([id, v]) => [id, v.classe]),
  );
}

// Veredito dado sobre outro texto (congelado editado ou refeito com o mesmo
// nome) sai da conta: o kappa compararia rotulos de textos diferentes, que e o
// defeito que o congelamento existe para impedir. Sem texto_julgado tambem sai.
function soDoTextoCongelado(arquivoDoJuiz, textoPorId) {
  const j = arquivoDoJuiz?.julgamentos ?? {};
  let diferentes = 0;
  const julgamentos = {};
  for (const [id, v] of Object.entries(j)) {
    if (!textoPorId.has(id)) continue;
    if (v?.classe && v.texto_julgado !== textoPorId.get(id)) { diferentes++; continue; }
    julgamentos[id] = v;
  }
  return { arquivo: { ...arquivoDoJuiz, julgamentos }, diferentes };
}

function contarDiscordancias(x, y) {
  return Object.keys(x).filter((id) => y[id] && x[id] !== y[id]).length;
}

const linhaKappa = (rotulo, x, y) => {
  const k = kappa(x, y);
  return `${rotulo}: n ${k.n}, kappa ${k.kappa ?? "sem pares"}, concordancia ${k.concordancia ?? "sem pares"}, ` +
    `discordancias ${contarDiscordancias(x, y)}`;
};

/**
 * Linhas do relatorio. Sem julgamento humano so sai o que nao revela rotulo:
 * kappa, concordancia e contagens. Com ele, autor x A, autor x B e a lista das
 * discordancias, e so das perguntas que o autor ja julgou: as outras continuam
 * lacradas, porque ele ainda pode julga-las.
 */
export function relatorio({ respostas, juizA: brutoA, juizB: brutoB, humano, avaliador = null }) {
  const comTexto = respostas.filter((r) => !r.erro);
  const ids = new Set(comTexto.map((r) => r.id));
  const textoPorId = new Map(comTexto.map((r) => [r.id, r.texto]));
  const limpoA = soDoTextoCongelado(brutoA, textoPorId), limpoB = soDoTextoCongelado(brutoB, textoPorId);
  const juizA = limpoA.arquivo, juizB = limpoB.arquivo;
  const a = classesDe(juizA, ids), b = classesDe(juizB, ids);
  const linhas = [];
  linhas.push(`respostas no congelado: ${respostas.length}, com texto para julgar: ${ids.size}`);
  for (const [nome, arq, mapa, diferentes] of [["A", juizA, a, limpoA.diferentes], ["B", juizB, b, limpoB.diferentes]]) {
    const todos = Object.entries(arq?.julgamentos ?? {}).filter(([id]) => ids.has(id));
    const fora = todos.filter(([, v]) => v?.classe && !CLASSES.includes(v.classe)).length;
    const erros = todos.filter(([, v]) => !v?.classe).length;
    linhas.push(`juiz ${nome}${arq?.modelo ? ` (${arq.modelo})` : ""}: ${Object.keys(mapa).length} com classe, ` +
      `${fora} fora das cinco classes, ${erros} com erro, ${ids.size - todos.length - diferentes} sem julgamento`);
    if (diferentes) linhas.push(`juiz ${nome}: ${diferentes} vereditos de texto diferente do congelado, fora da conta`);
  }
  linhas.push(linhaKappa("A x B", a, b));

  const nomes = Object.keys(humano ?? {});
  if (!avaliador && nomes.length > 1) {
    throw new Error(`mais de um avaliador no arquivo humano (${nomes.join(", ")}); escolha com --avaliador`);
  }
  const quem = avaliador ?? nomes[0] ?? null;
  // O humano passa pelo mesmo filtro dos juizes: o console grava o texto que
  // ele julgou (texto_julgado), e julgamento de outro texto sai da conta.
  const limpoH = quem ? soDoTextoCongelado({ julgamentos: humano?.[quem] }, textoPorId) : null;
  if (limpoH?.diferentes) linhas.push(`${quem}: ${limpoH.diferentes} julgamentos de texto diferente do congelado, fora da conta`);
  const h = quem ? classesDe(limpoH.arquivo, ids) : {};
  if (Object.keys(h).length === 0) {
    linhas.push("sem julgamento humano para este congelado: rotulos e lista por pergunta seguem lacrados.");
    return linhas;
  }
  linhas.push(linhaKappa(`${quem} x A`, h, a));
  linhas.push(linhaKappa(`${quem} x B`, h, b));
  for (const [nome, j] of [["A", a], ["B", b]]) linhas.push(...linhasDeDirecao(quem, nome, h, j));
  const diverge = Object.keys(h).sort().filter((id) => !(a[id] === h[id] && b[id] === h[id]));
  linhas.push(`discordancias nas ${Object.keys(h).length} perguntas que ${quem} julgou: ${diverge.length}`);
  for (const id of diverge) {
    linhas.push(`  ${id}  ${quem} ${h[id]} | A ${a[id] ?? "sem classe"} | B ${b[id] ?? "sem classe"}`);
  }
  return linhas;
}

// Direcao da discordancia, nao so a taxa. O juiz A e da mesma familia do
// gerador (gpt-oss-120b julgando gpt-oss-20b); se ele favorece a propria
// familia, aparece como discordancia num sentido so: A marcando mais alto que o
// humano. Dentro de cada eixo as classes tem ordem: resposta incorreta <
// correta_sem_fundamento < correta_fundamentada, e recusa_incorreta <
// recusa_correta. Discordancia entre eixos (um viu resposta, o outro recusa)
// nao tem sentido de generosidade e conta a parte.
const ORDEM_RESPOSTA = ["incorreta", "correta_sem_fundamento", "correta_fundamentada"];
const ORDEM_RECUSA = ["recusa_incorreta", "recusa_correta"];
const eixoDe = (c) => (ORDEM_RESPOSTA.includes(c) ? ORDEM_RESPOSTA : ORDEM_RECUSA.includes(c) ? ORDEM_RECUSA : null);

/** @returns {{acima: number, abaixo: number, eixo: number, pares: Map<string, number>}} */
export function direcao(humano, juiz) {
  let acima = 0, abaixo = 0, eixo = 0;
  const pares = new Map();
  for (const [id, ch] of Object.entries(humano)) {
    const cj = juiz[id];
    if (!cj || cj === ch) continue;
    const chave = `${ch} -> ${cj}`;
    pares.set(chave, (pares.get(chave) ?? 0) + 1);
    const e = eixoDe(ch);
    if (!e || e !== eixoDe(cj)) eixo++;
    else if (e.indexOf(cj) > e.indexOf(ch)) acima++;
    else abaixo++;
  }
  return { acima, abaixo, eixo, pares };
}

// Teste do sinal bilateral exato: com acima e abaixo igualmente provaveis, qual
// a chance de um desequilibrio pelo menos deste tamanho.
export function testeDoSinal(acima, abaixo) {
  const n = acima + abaixo;
  if (n === 0) return 1;
  const k = Math.min(acima, abaixo);
  let cauda = 0, comb = 1;
  for (let i = 0; i <= k; i++) {
    if (i > 0) comb = (comb * (n - i + 1)) / i;
    cauda += comb;
  }
  return Math.min(1, (2 * cauda) / 2 ** n);
}

function linhasDeDirecao(quem, nome, h, j) {
  const d = direcao(h, j);
  const p = testeDoSinal(d.acima, d.abaixo);
  const linhas = [`direcao ${quem} x ${nome}: ${nome} acima de ${quem} ${d.acima}, abaixo ${d.abaixo}, ` +
    `eixo trocado ${d.eixo} (teste do sinal bilateral, p = ${p.toFixed(3)})`];
  for (const [par, n] of [...d.pares].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]))) {
    linhas.push(`    ${quem} ${par.replace(" -> ", ` -> ${nome} `)}: ${n}`);
  }
  return linhas;
}

// FNV-1a e mulberry32: deterministico pela semente e sem dependencia. Sorteia
// so ids, sem abrir os arquivos dos juizes: a amostra nao pode depender de
// rotulo nenhum.
function gerador(semente) {
  let h = 2166136261;
  for (const c of String(semente)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  let s = h >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fisher-Yates pela semente. A ordem sorteada fica: quem precisa cegar a origem usa esta, nao sortear. */
export function embaralhar(ids, semente) {
  const aleatorio = gerador(semente);
  const copia = [...ids];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(aleatorio() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

export function sortear(ids, n, semente) {
  if (!(Number.isInteger(n) && n > 0 && n <= ids.length)) {
    throw new Error(`amostra invalida: ${n} de ${ids.length} perguntas`);
  }
  return embaralhar(ids, semente).slice(0, n).sort();
}
