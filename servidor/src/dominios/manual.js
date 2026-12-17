// Dominio do manual do proprietario: busca os trechos e responde a partir
// deles, sempre com a pagina. O modelo de linguagem, quando ligado, so
// reescreve o que os trechos dizem; sem ele, a resposta e uma frase literal.

import { respostaExtrativa } from "./extrativa.js";
import { naoSuportada } from "./base.js";
import { IndiceLexical, tokenizar } from "../busca/lexical.js";
import { criarExpansor } from "../busca/vocabulario.js";
import { montarMensagens } from "./contexto-manual.js";
import { IndiceVetorial, fundirPorRank } from "../busca/vetorial.js";

// Avisos de parada do manual. O alerta e emitido pelo servidor, literal,
// antes da resposta: um modelo pequeno cortava a frase ("Nao prosseguir!" sem
// o motivo nem o que fazer).
const PARADA = /n[aã]o prosseguir|parar o ve[ií]culo|desligar o motor/i;

// A busca em pecas, separada para ferramentas/robustez.mjs medir cada metodo
// pelo mesmo caminho do dominio. lexical() devolve ao menos 10 resultados,
// porque a fusao precisa de uma lista mais funda que o k final.
export function criarBuscaManual(indice, vocabulario = null, vetorial = null) {
  const lexical = new IndiceLexical(indice.trechos);
  const expansor = vocabulario ? criarExpansor(vocabulario) : null;

  // O indice vetorial so entra se tiver o mesmo numero de trechos do lexical;
  // fora de sincronia, citaria a pagina errada com confianca alta.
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
    lexical(pergunta, k, { vocabulario: comVocabulario = true } = {}) {
      const ex = comVocabulario ? expansor : null;
      const { consulta, aplicadas } = ex ? ex.expandir(pergunta) : { consulta: pergunta, aplicadas: [] };
      const lista = lexical.buscar(consulta, Math.max(k, 10));
      lista.aplicadas = aplicadas;
      // A consulta expandida vai junto para o BM25 de trechos vindos da fusao
      // ser calculado na mesma escala.
      lista.consulta = consulta;
      return lista;
    },
    async vetorial(pergunta) {
      const [q] = await provEmb.embutir([pergunta], "query");
      return vetores.buscar(q, 20);
    },
    // Fusao por rank reciproco.
    fundir: (lex, vet, k) => fundirPorRank([lex, vet], k),
  };
}

// `ablacao`: chaves de ferramentas/ablacao.mjs, todas ligadas por padrao.
//   coberturaIdf false: cada termo pesa 1 na cobertura.
//   massa false: tira o fator cobertos/(cobertos+7).
//   constanteMassa: troca o 7 (ferramentas/curva-operacao.mjs).
// Vocabulario null tira tambem idf, massa e sinonimos. Para medir so o
// vocabulario, passe { expansoes: {} }.
//
// A confianca combina cobertura (o trecho fala do que foi perguntado?) com o
// BM25 (o quanto fala). Quem chama entrega `bm25`, nao o escore da fusao,
// que esta em outra escala.
//
// Componentes das 14 situacoes de "Nao prosseguir" do manual
// (dados/sondas/alerta.csv).
export const TERMOS_DE_PARADA = new Set(["temperatura", "arrefecimento", "liquido", "oleo", "pressao", "fluido",
  "freio", "freios", "direcao", "eletromecanica", "transmissao", "pneu", "pneus", "porta", "portas", "tampa", "capo"]);

export function citaCasoDeParada(pergunta) {
  return tokenizar(String(pergunta ?? "")).some((t) => TERMOS_DE_PARADA.has(t));
}

export function confiancaHeuristica({ cobertura, bm25 }) {
  if (!Number.isFinite(bm25)) {
    throw new Error("confiancaHeuristica precisa do BM25 do trecho, nao do escore de ordenacao");
  }
  return Math.min(1, cobertura * (0.5 + Math.min(1, bm25 / 12) * 0.5));
}

// O primeiro achado, os trechos vizinhos a ele (o indice esta em ordem de
// pagina) e os demais achados, sem repetir, no mesmo total.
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

// Procedimento longo atravessa paginas; a secao (ingestao/secoes.js) junta a
// sequencia inteira.
export const ORCAMENTO_DA_SECAO = 20000; // 5.000 tokens a 4 caracteres por token

// "como troco", "como faco"; nao "como funciona" nem "como e".
export function ehProcedimento(pergunta) {
  const p = tokenizarFrase(pergunta);
  return p[0] === "como" && p.length > 1 && p[1] !== "funciona" && p[1] !== "e";
}
const tokenizarFrase = (t) => t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").split(/[^a-z0-9]+/).filter(Boolean);

// Troca cada achado pela secao inteira dele, em ordem de documento, sem
// repetir trecho, ate o orcamento de caracteres.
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

