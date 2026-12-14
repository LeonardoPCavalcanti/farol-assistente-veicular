// Folha de conferencia dos 35 textos de orientacao ("o que fazer").
//
// Existe porque a orientacao e o unico texto do projeto que pode machucar
// alguem: aparencia errada vira luz identificada errada, orientacao errada sobre
// luz de advertencia vira conselho errado para quem esta dirigindo. Os textos
// foram escritos a mao como parafrase do manual e precisam do Leo conferindo
// cada um contra a pagina citada e contra o painel do carro.
//
// A conferencia fica em arquivo proprio (dados/conferencia-orientacao.json) e
// nao no campo `conferido` de orientacao.json, por dois motivos:
//   1. orientacao.json e dado do dominio; a ferramenta de conferencia nao
//      reescreve dado do dominio.
//   2. Cada marcacao guarda a impressao digital do que foi conferido (fala,
//      urgencia, paginas e alerta). Se o texto mudar depois, a marcacao deixa de
//      valer sozinha. Um `conferido: true` solto continuaria afirmando uma
//      conferencia que nao cobre mais o texto atual.
import { createHash } from "node:crypto";
import * as fsPadrao from "node:fs/promises";
import path from "node:path";
import { falaDaLuz, limpo, ALERTA_NAO_PROSSEGUIR } from "./dominios/simbolos.js";

export const ESTADOS = ["ok", "corrigir"];

// As luzes de parar primeiro: se o Leo conferir so uma parte numa sentada, que
// seja a parte em que o erro custa mais.
const ORDEM_URGENCIA = { parar: 0, oficina: 1, conferir: 2, informativa: 3 };

const TETO_NOTA = 2000;
const TETO_AVALIADOR = 60;

/** Impressao digital do que o motorista recebe sobre esta luz. */
export function digitalDe(item) {
  const base = JSON.stringify([item.fala, item.urgencia, item.paginas, item.alerta]);
  return createHash("sha256").update(base).digest("hex").slice(0, 16);
}

/**
 * Monta as 35 entradas da folha, na ordem de conferencia.
 * `conferencias` e o conteudo do arquivo de conferencia ({ [id]: marcacao }).
 */
export function montarFolha({ catalogo, aparencias, orientacoes, indice }, conferencias = {}) {
  const porPagina = new Map();
  for (const t of indice.trechos) {
    if (!porPagina.has(t.pagina)) porPagina.set(t.pagina, []);
    porPagina.get(t.pagina).push(t.texto);
  }

  const itens = catalogo.simbolos.map((s) => {
    const o = orientacoes.simbolos?.[String(s.id)] ?? null;
    const paginas = o?.paginas ?? [];
    const item = {
      id: s.id,
      cor: s.cor,
      imagem: s.imagem,
      significado: limpo(s.significado),
      aparencia: aparencias.simbolos?.[String(s.id)]?.aparencia ?? "",
      urgencia: o?.urgencia ?? null,
      nota_do_dado: o?.nota ?? null,
      // O alerta sai antes da fala; o Leo confere os dois juntos porque e assim
      // que o motorista ouve.
      alerta: s.nao_prosseguir ? ALERTA_NAO_PROSSEGUIR : null,
      fala: falaDaLuz(s, o),
      paginas,
      pagina_tabela: s.pagina_tabela,
      trechos: paginas.map((p) => ({ pagina: p, texto: (porPagina.get(p) ?? []).join("\n") })),
    };
    item.digital = digitalDe(item);
    const c = conferencias[String(s.id)];
    item.conferencia = c ? { ...c, valida: c.digital === item.digital } : null;
    return item;
  });

  return itens.sort(
    (a, b) => (ORDEM_URGENCIA[a.urgencia] ?? 9) - (ORDEM_URGENCIA[b.urgencia] ?? 9) || a.id - b.id,
  );
}

/** Contagem que a pagina e a ferramenta de linha de comando mostram. */
export function resumo(itens) {
  const r = { total: itens.length, ok: 0, corrigir: 0, desatualizada: 0, pendente: 0 };
  for (const i of itens) {
    if (!i.conferencia) r.pendente++;
    else if (!i.conferencia.valida) r.desatualizada++;
    else r[i.conferencia.estado]++;
  }
  return r;
}

/**
 * Valida uma marcacao vinda do console. Devolve { erro } ou { marcacao }.
 * `digital` vem do cliente: e o que ele estava vendo quando marcou. Se nao bate
 * com o atual, o texto mudou na tela dele e a marcacao e recusada em vez de
 * carimbar como conferido um texto que ele nao leu.
 */
export function validarMarcacao(corpo, itens) {
  const id = Number(corpo?.id);
  const item = itens.find((i) => i.id === id);
  if (!item) return { erro: "simbolo desconhecido" };
  if (!ESTADOS.includes(corpo.estado)) return { erro: "estado deve ser ok ou corrigir", estados: ESTADOS };
  const avaliador = typeof corpo.avaliador === "string" ? corpo.avaliador.trim() : "";
  if (!avaliador || avaliador.length > TETO_AVALIADOR) return { erro: `avaliador obrigatorio, ate ${TETO_AVALIADOR} caracteres` };
  const nota = typeof corpo.nota === "string" ? corpo.nota.trim() : "";
  if (nota.length > TETO_NOTA) return { erro: `nota ate ${TETO_NOTA} caracteres` };
  // "Corrigir" sem dizer o que corrigir nao serve para quem vai editar o texto.
  if (corpo.estado === "corrigir" && !nota) return { erro: "diga na nota o que precisa mudar" };
  if (corpo.digital !== item.digital) return { erro: "o texto mudou desde que a folha foi aberta; recarregue" };
  return { marcacao: { id, estado: corpo.estado, nota, avaliador, digital: item.digital } };
}

/**
 * Arquivo das marcacoes. Mesmo cuidado da loja de julgamentos em arquivo:
 * erro de leitura que nao seja "nao existe" rejeita (virar {} apagaria tudo no
 * proximo save), gravacoes em fila, e a copia so e adotada depois de escrita.
 * A escrita e por arquivo temporario e rename, para um corte no meio nao deixar
 * JSON pela metade.
 */
export function criarLojaDeConferencia(caminho, fs = fsPadrao) {
  let carregamento = null;
  let fila = Promise.resolve();

  async function lerDoDisco() {
    let texto;
    try {
      texto = await fs.readFile(caminho, "utf8");
    } catch (e) {
      if (e?.code === "ENOENT" || e?.code === "ENOTDIR") return {}; // ENOTDIR: o Linux, onde o Windows diz ENOENT
      throw e;
    }
    return JSON.parse(texto);
  }

  function carregar() {
    if (!carregamento) {
      const esta = lerDoDisco();
      carregamento = esta;
      esta.catch(() => { if (carregamento === esta) carregamento = null; });
    }
    return carregamento;
  }

  async function gravarAgora(m) {
    const c = structuredClone(await carregar());
    c[String(m.id)] = {
      estado: m.estado, nota: m.nota, avaliador: m.avaliador, digital: m.digital,
      em: new Date().toISOString(),
    };
    await fs.mkdir(path.dirname(caminho), { recursive: true });
    const tmp = `${caminho}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(c, null, 1) + "\n", "utf8");
    await fs.rename(tmp, caminho);
    carregamento = Promise.resolve(c);
    return c;
  }

  return {
    listar: () => carregar(),
    gravar(m) {
      const vez = fila.then(() => gravarAgora(m));
      fila = vez.catch(() => {});
      return vez;
    },
  };
}
