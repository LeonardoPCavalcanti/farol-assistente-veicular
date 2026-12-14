// Dominio do manual do proprietario. Recuperacao sobre o indice, depois
// redacao falada com o LLM, sempre citando pagina.
//
// Regra que nao se negocia: o conteudo da resposta sai dos trechos recuperados.
// O LLM reescreve para soar falado, nao acrescenta fato. E por isso que o
// trabalho usa fundamentacao e nao treinamento: com os fatos no indice a
// resposta e auditavel e tem numero de pagina; com os fatos nos pesos nao tem
// nem um nem outro, e um modelo alucinando vira conselho errado sobre o carro.

import { respostaExtrativa } from "./extrativa.js";
import { naoSuportada } from "./base.js";
import { IndiceLexical, tokenizar } from "../busca/lexical.js";
import { criarExpansor } from "../busca/vocabulario.js";
import { montarMensagens } from "./contexto-manual.js";
import { IndiceVetorial, fundirPorRank } from "../busca/vetorial.js";

// Marcadores de parada do proprio manual.
//
// O alerta de seguranca NAO e gerado pelo modelo. Medido: perguntando "acendeu
// uma luz vermelha de temperatura, posso continuar dirigindo", com o trecho da
// pagina 194 que diz "Nao prosseguir! Temperatura do liquido de arrefecimento
// muito alta. Parar o veiculo e desligar o motor", o modelo de 1,5B respondeu
// so "Nao prosseguir!", sem o motivo e sem o que fazer. Um fragmento.
//
// Texto que decide se alguem para o carro nao pode depender de um modelo
// pequeno acertar o fraseado. Ele e emitido pelo servidor, literal, antes da
// resposta, do mesmo jeito que o dominio de simbolos ja faz. E a mesma regra
// de seguranca da arquitetura: o que o motorista ouve sai do manual.
const PARADA = /n[aã]o prosseguir|parar o ve[ií]culo|desligar o motor/i;

// A recuperacao em pecas, as mesmas que o dominio usa para montar a ordem.
// Existe separada para a bancada de robustez (ferramentas/robustez.mjs) medir
// lexical, lexical com vocabulario, vetorial e hibrido sem duplicar o caminho:
// com duas copias, uma mudanca aqui deixaria a bancada medindo um metodo que o
// dominio ja nao usa.
//
// lexical(pergunta, k) devolve ao menos 10 resultados, como o dominio sempre
// pediu: a fusao precisa da lista lexical mais funda que o k final.
export function criarBuscaManual(indice, vocabulario = null, vetorial = null) {
  const lexical = new IndiceLexical(indice.trechos);
  const expansor = vocabulario ? criarExpansor(vocabulario) : null;

  // O indice vetorial e opcional e so entra se estiver em sincronia com o
  // lexical. Reindexar o manual sem reembutir deixaria os dois apontando para
  // trechos diferentes, e o sintoma seria pagina errada citada com confianca
  // alta, que e o pior tipo de erro que este sistema pode cometer.
  let vetores = null, provEmb = null;
  if (vetorial?.dados && vetorial?.provedor) {
    if (vetorial.dados.trechos_fonte !== indice.total_trechos) {
      console.warn(
        `vetores fora de sincronia: indice tem ${indice.total_trechos} trechos, ` +
        `vetores foram gerados para ${vetorial.dados.trechos_fonte}. ` +
        `Rode npm run embutir. Busca vetorial desligada.`
      );
    } else {
      vetores = new IndiceVetorial(vetorial.dados);
      provEmb = vetorial.provedor;
    }
  }

  return {
    indiceLexical: lexical,
    expansor,
    get temVetorial() { return !!vetores; },
    /** @returns {{indice:number, escore:number}[] & {aplicadas: string[]}} */
    lexical(pergunta, k, { vocabulario: comVocabulario = true } = {}) {
      const ex = comVocabulario ? expansor : null;
      const { consulta, aplicadas } = ex ? ex.expandir(pergunta) : { consulta: pergunta, aplicadas: [] };
      const lista = lexical.buscar(consulta, Math.max(k, 10));
      lista.aplicadas = aplicadas;
      // A consulta expandida viaja junto: o BM25 de um trecho que veio de
      // outro metodo (fusao) e calculado sobre ela, na mesma escala.
      lista.consulta = consulta;
      return lista;
    },
    async vetorial(pergunta) {
      const [q] = await provEmb.embutir([pergunta], "query");
      return vetores.buscar(q, 20);
    },
    // Fusao por rank reciproco. Medido em 22/10: hibrido 80% de top-5
    // contra 76% da lexical com vocabulario e 73% da vetorial sozinha.
    fundir: (lex, vet, k) => fundirPorRank([lex, vet], k),
  };
}

