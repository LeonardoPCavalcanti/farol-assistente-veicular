// Rotas do console de avaliacao.
//
// Existe porque o cartao A4 tem uma parte que nenhuma metrica automatica
// resolve. Roteamento, recusa, simbolo e pagina sao objetivos e ja sao medidos
// por ferramentas/avaliar.mjs. Mas as cinco classes da secao 10.2 da
// arquitetura exigem alguem lendo a resposta e julgando:
//
//   correta e fundamentada   bate com o gabarito e cita a fonte certa
//   correta sem fundamento   acerta mas nao cita, ou cita fonte errada
//   incorreta                diverge do gabarito
//   recusa correta           nao havia suporte e o assistente recusou
//   recusa incorreta         havia suporte e o assistente recusou
//
// Ninguem classifica 90 respostas num CSV. Por isso o console.
//
// A arquitetura pede dois avaliadores independentes com a divergencia
// reportada, entao o julgamento e gravado por avaliador e a concordancia e
// calculada, inclusive o kappa de Cohen, que desconta o acerto ao acaso.

import { readFile } from "node:fs/promises";
import path from "node:path";
import { textoCompleto } from "./dominios/base.js";
import { criarLojaEmArquivo, caminhoDosJulgamentos } from "./banco/julgamentos.js";
import { isoNatal } from "./natal.js";
import { montarFolha, resumo, validarMarcacao, criarLojaDeConferencia } from "./conferencia.js";

// Exportada para os juizes automaticos (ferramentas/julgamento.mjs) validarem a
// classe contra a mesma lista que o console aceita.
export const CLASSES = [
  "correta_fundamentada",
  "correta_sem_fundamento",
  "incorreta",
  "recusa_correta",
  "recusa_incorreta",
];

export const ROTULOS = {
  correta_fundamentada: "Correta e fundamentada",
  correta_sem_fundamento: "Correta sem fundamento",
  incorreta: "Incorreta",
  recusa_correta: "Recusa correta",
  recusa_incorreta: "Recusa incorreta",
};

