// Exporta os turnos gravados para o turnos.csv do plano de validacao.
//   npm run banco:exportar
//   npm run banco:exportar -- --origem gabarito
//
// Grava dados/exportacao/turnos-AAAA-MM-DD.csv (data local), fora do git: o
// arquivo tem as perguntas e as respostas das baterias, e o historico mora no
// banco, nao no repositorio.

import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { COLUNAS_TURNOS, linhaDaExportacao, paraCsv } from "../src/banco/csv.js";
import { isoNatal } from "../src/natal.js";

// As mesmas do check de sessao.origem em banco/migracoes/001_inicial.sql.
const ORIGENS = ["gabarito", "console", "http", "aplicativo", "oculos"];

// Unico argumento aceito: --origem X ou --origem=X. Qualquer outro e recusado,
// porque um filtro mal escrito exportaria todas as origens sem aviso, e a
// planilha pareceria certa.
const USO = `uso: exportar-turnos.mjs [--origem <${ORIGENS.join("|")}>]`;
const args = process.argv.slice(2);
let origem = null;
for (let k = 0; k < args.length; k++) {
  const a = args[k];
  let valor;
  if (a === "--origem") valor = args[++k];
  else if (a.startsWith("--origem=")) valor = a.slice("--origem=".length);
  else {
    console.error(`argumento desconhecido: "${a}". ${USO}`);
    process.exit(1);
  }
  if (origem !== null) {
    console.error(`--origem repetida. ${USO}`);
    process.exit(1);
  }
  if (!ORIGENS.includes(valor)) {
    console.error(`--origem invalida: "${valor ?? ""}". Use uma de: ${ORIGENS.join(", ")}.`);
    process.exit(1);
  }
  origem = valor;
}

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL nao definida: nada a exportar. Formato em .env.example.");
  process.exit(1);
}

// Ordem canonica (em, id), e nao seq: o seq recomeca quando o servidor
// reinicia com a sessao viva no app (ruling 9).
const CONSULTA = `
  select t.*, s.origem, s.config, s.id_bateria, s.commit_git as commit_sessao
  from turno t join sessao s on s.id = t.id_sessao
  where $1::text is null or s.origem = $1
  order by t.em, t.id`;

const pool = new pg.Pool({ connectionString: url, connectionTimeoutMillis: 3000, max: 1 });
let rows = null;
try {
  ({ rows } = await pool.query(CONSULTA, [origem]));
} catch (e) {
  console.error(`banco: falha ao ler os turnos: ${e.message}`);
} finally {
  await pool.end();
}
if (rows === null) process.exit(1);

// Dia de Natal, nao o da maquina: as 22h em UTC ja e o dia seguinte.
const data = isoNatal().slice(0, 10);
const pasta = new URL("../dados/exportacao/", import.meta.url);
await mkdir(pasta, { recursive: true });
const arquivo = new URL(`turnos-${data}.csv`, pasta);

// BOM no arquivo, e nao em paraCsv: o Excel no Windows le CSV sem BOM como
// ANSI e estraga "pressao" e "voce" acentuados das respostas. O BOM e coisa do
// arquivo; a funcao continua devolvendo CSV puro para quem nao e o Excel.
const BOM = "\uFEFF";
await writeFile(arquivo, BOM + paraCsv(rows.map(linhaDaExportacao), COLUNAS_TURNOS) + "\n", "utf8");

console.log(`${fileURLToPath(arquivo)}`);
console.log(`${rows.length} turnos${origem ? ` de origem ${origem}` : ""}`);
