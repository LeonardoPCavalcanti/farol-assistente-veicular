// Estatistica da bancada de latencia (ferramentas/medir-latencia.mjs). Sem
// dependencia: so ordenar e interpolar. null e undefined sao "nao medido" (ex.:
// ttfa_artigo_ms sem voz) e ficam fora, nunca viram zero, que puxaria a
// mediana para baixo e pareceria resposta rapida.

function validos(valores) {
  return valores.filter((v) => typeof v === "number" && Number.isFinite(v)).sort((a, b) => a - b);
}

/**
 * Percentil p (0 a 100) com interpolacao linear entre os vizinhos (o metodo
 * padrao do numpy). Nulo quando nao ha valor valido.
 */
export function percentil(valores, p) {
  const v = validos(valores);
  if (v.length === 0) return null;
  const pos = (p / 100) * (v.length - 1);
  const baixo = Math.floor(pos);
  const alto = Math.ceil(pos);
  return v[baixo] + (v[alto] - v[baixo]) * (pos - baixo);
}

export function mediana(valores) {
  return percentil(valores, 50);
}

/**
 * Agrupa as linhas por `porChave(linha)` (sem ela, tudo vai em "geral") e
 * resume `campo` de cada grupo: n e o numero de valores validos, nao de linhas.
 * @returns {Record<string, {n:number, mediana:number|null, p90:number|null}>}
 */
export function resumir(linhas, campo, porChave = () => "geral") {
  const grupos = new Map();
  for (const l of linhas) {
    const k = porChave(l);
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k).push(l[campo]);
  }
  const saida = {};
  for (const [k, vals] of grupos) {
    saida[k] = { n: validos(vals).length, mediana: mediana(vals), p90: percentil(vals, 90) };
  }
  return saida;
}

/**
 * Por que um tempo falta, em palavras, para a bancada e o terminal de conversa
 * imprimirem no lugar do numero. Nunca traco nem vazio: quem le precisa saber
 * se faltou o LLM, a voz ou a medida.
 * @param {string} campo  ttft_ms, ttfa_artigo_ms, primeira_frase_ms...
 * @param {{ llm: boolean, voz: boolean }} ligados  o que o turno tinha
 */
export function motivoDaFalta(campo, { llm, voz }) {
  if (campo === "ttft_ms" && !llm) return "sem llm";
  if (campo === "ttfa_artigo_ms" && !voz) return "sem voz";
  return "nao medido";
}

/**
 * Minimos quadrados ordinarios de y contra x. Servem para testar "o ttft cresce
 * em linha reta com os tokens, sem custo fixo": a inclinacao e o custo por token
 * e o intercepto e o custo fixo (na nuvem, rede, fila e escalonamento do provedor juntos). Intervalo de 95% pela
 * aproximacao normal (1,96 erro-padrao); com n pequeno ele e estreito demais.
 * @param {{x:number, y:number}[]} pontos
 * @returns {{n:number, motivo:string}|{n:number, intercepto:number, inclinacao:number,
 *   erroIntercepto:number, erroInclinacao:number, ic95Intercepto:number, ic95Inclinacao:number,
 *   erroInterceptoRobusto:number, erroInclinacaoRobusto:number, ic95InterceptoRobusto:number,
 *   ic95InclinacaoRobusto:number, r2:number}}
 */
export function regressaoLinear(pontos) {
  const p = pontos.filter((q) => Number.isFinite(q?.x) && Number.isFinite(q?.y));
  const n = p.length;
  if (n < 3) return { n, motivo: "menos de 3 pontos, nao ajusta" };
  const mx = p.reduce((a, q) => a + q.x, 0) / n;
  const my = p.reduce((a, q) => a + q.y, 0) / n;
  const sxx = p.reduce((a, q) => a + (q.x - mx) ** 2, 0);
  if (sxx === 0) return { n, motivo: "todos com o mesmo numero de tokens, nao ajusta" };
  const sxy = p.reduce((a, q) => a + (q.x - mx) * (q.y - my), 0);
  const inclinacao = sxy / sxx;
  const intercepto = my - inclinacao * mx;
  const sse = p.reduce((a, q) => a + (q.y - (intercepto + inclinacao * q.x)) ** 2, 0);
  const sst = p.reduce((a, q) => a + (q.y - my) ** 2, 0);
  const s2 = sse / (n - 2);
  const erroInclinacao = Math.sqrt(s2 / sxx);
  const erroIntercepto = Math.sqrt(s2 * (1 / n + (mx * mx) / sxx));
  // HC1 (White com correcao n/(n-2)): a variancia do ttft cresce com o prompt,
  // e o erro-padrao classico supoe variancia igual em todo x, o que erra o
  // intervalo quando a variancia muda com o prompt (na CPU, de 0,08 s sem trecho a 2 s com trechos). Cada residuo ao quadrado
  // entra pesado pelo peso do ponto na inclinacao e no intercepto.
  const ajuste = n / (n - 2);
  let varInclinacao = 0;
  let varIntercepto = 0;
  for (const q of p) {
    const e2 = (q.y - (intercepto + inclinacao * q.x)) ** 2;
    varInclinacao += ((q.x - mx) / sxx) ** 2 * e2;
    varIntercepto += (1 / n - (mx * (q.x - mx)) / sxx) ** 2 * e2;
  }
  const erroInclinacaoRobusto = Math.sqrt(ajuste * varInclinacao);
  const erroInterceptoRobusto = Math.sqrt(ajuste * varIntercepto);
  return {
    n, intercepto, inclinacao, erroIntercepto, erroInclinacao,
    ic95Intercepto: 1.96 * erroIntercepto, ic95Inclinacao: 1.96 * erroInclinacao,
    erroInterceptoRobusto, erroInclinacaoRobusto,
    ic95InterceptoRobusto: 1.96 * erroInterceptoRobusto, ic95InclinacaoRobusto: 1.96 * erroInclinacaoRobusto,
    r2: sst === 0 ? 1 : 1 - sse / sst,
  };
}
