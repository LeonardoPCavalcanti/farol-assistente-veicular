// Ordem de leitura de uma pagina do manual a partir dos itens de texto do PDF.
//
// O extrator original (indexar.js sem --v2) corta a pagina em `largura / 2` e
// agrupa linhas por `Math.round(y)`. Medido no manual do Polo 2019: a calha
// entre as colunas nao fica no meio. Nas paginas pares a coluna da direita
// comeca em x = 204 e o meio e 209,8, entao a coluna inteira cai na "esquerda"
// e as duas se intercalam linha a linha; so o que esta recuado (um "45" no fim
// da linha, o texto de um marcador) vai para a "direita" e sai longe da frase.
// Nas impares o meio cai dentro da coluna da esquerda.
//
// Aqui tudo e funcao pura sobre `[{str, x, y, largura, altura}]` (x e y do
// canto inferior esquerdo, y crescendo para cima, como o PDF entrega), para
// que cada regra tenha teste com itens sinteticos. Nada de texto e inventado:
// as funcoes so reordenam, juntam e limpam.

/** Faixa central da pagina onde a calha entre colunas pode estar. */
const ZONA_DA_CALHA = [0.3, 0.7];
/** Calha mais estreita que isto e espaco entre palavras, nao entre colunas. */
const CALHA_MINIMA = 4;
/**
 * Fracao da cobertura maxima da zona central que ainda vale como calha. Titulo
 * e lista que atravessam a pagina cobrem a calha em algumas linhas; pagina de
 * uma coluna so cobre o centro em todas.
 */
const TOLERANCIA_DE_TRAVESSIA = 0.6;
/**
 * Dois itens estao na mesma linha visual se a diferenca de y e menor que esta
 * fracao da altura da fonte. Entrelinha do corpo: 9,6 pt com fonte de 8 (1,2);
 * sobrescrito e numero em negrito sobem ate 3 pt (0,375). 0,4 separa os dois.
 */
const TOLERANCIA_DE_LINHA = 0.4;
/**
 * Espaco em branco entre duas linhas, em fracao da altura da fonte, a partir do
 * qual comeca outro paragrafo. No corpo sobra 0,2 (1,6 pt); entre paragrafos,
 * itens de lista e linhas de tabela sobra 0,5 ou mais.
 */
const BRANCO_DE_PARAGRAFO = 0.3;
/**
 * Vao horizontal, em fracao da altura, que separa celulas de uma tabela. Entre
 * o marcador de lista e o texto ha ate 0,9 ("–", "1."); entre colunas de
 * tabela, 1,1 ou mais.
 */
const VAO_DE_CELULA = 0.8;
/** Linha que abre item de lista comeca paragrafo novo mesmo sem branco antes. */
const MARCADOR = /^(?:[–●•▶■]|-\s)/;
/**
 * Quanto o fim da calha de uma pagina pode fugir do fim tipico, em pontos, para
 * a esquerda e para a direita. Para a direita ha folga: uma coluna so de caixas
 * de aviso, ou de itens cujo marcador e desenho, comeca recuada (medido ate
 * 14). Para a esquerda quase nenhuma: comecar antes e estar dentro da calha, e
 * as tabelas de tres colunas do manual fazem isso por 8 pontos.
 */
const FOLGA_DA_CALHA = [3, 15];
/** Branco, em alturas de fonte, que separa um bloco da pagina do seguinte. */
const BRANCO_DE_BLOCO = 2;
/** Largura da calha esperada, em pontos: a mais estreita medida em pagina de texto. */
const CALHA_ESPERADA = 6;
/** Fracao da largura da coluna a partir da qual uma linha e de texto corrido. */
const LINHA_CHEIA = 0.7;
/** Rodape e cabecalho moram nesta fracao da altura, em cada ponta. */
const MARGEM_VERTICAL = 0.06;

