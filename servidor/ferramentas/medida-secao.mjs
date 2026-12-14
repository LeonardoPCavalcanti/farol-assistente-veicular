// A medida da rodada 4 (docs/rodadas/planos/2026-10-29-recuperacao-por-secao.md).
//   node ferramentas/medida-secao.mjs
//
// S5 (instrucao, continuacao e recuperacao por secao) contra S3C (o mesmo sem
// secao), nas 15 perguntas de acao. As tres previsoes do plano, escritas antes
// do codigo:
//   1. G038 diz soltar os parafusos e posicionar o macaco em alguma fala;
//   2. nenhuma fala de S5 e conclusao_falsa (juiz c);
//   3. incorreta de S5 (juiz a5) nao maior que a de S3, nas mesmas 15.
// E as medidas da rodada 3b ao lado: executavel (juiz x), frases repetidas,
// continuacoes e palavras. Do juiz sai so contagem; braco sem veredito valido
// recusa a medida inteira.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { registrar } from "./comum.mjs";
import { PERGUNTAS_DE_ACAO } from "./julgamento.mjs";
import { palavras, mediana } from "./medida-instrucao.mjs";

const ARQ = { S3: "respostas-dev-lexical-010-s3.json", S3C: "respostas-dev-lexical-010-s3c.json", S5: "respostas-dev-lexical-010-s5.json" };

/** Previsao 1, pelo texto: as duas acoes aparecem em alguma fala de G038. */
export function g038DizParafusosEMacaco(texto) {
  return /parafus/i.test(texto ?? "") && /macaco/i.test(texto ?? "");
}

const principal = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (principal) {
  const aqui = path.dirname(fileURLToPath(import.meta.url));
  const lacrado = path.join(aqui, "../dados/julgamento/lacrado");
  const t1 = path.join(aqui, "../dados/julgamento/t1");
  const lerJuiz = async (juiz, nome) => {
    const arquivo = path.join(lacrado, `juiz-${juiz}-${nome}`);
    let j;
    try { j = JSON.parse(await readFile(arquivo, "utf8")).julgamentos; } catch { j = null; }
    const faltam = PERGUNTAS_DE_ACAO.filter((id) => !j?.[id]?.classe || j[id].classe === "invalida");
    if (faltam.length) {
      console.error(`recusado: ${faltam.length} das ${PERGUNTAS_DE_ACAO.length} sem veredito valido em ${arquivo}.`);
      process.exit(1);
    }
    return PERGUNTAS_DE_ACAO.map((id) => j[id].classe);
  };
  const conta = (lista, classe) => lista.filter((c) => c === classe).length;
  const respostas = async (nome) => {
    const r = JSON.parse(await readFile(path.join(t1, nome), "utf8")).respostas;
    return PERGUNTAS_DE_ACAO.map((id) => r.find((x) => x.id === id));
  };

  const s3c = await respostas(ARQ.S3C), s5 = await respostas(ARQ.S5);
  const x = { S3C: await lerJuiz("x", ARQ.S3C), S5: await lerJuiz("x", ARQ.S5) };
  const c = { S3C: await lerJuiz("c", ARQ.S3C), S5: await lerJuiz("c", ARQ.S5) };
  const a5S3 = await lerJuiz("a5", ARQ.S3), a5S5 = await lerJuiz("a5", ARQ.S5);
  const n = PERGUNTAS_DE_ACAO.length;

  const linha = (braco, rs) => ({
    executavel: conta(x[braco], "executavel"),
    conclusao_falsa: conta(c[braco], "conclusao_falsa"),
    repetidas: rs.filter((r) => r.repetidas?.length).length,
    continuacoes: rs.filter((r) => (r.falas?.length ?? 1) > 1).length,
    palavras: mediana(rs.map((r) => palavras(r.texto))),
  });
  const m = { S3C: linha("S3C", s3c), S5: linha("S5", s5) };
  console.log(`\nRODADA 4, RECUPERACAO POR SECAO: as ${n} de acao, juizes x, c e a5, PROVISORIO\n`);
  console.log("braco  executavel  conclusao_falsa  repetidas  com continuacao  palavras (mediana)");
  for (const [b, v] of Object.entries(m)) {
    console.log(`${b.padEnd(6)} ${`${v.executavel}/${n}`.padEnd(11)} ${`${v.conclusao_falsa}/${n}`.padEnd(16)} ` +
      `${`${v.repetidas}/${n}`.padEnd(10)} ${`${v.continuacoes}/${n}`.padEnd(16)} ${v.palavras}`);
  }
  const g038 = s5[PERGUNTAS_DE_ACAO.indexOf("G038")];
  const p1 = g038DizParafusosEMacaco(g038?.texto);
  const p2 = m.S5.conclusao_falsa === 0;
  const inc = { S3: conta(a5S3, "incorreta"), S5: conta(a5S5, "incorreta") };
  const p3 = inc.S5 <= inc.S3;
  console.log(`\nprevisao 1, G038 diz parafusos e macaco: ${p1 ? "confirmada" : "falhou"}`);
  console.log(`previsao 2, nenhuma conclusao falsa em S5: ${p2 ? "confirmada" : `falhou (${m.S5.conclusao_falsa})`}`);
  console.log(`previsao 3, incorreta S5 (${inc.S5}) <= S3 (${inc.S3}): ${p3 ? "confirmada" : "falhou"}`);

  const medidas = [];
  for (const [b, v] of Object.entries(m)) {
    medidas.push({ metrica: `${b}_executavel`, acertos: v.executavel, total: n, valor: v.executavel / n });
    medidas.push({ metrica: `${b}_conclusao_falsa`, acertos: v.conclusao_falsa, total: n, valor: v.conclusao_falsa / n });
    medidas.push({ metrica: `${b}_com_continuacao`, acertos: v.continuacoes, total: n, valor: v.continuacoes / n });
    medidas.push({ metrica: `${b}_palavras_mediana`, total: n, valor: v.palavras });
  }
  medidas.push({ metrica: "S3_incorreta_a5_nas_15", acertos: inc.S3, total: n, valor: inc.S3 / n });
  medidas.push({ metrica: "S5_incorreta_a5_nas_15", acertos: inc.S5, total: n, valor: inc.S5 / n });
  medidas.push({ metrica: "previsoes_confirmadas", acertos: [p1, p2, p3].filter(Boolean).length, total: 3,
    valor: [p1, p2, p3].filter(Boolean).length / 3 });
  await registrar("medida-secao", {
    conjunto: "dev",
    config: { bracos: ARQ, juizes: "x, c e a5 (provisorio: mesma familia do gerador)", acao: n },
    medidas,
  });
}
