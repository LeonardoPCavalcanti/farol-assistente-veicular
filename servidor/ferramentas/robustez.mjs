// Robustez a ruido de reconhecimento de fala sintetico, medida no gabarito DEV.
//   npm run robustez
//   EMB_PROVEDOR=local npm run robustez          (com vetorial e hibrido)
//   npm run robustez -- --saida <pasta>          (padrao: dados/robustez)
//   npm run robustez -- --sementes 30            (padrao: 5)
//   npm run robustez -- --transcricoes <arquivo> (ASR real, de asr-real.mjs)
//
// Com --transcricoes, as condicoes deixam de ser os niveis do ruido sintetico
// e passam a ser as do arquivo (limpo e cada SNR, com as sementes do ruido), e
// a pergunta medida e o que o Whisper transcreveu. O resto da medida e o mesmo,
// para as duas tabelas serem comparaveis linha a linha.
//
// Para cada nivel de ferramentas/ruido.mjs e cada semente (1 a N, padrao 5),
// troca a pergunta pela versao com ruido e mede:
//   - recuperacao, nas perguntas de manual com fonte canonica: top-1 e top-5
//     da pagina canonica para lexical, lexical + vocabulario, vetorial e
//     hibrido, com as pecas do dominio (criarBuscaManual em manual.js);
//   - ponta a ponta, com o roteador do avaliar na linha de base lexical:
//     roteamento, identificacao do simbolo, recusa, pagina exata.
// Imprime media e faixa entre as sementes e grava quatro CSV: por semente, o
// resumo, as perguntas com ruido, para leitura humana, e o acerto por pergunta.
//
// Todo denominador e fixo: a recuperacao conta toda pergunta de manual com
// fonte canonica, e a pagina ponta a ponta usa paginaExataFixa (nao roteada
// conta como erro). Com o denominador condicional ao roteamento, o ruido que
// derruba o roteamento tiraria do total justamente as perguntas que falham, e
// a perda sumiria da tabela.
//
// O ponta a ponta fica na linha de base lexical mesmo com EMB_PROVEDOR, como
// na ablacao: com o hibrido a confianca heuristica descalibra (ver manual.js),
// e o roteamento mediria a descalibracao em vez do ruido.
//
// So o dev, pelo mesmo motivo da ablacao. Nenhuma chamada de LLM.
//
// Isto mede sensibilidade a uma classe de perturbacao sintetica, nao
// desempenho com reconhecedor de fala real.
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { criarDominioManual, criarBuscaManual } from "../src/dominios/manual.js";
import { criarDominioSimbolos } from "../src/dominios/simbolos.js";
import { criarRoteador } from "../src/dominios/roteador.js";
import { lerCsv, medirCasos, agregar } from "./medicao.mjs";
import { analisarArgumentos, csvCelula, carimboNatal, recusaDoConjunto, registrar } from "./comum.mjs";
import { config } from "../src/config.js";
import { NIVEIS, aplicarRuidoDetalhado } from "./ruido.mjs";

const { recusa, resto: args } = recusaDoConjunto(process.argv.slice(2), {
  reserva: "recusado: a robustez mede so o conjunto dev; a reserva fica intocada, e tudo a contem.",
});
if (recusa) {
  console.error(recusa);
  process.exit(1);
}
let analisados;
try {
  analisados = analisarArgumentos(args, {
    comValor: new Set(["--saida", "--sementes", "--transcricoes"]),
    aceitos: "--saida <pasta>, --sementes <n>, --transcricoes <arquivo>",
  });
} catch (e) {
  console.error(e.message);
  process.exit(1);
}

// As 5 primeiras foram fixadas antes da primeira medida, junto com as regras
// do ruido. Mais sementes sao sempre 1 a N, entao a rodada de 5 continua
// contida em qualquer rodada maior: aumentar n estreita a faixa sem escolher
// quais sementes entram.
const arquivoAsr = analisados.valor("--transcricoes");
if (arquivoAsr && analisados.valor("--sementes") !== null) {
  console.error("--sementes vale para o ruido sintetico; com --transcricoes as sementes sao as do arquivo.");
  process.exit(1);
}
const nSementes = Number(analisados.valor("--sementes") ?? 5);
if (!Number.isInteger(nSementes) || nSementes < 1) {
  console.error(`--sementes precisa ser inteiro >= 1, veio ${analisados.valor("--sementes")}`);
  process.exit(1);
}
const SEMENTES = Array.from({ length: nSementes }, (_, i) => i + 1);

