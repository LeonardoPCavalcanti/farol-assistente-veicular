// Loja dos julgamentos do console, em duas implementacoes com a mesma forma:
//   listar() -> { [avaliador]: { [idPergunta]: { classe, nota, em } } }
//   gravar({ avaliador, id, classe, nota, commit }) -> total do avaliador
//   falhaAoGravar, falhaAoLer: o texto do 503, que diz qual loja falhou
// classe nula ou vazia apaga o julgamento.
//
// Ao contrario do gravador de conversas, a loja do banco PROPAGA o erro. Turno
// nao gravado custa uma linha de log; julgamento perdido em silencio muda o
// kappa que o TCC reporta, e o avaliador seguiria julgando achando que gravou.
// Por isso tambem nao ha recuo para o arquivo com o banco configurado: duas
// lojas dividiriam os julgamentos e nenhuma das duas daria o kappa certo.
import * as fsPadrao from "node:fs/promises";
import path from "node:path";

// /api/metricas compara os DOIS PRIMEIROS avaliadores. Com a ordem de chegada,
// o par dependia do historico e da loja (o arquivo guardava avaliador vazio, o
// banco nao); em ordem alfabetica depende so de quem julgou (ruling 14).
function emOrdemDeAvaliador(j) {
  return Object.fromEntries(
    Object.keys(j).sort((a, b) => a.localeCompare(b)).map((a) => [a, j[a]]),
  );
}

const apaga = (classe) => classe === null || classe === "";

/**
 * Arquivo dos julgamentos humanos de um conjunto de respostas congeladas, ao
 * lado dele: julgamentos-<nome do congelado>.json. Separado da loja de sempre
 * para o julgamento de um conjunto nao se misturar com o de outro, nem com o
 * das respostas geradas na hora. O console e ferramentas/concordancia.mjs usam
 * este mesmo nome; com dois, a concordancia procuraria um arquivo que o
 * console nunca grava.
 */
export function caminhoDosJulgamentos(arquivoCongelado) {
  return path.join(path.dirname(arquivoCongelado), `julgamentos-${path.basename(arquivoCongelado, ".json")}.json`);
}

/**
 * O comportamento de antes do banco, extraido de api.js.
 * @param {{agora?: () => string}} [opcoes] agora: o carimbo do `em`. O modo
 *   congelado passa a hora de Natal, a mesma dos juizes; a loja de sempre
 *   segue em ISO UTC.
 */
export function criarLojaEmArquivo(caminho, fs = fsPadrao, { agora = () => new Date().toISOString() } = {}) {
  // Uma promessa so, compartilhada: com uma leitura por chamada, um listar e o
  // primeiro gravar liam juntos, e a leitura lenta do listar chegava depois do
  // save e punha o estado antigo no cache.
  let carregamento = null;

  // So "arquivo ainda nao existe" vale {}: ENOENT, ou ENOTDIR quando uma pasta
  // do caminho e arquivo (o Linux diz ENOTDIR onde o Windows diz ENOENT).
  // Qualquer outro erro (EBUSY e EPERM
  // de trava do OneDrive, JSON corrompido) rejeita: virar {} deixaria o
  // proximo save reescrever o arquivo com um julgamento so.
  async function lerDoDisco() {
    let texto;
    try {
      texto = await fs.readFile(caminho, "utf8");
    } catch (e) {
      if (e?.code === "ENOENT" || e?.code === "ENOTDIR") return {};
      throw e;
    }
    return JSON.parse(texto);
  }

  function carregar() {
    if (!carregamento) {
      const esta = lerDoDisco();
      carregamento = esta;
      // Falha nao fica no cache: o proximo pedido tenta ler de novo.
      esta.catch(() => { if (carregamento === esta) carregamento = null; });
    }
    return carregamento;
  }

  // Mexe numa copia e so a adota depois de escrita: com o disco falhando, o
  // cache mostraria como gravado um julgamento que nao foi para o arquivo.
  async function gravarAgora({ avaliador, id, classe, nota, texto_julgado }) {
    const j = structuredClone(await carregar());
    if (apaga(classe)) {
      // Avaliador sem julgamento nenhum nao pode ficar como {}: ele entraria
      // no par do kappa sem ter o que comparar.
      if (j[avaliador]) {
        delete j[avaliador][id];
        if (Object.keys(j[avaliador]).length === 0) delete j[avaliador];
      }
    } else {
      j[avaliador] = j[avaliador] ?? {};
      // texto_julgado so no modo congelado: e o texto que o avaliador leu,
      // para a concordancia tirar da conta o julgamento de outro texto.
      j[avaliador][id] = {
        classe, nota: nota ?? "", em: agora(),
        ...(texto_julgado === undefined ? {} : { texto_julgado }),
      };
    }
    await fs.mkdir(path.dirname(caminho), { recursive: true });
    await fs.writeFile(caminho, JSON.stringify(j, null, 1), "utf8");
    carregamento = Promise.resolve(j);
    return Object.keys(j[avaliador] ?? {}).length;
  }

  // Em fila: o console dispara um POST por tecla sem esperar o anterior, e
  // duas gravacoes sobre a mesma copia perderiam uma delas.
  let fila = Promise.resolve();

  return {
    falhaAoGravar: "falha ao gravar o arquivo de julgamentos: julgamento nao gravado",
    falhaAoLer: "falha ao ler o arquivo de julgamentos: julgamentos nao lidos",
    async listar() {
      return emOrdemDeAvaliador(await carregar());
    },
    gravar(julgamento) {
      const vez = fila.then(() => gravarAgora(julgamento));
      fila = vez.catch(() => {});
      return vez;
    },
  };
}

// O predicado repete o do indice parcial julgamento_gabarito: sem ele o
// Postgres nao reconhece o indice como alvo do on conflict.
const GRAVAR = `insert into julgamento (avaliador, id_pergunta_gabarito, classe, nota, commit_git)
  values ($1, $2, $3, $4, $5)
  on conflict (avaliador, id_pergunta_gabarito) where id_turno is null
  do update set classe = excluded.classe, nota = excluded.nota, em = now(), commit_git = excluded.commit_git`;
const APAGAR = `delete from julgamento
  where avaliador = $1 and id_pergunta_gabarito = $2 and id_turno is null`;
const CONTAR = `select count(*)::int as n from julgamento
  where avaliador = $1 and id_turno is null`;
// A ordem final dos avaliadores e a de emOrdemDeAvaliador (localeCompare), e
// nao a collation do Postgres; dentro de cada avaliador, a de chegada.
const LISTAR = `select avaliador, id_pergunta_gabarito, classe, nota, em from julgamento
  where id_turno is null order by avaliador, id`;

export function criarLojaNoBanco(pool) {
  return {
    falhaAoGravar: "banco indisponivel: julgamento nao gravado",
    falhaAoLer: "banco indisponivel: julgamentos nao lidos",
    async listar() {
      const { rows } = await pool.query(LISTAR);
      const j = {};
      for (const r of rows) {
        j[r.avaliador] = j[r.avaliador] ?? {};
        j[r.avaliador][r.id_pergunta_gabarito] = { classe: r.classe, nota: r.nota, em: r.em.toISOString() };
      }
      return emOrdemDeAvaliador(j);
    },
    async gravar({ avaliador, id, classe, nota, commit }) {
      if (apaga(classe)) {
        await pool.query(APAGAR, [avaliador, id]);
      } else {
        await pool.query(GRAVAR, [avaliador, id, classe, nota ?? "", commit]);
      }
      const { rows } = await pool.query(CONTAR, [avaliador]);
      return rows[0].n;
    },
  };
}
