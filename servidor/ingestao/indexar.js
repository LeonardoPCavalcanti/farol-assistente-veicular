// Ingestao do manual do proprietario: PDF -> trechos com numero de pagina.
//
// Roda uma vez. Nao precisa de chave de API: a saida e um indice lexical que
// ja responde consultas. O passo de embeddings e separado (ingestao/embutir.js)
// porque exige chave e porque assim da para comparar busca lexical contra
// vetorial, que e um resultado do proprio TCC.
//
//   node ingestao/indexar.js dados/manual-polo-2019.pdf
//   node ingestao/indexar.js dados/manual-polo-2019.pdf 2 --v2 --saida dados/indice-v2.json
//
// Sem --v2 o resultado e o de sempre, trecho a trecho: os vetores e as
// respostas congeladas foram feitos sobre ele. Com --v2 a ordem de leitura vem
// de ingestao/extrair.js (calha achada em cada pagina, linhas com tolerancia
// de y, rodape e glifos de simbolo fora) e o corte dos trechos cai em fim de
// frase; o JSON sai com `extrator: "v2"` para ninguem confundir os dois.
//
// Cartao A2 do quadro. A pagina impressa e preservada em cada trecho porque a
// resposta falada precisa citar "secao X, pagina Y" e isso tem que ser auditavel.

import fs from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";
import { marcarSecoes } from "./secoes.js";
import {
  acharCalha,
  calhaTipica,
  fatiarPorFrase,
  palavrasCompostas,
  textoDaPagina,
  tirarMargens,
} from "./extrair.js";

const require = createRequire(import.meta.url);
const pdfjs = require("pdfjs-dist/legacy/build/pdf.mjs");

const ALVO_CARACTERES = 1100; // trecho alvo; grande o bastante para ter contexto,
const SOBREPOSICAO = 200; //     pequeno o bastante para nao diluir o embedding

// Faixa de conteudo util do PDF, para o MY 2019.
//
// O indice remissivo do fim do manual e uma lista alfabetica de palavras com
// numeros de pagina. BM25 adora, porque e densa em termos e curta, mas nao
// contem resposta nenhuma. Medido: "liquido do lavador do para-brisa"
// recuperava a pagina 260, que e indice remissivo, em vez da pagina que explica
// o reservatorio. Isso falseia o escore para cima e a acuracia para baixo.
// O sumario do inicio tem o mesmo defeito.
const INICIO_CONTEUDO_PDF = 13; // antes disso: capa, vistas gerais e sumario
const INICIO_FIM_PDF = 254; //    a partir daqui: abreviaturas, indice, colofao

/** Deslocamento entre a pagina do PDF e a pagina impressa no rodape. */
function paginaImpressa(paginaPdf, deslocamento) {
  return paginaPdf - deslocamento;
}

async function extrairPaginas(caminhoPdf) {
  const dados = new Uint8Array(await fs.readFile(caminhoPdf));
  const doc = await pdfjs.getDocument({ data: dados, useSystemFonts: true }).promise;
  const paginas = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const pg = await doc.getPage(n);
    const conteudo = await pg.getTextContent();
    const largura = pg.getViewport({ scale: 1 }).width;

    // O manual e diagramado em duas colunas. Agrupar so por y intercala as
    // colunas e produz trechos sem sentido, do tipo "Pressao dos pneus e aos
    // demais condutores". Isso envenenaria a recuperacao e, por consequencia,
    // a medicao de acuracia do cartao A4. Entao separamos por coluna primeiro
    // e so depois montamos as linhas dentro de cada coluna.
    const meio = largura / 2;
    const colunas = [[], []];
    for (const item of conteudo.items) {
      if (!item.str || !item.str.trim()) continue;
      const x = item.transform[4];
      const y = Math.round(item.transform[5]);
      // Um item que comeca a esquerda do meio mas atravessa para a direita e
      // um titulo ou uma tabela que ocupa a largura toda: vai para a esquerda.
      colunas[x < meio ? 0 : 1].push({ x, y, s: item.str });
    }

    const montar = (itens) => {
      const linhas = new Map();
      for (const it of itens) {
        if (!linhas.has(it.y)) linhas.set(it.y, []);
        linhas.get(it.y).push(it);
      }
      return [...linhas.entries()]
        .sort((a, b) => b[0] - a[0])
        .map(([, partes]) => partes.sort((a, b) => a.x - b.x).map((p) => p.s).join(" "))
        .join("\n");
    };

    // Desfaz a hifenizacao de quebra de linha. O manual quebra palavras no fim
    // da linha ("com- bustivel"), e sem isto o termo nunca casa na busca, nem
    // lexical nem vetorial: "combustivel" simplesmente nao existe no indice.
    const texto = colunas
      .map(montar)
      .filter(Boolean)
      .join("\n")
      .replace(/([a-zà-ÿ])-\s*\n\s*([a-zà-ÿ])/g, "$1$2")
      .replace(/([a-zà-ÿ])-\s+([a-zà-ÿ])/g, "$1$2");

    paginas.push({ pdf: n, texto: texto.replace(/[ \t]+/g, " ").trim() });
  }
  return paginas;
}

