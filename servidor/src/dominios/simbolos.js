// Dominio das luzes do painel: identifica a luz pela descricao do motorista.
//
// A descricao e casada contra a APARENCIA do simbolo (dados/aparencia.json,
// em palavras de leigo), e a resposta falada vem do SIGNIFICADO no manual,
// com a pagina. O motorista diz "pneu com exclamacao"; o manual diz "pressao
// dos pneus baixa". Sem modelo de linguagem aqui.

import { naoSuportada } from "./base.js";
import { tokenizar } from "../busca/lexical.js";
import { config } from "../config.js";

const CORES = {
  vermelho: ["vermelha", "vermelho", "red"],
  amarelo: ["amarela", "amarelo", "laranja", "ambar", "yellow", "amber", "orange"],
  verde: ["verde", "green"],
  azul: ["azul", "blue"],
  branco: ["branca", "branco", "cinza", "white"],
};

// Palavras que indicam pergunta sobre luz do painel. Sem elas e sem cor, a
// pergunta vai para outro dominio.
const PALAVRAS_DE_PISTA =
  "luz luzes lampada simbolo icone desenho sinal acendeu acesa aceso acender piscando pisca painel quadro apareceu surgiu";
const PISTAS = new RegExp(`\\b(${PALAVRAS_DE_PISTA.split(" ").join("|")})\\b`, "i");