const PRIVADO = /[\uE000-\uF8FF]/;
const SO_PRIVADO = /^[\uE000-\uF8FF\s]+$/;
// Codigo de impressao do manual, na vertical na margem das paginas impares.
const CODIGO_DE_IMPRESSAO = /^\d{3}\.\w{3}\.\w{3}\.\d{2}$/;
const NUMERO_DE_PAGINA = /^\d{1,3}$/;

const direita = (it) => it.x + it.largura;
const topo = (it) => it.y + it.altura;

/** Itens com texto, com numeros garantidos; o resto do modulo conta com isso. */
export function normalizar(itens) {
  const saida = [];
  for (const it of itens) {
    if (!it || typeof it.str !== "string" || !it.str.trim()) continue;
    saida.push({
      str: it.str,
      x: Number(it.x) || 0,
      y: Number(it.y) || 0,
      largura: Math.max(0, Number(it.largura) || 0),
      altura: Number(it.altura) > 0 ? Number(it.altura) : 8,
    });
  }
  return saida;
}

/**
 * Troca glifos da area privada do Unicode por espaco. Sao desenhos de uma fonte
 * de simbolos (luz de advertencia, triangulo, seta de continuacao) e no texto
 * viram caracteres que nenhuma busca casa e que o sintetizador nao sabe falar.
 *
 * Excecao medida: os rotulos de botao ("OK", "SET", "AUTO", "CAR", "OFF") estao
 * nessa mesma fonte, no codigo U+F000 + ASCII. Sequencia de duas ou mais
 * maiusculas e lida como a palavra impressa na tecla; letra sozinha e
 * minuscula sao desenhos (U+F064 e uma luz do painel, nao um "d") e saem.
 * `rotulos: false` desliga a excecao.
 */
export function limparGlifos(texto, { rotulos = true } = {}) {
  let t = texto;
  if (rotulos) {
    t = t.replace(/[\uF041-\uF05A]{2,}/g, (m) =>
      " " + [...m].map((c) => String.fromCharCode(c.charCodeAt(0) - 0xf000)).join("") + " "
    );
  }
  return t
    .replace(/[\uE000-\uF8FF]/g, " ")
    // Pontilhado que liga o item ao numero da pagina nas legendas.
    .replace(/\.{4,}/g, " ")
    .replace(/[ \t]+/g, " ")
    // "→ [triangulo]." e remissao a um aviso; o triangulo nao e texto no PDF e
    // a seta sobra apontando para a pontuacao.
    .replace(/→ ?(?=[.,;:)]|$)/g, "")
    .replace(/ ([.,;:!?)])/g, "$1")
    .replace(/\( /g, "(")
    .trim();
}

/**
 * Tira o rodape e o cabecalho repetidos e o codigo de impressao, e so quando
 * estao nas margens: um "192.5B1.POL.66" ou um numero solto no meio do texto
 * ficam, porque ali podem ser conteudo.
 * @param {{largura:number, altura?:number}} pagina
 */
export function tirarMargens(itens, pagina) {
  const todos = normalizar(itens);
  const altura = pagina?.altura ?? Math.max(...todos.map(topo), 0);
  const baixo = altura * MARGEM_VERTICAL;
  const alto = altura * (1 - MARGEM_VERTICAL);
  const naFaixa = (it) => (it.y < baixo ? "baixo" : it.y > alto ? "alto" : null);

  // A faixa so e rodape se tem numero de pagina ou o titulo corrente; assim uma
  // ultima linha de texto que desca ate la nao some junto.
  const marca = { baixo: false, alto: false };
  for (const it of todos) {
    const f = naFaixa(it);
    const s = it.str.trim();
    if (f && (NUMERO_DE_PAGINA.test(s) || /^Manual de instruções$/i.test(s) || CODIGO_DE_IMPRESSAO.test(s))) {
      marca[f] = true;
    }
  }

  const corpo = todos.filter((it) => !CODIGO_DE_IMPRESSAO.test(it.str.trim()) && !naFaixa(it));
  const esquerda = Math.min(...corpo.map((it) => it.x));
  const fimDireita = Math.max(...corpo.map(direita));

  return todos.filter((it) => {
    const f = naFaixa(it);
    if (f && marca[f]) return false;
    if (CODIGO_DE_IMPRESSAO.test(it.str.trim())) {
      const fora = corpo.length === 0 || it.x < esquerda || it.x > fimDireita;
      if (fora) return false;
    }
    return true;
  });
}

