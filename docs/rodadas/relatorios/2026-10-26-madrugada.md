# Relatório da madrugada de 26/10/2026

Ramo `madrugada-robustez`, sem mesclar na main. Plano em
`docs/rodadas/planos/2026-10-26-madrugada-robustez.md`, commitado (b8501d8)
com as hipóteses antes de qualquer medida. Tudo no dev (62 perguntas); a
reserva não foi aberta. Nenhum rótulo dos juízes aparece neste relatório.

## O que mudou em relação à proposta

- **Só o dev.** A proposta aplicava ruído às 90 e rodava a reserva com a
  nuvem. A reserva só abre em marco (`NOTAS.md`, seção 2), e marco é decisão
  sua. O comando da reserva está pronto (seção "Para você").
- **Respostas congeladas.** O console gerava a resposta na hora. Com LLM, o
  texto muda a cada chamada, e você e os juízes julgariam textos diferentes. As
  62 respostas foram geradas uma vez e gravadas; juízes e console leem o mesmo
  arquivo.
- **Kappa sem viés.** "Onde os juízes discordam mais 15 sorteadas" superrepresenta
  os casos difíceis. O kappa vale sobre as 62 ou sobre amostra sorteada antes de
  ver rótulo; as duas opções estão na ferramenta.
- **Atribuição corrigida.** Os 70% para 97% de identificação são da separação
  aparência/significado, não da cor multiplicativa.
- **Sem treino da SLM**, pelos motivos da proposta.

## 1. Ablação (`npm run ablacao`), dev, limiar 0,15 fixo

| Configuração | rot | rot manual | recusa | identificação | página fixa (42) | estabilidade |
|---|---|---|---|---|---|---|
| completa | 51/62 | 17/24 | 11/14 | 19/20 | 32/42 | 4/4 |
| sem vocabulário (vazio) | 50/62 | 15/24 | 12/14 | 19/20 | 28/42 | 4/4 |
| sem aparência | 51/62 | 17/24 | 11/14 | 8/20 | 21/42 | 3/4 |
| sem cor multiplicativa ¹ | 50/62 | 16/24 | 11/14 | 15/20 | 29/42 | 2/4 |
| sem coringa | 51/62 | 17/24 | 11/14 | 19/20 | 32/42 | 4/4 |
| sem IDF dos símbolos | 51/62 | 17/24 | 11/14 | 19/20 | 32/42 | 4/4 |
| sem IDF da cobertura ² | 40/62 | 3/24 | 14/14 | 19/20 | 22/42 | 4/4 |
| sem massa | 51/62 | 24/24 | 6/14 | 19/20 | 36/42 | 4/4 |
| sem IDF e sem massa | 46/62 | 24/24 | 1/14 | 19/20 | 36/42 | 4/4 |
| todas desligadas | 45/62 | 23/24 | 1/14 | 4/20 | 16/42 | 3/4 |

¹ Desligada, a cor volta a somar 4 pontos, e um símbolo da cor citada sem nenhum
termo casado entra no ranking. ² A constante 7 do fator de massa foi escolhida
na escala do IDF; esta linha não isola o IDF.

O que a tabela diz:

- **Aparência/significado é o fator mais forte do domínio de símbolos**: 19/20
  para 8/20 na identificação.
- **O vocabulário ajuda a achar a página, não a recusar.** Desligado (vazio),
  página fixa cai 4 de 42 e roteamento do manual cai 2 de 24; a recusa fica igual
  (11 para 12 de 14).
- **Quem segura a recusa é o fator de massa da cobertura**, não o vocabulário.
  Sem ele o manual responde tudo (24/24) e recusa 6 de 14. É a troca entre
  responder e recusar, e o fator escolhe um ponto dela.
- **Coringa e IDF dos símbolos não movem nada no dev.** O dev não tem caso que os
  exercite. Ou a reserva tem, ou os comentários que prometem efeito precisam
  dizer que ele não foi medido.
- Primeira rodada errada, registrada: desligar o vocabulário com `null` trocava
  a fórmula da confiança inteira e dava recusa 1/14, o que parecia "o vocabulário
  segura a recusa". A revisão pegou; a linha passou a usar vocabulário vazio.

## 2. Robustez a ruído de ASR sintético (`npm run robustez`)

**Isto mede sensibilidade a uma classe de perturbação sintética, não desempenho
com ASR real.** Regras genéricas do português falado em três níveis cumulativos,
fixadas em git (4069ca0, 01h40) antes da primeira medida (01h45). 5 sementes por
nível; média e faixa entre sementes. Recuperação nas 22 perguntas do manual do
dev com página canônica (uma pergunta vale 4,5 pontos).

