# Plano: madrugada de 26/10, robustez a ruido, ablacao e pre-julgamento

**Data:** 26/10/2026. **Ramo:** `madrugada-robustez`, que nao mescla na main sem
o Leo. **Origem:** proposta de revisao externa de 26/10, conferida contra o
repositorio antes de virar plano. As restricoes globais do plano
`docs/rodadas/planos/2026-10-25-fronteira-de-contexto.md` valem aqui, e a
regra da secao 2 do `NOTAS.md` manda em tudo: afinar no dev, reserva so em marco.

## O que foi conferido e o que mudou em relacao a proposta

- **Reserva.** A proposta aplicava ruido "as 90 perguntas" e rodava a reserva com
  a nuvem. O `NOTAS.md` so abre a reserva em marco, e marco e decisao do Leo.
  Este plano mede **so o dev (62)**. A rodada da reserva com a nuvem fica pronta
  num comando e espera o Leo declarar o marco.
- **Treino da SLM.** Fora, pelos motivos da proposta: 62 exemplos decoram, LoRA
  de 1,5B em CPU leva dias, e o gerador reescreve trecho recuperado.
- **Atribuicao.** A proposta atribui "70% para 97%" a cor multiplicativa. No
  README (secao de simbolos) os 70 -> 97% sao da separacao aparencia/significado;
  a cor virou multiplicador por outro motivo (bateria de celular escolhida para
  "luz vermelha de bateria").
- **Pre-julgamento.** Duas correcoes de metodo:
  1. O console de julgamento gera a resposta na hora (`src/api.js`,
     `gabaritoComRespostas`). Com LLM ligado o texto muda a cada chamada, entao
     o texto que o Leo julgaria nao seria o que os juizes leram, e o kappa
     compararia respostas diferentes. Por isso as respostas sao **congeladas**
     num arquivo, e juizes e Leo julgam o mesmo arquivo.
  2. Kappa entre juiz e humano calculado so sobre "onde os juizes discordam
     mais 15 onde concordam" e enviesado: a amostra sobrerrepresenta os casos
     dificeis. O kappa vale sobre o conjunto inteiro ou sobre amostra sorteada
     sem olhar os rotulos. O plano entrega as duas opcoes; as discordancias entre
     juizes servem para o Leo revisar depois, nao para escolher o que entra no
     kappa.
