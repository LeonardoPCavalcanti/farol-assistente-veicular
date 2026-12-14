// Nucleo testavel de `npm run contexto` (ferramentas/medir-contexto.mjs): sorteio,
// medicao de uma chamada, metricas de fundamentacao, resumo e CSV. Fica fora da
// CLI para os testes rodarem com um LLM falso, sem rede e sem processo filho.
import { tokenizar } from "../src/busca/lexical.js";
import { SISTEMA, ESTRATEGIAS, montarMensagens } from "../src/dominios/contexto-manual.js";
import { percentil, mediana, regressaoLinear } from "../src/telemetria/estatistica.js";
import { csvCelula, carimboNatal, dataNatal } from "./comum.mjs";

export { carimboNatal, dataNatal };

export const COLUNAS = ["caso", "estrategia", "provedor", "modelo", "raciocinio", "tokens_sistema", "tokens_prompt",
  "ttft_qualquer_ms", "ttft_ms", "ms_por_token", "pagina_ok", "cobertura", "erro", "repeticoes"];

// Com raciocinio o modelo gasta tokens pensando antes do conteudo: com o limite
// de 8 do caso sem raciocinio ele esgota tudo e o conteudo nunca chega.
const MAX_TOKENS_SEM_RACIOCINIO = 8;
const MAX_TOKENS_COM_RACIOCINIO = 400;
// "none" e "nenhum" mandam ao provedor o pedido de desligar o raciocinio (e o que
// desliga o do qwen3), entao a chamada se comporta como a de modelo sem raciocinio:
// 8 tokens bastam e nao ha segundo ajuste. O valor literal continua na coluna e no
// nome do arquivo, porque registra o que foi enviado. Fica num lugar so para o
// limite de tokens, o aquecimento e o resumo nunca discordarem.
export function raciocinaDeVerdade(raciocinio) {
  const r = String(raciocinio ?? "").trim().toLowerCase();
  // "nenhum" aqui e so o rotulo CSV de um campo ausente; a CLI recusa --raciocinio nenhum.
  return r !== "" && r !== "none" && r !== "nenhum";
}
// Repeticoes por 429 por chamada, espera padrao quando o provedor nao diz quanto
// e teto da espera: sem teto um retry-after enorme travaria a rodada.
export const REPETICOES_429 = 6;
const ESPERA_429_PADRAO_MS = 10000;
const ESPERA_429_TETO_MS = 120000;

