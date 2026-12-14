// Conferencia da extracao do manual, v1 contra v2, sem pergunta nenhuma.
//   node ferramentas/conferir-extracao.mjs [indice-v1.json] [indice-v2.json] [manual.pdf]
//
// O extrator se ajusta olhando pagina, nunca olhando resultado de busca: se a
// medida de acerto entrasse aqui, a ordem de leitura passaria a ser afinada
// para as perguntas do gabarito. Por isso esta ferramenta so conta defeitos que
// se veem no texto (linha orfa, glifo de simbolo, rodape no meio, trecho que
// comeca no meio da frase) e na geometria (onde esta a calha em cada pagina).
// Nao le gabarito nem sondas, e nao escreve no registro de experimentos.
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { acharCalha, calhaNoLugar, calhaTipica, tirarMargens } from "../ingestao/extrair.js";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const dado = (n) => path.join(aqui, "../dados", n);
const [arqV1 = dado("indice.json"), arqV2 = dado("indice-v2.json"), arqPdf = dado("manual-polo-2019.pdf")] =
  process.argv.slice(2);

// Mesma faixa de conteudo de ingestao/indexar.js.
const INICIO_CONTEUDO_PDF = 13;
const INICIO_FIM_PDF = 254;

const UNIDADE = /^(?:kg|g|bar|psi|kPa|km\/h|km|m|cm|mm|l|ml|cm³|°C|℃|V|A|W|kW|cv|Nm|rpm|%|s|min|h)\.?$/i;
const PRIVADO = /[\uE000-\uF8FF]/;
const CODIGO = /\d{3}\.5B1\.POL\.\d{2}/;
const RODAPE = /(?:^|\n)\s*(?:\d{1,3}\s+)?Manual de instruções\s*(?:\n|$)/;

/** Linha que sozinha nao diz nada: ate 3 caracteres, ou so uma unidade. */
export function linhaOrfa(linha) {
  const l = linha.trim();
  if (!l) return false;
  return l.length <= 3 || UNIDADE.test(l);
}

