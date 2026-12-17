// Configuracao por variaveis de ambiente. Nenhuma chave fica no codigo.
import { resolverVoz } from "./provedores/vozes.js";
import { readFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// O servidor nao carrega o .env, para o provedor de LLM nao mudar sem aviso
// entre medidas. A unica linha lida de la e API_TOKEN, que so decide quem
// entra.
export function tokenDoEnv(texto) {
  for (const linha of String(texto ?? "").split(/\r?\n/)) {
    const m = /^\s*API_TOKEN\s*=\s*(.*?)\s*$/.exec(linha);
    if (m) return m[1].replace(/^(["'])(.*)\1$/, "$2") || null;
  }
  return null;
}

export function lerTokenDoEnv(caminho = fileURLToPath(new URL("../.env", import.meta.url))) {
  try {
    return tokenDoEnv(readFileSync(caminho, "utf8"));
  } catch {
    return null;
  }
}

// API_TOKEN no ambiente (mesmo vazio) vale mais que o do .env.
export const escolherToken = (ambiente, doArquivo) =>
  ambiente !== undefined ? ambiente.trim() || null : doArquivo();

const vozEscolhida = resolverVoz(process.env.VOZ);

export const config = {
  porta: Number(process.env.PORTA ?? 8787),
  // Sem token, so o proprio computador acessa (src/acesso.js).
  tokenApi: escolherToken(process.env.API_TOKEN, lerTokenDoEnv),

  // Provedor de LLM: nenhum (padrao), groq, openai ou local. Os tres falam a
  // API da OpenAI; muda a base e o modelo. Com `nenhum` o servidor nao chama
  // modelo e a resposta do manual e extrativa.
  llm: {
    provedor: process.env.LLM_PROVEDOR ?? "nenhum",
    openai: {
      base: "https://api.openai.com/v1",
      chave: process.env.OPENAI_API_KEY,
      modelo: process.env.OPENAI_MODELO ?? "gpt-4o-mini",
    },
    groq: {
      base: "https://api.groq.com/openai/v1",
      chave: process.env.GROQ_API_KEY,
      // O llama-3.3-70b foi desligado pela Groq em 08/2026.
      modelo: process.env.GROQ_MODELO ?? "openai/gpt-oss-20b",
      // Vazio desliga. `low` evita esperar um raciocinio longo.
      raciocinio: process.env.GROQ_RACIOCINIO ?? "low",
    },

    // Ollama ou llama.cpp em modo servidor, pela mesma API. Sem chave.
    local: {
      base: process.env.LOCAL_BASE ?? "http://localhost:11434/v1",
      chave: "nenhuma",
      modelo: process.env.LOCAL_MODELO ?? "qwen2.5:1.5b-instruct",
      local: true,
    },
  },

  // Qual extracao do manual ler, em dados/. INDICE=indice-v2.json e
  // VETORES=vetores-v2.json usam a reextracao sem apagar a original.
  // A Groq nao tem embeddings; a busca lexical funciona sem chave.
  indiceArquivo: process.env.INDICE || "indice.json",
  vetoresArquivo: process.env.VETORES || "vetores.json",

  embeddings: {
    provedor: process.env.EMB_PROVEDOR ?? "nenhum",

    // multilingual-e5-small, servido por ferramentas/embeddings-local.py.
    local: {
      base: process.env.EMB_BASE ?? "http://localhost:8099/v1",
      chave: "nenhuma",
      modelo: "multilingual-e5-small",
      prefixos: true, // a familia e5 exige "query: " e "passage: "
    },

    ollama: {
      base: process.env.EMB_BASE ?? "http://localhost:11434/v1",
      chave: "nenhuma",
      modelo: process.env.EMB_MODELO ?? "bge-m3",
      prefixos: false,
    },

    openai: {
      base: "https://api.openai.com/v1",
      chave: process.env.OPENAI_API_KEY,
      modelo: process.env.EMB_MODELO ?? "text-embedding-3-small",
      prefixos: false,
    },
  },

  // Abaixo deste limiar o roteador recusa. Escolhido na curva do conjunto de
  // desenvolvimento (npm run curva), com resposta indevida custando 10 vezes
  // uma recusa indevida. Vale tambem para a busca hibrida.
  limiarConfianca: Number(process.env.LIMIAR_CONFIANCA ?? 0.275),

  // Opcoes do contexto entregue ao modelo, desligadas por padrao: trechos
  // vizinhos ao primeiro achado, ou a secao inteira em perguntas de
  // procedimento.
  buscaVizinhos: process.env.BUSCA_VIZINHOS === "1",

  buscaSecao: process.env.BUSCA_SECAO === "1",

  // Telemetria: casa por palavra inteira e vem depois do manual.
  // CONECT2AI_CASAMENTO=substring e CONECT2AI_ANTES_DO_MANUAL=1 voltam ao
  // arranjo antigo.
  casamentoConect2ai: process.env.CONECT2AI_CASAMENTO === "substring" ? "substring" : "palavra",
  manualAntesDoConect2ai: process.env.CONECT2AI_ANTES_DO_MANUAL !== "1",

  // Variantes medidas e nao adotadas, desligadas por padrao.
  alertaEmTodos: process.env.ALERTA_EM_TODOS === "1",
  alertaNaRecusa: process.env.ALERTA_NA_RECUSA === "1",
  reivindicacao: process.env.REIVINDICACAO === "1",
  // Guarda de seguranca: impede a telemetria de responder a pergunta de
  // seguranca que o manual recusou. GUARDA_DE_SEGURANCA=0 desliga.
  guardaDeSeguranca: process.env.GUARDA_DE_SEGURANCA !== "0",

  // Sem LLM, "extrativa" fala frases do trecho; "pagina" fala so a pagina.
  respostaSemLlm: process.env.RESPOSTA_SEM_LLM === "pagina" ? "pagina" : "extrativa",

  // PORTEIRO=embeddings liga o porteiro de escopo (busca/escopo.js), que
  // precisa do servico local de embeddings. PORTEIRO_PISO e o percentil do
  // piso opcional.
  // CAPTURA_SIMBOLOS escolhe a regra de entrada do dominio das luzes:
  // "formas" (padrao), "combinada", "estrita" ou "atual" (a primeira).
  capturaSimbolos: ["atual", "estrita", "combinada"].includes(process.env.CAPTURA_SIMBOLOS) ? process.env.CAPTURA_SIMBOLOS : "formas",

  porteiro: {
    modo: process.env.PORTEIRO === "embeddings" ? "embeddings" : "nenhum",
    piso: process.env.PORTEIRO_PISO ? Number(process.env.PORTEIRO_PISO) : null,
    arquivo: "escopo/vetores-escopo.json",
  },

  // Voz no servidor (provedores/voz.js). Padrao "nenhum": o celular fala.
  // VOZ=<nome> (provedores/vozes.js) escolhe provedor e voz de uma vez.
  // Caminhos relativos partem de servidor/.
  voz: {
    nome: vozEscolhida?.nome ?? null,
    provedor: vozEscolhida?.provedor ?? process.env.VOZ_PROVEDOR ?? "nenhum",
    piper: {
      python: process.env.PIPER_PYTHON ?? (vozEscolhida?.provedor === "piper" ? "ferramentas/voz/.venv/Scripts/python.exe" : "python"),
      modelo: vozEscolhida?.modelo ?? process.env.PIPER_MODELO ?? "ferramentas/voz/pt_BR-faber-medium.onnx",
      // Teto por frase; so estoura com o Python travado.
      limiteMs: Number(process.env.PIPER_LIMITE_MS ?? 10000),
    },
    // Kokoro pelo Voicebox, em CPU: mais lento, teto maior.
    voicebox: {
      base: process.env.VOICEBOX_URL ?? "http://127.0.0.1:17493",
      voz: (vozEscolhida?.provedor === "voicebox" ? vozEscolhida.voz : null) ?? process.env.VOICEBOX_VOZ ?? "pf_dora",
      taxa: Number(process.env.VOICEBOX_TAXA ?? 24000),
      limiteMs: Number(process.env.VOICEBOX_LIMITE_MS ?? 20000),
    },
    // Supertonic 3, servido a parte com: supertonic serve --port 7788.
    supertonic: {
      base: process.env.SUPERTONIC_URL ?? "http://127.0.0.1:7788",
      voz: (vozEscolhida?.provedor === "supertonic" ? vozEscolhida.voz : null) ?? process.env.SUPERTONIC_VOZ ?? "F1",
      taxa: Number(process.env.SUPERTONIC_TAXA ?? 44100),
      limiteMs: Number(process.env.SUPERTONIC_LIMITE_MS ?? 20000),
    },
  },
};

export async function carregarJson(caminhoRelativo) {
  const url = new URL(caminhoRelativo, import.meta.url);
  return JSON.parse(await readFile(url, "utf8"));
}