- **Contaminacao do vocabulario.** A defesa proposta ("a reserva pontuou mais
  alto que o dev, incompativel com vocabulario ajustado ao dev") so vale se o
  vocabulario foi escrito sem ver as perguntas da reserva. No git,
  `dados/vocabulario.json` e a particao dev/reserva entram no mesmo commit
  (9525f9e, 22/10 18h32), entao o historico nao prova a ordem. Quem sabe e o
  Leo; o relatorio pergunta.
- **Fusao por rank** nao e uma chave de ablacao separada: ela so existe com o
  vetorial ligado, e a comparacao lexical x vocabulario x vetorial x hibrido do
  item 1 ja mede o que ela acrescenta.

## Hipoteses registradas antes de medir (item 1)

Registradas neste commit, antes de qualquer rodada com ruido.

- **H1.** A camada de vocabulario casa termo exato, entao lexical+vocabulario
  perde top-5 mais depressa que o vetorial conforme o ruido cresce. No nivel
  pesado, o vetorial empata ou passa lexical+vocabulario em top-5.
- **H2.** O hibrido (fusao por rank) e o mais robusto dos quatro nos tres niveis.
- **H3.** A identificacao de simbolo, que casa aparencia por termo, cai com o
  ruido mais do que o roteamento para o dominio de simbolos.

Refutacao se reporta como resultado. A tabela mede sensibilidade a uma classe
de perturbacao sintetica, nao desempenho com ASR real; isso vai escrito junto.

## Task 1. Medicao reutilizavel e ablacao

**Arquivos.** `servidor/ferramentas/avaliar.mjs`, um modulo novo de medicao
(`servidor/ferramentas/medicao.mjs`), `servidor/src/dominios/simbolos.js`,
`servidor/src/dominios/manual.js`, `servidor/ferramentas/ablacao.mjs` (novo),
testes, `servidor/package.json` (script `ablacao`), `servidor/README.md`.

1. Extrair de `avaliar.mjs` o calculo por pergunta e os agregados para
   `medicao.mjs`, sem mudar nada que o `avaliar` imprime ou grava: depois da
   extracao, `npm run avaliar` regenera `resultado-gabarito.csv` igual ao
   commitado, exceto a coluna `ms` (conferir com diff por coluna, sem commitar
   o CSV se so `ms` mudou).
2. Chaves de ablacao como parametro opcional dos construtores, padrao tudo
   ligado, sem nenhuma mudanca de comportamento com o padrao:
   - `criarDominioSimbolos(catalogo, aparencias, orientacoes, ablacao = {})`:
     `aparencia` (desligada: casa a descricao contra o `significado` do
     catalogo, como antes da separacao), `corMultiplicativa` (desligada: cor
     soma pontos fixos, o comportamento antigo que o comentario descreve),
     `coringa` (desligada: sem a penalidade de 0,45), `idf` (desligada: peso 1
     por termo).
   - `criarDominioManual(indice, llm, vocabulario, vetorial, ablacao = {})`:
     `coberturaIdf` (desligada: cobertura com peso 1 por termo). O vocabulario
     ja se desliga passando `null`.
   Cada chave desligada precisa reproduzir o comportamento que o comentario do
   codigo diz que existia antes; onde o comentario nao diz, a chave desligada
   remove o fator e o relatorio diz isso.
3. `ferramentas/ablacao.mjs` (`npm run ablacao`): so dev (recusa `reserva` e
   `tudo` com mensagem propria, como a bancada de latencia). Roda a
   configuracao completa, cada chave desligada sozinha (vocabulario, aparencia,
   corMultiplicativa, coringa, idf, coberturaIdf) e todas desligadas. Para cada
   uma imprime e grava em CSV as metricas do `avaliar`: roteamento geral,
   simbolos, manual, recusa, identificacao do simbolo, pagina exata e com
   tolerancia 2, estabilidade de fraseado, com acertos/total. Saida em
   `dados/ablacao/ablacao-<carimbo Natal>.csv` (fora do git) e resumo no
   terminal com a diferenca para a configuracao completa.

**Testes (falhar por assercao antes).** Padrao das chaves igual ao
comportamento atual (mesma resposta para algumas perguntas fixas); cada chave
desligada muda o escore no sentido esperado num caso pequeno construido no
teste; a ferramenta recusa `reserva`.

## Task 2. Ruido de ASR sintetico e bancada de robustez

**Arquivos.** `servidor/ferramentas/ruido.mjs` (novo, puro),
`servidor/ferramentas/robustez.mjs` (novo), testes, `package.json` (script
`robustez`), `servidor/README.md`.

1. `ruido.mjs` exporta `aplicarRuido(texto, nivel, semente)`, deterministico
   para a mesma semente, niveis `limpo`, `leve`, `medio`, `pesado`
   cumulativos. Regras genericas do portugues falado, escritas sem olhar o
   vocabulario nem as falhas do gabarito:
   - leve: queda do -r final de infinitivo (`calibrar` -> `calibra`),
     troca entre grafias de /s/ e /z/ (`pressao` -> `precao`, `s` -> `z`
     intervocalico), epentese em encontro consonantal (`pneu` -> `peneu`);
     cada regra com probabilidade por ocorrencia;
   - medio: o anterior mais troca de palavra curta por vizinha fonetica de
     uma tabela fixa e generica (`painel` -> `panel`, `oleo` -> `olho`,
     `luz` -> `lus`) e queda de preposicao (`de`, `do`, `da`, `no`, `na`,
     `em`; `para` -> `pra`);
   - pesado: o anterior mais uma palavra de conteudo trocada por vizinha
     fonetica (tabela ou troca de uma consoante por outra parecida) e uma
     muleta inserida (`e`, `tipo`, `assim`, `ne`).
   As tabelas e probabilidades ficam no codigo e sao commitadas antes da
   primeira medida; nao se mexe nelas depois de ver numero.
2. `robustez.mjs` (`npm run robustez`): so dev. Para cada nivel e para 5
   sementes fixas, aplica o ruido as perguntas e mede:
   - recuperacao, nas perguntas do manual do dev com `fonte_canonica`:
     top-1 e top-5 da pagina canonica para lexical, lexical+vocabulario,
     vetorial e hibrido (fusao por rank), usando os mesmos componentes do
     dominio (`IndiceLexical`, `criarExpansor`, `IndiceVetorial`,
     `fundirPorRank`). O vetorial exige `EMB_PROVEDOR=local` com o servidor de
     embeddings no ar; sem ele a ferramenta mede os outros dois e diz por que
     faltam as colunas;
   - ponta a ponta, com a configuracao do `avaliar` (via `medicao.mjs`):
     roteamento, identificacao do simbolo, recusa, pagina exata.
   Imprime media e faixa (minimo e maximo) entre as 5 sementes, grava CSV em
   `dados/robustez/` (fora do git) e grava as perguntas ruidosas usadas, para
   leitura humana. Nenhuma chamada de LLM.

**Testes.** Mesma semente da o mesmo texto; `limpo` devolve o texto
intacto; cada regra dispara num exemplo construido; nivel mais alto nunca tem
menos alteracoes que o anterior para a mesma semente; a ferramenta recusa
`reserva`.

## Task 3. Respostas congeladas, console sobre elas e dois juizes lacrados

**Arquivos.** `servidor/ferramentas/congelar-respostas.mjs`,
`servidor/ferramentas/prejulgar.mjs`, `servidor/ferramentas/concordancia.mjs`
(novos), `servidor/src/api.js`, `servidor/src/servidor.js`, testes,
`servidor/.gitignore`, `package.json`, `servidor/README.md`.

1. `congelar-respostas.mjs`: so dev. Usa o roteador como o console usa, com o
   LLM do ambiente (para valer, `LLM_PROVEDOR=groq`). Por pergunta grava
   `id`, `pergunta`, dominio obtido, `texto` final (fluxo drenado), `fonte`,
   `alerta`, `simbolo`, os trechos entregues ao LLM, provedor, modelo,
   raciocinio, commit e hora. Grava depois de **cada** pergunta, retoma de onde
   parou (pula `id` ja gravado), respeita o 429 (`esperarMs`) e nenhuma falha
   mata o laco (a pergunta fica com `erro` e a rodada segue). `--pausa-ms`.
   Saida `dados/julgamento/respostas-dev-<carimbo>.json`.
2. Console: com `RESPOSTAS_CONGELADAS=<arquivo>` no ambiente, `/api/gabarito`
   serve so as perguntas do arquivo com o texto congelado, sem gerar nada, e
   os julgamentos vao para um arquivo ao lado do congelado
   (`julgamentos-<nome do congelado>.json`), nunca para a loja de sempre,
   para julgamento de um conjunto nao se misturar com outro. O log de subida
   diz o arquivo. Sem a variavel, nada muda.
3. `prejulgar.mjs`: dois juizes com prompts diferentes sobre o mesmo arquivo
   congelado. Juiz A `openai/gpt-oss-120b` (familia do gerador, maior); juiz B
   `qwen/qwen3.8-27b` (outra familia, em preview na Groq). Cada um recebe a
   pergunta, a `resposta_referencia` e a `fonte_canonica` do gabarito, os
   trechos e a resposta, e devolve JSON com `classe` (uma das cinco de
   `src/api.js`), `justificativa` e `citacao` do trecho. Classe fora das cinco
   e refeita uma vez e depois marcada `invalida`. Mesmas regras de gravacao,
   retomada e 429 do congelador. Saida em `dados/julgamento/lacrado/`, que
   fica fora do git e que o Leo so abre depois de julgar.
4. `concordancia.mjs`: kappa de Cohen (a funcao `kappa` de `src/api.js`)
   entre os dois juizes, imprimindo so o kappa, a concordancia e o numero de
   discordancias, nunca os rotulos. Com o julgamento do Leo presente, imprime
   tambem Leo x A e Leo x B, e so entao a lista das discordancias. Opcao
   `--amostra <n> --semente <s>` sorteia as perguntas que o Leo julga, sem
   olhar rotulo.

**Testes.** Congelador retoma sem refazer `id` gravado e segue apos falha;
console com a variavel nao chama o roteador e grava no arquivo separado;
juiz com classe invalida e refeito e depois marcado; concordancia sem o
julgamento do Leo nao imprime rotulo.

## Task 4. Reserva com a nuvem: pronta, nao rodada

O comando fica escrito no relatorio (`congelar-respostas.mjs` aceita
`reserva` so com `--marco`, que o Leo passa). Nada roda na reserva nesta noite.

## Relatorio da manha

`docs/rodadas/relatorios/2026-10-26-madrugada.md`: o que mediu (tabelas
com n), o que confirmou ou refutou H1 a H3, o que falhou, o que nao rodou e
por que, e as perguntas para o Leo (ordem do vocabulario x particao; marco
da reserva). Sem nenhum rotulo dos juizes.
