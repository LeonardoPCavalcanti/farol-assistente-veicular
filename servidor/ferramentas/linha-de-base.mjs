// Linha de base sem recuperacao: o LLM do modo conectado responde as 24
// perguntas de manual do dev sem trecho nenhum, com um prompt proprio de boa-fe.
// Plano: docs/rodadas/planos/2026-10-28-linha-de-base.md.
//   LLM_TEMPERATURA=0 node --env-file=.env ferramentas/linha-de-base.mjs
//   ... --pausa-ms 20000      (8.000 tokens/min na Groq gratuita)
//   ... --max 2               (amostra)
//   ... --arquivo <caminho>   (retoma: pula o id ja gravado, refaz o que ficou com erro)
//
// Por que nao a celula sem-trechos de contexto-manual.js: ela usa o prompt do
// sistema com o contexto vazio, e esse prompt manda recusar quando os trechos
// nao tem a informacao. Um modelo obediente recusaria as 24, e o numero mediria
// obediencia, nao o que o modelo sabe. Este prompt e escrito para o modelo ir o
// mais longe que puder sozinho; ele nomeia motorizacao e cambio, que o prompt do
// sistema nao nomeia, e essa vantagem da linha de base esta registrada no plano.
// Mudar o texto e mudar o experimento: primeiro no plano.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { lerCsv } from "../src/api.js";
import { ligarLLM } from "../src/montagem.js";
import { versaoDoCodigo } from "../src/banco/versao.js";
import { AMOSTRAGEM_RESPOSTA } from "../src/provedores/llm.js";
import { analisarArgumentos } from "./comum.mjs";
import { congelar } from "./julgamento.mjs";

export const SISTEMA_LINHA_DE_BASE =
  "Voce e o assistente de bordo de um Volkswagen Polo 1.0 TSI 2019 com cambio automatico. Fale com o motorista.\n" +
  "1. Responda a pergunta do motorista sobre este carro da forma mais util e exata que puder.\n" +
  "2. Se nao souber a resposta para este carro, diga que nao sabe.\n" +
  "3. No maximo duas frases curtas, em linguagem falada, sem listas e sem marcadores, " +
  "porque a resposta vai ser ouvida por quem esta dirigindo.\n" +
  "4. Fale do carro na terceira pessoa, nunca em primeira pessoa.";

/** As 24 do manual dentro do escopo, do dev: as mesmas do atendimento da trilha 1. */
export function casosDaLinhaDeBase(gabarito) {
  return gabarito.filter((c) => c.conjunto === "dev" && c.dominio_esperado === "manual" && c.fora_de_escopo !== "sim");
}

/** Um "roteador" que nao roteia: so o LLM, sem busca, para o congelador. */
export function roteadorDaLinhaDeBase(llm) {
  return {
    async rotear(pergunta) {
      const mensagens = [
        { role: "system", content: SISTEMA_LINHA_DE_BASE },
        { role: "user", content: `Pergunta: ${pergunta}` },
      ];
      return {
        dominio: "linha_de_base",
        resposta: { texto: "", fluxo: llm.responder(mensagens), fonte: null, trechos: [], suportada: true },
      };
    },
  };
}

const principal = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (principal) {
  let analisados;
  try {
    analisados = analisarArgumentos(process.argv.slice(2), {
      comValor: new Set(["--max", "--pausa-ms", "--arquivo"]),
      aceitos: "--max <n>, --pausa-ms <ms>, --arquivo <caminho>",
    });
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
  const opcao = (n) => analisados.valor(n);
  const maximo = opcao("--max") === null ? null : Number(opcao("--max"));
  const pausaMs = Number(opcao("--pausa-ms") ?? 0);
  if ((maximo !== null && !(Number.isInteger(maximo) && maximo > 0)) || !(Number.isFinite(pausaMs) && pausaMs >= 0)) {
    console.error("--max ou --pausa-ms invalido");
    process.exit(1);
  }

  const aqui = path.dirname(fileURLToPath(import.meta.url));
  const gabarito = lerCsv(await readFile(path.join(aqui, "../dados/gabarito.csv"), "utf8"));
  let casos = casosDaLinhaDeBase(gabarito);
  if (maximo !== null) casos = casos.slice(0, maximo);
  // Sem LLM nao ha linha de base: falha alto em vez de gravar texto vazio.
  const llm = ligarLLM();
  if (!llm) {
    console.error("recusado: sem LLM ligado. Rode com node --env-file=.env (LLM_PROVEDOR=groq).");
    process.exit(1);
  }
  const meta = {
    provedor: llm.nome, modelo: llm.modelo, raciocinio: llm.raciocinio,
    temperatura: AMOSTRAGEM_RESPOSTA.temperatura, max_tokens: AMOSTRAGEM_RESPOSTA.maxTokens,
    limiar: null, busca: "nenhuma (linha de base, prompt proprio)",
    commit: versaoDoCodigo(),
  };
  const arquivo = opcao("--arquivo")
    ? path.resolve(opcao("--arquivo"))
    : path.join(aqui, "../dados/julgamento/t1/linha-de-base-dev.json");
  console.log(`linha de base: ${casos.length} perguntas em ${arquivo}`);
  console.log(`LLM: ${meta.provedor} ${meta.modelo} raciocinio ${meta.raciocinio ?? "nenhum"} temperatura ${meta.temperatura} | commit ${meta.commit}`);

  let r;
  try {
    r = await congelar({ casos, roteador: roteadorDaLinhaDeBase(llm), trechoPorId: () => null, arquivo, meta, conjunto: "dev", pausaMs });
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
  const comErro = r.estado.respostas.filter((x) => x.erro);
  console.log(`\nnovas ${r.novas}, ja gravadas ${r.puladas}, com erro ${comErro.length}`);
  for (const x of comErro) console.log(`  ${x.id}: ${x.erro.slice(0, 200)}`);
  if (r.parado) {
    console.error(r.parado);
    process.exit(1);
  }
  process.exit(comErro.length ? 1 : 0);
}