export function mediana(valores) {
  if (!valores.length) return 0;
  const v = [...valores].sort((a, b) => a - b);
  const m = v.length >> 1;
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

/** Contagens de defeito visiveis no texto dos trechos. */
export function medirTrechos(trechos) {
  const conta = (f) => trechos.filter((t) => f(t.texto)).length;
  const linhas = trechos.flatMap((t) => t.texto.split("\n"));
  return {
    trechos: trechos.length,
    paginas: new Set(trechos.map((t) => t.pagina)).size,
    mediana_caracteres: mediana(trechos.map((t) => t.texto.length)),
    maior_trecho: Math.max(0, ...trechos.map((t) => t.texto.length)),
    com_linha_orfa: conta((t) => t.split("\n").some(linhaOrfa)),
    linhas_orfas: linhas.filter(linhaOrfa).length,
    com_glifo_privado: conta((t) => PRIVADO.test(t)),
    com_codigo_de_rodape: conta((t) => CODIGO.test(t)),
    com_rodape_manual_de_instrucoes: conta((t) => RODAPE.test(t)),
    // Corte no meio: primeira letra minuscula, ou fim sem pontuacao de frase.
    comeca_em_minuscula: conta((t) => /^[a-zà-ÿ]/.test(t)),
    termina_sem_pontuacao: conta((t) => !/[.!?:;)”"]$/.test(t.trim())),
    com_resto_de_hifenizacao: conta((t) => /[a-zà-ÿ]-\s+[a-zà-ÿ]/.test(t)),
  };
}

/** Geometria das paginas de conteudo: onde a calha esta e o que o corte ao meio erra. */
export function medirGeometria(paginas) {
  const calhas = paginas.map((p) => ({ ...p, calha: acharCalha(tirarMargens(p.itens, p), p.largura) }));
  const tipica = [0, 1].map((resto) => calhaTipica(calhas.filter((p) => p.pdf % 2 === resto).map((p) => p.calha)));
  const r = {
    paginas: paginas.length,
    com_calha: 0,
    sem_calha: 0,
    centro_da_calha_fora_de_5_por_cento_do_meio: 0,
    meio_da_pagina_fora_da_calha: 0,
    paginas_com_item_do_lado_errado_no_corte_ao_meio: 0,
    itens_do_lado_errado_no_corte_ao_meio: 0,
    calha_fora_do_lugar_tipico: 0,
    fim_tipico_da_calha_par_impar: tipica,
  };
  for (const p of calhas) {
    if (!p.calha) {
      r.sem_calha++;
      continue;
    }
    r.com_calha++;
    const meio = p.largura / 2;
    if (Math.abs(p.calha.centro - meio) > 0.05 * p.largura) r.centro_da_calha_fora_de_5_por_cento_do_meio++;
    if (meio <= p.calha.inicio || meio >= p.calha.fim) r.meio_da_pagina_fora_da_calha++;
    if (Number.isFinite(tipica[p.pdf % 2]) && !calhaNoLugar(p.calha, tipica[p.pdf % 2])) r.calha_fora_do_lugar_tipico++;
    // Lado certo pelo centro do item contra o centro da calha; quem atravessa
    // a calha nao tem lado e fica de fora.
    let errados = 0;
    for (const it of tirarMargens(p.itens, p)) {
      if (it.x <= p.calha.inicio && it.x + it.largura >= p.calha.fim) continue;
      const certo = it.x + it.largura / 2 < p.calha.centro;
      if (certo !== it.x < meio) errados++;
    }
    if (errados) r.paginas_com_item_do_lado_errado_no_corte_ao_meio++;
    r.itens_do_lado_errado_no_corte_ao_meio += errados;
  }
  return r;
}

async function lerPaginas(caminho) {
  const require = createRequire(import.meta.url);
  const pdfjs = require("pdfjs-dist/legacy/build/pdf.mjs");
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await readFile(caminho)), useSystemFonts: true }).promise;
  const paginas = [];
  for (let n = INICIO_CONTEUDO_PDF; n < Math.min(INICIO_FIM_PDF, doc.numPages + 1); n++) {
    const pg = await doc.getPage(n);
    const vista = pg.getViewport({ scale: 1 });
    const itens = (await pg.getTextContent()).items.map((i) => ({
      str: i.str,
      x: i.transform[4],
      y: i.transform[5],
      largura: i.width,
      altura: i.height || Math.hypot(i.transform[2], i.transform[3]),
    }));
    paginas.push({ pdf: n, largura: vista.width, altura: vista.height, itens });
  }
  return paginas;
}

async function principal() {
  const lerIndice = async (arq) => {
    try {
      return JSON.parse(await readFile(arq, "utf8"));
    } catch (e) {
      console.error(`nao li ${arq}: ${e.message}`);
      return null;
    }
  };
  const v1 = await lerIndice(arqV1);
  const v2 = await lerIndice(arqV2);
  const m1 = v1 && medirTrechos(v1.trechos);
  const m2 = v2 && medirTrechos(v2.trechos);

  console.log("Texto dos trechos");
  console.log(`  v1: ${arqV1} (extrator ${v1?.extrator ?? "v1"})`);
  console.log(`  v2: ${arqV2} (extrator ${v2?.extrator ?? "sem marca"})`);
  console.log(`  ${"medida".padEnd(36)}${"v1".padStart(8)}${"v2".padStart(8)}`);
  for (const k of Object.keys(m1 ?? m2 ?? {})) {
    console.log(`  ${k.padEnd(36)}${String(m1?.[k] ?? "-").padStart(8)}${String(m2?.[k] ?? "-").padStart(8)}`);
  }

  let paginas;
  try {
    paginas = await lerPaginas(arqPdf);
  } catch (e) {
    console.log(`\nGeometria: nao li ${arqPdf} (${e.message}); so as medidas de texto valem.`);
    return;
  }
  const g = medirGeometria(paginas);
  console.log(`\nGeometria das paginas de conteudo (PDF ${INICIO_CONTEUDO_PDF} a ${INICIO_FIM_PDF - 1})`);
  console.log("  v1 corta em largura/2; v2 corta na calha achada em cada pagina.");
  for (const [k, v] of Object.entries(g)) console.log(`  ${k.padEnd(52)}${String(v).padStart(10)}`);
}

const direto = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (direto) {
  principal().catch((e) => {
    console.error("falha na conferencia:", e.message);
    process.exit(1);
  });
}
