// Montagem do prompt do dominio do manual, separada para que a ferramenta de
// medicao use exatamente o mesmo codigo que o servidor. As estrategias existem
// para medir quanto contexto o modelo precisa: o padrao de producao e
// trechos-4 e o resto so entra pela medicao.

import { tokenizar } from "../busca/lexical.js";
import { frasesDoTexto } from "../conversa/frases.js";

// Prompt medido, nao escrito de primeira.
//
// A primeira versao abria falando em recusar, e um modelo de 1,5B seguia a
// primeira instrucao que via. Medido em 22/10 com Qwen2.5-1.5B rodando local:
// ele recusava "onde fica o macaco do carro" mesmo com o trecho da pagina 163
// na frente, dizendo exatamente onde fica. Tres mudancas consertaram 5 dos 6
// casos da bateria, sem treinar nada:
//
//   1. mandar RESPONDER primeiro, e so depois falar em recusar
//   2. definir recusa pelo criterio certo, "o trecho nao tem a informacao", e
//      nao "a pergunta parece dificil"
//   3. proibir primeira pessoa, porque o modelo respondia "nao posso continuar
//      dirigindo" quando o motorista perguntava se ELE podia seguir
//
// O veiculo vai com motorizacao e cambio desde 28/10: o manual indexado e o do
// 1.0 TSI automatico, e "Polo 2019" deixava o modelo misturar outras versoes
// com os trechos (plano da linha de base, rodada 2).
//
// A regra 4 tem duas variantes. "duas-frases" e a de producao. "essencial"
// existe so para a medida da rodada 2: na rodada 1, 6 das 24 respostas do
// sistema sairam certas e incompletas, e o limite de duas frases e o suspeito.
// So vira padrao se a medida disser que nao troca incompletude por erro.
// Medido na rodada 2: nao reduziu (incompleta 5 para 8); fica so para registro.
//
// "instrucao" e a rodada 3 (plano 2026-10-28-instrucao-executavel): o parecer
// do Leo pediu resposta que qualquer pessoa consiga executar, e notou figura
// citada para quem so ouve. Acrescenta as regras 6 a 8.
const REGRA_4 = {
  "duas-frases": "4. No maximo duas frases curtas, em linguagem falada, sem listas e sem marcadores, ",
  essencial: "4. Diga o essencial da resposta completo, no menor numero de frases curtas que o cubra, " +
    "em linguagem falada, sem listas e sem marcadores, ",
  instrucao: "4. Frases curtas, em linguagem falada, sem listas e sem marcadores, ",
};
const REGRAS_EXTRAS = {
  instrucao:
    "\n6. Se a pergunta for como fazer algo, diga os passos em ordem, falando primeiro, depois e por fim. " +
    "Se os trechos trazem um cuidado de seguranca, diga-o antes do primeiro passo. No maximo quatro passos; " +
    "se o procedimento tiver mais, termine com: Quer que eu continue?\n" +
    "7. Se a pergunta for onde fica algo, diga o lugar e como chegar ate ele.\n" +
    "8. Nunca cite figura, seta ou ilustracao, porque o motorista so ouve. Descreva simbolos em palavras " +
    "e explique em poucas palavras qualquer termo tecnico.",
};
export const VARIANTES_PROMPT = Object.keys(REGRA_4);
const variante = process.env.PROMPT_RESPOSTA ?? "duas-frases";
if (!REGRA_4[variante]) {
  throw new Error(`PROMPT_RESPOSTA invalida: ${variante}. Aceitas: ${VARIANTES_PROMPT.join(", ")}`);
}
export const VARIANTE_PROMPT = variante;
export const SISTEMA =
  "Voce e o assistente de bordo de um Volkswagen Polo 1.0 TSI 2019 com cambio automatico. Fale com o motorista.\n" +
  "1. Se a resposta estiver nos trechos do manual abaixo, responda usando o que esta la.\n" +
  "2. Recuse APENAS se os trechos nao tiverem a informacao. Nesse caso diga: " +
  "Nao encontrei isso no manual do carro.\n" +
  "3. Nunca invente numero, prazo ou procedimento que nao esteja nos trechos.\n" +
  REGRA_4[variante] +
  "porque a resposta vai ser ouvida por quem esta dirigindo.\n" +
  "5. Fale do carro na terceira pessoa, nunca em primeira pessoa." +
  (REGRAS_EXTRAS[variante] ?? "");

