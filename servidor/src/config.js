// Configuracao por ambiente. Nenhuma chave vive no codigo.
import { resolverVoz } from "./provedores/vozes.js";
import { readFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// O servidor nao le o .env (README, "Por que o servidor nao le o .env"): o
// LLM_PROVEDOR e as chaves de la mudariam o modelo medido em silencio. A
// excecao e o API_TOKEN, que so decide quem entra e nao muda resposta
// nenhuma. Ate 06/11 o README mandava por o token no .env, o npm start nao o
// lia, e o telefone so conectava pelo cabo (loopback). Daqui sai SO essa
// linha; o resto do arquivo nao entra no processo.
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

// O ambiente manda: API_TOKEN definido no shell (ate vazio, para desligar)
// vale mais que o .env.
export const escolherToken = (ambiente, doArquivo) =>
  ambiente !== undefined ? ambiente.trim() || null : doArquivo();

const vozEscolhida = resolverVoz(process.env.VOZ);

export const config = {
  porta: Number(process.env.PORTA ?? 8787),
  // Token de quem chega de fora da maquina (src/acesso.js). Sem ele, so o
  // proprio computador fala com o servidor.
  tokenApi: escolherToken(process.env.API_TOKEN, lerTokenDoEnv),

  // Provedor de LLM. Groq e OpenAI falam a mesma API, entao trocar e so mudar
  // a base e o modelo. Isso nao e conveniencia: torna "qual modelo" uma
  // variavel medida do cartao B7 em vez de uma escolha fixa enterrada no codigo.
  //
  // O padrao e `nenhum`: a demonstracao roda sem LLM e sem rede, e a pergunta
  // do manual responde citando a pagina. `nenhum` e uma escolha valida, nao um
  // provedor: o servidor nao chama criarLLM. groq, openai e local ligam a
  // resposta redigida.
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
      // O llama-3.3-70b-versatile devolve 404 (verificado em 25/10/2026) porque a
      // Groq o desligou em 16/08/2026 e indica o gpt-oss-120b no lugar (pagina de
      // deprecations, conferida em 04/11/2026). O gpt-oss-20b responde e e
      // modelo de raciocinio; nem ele nem o whisper-large-v3-turbo tem data de
      // desligamento.
      modelo: process.env.GROQ_MODELO ?? "openai/gpt-oss-20b",
      // Vazio desliga (o campo nao vai no corpo). `low` evita que o primeiro
      // token de conteudo espere um raciocinio longo.
      raciocinio: process.env.GROQ_RACIOCINIO ?? "low",
    },

    // Inferencia local, via Ollama ou llama.cpp em modo servidor. Os dois
    // expoem a API da OpenAI, entao este provedor nao precisou de uma linha de
    // codigo nova: e so outra base e outro modelo.
    //
    // Isso e a ADR 11 se demonstrando. A afirmacao era que acrescentar
    // inferencia local seria implementar a porta ProvedorDeLLM, sem tocar em
    // dominio nenhum. Foi uma entrada de configuracao.
    //
    // Nao exige chave: por isso `chave` e um literal e nao uma variavel de
    // ambiente. A verificacao de chave em provedores/llm.js pula quem declara
    // `local: true`.
    local: {
      base: process.env.LOCAL_BASE ?? "http://localhost:11434/v1",
      chave: "nenhuma",
      modelo: process.env.LOCAL_MODELO ?? "qwen2.5:1.5b-instruct",
      local: true,
    },
  },

  // Embeddings. ATENCAO: a Groq nao oferece embeddings, so inferencia de LLM.
  // Entao o indice vetorial depende da OpenAI mesmo quando o dialogo roda na
  // Groq. A busca lexical funciona sem chave nenhuma e e a linha de base.
  // Qual extracao do manual o servidor le, em dados/. O padrao e o indice com
  // que todas as medidas ate 27/11 foram feitas; INDICE=indice-v2.json e
  // VETORES=vetores-v2.json trocam os dois sem apagar o anterior, para que as
  // medidas antigas continuem refaziveis.
  indiceArquivo: process.env.INDICE || "indice.json",
  vetoresArquivo: process.env.VETORES || "vetores.json",

  embeddings: {
    provedor: process.env.EMB_PROVEDOR ?? "nenhum",

    // Local, de graca, offline. Foi com este que a comparacao de 22/10 foi
    // medida: multilingual-e5-small quantizado, 118 MB, servido por
    // ferramentas/embeddings-local.py.
    local: {
      base: process.env.EMB_BASE ?? "http://localhost:8099/v1",
      chave: "nenhuma",
      modelo: "multilingual-e5-small",
      prefixos: true, // a familia e5 exige "query: " e "passage: "
    },

    // Ollama, tambem local e de graca. bge-m3 e multilingue e maior.
    ollama: {
      base: process.env.EMB_BASE ?? "http://localhost:11434/v1",
      chave: "nenhuma",
      modelo: process.env.EMB_MODELO ?? "bge-m3",
      prefixos: false,
    },

    // OpenAI. Custa centavos para este corpus: indexar as 791 passagens do
    // manual sai por menos de um centavo de dolar com text-embedding-3-small.
    // O obstaculo real nao e o preco por chamada, e o credito minimo da conta.
    openai: {
      base: "https://api.openai.com/v1",
      chave: process.env.OPENAI_API_KEY,
      modelo: process.env.EMB_MODELO ?? "text-embedding-3-small",
      prefixos: false,
    },
  },

  // Limiar abaixo do qual o roteador prefere recusar a arriscar uma resposta
  // errada sobre o veiculo.
  //
  // Reescolhido em 26/10 so do dev, com o custo declarado antes de medir
  // (docs/rodadas/planos/2026-10-26-limiar-por-classe.md): responder fora
  // de escopo custa 10 vezes recusar pergunta legitima. Na curva do dev
  // (npm run curva), com a constante de massa em 7, o menor custo e 0.275:
  // manual 8/24, recusa 14/14, simbolos 20/20.
  //
  // O 0.15 anterior saiu da varredura de 22/10 sobre as 90 perguntas, no mesmo
  // commit da particao (9525f9e), entao com a reserva dentro. No dev ele nao
  // era o melhor ponto para peso nenhum: 0.10 ganha com w de 1 a 3, 0.275 com
  // w de 5 ou 10. Limiar por classe (alerta contra resto) foi registrado como
  // hipotese e parou na regra: so 1 pergunta fora de escopo do dev cai na
  // classe com alerta.
  //
  // O caminho para atender mais sem responder errado nao e esta constante, que
  // so desliza sobre a curva: e deslocar a curva, com a recusa do proprio LLM.
  // So vale depois de medido na reserva, em marco.
  //
  // O 0.275 saiu da curva lexical. Com EMB_PROVEDOR ligado vale o mesmo
  // limiar: pela curva hibrida de 04/11 (plano 2026-11-04-curva-hibrida) o
  // ponto de menor custo e o mesmo, com manual 7/24 (perde a G031, cujo
  // trecho vencedor muda na fusao) e recusa 14/14. Custo 18 contra 17.
  limiarConfianca: Number(process.env.LIMIAR_CONFIANCA ?? 0.275),

  // Contexto do LLM com o trecho anterior e o seguinte do primeiro achado, no
  // lugar dos dois ultimos (rodada 3, plano 2026-10-28-instrucao-executavel).
  // Procedimento longo, como a troca de roda, ocupa uns 8 trechos seguidos e
  // os 4 achados nem sempre estao em sequencia. Desligado ate a medida.
  buscaVizinhos: process.env.BUSCA_VIZINHOS === "1",

  // Contexto do LLM com a secao inteira do achado nas perguntas de
  // procedimento (plano 2026-10-29-recuperacao-por-secao). Desligado ate a
  // medida da rodada 4.
  buscaSecao: process.env.BUSCA_SECAO === "1",

  // Interferencia do segundo dominio (plano
  // 2026-11-05-interferencia-entre-dominios). O Glasses2Car casa por
  // substring, e o conect2ai entrou antes do manual em 31/10. Pela regra do
  // plano, desde 05/11 o padrao e o braco A3: palavra inteira e o manual antes
  // (roubo nas sondas 16/20 para 8/20, dev igual). CONECT2AI_CASAMENTO=substring
  // e CONECT2AI_ANTES_DO_MANUAL=1 voltam ao de 31/10.
  casamentoConect2ai: process.env.CONECT2AI_CASAMENTO === "substring" ? "substring" : "palavra",
  manualAntesDoConect2ai: process.env.CONECT2AI_ANTES_DO_MANUAL !== "1",

  // Alerta de parada (plano 2026-11-05-alerta-de-parada). Desligados ate a
  // medida: lido em todos os trechos entregues, e mantido na recusa.
  alertaEmTodos: process.env.ALERTA_EM_TODOS === "1",
  alertaNaRecusa: process.env.ALERTA_NA_RECUSA === "1",
  // Reivindicacao por cobertura entre dominios (plano 2026-11-05-
  // reivindicacao-por-cobertura). Desligada ate a medida.
  reivindicacao: process.env.REIVINDICACAO === "1",
  // Guarda de seguranca (plano 2026-11-05-guarda-de-seguranca): ligada por
  // padrao desde a medida de 05/11 (W1 a W5 confirmadas). GUARDA_DE_SEGURANCA=0
  // volta ao roteamento de antes, que as conferencias antigas usam.
  guardaDeSeguranca: process.env.GUARDA_DE_SEGURANCA !== "0",

  // Resposta do manual sem LLM (plano 2026-11-27-resposta-extrativa): "pagina"
  // fala so a pagina; "extrativa" fala uma ou duas frases literais do trecho.
  // Padrao desde a medida de 27/11; RESPOSTA_SEM_LLM=pagina volta ao de antes.
  respostaSemLlm: process.env.RESPOSTA_SEM_LLM === "pagina" ? "pagina" : "extrativa",

  // Porteiro de escopo (plano 2026-11-27-porteiro-de-escopo, src/busca/escopo.js):
  // veta no dominio do manual a pergunta cujo exemplo mais parecido e de fora.
  // Desligado por padrao. PORTEIRO=embeddings liga e exige o servico local de
  // embeddings (o mesmo e5 dos exemplos). PORTEIRO_PISO e o percentil do piso
  // opcional (5 ou 10 no plano); sem ele vale so o vizinho mais proximo.
  // Entrada do dominio de simbolos (plano 2026-11-27-captura-pelo-dominio-de-simbolos):
  // "atual" aceita qualquer pergunta com cor ou palavra de pista; "estrita"
  // exige que as pistas se combinem.
  // "combinada" e a segunda regra (plano 2026-11-27-captura-de-simbolos-segunda-regra)
  // e o padrao desde o segundo marco (plano 2026-11-27-segundo-marco).
  // CAPTURA_SIMBOLOS=atual volta a entrada anterior, a de todas as medidas
  // ate o marco de 26/11, que as conferencias antigas fixam.
  // "formas" e a terceira regra (plano 2026-11-27-entrada-de-simbolos-variacoes-de-forma)
  // e o padrao desde o terceiro marco: a combinada, padrao por algumas horas,
  // recusava luz descrita no plural ou com "como procedo".
  capturaSimbolos: ["atual", "estrita", "combinada"].includes(process.env.CAPTURA_SIMBOLOS) ? process.env.CAPTURA_SIMBOLOS : "formas",

  porteiro: {
    modo: process.env.PORTEIRO === "embeddings" ? "embeddings" : "nenhum",
    piso: process.env.PORTEIRO_PISO ? Number(process.env.PORTEIRO_PISO) : null,
    arquivo: "escopo/vetores-escopo.json",
  },

  // Voz no servidor (provedores/voz.js). "nenhum" e o padrao: o aplicativo
  // fala as `parcial` com o TTS do Android. Caminhos relativos valem a partir
  // de servidor/.
  // VOZ=<nome curto> (provedores/vozes.js: dora, alex, santa, faber, cadu,
  // jeff, f1 a f5, m1 a m5) escolhe provedor e voz de uma vez e vence as variaveis por
  // provedor. Com VOZ de piper, o Python padrao e o da .venv de ferramentas/voz.
  voz: {
    nome: vozEscolhida?.nome ?? null,
    provedor: vozEscolhida?.provedor ?? process.env.VOZ_PROVEDOR ?? "nenhum",
    piper: {
      python: process.env.PIPER_PYTHON ?? (vozEscolhida?.provedor === "piper" ? "ferramentas/voz/.venv/Scripts/python.exe" : "python"),
      modelo: vozEscolhida?.modelo ?? process.env.PIPER_MODELO ?? "ferramentas/voz/pt_BR-faber-medium.onnx",
      // Teto por frase. Uma frase normal saiu em cerca de 600 ms aquecida e
      // 3,7 s fria (25/10); 10 s so estoura com o Python travado.
      limiteMs: Number(process.env.PIPER_LIMITE_MS ?? 10000),
    },
    // Voicebox local (provedores/voz-voicebox.js). Kokoro em CPU: uma frase
    // curta saiu em 1,3 s aquecida e 6,5 s fria (28/10), dai o teto maior.
    voicebox: {
      base: process.env.VOICEBOX_URL ?? "http://127.0.0.1:17493",
      voz: (vozEscolhida?.provedor === "voicebox" ? vozEscolhida.voz : null) ?? process.env.VOICEBOX_VOZ ?? "pf_dora",
      taxa: Number(process.env.VOICEBOX_TAXA ?? 24000),
      limiteMs: Number(process.env.VOICEBOX_LIMITE_MS ?? 20000),
    },
    // Supertonic 3 local (provedores/voz-supertonic.js), em CPU. Sobe a parte:
    // supertonic serve --port 7788.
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
