// Aplica, em ordem de nome, os .sql de banco/migracoes que ainda nao estao em
// `migracao`. Uso: npm run banco:migrar (le DATABASE_URL do ambiente).
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const PASTA = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../banco/migracoes");

// A tabela de controle e criada aqui, e nao em 001_inicial.sql, porque ela
// precisa existir ANTES de se saber se a 001 ja rodou. Se ficasse na 001, o
// banco novo nao teria onde consultar, e o banco ja migrado falharia ao
// reaplicar `create table migracao`. `if not exists` torna isto idempotente.
const CONTROLE = `create table if not exists migracao (
  nome text primary key,
  em timestamptz not null default now()
)`;

// Duas execucoes simultaneas (dois terminais) aplicariam a mesma migracao duas
// vezes; a trava consultiva serializa sem tabela extra.
const TRAVA = 4823001;

/** @returns {Promise<string[]>} nomes aplicados nesta chamada, em ordem */
export async function aplicarMigracoes(url, pasta = PASTA) {
  const cliente = new pg.Client({ connectionString: url, connectionTimeoutMillis: 5000 });
  await cliente.connect();
  try {
    await cliente.query("select pg_advisory_lock($1)", [TRAVA]);
    await cliente.query(CONTROLE);
    const { rows } = await cliente.query("select nome from migracao");
    const feitas = new Set(rows.map((r) => r.nome));
    const arquivos = (await readdir(pasta)).filter((n) => n.endsWith(".sql")).sort();
    const aplicadas = [];
    for (const nome of arquivos) {
      if (feitas.has(nome)) continue;
      const sql = await readFile(path.join(pasta, nome), "utf8");
      // Uma transacao por arquivo: migracao que falha no meio nao deixa meia
      // tabela nem fica registrada como feita.
      await cliente.query("begin");
      try {
        await cliente.query(sql);
        await cliente.query("insert into migracao (nome) values ($1)", [nome]);
        await cliente.query("commit");
      } catch (e) {
        // Rollback que falha (conexao caida) nao pode esconder o erro original.
        await cliente.query("rollback").catch(() => {});
        throw new Error(`migracao ${nome} falhou: ${e.message}`, { cause: e });
      }
      aplicadas.push(nome);
    }
    return aplicadas;
  } finally {
    await cliente.end();
  }
}

const ehCli = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (ehCli) {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("defina DATABASE_URL, por exemplo postgres://assistente:<senha>@127.0.0.1:5432/assistente");
    process.exit(1);
  }
  try {
    const aplicadas = await aplicarMigracoes(url);
    if (aplicadas.length === 0) console.log("nada a aplicar: o banco ja esta em dia");
    else for (const n of aplicadas) console.log(`aplicada: ${n}`);
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