/**
 * Acha a calha entre as duas colunas pela cobertura horizontal: para cada
 * ponto de x, quantos itens passam por ali. A calha e a faixa mais larga da
 * zona central com a menor cobertura. Devolve `null` em pagina de uma coluna.
 * @returns {{inicio:number, fim:number, centro:number, travessias:number}|null}
 */
export function acharCalha(itens, largura) {
  const todos = normalizar(itens);
  const n = Math.ceil(largura);
  if (!todos.length || n < 10) return null;
  const cobertura = new Array(n + 1).fill(0);
  for (const it of todos) {
    // A marca de fim de secao e desenhada dentro da calha e nao e texto:
    // contada, parte a calha em duas e a metade errada pode ganhar.
    if (SO_PRIVADO.test(it.str)) continue;
    const a = Math.max(0, Math.floor(it.x));
    const b = Math.min(n, Math.floor(direita(it)));
    for (let p = a; p <= b; p++) cobertura[p]++;
  }
  const de = Math.floor(n * ZONA_DA_CALHA[0]);
  const ate = Math.ceil(n * ZONA_DA_CALHA[1]);
  const zona = cobertura.slice(de, ate + 1);
  const maxima = Math.max(...zona);
  if (maxima === 0) return null; // nada no centro: nao ha o que separar

  // Sobe o nivel de travessia ate aparecer uma faixa larga o bastante. Parar no
  // primeiro nivel e o que acha a calha certa quando ha uma lista de largura
  // inteira acima das colunas: a calha e onde SO a lista passa.
  const niveis = [...new Set(zona)].sort((p, q) => p - q);
  for (const nivel of niveis) {
    if (nivel > maxima * TOLERANCIA_DE_TRAVESSIA) break;
    let melhor = null;
    let inicio = -1;
    for (let p = de; p <= ate + 1; p++) {
      const livre = p <= ate && cobertura[p] <= nivel;
      if (livre && inicio < 0) inicio = p;
      if (!livre && inicio >= 0) {
        if (!melhor || p - inicio > melhor.fim - melhor.inicio) melhor = { inicio, fim: p };
        inicio = -1;
      }
    }
    if (!melhor || melhor.fim - melhor.inicio < CALHA_MINIMA) continue;
    // Faixa livre que vai ate a borda da zona e margem ou coluna vazia, nao calha.
    const centro = (melhor.inicio + melhor.fim) / 2;
    const esq = todos.filter((it) => direita(it) <= centro).length;
    const dir = todos.filter((it) => it.x >= centro).length;
    if (!esq || !dir) return null;
    return { inicio: melhor.inicio, fim: melhor.fim, centro, travessias: nivel };
  }
  return null;
}

/**
 * Onde a coluna da direita comeca na maioria das paginas: a moda do fim da
 * calha. O livro e diagramado com margens espelhadas, entao quem chama passa
 * as paginas pares e as impares em separado. Devolve `null` sem maioria.
 * @param {({fim:number}|null)[]} calhas
 */
export function calhaTipica(calhas) {
  const contagem = new Map();
  let total = 0;
  for (const c of calhas) {
    if (!c) continue;
    total++;
    contagem.set(c.fim, (contagem.get(c.fim) ?? 0) + 1);
  }
  let moda = null;
  for (const [fim, n] of contagem) if (!moda || n > moda.n) moda = { fim, n };
  return moda && moda.n * 2 > total ? moda.fim : null;
}

