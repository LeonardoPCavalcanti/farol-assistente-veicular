// Painel simulado: qual luz esta acesa, por imagem, sem carro
// (docs/rodadas/planos/2026-11-06-painel-simulado.md).
//
//   npm run painel                     gera (se faltar), roda B1 e B2, registra
//   npm run painel -- --sem-nuvem      so o B1, que e local
//   npm run painel -- --regerar        refaz as imagens antes
//   npm run painel -- --so-visao       nao registra o B1 de novo
//
// B1 e o molde em Python (ferramentas/painel/molde.py); B2 e o modelo de visao
// da Groq com o painel e a folha numerada na mesma mensagem.
import { spawn } from "node:child_process";
import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { analisarArgumentos, carimboNatal, csvCelula, registrar } from "./comum.mjs";
import { wilson } from "./proporcoes.mjs";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const PASTA = path.resolve(aqui, "../dados/painel");
const PYTHON = path.join(aqui, ".venv-painel", process.platform === "win32" ? "Scripts/python.exe" : "bin/python");
const SIMBOLOS = JSON.parse(await readFile(path.resolve(aqui, "../dados/simbolos.json"), "utf8")).simbolos;
const PARAR = new Set(SIMBOLOS.filter((s) => s.nao_prosseguir).map((s) => s.id));
// Mesmo glifo, separados so pelo contexto (adendo do plano).
const GEMEOS = new Set([26, 27]);

const PERGUNTA = "A primeira imagem e o painel de instrumentos de um carro. A segunda e o catalogo das 35 luzes "
  + "de advertencia deste carro, cada uma com seu numero. Diga quais luzes do catalogo estao acesas no painel. "
  + 'Responda so com JSON no formato {"acesas": [numeros]}; se nenhuma luz do catalogo estiver acesa, {"acesas": []}.';

const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms));

function python(script, argumentos) {
  return new Promise((ok, falha) => {
    const p = spawn(PYTHON, [path.join(aqui, "painel", script), ...argumentos], { stdio: ["ignore", "pipe", "inherit"] });
    let saida = "";
    p.stdout.on("data", (d) => { saida += d; });
    p.on("error", falha);
    p.on("exit", (c) => (c === 0 ? ok(saida) : falha(new Error(`${script} saiu com ${c}`))));
  });
}

async function existe(p) {
  try { await access(p); return true; } catch { return false; }
}

// Le os ids de uma resposta do modelo; null se nao veio o JSON pedido.
export function lerAcesas(texto) {
  const m = [...String(texto).matchAll(/\{[^{}]*"acesas"\s*:\s*\[([^\]]*)\][^{}]*\}/g)].at(-1);
  if (!m) return null;
  const ids = m[1].split(",").map((s) => Number(s.trim())).filter((n) => Number.isInteger(n) && n >= 1 && n <= 35);
  return [...new Set(ids)].sort((a, b) => a - b);
}

async function perguntarAoModelo(modelo, imagem, catalogo) {
  const chave = process.env.GROQ_API_KEY;
  if (!chave) throw new Error("GROQ_API_KEY ausente: rode com o .env ou use --sem-nuvem");
  const url = (b, tipo) => ({ type: "image_url", image_url: { url: `data:${tipo};base64,${b.toString("base64")}` } });
  const corpo = JSON.stringify({
    model: modelo, temperature: 0, max_tokens: 300, reasoning_format: "hidden",
    messages: [{ role: "user", content: [
      { type: "text", text: PERGUNTA },
      url(imagem.dados, imagem.tipo), url(catalogo, "image/png")] }],
  });
  for (let tentativa = 1; ; tentativa++) {
    const t0 = performance.now();
    const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST", headers: { Authorization: `Bearer ${chave}`, "Content-Type": "application/json" }, body: corpo,
    });
    const ms = performance.now() - t0;
    const j = await r.json().catch(() => ({}));
    if (r.ok) return { texto: j.choices?.[0]?.message?.content ?? "", ms };
    // 429 por minuto e passageiro: a propria mensagem diz quanto esperar. O
    // limite da chave em 06/11 era 7.000 tokens de entrada por minuto, e cada
    // painel com a folha gasta perto de 1.600.
    if ((r.status === 429 || r.status >= 500) && tentativa < 8) {
      const s = Number(/try again in ([\d.]+)s/.exec(j.error?.message ?? "")?.[1] ?? r.headers.get("retry-after") ?? 15);
      await esperar(Math.ceil(s * 1000) + 500);
      continue;
    }
    throw new Error(`groq ${r.status}: ${j.error?.message ?? "sem corpo"}`);
  }
}

const igual = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

function resumir(linhas, campo) {
  const grupos = new Map();
  for (const l of linhas) for (const g of [l.condicao, "total", ...(l.verdade.some((i) => GEMEOS.has(i)) ? [] : ["total_sem_26_27"])]) {
    if (!grupos.has(g)) grupos.set(g, []);
    grupos.get(g).push(l);
  }
  const medidas = [];
  for (const [g, ls] of grupos) {
    const acertos = ls.filter((l) => l[campo] && igual(l[campo], l.verdade)).length;
    const w = wilson(acertos, ls.length);
    medidas.push({ metrica: `${g}/acerto`, acertos, total: ls.length, valor: w.p, ic: [w.baixo, w.alto] });
  }
  // Luz de "nao prosseguir" acesa que a resposta nao trouxe: o erro que importa.
  const comParar = linhas.filter((l) => l.verdade.some((i) => PARAR.has(i)));
  const perdidas = comParar.filter((l) => l.verdade.some((i) => PARAR.has(i) && !(l[campo] ?? []).includes(i))).length;
  medidas.push({ metrica: "parar_nao_reconhecida", acertos: perdidas, total: comParar.length, valor: perdidas / comParar.length });
  const recusas = linhas.filter((l) => !l[campo] || l[campo].length === 0).length;
  medidas.push({ metrica: "recusa_ou_vazio", acertos: recusas, total: linhas.length, valor: recusas / linhas.length });
  const ms = linhas.map((l) => l[`${campo}_ms`]).filter(Number.isFinite).sort((a, b) => a - b);
  medidas.push({ metrica: "mediana_ms", valor: ms[Math.floor(ms.length / 2)] });
  return medidas;
}