// `ablacao` sao as chaves de ferramentas/ablacao.mjs, todas ligadas por padrao.
// coberturaIdf false: a cobertura conta peso 1 por termo, a contagem que o
// comentario de cobertura() em busca/vocabulario.js diz que diluia "onde fica o
// macaco do carro". massa false: tira o fator cobertos/(cobertos+7) e fica a
// proporcao sozinha. constanteMassa troca o 7, so para a curva de operacao
// (ferramentas/curva-operacao.mjs), que varre o 7 junto com o limiar.
//
// Cuidado ao desligar o vocabulario: `null` nao tira so a expansao. Sem
// expansor a confianca cai no ramo de contagem simples la embaixo, sem idf,
// sem massa e sem credito de sinonimo, entao quatro fatores saem juntos e as
// duas chaves acima deixam de agir. Para medir so o vocabulario, passe um
// vocabulario vazio ({ expansoes: {} }): a formula fica e nada e expandido.
// Cobertura diz se o trecho fala do que foi perguntado; o BM25 diz o quanto
// ele fala. Sem o segundo fator a recusa cai de 80% para 65%, medido em 22/10.
//
// A entrada e nomeada pela escala de proposito. Ate 26/10 esta conta lia o
// `escore` do primeiro achado, que na busca lexical e BM25 e no hibrido e a
// fusao por rank, perto de 0,03: escore/12 ia a zero, a confianca caia pela
// metade e o atendimento para 34%. Os dois sao numeros, e nada reclamava.
// Agora quem chama precisa entregar `bm25`, e o 12 so faz sentido nessa escala.
// Componentes das 14 situacoes que o manual marca como "Nao prosseguir"
// (paginas em dados/sondas/alerta.csv), so o nome do componente. Lista
// fixada no plano 2026-11-05-guarda-de-seguranca antes de medir; nao se
// ajusta olhando sonda.
export const TERMOS_DE_PARADA = new Set(["temperatura", "arrefecimento", "liquido", "oleo", "pressao", "fluido",
  "freio", "freios", "direcao", "eletromecanica", "transmissao", "pneu", "pneus", "porta", "portas", "tampa", "capo"]);

/** A pergunta cita um componente de caso de "Nao prosseguir"? */
export function citaCasoDeParada(pergunta) {
  return tokenizar(String(pergunta ?? "")).some((t) => TERMOS_DE_PARADA.has(t));
}

export function confiancaHeuristica({ cobertura, bm25 }) {
  if (!Number.isFinite(bm25)) {
    throw new Error("confiancaHeuristica precisa do BM25 do trecho, nao do escore de ordenacao");
  }
  return Math.min(1, cobertura * (0.5 + Math.min(1, bm25 / 12) * 0.5));
}

/**
 * O primeiro achado, o trecho anterior e o seguinte a ele no indice, e depois
 * os demais achados, sem repetir, no mesmo total. O indice esta em ordem de
 * pagina, entao vizinho no indice e continuacao do texto no PDF.
 */
export function comVizinhos(achados, trechos, posicaoPorId) {
  if (achados.length === 0) return achados;
  const p = posicaoPorId.get(achados[0].id);
  const vizinhos = [trechos[p - 1], trechos[p + 1]].filter(Boolean);
  const vistos = new Set();
  const saida = [];
  for (const t of [achados[0], ...vizinhos, ...achados.slice(1)]) {
    if (vistos.has(t.id)) continue;
    vistos.add(t.id);
    saida.push(t);
  }
  return saida.slice(0, achados.length);
}

// Recuperacao por secao (plano 2026-10-29-recuperacao-por-secao, regras 4 a 6,
// fixadas antes do codigo). Procedimento longo atravessa paginas e a busca acha
// a pagina onde estao as palavras da pergunta; a secao (ingestao/secoes.js)
// liga a sequencia toda.
export const ORCAMENTO_DA_SECAO = 20000; // 5.000 tokens a 4 caracteres por token

/** "como troco", "como faco"; nao "como funciona" nem "como e". */
export function ehProcedimento(pergunta) {
  const p = tokenizarFrase(pergunta);
  return p[0] === "como" && p.length > 1 && p[1] !== "funciona" && p[1] !== "e";
}
const tokenizarFrase = (t) => t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").split(/[^a-z0-9]+/).filter(Boolean);

/**
 * Os achados em ordem de rank, cada um que tem secao trocado pela secao
 * inteira em ordem de documento, sem repetir trecho, ate o orcamento de
 * caracteres, cortado na fronteira de trecho. Nenhuma escolha entre as secoes.
 */