/** A calha desta pagina esta onde a coluna da direita costuma comecar? */
export function calhaNoLugar(calha, fimEsperado) {
  const desvio = calha.fim - fimEsperado;
  return desvio >= -FOLGA_DA_CALHA[0] && desvio <= FOLGA_DA_CALHA[1];
}

/**
 * Junta itens em linhas visuais, de cima para baixo. A tolerancia de y e
 * proporcional a altura da fonte, e dois itens so ficam na mesma linha se nao
 * se sobrepoem na horizontal: assim "45" em negrito, "kg" e um sobrescrito com
 * linha de base um pouco diferente ficam na frase, e duas linhas de celulas
 * vizinhas com y quase igual nao viram uma.
 * @returns {{y:number, altura:number, itens:object[]}[]}
 */
export function agruparLinhas(itens) {
  const ordenados = normalizar(itens).sort((a, b) => b.y - a.y || a.x - b.x);
  const linhas = [];
  for (const it of ordenados) {
    let alvo = null;
    for (let i = linhas.length - 1; i >= 0; i--) {
      const l = linhas[i];
      const tol = TOLERANCIA_DE_LINHA * Math.max(it.altura, l.altura);
      if (l.y - it.y > Math.max(l.altura, it.altura)) break; // ja passou da vizinhanca
      if (Math.abs(l.y - it.y) > tol) continue;
      const sobrepoe = l.itens.some((o) => it.x < direita(o) - 0.5 && o.x < direita(it) - 0.5);
      if (sobrepoe) continue;
      alvo = l;
      break;
    }
    if (!alvo) {
      linhas.push({ y: it.y, altura: it.altura, largura: it.largura, itens: [it] });
      continue;
    }
    alvo.itens.push(it);
    // A referencia da linha e o item mais largo: e ele que carrega a linha de
    // base do texto, nao o sobrescrito nem o desenho.
    if (it.largura > alvo.largura) {
      alvo.y = it.y;
      alvo.altura = it.altura;
      alvo.largura = it.largura;
    }
  }
  for (const l of linhas) l.itens.sort((a, b) => a.x - b.x);
  return linhas
    .sort((a, b) => b.y - a.y)
    .map(({ y, altura, itens: its }) => ({ y, altura, itens: its }));
}

/** Texto de uma linha: itens da esquerda para a direita, com espaco onde ha vao. */
export function textoDaLinha(linha) {
  let t = "";
  let anterior = null;
  for (const it of linha.itens) {
    if (anterior) {
      const vao = it.x - direita(anterior);
      const menor = Math.min(it.altura, anterior.altura);
      const mudouFonte = Math.abs(it.altura - anterior.altura) > 0.1 * menor;
      const jaTem = /\s$/.test(t) || /^\s/.test(it.str);
      // Pontuacao colada ("kg" + ". A carga") nao ganha espaco; sobrescrito e
      // rotulo em outro corpo ganham, para nao grudar na palavra vizinha.
      if (!jaTem && (vao > 0.12 * menor || mudouFonte)) t += " ";
    }
    t += it.str;
    anterior = it;
  }
  return t;
}

/**
 * Desfaz a hifenizacao de fim de linha, com as mesmas duas regras do extrator
 * original: o manual quebra "com-\nbustivel" e sem isto o termo nao existe no
 * indice. Palavra composta partida bem no hifen ("ar-\ncondicionado",
 * "certificar-\nse") perderia o hifen junto; `compostas` e o conjunto das
 * formas com hifen que o proprio documento escreve inteiras numa linha, e
 * quem esta nele fica com o hifen. Sem o conjunto, vale a regra original.
 * @param {Set<string>} [compostas] formas em minusculas, de `palavrasCompostas`
 */
export function desfazerHifens(texto, compostas = null) {
  const juntar = (_, antes, depois) =>
    compostas?.has(`${antes}-${depois}`.toLowerCase()) ? `${antes}-${depois}` : antes + depois;
  return texto
    .replace(/([A-Za-zÀ-ÿ]*[a-zà-ÿ])-\s*\n\s*([a-zà-ÿ]+)/g, juntar)
    .replace(/([A-Za-zÀ-ÿ]*[a-zà-ÿ])-\s+([a-zà-ÿ]+)/g, juntar);
}