A perturbação **inclui** grafia errada de caractere e substituição por palavra
real concentrada em palavra curta (`mais` e `mas`, `sem` e `cem`, `oleo` e
`olho`), e **não cobre** substituição de palavra de conteúdo ao longo do
enunciado ("precisão" por "pressão") nem erro de fronteira de palavra, que são o
grosso do erro de ASR real. Nem "só corrupção de caractere" nem "mede ASR".

Top-5 da página canônica:

| Método | limpo | leve | médio | pesado |
|---|---|---|---|---|
| lexical | 63,6 | 58,2 (54,5 a 63,6) | 55,5 (50 a 59,1) | 36,4 (31,8 a 40,9) |
| lexical + vocabulário | 81,8 | 78,2 (72,7 a 81,8) | 74,5 (68,2 a 77,3) | 46,4 (31,8 a 50) |
| vetorial | 68,2 | 61,8 (54,5 a 68,2) | 59,1 (54,5 a 63,6) | 42,7 (36,4 a 50) |
| híbrido | 90,9 | 88,2 (86,4 a 90,9) | 82,7 (77,3 a 86,4) | 58,2 (40,9 a 72,7) |

Ponta a ponta (configuração do `avaliar`, lexical sem LLM):

| Métrica | n | limpo | leve | médio | pesado |
|---|---|---|---|---|---|
| roteamento | 62 | 82,3 | 81,6 | 81 | 66,1 |
| roteamento, manual | 24 | 70,8 | 64,2 | 62,5 | 23,3 |
| identificação do símbolo | 20 | 95 | 88 | 83 | 52 |
| roteamento, símbolos | 20 | 100 | 100 | 100 | 96 |
| página exata, fixa | 42 | 76,2 | 70 | 66,2 | 38,1 |

Hipóteses registradas:

- **H1 (vetorial empata ou passa lexical+vocabulário no pesado): inconclusiva
  com 5 sementes; com 30, empate (ver "Revisão da tarde").** Com 5, no pesado
  o vocabulário fica 3,7 pontos acima na média, menos de uma pergunta em 22, com faixas sobrepostas (o vocabulário vence 3 sementes,
  empata 1, perde 1). O vocabulário perde mais do limpo ao pesado (35 contra 26
  pontos), então a tendência é a da hipótese, mas a inversão não aparece.
- **H2 (híbrido o mais robusto): confirmada em nível absoluto.** Maior top-5 em
  todos os níveis e vence as 5 sementes no pesado. Não tem a menor perda; essa
  parte não se sustenta.
- **H3 (identificação cai mais que o roteamento de símbolos): confirmada**, 95 a
  52 contra 100 a 96, com a ressalva de que o roteamento parte do teto.
- **O roteamento do manual é o ponto frágil**: 71 para 23 no pesado. A cobertura
  cai com o ruído e o domínio passa a recusar perguntas legítimas. Por isso a
  recusa "sobe" (79 para 87): não é melhora.

Ressalvas que vão junto da tabela:

- No nível médio, 62 das 71 trocas da tabela fonética caem em `luz`, `oleo` e
  `painel`, exemplos do próprio plano e termos do domínio. A leitura original
  ("isso pesa contra o vocabulário") estava errada; ver "Revisão da tarde".
- Bug achado depois da primeira medida: o sorteio não incluía o texto da
  pergunta, e cada semente dava a mesma muleta às 62 perguntas. Corrigido num
  commit próprio (d682130) que muda só a chave do sorteio; nenhuma regra,
  tabela, probabilidade ou semente. A correção virou H1 contra a hipótese
  (na rodada com bug o vetorial passava, 47,3 contra 32,7). As duas rodadas
  estão publicadas no relatório da tarefa.
- O gabarito não tem acento; o código de ruído trata as duas formas, mas só a
  sem acento foi exercida. Para a busca isso não importa: o tokenizador e o
  expansor do vocabulário tiram o acento antes de comparar.

### Revisão da tarde (26/10/2026)

Três leituras acima foram conferidas de novo contra os dados.

**O ruído não tocou a comparação da H1.** As trocas da tabela caem em 18 das 20
perguntas de símbolos e em 1 das 22 de recuperação; as chaves do vocabulário
com essas palavras (`luz alta`, `oleo do motor`) não aparecem em pergunta
nenhuma. A ressalva "pesa contra o vocabulário" não se sustenta.

