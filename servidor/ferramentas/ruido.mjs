// Ruido de reconhecimento de fala sintetico, para a bancada de robustez.
//
// As regras imitam fenomenos genericos do portugues falado no Brasil que um
// reconhecedor de fala transcreve como ouviu: queda do -r final, as varias
// grafias de /s/ e /z/, vogal epentetica em encontro consonantal, palavra curta
// trocada por vizinha fonetica, preposicao engolida, consoante trocada pela par
// mais proxima e muleta. Foram escritas sem olhar o vocabulario do dominio nem
// as falhas do gabarito, e commitadas antes da primeira medida: mexer nelas
// depois de ver numero seria ajustar o ruido ao resultado.
//
// Isto mede sensibilidade a uma classe de perturbacao sintetica, nao
// desempenho com reconhecedor real.
//
// Os niveis sao cumulativos e cada decisao tem sorteio proprio, chaveado por
// semente, texto da pergunta, regra, palavra e posicao. Assim o leve de uma
// semente e exatamente o mesmo dentro do medio e do pesado, e o nivel seguinte
// so acrescenta: a curva por nivel mede mais ruido, nao ruido diferente em
// cada ponto.

export const NIVEIS = ["limpo", "leve", "medio", "pesado"];

// Probabilidade por ocorrencia. As regras do pesado nao tem probabilidade:
// trocam exatamente uma palavra de conteudo e inserem exatamente uma muleta.
export const PROBABILIDADES = Object.freeze({
  r_final: 0.5,
  s_z: 0.3,
  epentese: 0.5,
  tabela: 0.5,
  preposicao: 0.3,
  pra: 0.5,
});

const VOGAIS = new Set("aeiou\u00e1\u00e9\u00ed\u00f3\u00fa\u00e2\u00ea\u00f4\u00e3\u00f5\u00e0\u00fc");
const E_I = new Set("ei\u00e9\u00ea\u00ed");
const A_O_U = new Set("aou\u00e1\u00e2\u00e3\u00e0\u00f3\u00f4\u00f5\u00fa\u00fc");

// Encontro consonantal que o falante desfaz com uma vogal ("pneu" -> "peneu",
// "ritmo" -> "ritemo"; a grafia usa e para todo encontro). A primeira e
// oclusiva ou f; a segunda nao pode ser l nem r, que formam encontro
// pronunciado sem vogal ("pr", "bl"). c e g ficam
// fora da primeira posicao: a vogal inserida mudaria o som delas na grafia.
const EPENTESE_1 = new Set("pbtdf");
const EPENTESE_2 = new Set("nmtdsvpbcqgjzf");

// Vizinhas foneticas de palavras curtas comuns. Chaves sem acento. Os tres
// primeiros pares sao os exemplos do plano; os demais sao monotongacao
// ("deixa" -> "dexa"), aferese ("voce" -> "ce", "estou" -> "to") e
// homofonos e quase homofonos de uso geral.
export const TABELA = Object.freeze({
  painel: "panel",
  oleo: "olho",
  luz: "lus",
  vez: "ves",
  mais: "mas",
  mas: "mais",
  mal: "mau",
  mau: "mal",
  sem: "cem",
  cem: "sem",
  deixa: "dexa",
  pouco: "poco",
  outro: "otro",
  outra: "otra",
  sou: "so",
  ou: "o",
  estou: "to",
  esta: "ta",
  voce: "ce",
  traz: "tras",
  tras: "traz",
  conserto: "concerto",
  concerto: "conserto",
  sessao: "secao",
  secao: "sessao",
});

const PREPOSICOES = new Set(["de", "do", "da", "no", "na", "em"]);

// Palavras funcionais e auxiliares que nao contam como palavra de conteudo no
// pesado: trocar "quando" por "guando" nao e o erro que importa medir.
const FUNCIONAIS = new Set((
  "para pela pelo pelas pelos como quando onde qual quais quanto quanta quantos quantas " +
  "isso isto esse essa esses essas este esta estes estas aquele aquela aquilo " +
  "minha meus minhas seus suas nossa nosso voce voces porque entre sobre depois antes " +
  "ainda muito muita muitos muitas mais menos tambem cada nada tudo algum alguma todo " +
  "toda todos todas tenho posso pode podem estou estava sendo seria"
).split(" "));

// Pares de consoantes proximas: sonoridade (p/b, t/d, f/v, c/g) e ponto da
// nasal (m/n).
const PARES = Object.freeze({ p: "b", b: "p", t: "d", d: "t", f: "v", v: "f", c: "g", g: "c", m: "n", n: "m" });

