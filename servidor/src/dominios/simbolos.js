// Dominio do painel: identifica a luz acesa pela descricao do motorista.
//
// Este e o caminho A do cartao D4, e e o problema central do estudo de caso.
//
// A CORRECAO QUE DEFINE ESTE ARQUIVO
//
// A primeira versao casava a descricao do motorista contra o SIGNIFICADO que o
// manual da ao simbolo. Isso casa dois eixos diferentes. O manual diz "Pressao
// dos pneus muito baixa"; o motorista diz "um pneu murcho com um ponto de
// exclamacao". As duas frases falam da mesma luz e quase nao compartilham
// palavra. Medido no gabarito: 70% de identificacao correta, com as falhas
// concentradas exatamente nas descricoes por aparencia.
//
// Agora existem dois eixos separados:
//
//   APARENCIA   o que a luz parece, em vocabulario de leigo. E contra isto que
//               a descricao do motorista e casada. Vem de dados/aparencia.json,
//               escrito olhando os 35 glifos recortados do manual.
//   SIGNIFICADO o que a luz quer dizer. E isto que o motorista OUVE, e sai do
//               manual com numero de pagina, nunca de um modelo.
//
// Casar por aparencia e responder por significado e a regra inteira.
//
// REGRA DE SEGURANCA, valida tambem para o caminho B: o texto falado sai do
// manual. Aqui nao ha modelo nenhum, so casamento de atributos, e por isso este
// caminho e o piso de confiabilidade e a contingencia de quando a camera falhar.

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

// Pistas de que a pergunta e sobre uma luz do painel. Sem nenhuma delas, e sem
// cor, a pergunta vai para outro dominio em vez de ser adivinhada aqui.
const PALAVRAS_DE_PISTA =
  "luz luzes lampada simbolo icone desenho sinal acendeu acesa aceso acender piscando pisca painel quadro apareceu surgiu";
const PISTAS = new RegExp(`\\b(${PALAVRAS_DE_PISTA.split(" ").join("|")})\\b`, "i");

// Pista diz que a pergunta e sobre uma luz, nao QUAL luz. Medido em 22/10:
// "acendeu uma luz amarela" escolhia o cambio automatico com confianca 0.75, e
// "acendeu uma luz vermelha" escolhia o farol alto, que e azul, porque
// "acendeu" e "luz" aparecem nos termos de alguns simbolos. Com a resposta
// passando a dizer o que fazer, esse chute virou "pare e coloque em P".
const NAO_DISTINGUEM = new Set([
  ...tokenizar(PALAVRAS_DE_PISTA),
  ...Object.values(CORES).flat().flatMap((s) => tokenizar(s)),
]);
// Letra e sigla curta. O tokenizar da busca descarta palavra de ate 2 letras,
// o que serve ao manual e mata este dominio: o "p" do freio de estacionamento
// e o "tc" do controle de tracao sumiam da fala do motorista e do catalogo, e
// o proprio pedido de descricao convida a dizer "se tem alguma letra escrita".
// Medido no Poco em 29/10: "parece com um p" caia em recusa, e "luz vermelha
// no meu carro que parece com um p" virava a tampa traseira pelo "carro".
// So entra palavra curta que o catalogo de aparencia usa; artigo e preposicao
// de uma ou duas letras nunca, mesmo se um dia um simbolo tiver letra A.
const CURTAS_QUE_NAO_SAO_LETRA = new Set([
  "a", "e", "o", "os", "as", "um", "de", "do", "da", "em", "no", "na", "se", "eu", "me", "ou",
]);
// O reconhecedor ora escreve a letra ("um p"), ora o nome dela ("um pe",
// "um te"), ja sem acento aqui. O nome so vira letra logo depois de "um",
// "uma", "letra" ou "tipo": "pe" sozinho e o pe mesmo, e "de" e "e" sao
// palavras. Medido no Poco em 29/10: "Ela se parece com um pe".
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