const aqui = path.dirname(fileURLToPath(import.meta.url));
const ler = async (n) => JSON.parse(await readFile(path.join(aqui, "../dados", n), "utf8"));
const indice = await ler("indice.json");
const catalogo = await ler("simbolos.json");
const aparencias = await ler("aparencia.json");
const orientacoes = await ler("orientacao.json");
const vocabulario = await ler("vocabulario.json");

const TODOS = lerCsv(await readFile(path.join(aqui, "../dados/gabarito.csv"), "utf8"));
const casos = TODOS.filter((c) => c.conjunto === "dev");
if (casos.length === 0) {
  console.error('conjunto "dev" vazio. Rode npm run gabarito.');
  process.exit(1);
}
const comCanonica = (c) => c.fonte_canonica && c.fonte_canonica !== "a confirmar";
const casosRecuperacao = casos.filter((c) => c.dominio_esperado === "manual" && comCanonica(c));

// Vetorial so com EMB_PROVEDOR e o servidor de embeddings respondendo. Sem
// ele as colunas faltam com o motivo dito: coluna zerada leria como resultado.
let vetorial = null;
let motivoSemVetorial = null;
const provedorEmb = process.env.EMB_PROVEDOR;
if (!provedorEmb || provedorEmb === "nenhum") {
  motivoSemVetorial = "EMB_PROVEDOR nao definido; rode com EMB_PROVEDOR=local e o servidor de embeddings no ar";
} else {
  const { criarProvedorEmbeddings } = await import("../src/busca/vetorial.js");
  const cfg = config.embeddings[config.embeddings.provedor];
  if (!cfg) {
    motivoSemVetorial = `EMB_PROVEDOR=${provedorEmb} nao e um provedor de embeddings conhecido`;
  } else {
    const provedor = criarProvedorEmbeddings(cfg);
    try {
      await provedor.embutir(["teste"], "query");
      vetorial = { dados: await ler("vetores.json"), provedor };
    } catch (e) {
      motivoSemVetorial = `servidor de embeddings fora do ar em ${cfg.base} (${e.message})`;
    }
  }
}
const busca = criarBuscaManual(indice, vocabulario, vetorial);
if (vetorial && !busca.temVetorial) motivoSemVetorial = "vetores fora de sincronia com o indice; rode npm run embutir";

// Uma pergunta com ruido entra no embedding uma vez so: limpo e igual nas cinco
// sementes, e o mesmo texto pode sair de sementes diferentes.
const cacheVet = new Map();
const vetorialDe = async (p) => {
  if (!cacheVet.has(p)) cacheVet.set(p, await busca.vetorial(p));
  return cacheVet.get(p);
};

const paginasDe = (s) => [...String(s).matchAll(/\d+/g)].map((m) => +m[0]);
const acerta = (lista, esperadas, k) => lista.slice(0, k).some((r) => esperadas.includes(indice.trechos[r.indice].pagina));

const METODOS = ["lexical", "vocabulario", ...(busca.temVetorial ? ["vetorial", "hibrido"] : [])];
// Acerto por pergunta, alem da conta: o intervalo da comparacao entre regimes
// (comparar-asr.mjs) reamostra perguntas, e a conta agregada nao deixa.
const acertos = [];
async function medirRecuperacao(perguntaDe, { nivel, semente }) {
  // top-4 e o que o LLM le (responder envia recuperar(pergunta, 4)); o top-5
  // fica para comparar com as rodadas anteriores a 28/10.
  const contas = Object.fromEntries(METODOS.flatMap((m) => [[`${m}_top1`, 0], [`${m}_top4`, 0], [`${m}_top5`, 0]]));
  for (const c of casosRecuperacao) {
    const p = perguntaDe(c);
    const esperadas = paginasDe(c.fonte_canonica);
    const listas = {
      lexical: busca.lexical(p, 5, { vocabulario: false }),
      vocabulario: busca.lexical(p, 5),
    };
    if (busca.temVetorial) {
      // Falha aqui aborta a rodada: seguir sem o vetorial misturaria sementes
      // medidas com e sem ele na mesma media.
      listas.vetorial = (await vetorialDe(p)).slice(0, 5);
      listas.hibrido = busca.fundir(listas.vocabulario, await vetorialDe(p), 5);
    }
    for (const m of METODOS) {
      const top1 = acerta(listas[m], esperadas, 1);
      const top4 = acerta(listas[m], esperadas, 4);
      const top5 = acerta(listas[m], esperadas, 5);
      if (top1) contas[`${m}_top1`]++;
      if (top4) contas[`${m}_top4`]++;
      if (top5) contas[`${m}_top5`]++;
      acertos.push({ nivel, semente, id: c.id, metodo: m, top1: top1 ? 1 : 0, top4: top4 ? 1 : 0, top5: top5 ? 1 : 0 });
    }
  }
  const n = casosRecuperacao.length;
  return Object.fromEntries(Object.entries(contas).map(([k, a]) => [k, { acertos: a, total: n }]));
}