// Dizem que a pergunta e sobre uma luz, mas nao qual. Nao contam como pista
// para escolher o simbolo.
const NAO_DISTINGUEM = new Set([
  ...tokenizar(PALAVRAS_DE_PISTA),
  ...Object.values(CORES).flat().flatMap((s) => tokenizar(s)),
]);
// A busca descarta palavras de ate 2 letras, mas aqui "p" e "tc" sao o
// desenho da luz. So artigos e preposicoes curtos continuam descartados.
const CURTAS_QUE_NAO_SAO_LETRA = new Set([
  "a", "e", "o", "os", "as", "um", "de", "do", "da", "em", "no", "na", "se", "eu", "me", "ou",
]);
// O reconhecedor de fala escreve "um pe" quando a pessoa diz a letra P. So
// vira letra depois de "um", "uma", "letra" ou "tipo".
const NOME_DA_LETRA = {
  be: "b", ce: "c", de: "d", efe: "f", ge: "g", aga: "h", jota: "j", ca: "k", ele: "l",
  eme: "m", ene: "n", pe: "p", que: "q", erre: "r", esse: "s", te: "t", ve: "v", xis: "x", ze: "z",
};
const ANTES_DA_LETRA = new Set(["um", "uma", "letra", "tipo"]);
function curtas(texto) {
  const toks = String(texto ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .split(/[^a-z0-9]+/);
  return toks
    .map((t, i) => (i > 0 && ANTES_DA_LETRA.has(toks[i - 1]) && NOME_DA_LETRA[t]) || t)
    .filter((t) => t.length > 0 && t.length <= 2 && !CURTAS_QUE_NAO_SAO_LETRA.has(t));
}

// "no meu carro" diz de quem e o carro, nao como e o desenho: sai antes de
// casar, senao "carro" puxa simbolos com carro no desenho.
const POSSE = /\b(?:(?:n|d)[oa]s?\s+|[oa]\s+|em\s+|pro\s+)?(?:meu|minha|nosso|nossa|seu|sua)\s+(?:carro|veiculo|polo|painel|automovel)\b/g;
const semPosse = (texto) =>
  String(texto ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(POSSE, " ");

const COR_PLURAL = { vermelho: "vermelhas", amarelo: "amarelas", verde: "verdes", azul: "azuis", branco: "brancas" };

// Luz de advertencia central ("observar as informacoes adicionais no
// display"): generica, casava em quase tudo. Fica no catalogo, com penalidade.
const CORINGA = /observar as informações adicionais no display/i;

// A aparencia pesa mais porque e como o motorista descreve. O significado
// ainda conta para quem diz o termo tecnico ("luz do ABS").
const PESO = { termos: 3, aparencia: 2, significado: 1 };

function corMencionada(pergunta) {
  const toks = new Set(tokenizar(pergunta));
  for (const [cor, sinonimos] of Object.entries(CORES)) {
    for (const s of sinonimos) {
      const t = tokenizar(s)[0];
      if (t && toks.has(t)) return cor;
    }
  }
  return null;
}

// O catalogo guarda a cor no masculino; "luz" pede o feminino.
const COR_DA_LUZ = { vermelho: "vermelha", amarelo: "amarela", verde: "verde", azul: "azul", branco: "branca" };
// Fracao do melhor escore para uma luz entrar na pergunta "de que cor?".
const METADE_DO_MELHOR = 0.5;
const juntarComOu = (itens) =>
  itens.length < 2 ? itens.join("") : `${itens.slice(0, -1).join(", ")} ou ${itens.at(-1)}`;

// Tira glifos da fonte de icones do manual (area de uso privado do Unicode)
// e setas de referencia: o sintetizador de voz nao tem o que falar ali.
export const limpo = (t) =>
  String(t ?? "")
    .replace(/[-]/g, "")
    .replace(/→/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[.\s]+$/, "");

export const ALERTA_NAO_PROSSEGUIR = "O manual marca esta luz como Nao prosseguir. Pare em local seguro.";

// Frase falada quando a luz foi identificada sem ambiguidade. A folha de
// conferencia (src/conferencia.js) usa esta mesma funcao.
export function falaDaLuz(simbolo, orientacao) {
  return orientacao
    ? `A luz ${COR_DA_LUZ[simbolo.cor] ?? simbolo.cor} que acendeu pode indicar que ${orientacao.pode_ser}. ${orientacao.o_que_fazer}`
    : `${limpo(simbolo.significado)}.`;
}

// orientacoes e opcional: sem ela a resposta e o significado cru do manual.
// ablacao desliga partes do escore para ferramentas/ablacao.mjs.
//
// Entrada estrita: uma pista sozinha nao basta. Aceita
//   (A) evento ("acendeu") e mais cor, objeto, lugar ou termo do catalogo;
//   (B) cor e objeto, ou cor e lugar;
//   (C) objeto e termo do catalogo.
// "sinal" e "lampada" so contam com um evento junto.
const EVENTO = /\b(acendeu|acesa|aceso|acender|piscando|pisca|apareceu|surgiu)\b/;
const OBJETO = /\b(luz|luzes|simbolo|icone|desenho)\b/;
const LUGAR = /\b(painel|quadro)\b/;

export function entradaEstrita(pergunta, temCor, temTermo) {
  const t = String(pergunta).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const evento = EVENTO.test(t);
  const objeto = OBJETO.test(t);
  const lugar = LUGAR.test(t);
  return (evento && (temCor || objeto || lugar || temTermo))
    || (temCor && (objeto || lugar))
    || (objeto && temTermo);
}

// Entrada combinada: a estrita mais
//   (C) sem pergunta de procedimento ("como desligo a luz do porta-malas");
//   (D) lugar e relato ("o painel avisa que...").
// "mostra" nao e relato; "mostrou" e "mostrando" sao.
const OBJETO_COMBINADA = /\b(luz|luzes|simbolo|icone|desenho|ponteiro|indicador)\b/;
const RELATO = /\b(avisa|avisou|avisando|diz|indica|indicando|acusa|acusou|acusando|mostrou|mostrando)\b/;
const PROCEDIMENTO = /\bcomo\b/;

export function entradaCombinada(pergunta, temCor, temTermo) {
  const t = String(pergunta).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const evento = EVENTO.test(t);
  const objeto = OBJETO_COMBINADA.test(t);
  const lugar = LUGAR.test(t);
  return (evento && (temCor || objeto || lugar || temTermo))
    || (temCor && (objeto || lugar))
    || (objeto && temTermo && !PROCEDIMENTO.test(t))
    || (lugar && RELATO.test(t));
}

// Entrada com variacoes de forma (o padrao): a combinada com plurais e
// flexoes, e mais
//   (E) objeto e lugar ("tem uma luz no painel").
// "acende" nao e evento: e pedido ("acende a luz da sala"). Procedimento e
// "como" seguido de verbo de operar ou consertar; "como procedo" nao e.
const EVENTO_FORMAS = /\b(acendeu|acenderam|acendendo|acesa|acesas|aceso|acesos|acender|piscando|pisca|piscou|piscaram|apareceu|apareceram|aparecendo|surgiu|surgiram)\b/;
const OBJETO_FORMAS = /\b(luz|luzes|simbolo|simbolos|icone|icones|desenho|desenhos|ponteiro|ponteiros|indicador|indicadores)\b/;
const RELATO_FORMAS = /\b(avisa|avisou|avisando|diz|indica|indicou|indicando|acusa|acusou|acusando|mostrou|mostrando)\b/;
const COR_NO_PLURAL = /\b(vermelhas|vermelhos|amarelas|amarelos|laranjas|verdes|azuis|brancas|brancos)\b/;
const PROCEDIMENTO_FORMAS = /\bcomo\s+(eu\s+)?(troco|ligo|desligo|ajusto|regulo|uso|limpo|acerto|mudo|zero|abro|vejo|dou|apago|acendo|diminuo|aumento|coloco|tiro|ativo|desativo|funciona)\b/;

export function entradaFormas(pergunta, temCor, temTermo) {
  const t = String(pergunta).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const cor = temCor || COR_NO_PLURAL.test(t);
  const evento = EVENTO_FORMAS.test(t);
  const objeto = OBJETO_FORMAS.test(t);
  const lugar = LUGAR.test(t);
  const procedimento = PROCEDIMENTO_FORMAS.test(t);
  return (evento && (cor || objeto || lugar || temTermo))
    || (cor && (objeto || lugar))
    || (objeto && temTermo && !procedimento)
    || (lugar && RELATO_FORMAS.test(t))
    || (objeto && lugar && !procedimento);
}

export function criarDominioSimbolos(catalogo, aparencias, orientacoes = null, ablacao = {}) {
  const chave = (nome) => ablacao?.[nome] !== false;
  const comAparencia = chave("aparencia");
  const corMultiplicativa = chave("corMultiplicativa");
  const comCoringa = chave("coringa");
  const comIdf = chave("idf");
  // Sem a chave na ablacao, vale CAPTURA_SIMBOLOS do config.
  const capturaEstrita = ablacao?.capturaEstrita ?? config.capturaSimbolos === "estrita";
  const capturaFormas = ablacao?.capturaFormas ?? (ablacao?.capturaCombinada === undefined && !capturaEstrita && config.capturaSimbolos === "formas");
  const capturaCombinada = (ablacao?.capturaCombinada ?? (!capturaEstrita && config.capturaSimbolos === "combinada")) || capturaFormas;
  const entradaNova = capturaFormas ? entradaFormas : entradaCombinada;

  const simbolos = catalogo.simbolos;
  const mapa = aparencias?.simbolos ?? {};
  const guia = orientacoes?.simbolos ?? {};

  const aparenciaDe = (s) => (comAparencia ? mapa[String(s.id)] : null) ?? { aparencia: "", termos: [] };
  const letras = new Set();
  for (const s of simbolos) {
    const ap = aparenciaDe(s);
    for (const t of [...(ap.termos ?? []), ap.aparencia ?? ""]) for (const c of curtas(t)) letras.add(c);
  }
  const tokens = (texto) => {
    const t = semPosse(texto);
    return [...tokenizar(t), ...curtas(t).filter((c) => letras.has(c))];
  };

  // Peso de cada termo, por simbolo.
  const pesos = simbolos.map((s) => {
    const ap = aparenciaDe(s);
    const acc = new Map();
    const somar = (texto, peso) => {
      for (const t of tokens(texto)) acc.set(t, (acc.get(t) ?? 0) + peso);
    };
    for (const t of ap.termos ?? []) somar(t, PESO.termos);
    somar(ap.aparencia ?? "", PESO.aparencia);
    somar(s.significado, PESO.significado);
    return acc;
  });

  // IDF sobre o catalogo, para "luz" nao pesar o mesmo que "termometro".
  const df = new Map();
  for (const p of pesos) for (const t of p.keys()) df.set(t, (df.get(t) ?? 0) + 1);
  const N = simbolos.length;
  const idf = comIdf ? (t) => Math.log(1 + N / ((df.get(t) ?? 0) + 0.5)) : () => 1;

  const ehCoringa = simbolos.map((s) => CORINGA.test(s.significado));

  return {
    nome: "simbolos",
    rotulo: "Luz do painel",

    descreve: () =>
      "Identifica uma luz de advertencia do painel a partir da descricao do " +
      "motorista, por cor e por aparencia, e diz o que ela significa segundo o manual.",

    // Ranking cru. `somente` restringe aos ids de uma pergunta de volta
    // ("qual das duas?"), para a resposta curta escolher so entre elas.
    ranquear(pergunta, somente = null) {
      const cor = corMencionada(pergunta);
      const termos = tokens(pergunta);
      const permitidos = somente ? new Set(somente) : null;
      return simbolos
        .map((s, i) => {
          if (permitidos && !permitidos.has(s.id)) return { s, escore: 0 };
          let escore = 0;
          for (const t of termos) {
            const p = pesos[i].get(t);
            if (p) escore += p * idf(t);
          }
          // A cor multiplica o escore em vez de somar: e o atributo que o
          // motorista mais acerta. Nao filtra, para ainda responder quando a
          // pessoa erra a cor. A ablacao volta a soma de 4 pontos.
          if (cor && corMultiplicativa) escore *= s.cor === cor ? 1.6 : 0.15;
          else if (cor) escore += s.cor === cor ? 4 : -4;
          if (ehCoringa[i] && comCoringa) escore *= 0.45;
          return { s, escore };
        })
        .filter((r) => r.escore > 0)
        .sort((a, b) => b.escore - a.escore);
    },

    async responder(pergunta, contexto = {}) {
      const cor = corMencionada(pergunta);
      if (cor === null && !PISTAS.test(pergunta) && !capturaEstrita && !capturaCombinada) {
        return naoSuportada("nao parece uma pergunta sobre luz do painel");
      }
      // A resposta a uma pergunta deste dominio ("e vermelha") tem so a cor;
      // por isso passa pela entrada antiga, de cor ou pista.
      const respondeAoDominio = contexto.extras?.pendencia?.dominio === "simbolos" || contexto.extras?.respondeA === "simbolos";
      if (capturaCombinada) {
        const temTermo = tokens(pergunta).some((t) => !NAO_DISTINGUEM.has(t) && df.has(t));
        const pelaCombinada = entradaNova(pergunta, cor !== null, temTermo);
        const pelaAnterior = respondeAoDominio && (cor !== null || PISTAS.test(pergunta));
        if (!pelaCombinada && !pelaAnterior) {
          return naoSuportada("nao parece uma pergunta sobre luz do painel (entrada combinada)");
        }
      }
      if (capturaEstrita) {
        const temTermo = tokens(pergunta).some((t) => !NAO_DISTINGUEM.has(t) && df.has(t));
        if (!entradaEstrita(pergunta, cor !== null, temTermo)) {
          return naoSuportada("nao parece uma pergunta sobre luz do painel (entrada estrita)");
        }
      }

      // Nada que separe uma luz das outras: pergunta pelo desenho em vez de
      // chutar. A cor basta quando so uma luz tem aquela cor.
      const distintivos = tokens(pergunta).filter((t) => !NAO_DISTINGUEM.has(t) && df.has(t));
      const mesmaCor = cor ? simbolos.filter((s) => s.cor === cor).length : simbolos.length;
      if (distintivos.length === 0 && mesmaCor > 1) {
        const quais = cor ? `luzes ${COR_PLURAL[cor]}` : "luzes";
        return {
          texto:
            `O painel tem várias ${quais}, e cada uma quer dizer uma coisa. ` +
            "Como é o desenho da que acendeu? Pode descrever do seu jeito, " +
            "por exemplo se parece algum objeto ou se tem alguma letra escrita.",
          fonte: "pedido de descricao",
          // Confianca de que perguntar e o certo. Precisa passar do limiar do
          // roteador, senao o manual responde com um trecho qualquer.
          confianca: 0.5,
          suportada: true,
          ambiguo: true,
          // Sem candidatos: a proxima fala junta-se a esta e o ranking roda
          // de novo sobre o catalogo inteiro.
          pendencia: { dominio: "simbolos", pergunta, cor, candidatos: null },
        };
      }

      // So vale a pendencia aberta por este dominio.
      const pend = contexto.extras?.pendencia;
      let somente = pend?.dominio === "simbolos" ? pend.candidatos ?? null : null;
      // Se a resposta nao casa com nenhum candidato, ela descreve outra luz:
      // volta ao catalogo inteiro.
      if (somente && typeof pend.pergunta === "string" && pergunta.startsWith(pend.pergunta)) {
        const resposta = pergunta.slice(pend.pergunta.length);
        const ids = new Set(somente);
        const casa = tokens(resposta).some((t) => !NAO_DISTINGUEM.has(t) &&
          simbolos.some((s, i) => ids.has(s.id) && pesos[i].has(t)));
        if (!casa) somente = null;
      }
      const pontuados = this.ranquear(pergunta, somente);
      if (pontuados.length === 0) {
        return naoSuportada("nenhum simbolo do catalogo casou com a descricao");
      }

      // Sem cor, a mesma descricao serve a luzes de cores diferentes (oleo
      // amarelo e nivel; oleo vermelho e pressao, que manda parar). Entram so
      // as que casam palavra da descricao e chegam a metade do melhor escore.
      if (cor === null) {
        const corte = pontuados[0].escore * METADE_DO_MELHOR;
        const porCor = new Map();
        for (const p of pontuados) {
          if (p.escore < corte) break;
          const i = simbolos.indexOf(p.s);
          if (!distintivos.some((t) => pesos[i].has(t))) continue;
          if (!porCor.has(p.s.cor)) porCor.set(p.s.cor, p.s);
        }
        if (porCor.size > 1) {
          const opcoes = [...porCor.values()];
          const nomes = opcoes.map((s) => COR_DA_LUZ[s.cor] ?? s.cor);
          if (!pend?.pediuCor) {
            return {
              texto: `Tem mais de uma luz assim no painel, e a cor muda o que ela quer dizer. Ela é ${juntarComOu(nomes)}?`,
              fonte: "pedido de descricao",
              confianca: 0.5,
              suportada: true,
              ambiguo: true,
              pendencia: { dominio: "simbolos", pergunta, cor: null, candidatos: null, pediuCor: true },
            };
          }
          // Ja perguntou e a cor nao veio: diz o que cada cor significa, sem
          // abrir outra pendencia.
          return {
            texto: opcoes
              .map((s, k) =>
                `Se for ${nomes[k]}, pode indicar que ${guia[String(s.id)]?.pode_ser ?? limpo(s.significado).toLowerCase()}.` +
                // O alerta de parada continua na frase da cor vermelha.
                (s.nao_prosseguir ? " Nesse caso, pare em local seguro: o manual marca essa luz como não prosseguir." : ""))
              .join(" "),
            fonte: "manual, tabela de luzes de advertencia",
            confianca: 0.5,
            suportada: true,
            ambiguo: false,
          };
        }
      }

      const melhor = pontuados[0];
      const segundo = pontuados[1];

      // A confianca mede a identificacao; a ambiguidade so muda o texto.
      // Ambiguo e quando o segundo fica perto do primeiro em termos relativos,
      // porque o escore varia muito com o numero de termos casados.
      const margem = segundo ? melhor.escore - segundo.escore : melhor.escore;
      const ambiguo = !segundo ? false : margem / melhor.escore < 0.25;
      const qualidade = melhor.escore / (melhor.escore + 5);
      const confianca = Math.max(0.2, Math.min(1, ambiguo ? qualidade * 0.75 : qualidade));

      const s = melhor.s;
      const paginas = s.paginas_manual.length
        ? `manual, pagina ${s.paginas_manual.join(" e ")}`
        : `manual, tabela de luzes de advertencia, pagina ${s.pagina_tabela}`;

      // A fala vem de dados/orientacao.json (o que fazer, escrito a partir
      // do manual, com pagina), e nao do significado tecnico.
      const o = guia[String(s.id)];
      let texto = falaDaLuz(s, o);
      if (ambiguo && segundo) {
        // Desempata pelo desenho, que o motorista consegue dizer.
        const apA = mapa[String(s.id)]?.aparencia;
        const apB = mapa[String(segundo.s.id)]?.aparencia;
        texto =
          apA && apB
            ? `Pode ser uma de duas luzes. Uma tem o desenho de ${apA}. A outra, de ${apB}. Qual das duas se parece com a que você está vendo?`
            : `Pode ser ${limpo(s.significado).toLowerCase()}, ou ${limpo(
                segundo.s.significado
              ).toLowerCase()}. Como é o desenho da luz que você está vendo?`;
      }

      return {
        texto,
        // A pagina da orientacao fica fora de `fonte`: o avaliador acerta se
        // qualquer pagina de `fonte` bater, e somar paginas inflaria a metrica.
        fonte: paginas,
        fonte_orientacao: o && !ambiguo ? `manual, pagina ${o.paginas.join(" e ")}` : undefined,
        urgencia: o && !ambiguo ? o.urgencia : undefined,
        confianca,
        suportada: true,
        ambiguo,
        pendencia:
          ambiguo && segundo
            ? { dominio: "simbolos", pergunta, cor, candidatos: [melhor.s.id, segundo.s.id] }
            : undefined,
        alerta: s.nao_prosseguir ? ALERTA_NAO_PROSSEGUIR : undefined,
        simbolo: {
          id: s.id,
          cor: s.cor,
          imagem: s.imagem,
          aparencia: mapa[String(s.id)]?.aparencia,
        },
        candidatos: pontuados.slice(0, 3).map((p) => ({
          id: p.s.id,
          escore: Number(p.escore.toFixed(2)),
        })),
      };
    },
  };
}