export const MULETAS = Object.freeze(["e", "tipo", "assim", "n\u00e9"]);

const semAcento = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");

// FNV-1a da chave, misturado pelo finalizador do mulberry32. Um sorteio por
// chave, sem estado: a decisao de uma ocorrencia nao depende de quantas
// decisoes vieram antes, e o nivel seguinte nao desloca as do anterior.
function sorteio(semente, ...chave) {
  let h = 2166136261;
  const s = `${semente}|${chave.join("|")}`;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let t = (h + 0x6d2b79f5) | 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function epentese(p, dispara) {
  let saida = "";
  for (let j = 0; j < p.length; j++) {
    saida += p[j];
    if (EPENTESE_1.has(p[j]) && EPENTESE_2.has(p[j + 1]) && p[j] !== p[j + 1]
        && VOGAIS.has(p[j + 2]) && dispara(j)) saida += "e";
  }
  return saida;
}

function grafiasDeS(p, dispara) {
  let saida = "";
  for (let j = 0; j < p.length; j++) {
    const c = p[j];
    const antes = p[j - 1];
    const depois = p[j + 1];
    if (c === "s" && depois === "s") {
      const vogal = p[j + 2];
      const troca = E_I.has(vogal) ? "c" : A_O_U.has(vogal) ? "\u00e7" : null;
      if (troca && dispara(j)) { saida += troca; j++; continue; }
      saida += "ss"; j++; continue;
    }
    if (c === "\u00e7" && dispara(j)) { saida += "ss"; continue; }
    if (c === "s" && VOGAIS.has(antes) && VOGAIS.has(depois) && dispara(j)) { saida += "z"; continue; }
    if (c === "z" && VOGAIS.has(antes) && VOGAIS.has(depois) && dispara(j)) { saida += "s"; continue; }
    // c antes de e/i e /s/: intervocalico vira ss, no inicio ou depois de
    // consoante vira s. Depois de s ou x ("descer", "exceto") fica, porque o
    // falante nao pronuncia dois /s/.
    if (c === "c" && E_I.has(depois) && antes !== "s" && antes !== "x" && dispara(j)) {
      saida += VOGAIS.has(antes) ? "ss" : "s";
      continue;
    }
    saida += c;
  }
  return saida;
}

// Queda do -r final de qualquer palavra terminada em -ar, -er, -ir com quatro
// letras ou mais: pega o infinitivo e tambem nomes ("lugar", "mulher",
// "qualquer"), que o falante tambem pronuncia sem o -r. -or nao entra. "ser" e
// "ter" sao curtos demais para a queda ser o erro tipico.
const quedaDoR = (p) => (p.length >= 4 && /[aei]r$/.test(semAcento(p)) ? p.slice(0, -1) : p);

function trocaDeConsoante(p, escolha) {
  const posicoes = [];
  for (let j = 0; j < p.length; j++) {
    const c = p[j];
    if (!PARES[c]) continue;
    const depois = p[j + 1];
    // c e g so antes de a, o, l, r: antes de e/i o som deles nao e oclusivo,
    // e antes de u a grafia "gue"/"que" mudaria de leitura.
    if ((c === "c" || c === "g") && !(depois && (A_O_U.has(depois) && !"u\u00fa\u00fc".includes(depois) || depois === "l" || depois === "r"))) continue;
    // ch, nh, lh sao um som so.
    if (depois === "h") continue;
    posicoes.push(j);
  }
  if (posicoes.length === 0) return null;
  const j = posicoes[Math.floor(escolha * posicoes.length)];
  return p.slice(0, j) + PARES[p[j]] + p.slice(j + 1);
}

function caixa(original, nova) {
  const primeira = original[0];
  if (primeira !== primeira.toLowerCase()) return nova[0].toUpperCase() + nova.slice(1);
  return nova;
}

/**
 * @param {string} texto
 * @param {"limpo"|"leve"|"medio"|"pesado"} nivel
 * @param {number|string} semente
 * @param {{certeza?: boolean}} [opcoes] certeza faz toda regra por ocorrencia
 *   disparar; existe para os testes construirem um exemplo de cada regra.
 * @returns {{texto: string, alteracoes: {regra:string, indice:number, de:string, para:string}[]}}
 */
export function aplicarRuidoDetalhado(texto, nivel, semente, { certeza = false } = {}) {
  const grau = NIVEIS.indexOf(nivel);
  if (grau < 0) throw new Error(`nivel de ruido desconhecido: ${nivel}. Aceitos: ${NIVEIS.join(", ")}.`);
  if (grau === 0) return { texto, alteracoes: [] };

  // O texto entra na chave. Sem ele (versao medida primeiro, 26/10) todas as
  // perguntas de uma semente recebiam a mesma muleta, na mesma fracao de
  // posicao, e a palavra de mesmo indice o mesmo sorteio em toda pergunta.
  const sorte = (...chave) => sorteio(semente, texto, ...chave);
  const sai = (regra, ...chave) => certeza || sorte(regra, ...chave) < PROBABILIDADES[regra];
  // Pedacos alternam separador e palavra; as palavras ficam nos indices impares.
  const pedacos = texto.split(/(\p{L}+)/u);
  const palavras = [];
  for (let k = 1; k < pedacos.length; k += 2) palavras.push({ k, original: pedacos[k], atual: pedacos[k], alterada: false, caiu: false });
  const alteracoes = [];
  const registra = (regra, i, de, para) => alteracoes.push({ regra, indice: i, de, para });

  // leve
  palavras.forEach((w, i) => {
    const base = w.original.toLowerCase();
    let p = base;
    const r1 = epentese(p, (j) => sai("epentese", i, j));
    if (r1 !== p) { registra("epentese", i, p, r1); p = r1; }
    const r2 = grafiasDeS(p, (j) => sai("s_z", i, j));
    if (r2 !== p) { registra("s_z", i, p, r2); p = r2; }
    const r3 = quedaDoR(p);
    if (r3 !== p && sai("r_final", i)) { registra("r_final", i, p, r3); p = r3; }
    if (p !== base) { w.atual = caixa(w.original, p); w.alterada = true; }
  });

  // medio: so nas palavras que o leve nao tocou, para nao desfazer o que ele fez.
  if (grau >= 2) {
    palavras.forEach((w, i) => {
      if (w.alterada) return;
      const chave = semAcento(w.original.toLowerCase());
      if (PREPOSICOES.has(chave)) {
        if (sai("preposicao", i)) { registra("preposicao", i, w.original, ""); w.caiu = true; w.alterada = true; }
        return;
      }
      if (chave === "para") {
        if (sai("pra", i)) { registra("pra", i, w.original, "pra"); w.atual = caixa(w.original, "pra"); w.alterada = true; }
        return;
      }
      if (TABELA[chave] && sai("tabela", i)) {
        registra("tabela", i, w.original, TABELA[chave]);
        w.atual = caixa(w.original, TABELA[chave]);
        w.alterada = true;
      }
    });
  }

  // pesado: uma palavra de conteudo intacta, escolhida entre as que tem troca
  // possivel, e uma muleta.
  if (grau >= 3) {
    const candidatas = [];
    palavras.forEach((w, i) => {
      if (w.alterada) return;
      const chave = semAcento(w.original.toLowerCase());
      if (chave.length < 4 || FUNCIONAIS.has(chave)) return;
      const nova = TABELA[chave] ?? trocaDeConsoante(w.original.toLowerCase(), sorte("consoante", i));
      if (nova) candidatas.push({ w, i, nova });
    });
    if (candidatas.length) {
      const { w, i, nova } = candidatas[Math.floor(sorte("conteudo") * candidatas.length)];
      registra("conteudo", i, w.original, nova);
      w.atual = caixa(w.original, nova);
      w.alterada = true;
    }
    const vivas = palavras.filter((w) => !w.caiu);
    const muleta = MULETAS[Math.floor(sorte("muleta", "qual") * MULETAS.length)];
    const pos = Math.floor(sorte("muleta", "onde") * (vivas.length + 1));
    registra("muleta", pos, "", muleta);
    if (vivas.length === 0) return { texto: texto ? `${texto} ${muleta}` : muleta, alteracoes };
    if (pos === vivas.length) vivas[pos - 1].atual += ` ${muleta}`;
    else vivas[pos].atual = `${muleta} ${vivas[pos].atual}`;
  }

  for (const w of palavras) {
    pedacos[w.k] = w.atual;
    if (!w.caiu) continue;
    pedacos[w.k] = "";
    // Leva junto um espaco vizinho, senao sobra espaco duplo.
    if (w.k > 1 && /^\s+$/.test(pedacos[w.k - 1])) pedacos[w.k - 1] = "";
    else if (/^\s+$/.test(pedacos[w.k + 1] ?? "")) pedacos[w.k + 1] = "";
  }
  return { texto: pedacos.join(""), alteracoes };
}

/** Texto com ruido; ver aplicarRuidoDetalhado. */
export function aplicarRuido(texto, nivel, semente) {
  return aplicarRuidoDetalhado(texto, nivel, semente).texto;
}