// sem-trechos e a celula de controle da medicao: mesmo molde de mensagem com o
// contexto vazio, para a unica diferenca entre as celulas ser o tamanho e para
// o ttft dela ancorar o intercepto (custo fixo) do ajuste linear.
export const ESTRATEGIAS = ["trechos-4", "frases", "trechos-2", "trechos-1", "sem-trechos"];

const cabecalho = (a) => `[pagina ${a.pagina}]`;

function trechosInteiros(achados, n) {
  return achados
    .slice(0, n)
    .map((a) => `${cabecalho(a)}\n${a.texto}`)
    .join("\n\n");
}

// A consulta e a mesma que a recuperacao usou (expandida pelo vocabulario),
// para que "termo em comum" valha para a fala do motorista e nao so para a
// palavra literal da pergunta.
function contextoPorFrases(achados, pergunta, expansor) {
  const consulta = expansor ? expansor.expandir(pergunta).consulta : pergunta;
  const termos = new Set(tokenizar(consulta));
  const blocos = [];
  for (const a of achados) {
    const frases = frasesDoTexto(a.texto.replace(/\s+/g, " "))
      .filter((f) => tokenizar(f).some((t) => termos.has(t)));
    if (frases.length) blocos.push(`${cabecalho(a)}\n${frases.join(" ")}`);
  }
  // Nunca prompt vazio: sem frase que case, o primeiro achado vai inteiro.
  if (blocos.length === 0) return trechosInteiros(achados, 1);
  return blocos.join("\n\n");
}

export function montarContexto(achados, pergunta, { estrategia = "trechos-4", expansor = null } = {}) {
  switch (estrategia) {
    case "trechos-4": return trechosInteiros(achados, 4);
    case "trechos-2": return trechosInteiros(achados, 2);
    case "trechos-1": return trechosInteiros(achados, 1);
    // Recuperacao por secao: a lista ja vem cortada no orcamento (comSecoes).
    case "secao": return trechosInteiros(achados, achados.length);
    case "sem-trechos": return "";
    case "frases": return contextoPorFrases(achados, pergunta, expansor);
    default:
      throw new Error(
        `estrategia de contexto desconhecida: "${estrategia}". Aceitas: ${ESTRATEGIAS.join(", ")}`
      );
  }
}

export function montarMensagens(achados, pergunta, opcoes = {}) {
  const ctx = montarContexto(achados, pergunta, opcoes);
  // A marca existe so para a medicao derrotar o cache de prefixo do provedor;
  // o servidor nunca passa marca.
  const prefixo = opcoes.marca ? `[${opcoes.marca}] ` : "";
  // Continuacao (rodada 3): o motorista disse sim a "Quer que eu continue?".
  // A pergunta e a mesma e o que ja foi falado vai junto, para o modelo seguir
  // do passo seguinte em vez de recomecar.
  const continuar = opcoes.continuar
    ? `\n\nVoce ja disse ao motorista: ${JSON.stringify(opcoes.continuar)}\n` +
      "Ele pediu para continuar. Diga os passos seguintes, sem repetir os que ja foram ditos, " +
      "com as mesmas regras. Se nao houver mais passos, diga que o procedimento terminou."
    : "";
  return [
    { role: "system", content: SISTEMA },
    { role: "user", content: `${prefixo}Trechos do manual:\n\n${ctx}\n\nPergunta: ${pergunta}${continuar}` },
  ];
}
