# Plano: celula sem trechos e escolha de modelo na fronteira de contexto

**Data:** 25/10/2026. **Spec:** a ADR 11b em `docs/arquitetura-assistente-veicular.md`
e o plano anterior `docs/rodadas/planos/2026-10-25-fronteira-de-contexto.md`,
cujas restricoes globais valem aqui sem mudanca.

**Por que.** A reta do TTFT contra tokens novos deu custo fixo de -1,2 s com
intervalo de +-2,5 s. Todas as estrategias ficam entre ~360 e ~1.300 tokens
novos, longe da origem, entao o intercepto e extrapolacao: o intervalo (-3,7 a
+1,3 s) e mais largo que o orcamento inteiro de 2 s. Num provedor em nuvem o
intercepto e justamente a medida de interesse (ida e volta pela rede). Uma
celula sem trecho nenhum, so a pergunta, ancora a reta perto da origem. E a
comparacao na nuvem pede dois modelos do Groq (`llama-3.1-8b-instant` e
`llama-3.3-70b-versatile`), entao a ferramenta precisa escolher o modelo.

Nota (25/10): os dois modelos ficaram como candidatos, porque o catalogo da
Groq os marca como Enterprise; ver o README, secao do `npm run contexto`.

**Fora de escopo.** Qualquer mudanca no que o servidor manda em producao.

## Task 1. Estrategia sem-trechos e opcao --modelo

**Arquivos.** `servidor/src/dominios/contexto-manual.js`,
`servidor/src/provedores/llm.js`, `servidor/ferramentas/contexto-nucleo.mjs`,
`servidor/ferramentas/medir-contexto.mjs`, `servidor/README.md`, testes em
`servidor/test/contexto-manual.test.js`, `servidor/test/medir-contexto.test.js`
e o teste de `llm.js` que ja existe.

1. `ESTRATEGIAS` passa a ser `["trechos-4", "frases", "trechos-2", "trechos-1", "sem-trechos"]`.
   `montarContexto` com `sem-trechos` devolve `""`. `montarMensagens` nao muda
   de forma: o conteudo do usuario continua
   `Trechos do manual:\n\n${ctx}\n\nPergunta: ${pergunta}` (com `ctx` vazio),
   para a unica diferenca entre as celulas ser o tamanho. O padrao
   (`trechos-4`) e o prompt de producao ficam byte a byte iguais (o teste
   golden existente continua passando sem mudanca).
2. A medicao trata contexto vazio: `contextoEnviado` devolve `""` sem lancar,
   `pagina_ok` e `false` (ha pagina conhecida e ela nao chegou) ou `null`
   quando nao ha pagina conhecida, `cobertura` e `0` quando a referencia tem
   termos. O resumo e o CSV seguem as regras de sempre.
3. `criarLLM(nomeProvedor, { modelo } = {})`: `modelo` sobrescreve o do
   provedor so nesta instancia. Sem a opcao, comportamento e corpo da
   requisicao identicos aos de hoje.
4. `medir-contexto.mjs` ganha `--modelo <nome>`; o modelo usado aparece no
   cabecalho do resumo, na coluna `modelo` e no nome do arquivo:
   `contexto-<provedor>-<modelo saneado>-AAAA-MM-DD-HHMMSS.csv`, onde o modelo
   saneado troca todo caractere fora de `[a-z0-9.]` por `-`.
5. README: a celula sem trechos e por que ela existe (ancora o intercepto); o
   uso com `--modelo`; as tres celulas da comparacao (Qwen 1.5B local,
   `llama-3.1-8b-instant` e `llama-3.3-70b-versatile` no Groq) e por que nao
   precisa de modelo pequeno no Groq: um modelo maior na nuvem ser mais
   rapido que o de 1,5B na CPU so reforca que o efeito e de hardware, porque o
   tamanho joga a favor da CPU.

**Testes (falhar por assercao antes).** `sem-trechos` devolve contexto vazio e
mensagem com a mesma forma; `medir` com `sem-trechos` nao lanca e da
`pagina_ok` false/null e `cobertura` 0; `criarLLM` com `modelo` troca so o
campo `model` do corpo; nome do arquivo com modelo saneado; o golden de
producao intacto.

**Verificacao ao vivo (controlador).** Rodada completa local com as cinco
estrategias; a celula sem trechos deve dar o menor TTFT e o intervalo do
intercepto deve encolher em relacao a +-2,5 s.
