// Pecas comuns das ferramentas (bancadas, ablacao, robustez, julgamento):
// argumentos, CSV e carimbo de Natal num lugar so, para os arquivos de saida se
// nomearem igual. E o registro de experimentos.
import { appendFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isoNatal } from "../src/natal.js";
import { versaoDoCodigo } from "../src/banco/versao.js";

/**
 * A recusa do conjunto, uma so para quem mede o dev (ablacao, robustez,
 * congelador). "dev" escrito e aceito e sai dos argumentos; "reserva" e
 * recusada (com aceitaMarco, so passa junto de --marco, que quem passa e o
 * autor); "tudo" sempre, porque contem a reserva. Cada ferramenta da a propria
 * mensagem.
 * @param {string[]} args
 * @param {{reserva:string, tudo?:string, aceitaMarco?:boolean}} opcoes
 * @returns {{recusa:string|null, conjunto:"dev"|"reserva", resto:string[]}}
 */
export function recusaDoConjunto(args, { reserva, tudo = reserva, aceitaMarco = false }) {
  const baixos = args.map((a) => a.toLowerCase());
  const resto = args.filter((_, i) => !["dev", "reserva"].includes(baixos[i]));
  if (baixos.includes("tudo")) return { recusa: tudo, conjunto: "dev", resto };
  if (baixos.includes("reserva")) {
    if (aceitaMarco && baixos.includes("--marco")) return { recusa: null, conjunto: "reserva", resto };
    return { recusa: reserva, conjunto: "dev", resto };
  }
  return { recusa: null, conjunto: "dev", resto };
}

/**
 * Le os argumentos ou lanca Error com a mensagem para o usuario. Opcao repetida
 * e erro: indexOf devolveria so a primeira e a segunda seria ignorada sem aviso.
 * @param {string[]} args
 * @param {{comValor:Set<string>, booleanas?:Set<string>, aceitos:string}} cfg
 */
export function analisarArgumentos(args, { comValor, booleanas = new Set(), aceitos }) {
  const valores = new Map();
  const ligadas = new Set();
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (!comValor.has(a) && !booleanas.has(a)) {
      throw new Error(`argumento desconhecido: ${a}. Aceitos: ${aceitos}.`);
    }
    if (valores.has(a) || ligadas.has(a)) throw new Error(`opcao repetida: ${a}`);
    if (booleanas.has(a)) { ligadas.add(a); continue; }
    if (args[i + 1] === undefined) throw new Error(`falta o valor de ${a}`);
    valores.set(a, args[++i]);
  }
  return { valor: (nome) => valores.get(nome) ?? null, tem: (nome) => ligadas.has(nome) };
}

export const csvCelula = (v) => {
  const s = v === null || v === undefined ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
};

// A busca que rodou, a partir do /saude lido antes e depois da rodada. O
// /saude diz a busca configurada, e a queda do vetorial para a lexical e
// silenciosa: em 31/10 a bancada gravou "hibrido" numa rodada lexical.
export function buscaEfetiva(antes, depois) {
  const rotulo = depois?.busca ?? antes?.busca ?? null;
  const a = antes?.busca_vetorial, d = depois?.busca_vetorial;
  if (!rotulo || rotulo === "lexical") return rotulo;
  if (!a || !d) return `${rotulo}, sem contagem de quedas`;
  const feitas = d.feitas - a.feitas, quedas = d.quedas - a.quedas;
  if (quedas <= 0) return rotulo;
  if (feitas <= 0) return `lexical (hibrido configurado, ${quedas} de ${quedas} buscas caidas)`;
  return `${rotulo}, ${quedas} de ${feitas + quedas} buscas caidas para lexical`;
}

/** Quedas do vetorial para a lexical somadas nos dominios que as contam. */
export function quedasDoVetorial(dominios) {
  return dominios.reduce((s, d) => s + (d.buscaVetorial?.quedas ?? 0), 0);
}

