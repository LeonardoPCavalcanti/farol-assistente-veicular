// Gravador das conversas. Regra unica: falha do banco nunca muda nem atrasa a
// resposta. Todo metodo resolve, nunca rejeita, e o erro vai para `aoErrar`.
import pg from "pg";
import { criarLojaNoBanco } from "./julgamentos.js";

const COLUNAS_TURNO = [
  "id_sessao", "seq", "id_turno_app", "pergunta", "confianca_asr", "pergunta_combinada",
  "dominio", "texto", "fonte", "fonte_orientacao", "confianca", "suportada", "ambiguo",
  "urgencia", "alerta", "simbolo_id", "candidatos", "abriu_pendencia", "fechou_pendencia",
  "marcos", "id_pergunta_gabarito", "erro", "commit_git", "interrompido",
];
const INSERIR_TURNO = `insert into turno (${COLUNAS_TURNO.join(", ")})
  values (${COLUNAS_TURNO.map((_, i) => `$${i + 1}`).join(", ")})`;

// Reabrir zera encerrada_em e mantem o resto da primeira abertura: o app
// reconecta com o mesmo id, e a sessao continua sendo a mesma (ruling 7).
const ABRIR_SESSAO = `insert into sessao (id, origem, commit_git, config, id_bateria, observacao)
  values ($1, $2, $3, $4, $5, $6)
  on conflict (id) do update set encerrada_em = null`;

// Marcos do aplicativo entram dentro de `marcos`, sob `aplicativo`, sem misturar
// com os do servidor: os relogios dos dois nao sao comparaveis. Junta com o que
// ja havia, porque o aplicativo pode mandar os marcos do turno em mais de uma
// mensagem (primeira amostra agora, fim da fala depois); a chave repetida fica
// com o valor mais novo.
const ANEXAR_TELEMETRIA = `update turno
  set marcos = jsonb_set(
    coalesce(marcos, '{}'::jsonb), '{aplicativo}',
    coalesce(marcos->'aplicativo', '{}'::jsonb) || $3::jsonb)
  where id_sessao = $1 and id_turno_app = $2`;

const TEM_COLUNA = `select 1 from information_schema.columns
  where table_schema = current_schema() and table_name = $1 and column_name = $2`;

const NADA = async () => {};
const NAO_SEI = async () => null;

export function criarGravador({ url, aoErrar = console.error } = {}) {
  if (!url) {
    return {
      ativo: false,
      abrirSessao: NADA,
      gravarTurno: NADA,
      encerrarSessao: NADA,
      anexarTelemetria: NADA,
      temColuna: NAO_SEI,
      julgamentos: null,
      fechar: NADA,
    };
  }

  const pool = new pg.Pool({
    connectionString: url,
    // Banco fora do ar tem que virar erro em segundos, nao uma fila de
    // inserts pendurados crescendo a cada turno.
    connectionTimeoutMillis: 3000,
    // Conexao que para de responder no meio de uma consulta penduraria
    // gravarTurno e fechar() para sempre; o timeout de conexao nao cobre isso.
    query_timeout: 5000,
    max: 4,
  });
  // Cliente ocioso cujo servidor caiu emite 'error' no pool; sem ouvinte, o
  // Node trata como excecao nao capturada e derruba o processo inteiro.
  pool.on("error", (e) => avisar(e, { operacao: "manter conexao ociosa", sessao: null }));

  // O contexto vai junto porque, com o banco fora, cada turno gera duas ou tres
  // linhas de erro, e sem a sessao e a operacao o log nao diz o que se perdeu.
  function avisar(e, contexto) {
    try {
      aoErrar(e, contexto);
    } catch {
      // aoErrar que lanca nao pode virar rejeicao do metodo.
    }
  }

  const seguro = (operacao, sessaoDe, fn) => async (arg) => {
    try {
      await fn(arg);
    } catch (e) {
      avisar(e, { operacao, sessao: sessaoDe(arg) ?? null });
    }
  };

  let fechado = false;

  return {
    ativo: true,
    abrirSessao: seguro("abrir sessao", (l) => l?.id, async (l) => {
      await pool.query(ABRIR_SESSAO, [
        l.id, l.origem, l.commit_git, JSON.stringify(l.config ?? {}), l.id_bateria ?? null, l.observacao ?? null,
      ]);
    }),
    gravarTurno: seguro("gravar turno", (l) => l?.id_sessao, async (l) => {
      // jsonb vai como texto: o pg converteria array JS em array do Postgres.
      const valores = COLUNAS_TURNO.map((c) => {
        const v = l[c] ?? null;
        // Colunas not null: linha montada fora de linhaDoTurno nao pode
        // perder o turno inteiro por um booleano ausente.
        if (c === "abriu_pendencia" || c === "fechou_pendencia" || c === "interrompido") return v === true;
        return c === "marcos" && v !== null ? JSON.stringify(v) : v;
      });
      await pool.query(INSERIR_TURNO, valores);
    }),
    encerrarSessao: seguro("encerrar sessao", (id) => id, async (id) => {
      await pool.query("update sessao set encerrada_em = now() where id = $1", [id]);
    }),
    // Turno que nao existe (telemetria antes de o turno ser gravado, ou de
    // outra sessao) atualiza zero linhas, sem erro.
    anexarTelemetria: async (idSessao, idTurno, marcos) =>
      seguro("anexar telemetria", () => idSessao, async () => {
        await pool.query(ANEXAR_TELEMETRIA, [idSessao, idTurno, JSON.stringify(marcos ?? {})]);
      })(),
    // Para conferir no inicio se a migracao do codigo foi aplicada. true ou
    // false quando o banco respondeu; null quando nao deu para saber (banco
    // fora), para quem chama nao pedir migracao a toa. Nunca rejeita.
    temColuna: async (tabela, coluna) => {
      try {
        const { rowCount } = await pool.query(TEM_COLUNA, [tabela, coluna]);
        return rowCount > 0;
      } catch (e) {
        avisar(e, { operacao: "conferir migracoes", sessao: null });
        return null;
      }
    },
    // Mesmo pool, mas sem o `seguro`: a loja de julgamentos propaga o erro
    // para o console mostrar (motivo em julgamentos.js).
    julgamentos: criarLojaNoBanco(pool),
    fechar: seguro("fechar o pool", () => null, async () => {
      if (fechado) return;
      fechado = true;
      await pool.end();
    }),
  };
}