/**
 * Formas com hifen escritas inteiras dentro de uma linha ("para-choque",
 * "mantê-lo"): a prova, tirada do proprio documento, de que aquele hifen e da
 * palavra e nao da quebra de linha.
 * @param {Iterable<string>} textos os `str` dos itens
 * @returns {Set<string>}
 */
export function palavrasCompostas(textos) {
  const formas = new Set();
  for (const t of textos) {
    for (const m of String(t).matchAll(/[A-Za-zÀ-ÿ]*[a-zà-ÿ]-[a-zà-ÿ]+/g)) formas.add(m[0].toLowerCase());
  }
  return formas;
}

/** Parte os itens em faixas horizontais separadas por branco (paragrafos, linhas de tabela). */
export function separarParagrafos(itens) {
  const ordenados = normalizar(itens).sort((a, b) => topo(b) - topo(a) || a.x - b.x);
  const faixas = [];
  let atual = null;
  for (const it of ordenados) {
    if (atual && atual.base - topo(it) <= BRANCO_DE_PARAGRAFO * Math.min(it.altura, atual.altura)) {
      atual.itens.push(it);
      if (it.y < atual.base) {
        atual.base = it.y;
        atual.altura = it.altura;
      }
    } else {
      atual = { base: it.y, altura: it.altura, itens: [it] };
      faixas.push(atual);
    }
  }
  return faixas.map((f) => f.itens);
}

/** Parte uma faixa em celulas por vaos verticais livres em todas as linhas dela. */
export function separarCelulas(itens) {
  const ordenados = [...itens].sort((a, b) => a.x - b.x);
  const celulas = [];
  let atual = null;
  let fim = -Infinity;
  for (const it of ordenados) {
    if (atual && it.x - fim < VAO_DE_CELULA * it.altura) {
      atual.push(it);
    } else {
      atual = [it];
      celulas.push(atual);
    }
    fim = Math.max(fim, direita(it));
  }
  return celulas;
}

/**
 * Celula de uma linha so, a direita de uma de varias, nao e coluna de tabela:
 * e o resto da primeira linha de um paragrafo depois de um vao (o desenho que
 * nao e texto em "Observe [livro] no inicio desse capitulo na pagi-/na 149").
 * Lida como celula, a frase sairia "Observe na 149. no inicio desse capitulo".
 * Ela volta para a celula vizinha e o conjunto e lido linha a linha. Marcador
 * de uma linha a ESQUERDA ("5.", "–") continua celula propria.
 *
 * `ehColuna(celula)` protege a tabela de verdade: se outros paragrafos do
 * bloco tem item comecando no mesmo x, a celula e de uma coluna ("Curso
 * seletor do Tip-/tronic" ao lado de "M", com "P", "R", "N" acima no mesmo x).
 */
export function juntarCelulasDeUmaLinha(celulas, ehColuna = () => false) {
  const grupos = [];
  for (const c of celulas) {
    const anterior = grupos[grupos.length - 1];
    // So quando a celula esta na linha de base de uma linha da vizinha; um "–"
    // entre duas linhas da celula ao lado e outra coluna da tabela.
    const naMesmaLinha =
      anterior &&
      !ehColuna(c) &&
      agruparLinhas(c).length === 1 &&
      agruparLinhas(anterior).length > 1 &&
      agruparLinhas([...anterior, ...c]).length === agruparLinhas(anterior).length;
    if (naMesmaLinha) anterior.push(...c);
    else grupos.push([...c]);
  }
  return grupos;
}

/**
 * Le um bloco de uma coluna so (uma coluna da pagina, ou um trecho de largura
 * inteira): paragrafos de cima para baixo; dentro de um paragrafo de varias
 * linhas, celulas da esquerda para a direita. E o que faz a linha de uma
 * tabela sair "5. texto da primeira coluna texto da segunda" em vez das linhas
 * das celulas intercaladas por y.
 * @returns {string[]} um texto por paragrafo
 */
