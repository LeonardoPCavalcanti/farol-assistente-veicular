import { test } from "node:test";
import assert from "node:assert/strict";
import { medidasPorDesfecho } from "../ferramentas/latencia-desfecho.mjs";

test("a recusa nao entra na mediana das respondidas, e o teto de 2 s conta por turno", () => {
  const linhas = [
    { dominio: "manual", ttfa_artigo_ms: 1000, fim_ms: 1200 },
    { dominio: "manual", ttfa_artigo_ms: 2500, fim_ms: 2700 },
    { dominio: "manual", ttfa_artigo_ms: 1100, fim_ms: 1300 },
    { dominio: "nenhum", ttfa_artigo_ms: 100, fim_ms: 150 },
    { dominio: "manual", erro: "caiu", ttfa_artigo_ms: 9000 },
  ];
  const m = Object.fromEntries(medidasPorDesfecho(linhas).map((x) => [x.metrica, x]));
  assert.equal(m["desfecho_respondida/ttfa_artigo_ms/mediana"].valor, 1100);
  assert.equal(m["desfecho_respondida/ttfa_artigo_ms/mediana"].total, 3);
  assert.equal(m["desfecho_recusada/ttfa_artigo_ms/mediana"].valor, 100);
  assert.deepEqual([m["geral/ttfa_artigo_ms/acima_de_2000"].acertos, m["geral/ttfa_artigo_ms/acima_de_2000"].total], [1, 4]);
});