**A H3 não está confundida por dose.** Ela compara duas métricas nas mesmas 20
perguntas com o mesmo texto ruidoso, então a dose é a mesma dos dois lados. A
dose difere entre grupos, e isso vale para comparações entre domínios: em trocas
por pergunta (30 sementes), símbolos 1,09 contra manual 0,47 no médio e 2,08
contra 1,42 no pesado. Em fração de termos perdidos depois do tokenizador, o
pesado inverte: manual 43% contra símbolos 39%, porque a pergunta de manual é
mais curta (3,1 termos contra 5,3). A frase "o roteamento do manual é o ponto
frágil" compara grupos e precisa dessa ressalva; no pesado o manual não recebeu
menos ruído.

**30 sementes** (`npm run robustez -- --sementes 30`, sementes 1 a 30, as 5
originais contidas; a rodada de 5 foi refeita antes e reproduziu a tabela acima
exatamente). Diferença pareada por semente, top-5, IC 95% pela t com 29 graus:

| Comparação | leve | médio | pesado |
|---|---|---|---|
| vocabulário menos vetorial | +16,1 [13,6; 18,5] | +13,6 [11,0; 16,2] | **-0,3 [-4,6; 3,9]** |
| híbrido menos vocabulário | +12,1 [10,5; 13,7] | +10,5 [8,6; 12,4] | +14,1 [11,3; 16,9] |

- **H1: empate no pesado.** A vantagem do vocabulário sobre o vetorial, de 16
  pontos no leve e 14 no médio, some no pesado: -0,3, com intervalo dentro de
  uma pergunta (4,5 pontos) para cada lado; vence 12, empata 7, perde 11. A
  hipótese dizia "empata ou passa", e o empate é o que aparece. A inversão não
  aparece. Intervalo que contém zero não prova equivalência; o que ele diz é que
  a diferença, se existir, é menor que uma pergunta em 22.
- **H2: híbrido acima do vocabulário em todos os níveis**, 29 ou 30 sementes de
  30 em cada um.
- **H3: confirmada de forma pareada.** A queda da identificação menos a queda do
  roteamento de símbolos é positiva em 25 de 30 sementes no leve e em 30 de 30
  no médio e no pesado (média 36 pontos no pesado). A ressalva que fica é outra:
  a tabela fonética troca justamente palavras de aparência (`luz`, `painel`), das
  quais a identificação depende; com ASR real a mistura de trocas será outra.
- Pesado com 30 sementes, ponta a ponta: roteamento do manual 23,1 (8,3 a 37,5),
  identificação 53,2 (35 a 65), página exata fixa 35,4 (26,2 a 47,6).

## 3. Pré-julgamento das cinco classes

- **Rodada**: os dois juízes deram veredito às 62, nenhum fora das cinco classes,
  nenhum cortado por limite de tokens, nenhum erro.
- **Concordância entre os juízes, A x B**: kappa **0,795**, concordância 85,5%,
  **9 discordâncias** em 62. Kappa acima de 0,6 é concordância substancial; os
  dois métodos diferentes chegam quase sempre ao mesmo lugar.
- O que falta é o número que importa: **Leo x A e Leo x B**, que só sai depois
  do seu julgamento.

- **Respostas congeladas**: 62 do dev, `openai/gpt-oss-20b` em `low` na Groq,
  commit 760d418, nenhuma com erro ou vazia, arquivo
  `servidor/dados/julgamento/respostas-dev-2026-10-26-054922.json` (commitado).
- **Juízes**: A `openai/gpt-oss-120b` (rubrica em 4 itens e tabela de decisão),
  B `qwen/qwen3.8-27b` em preview (extrai as afirmações e confere cada uma contra
  trechos e referência). Mesmas definições de classe, palavra por palavra, as da
  seção 10.2. Os rótulos estão em `servidor/dados/julgamento/lacrado/`, fora do
  git. **Não abra antes de julgar.**
- Correção feita antes de rodar: a primeira versão dos prompts marcava como
  `incorreta` qualquer número fora dos trechos, o que contradiz a 10.2 (acerto
  sem fonte é `correta_sem_fundamento`). Corrigido e travado por teste; o hash do
  prompt fica no arquivo.
- **Decidido em 26/10, à tarde**: Leo x A é o número principal e B é apoio, sem
  terceiro juiz (o `allam-2-7b` foi treinado para árabe e inglês). A ressalva
  de família vai escrita: A (`gpt-oss-120b`) é da família do gerador
  (`gpt-oss-20b`). O viés de família se mede pela direção: a `concordancia`
  imprime, depois do seu julgamento, quantas vezes cada juiz ficou acima ou
  abaixo de você, com teste do sinal (b2dc455).