function imprimir(nome, medidas) {
  console.log(`\n${nome}`);
  for (const m of medidas) {
    const ic = m.ic ? ` [${(m.ic[0] * 100).toFixed(0)}%, ${(m.ic[1] * 100).toFixed(0)}%]` : "";
    const conta = m.total != null ? ` ${m.acertos}/${m.total}` : "";
    console.log(`  ${m.metrica.padEnd(28)}${conta.padEnd(9)} ${m.metrica === "mediana_ms" ? m.valor.toFixed(0) + " ms" : (m.valor * 100).toFixed(1) + "%"}${ic}`);
  }
}

async function main() {
  const args = analisarArgumentos(process.argv.slice(2), {
    comValor: new Set(["--modelo"]),
    booleanas: new Set(["--sem-nuvem", "--regerar", "--so-visao"]),
    aceitos: "--modelo, --sem-nuvem, --regerar, --so-visao",
  });
  // O unico modelo da chave que aceitava imagem em 06/11.
  const modelo = args.valor("--modelo") ?? "qwen/qwen3.8-27b";
  const manifestoArq = path.join(PASTA, "manifesto.json");
  if (args.tem("--regerar") || !(await existe(manifestoArq))) await python("gerar.py", [PASTA]);
  const manifesto = JSON.parse(await readFile(manifestoArq, "utf8"));
  const linhas = manifesto.imagens.map((i) => ({ arquivo: i.arquivo, condicao: i.condicao, verdade: i.ids }));
  const porArquivo = new Map(linhas.map((l) => [l.arquivo, l]));

  for (const s of (await python("molde.py", [manifestoArq])).trim().split("\n")) {
    const r = JSON.parse(s);
    Object.assign(porArquivo.get(r.arquivo), { b1: r.ids, b1_ms: r.ms, b1_pontuacao: r.regioes[0]?.pontuacao ?? 0 });
  }
  const config = { semente: manifesto.semente, imagens: linhas.length, contraste: 55, area_minima: 30 };
  const b1 = resumir(linhas, "b1");
  imprimir("B1, molde", b1);
  // --so-visao: o B1 ja tem linha desta semente; roda de novo so para o CSV.
  if (!args.tem("--so-visao")) await registrar("painel-simulado", { conjunto: "painel-sim", config: { ...config, braco: "molde" }, medidas: b1 });

  if (!args.tem("--sem-nuvem")) {
    const catalogo = await readFile(path.join(PASTA, "catalogo.png"));
    let feitas = 0;
    for (const l of linhas) {
      const dados = await readFile(path.join(PASTA, l.arquivo));
      const r = await perguntarAoModelo(modelo, { dados, tipo: l.arquivo.endsWith(".jpg") ? "image/jpeg" : "image/png" }, catalogo);
      Object.assign(l, { b2: lerAcesas(r.texto), b2_ms: r.ms, b2_bruto: r.texto.slice(0, 200) });
      if (++feitas % 20 === 0) console.log(`B2: ${feitas}/${linhas.length}`);
    }
    const b2 = resumir(linhas, "b2");
    b2.push({ metrica: "formato_invalido", acertos: linhas.filter((l) => l.b2 === null).length, total: linhas.length,
      valor: linhas.filter((l) => l.b2 === null).length / linhas.length });
    imprimir(`B2, visao (${modelo})`, b2);
    await registrar("painel-simulado", { conjunto: "painel-sim", config: { ...config, braco: "visao", modelo }, medidas: b2 });
  }

  // Curva do B1: cobertura contra acerto pela pontuacao, nas de uma luz so.
  const simples = linhas.filter((l) => l.condicao !== "multipla").sort((a, b) => b.b1_pontuacao - a.b1_pontuacao);
  console.log("\nB1, cobertura x acerto (uma luz so, pela pontuacao)");
  for (const c of [0.5, 0.8, 0.9, 1]) {
    const k = Math.round(simples.length * c);
    const a = simples.slice(0, k).filter((l) => igual(l.b1, l.verdade)).length;
    console.log(`  ${(c * 100).toFixed(0)}% das imagens: ${a}/${k} = ${((a / k) * 100).toFixed(1)}%`);
  }

  await mkdir(PASTA, { recursive: true });
  const colunas = ["arquivo", "condicao", "verdade", "b1", "b1_ms", "b1_pontuacao", "b2", "b2_ms", "b2_bruto"];
  const csv = [colunas.join(","), ...linhas.map((l) => colunas.map((c) => csvCelula(Array.isArray(l[c]) ? l[c].join(" ") : l[c] ?? "")).join(","))];
  const arq = path.join(PASTA, `resultado-${carimboNatal()}.csv`);
  await writeFile(arq, csv.join("\n") + "\n", "utf8");
  console.log(`\nimagem a imagem: ${path.relative(process.cwd(), arq)}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
