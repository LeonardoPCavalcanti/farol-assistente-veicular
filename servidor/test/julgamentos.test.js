// As duas lojas de julgamento tem que se comportar igual, porque o console nao
// sabe qual esta por tras. A do banco so roda com DATABASE_URL_TESTE, que aponta
// para o banco separado (assistente_teste), porque o teste cria e apaga linhas.
import { test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { mkdtemp, rm, writeFile, readFile, mkdir, readdir } from "node:fs/promises";
import * as fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import pg from "pg";
import { criarLojaEmArquivo, criarLojaNoBanco } from "../src/banco/julgamentos.js";
import { aplicarMigracoes } from "../src/banco/migrar.js";
import { criarApi } from "../src/api.js";

const URL_TESTE = process.env.DATABASE_URL_TESTE;

const AVALIADORES_DO_TESTE = ["leo", "zeca", "ana", "marta", "novo"];
const APAGAR_DO_TESTE = "delete from julgamento where avaliador = any($1) and id_turno is null";

// Cada loja: { preparar() -> loja, limpar() }.
const lojas = {
  arquivo: {
    skip: false,
    async preparar() {
      this.dir = await mkdtemp(path.join(os.tmpdir(), "julgamentos-"));
      return criarLojaEmArquivo(path.join(this.dir, "julgamentos.json"));
    },
    async limpar() {
      await rm(this.dir, { recursive: true, force: true });
    },
  },
  banco: {
    skip: !URL_TESTE,
    async preparar() {
      await aplicarMigracoes(URL_TESTE);
      this.pool = new pg.Pool({ connectionString: URL_TESTE, max: 2 });
      await this.pool.query(APAGAR_DO_TESTE, [AVALIADORES_DO_TESTE]);
      return criarLojaNoBanco(this.pool);
    },
    async limpar() {
      await this.pool.query(APAGAR_DO_TESTE, [AVALIADORES_DO_TESTE]);
      await this.pool.end();
    },
  },
};

for (const [nome, l] of Object.entries(lojas)) {
  const caso = (titulo, fn) => test(`${nome}: ${titulo}`, { skip: l.skip }, async () => {
    const loja = await l.preparar();
    try { await fn(loja); } finally { await l.limpar(); }
  });

  caso("grava e lista no formato do console", async (loja) => {
    const total = await loja.gravar({ avaliador: "leo", id: "G001", classe: "incorreta", nota: "", commit: "abc" });
    assert.equal(total, 1);
    const j = await loja.listar();
    assert.equal(j.leo.G001.classe, "incorreta");
    assert.equal(j.leo.G001.nota, "");
    // em em ISO, como o arquivo sempre gravou.
    assert.equal(new Date(j.leo.G001.em).toISOString(), j.leo.G001.em);
  });

  caso("regravar substitui", async (loja) => {
    await loja.gravar({ avaliador: "leo", id: "G001", classe: "incorreta", nota: "", commit: "abc" });
    const total = await loja.gravar({ avaliador: "leo", id: "G001", classe: "recusa_correta", nota: "x", commit: "def" });
    assert.equal(total, 1);
    const j = await loja.listar();
    assert.deepEqual(Object.keys(j.leo), ["G001"]);
    assert.equal(j.leo.G001.classe, "recusa_correta");
    assert.equal(j.leo.G001.nota, "x");
  });

  caso("classe vazia apaga", async (loja) => {
    await loja.gravar({ avaliador: "leo", id: "G001", classe: "incorreta", nota: "", commit: "abc" });
    await loja.gravar({ avaliador: "leo", id: "G002", classe: "incorreta", nota: "", commit: "abc" });
    const total = await loja.gravar({ avaliador: "leo", id: "G001", classe: "", nota: "", commit: "abc" });
    assert.equal(total, 1);
    const j = await loja.listar();
    assert.equal(j.leo?.G001, undefined);
    assert.equal(j.leo.G002.classe, "incorreta");
  });

  // /api/metricas compara os dois PRIMEIROS avaliadores; a ordem tem que ser a
  // mesma nas duas lojas e nao depender de quem julgou antes (ruling 14).
  caso("avaliadores em ordem alfabetica, sem o que ficou vazio", async (loja) => {
    const g = (avaliador, id, classe) => loja.gravar({ avaliador, id, classe, nota: "", commit: "abc" });
    await g("zeca", "G001", "incorreta");
    await g("marta", "G001", "incorreta");
    await g("leo", "G001", "incorreta");
    await g("ana", "G001", "incorreta");
    await g("zeca", "G002", "incorreta");
    await g("ana", "G001", "");
    await g("ana", "G001", "recusa_correta");
    assert.equal(await g("marta", "G001", ""), 0);
    const j = await loja.listar();
    assert.deepEqual(Object.keys(j), ["ana", "leo", "zeca"]);
    assert.equal(j.ana.G001.classe, "recusa_correta");
  });

  // O console dispara um POST por tecla e nao espera o anterior.
  caso("gravacoes simultaneas nao se perdem", async (loja) => {
    const ids = ["G001", "G002", "G003", "G004", "G005"];
    await Promise.all(ids.map((id) => loja.gravar({ avaliador: "leo", id, classe: "incorreta", nota: "", commit: "abc" })));
    assert.deepEqual(Object.keys((await loja.listar()).leo).sort(), ids);
  });

  caso("apagar o que nao existe nao cria avaliador vazio", async (loja) => {
    assert.equal(await loja.gravar({ avaliador: "novo", id: "G009", classe: "", nota: "", commit: "abc" }), 0);
    assert.equal(await loja.gravar({ avaliador: "novo", id: "G009", classe: null, nota: "", commit: "abc" }), 0);
    assert.deepEqual(Object.keys(await loja.listar()), []);
  });
}

test("banco: grava o commit e o id da pergunta", { skip: !URL_TESTE }, async () => {
  const loja = await lojas.banco.preparar();
  try {
    await loja.gravar({ avaliador: "leo", id: "G001", classe: "incorreta", nota: "", commit: "abc" });
    await loja.gravar({ avaliador: "leo", id: "G001", classe: "incorreta", nota: "", commit: "def" });
    const { rows } = await lojas.banco.pool.query(
      "select id_pergunta_gabarito, commit_git from julgamento where avaliador = 'leo' and id_turno is null",
    );
    // Regravar atualiza o commit: o julgamento vale para a resposta que o
    // avaliador viu por ultimo.
    assert.deepEqual(rows, [{ id_pergunta_gabarito: "G001", commit_git: "def" }]);
  } finally {
    await lojas.banco.limpar();
  }
});

// Julgamento perdido em silencio corrompe o kappa: a loja do banco PROPAGA o
// erro, ao contrario do gravador de conversas.
test("banco fora do ar: a loja rejeita", async () => {
  const pool = new pg.Pool({ connectionString: "postgres://x:y@127.0.0.1:1/z", connectionTimeoutMillis: 3000 });
  try {
    const loja = criarLojaNoBanco(pool);
    await assert.rejects(loja.gravar({ avaliador: "leo", id: "G001", classe: "incorreta", nota: "", commit: "abc" }));
    await assert.rejects(loja.listar());
  } finally {
    await pool.end();
  }
});

// Sobe criarApi num servidor HTTP de verdade, porque o 503 e o corpo sao o
// contrato com o console.
async function comApi(opcoes, fn) {
  const api = criarApi({ roteador: null, catalogo: { total: 0, simbolos: [] }, commit: "abc", ...opcoes });
  const servidor = http.createServer(async (req, res) => {
    const ok = await api.tratar(req, res, new URL(req.url, "http://x"));
    if (!ok) { res.statusCode = 404; res.end(); }
  });
  await new Promise((r) => servidor.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${servidor.address().port}`;
  const post = (corpo) => fetch(`${base}/api/julgamentos`, {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(corpo),
  });
  try { await fn({ base, post }); } finally { servidor.close(); }
}

test("avaliador __proto__ e recusado e nao polui o prototipo do processo", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "julgamentos-"));
  try {
    const loja = criarLojaEmArquivo(path.join(dir, "julgamentos.json"));
    await comApi({ raizDados: dir, gravador: { ativo: false, julgamentos: loja } }, async ({ post }) => {
      const r = await post({ avaliador: "__proto__", id: "G001", classe: "incorreta", nota: "" });
      assert.equal(r.status, 400);
      assert.equal(({}).G001, undefined);
      assert.equal((await post({ avaliador: "leo", id: "G001", classe: "incorreta", nota: "x".repeat(2001) })).status, 400);
    });
  } finally {
    delete Object.prototype.G001;
    await rm(dir, { recursive: true, force: true });
  }
});

test("banco fora do ar: a api responde 503 e nao finge sucesso", async () => {
  const pool = new pg.Pool({ connectionString: "postgres://x:y@127.0.0.1:1/z", connectionTimeoutMillis: 3000 });
  try {
    await comApi({ raizDados: os.tmpdir(), gravador: { ativo: true, julgamentos: criarLojaNoBanco(pool) } }, async ({ base, post }) => {
      const r = await post({ avaliador: "leo", id: "G001", classe: "incorreta", nota: "" });
      assert.equal(r.status, 503);
      assert.deepEqual(await r.json(), { erro: "banco indisponivel: julgamento nao gravado" });
      for (const rota of ["/api/julgamentos", "/api/metricas", "/api/estado"]) {
        const g = await fetch(base + rota);
        assert.equal(g.status, 503, rota);
        assert.deepEqual(await g.json(), { erro: "banco indisponivel: julgamentos nao lidos" }, rota);
      }
    });
  } finally {
    await pool.end();
  }
});

test("arquivo que nao grava: 503 com mensagem do arquivo, nao do banco", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "julgamentos-"));
  // raizDados e um ARQUIVO: o mkdir da pasta falha e a escrita nao acontece.
  const raiz = path.join(dir, "nao-e-pasta");
  await writeFile(raiz, "x");
  try {
    await comApi({ raizDados: raiz }, async ({ base, post }) => {
      const r = await post({ avaliador: "leo", id: "G001", classe: "incorreta", nota: "" });
      assert.equal(r.status, 503);
      assert.deepEqual(await r.json(), { erro: "falha ao gravar o arquivo de julgamentos: julgamento nao gravado" });
      // O que nao foi para o disco nao pode aparecer como gravado na releitura.
      assert.deepEqual(await (await fetch(`${base}/api/julgamentos`)).json(), {});
    });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("post sem classe responde 400; so null ou vazio apaga", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "julgamentos-"));
  try {
    await comApi({ raizDados: dir }, async ({ base, post }) => {
      assert.equal((await post({ avaliador: "leo", id: "G001", classe: "incorreta" })).status, 200);
      const r = await post({ avaliador: "leo", id: "G001" });
      assert.equal(r.status, 400);
      assert.deepEqual(await r.json(), { erro: 'falta classe (use "" para apagar)' });
      assert.equal((await (await fetch(`${base}/api/julgamentos`)).json()).leo.G001.classe, "incorreta");
      assert.equal((await post({ avaliador: "leo", id: "G001", classe: null })).status, 200);
      assert.deepEqual(await (await fetch(`${base}/api/julgamentos`)).json(), {});
    });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

// O projeto mora no OneDrive: leitura que falha por trava (EBUSY, EPERM) nao
// pode virar {} e deixar o proximo save reescrever o arquivo com um julgamento so.
test("arquivo: erro de leitura que nao e ENOENT rejeita e nao escreve", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "julgamentos-"));
  // O caminho e uma PASTA: readFile falha com EISDIR (ou EPERM no Windows).
  const caminho = path.join(dir, "julgamentos.json");
  await mkdir(caminho);
  try {
    const loja = criarLojaEmArquivo(caminho);
    await assert.rejects(loja.listar());
    await assert.rejects(loja.gravar({ avaliador: "leo", id: "G001", classe: "incorreta", nota: "", commit: "abc" }));
    assert.deepEqual(await readdir(caminho), []);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("arquivo: json corrompido nao e sobrescrito, e a leitura e tentada de novo", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "julgamentos-"));
  const caminho = path.join(dir, "julgamentos.json");
  await writeFile(caminho, '{"leo": {"G001"');
  try {
    const loja = criarLojaEmArquivo(caminho);
    await assert.rejects(loja.listar());
    await assert.rejects(loja.gravar({ avaliador: "leo", id: "G002", classe: "incorreta", nota: "", commit: "abc" }));
    assert.equal(await readFile(caminho, "utf8"), '{"leo": {"G001"');
    // Falha nao fica no cache: arrumado o arquivo, a mesma loja le de novo.
    await writeFile(caminho, JSON.stringify({ ana: { G001: { classe: "incorreta", nota: "", em: "2026-10-22T00:00:00.000Z" } } }));
    assert.equal((await loja.listar()).ana.G001.classe, "incorreta");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("arquivo: api responde 503 com a mensagem de leitura do arquivo", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "julgamentos-"));
  await writeFile(path.join(dir, "julgamentos.json"), "nao e json");
  try {
    await comApi({ raizDados: dir }, async ({ base, post }) => {
      const g = await fetch(`${base}/api/julgamentos`);
      assert.equal(g.status, 503);
      assert.deepEqual(await g.json(), { erro: "falha ao ler o arquivo de julgamentos: julgamentos nao lidos" });
      const r = await post({ avaliador: "leo", id: "G001", classe: "incorreta", nota: "" });
      assert.equal(r.status, 503);
    });
    assert.equal(await readFile(path.join(dir, "julgamentos.json"), "utf8"), "nao e json");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

// listar e o primeiro gravar juntos numa loja nova: com uma leitura por
// chamada, a leitura lenta do listar chegava DEPOIS do save e punha no cache o
// estado antigo, e o julgamento sumia da tela ate reiniciar o servidor.
test("arquivo: listar e o primeiro gravar juntos nao perdem o julgamento", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "julgamentos-"));
  const caminho = path.join(dir, "julgamentos.json");
  await writeFile(caminho, JSON.stringify({ ana: { G001: { classe: "incorreta", nota: "", em: "2026-10-22T00:00:00.000Z" } } }));
  let leituras = 0;
  const fsLento = {
    ...fsp,
    // So a primeira leitura demora, como um OneDrive acordando: le o conteudo
    // de agora e so o entrega 100 ms depois.
    async readFile(...args) {
      const conteudo = await fsp.readFile(...args);
      if (leituras++ === 0) await new Promise((r) => setTimeout(r, 100));
      return conteudo;
    },
  };
  try {
    const loja = criarLojaEmArquivo(caminho, fsLento);
    await Promise.all([
      loja.listar(),
      loja.gravar({ avaliador: "leo", id: "G001", classe: "recusa_correta", nota: "", commit: "abc" }),
    ]);
    const j = await loja.listar();
    assert.equal(j.leo?.G001?.classe, "recusa_correta");
    assert.equal(j.ana.G001.classe, "incorreta");
    assert.equal(leituras, 1, "uma leitura so, compartilhada");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

// Com RESPOSTAS_CONGELADAS o console julga o arquivo, nao o sistema de agora:
// o texto que o Leo le tem que ser o mesmo que os juizes leram. O roteador que
// conta chamadas prova que nada e gerado; a loja do banco que lanca prova que o
// julgamento nao vai para a loja de sempre, nem com o banco ligado.
test("respostas congeladas: o console serve o arquivo, nao chama o roteador e grava ao lado dele", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "julgamentos-"));
  try {
    await writeFile(path.join(dir, "gabarito.csv"),
      ["id,pergunta,resposta_referencia,fonte_canonica,fora_de_escopo,conjunto",
        "G001,um,ref um,manual p.10,nao,dev", "G002,dois,ref dois,,sim,dev", "G003,tres,ref tres,,nao,dev", ""].join("\n"));
    const congelado = path.join(dir, "respostas-dev-x.json");
    await writeFile(congelado, JSON.stringify({
      formato: 1, conjunto: "dev", llm: { provedor: "groq", modelo: "m", raciocinio: null },
      respostas: [
        {
          id: "G001", pergunta: "um", obtido: "manual", texto: "texto congelado um", fonte: "manual, pagina 10", confianca: 0.9,
          trechos: [{ id: 7, pagina: 10, escore: 3.2, texto: "trecho sete do manual" }],
        },
        { id: "G002", pergunta: "dois", obtido: "nenhum", texto: "Nao encontrei.", fonte: "recusa", confianca: 1 },
        { id: "G003", pergunta: "tres", erro: "falhou" },
      ],
    }));
    // Responde em vez de lancar: lancando, o pedido ficaria pendurado e o teste
    // reprovaria por tempo, nao pela assercao.
    const chamadas = [];
    const roteador = {
      rotear: async (p) => { chamadas.push(p); return { dominio: "manual", resposta: { texto: "gerado agora", fonte: "x", confianca: 1 } }; },
    };
    const quebrada = {
      falhaAoGravar: "loja de sempre", falhaAoLer: "loja de sempre",
      listar: async () => { throw new Error("loja de sempre usada"); },
      gravar: async () => { throw new Error("loja de sempre usada"); },
    };
    await comApi({ raizDados: dir, roteador, respostasCongeladas: congelado, gravador: { ativo: true, julgamentos: quebrada } },
      async ({ base, post }) => {
        const g = await fetch(`${base}/api/gabarito`);
        assert.equal(g.status, 200);
        const itens = await g.json();
        assert.deepEqual(itens.map((c) => c.id), ["G001", "G002"]);
        assert.equal(itens[0].texto, "texto congelado um");
        assert.equal(itens[0].resposta_referencia, "ref um");
        // Sem pre-rotulo no modo congelado: a sugestao mecanica seria um
        // terceiro avaliador que so o humano ve.
        for (const c of itens) assert.equal("sugestao" in c, false, c.id);
        // Os trechos do arquivo, os mesmos que os juizes leram: sem eles o
        // humano nao tem como separar correta_fundamentada de sem_fundamento.
        assert.deepEqual(itens[0].trechos, [{ id: 7, pagina: 10, escore: 3.2, texto: "trecho sete do manual" }]);
        assert.deepEqual(itens[1].trechos, []);
        const r = await post({ avaliador: "leo", id: "G001", classe: "incorreta", nota: "" });
        assert.equal(r.status, 200);
        // Pergunta fora do arquivo (ou que ficou com erro) nao tem texto para julgar.
        for (const id of ["G003", "G999"]) {
          assert.equal((await post({ avaliador: "leo", id, classe: "incorreta", nota: "" })).status, 400, id);
        }
        const estado = await (await fetch(`${base}/api/estado`)).json();
        assert.equal(estado.congelado, "respostas-dev-x.json");
        assert.equal(estado.julgamentos, "julgamentos-respostas-dev-x.json");
        assert.deepEqual(chamadas, []);
      });
    const gravado = JSON.parse(await readFile(path.join(dir, "julgamentos-respostas-dev-x.json"), "utf8"));
    assert.equal(gravado.leo.G001.classe, "incorreta");
    // O texto julgado e a hora de Natal, como os juizes: a concordancia tira
    // da conta o julgamento de um texto que nao e o do arquivo.
    assert.equal(gravado.leo.G001.texto_julgado, "texto congelado um");
    assert.match(String(gravado.leo.G001.em), /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d-03:00$/);
    assert.deepEqual(Object.keys(gravado.leo), ["G001"]);
    assert.equal((await readdir(dir)).includes("julgamentos.json"), false);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