// O mesmo roteador do avaliar sem EMB_PROVEDOR.
const roteador = criarRoteador([
  criarDominioSimbolos(catalogo, aparencias, orientacoes),
  criarDominioManual(indice, null, vocabulario, null),
], "especificidade");
const PONTA = [
  ["roteamento", "roteamento"],
  ["roteamento_simbolos", "simbolos"],
  ["roteamento_manual", "manual"],
  ["identificacao", "simbolo"],
  ["recusa", "recusa"],
  ["pagina_exata_fixa", "paginaExataFixa"],
  ["pagina_perto_fixa", "paginaPertoFixa"],
];

// Condicao = nivel e semente. No sintetico, os niveis de ruido.mjs; no ASR, as
// condicoes do arquivo na ordem em que aparecem (limpo primeiro, SNR caindo).
let CONDICOES;
let metaAsr = null;
if (arquivoAsr) {
  const asr = JSON.parse(await readFile(path.resolve(arquivoAsr), "utf8"));
  metaAsr = { voz: asr.voz, ...asr.config };
  const porCondicao = new Map();
  for (const t of asr.transcricoes) {
    const chave = `${t.condicao}|${t.semente}`;
    if (!porCondicao.has(chave)) porCondicao.set(chave, { nivel: t.condicao, semente: t.semente, textos: new Map() });
    porCondicao.get(chave).textos.set(t.id, t.texto);
  }
  // Uma pergunta do dev sem transcricao tiraria um caso do denominador so
  // naquela condicao. Arquivo incompleto e recusado, nao medido.
  for (const cond of porCondicao.values()) {
    const faltam = casos.filter((c) => !cond.textos.has(c.id));
    if (faltam.length) {
      console.error(`recusado: ${arquivoAsr} nao tem ${faltam.length} perguntas do dev em ${cond.nivel} semente ${cond.semente} ` +
        `(${faltam.slice(0, 3).map((c) => c.id).join(", ")}...). Termine a rodada com asr-real.mjs --arquivo.`);
      process.exit(1);
    }
  }
  CONDICOES = [...porCondicao.values()].map((cond) => ({ ...cond, texto: (c) => ({ texto: cond.textos.get(c.id), regras: "asr" }) }));
} else {
  CONDICOES = NIVEIS.flatMap((nivel) => SEMENTES.map((semente) => ({ nivel, semente, texto: (c) => {
    const r = aplicarRuidoDetalhado(c.pergunta, nivel, semente);
    return { texto: r.texto, regras: r.alteracoes.map((a) => a.regra).join(" ") };
  } })));
}
const NOMES_NIVEIS = [...new Set(CONDICOES.map((c) => c.nivel))];

const porSemente = [];
const perguntas = [];
for (const { nivel, semente, texto } of CONDICOES) {
  const ruidosas = new Map();
  for (const c of casos) {
    const r = texto(c);
    ruidosas.set(c.id, r.texto);
    perguntas.push({ nivel, semente, id: c.id, dominio: c.dominio_esperado, pergunta: c.pergunta, ruidosa: r.texto,
      regras: r.regras });
  }
  const rec = await medirRecuperacao((c) => ruidosas.get(c.id), { nivel, semente });
  const ag = agregar(await medirCasos(roteador, casos.map((c) => ({ ...c, pergunta: ruidosas.get(c.id) }))));
  const medidas = { ...rec };
  for (const [nome, chave] of PONTA) if (ag[chave]) medidas[nome] = { acertos: ag[chave].acertos, total: ag[chave].total };
  for (const [metrica, m] of Object.entries(medidas)) porSemente.push({ nivel, semente, metrica, ...m });
}

