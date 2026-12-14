// Sobe o servidor de verdade (processo filho, indice real do manual) duas vezes:
// com LLM_PROVEDOR=NENHUM (caixa alta de proposito: qualquer caixa vale) e sem
// LLM_PROVEDOR nenhum, o padrao de ponta a ponta. Sem rede: busca lexical, sem
// banco, sem voz, sem chave.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import net from "node:net";
import { fileURLToPath } from "node:url";

const cwd = fileURLToPath(new URL("..", import.meta.url));
// Teto por requisicao: servidor travado reprova por assercao, nao pelo tempo do runner.
const espera = () => ({ signal: AbortSignal.timeout(5000) });

const portaLivre = () => new Promise((ok, falha) => {
  const s = net.createServer();
  s.once("error", falha);
  s.listen(0, "127.0.0.1", () => { const { port } = s.address(); s.close(() => ok(port)); });
});

async function subir(provedor) {
  const porta = await portaLivre();
  // Limiar fixo em 0.15: este arquivo testa o formato da resposta sem LLM, nao
  // o ponto de operacao. No limiar padrao (0.275 desde 26/10) "onde fica o
  // macaco" e recusada, e o teste passaria a medir o limiar.
  const env = { ...process.env, PORTA: String(porta), VOZ_PROVEDOR: "nenhum", EMB_PROVEDOR: "nenhum", LIMIAR_CONFIANCA: "0.15" };
  for (const k of ["DATABASE_URL", "GROQ_API_KEY", "OPENAI_API_KEY", "LLM_PROVEDOR"]) delete env[k];
  if (provedor !== undefined) env.LLM_PROVEDOR = provedor;
  const s = { base: `http://127.0.0.1:${porta}`, saida: "" };
  s.filho = spawn(process.execPath, ["src/servidor.js"], { cwd, env });
  s.filho.stdout.on("data", (b) => { s.saida += b; });
  s.filho.stderr.on("data", (b) => { s.saida += b; });
  const fim = Date.now() + 20000;
  while (Date.now() < fim) {
    try { if ((await fetch(`${s.base}/saude`, espera())).ok) return s; } catch { /* ainda subindo */ }
    await new Promise((ok) => setTimeout(ok, 150));
  }
  s.filho.kill();
  throw new Error(`servidor nao subiu: ${s.saida}`);
}

let escolhido, padrao;
before(async () => { [escolhido, padrao] = await Promise.all([subir("NENHUM"), subir(undefined)]); });
after(() => { escolhido?.filho.kill(); padrao?.filho.kill(); });

test("servidor com LLM_PROVEDOR=nenhum: /saude diz llm null e o log explica a escolha", async () => {
  const s = await (await fetch(`${escolhido.base}/saude`, espera())).json();
  assert.equal(s.llm, null);
  assert.match(escolhido.saida, /LLM desligado por escolha \(LLM_PROVEDOR=nenhum\)/);
  assert.doesNotMatch(escolhido.saida, /trecho bruto/);
});

// Desde 27/11 o padrao sem LLM e a resposta extrativa: uma ou duas frases
// literais do trecho, com a pagina, e nao so a citacao da pagina.
test("servidor com LLM_PROVEDOR=nenhum: pergunta do manual devolve frase do manual com a pagina do trecho", async () => {
  const r = await (await fetch(`${escolhido.base}/perguntar?q=${encodeURIComponent("onde fica o macaco")}`, espera())).json();
  assert.match(r.resposta.texto, /^Segundo o manual, na página 163: [A-ZÀ-Ú].*macaco.*\.$/);
  assert.match(r.resposta.fonte, /^manual, pagina 163 \(frase do manual, sem LLM\)$/);
  // Cada frase falada e literal do trecho limpo.
  assert.ok(Array.isArray(r.resposta.extrativa.frases) && r.resposta.extrativa.frases.length >= 1);
  for (const f of r.resposta.extrativa.frases) assert.ok(r.resposta.texto.includes(f));
  // O README promete o trecho cru no /perguntar, para depurar.
  assert.equal(typeof r.resposta.trecho, "string");
  assert.ok(r.resposta.trecho.length > 0 && r.resposta.trecho.length <= 400);
});

// Quem pos LLM_PROVEDOR=groq no .env e rodou npm start nao escolheu nenhum: o
// log nao pode dizer que escolheu, e precisa apontar que o .env nao foi lido.
test("servidor sem LLM_PROVEDOR: cai no padrao nenhum e o log diz que nao foi escolha", async () => {
  const s = await (await fetch(`${padrao.base}/saude`, espera())).json();
  assert.equal(s.llm, null);
  assert.doesNotMatch(padrao.saida, /por escolha/);
  assert.match(padrao.saida, /LLM_PROVEDOR nao definido, padrao nenhum/);
  assert.match(padrao.saida, /--env-file=\.env/);
});