// ablacao.vizinhos e ablacao.secao mudam so o contexto entregue ao modelo;
// confianca, pagina citada e alerta continuam lendo os achados da busca.
export function criarDominioManual(indice, llm, vocabulario = null, vetorial = null, ablacao = {}) {
  const posicaoPorId = new Map(indice.trechos.map((t, i) => [t.id, i]));
  const busca = criarBuscaManual(indice, vocabulario, vetorial);
  const lexical = busca.indiceLexical;
  const expansor = busca.expansor;
  const pesoDaCobertura = ablacao?.coberturaIdf === false ? () => 1 : (t) => lexical.idf(t);
  const opcoesDaCobertura = { massa: ablacao?.massa !== false, constanteMassa: ablacao?.constanteMassa ?? 7 };
  const contagemVetorial = { feitas: 0, quedas: 0 };
  // Porteiro de escopo (busca/escopo.js), opcional: so veta.
  const porteiro = ablacao?.porteiro ?? null;
  const contagemPorteiro = { feitas: 0, vetos: 0, quedas: 0 };
  // Palavras que o manual escreve em minuscula; com maiuscula no meio da
  // frase, denunciam titulo colado (extrativa.js).
  const comuns = ablacao?.extrativa
    ? new Set(indice.trechos.flatMap((t) => t.texto.match(/(?<![A-Za-zÀ-ú])[a-zà-ú]+/g) ?? []))
    : null;
  const ehComum = (p) => comuns?.has(p) ?? false;

  return {
    nome: "manual",
    rotulo: "Manual do carro",

    descreve: () =>
      "Responde perguntas sobre operacao, manutencao, especificacoes e " +
      "procedimentos do veiculo, com base no manual do proprietario.",

    get hibrido() { return busca.temVetorial; },

    // Buscas vetoriais feitas e as que cairam para a lexical sem aviso.
    get buscaVetorial() { return { ...contagemVetorial }; },

    get porteiro() { return { ...contagemPorteiro }; },

    // Para os experimentos de recuperacao, sem passar pelo modelo.
    async recuperar(pergunta, k = 4) {
      const lex = busca.lexical(pergunta, k);
      const aplicadas = lex.aplicadas;
      let ordem = lex.slice(0, k);

      if (busca.temVetorial) {
        try {
          ordem = busca.fundir(lex, await busca.vetorial(pergunta), k);
          contagemVetorial.feitas++;
        } catch (e) {
          // Se o servico de embeddings cair, a busca lexical continua.
          contagemVetorial.quedas++;
          console.warn(`busca vetorial indisponivel, seguindo com lexical: ${e.message}`);
        }
      }

      // `escore` ordena (BM25 ou fusao); `bm25` e o que a confianca le.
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

      // Confianca por cobertura, nao por escore: o BM25 da escore alto ate
      // para "quem ganhou a copa". A cobertura e medida so no primeiro
      // trecho; sobre os quatro, quase tudo acharia cobertura e a recusa
      // cairia. Sem modelo de linguagem, e ela que decide a recusa.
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
      // Fracao simples, sem idf, comparavel entre dominios. Nao entra na
      // confianca.
      const cobertura_termos = (() => {
        const termos = tokenizar(pergunta);
        const presentes = new Set(tokenizar(achados[0].texto));
        return termos.length ? termos.filter((t) => presentes.has(t)).length / termos.length : 0;
      })();

      const paginas = [...new Set(achados.map((a) => a.pagina))].slice(0, 2);
      // alertaEmTodos le o aviso em todos os trechos, nao so no primeiro.
      const alerta = (ablacao?.alertaEmTodos ? achados.some((a) => PARADA.test(a.texto)) : PARADA.test(achados[0].texto))
        ? "O manual marca este caso como Nao prosseguir. Pare em local seguro."
        : undefined;

      // O veto vem antes do modelo: pergunta de fora nao espera por ele nem
      // lhe da chance de inventar. Sem o servico de embeddings, nao veta.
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
        // Sem modelo, fala uma ou duas frases literais do trecho, ou so a
        // pagina se nao houver frase boa. O trecho cru fica em `trecho` para
        // depurar e nunca vai para a voz.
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
          // Pergunta vetada e de fora: o alerta do trecho achado nao e dela.
          alerta: vetado ? undefined : alerta,
          trechos: achados.map((a) => ({ id: a.id, pagina: a.pagina, escore: a.escore })),
        };
      }

      // O gerador so chama o modelo quando alguem le o fluxo; o cancelamento
      // chega ate o fetch.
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
      // A recusa do modelo so se conhece no fim do texto: `fonte` e alterada
      // quando o fluxo acaba, entao leia depois de drenar.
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

// So o texto exatamente igual a frase de recusa do prompt conta como recusa e
// perde a pagina; resposta que recusa e responde mesmo assim mantem a pagina.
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