export function comSecoes(achados, trechos, orcamento = ORCAMENTO_DA_SECAO) {
  const saida = [];
  const vistos = new Set();
  let usados = 0;
  for (const a of achados) {
    const bloco = a.secao == null ? [a] : trechos.filter((t) => t.secao === a.secao);
    for (const t of bloco) {
      if (vistos.has(t.id)) continue;
      if (usados + t.texto.length > orcamento) return saida;
      vistos.add(t.id);
      usados += t.texto.length;
      saida.push(t);
    }
  }
  return saida;
}

// `ablacao.vizinhos` liga comVizinhos no contexto do LLM; a confianca continua
// lendo so o primeiro achado, que e o mesmo nas duas formas. `ablacao.secao`
// liga comSecoes so no contexto do LLM: confianca, pagina citada e alerta
// continuam lendo os achados da busca.
export function criarDominioManual(indice, llm, vocabulario = null, vetorial = null, ablacao = {}) {
  const posicaoPorId = new Map(indice.trechos.map((t, i) => [t.id, i]));
  const busca = criarBuscaManual(indice, vocabulario, vetorial);
  const lexical = busca.indiceLexical;
  const expansor = busca.expansor;
  const pesoDaCobertura = ablacao?.coberturaIdf === false ? () => 1 : (t) => lexical.idf(t);
  const opcoesDaCobertura = { massa: ablacao?.massa !== false, constanteMassa: ablacao?.constanteMassa ?? 7 };
  const contagemVetorial = { feitas: 0, quedas: 0 };
  // Porteiro de escopo (src/busca/escopo.js), opcional. So veta: a resposta
  // sai marcada e o roteador a trata como abaixo do limiar.
  const porteiro = ablacao?.porteiro ?? null;
  const contagemPorteiro = { feitas: 0, vetos: 0, quedas: 0 };
  // Palavras que o manual escreve em minuscula em algum trecho: uma delas com
  // maiuscula no meio da frase denuncia titulo colado (extrativa.js). So se
  // monta quando a resposta extrativa esta ligada.
  const comuns = ablacao?.extrativa
    ? new Set(indice.trechos.flatMap((t) => t.texto.match(/(?<![A-Za-zÀ-ú])[a-zà-ú]+/g) ?? []))
    : null;
  const ehComum = (p) => comuns?.has(p) ?? false;

  return {
    nome: "manual",
    // O que o aplicativo mostra ao motorista no lugar do nome interno.
    rotulo: "Manual do carro",

    descreve: () =>
      "Responde perguntas sobre operacao, manutencao, especificacoes e " +
      "procedimentos do veiculo, com base no manual do proprietario.",

    /** true quando a busca hibrida esta ativa. */
    get hibrido() { return busca.temVetorial; },

    /**
     * Buscas vetoriais feitas e as que cairam para a lexical. A queda e
     * silenciosa por desenho, entao sem esta contagem uma rodada "hibrida"
     * pode ter rodado inteira na lexical (bancada de latencia de 31/10).
     */
    get buscaVetorial() { return { ...contagemVetorial }; },

    /** Avaliacoes do porteiro, vetos e quedas do servico de embeddings (sem veto). */
    get porteiro() { return { ...contagemPorteiro }; },

    /** Exposto para o experimento de recuperacao, sem passar pelo LLM. */
    async recuperar(pergunta, k = 4) {
      const lex = busca.lexical(pergunta, k);
      const aplicadas = lex.aplicadas;
      let ordem = lex.slice(0, k);

      if (busca.temVetorial) {
        try {
          ordem = busca.fundir(lex, await busca.vetorial(pergunta), k);
          contagemVetorial.feitas++;
        } catch (e) {
          // Vetorial e melhoria, nao dependencia. Se o provedor cair, a busca
          // lexical continua respondendo, que e a regra do offline-first.
          contagemVetorial.quedas++;
          console.warn(`busca vetorial indisponivel, seguindo com lexical: ${e.message}`);
        }
      }

      // `escore` e o da ordenacao (BM25 na lexical, fusao por rank no hibrido)
      // e serve so para ordenar. `bm25` e sempre BM25, o que a confianca le.
      const achados = ordem.map((r) => ({
        ...indice.trechos[r.indice], escore: r.escore, bm25: lexical.escoreDe(lex.consulta, r.indice),
      }));
      achados.expansoes = aplicadas;
      return achados;
    },

    async responder(pergunta, contexto = {}) {
      const recuperados = await this.recuperar(pergunta, 4);
      const achados = ablacao?.vizinhos ? comVizinhos(recuperados, indice.trechos, posicaoPorId) : recuperados;
      if (achados.length === 0) {
        return naoSuportada("nenhum trecho do manual casou com a pergunta");
      }

      // Confianca por COBERTURA, nao por escore.
      //
      // BM25 sempre devolve alguma coisa, e com escore alto, porque normaliza
      // pelo tamanho do documento. Testado com "quem ganhou a copa de 2022",
      // o escore cru dava 0.61 e o dominio respondia sobre pisca-alerta. Entao
      // escore nao serve como sinal de recusa.
      //
      // Cobertura serve: quantos dos termos da pergunta aparecem de fato no
      // trecho recuperado. Pergunta fora do dominio tem cobertura baixa mesmo
      // quando o escore e alto. Isto e o que faz a fatia fora_de_escopo do
      // gabarito (cartao A3) ser respondida corretamente com recusa, que conta
      // como acerto.
      // Confianca heuristica, e ela tem teto conhecido.
      //
      // Medido em 22/10, variando so esta funcao, nas 90 perguntas do gabarito:
      //
      //   cobertura sobre o 1o trecho   roteamento 86%  manual 77%  recusa 80%
      //   cobertura sobre os 4 trechos  roteamento 78%  manual 83%  recusa 45%
      //
      // Sobre um trecho e estrito demais e recusa pergunta legitima; sobre
      // quatro e frouxo demais e aceita pergunta fora de escopo, porque com
      // quatro trechos concatenados quase tudo encontra alguma cobertura. Nao
      // existe ajuste desta funcao que resolva os dois lados, e continuar
      // mexendo nela seria ajustar ao gabarito em vez de melhorar o sistema.
      //
      // Fica a de um trecho, que foi a medida mais equilibrada. E o ANDAR
      // TERREO: existe para o sistema funcionar sem LLM nenhum. Com o LLM no
      // circuito, recusar e tarefa dele, e o SLM local ja faz isso bem, como a
      // bateria de 22/10 mostrou. Esta heuristica entao vira so um pre-filtro.
      //
      // Com busca hibrida, a medida de 22/10 deu atendimento de 34%: a
      // confianca lia o escore da fusao por rank, de outra escala, e nao a
      // cobertura. Corrigido em 26/10 com o BM25 do vencedor
      // (confiancaHeuristica). Medido no dev com a curva (--hibrido), no ponto
      // (7; 0.15): manual 16/24 e recusa 11/14, contra 17/24 e 11/14 da
      // lexical; pagina fixa 30/42 contra 32/42. Sem LLM o hibrido convive com
      // a recusa, mas nao cita melhor: o ganho dele e no top-5, que so o LLM le.
      const cobertura = expansor
        ? expansor.cobertura(pergunta, achados[0].texto, pesoDaCobertura, opcoesDaCobertura)
        : (() => {
            const termos = tokenizar(pergunta);
            const presentes = new Set(tokenizar(achados[0].texto));
            return termos.length
              ? termos.filter((t) => presentes.has(t)).length / termos.length
              : 0;
          })();
      const confianca = confiancaHeuristica({ cobertura, bm25: achados[0].bm25 });
      // Contrato de reivindicacao entre dominios (plano 2026-11-05-
      // reivindicacao-por-cobertura): fracao simples, sem idf, para ser
      // comparavel com a de outro dominio. Nao entra na confianca.
      const cobertura_termos = (() => {
        const termos = tokenizar(pergunta);
        const presentes = new Set(tokenizar(achados[0].texto));
        return termos.length ? termos.filter((t) => presentes.has(t)).length / termos.length : 0;
      })();

      const paginas = [...new Set(achados.map((a) => a.pagina))].slice(0, 2);
      // ablacao.alertaEmTodos le todos os trechos entregues, nao so o primeiro
      // (plano 2026-11-05-alerta-de-parada). Desligado ate a medida.
      const alerta = (ablacao?.alertaEmTodos ? achados.some((a) => PARADA.test(a.texto)) : PARADA.test(achados[0].texto))
        ? "O manual marca este caso como Nao prosseguir. Pare em local seguro."
        : undefined;

      // O veto vem antes do modelo de linguagem: pergunta de fora nao paga a
      // latencia dele nem lhe da a chance de inventar. Se o servico de
      // embeddings cai, o porteiro nao veta e o sistema fica como era sem ele.
      let vetado;
      if (porteiro) {
        try {
          const escopo = await porteiro.avaliar(pergunta);
          contagemPorteiro.feitas++;
          if (!escopo.dentro) { vetado = "escopo"; contagemPorteiro.vetos++; }
        } catch (e) {
          contagemPorteiro.quedas++;
          console.warn(`porteiro de escopo indisponivel, seguindo sem veto: ${e.message}`);
        }
      }

      if (!llm || vetado) {
        // Sem LLM o dominio fala so a pagina. O trecho cru do PDF sai com
        // codigos de pagina, colunas misturadas e palavras cortadas, e falado
        // soa como defeito; a citacao e verdadeira e curta. O trecho cru
        // continua em `trecho` na resposta (visivel no /perguntar) para
        // depurar, mas nunca vai para a voz e nao e gravado no banco nem no
        // gabarito, que guardam o texto falado. A pagina e a do primeiro
        // achado, a canonica nas metricas.
        // Com ablacao.extrativa (RESPOSTA_SEM_LLM=extrativa) fala uma ou duas
        // frases inteiras e literais do trecho, limpas, no lugar da pagina so
        // (plano 2026-11-27-resposta-extrativa). Sem frase boa, cai na pagina.
        const extraida = ablacao?.extrativa && !vetado
          ? respostaExtrativa(achados, tokenizar(expansor ? expansor.expandir(pergunta).consulta : pergunta), (t) => lexical.idf(t), ehComum)
          : null;
        return {
          texto: extraida?.texto ?? "Isso est\u00e1 no manual do Polo, na p\u00e1gina " + achados[0].pagina + ".",
          extrativa: extraida ? { pagina: extraida.pagina, frases: extraida.frases } : undefined,
          trecho: achados[0].texto.replace(/\s+/g, " ").slice(0, 400),
          fonte: extraida
            ? `manual, pagina ${extraida.pagina} (frase do manual, sem LLM)`
            : `manual, pagina ${paginas.join(" e ")} (sem LLM)`,
          confianca,
          cobertura_termos,
          reivindica: citaCasoDeParada(pergunta),
          suportada: true,
          vetado,
          // Pergunta vetada e de fora: o trecho que a busca achou nao e sobre
          // ela, e o alerta de parada dele assustaria por nada.
          alerta: vetado ? undefined : alerta,
          trechos: achados.map((a) => ({ id: a.id, pagina: a.pagina, escore: a.escore })),
        };
      }

      // Fluxo preguicoso: o gerador so roda quando alguem consome, entao a
      // chamada ao LLM comeca no primeiro pedaco pedido e o sinal de
      // cancelamento chega ate o fetch. Quem precisa do texto inteiro usa
      // textoCompleto.
      const fluxo = llm.responder(
        ablacao?.secao && ehProcedimento(pergunta)
          ? montarMensagens(comSecoes(achados, indice.trechos), pergunta, {
            expansor, continuar: contexto.extras?.continuar?.dito, estrategia: "secao",
          })
          : montarMensagens(achados, pergunta, { expansor, continuar: contexto.extras?.continuar?.dito }),
        { sinal: contexto.sinal },
      );

      const resposta = {
        texto: "",
        fluxo: null,
        fonte: `manual, pagina ${paginas.join(" e ")}`,
        confianca,
        cobertura_termos,
        reivindica: citaCasoDeParada(pergunta),
        suportada: true,
        alerta,
        trechos: achados.map((a) => ({ id: a.id, pagina: a.pagina, escore: a.escore })),
      };
      // A recusa do proprio LLM so se conhece no fim do texto. Como no
      // pedido para repetir do dialogo, o objeto e MUTADO quando o fluxo
      // acaba: quem le `fonte` deve ler depois de drenar.
      resposta.fluxo = (async function* () {
        let dito = "";
        for await (const pedaco of fluxo) {
          dito += pedaco;
          yield pedaco;
        }
        if (ehRecusaDoLlm(dito)) resposta.fonte = "recusa";
      })();
      return resposta;
    },
  };
}

// Medido em 29/10: "Nao encontrei isso no manual do carro." saia com fonte
// "manual, pagina 204 e 211", e a tela citava a pagina de uma resposta que diz
// nao ter achado nada. So o texto que e exatamente a frase do prompt (regra 2
// de contexto-manual.js) conta: recusar e responder mesmo assim e tentativa,
// o mesmo criterio de ferramentas/marcar-recusa.mjs, e mantem a pagina.
const FRASE_DE_RECUSA = "nao encontrei isso no manual do carro";
function ehRecusaDoLlm(texto) {
  const limpo = String(texto)
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[.!\s]+$/u, "")
    .replace(/\s+/g, " ")
    .trim();
  return limpo === FRASE_DE_RECUSA;
}
