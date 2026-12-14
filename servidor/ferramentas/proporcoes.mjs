// Intervalo e teste para proporcoes de gabarito pequeno
// (docs/rodadas/planos/2026-10-31-rigor-estatistico.md). Sem dependencia.

const Z95 = 1.959963984540054;
const Z_PODER_80 = 0.8416212335729143;

/** Intervalo de Wilson. Nao sai de [0, 1] e nao colapsa em 0/n nem n/n. */
export function wilson(acertos, n, z = Z95) {
  if (!(n > 0)) return null;
  const p = acertos / n;
  const z2 = z * z;
  const centro = (p + z2 / (2 * n)) / (1 + z2 / n);
  const meia = (z / (1 + z2 / n)) * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n));
  // Nas bordas o limite e exato (0 ou 1); a conta da 0,9999... por arredondamento.
  return {
    p,
    baixo: acertos === 0 ? 0 : Math.max(0, centro - meia),
    alto: acertos === n ? 1 : Math.min(1, centro + meia),
  };
}

function binomialMetade(n, k) {
  // C(n, k) / 2^n em log, para n de gabarito nao estourar
  let lg = -n * Math.LN2;
  for (let i = 1; i <= k; i++) lg += Math.log(n - k + i) - Math.log(i);
  return Math.exp(lg);
}

/**
 * McNemar exato bicaudal. b = so o primeiro braco acerta, c = so o segundo.
 * Sem discordancia nao ha evidencia nenhuma: p = 1.
 */
export function mcnemarExato(b, c) {
  const n = b + c;
  if (n === 0) return 1;
  const k = Math.min(b, c);
  let cauda = 0;
  for (let i = 0; i <= k; i++) cauda += binomialMetade(n, i);
  return Math.min(1, 2 * cauda);
}

/**
 * Pares discordantes num par de vetores booleanos alinhados por pergunta.
 * @returns {{b:number, c:number, n:number}}
 */
export function discordantes(a, bArr) {
  if (a.length !== bArr.length) throw new Error("bracos com tamanhos diferentes");
  let b = 0, c = 0;
  a.forEach((x, i) => { if (x && !bArr[i]) b++; else if (!x && bArr[i]) c++; });
  return { b, c, n: a.length };
}

/**
 * Perguntas pareadas para detectar a diferenca observada com poder 0,8 a 0,05
 * bicaudal, pela aproximacao de Connor (1987). p10 e p01 sao as proporcoes de
 * discordancia em cada sentido. Ordem de grandeza, nao numero exato. Infinity
 * quando nao ha diferenca para detectar.
 */
export function tamanhoMcNemar(p10, p01, zAlfa = Z95, zPoder = Z_PODER_80) {
  const d = p10 - p01;
  const pd = p10 + p01;
  if (d === 0) return Infinity;
  const raiz = zAlfa * Math.sqrt(pd) + zPoder * Math.sqrt(Math.max(0, pd - d * d));
  return Math.ceil((raiz * raiz) / (d * d));
}

export const formatarIc = (ic) => (ic ? `[${(100 * ic.baixo).toFixed(0)}%, ${(100 * ic.alto).toFixed(0)}%]` : "sem n");