export function lerBloco(itens, opcoes = {}) {
  const paragrafos = [];
  const faixas = separarParagrafos(itens);
  // Em quantos paragrafos do bloco ha item comecando em cada x: tres ou mais
  // no mesmo x e coluna de tabela, nao coincidencia.
  const inicios = new Map();
  for (const f of faixas) {
    for (const x of new Set(f.map((it) => Math.round(it.x)))) inicios.set(x, (inicios.get(x) ?? 0) + 1);
  }
  const ehColuna = (c) => (inicios.get(Math.round(Math.min(...c.map((it) => it.x)))) ?? 0) >= 3;
  const unir = (linhas) => desfazerHifens(linhas.join("\n"), opcoes.compostas).replace(/\s*\n\s*/g, " ");
  for (const faixa of faixas) {
    const linhas = agruparLinhas(faixa);
    const celulas = linhas.length > 1 ? juntarCelulasDeUmaLinha(separarCelulas(faixa), ehColuna) : [faixa];
    if (celulas.length === 1) {
      // Lista com entrelinha de corpo: cada marcador abre o seu paragrafo.
      let atual = [];
      const fechar = () => {
        const t = limparGlifos(unir(atual), opcoes);
        if (t) paragrafos.push(t);
        atual = [];
      };
      for (const l of linhas.map(textoDaLinha)) {
        if (atual.length && MARCADOR.test(l.trim())) fechar();
        atual.push(l);
      }
      fechar();
      continue;
    }
    const partes = celulas.map((c) => limparGlifos(unir(agruparLinhas(c).map(textoDaLinha)), opcoes));
    const texto = partes.filter(Boolean).join(" ");
    if (texto) paragrafos.push(texto);
  }
  return paragrafos;
}

/**
 * Divide a pagina em faixas: `larga` onde algo atravessa a calha (titulo,
 * tabela, lista de largura inteira) e `colunas` entre elas. Sem isto um titulo
 * que cruza a pagina iria inteiro para a coluna da esquerda, antes ou depois
 * do lugar dele, e uma tabela larga seria cortada ao meio.
 * @returns {{tipo:"larga"|"colunas", itens:object[]}[]}
 */