- **As congeladas são uma amostra, não "a resposta do sistema".** As 21
  respostas roteadas ao manual passaram pelo LLM com temperatura 0,2 e limite
  de 400 tokens, os padrões de `responder()` no commit 760d418; as de símbolos
  e as recusas não passam pelo LLM e são determinísticas. Os valores foram
  gravados depois no arquivo (`llm.temperatura`, `llm.max_tokens`), e o
  congelador passou a gravá-los sempre. **Não regenerar**: os rótulos lacrados e
  o seu julgamento valem para este texto. A redação não pode dizer "as respostas
  do sistema foram julgadas X%"; o julgamento caracteriza um sorteio. Depois do
  seu julgamento: 5 perguntas do manual, 5 gerações cada a 0,2, para ver se a
  classe muda, o que dá um limite para a dependência do sorteio. Medidas novas
  saem a temperatura 0, sabendo que nem assim a Groq garante saída idêntica.

## 4. Depois da revisão da tarde

- **Curva de operação** (`npm run curva`, 661f574): constante de massa contra
  limiar no dev. O ponto atual (7; 0,15) dá manual 17/24 e recusa 11/14, uma
  pergunta abaixo da fronteira, e três pares bem diferentes caem no mesmo ponto
  da fronteira. As duas constantes são substituíveis. Nada foi reajustado: uma
  pergunta no dev não justifica, e a escolha só se refaz na reserva.
- **ADR 12** (b88789f): "não entendi" contra "não está no manual" pela
  `confianca_asr`, ramo desligado até haver áudio. A metade lexical (distância de
  edição até o léxico do sistema, regras commitadas antes em 210fc54) foi
  **reprovada**: 8 de 11 perguntas fora de escopo limpas marcadas como mal
  ouvidas, 73% de alarme falso. A detecção de 99,8% a 100% no ruído é circular e
  não conta.
- **Limiar reescolhido do dev** (plano 8b8d37f, registrado antes de medir): o
  0,15 saiu das 90 perguntas, com a reserva dentro. Com w = 10, o padrão passou
  a 0,275: manual 8/24, recusa 14/14, página fixa 26/42 (antes 17/24, 11/14,
  32/42). O limiar por classe parou na regra de parada (1 fora de escopo na
  classe com alerta, mínimo 2).
- **Híbrido e recusa convivem** (b90d5fb): a confiança lê o BM25 do vencedor por
  nome. No ponto (7; 0,15), híbrido 16/24 e 11/14 contra 17/24 e 11/14 da
  lexical, página fixa 30/42 contra 32/42: sem LLM ele não cita melhor.

## Para você

1. **Julgar as 62 às cegas.** Suba o console no modo congelado:
   `RESPOSTAS_CONGELADAS=dados/julgamento/respostas-dev-2026-10-26-054922.json npm start`
   (de `servidor/`). Ele mostra o texto congelado e os trechos que os juízes
   viram, sem a sugestão mecânica, e grava em
   `dados/julgamento/julgamentos-respostas-dev-2026-10-26-054922.json`. Se não
   der para as 62, sorteie antes de olhar qualquer coisa:
   `node ferramentas/concordancia.mjs --congelado <arquivo> --amostra 25 --semente 1`.
   Depois: `node ferramentas/concordancia.mjs --congelado <arquivo>` dá Leo x A,
   Leo x B e a lista de discordâncias.
2. **Vocabulário x partição.** No git, `dados/vocabulario.json` e a partição
   dev/reserva entram no mesmo commit (9525f9e). O vocabulário foi escrito antes
   de ver as perguntas da reserva? Se sim, "a reserva pontuou mais alto que o
   dev" defende o vocabulário; se não, essa defesa não vale e o capítulo precisa
   dizer como ele foi escrito.
3. **Marco da reserva.** Quando quiser abrir: congelar com
   `LLM_PROVEDOR=groq node --env-file=.env ferramentas/congelar-respostas.mjs reserva --marco --pausa-ms 15000`,
   e rodar ablação e robustez na reserva exigiria liberar as duas ferramentas,
   que hoje recusam.
4. **NOTAS.md** (não mexi no ramo): a linha 133 ("o que ainda não foi medido")
   e o mapa de código da linha 159 ficaram para trás; faltam `montagem.js` e as
   ferramentas novas.
5. **Critério dos juízes**: confira se concorda com a regra de que fato fora
   dos trechos, mas igual à referência, é `correta_sem_fundamento`.

## O que não rodou ou falhou

- A reserva, de propósito.
- O ponta a ponta da robustez com o híbrido ligado: ficou lexical, a mesma
  linha de base da ablação.
- Melhor limiar por linha da ablação: não se escolhe limiar por configuração no
  dev.
- Ficaram para depois, achados menores da revisão final: os leitores de CSV e
  as checagens de argumento repetidos entre ferramentas, e uma palavra em
  caixa alta numa mensagem de commit (d682130).