// "No meu carro", "do meu painel": o possessivo diz de quem e o carro, nao
// como e o desenho. Medido no Poco em 29/10: "acendeu uma luz vermelha no meu
// carro" oferecia tampa traseira ou porta aberta, porque "carro" e termo das
// duas, e a resposta seguinte ("parece com um P") ficava presa a elas.
// "Carro de lado", sem possessivo, continua sendo desenho.
const POSSE = /\b(?:(?:n|d)[oa]s?\s+|[oa]\s+|em\s+|pro\s+)?(?:meu|minha|nosso|nossa|seu|sua)\s+(?:carro|veiculo|polo|painel|automovel)\b/g;
const semPosse = (texto) =>
  String(texto ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(POSSE, " ");

const COR_PLURAL = { vermelho: "vermelhas", amarelo: "amarelas", verde: "verdes", azul: "azuis", branco: "brancas" };

// O coringa do manual: "Luz de advertencia central. Observar as informacoes
// adicionais no display do instrumento combinado". Aparece duas vezes, em
// vermelho e em amarelo, e e longo e generico. Medido: era o segundo colocado
// em quase toda consulta. Continua no catalogo, porque existe no painel, mas
// entra penalizado. Um coringa nao pode ser a explicacao mais provavel de uma
// descricao especifica.
// Ablacao de 26/10 no dev: desligado, nenhuma metrica muda (identificacao 19/20
// nos dois); o efeito nao aparece nas 20 perguntas de simbolo do dev.
const CORINGA = /observar as informações adicionais no display/i;

// Peso de cada eixo. A aparencia pesa mais porque e o eixo em que o motorista
// fala. O significado entra com peso menor, para ainda casar quem usa o termo
// tecnico: "acendeu a luz do ABS", "luz de airbag".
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

// "Luz" e feminino; o catalogo guarda a cor no masculino.
const COR_DA_LUZ = { vermelho: "vermelha", amarelo: "amarela", verde: "verde", azul: "azul", branco: "branca" };
// Luz candidata a pedir a cor: precisa chegar a esta fracao do melhor escore.
const METADE_DO_MELHOR = 0.5;
const juntarComOu = (itens) =>
  itens.length < 2 ? itens.join("") : `${itens.slice(0, -1).join(", ")} ou ${itens.at(-1)}`;

// Limpeza defensiva do texto que vai para a fala.
//
// O manual usa uma fonte de icones, e os glifos dela caem na area de uso
// privado do Unicode (U+E000 a U+F8FF). Eles sobrevivem a extracao de texto e
// aparecem como quadradinho na tela, mas o problema real e o sintetizador de
// voz: ele nao tem o que falar ali. As setas de referencia cruzada do manual
// tem o mesmo destino. Limpo no dado e limpo aqui, porque uma reextracao
// futura traria tudo de volta.
export const limpo = (t) =>
  String(t ?? "")
    .replace(/[-]/g, "")
    .replace(/→/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[.\s]+$/, "");

export const ALERTA_NAO_PROSSEGUIR = "O manual marca esta luz como Nao prosseguir. Pare em local seguro.";

/**
 * O que o motorista ouve quando a luz foi identificada sem ambiguidade.
 * Exportada porque a folha de conferencia (src/conferencia.js) tem que mostrar
 * ao Leo exatamente esta frase: conferir uma copia montada a parte deixaria a
 * fala real sem conferencia no dia em que as duas divergissem.
 */
export function falaDaLuz(simbolo, orientacao) {
  return orientacao
    ? `A luz ${COR_DA_LUZ[simbolo.cor] ?? simbolo.cor} que acendeu pode indicar que ${orientacao.pode_ser}. ${orientacao.o_que_fazer}`
    : `${limpo(simbolo.significado)}.`;
}

/**
 * @param {object} catalogo    dados/simbolos.json
 * @param {object} aparencias  dados/aparencia.json
 * @param {object} orientacoes dados/orientacao.json. Opcional: sem ele a
 *   resposta volta a ser o significado cru do manual.
 * @param {object} ablacao chaves da ferramentas/ablacao.mjs, todas ligadas por
 *   padrao. Cada uma desligada volta ao comportamento que o comentario do
 *   fator descreve como o anterior a ele:
 *   aparencia          false: casa so contra o significado, como antes da
 *                      separacao dos dois eixos (sem aparencia e sem termos)
 *   corMultiplicativa  false: a cor soma ou subtrai 4 pontos fixos
 *   coringa            false: sem a penalidade do coringa
 *   idf                false: peso 1 de idf por termo
 */
// Entrada estrita do dominio (plano 2026-11-27-captura-pelo-dominio-de-simbolos).
// A entrada de sempre aceita qualquer pergunta com cor ou com uma palavra de
// pista, e o dominio, que vem primeiro no roteador, ficava com "acende a luz
// da sala" e com "como vejo o consumo medio no painel". Aqui as pistas tem
// papel: evento (algo acendeu), objeto (uma luz, um simbolo) e lugar (o
// painel). Uma pista sozinha nao basta.
//   (A) evento e mais alguma coisa: cor, objeto, lugar ou termo do catalogo;
//   (B) cor e objeto, ou cor e lugar;
//   (C) objeto e termo do catalogo.
// "sinal" e "lampada" so contam pelo evento que vier junto: sinal de transito
// e lampada de farol nao sao luz de advertencia.
const EVENTO = /\b(acendeu|acesa|aceso|acender|piscando|pisca|apareceu|surgiu)\b/;
const OBJETO = /\b(luz|luzes|simbolo|icone|desenho)\b/;
const LUGAR = /\b(painel|quadro)\b/;

/**
 * @param {string} pergunta
 * @param {boolean} temCor     a pergunta cita uma cor
 * @param {boolean} temTermo   a pergunta tem palavra da descricao de algum simbolo que nao e pista
 */
export function entradaEstrita(pergunta, temCor, temTermo) {
  const t = String(pergunta).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const evento = EVENTO.test(t);
  const objeto = OBJETO.test(t);
  const lugar = LUGAR.test(t);
  return (evento && (temCor || objeto || lugar || temTermo))
    || (temCor && (objeto || lugar))
    || (objeto && temTermo);
}

// Entrada combinada (plano 2026-11-27-captura-de-simbolos-segunda-regra). A
// estrita soltou as perguntas indevidas e derrubou o alerta de parada de 8
// para 4 em 14: nao previa o aviso descrito sem luz ("o painel avisa que o
// fluido de freio esta baixo") nem o ponteiro. Aqui:
//   (A) e (B) como na estrita;
//   (C) objeto e termo do catalogo, menos em pergunta de procedimento
//       ("como desligo a luz do porta-malas" e do manual);
//   (D) lugar e relato: o painel avisa, diz, indica, acusa.
// "mostra" nao e relato: "o que mostra o painel de instrumentos" e do manual.
// "mostrou" e "mostrando" sao: "o painel mostrou falha na direcao" (ajuste nas
// sondas de guarda, antes do congelamento).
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

// Entrada com variacoes de forma (plano 2026-11-27-entrada-de-simbolos-variacoes-de-forma).
// A combinada so conhecia o singular ("acendeu", "acesa") e tratava qualquer
// "como" como pergunta de procedimento. Ficavam de fora "as luzes do painel
// estao acesas", "tem uma luz no painel" e "a luz do oleo, como procedo", que
// a entrada original aceitava. Aqui:
//   eventos e objetos com flexao; cor no plural conta como cor;
//   (E) objeto e lugar;
//   "acende" fica de fora dos eventos: e a forma do pedido ("acende a luz
//   da sala"), a falha que abriu esta frente;
//   procedimento e "como" seguido de verbo de operar ou consertar, e vale
//   para (C) e (E). "como procedo" e "como resolvo" nao sao procedimento.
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
  // Sem a chave, vale o que o config diz. O padrao e a combinada desde o
  // segundo marco; a entrada das medidas ate 26/11 e CAPTURA_SIMBOLOS=atual.
  const capturaEstrita = ablacao?.capturaEstrita ?? config.capturaSimbolos === "estrita";
  const capturaFormas = ablacao?.capturaFormas ?? (ablacao?.capturaCombinada === undefined && !capturaEstrita && config.capturaSimbolos === "formas");
  const capturaCombinada = (ablacao?.capturaCombinada ?? (!capturaEstrita && config.capturaSimbolos === "combinada")) || capturaFormas;
  const entradaNova = capturaFormas ? entradaFormas : entradaCombinada;

  const simbolos = catalogo.simbolos;
  const mapa = aparencias?.simbolos ?? {};
  const guia = orientacoes?.simbolos ?? {};

  const aparenciaDe = (s) => (comAparencia ? mapa[String(s.id)] : null) ?? { aparencia: "", termos: [] };
  // As letras e siglas curtas que algum desenho do catalogo tem.
  const letras = new Set();
  for (const s of simbolos) {
    const ap = aparenciaDe(s);
    for (const t of [...(ap.termos ?? []), ap.aparencia ?? ""]) for (const c of curtas(t)) letras.add(c);
  }
  const tokens = (texto) => {
    const t = semPosse(texto);
    return [...tokenizar(t), ...curtas(t).filter((c) => letras.has(c))];
  };

  // Indice ponderado: termo -> peso acumulado, por simbolo.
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

  // IDF sobre o catalogo. Sem isto, "luz" e "exclamacao" pesam igual a
  // "termometro", e termo comum decide a resposta. Ablacao de 26/10 no dev:
  // desligado, nenhuma metrica muda (identificacao 19/20 nos dois); o efeito
  // nao aparece nas 20 perguntas de simbolo do dev.
  const df = new Map();
  for (const p of pesos) for (const t of p.keys()) df.set(t, (df.get(t) ?? 0) + 1);
  const N = simbolos.length;
  const idf = comIdf ? (t) => Math.log(1 + N / ((df.get(t) ?? 0) + 0.5)) : () => 1;

  const ehCoringa = simbolos.map((s) => CORINGA.test(s.significado));

  return {
    nome: "simbolos",
    // O que o aplicativo mostra ao motorista no lugar do nome interno.
    rotulo: "Luz do painel",

    descreve: () =>
      "Identifica uma luz de advertencia do painel a partir da descricao do " +
      "motorista, por cor e por aparencia, e diz o que ela significa segundo o manual.",

    /**
     * Ranking cru, sem a redacao da resposta. Exposto para o experimento D4.
     *
     * `somente` e a lista de ids que uma pendencia deixou em jogo: quando a
     * pergunta de volta era "qual das duas", a resposta do motorista so pode
     * escolher entre elas, senao a fala curta ("a que tem OFF") ganharia de
     * qualquer simbolo do catalogo. Sem `somente` o comportamento e o de sempre.
     */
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
          // A cor e o atributo mais confiavel: o motorista quase sempre acerta
          // a cor e quase nunca acerta o nome do sistema.
          //
          // Ela entra como FATOR, nao como parcela. A versao anterior somava
          // ou subtraia 4 pontos fixos, e isso deixou de significar qualquer
          // coisa quando os escores passaram a chegar a 50. Medido: "acendeu
          // uma luz vermelha de bateria" escolhia a bateria de celular, que e
          // branca, porque ela acumulava mais peso no termo "bateria" e os 4
          // pontos de penalidade nao davam conta da diferenca.
          //
          // Nao e filtro: o simbolo de outra cor continua no ranking, apenas
          // muito abaixo. Assim o sistema ainda responde quando a pessoa erra a
          // cor ou descreve so o desenho.
          //
          // A ablacao reproduz a versao anterior ao pe da letra: a soma vale
          // tambem para simbolo sem termo nenhum casado, que entra com 4.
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
      // Na combinada a fala que responde a uma pergunta do proprio dominio
      // ("e vermelha", depois de "de que cor e a luz?") passa pela entrada
      // anterior, de cor ou pista: sozinha ela so tem cor, e pela combinada o
      // turno ia parar no manual. Entrada nenhuma seria largo demais: "a
      // primeira" abriria pendencia nova a cada turno (achado dos testes de
      // dialogo na troca do padrao, 27/11).
      const respondeAoDominio = contexto.extras?.pendencia?.dominio === "simbolos" || contexto.extras?.respondeA === "simbolos";
      if (capturaCombinada) {
        const temTermo = tokens(pergunta).some((t) => !NAO_DISTINGUEM.has(t) && df.has(t));
        const pelaCombinada = entradaNova(pergunta, cor !== null, temTermo);
        // Na resposta a pendencia vale qualquer das duas entradas. So a
        // anterior recusava a juntada de uma pergunta que a combinada aceitou
        // por "indicador" ou "ponteiro", palavras que a lista antiga nao tem:
        // "o indicador do oleo" e depois "nao sei" terminava em recusa.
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

      // Descricao sem nada que separe uma luz das outras: perguntar pelo
      // desenho em vez de chutar. A cor sozinha so basta quando ha uma luz
      // daquela cor no catalogo ("acendeu uma luz azul" e o farol alto).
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
          // Confianca aqui e de que perguntar e o certo, nao de identificacao.
          // Precisa passar do limiar do roteador, senao a pergunta cai no
          // manual, que responde "luz amarela" com qualquer trecho.
          confianca: 0.5,
          suportada: true,
          ambiguo: true,
          // Sem candidatos: a proxima fala e juntada a esta pergunta e o
          // ranking roda de novo sobre o catalogo inteiro.
          pendencia: { dominio: "simbolos", pergunta, cor, candidatos: null },
        };
      }

      // So vale a pendencia que este dominio abriu: a de outro dominio pode ter
      // uma lista de ids que significa outra coisa.
      const pend = contexto.extras?.pendencia;
      let somente = pend?.dominio === "simbolos" ? pend.candidatos ?? null : null;
      // A lista so vale se a resposta escolhe entre os candidatos. Resposta
      // que nao casa com nenhum deles ("parece com um P" depois de "tampa ou
      // porta?") descreve outra luz: o ranking volta ao catalogo inteiro, em
      // vez de a pergunta original decidir sozinha ou o turno cair em recusa.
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

      // Sem cor, a descricao pode servir a luzes de cores diferentes, e a cor
      // muda o que fazer. Medido em 29/10: "a luz da bateria" saia como a
      // branca (bateria do celular, 24,4) e nao a vermelha (carga, 13,5), e
      // "a luz do oleo" como a amarela (nivel) e nao a vermelha (pressao, que
      // manda parar). Conta so a luz que casa com uma palavra da descricao e
      // chega a metade do melhor escore: a que pontua por ruido nao entra.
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
          // Ja perguntou e a cor nao veio: diz o que cada cor quer dizer, em
          // vez de escolher uma. Uma vez so: nao abre outra pendencia.
          return {
            texto: opcoes
              .map((s, k) =>
                `Se for ${nomes[k]}, pode indicar que ${guia[String(s.id)]?.pode_ser ?? limpo(s.significado).toLowerCase()}.` +
                // O alerta da luz que manda parar nao pode sumir so porque a
                // cor nao foi dita: fica na frase da cor dela.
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

      // Confianca mede QUALIDADE DA IDENTIFICACAO. Ambiguidade e sinal separado.
      //
      // A versao anterior usava so a margem para o segundo colocado, e isso
      // confundia duas coisas. "Acendeu a luz amarela do ABS" identificava o
      // simbolo certo mas empatava com o controle de tracao, que tambem contem
      // "ABS". Margem zero virava confianca baixa e o roteador descartava uma
      // identificacao correta. Ambiguidade muda o TEXTO, nao o direito de
      // responder.
      // Ambiguidade por margem RELATIVA. Margem absoluta nao serve porque o
      // escore varia uma ordem de grandeza conforme quantos termos casam: 4
      // pontos de diferenca sao decisivos num escore de 6 e irrelevantes num de
      // 50. Medido: "acendeu uma luz vermelha de freio" casa quase igual com o
      // freio de estacionamento e com o sistema de freio, e as duas sao
      // respostas plausiveis para essa descricao. Isso tem que virar pergunta,
      // nao chute.
      const margem = segundo ? melhor.escore - segundo.escore : melhor.escore;
      const ambiguo = !segundo ? false : margem / melhor.escore < 0.25;
      const qualidade = melhor.escore / (melhor.escore + 5);
      const confianca = Math.max(0.2, Math.min(1, ambiguo ? qualidade * 0.75 : qualidade));

      const s = melhor.s;
      const paginas = s.paginas_manual.length
        ? `manual, pagina ${s.paginas_manual.join(" e ")}`
        : `manual, tabela de luzes de advertencia, pagina ${s.pagina_tabela}`;

      // O significado do manual identifica a luz mas nao ajuda o motorista:
      // "Pressao dos pneus muito baixa ou sistema de controle dos pneus
      // avariado" usa termo tecnico e nao diz o que fazer. A fala vem de
      // dados/orientacao.json, parafrase do manual escrita a mao e com pagina,
      // pela mesma regra do alerta: conselho sobre o carro nao sai de modelo.
      const o = guia[String(s.id)];
      let texto = falaDaLuz(s, o);
      if (ambiguo && segundo) {
        // Desambiguar pela APARENCIA, nao pelo significado: perguntar "e a de
        // pressao dos pneus ou a de controle de tracao" nao ajuda quem nao sabe
        // o que a luz significa. Perguntar pelo desenho ajuda.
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
        // A pagina da orientacao fica em campo proprio, e nao em fonte, de
        // proposito: o avaliador acerta a pagina se QUALQUER numero citado em
        // fonte bater com o gabarito, entao acrescentar paginas ali subiria a
        // metrica sem a identificacao ter melhorado.
        fonte: paginas,
        fonte_orientacao: o && !ambiguo ? `manual, pagina ${o.paginas.join(" e ")}` : undefined,
        urgencia: o && !ambiguo ? o.urgencia : undefined,
        confianca,
        suportada: true,
        ambiguo,
        // Duas luzes plausiveis: a proxima fala so pode escolher entre elas.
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