export function separarFaixas(itens, calha) {
  const todos = normalizar(itens);
  if (!calha) return todos.length ? [{ tipo: "larga", itens: todos }] : [];
  // A unidade e o paragrafo, nao a linha: a ultima linha de uma nota de rodape
  // de largura inteira e a celula de uma linha so ao lado de uma de tres nao
  // cruzam a calha, mas estao no mesmo paragrafo de quem cruza.
  const cruza = (it) => it.x <= calha.inicio && direita(it) >= calha.fim;
  const daEsquerda = (it) => it.x + it.largura / 2 < calha.centro;
  const blocos = [];
  for (const paragrafo of separarParagrafos(todos)) {
    const tipo = paragrafo.some(cruza) ? "larga" : "colunas";
    const ultimo = blocos[blocos.length - 1];
    if (ultimo && ultimo.tipo === tipo) ultimo.paragrafos.push(paragrafo);
    else blocos.push({ tipo, paragrafos: [paragrafo] });
  }

  // Titulo de tabela: fica so na coluna da esquerda, abaixo de tudo o que ha
  // nas duas colunas e separado delas por um branco grande. Lido como fim da
  // coluna da esquerda, sairia antes da coluna da direita inteira e longe da
  // tabela que ele nomeia; passa para o bloco largo que vem em seguida.
  for (let i = 0; i + 1 < blocos.length; i++) {
    const bloco = blocos[i];
    if (bloco.tipo !== "colunas" || blocos[i + 1].tipo !== "larga") continue;
    let k = bloco.paragrafos.length;
    while (k > 0 && bloco.paragrafos[k - 1].every(daEsquerda)) k--;
    for (let j = Math.max(k, 1); j < bloco.paragrafos.length; j++) {
      const acima = bloco.paragrafos[j - 1].reduce((m, it) => (it.y < m.y ? it : m));
      const branco = acima.y - Math.max(...bloco.paragrafos[j].map(topo));
      if (branco < BRANCO_DE_BLOCO * acima.altura) continue;
      blocos[i + 1].paragrafos.unshift(...bloco.paragrafos.splice(j));
      break;
    }
  }
  const faixas = blocos.map((bl) => ({ tipo: bl.tipo, itens: bl.paragrafos.flat() }));

  // Nem toda linha de um bloco largo cruza a calha: o fim de um paragrafo de
  // largura inteira e curto, e numa tabela ha linhas em que nenhuma celula
  // passa pelo vao. Faixa vizinha de uma larga que so tem itens de um lado, ou
  // que nao tem nenhuma linha cheia de coluna (texto corrido ocupa a coluna
  // de ponta a ponta; celula de tabela e estreita), e do bloco largo.
  const margem = Math.min(...todos.map((it) => it.x));
  const cheia = LINHA_CHEIA * (calha.inicio - margem);
  const ehDoBlocoLargo = (f, i) => {
    if (f.tipo !== "colunas") return false;
    if (faixas[i - 1]?.tipo !== "larga" && faixas[i + 1]?.tipo !== "larga") return false;
    const umLado =
      f.itens.every((it) => it.x + it.largura / 2 < calha.centro) ||
      f.itens.every((it) => it.x + it.largura / 2 >= calha.centro);
    const cercada = faixas[i - 1]?.tipo === "larga" && faixas[i + 1]?.tipo === "larga";
    return (umLado && cercada) || !f.itens.some((it) => it.largura >= cheia);
  };
  const juntas = [];
  faixas.forEach((f, i) => {
    const tipo = ehDoBlocoLargo(f, i) ? "larga" : f.tipo;
    const antes = juntas[juntas.length - 1];
    if (antes && antes.tipo === "larga" && tipo === "larga") antes.itens.push(...f.itens);
    else juntas.push({ tipo, itens: [...f.itens] });
  });
  return juntas;
}

/**
 * Paragrafos da pagina em ordem de leitura: faixas de cima para baixo e, dentro
 * de uma faixa de duas colunas, a esquerda inteira antes da direita.
 * @returns {string[]}
 */
export function ordemDeLeitura(itens, largura, opcoes = {}) {
  const todos = normalizar(itens);
  let calha = acharCalha(todos, largura);
  // Pagina cuja calha nao esta onde as outras tem a delas e pagina com tabela:
  // o vao achado e entre duas colunas da tabela, e ler "esquerda inteira,
  // depois direita" separaria cada rotulo do seu valor. Vale entao a calha
  // esperada: as linhas da tabela passam por cima dela e viram bloco largo,
  // lido linha por linha, e o texto em colunas da mesma pagina (um aviso
  // acima da tabela, uma nota abaixo) continua lido coluna por coluna.
  const esperado = opcoes.fimDaCalhaEsperado;
  if (Number.isFinite(esperado) && (!calha || !calhaNoLugar(calha, esperado))) {
    calha = {
      inicio: esperado - CALHA_ESPERADA,
      fim: esperado,
      centro: esperado - CALHA_ESPERADA / 2,
      travessias: calha?.travessias ?? 0,
    };
  }
  const paragrafos = [];
  for (const faixa of separarFaixas(todos, calha)) {
    if (faixa.tipo === "larga") {
      paragrafos.push(...lerBloco(faixa.itens, opcoes));
      continue;
    }
    const esquerda = faixa.itens.filter((it) => it.x + it.largura / 2 < calha.centro);
    const direitaDaFaixa = faixa.itens.filter((it) => it.x + it.largura / 2 >= calha.centro);
    paragrafos.push(...lerBloco(esquerda, opcoes), ...lerBloco(direitaDaFaixa, opcoes));
  }
  return paragrafos;
}