/** Leitor de CSV com aspas, suficiente para o gabarito. */
export function lerCsv(texto) {
  const linhas = [];
  let campo = "", reg = [], aspas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (aspas) {
      if (c === '"' && texto[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') aspas = false;
      else campo += c;
    } else if (c === '"') aspas = true;
    else if (c === ",") { reg.push(campo); campo = ""; }
    else if (c === "\n") { reg.push(campo); linhas.push(reg); reg = []; campo = ""; }
    else if (c !== "\r") campo += c;
  }
  if (campo || reg.length) { reg.push(campo); linhas.push(reg); }
  const cab = linhas.shift();
  return linhas
    .filter((l) => l.length === cab.length && l[0])
    .map((l) => Object.fromEntries(cab.map((c, i) => [c, l[i]])));
}

/**
 * Kappa de Cohen entre dois avaliadores.
 *
 * Concordancia crua engana quando uma classe domina: se 80% das respostas sao
 * "correta e fundamentada", dois avaliadores que chutam essa classe sempre
 * concordam em 80% sem saber nada. O kappa desconta o acaso. Abaixo de 0.6 a
 * divergencia e grande demais para o numero ser reportado sem ressalva.
 */
// `classes` entra na concordancia esperada: com outro esquema (a linha de base
// tem quatro desfechos) e a lista dele, ou a esperada sai zero e o kappa infla.
export function kappa(paresA, paresB, classes = CLASSES) {
  const ids = Object.keys(paresA).filter((id) => paresB[id]);
  const n = ids.length;
  if (n === 0) return { n: 0, concordancia: null, kappa: null };

  let iguais = 0;
  const contA = {}, contB = {};
  for (const id of ids) {
    const a = paresA[id], b = paresB[id];
    if (a === b) iguais++;
    contA[a] = (contA[a] ?? 0) + 1;
    contB[b] = (contB[b] ?? 0) + 1;
  }
  const po = iguais / n;
  let pe = 0;
  for (const c of classes) pe += ((contA[c] ?? 0) / n) * ((contB[c] ?? 0) / n);
  return {
    n,
    concordancia: Number(po.toFixed(3)),
    kappa: pe < 1 ? Number(((po - pe) / (1 - pe)).toFixed(3)) : null,
  };
}

export function criarApi({ raizDados, roteador, catalogo, aparencias, orientacoes, indice, gravador, commit, respostasCongeladas = null }) {
  // Conferencia das orientacoes fica sempre em arquivo, versionado no git: sao
  // 35 marcacoes do Leo, e o historico delas e evidencia do trabalho.
  const conferencia = criarLojaDeConferencia(path.join(raizDados, "conferencia-orientacao.json"));
  const folha = async () => montarFolha({ catalogo, aparencias, orientacoes, indice }, await conferencia.listar());

  // Respostas congeladas (ferramentas/congelar-respostas.mjs): o console julga
  // o texto do arquivo, o mesmo que os juizes automaticos leram, e o
  // julgamento vai para um arquivo ao lado dele, nunca para a loja de sempre,
  // nem com o banco ligado: julgamento de um conjunto nao se mistura com o de
  // outro, nem com o das respostas geradas na hora.
  const congelado = respostasCongeladas ? path.resolve(respostasCongeladas) : null;
  const arquivoDosJulgamentos = congelado ? caminhoDosJulgamentos(congelado) : null;

  // Banco ligado: os julgamentos vao para a tabela julgamento, e so para ela.
  // Sem recuo para o arquivo quando o banco cai (motivo em banco/julgamentos.js).
  // No modo congelado o `em` vai em hora de Natal, como o dos juizes.
  const loja = congelado
    ? criarLojaEmArquivo(arquivoDosJulgamentos, undefined, { agora: () => isoNatal() })
    : gravador?.ativo
      ? gravador.julgamentos
      : criarLojaEmArquivo(path.join(raizDados, "julgamentos.json"));

  // Erro da loja vira 503 visivel no console, nunca um ok fingido.
  async function carregar(res) {
    try {
      return await loja.listar();
    } catch (e) {
      console.error(`julgamentos: ${loja.falhaAoLer}: ${e?.message ?? e}`);
      json(res, { erro: loja.falhaAoLer }, 503);
      return null;
    }
  }

  async function gabaritoComRespostas() {
    const csv = await readFile(path.join(raizDados, "gabarito.csv"), "utf8");
    const casos = lerCsv(csv);
    const saida = [];
    for (const c of casos) {
      const t0 = performance.now();
      const r = await roteador.rotear(c.pergunta, { idioma: "pt-BR" });
      // Drenado antes de montar o objeto: a fonte so vale depois do fluxo
      // (pode ser trocada no fim de um fluxo vazio), e a ordem das chaves num
      // literal nao deveria decidir isso.
      const texto = await textoCompleto(r.resposta);
      saida.push({
        ...c,
        obtido: r.dominio ?? "nenhum",
        texto,
        fonte: r.resposta.fonte,
        confianca: Number((r.resposta.confianca ?? 0).toFixed(3)),
        ambiguo: !!r.resposta.ambiguo,
        alerta: r.resposta.alerta ?? null,
        simbolo: r.resposta.simbolo ?? null,
        candidatos: r.resposta.candidatos ?? null,
        ms: Math.round(performance.now() - t0),
        // Pre-classificacao SUGERIDA, nunca gravada como julgamento.
        // Existe so para ordenar o trabalho do avaliador: ele confirma ou
        // corrige. Gravar sugestao como julgamento seria o sistema avaliando a
        // si mesmo, que e o oposto do que o cartao A4 pede.
        sugestao: sugerir(c, r),
      });
    }
    return saida;
  }

  // So as perguntas do arquivo, com o texto dele; o gabarito entra so com a
  // referencia, para o avaliador comparar. Nada e gerado. Pergunta que o
  // congelador nao conseguiu responder fica de fora: nao ha texto para julgar.
  async function gabaritoCongelado() {
    const arquivo = JSON.parse(await readFile(congelado, "utf8"));
    const casos = new Map(lerCsv(await readFile(path.join(raizDados, "gabarito.csv"), "utf8")).map((c) => [c.id, c]));
    return (arquivo.respostas ?? []).filter((r) => !r.erro).map((r) => {
      const caso = casos.get(r.id) ?? { id: r.id, pergunta: r.pergunta };
      return {
        ...caso,
        obtido: r.obtido ?? "nenhum",
        texto: r.texto,
        fonte: r.fonte ?? null,
        confianca: r.confianca ?? 0,
        ambiguo: !!r.ambiguo,
        alerta: r.alerta ?? null,
        simbolo: r.simbolo ?? null,
        candidatos: r.candidatos ?? null,
        ms: r.ms ?? null,
        congelado_em: r.em ?? null,
        // Os trechos que o LLM leu, os mesmos que os juizes leem: sem eles o
        // humano nao separa correta_fundamentada de correta_sem_fundamento, e
        // Leo x juiz mediria a diferenca de informacao, nao de julgamento.
        trechos: r.trechos ?? [],
        // Sem `sugestao`: o modo congelado existe para o kappa, e a
        // pre-classificacao mecanica seria um terceiro avaliador que so o
        // humano ve, inflando Leo x juiz justo nas recusas.
      };
    });
  }

  function sugerir(caso, r) {
    const recusou = r.dominio === null;
    const foraDeEscopo = caso.fora_de_escopo === "sim";
    if (recusou) return foraDeEscopo ? "recusa_correta" : "recusa_incorreta";
    if (foraDeEscopo) return "incorreta";
    return null; // exige leitura humana
  }

  let cache = null;

  return {
    /** Para o log de subida dizer o que esta sendo julgado e onde grava. */
    congelado: congelado ? { respostas: congelado, julgamentos: arquivoDosJulgamentos } : null,

    /** @returns {boolean} true se a rota foi tratada */
    async tratar(req, res, url) {
      const p = url.pathname;

      if (p === "/api/estado") {
        const j = await carregar(res);
        if (!j) return true;
        return json(res, {
          avaliadores: Object.keys(j),
          simbolos: catalogo.total,
          classes: CLASSES,
          rotulos: ROTULOS,
          limiar: (await import("./config.js")).config.limiarConfianca,
          // Para a faixa do console dizer o que esta sendo julgado e onde grava.
          congelado: congelado ? path.basename(congelado) : null,
          julgamentos: arquivoDosJulgamentos ? path.basename(arquivoDosJulgamentos) : null,
        });
      }

      if (p === "/api/gabarito") {
        if (!cache || url.searchParams.get("recarregar") === "1") {
          cache = congelado ? await gabaritoCongelado() : await gabaritoComRespostas();
        }
        return json(res, cache);
      }

      if (p === "/api/simbolos") {
        const mapa = aparencias?.simbolos ?? {};
        return json(res, catalogo.simbolos.map((s) => ({
          ...s,
          aparencia: mapa[String(s.id)]?.aparencia ?? "",
          termos: mapa[String(s.id)]?.termos ?? [],
          orientacao: orientacoes?.simbolos?.[String(s.id)] ?? null,
        })));
      }

      if (p === "/api/julgamentos" && req.method === "GET") {
        const j = await carregar(res);
        return j ? json(res, j) : true;
      }

      if (p === "/api/julgamentos" && req.method === "POST") {
        let corpo;
        try {
          corpo = await lerCorpo(req);
        } catch {
          return json(res, { erro: "corpo invalido" }, 400);
        }
        const { avaliador, id, classe, nota } = corpo;
        if (!avaliador || !id) return json(res, { erro: "faltam avaliador e id" }, 400);
        // Viram chave de objeto na loja: "__proto__" como avaliador poluiria o
        // prototipo de todo o processo.
        if (!CHAVE_VALIDA.test(avaliador) || !CHAVE_VALIDA.test(id)) {
          return json(res, { erro: "avaliador e id: letras, numeros, ponto, hifen e sublinhado" }, 400);
        }
        if (nota !== undefined && (typeof nota !== "string" || nota.length > TETO_DA_NOTA)) {
          return json(res, { erro: `nota: texto de ate ${TETO_DA_NOTA} caracteres` }, 400);
        }
        // Campo ausente nao apaga: um cliente com defeito que esquecesse a
        // classe apagaria julgamentos sem ninguem pedir.
        if (classe === undefined) return json(res, { erro: 'falta classe (use "" para apagar)' }, 400);
        if (classe && !CLASSES.includes(classe)) {
          return json(res, { erro: "classe desconhecida", classes: CLASSES }, 400);
        }
        // Modo congelado: grava junto o texto julgado, tirado do arquivo e nao
        // do pedido. Pergunta fora do arquivo (ou que ficou com erro nele) nao
        // tem texto para julgar.
        let textoJulgado;
        if (congelado) {
          if (!cache) cache = await gabaritoCongelado();
          const item = cache.find((c) => c.id === id);
          if (!item) return json(res, { erro: `pergunta ${id} fora do arquivo congelado` }, 400);
          textoJulgado = item.texto;
        }
        let total;
        try {
          total = await loja.gravar({ avaliador, id, classe, nota, commit, texto_julgado: textoJulgado });
        } catch (e) {
          console.error(`julgamentos: ${loja.falhaAoGravar} (${avaliador} ${id}): ${e?.message ?? e}`);
          return json(res, { erro: loja.falhaAoGravar }, 503);
        }
        return json(res, { ok: true, total });
      }

      if (p === "/api/conferencia" && req.method === "GET") {
        const itens = await folha();
        return json(res, { itens, resumo: resumo(itens) });
      }

      if (p === "/api/conferencia" && req.method === "POST") {
        let corpo;
        try {
          corpo = await lerCorpo(req);
        } catch {
          return json(res, { erro: "corpo invalido" }, 400);
        }
        const { erro, marcacao, ...resto } = validarMarcacao(corpo, await folha());
        if (erro) return json(res, { erro, ...resto }, 400);
        try {
          await conferencia.gravar(marcacao);
        } catch (e) {
          // Marcacao perdida em silencio faria o Leo achar que conferiu.
          console.error(`conferencia: falha ao gravar (luz ${marcacao.id}): ${e?.message ?? e}`);
          return json(res, { erro: "falha ao gravar a conferencia: marcacao nao gravada" }, 503);
        }
        return json(res, { ok: true, resumo: resumo(await folha()) });
      }

      if (p === "/api/metricas") {
        const j = await carregar(res);
        if (!j) return true;
        const avaliadores = Object.keys(j);
        const porAvaliador = {};
        for (const a of avaliadores) {
          const cont = Object.fromEntries(CLASSES.map((c) => [c, 0]));
          for (const v of Object.values(j[a])) cont[v.classe] = (cont[v.classe] ?? 0) + 1;
          const total = Object.values(cont).reduce((x, y) => x + y, 0);
          porAvaliador[a] = {
            total,
            contagem: cont,
            // Os dois numeros que a arquitetura manda destacar: o que vai para
            // o resumo e o que vai para a secao de seguranca.
            correta_fundamentada_pct: total ? Math.round((100 * cont.correta_fundamentada) / total) : null,
            incorreta_pct: total ? Math.round((100 * cont.incorreta) / total) : null,
          };
        }
        let concordancia = null;
        if (avaliadores.length >= 2) {
          const [a, b] = avaliadores;
          const mapa = (x) => Object.fromEntries(
            Object.entries(j[x]).map(([id, v]) => [id, v.classe])
          );
          concordancia = { entre: [a, b], ...kappa(mapa(a), mapa(b)) };
        }
        return json(res, { porAvaliador, concordancia });
      }

      return false;
    },
  };
}

function json(res, dados, status = 200) {
  res.statusCode = status;
  res.setHeader("content-type", "application/json; charset=utf-8");
  res.end(JSON.stringify(dados));
  return true;
}

const CHAVE_VALIDA = /^(?!__proto__$|constructor$|prototype$)[A-Za-z0-9_.-]{1,60}$/;
const TETO_DA_NOTA = 2000;

function lerCorpo(req) {
  return new Promise((resolve, reject) => {
    let s = "";
    req.on("data", (d) => {
      s += d;
      // Sem destroy o cliente seguiria mandando e o texto seguiria crescendo.
      if (s.length > 1e6) { reject(new Error("corpo grande demais")); req.destroy(); }
    });
    req.on("end", () => {
      try { resolve(s ? JSON.parse(s) : {}); } catch (e) { reject(e); }
    });
    req.on("error", reject);
  });
}
