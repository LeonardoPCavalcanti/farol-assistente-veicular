// Versao do codigo que respondeu, gravada em sessao.commit_git. Sem ela nao ha
// "metrica por commit", que e o historico que o banco existe para dar.
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const PASTA = path.dirname(fileURLToPath(import.meta.url));

function git(args, { aparar = true } = {}) {
  // Sem shell, e com stderr calado: maquina sem git nao pode poluir o log do
  // servidor a cada inicio, so cair em "desconhecida".
  const saida = execFileSync("git", args, {
    cwd: PASTA,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
    windowsHide: true,
    // git travado (trava de indice, disco de rede) nao pode segurar o inicio.
    timeout: 3000,
  });
  return aparar ? saida.trim() : saida;
}

// Arquivos versionados que as proprias ferramentas reescrevem a cada rodada:
// `npm run avaliar` regrava resultado-gabarito.csv (a coluna ms e medida de
// novo) e `npm run varrer` regrava curva-limiar.txt. Contados como mudanca, a
// primeira rodada do avaliador sujaria a arvore e toda sessao seguinte sairia
// `abc1234+mod` com o codigo identico, partindo a metrica por commit em dois.
// O registro de experimentos e o mesmo caso: toda ferramenta que mede
// acrescenta nele, e a segunda rodada da noite sairia `+mod` por causa da
// primeira.
const ARQUIVOS_GERADOS = [
  "servidor/dados/resultado-gabarito.csv",
  "servidor/dados/curva-limiar.txt",
  "servidor/dados/registro/experimentos.jsonl",
  // Saida do gerar-treino, deixada fora do commit de proposito (o professor
  // acrescenta nela). Ate 05/11 ela modificada fazia toda medida sair +mod,
  // e o marcador deixou de distinguir codigo mudado. Quem a le como entrada
  // (metricas-de-resposta --treino) e conferido pelo hash da entrada, nao
  // pelo commit.
  "servidor/dados/treino/bruto.jsonl",
];

/**
 * Diz se a saida de `git status --porcelain` tem mudanca que importa, ou seja,
 * alguma que nao seja so de arquivo gerado pelas ferramentas.
 */
export function temMudancaRelevante(porcelain) {
  return porcelain
    .split(/\r?\n/)
    .filter((linha) => linha.trim() !== "")
    .some((linha) => {
      // "XY caminho"; renomeacao vem como "XY antigo -> novo". O status nao e
      // cortado por posicao: ate 28/10 a saida chegava aparada, a primeira
      // linha " M servidor/..." virava "M servidor/...", slice(3) comia o "s"
      // e o arquivo gerado contava como mudanca. Toda medida daquela noite
      // saiu +mod por isso.
      const caminhos = linha.replace(/^\s*\S{1,2}\s+/, "").split(" -> ").map((c) => c.trim().replace(/^"|"$/g, ""));
      return !caminhos.every((c) => ARQUIVOS_GERADOS.includes(c));
    });
}

let calculada = null;

/**
 * `git rev-parse --short HEAD`, com `+mod` quando ha mudanca nao commitada.
 * O `+mod` importa: um numero medido com a arvore suja nao reproduz pelo hash.
 * Calculada uma vez, porque o servidor nao muda de versao enquanto roda.
 */
export function versaoDoCodigo() {
  if (calculada !== null) return calculada;
  try {
    const hash = git(["rev-parse", "--short", "HEAD"]);
    // Sem aparar: o espaco inicial da primeira linha e parte do status.
    const sujo = temMudancaRelevante(git(["status", "--porcelain"], { aparar: false }));
    calculada = sujo ? `${hash}+mod` : hash;
  } catch {
    calculada = "desconhecida";
  }
  return calculada;
}