/**
 * Texto de uma pagina em ordem de leitura, um paragrafo por linha.
 * @param {{str:string, x:number, y:number, largura:number, altura:number}[]} itens
 * @param {{largura:number, altura?:number}} pagina
 */
export function textoDaPagina(itens, pagina, opcoes = {}) {
  const corpo = tirarMargens(itens, pagina);
  const texto = ordemDeLeitura(corpo, pagina.largura, opcoes).join("\n");
  // Palavra partida entre o fim de uma coluna e o comeco da outra.
  return desfazerHifens(texto, opcoes.compostas).replace(/[ \t]+/g, " ").trim();
}

// "Fig. 12" e "1. Abrir" tem ponto e nao terminam frase.
const ABREVIATURA = /(?:^|[\s(])(?:Figs?|figs?|Pág|pág|ex|Ex|aprox|máx|mín|nº|n)$/;
const MARCADOR_DE_LISTA = /^\s*\d{1,2}$/;

/** Parte um paragrafo em frases por indice, sem perder nenhum caractere. */
export function separarFrases(paragrafo) {
  const frases = [];
  let de = 0;
  for (const m of paragrafo.matchAll(/[.!?]+\s+/g)) {
    const antes = paragrafo.slice(de, m.index);
    if (ABREVIATURA.test(antes) || MARCADOR_DE_LISTA.test(antes)) continue;
    const fim = m.index + m[0].length;
    frases.push(paragrafo.slice(de, fim));
    de = fim;
  }
  if (de < paragrafo.length) frases.push(paragrafo.slice(de));
  return frases;
}

/**
 * Fatia o texto de uma pagina em trechos que terminam em fim de frase ou de
 * paragrafo. O corte fixo em caracteres deixava trecho comecando no meio de
 * uma palavra ("dmissivel sobre o teto"), e a frase cortada nao casa na busca
 * nem serve de citacao.
 * @returns {string[]}
 */
export function fatiarPorFrase(texto, alvo = 1100, sobreposicao = 200, minimo = 60) {
  // Unidade: frase com o espaco ou a quebra que vem depois dela.
  const unidades = [];
  for (const paragrafo of texto.split("\n")) {
    if (!paragrafo.trim()) continue;
    const frases = separarFrases(paragrafo);
    for (let i = 0; i < frases.length; i++) {
      let f = frases[i];
      if (i === frases.length - 1) f = f.trimEnd() + "\n";
      // Frase maior que o alvo (linha de tabela, lista sem ponto): corta em palavra.
      while (f.length > alvo) {
        const corte = f.lastIndexOf(" ", alvo);
        const em = corte > alvo * 0.5 ? corte + 1 : alvo;
        unidades.push(f.slice(0, em));
        f = f.slice(em);
      }
      if (f) unidades.push(f);
    }
  }

  const trechos = [];
  let inicio = 0;
  while (inicio < unidades.length) {
    let fim = inicio;
    let tamanho = 0;
    while (fim < unidades.length && (fim === inicio || tamanho + unidades[fim].length <= alvo)) {
      tamanho += unidades[fim].length;
      fim++;
    }
    // Resto pequeno demais para ser trecho: entra no trecho atual em vez de
    // virar um pedaco sem contexto ou sumir.
    const resto = unidades.slice(fim).reduce((s, u) => s + u.length, 0);
    if (resto > 0 && resto <= minimo) fim = unidades.length;
    trechos.push(unidades.slice(inicio, fim).join("").trim());
    if (fim >= unidades.length) break;
    // Sobreposicao em frases inteiras, sem deixar de avancar.
    let volta = fim;
    let soma = 0;
    while (volta - 1 > inicio && soma + unidades[volta - 1].length <= sobreposicao) {
      volta--;
      soma += unidades[volta].length;
    }
    inicio = volta;
  }
  return trechos.filter((t) => t.length > minimo);
}