// Gerador semeado (mulberry32): a ordem das estrategias tem de ser sorteada para
// nenhuma ficar sempre logo depois da vizinha, e reproduzivel para a rodada
// poder ser refeita igual.
export function mulberry32(semente) {
  let a = semente >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function embaralhar(lista, aleatorio) {
  const l = [...lista];
  for (let i = l.length - 1; i > 0; i--) {
    const j = Math.floor(aleatorio() * (i + 1));
    [l[i], l[j]] = [l[j], l[i]];
  }
  return l;
}

const numerosDe = (s) => [...String(s).matchAll(/\d+/g)].map((m) => +m[0]);

// So cabecalho `[pagina P]` vale: numero solto no corpo do trecho nao prova que
// a pagina certa chegou ao prompt.
// Fonte sem numero de pagina (ex.: "a confirmar") devolve null, nao falso: nao ha
// o que acertar, e contar como erro rebaixaria toda estrategia (mesma regra do avaliar.mjs).
export function paginaNoContexto(contexto, fonteCanonica) {
  const esperadas = numerosDe(fonteCanonica);
  if (esperadas.length === 0) return null;
  const noPrompt = new Set([...contexto.matchAll(/\[pagina (\d+)\]/g)].map((m) => +m[1]));
  return esperadas.some((p) => noPrompt.has(p));
}

// Fracao dos termos da resposta de referencia que o prompt contem: mede o que
// CHEGOU ao modelo, nao o que ele respondeu. Referencia sem termo nao reprova.
export function coberturaDe(referencia, contexto) {
  const termos = new Set(tokenizar(referencia));
  if (termos.size === 0) return 1;
  const no = new Set(tokenizar(contexto));
  let achou = 0;
  for (const t of termos) if (no.has(t)) achou++;
  return achou / termos.size;
}

/**
 * Uma chamada ao LLM. O tempo ate o primeiro token e medido AQUI, no cliente, no
 * primeiro pedaco nao vazio: o prompt_eval_duration do Ollama subnotifica prompt
 * longo e nao serve de medida. Passou de `limiteMs` sem pedaco algum = esgotado.
 * Sao dois tempos: `ttft_qualquer_ms` ate o primeiro pedaco de raciocinio OU de
 * conteudo (mede a leitura do prompt) e `ttft_ms` ate o primeiro pedaco de
 * conteudo (o que o usuario percebe). Sem raciocinio os dois coincidem.
 */
export async function medirChamada({ llm, mensagens, limiteMs,
  maxTokens = raciocinaDeVerdade(llm.raciocinio) ? MAX_TOKENS_COM_RACIOCINIO : MAX_TOKENS_SEM_RACIOCINIO }) {
  const ctrl = new AbortController();
  let uso = null;
  let ttft = null;
  let qualquer = null;
  let temporizador;
  const estouro = new Promise((ok) => { temporizador = setTimeout(() => ok("estouro"), limiteMs); });
  const t0 = performance.now();
  const it = llm.responder(mensagens, {
    maxTokens, sinal: ctrl.signal, aoUso: (u) => { uso = u; },
    aoRaciocinio: () => { if (qualquer === null) qualquer = performance.now() - t0; },
  });
  try {
    while (true) {
      const passo = await Promise.race([it.next(), estouro]);
      if (passo === "estouro") {
        ctrl.abort();
        it.return?.().catch(() => {});
        // Se o primeiro token ja chegou, o ttft vale; so o fim da resposta ficou de fora.
        if (ttft !== null) break;
        // Raciocinio chegou e conteudo nao: o ttft de qualquer token vale, o de conteudo fica vazio.
        if (qualquer !== null) {
          return { ttft_qualquer_ms: qualquer, ttft_ms: null, tokens_prompt: null, esgotado: true,
            erro: "sem conteudo antes do limite" };
        }
        return { ttft_qualquer_ms: null, ttft_ms: null, tokens_prompt: null, esgotado: true,
          erro: `tempo esgotado em ${limiteMs} ms` };
      }
      if (passo.done) break;
      if (ttft === null && passo.value) {
        ttft = performance.now() - t0;
        // O mesmo valor nos dois: sem raciocinio eles coincidem exatamente.
        if (qualquer === null) qualquer = ttft;
      }
    }
  } catch (e) {
    // status e esperarMs sobem para a espera do 429 em medirComEspera.
    return { ttft_qualquer_ms: null, ttft_ms: null, tokens_prompt: null, esgotado: false, erro: String(e.message ?? e),
      status: e.status ?? null, esperarMs: e.esperarMs ?? null };
  } finally {
    clearTimeout(temporizador);
  }
  if (ttft === null) {
    return { ttft_qualquer_ms: qualquer, ttft_ms: null, tokens_prompt: null, esgotado: false,
      erro: qualquer === null ? "resposta sem nenhum token" : "resposta so com raciocinio, sem conteudo" };
  }
  return { ttft_qualquer_ms: qualquer, ttft_ms: ttft, tokens_prompt: uso?.prompt_tokens ?? null, esgotado: false, erro: null };
}

export const mensagensDeAquecimento = () => [
  { role: "system", content: SISTEMA },
  { role: "user", content: "[aquecimento] oi" },
];

// O grounding e medido na string que foi mesmo enviada (sem a pergunta e sem a
// marca), tirada da mensagem montada e nao reconstruida: assim os dois nunca
// divergem. O formato e o de montarMensagens.
const ABRE = "Trechos do manual:\n\n";
function contextoEnviado(mensagens, pergunta) {
  const c = mensagens[1].content;
  const fecha = `\n\nPergunta: ${pergunta}`;
  const i = c.indexOf(ABRE);
  if (i < 0 || !c.endsWith(fecha)) throw new Error("formato da mensagem do usuario mudou; atualize contextoEnviado");
  return c.slice(i + ABRE.length, c.length - fecha.length);
}

const dormirPadrao = (ms) => new Promise((ok) => setTimeout(ok, ms));

// Chave gratuita do Groq tem 8000 tokens por minuto: o 429 e esperado, nao falha.
// So `status === 429` conta (nunca o texto da mensagem). A espera fica fora do
// ttft porque cada tentativa e uma medicao nova, com seu proprio relogio. Esgotadas
// as repeticoes devolve o ultimo resultado, cujo erro e o do proprio 429.
async function medirComEspera({ dormir, aoEspera = () => {}, ...pedido }) {
  let repeticoes = 0;
  while (true) {
    const r = await medirChamada(pedido);
    if (r.status !== 429 || repeticoes >= REPETICOES_429) return { ...r, repeticoes };
    const ms = Math.min(r.esperarMs ?? ESPERA_429_PADRAO_MS, ESPERA_429_TETO_MS);
    repeticoes++;
    aoEspera({ ms, repeticao: repeticoes });
    await dormir(ms);
  }
}

/**
 * Mede todos os casos. A ordem das estrategias e sorteada por pergunta e cada
 * chamada leva uma marca unica (id do caso, estrategia, contador, execucao).
 * Sem isso o prompt de 1 trecho e prefixo exato do de 4: medido logo depois,
 * o Ollama reaproveitou o prefixo em cache e reportou 0,8 s (0,9 ms por token,
 * impossivel nesta CPU). A marca fica no inicio da mensagem do usuario para
 * quebrar o prefixo ali, e a `execucao` impede que uma rodada nova bata no
 * cache da anterior com os mesmos ids.
 */
export async function medir({ casos, recuperar, llm, provedor, modelo, estrategias, semente, expansor = null,
  limiteMs, pausaMs = 0, execucao = Date.now().toString(36), aoLinha = () => {}, dormir = dormirPadrao,
  aoEspera = () => {}, aoAquecimento = () => {} }) {
  const aleatorio = mulberry32(semente);
  const linhas = [];
  // Aquecimento com o SISTEMA real: toda chamada medida comeca por ele, e se o
  // aquecimento usasse outro texto a primeira medicao pagaria sozinha a avaliacao
  // do prefixo que as demais pegam do cache (medido: ~10 s de diferenca). Os
  // tokens dele (mais os poucos da mensagem fixa) viram tokens_sistema, o
  // denominador de ms por token novo. Se ele falha nao ha medida valida (o
  // prefixo nao esta em cache e o modelo pode nem estar carregado): aborta com o
  // motivo em vez de entregar numeros que parecem validos.
  // Com raciocinio o limite de 1 token acabaria dentro do raciocinio, sem conteudo,
  // e o aquecimento falharia; sem raciocinio fica em 1, como sempre foi.
  const aquecimento = await medirComEspera({ llm, mensagens: mensagensDeAquecimento(), limiteMs, dormir, aoEspera,
    maxTokens: raciocinaDeVerdade(llm.raciocinio) ? MAX_TOKENS_COM_RACIOCINIO : 1 });
  if (aquecimento.erro) throw Object.assign(new Error(`aquecimento falhou: ${aquecimento.erro}`), { aquecimentoFalhou: true });
  aoAquecimento({ repeticoes: aquecimento.repeticoes });
  const tokensSistema = aquecimento.tokens_prompt;
  let contador = 0;
  for (const caso of casos) {
    const achados = await recuperar(caso.pergunta, 4);
    for (const estrategia of embaralhar(estrategias, aleatorio)) {
      contador++;
      // A parte unica (execucao e contador) vem PRIMEIRO: as quatro estrategias de
      // uma pergunta nao dividem nenhum token alem do SISTEMA, que o aquecimento
      // ja pagou e tokens_sistema desconta.
      const marca = `${execucao}-${contador}-${caso.id}-${estrategia}`;
      const mensagens = montarMensagens(achados, caso.pergunta, { estrategia, expansor, marca });
      const contexto = contextoEnviado(mensagens, caso.pergunta);
      const r = await medirComEspera({ llm, mensagens, limiteMs, dormir, aoEspera });
      const linha = {
        caso: caso.id, estrategia, provedor, modelo,
        raciocinio: llm.raciocinio || "nenhum",
        tokens_sistema: tokensSistema,
        tokens_prompt: r.tokens_prompt,
        ttft_qualquer_ms: r.ttft_qualquer_ms,
        ttft_ms: r.ttft_ms,
        ms_por_token: r.ttft_ms !== null && r.tokens_prompt != null && tokensSistema != null && r.tokens_prompt > tokensSistema
          ? r.ttft_ms / (r.tokens_prompt - tokensSistema) : null,
        pagina_ok: paginaNoContexto(contexto, caso.fonte_canonica),
        cobertura: coberturaDe(caso.resposta_referencia, contexto),
        erro: r.erro ?? "", esgotado: r.esgotado, repeticoes: r.repeticoes,
      };
      linhas.push(linha);
      aoLinha(linha);
      if (pausaMs > 0) await dormir(pausaMs);
    }
  }
  return linhas;
}

const NAO_INFORMADO = "nao informado pelo provedor";

// Minimos quadrados do ttft contra os tokens novos, todas as estrategias juntas:
// e o que testa "linear, sem custo fixo". Excluidos so erros e tempos esgotados.
// Intervalo menor que meia unidade da ultima casa impressa viraria "+-0", que le
// como "sem incerteza" (ajuste exato, ou ruido minusculo); diz-se o que e verdade.
function incerteza(v, casas) {
  const meia = 0.5 / 10 ** casas;
  if (v < meia) return `abaixo de ${String(meia).replace(".", ",")}`;
  return `+-${v.toFixed(casas)}`;
}

// O ajuste principal usa o tempo ate QUALQUER token (raciocinio ou conteudo), que
// e a leitura do prompt; linha de CSV antigo, sem essa coluna, cai no ttft_ms.
// Com raciocinio ha um segundo ajuste, do ttft de conteudo, que e o que o usuario
// espera de verdade. O intervalo robusto (HC1) vai ao lado do classico porque a
// variancia na nuvem nao e igual em todo tamanho de prompt.
function ajusteDe(linhas, { rotulo = "ajuste linear do ttft contra tokens novos", tempo = (l) => l.ttft_qualquer_ms ?? l.ttft_ms } = {}) {
  const pontos = linhas
    .filter((l) => !l.erro && typeof tempo(l) === "number" && typeof l.tokens_prompt === "number" && typeof l.tokens_sistema === "number")
    .map((l) => ({ x: l.tokens_prompt - l.tokens_sistema, y: tempo(l) }));
  if (pontos.length === 0) return `${rotulo}: ${NAO_INFORMADO}`;
  const r = regressaoLinear(pontos);
  if (r.motivo) return `${rotulo} (n ${r.n}): ${r.motivo}`;
  return `${rotulo} (todas as estrategias, n ${r.n}): custo fixo ${Math.round(r.intercepto)} ms (${incerteza(r.ic95Intercepto, 0)}), ` +
    `custo por token novo ${r.inclinacao.toFixed(1)} ms (${incerteza(r.ic95Inclinacao, 1)}), R2 ${r.r2.toFixed(2)}; intervalos de 95% por aproximacao normal. ` +
    `Intervalos robustos (HC1): custo fixo ${incerteza(r.ic95InterceptoRobusto, 0)} ms, ` +
    `custo por token novo ${incerteza(r.ic95InclinacaoRobusto, 1)} ms.`;
}

// Texto para gente: nunca traco nem vazio, sempre o motivo.
function resumoDe(linhas, estrategia, comRaciocinio) {
  const todas = linhas.filter((l) => l.estrategia === estrategia);
  const boas = todas.filter((l) => !l.erro && l.ttft_ms !== null);
  const esgotados = todas.filter((l) => l.esgotado).length;
  const erros = todas.filter((l) => l.erro && !l.esgotado).length;
  // Sempre dito, mesmo zero: na chave gratuita a espera do 429 e parte da rodada.
  const repeticoes = todas.reduce((a, l) => a + (Number(l.repeticoes) || 0), 0);
  const fim = `erros ${erros}, tempos esgotados ${esgotados}, repeticoes por limite de taxa ${repeticoes}`;
  // Fundamentacao e propriedade do prompt, nao da chamada: vale para todas as
  // linhas, para uma queda de rede nao mexer nos numeros de grounding.
  const comPagina = todas.filter((l) => typeof l.pagina_ok === "boolean");
  const pagina = comPagina.length === 0
    ? "pagina canonica no prompt: nenhuma pergunta com pagina conhecida"
    : `pagina canonica no prompt ${Math.round((100 * comPagina.filter((l) => l.pagina_ok).length) / comPagina.length)}% ` +
      `de ${comPagina.length} com pagina conhecida`;
  const cobs = todas.map((l) => l.cobertura).filter((v) => typeof v === "number");
  const cobertura = cobs.length === 0 ? "cobertura nao calculada"
    : `cobertura media ${(cobs.reduce((a, b) => a + b, 0) / cobs.length).toFixed(2)}`;
  if (boas.length === 0) return `${estrategia}: nenhuma medicao valida de ${todas.length} | ${pagina} | ${cobertura} | ${fim}`;
  const ms = (v) => Math.round(v);
  // O n de cada estatistica so aparece quando difere do n do ttft (ex.: tempo
  // esgotado depois do primeiro token mantem o ttft e perde o uso de tokens).
  const comN = (texto, n) => (n === boas.length ? texto : `${texto} (n ${n})`);
  const tokens = boas.map((l) => l.tokens_prompt).filter((v) => typeof v === "number");
  const porToken = boas.map((l) => l.ms_por_token).filter((v) => typeof v === "number");
  const ttfts = boas.map((l) => l.ttft_ms);
  const qualquer = boas.map((l) => l.ttft_qualquer_ms).filter((v) => typeof v === "number");
  const partes = [
    `n ${boas.length} de ${todas.length}`,
    tokens.length ? comN(`tokens do prompt mediana ${ms(mediana(tokens))}`, tokens.length)
      : `tokens do prompt ${NAO_INFORMADO}`,
    ...(comRaciocinio && qualquer.length ? [comN(`ttft ate qualquer token mediana ${ms(mediana(qualquer))} ms`, qualquer.length)] : []),
    `ttft mediana ${ms(mediana(ttfts))} ms (p10 a p90: ${ms(percentil(ttfts, 10))} a ${ms(percentil(ttfts, 90))} ms)`,
    porToken.length ? comN(`ms por token novo mediana ${mediana(porToken).toFixed(1)}`, porToken.length)
      : `ms por token novo ${NAO_INFORMADO}`,
    pagina, cobertura, fim,
  ];
  return `${estrategia}: ${partes.join(" | ")}`;
}

export function resumirPorEstrategia(linhas, estrategias, { raciocinio } = {}) {
  const sistema = linhas.map((l) => l.tokens_sistema).find((v) => typeof v === "number");
  // As linhas ja dizem se houve raciocinio; o chamador so precisa passar quando quiser forcar.
  const comRaciocinio = raciocinio ?? linhas.some((l) => raciocinaDeVerdade(l.raciocinio));
  const saida = [
    "ms por token novo = ttft / (tokens do prompt menos tokens do sistema); o sistema e o mesmo em toda chamada e fica em cache.",
    `tokens do sistema (aquecimento): ${sistema ?? NAO_INFORMADO}`,
    ...estrategias.map((e) => resumoDe(linhas, e, comRaciocinio)),
    ajusteDe(linhas),
    ...(comRaciocinio ? [ajusteDe(linhas, {
      rotulo: "ajuste linear da latencia percebida (ttft ate o primeiro conteudo) contra tokens novos",
      tempo: (l) => l.ttft_ms,
    })] : []),
  ];
  // O limiar de 5 ms por token vale para a CPU (20 a 34 ms medidos), onde
  // menos que isso so sai de cache. Na nuvem a leitura real e de 0,11 a 0,16 ms
  // por token (Groq, 25/10) e a marca no inicio ja quebra o prefixo; la o aviso
  // dispararia em toda chamada sem dizer nada.
  const suspeitas = linhas.filter((l) => l.provedor === "local" && !l.erro && typeof l.ms_por_token === "number" && l.ms_por_token < 5);
  if (suspeitas.length) {
    const nomes = suspeitas.slice(0, 10).map((l) => `${l.caso} ${l.estrategia}`).join(", ");
    const mais = suspeitas.length > 10 ? ` e mais ${suspeitas.length - 10}` : "";
    saida.push(`suspeita de cache: ${suspeitas.length} ${suspeitas.length === 1 ? "chamada" : "chamadas"} abaixo de 5 ms por token novo (${nomes}${mais}); o prefixo pode ter vindo do cache do provedor.`);
  }
  const pequeno = estrategias.some((e) => {
    const n = linhas.filter((l) => l.estrategia === e && !l.erro && l.ttft_ms !== null).length;
    return n < 10;
  });
  if (pequeno) saida.push("nota: n menor que 10 em alguma estrategia; percentis so indicativos.");
  return saida;
}

// Celula vazia = nao medido (ver README).
export function csvDe(linhas) {
  return [COLUNAS.join(","), ...linhas.map((l) => COLUNAS.map((c) => csvCelula(l[c])).join(","))].join("\n") + "\n";
}

// Ordem de ESTRATEGIAS no resumo (a do brief), qualquer que seja a ordem pedida;
// repetida seria medida duas vezes e contaria dobrado.
export function normalizarEstrategias(pedidas) {
  const desconhecidas = pedidas.filter((e) => !ESTRATEGIAS.includes(e));
  if (desconhecidas.length) {
    throw new Error(`estrategia desconhecida: ${desconhecidas.join(", ")}. Aceitas: ${ESTRATEGIAS.join(", ")}.`);
  }
  const repetidas = pedidas.filter((e, i) => pedidas.indexOf(e) !== i);
  if (repetidas.length) throw new Error(`estrategia duplicada: ${[...new Set(repetidas)].join(", ")}.`);
  return ESTRATEGIAS.filter((e) => pedidas.includes(e));
}

// Nome do CSV. O modelo entra no nome para duas rodadas do mesmo provedor com
// modelos diferentes nao se sobrescreverem nem se confundirem na pasta.
// O raciocinio entra depois do modelo, saneado igual: o mesmo modelo medido com
// `low` e com `none` e outra medida e nao pode sobrescrever a primeira.
export function nomeDoArquivo(provedor, modelo, agora, raciocinio = null) {
  const sanear = (t) => String(t).toLowerCase().replace(/[^a-z0-9.]/g, "-");
  const sufixo = raciocinio && raciocinio !== "nenhum" ? `-${sanear(raciocinio)}` : "";
  return `contexto-${provedor}-${sanear(modelo)}${sufixo}-${carimboNatal(agora)}.csv`;
}