// A hora de Natal mora em src/natal.js: o console tambem carimba com ela.
export { carimboNatal, isoNatal, dataNatal } from "../src/natal.js";

// REGISTRO_EXPERIMENTOS desvia para outro arquivo: rodada de conferencia nao
// entra no registro de onde o capitulo se gera. Sob node --test (que passa
// NODE_TEST_CONTEXT aos processos que os testes sobem) e sem desvio, nao grava:
// os testes de ferramenta rodam a ablacao e a robustez de verdade, e na
// primeira suite da noite de 28/10 puseram 188 linhas no registro.
const REGISTRO = process.env.REGISTRO_EXPERIMENTOS
  ? path.resolve(process.env.REGISTRO_EXPERIMENTOS)
  : process.env.NODE_TEST_CONTEXT
    ? null
    : fileURLToPath(new URL("../dados/registro/experimentos.jsonl", import.meta.url));

/**
 * Acrescenta ao registro unico de experimentos uma linha por metrica. O
 * capitulo de resultados se gera deste arquivo, entao todo numero tem a
 * configuracao e o commit que o produziram; transcrito a mao de relatorio em
 * prosa, o numero perde os dois. So acrescenta: linha antiga nunca e
 * reescrita, nem quando a medida e refeita (a nova vem embaixo, com outra data).
 * @param {string} ferramenta
 * @param {{conjunto:string, config:object, medidas:{metrica:string, acertos?:number, total?:number, valor:number, ic?:[number, number]}[]}} rodada
 * @param {string} [arquivo] so os testes trocam
 */
/**
 * A linha do registro leva o nome do indice quando ele nao e o padrao. Sem
 * isso, uma medida feita com INDICE=indice-v2.json ficaria igual, no registro,
 * a uma feita com o indice antigo. O padrao nao ganha o campo para as linhas
 * antigas continuarem conferindo iguais.
 */
export function configComIndice(config, ambiente = process.env) {
  const indice = ambiente.INDICE;
  let saida = indice && indice !== "indice.json" ? { ...config, indice } : config;
  // O porteiro de escopo segue a mesma regra: so aparece quando esta ligado.
  // So "embeddings" liga o porteiro (src/config.js); outro valor nao liga nada.
  if (ambiente.PORTEIRO === "embeddings") {
    saida = { ...saida, porteiro: ambiente.PORTEIRO };
    if (ambiente.PORTEIRO_PISO) saida.porteiro_piso = Number(ambiente.PORTEIRO_PISO);
  }
  // Idem a entrada estrita do dominio de simbolos.
  // A de formas e o padrao desde o terceiro marco (a combinada foi do segundo
  // ao terceiro); linha sem o campo continua querendo dizer a entrada
  // original, como em todo o registro ate 27/11.
  const captura = ["atual", "estrita", "combinada"].includes(ambiente.CAPTURA_SIMBOLOS) ? ambiente.CAPTURA_SIMBOLOS : "formas";
  if (captura !== "atual") saida = { ...saida, captura_simbolos: captura };
  return saida;
}

export async function registrar(ferramenta, { conjunto, config, medidas }, arquivo = REGISTRO) {
  if (!medidas.length) return;
  if (arquivo === null) {
    console.log("registro: rodada sob node --test, fora do registro de experimentos");
    return;
  }
  const base = { data: isoNatal(), commit: versaoDoCodigo(), ferramenta, conjunto, config: configComIndice(config) };
  const linhas = medidas.map((m) => {
    if (!Number.isFinite(m.valor)) throw new Error(`registro: ${m.metrica} sem valor numerico (${m.valor})`);
    return JSON.stringify({ ...base, metrica: m.metrica, acertos: m.acertos ?? null, total: m.total ?? null, valor: m.valor,
      ic: m.ic ?? null });
  });
  await mkdir(path.dirname(arquivo), { recursive: true });
  await appendFile(arquivo, linhas.join("\n") + "\n", "utf8");
  console.log(`registro: ${linhas.length} linhas em ${path.relative(process.cwd(), arquivo) || arquivo}`);
}