const pct = (m) => (m.total ? (100 * m.acertos) / m.total : 0);
const um = (x) => Math.round(x * 10) / 10;
const ORDEM = [...METODOS.flatMap((m) => [`${m}_top1`, `${m}_top4`, `${m}_top5`]), ...PONTA.map(([n]) => n)];
const resumo = [];
for (const nivel of NOMES_NIVEIS) {
  for (const metrica of ORDEM) {
    const ls = porSemente.filter((l) => l.nivel === nivel && l.metrica === metrica);
    if (ls.length === 0) continue;
    const ps = ls.map(pct);
    resumo.push({ nivel, metrica, n: ls[0].total, media: um(ps.reduce((a, b) => a + b, 0) / ps.length),
      minimo: um(Math.min(...ps)), maximo: um(Math.max(...ps)) });
  }
}

const nSementesMedidas = new Set(CONDICOES.filter((c) => c.nivel !== "limpo").map((c) => c.semente)).size;
console.log(`\nROBUSTEZ no dev, ${casos.length} perguntas, ${nSementesMedidas} sementes, sem LLM`);
if (metaAsr) console.log(`ASR real: voz ${metaAsr.voz}, whisper ${metaAsr.whisper.modelo} ${metaAsr.whisper.compute_type}, ruido ${metaAsr.ruido}`);
console.log(`recuperacao: ${casosRecuperacao.length} perguntas de manual com fonte canonica, pagina canonica no top-1, no top-4 (o que o LLM le) e no top-5`);
console.log("ponta a ponta: roteador do avaliar, linha de base lexical; pagina com denominador fixo");
if (motivoSemVetorial) console.log(`vetorial e hibrido fora: ${motivoSemVetorial}`);
else console.log(`vetorial: ${vetorial.dados.modelo}`);
console.log("celula: media % entre as sementes (minimo a maximo)\n");
const larg = 20;
console.log("metrica".padEnd(22) + "n".padEnd(5) + NOMES_NIVEIS.map((n) => n.padEnd(larg)).join(""));
for (const metrica of ORDEM) {
  const ls = NOMES_NIVEIS.map((nv) => resumo.find((r) => r.nivel === nv && r.metrica === metrica));
  if (!ls[0]) continue;
  console.log(metrica.padEnd(22) + String(ls[0].n).padEnd(5)
    + ls.map((r) => `${r.media} (${r.minimo} a ${r.maximo})`.padEnd(larg)).join(""));
}
console.log(metaAsr
  ? "\nMede ASR real sobre fala sintetizada (uma voz, ruido rosa estacionario), nao fala humana em cabine."
  : "\nMede sensibilidade a uma classe de perturbacao sintetica, nao desempenho com ASR real.");

const pasta = analisados.valor("--saida") ?? path.join(aqui, "../dados/robustez");
await mkdir(pasta, { recursive: true });
// Natal (UTC-3), como as bancadas; o mesmo carimbo nos tres arquivos.
const carimbo = carimboNatal();
const gravar = async (nome, cab, linhas) => {
  const arquivo = path.join(pasta, `${nome}-${carimbo}.csv`);
  await writeFile(arquivo, [cab, ...linhas.map((l) => cab.map((c) => l[c]))].map((l) => l.map(csvCelula).join(",")).join("\n") + "\n", "utf8");
  console.log(`gravado em ${path.relative(process.cwd(), arquivo) || arquivo}`);
};
console.log("");
// O prefixo separa os dois regimes na pasta: comparar-asr.mjs le um de cada.
const prefixo = metaAsr ? "robustez-asr" : "robustez";
await gravar(prefixo, ["nivel", "semente", "metrica", "acertos", "total"], porSemente);
await gravar(`${prefixo}-resumo`, ["nivel", "metrica", "n", "media", "minimo", "maximo"], resumo);
await gravar(`${prefixo}-perguntas`, ["nivel", "semente", "id", "dominio", "pergunta", "ruidosa", "regras"], perguntas);
await gravar(`${prefixo}-acertos`, ["nivel", "semente", "id", "metodo", "top1", "top4", "top5"], acertos);
// No registro vai a media entre as sementes, com a faixa como intervalo: e o
// que a tabela publica. A rodada inteira fica nos CSV pelo carimbo.
await registrar(prefixo, {
  conjunto: "dev",
  config: { carimbo, sementes: nSementesMedidas, vetorial: motivoSemVetorial ? null : vetorial.dados.modelo,
    limiar: config.limiarConfianca, asr: metaAsr },
  medidas: resumo.map((r) => ({ metrica: `${r.nivel}/${r.metrica}`, total: r.n, valor: r.media / 100,
    ic: [r.minimo / 100, r.maximo / 100] })),
});
