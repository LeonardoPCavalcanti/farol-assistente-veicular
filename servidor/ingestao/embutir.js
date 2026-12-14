// Gera dados/vetores.json a partir de dados/indice.json.
//
// Passo separado da ingestao de propósito: a indexacao lexical nao depende de
// modelo nenhum e roda sempre, enquanto esta precisa de um provedor de
// embeddings. Assim o sistema nunca fica refem de um servico para funcionar, e
// a comparacao entre lexical e vetorial continua possivel, que e um resultado
// do proprio TCC.
//
//   # local e de graca:
//   python3 ferramentas/embeddings-local.py        # noutro terminal
//   EMB_PROVEDOR=local npm run embutir
//
//   # ou com Ollama:  ollama pull bge-m3
//   EMB_PROVEDOR=ollama npm run embutir

import { readFile, writeFile } from "node:fs/promises";
import { config } from "../src/config.js";
import { criarProvedorEmbeddings } from "../src/busca/vetorial.js";

const u = (p) => new URL(p, import.meta.url);
const LOTE = 16;

const cfg = config.embeddings[config.embeddings.provedor];
if (!cfg) {
  console.error(`provedor de embeddings desconhecido: ${config.embeddings.provedor}`);
  console.error(`disponiveis: ${Object.keys(config.embeddings).filter((k) => typeof config.embeddings[k] === "object").join(", ")}`);
  process.exit(1);
}

const prov = criarProvedorEmbeddings(cfg);
const indice = JSON.parse(await readFile(u(`../dados/${config.indiceArquivo}`), "utf8"));
const trechos = indice.trechos;

console.log(`${trechos.length} trechos, modelo ${cfg.modelo}, base ${cfg.base}`);
const vetores = [];
const t0 = Date.now();
for (let i = 0; i < trechos.length; i += LOTE) {
  const fatia = trechos.slice(i, i + LOTE).map((t) => t.texto);
  const vs = await prov.embutir(fatia, "passage");
  for (const v of vs) vetores.push(Array.from(v, (x) => Number(x.toFixed(6))));
  if (i % 160 === 0 || i + LOTE >= trechos.length) {
    const feito = Math.min(i + LOTE, trechos.length);
    process.stdout.write(`\r  ${feito}/${trechos.length}  ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  }
}
process.stdout.write("\n");

await writeFile(u(`../dados/${config.vetoresArquivo}`), JSON.stringify({
  modelo: cfg.modelo,
  provedor: config.embeddings.provedor,
  prefixos: cfg.prefixos !== false,
  dim: vetores[0].length,
  total: vetores.length,
  // Guardado para o indice vetorial poder recusar servico quando o indice
  // lexical for reconstruido e os dois sairem de sincronia.
  trechos_fonte: indice.total_trechos,
  gerado_em: new Date().toISOString().slice(0, 10),
  vetores,
}), "utf8");
console.log(`dados/${config.vetoresArquivo} gravado: ${vetores.length} vetores de ${vetores[0].length} dimensoes`);