/**
 * Extracao do modo --v2: os itens de cada pagina vao crus para extrair.js, que
 * decide a ordem de leitura. A calha tipica sai das proprias paginas de
 * conteudo, pares e impares em separado, porque as margens sao espelhadas.
 */
async function extrairPaginasV2(caminhoPdf) {
  const dados = new Uint8Array(await fs.readFile(caminhoPdf));
  const doc = await pdfjs.getDocument({ data: dados, useSystemFonts: true }).promise;
  const brutas = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const pg = await doc.getPage(n);
    const conteudo = await pg.getTextContent();
    const vista = pg.getViewport({ scale: 1 });
    const itens = conteudo.items.map((item) => ({
      str: item.str,
      x: item.transform[4],
      y: item.transform[5],
      largura: item.width,
      // Em item sem altura declarada, o corpo da fonte esta na matriz.
      altura: item.height || Math.hypot(item.transform[2], item.transform[3]),
    }));
    brutas.push({ pdf: n, itens, pagina: { largura: vista.width, altura: vista.height } });
  }

  const deConteudo = (b) => b.pdf >= INICIO_CONTEUDO_PDF && b.pdf < INICIO_FIM_PDF;
  const tipica = [0, 1].map((resto) =>
    calhaTipica(
      brutas
        .filter((b) => deConteudo(b) && b.pdf % 2 === resto)
        .map((b) => acharCalha(tirarMargens(b.itens, b.pagina), b.pagina.largura))
    )
  );
  // "para-choque" escrito inteiro numa linha prova que o hifen e da palavra;
  // assim "para-" no fim de uma linha e "choque" na seguinte nao viram "parachoque".
  const compostas = palavrasCompostas(brutas.filter(deConteudo).flatMap((b) => b.itens.map((i) => i.str)));
  return brutas.map((b) => ({
    pdf: b.pdf,
    texto: textoDaPagina(b.itens, b.pagina, { fimDaCalhaEsperado: tipica[b.pdf % 2] ?? undefined, compostas }),
  }));
}

/** Quebra em trechos respeitando limites de paragrafo quando possivel. */
function fatiar(texto) {
  const partes = [];
  let i = 0;
  while (i < texto.length) {
    let fim = Math.min(i + ALVO_CARACTERES, texto.length);
    if (fim < texto.length) {
      const quebra = texto.lastIndexOf("\n", fim);
      if (quebra > i + ALVO_CARACTERES * 0.5) fim = quebra;
    }
    const t = texto.slice(i, fim).trim();
    if (t.length > 60) partes.push(t);
    if (fim >= texto.length) break;
    i = fim - SOBREPOSICAO;
  }
  return partes;
}

async function principal() {
  // As opcoes saem da lista antes dos posicionais, para que
  // "indexar.js <pdf> <deslocamento>" continue valendo como sempre.
  const args = process.argv.slice(2);
  const v2 = args.includes("--v2");
  const iSaida = args.indexOf("--saida");
  const arquivoSaida = iSaida >= 0 ? args[iSaida + 1] : "dados/indice.json";
  if (iSaida >= 0 && !arquivoSaida) throw new Error("--saida pede o caminho do arquivo");
  const posicionais = args.filter((a, i) => !a.startsWith("--") && (iSaida < 0 || i !== iSaida + 1));
  const caminhoPdf = posicionais[0] ?? "dados/manual-polo-2019.pdf";
  const deslocamento = Number(posicionais[1] ?? 2); // PDF 15 = impressa 13

  const paginas = v2 ? await extrairPaginasV2(caminhoPdf) : await extrairPaginas(caminhoPdf);
  const trechos = [];
  for (const pg of paginas) {
    if (!pg.texto) continue;
    if (pg.pdf < INICIO_CONTEUDO_PDF || pg.pdf >= INICIO_FIM_PDF) continue;
    const partes = v2 ? fatiarPorFrase(pg.texto, ALVO_CARACTERES, SOBREPOSICAO) : fatiar(pg.texto);
    for (const t of partes) {
      trechos.push({
        id: `p${paginaImpressa(pg.pdf, deslocamento)}-${trechos.length}`,
        pagina: paginaImpressa(pg.pdf, deslocamento),
        pagina_pdf: pg.pdf,
        texto: t,
      });
    }
  }

  const saida = {
    fonte: path.basename(caminhoPdf),
    veiculo: "Volkswagen Polo MY2019 (Brasil)",
    indexado_em: new Date().toISOString().slice(0, 10),
    ...(v2 ? { extrator: "v2" } : {}),
    deslocamento_pagina: deslocamento,
    paginas_pdf: paginas.length,
    total_trechos: trechos.length,
    trechos: marcarSecoes(trechos),
  };
  await fs.mkdir(path.dirname(arquivoSaida), { recursive: true });
  await fs.writeFile(arquivoSaida, JSON.stringify(saida), "utf8");
  console.log(
    `${paginas.length} paginas lidas, ${trechos.length} trechos gravados em ${arquivoSaida}`
  );
}

principal().catch((e) => {
  console.error("falha na ingestao:", e.message);
  process.exit(1);
});
