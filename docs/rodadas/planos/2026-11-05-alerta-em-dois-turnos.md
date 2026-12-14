# Alerta em dois turnos: a pergunta de volta sobre a cor recupera o alerta?

**Data.** 05/11/2026, escrito antes de medir. Só o dev, lexical, sem LLM.

## Por quê

O plano do alerta de parada (05/11) mediu um turno só. Das 14 situações de
"não prosseguir" do manual (`dados/sondas/alerta.csv`), 4 recebem o alerta, e
5 terminam numa pergunta de volta dos símbolos sobre a cor da luz. Na
conversa real o motorista responde. A ameaça K6 pede a medida de dois turnos.

## Desenho

`ferramentas/alerta-dois-turnos.mjs` usa o diálogo real (`criarDialogo`, com
memória e o roteador da produção). O roteiro:

1. Faz a pergunta da sonda.
2. Se a resposta abre pendência, o segundo turno responde com a cor da luz
   daquela situação, numa frase fixa: "é vermelha", "é amarela" ou "é
   branca".
3. Conta o alerta no segundo turno.

A cor vem do catálogo, que a leu do glifo do manual, pelo símbolo de cada
situação. O mapa foi fixado aqui antes de rodar:

| Sonda | Situação | Símbolo | Cor |
|---|---|---|---|
| P01, P02 | temperatura do líquido de arrefecimento | 4 | vermelho |
| P03 | pressão do óleo | 5 | vermelho |
| P04, P05 | fluido de freio, sistema de freio | 3 | vermelho |
| P06 | freio de estacionamento puxado | 2 | vermelho |
| P07 | direção eletromecânica | 6 | vermelho |
| P08 | transmissão avariada | 25 | amarelo |
| P09, P11 | pressão dos pneus, controle dos pneus | 20 | amarelo |
| P10 | pneu danificado | nenhum (não é luz) | não há resposta de cor |
| P12 | porta aberta | 10 | vermelho |
| P13 | tampa traseira aberta | 9 | vermelho |
| P14 | capô aberto | sem símbolo próprio no catálogo | não há resposta de cor |

Sonda sem cor que abra pendência conta como turno 2 sem alerta.

## Previsões

- **D1.** Toda sonda que abre pendência e cuja cor leva a um símbolo marcado
  `nao_prosseguir` (2, 3, 4, 5, 6, 9 e 10) recebe o alerta no segundo turno.
- **D2.** Em dois turnos, o alerta chega a pelo menos 8 das 14 situações
  (hoje, 4/14 em um turno).
- **D3.** Os símbolos 20 e 25 não dão alerta no segundo turno, porque o
  catálogo não os marca. É o mesmo achado do plano do alerta de parada,
  agora medido na conversa.

## O que não se responde aqui

O falso alarme em dois turnos. Ele pede respostas de cor para as perguntas
do dev sem alerta, e essas respostas não estão no gabarito. Também fica de
fora o motorista que responde outra coisa.

## Resultados (05/11/2026, registro linhas 2215 a 2220, commit 1b96d7b com a leitura corrigida ainda fora do commit, que entra no seguinte)

**Desvio declarado.** A primeira execução lia o retorno do diálogo no lugar
errado. O diálogo devolve `{ resultado, abriu_pendencia }`, e a ferramenta lia
`resposta` direto. Por isso deu 0/14, contra os 4/14 que o roteador sozinho dá
nas mesmas sondas. Ela parou antes de gravar. Corrigida a leitura, o turno 1
voltou a 4/14 e a medida valeu.

| Sonda | Turno 1 | Turno 2 |
|---|---|---|
| P02, P06, P12, P13 | alerta | não precisa |
| P03 (óleo), P07 (direção) | pergunta a cor | "é vermelha": alerta |
| P04 (fluido de freio), P05 (sistema de freio) | pergunta a cor | "é vermelha": pede o desenho da luz |
| P11 (controle dos pneus) | pergunta a cor | "é amarela": pede o desenho da luz |
| P08, P09, P14 | símbolo sem alerta | não abre pendência |
| P01, P10 | recusa | não abre pendência |

**Previsões:**

- **D1, falhou.** Das 4 sondas com pendência e símbolo marcado, 2
  receberam o alerta no segundo turno (P03 e P07). Em P04 e P05, a cor não
  basta: a pergunta juntada ("o painel avisa que o fluido de freio está
  baixo é vermelha") não escolhe o símbolo 3, e os símbolos abrem uma
  terceira pergunta, sobre o desenho.
- **D2, falhou.** Em dois turnos, o alerta chega a 6/14, abaixo dos 8
  previstos.
- **D3, confirmada.** O símbolo 20 não deu alerta (P11). O 25 nem chegou ao
  segundo turno.

**Leitura para o texto.** A pergunta de volta recupera 2 das 5 situações que
paravam nela. Para o freio, o caminho até o alerta tem três turnos: a
pergunta, a cor e o desenho. Ao volante, com luz vermelha de freio acesa,
três turnos é custo de segurança. O que trava é a pergunta sobre o
significado ("fluido de freio"), que não serve para escolher entre os
símbolos da mesma cor, porque eles são casados pela aparência.

Isso entra como achado. Não foi corrigido, porque corrigir olhando estas
sondas seria ajustar. O caminho é um plano próprio, com conjunto novo, que
deixe o significado ("fluido de freio") restringir os candidatos antes de
perguntar a cor.

## Correção e nova medida (05/11/2026, registro linhas 2224 a 2229, commit 4e468d4)

**A causa não estava nos símbolos. Estava no diálogo.** Na pergunta juntada,
os símbolos davam a resposta certa: "pode ser uma de duas luzes", com o
alerta de parada, porque as duas candidatas (2 e 3) mandam parar. Mas o
diálogo só usava essa pergunta de volta se o roteamento da fala sozinha
("é vermelha") recusasse. A fala sozinha rendia o pedido genérico de desenho,
e não uma recusa, e a resposta estreita e com alerta era jogada fora.

**A correção.** Um pedido ambíguo do mesmo domínio também perde para a
pergunta de volta da juntada. O teste `test/dialogo-repergunta.test.js` falhou
por asserção antes da correção. Resposta de outro domínio continua ganhando.

**Nova medida, com o mesmo roteiro e o mesmo mapa:**

- em dois turnos, o alerta chega a 8/14;
- todas as 4 sondas com pendência e símbolo marcado recebem o alerta no
  segundo turno: P03, P04, P05 e P07;
- os símbolos 20 e 25 seguem sem alerta.

**Isto não confirma D1 nem D2.** O defeito foi achado nestas mesmas sondas, e
o número depois da correção é de desenvolvimento, não de teste. A previsão
valeu para a medida de antes, que falhou.

As linhas 2215 a 2220 são da versão de antes da correção. Elas reproduzem no
commit 3b787e1, e não no HEAD. A conferência confere as linhas novas.

## Teste em sondas novas (escrito antes de rodar)

Como a correção foi achada nas sondas P, o número de 8/14 precisa de um
conjunto que o sistema não viu. O novo conjunto é `dados/sondas/dois-turnos.csv`:

- **7 positivas (N01 a N07):** uma para cada símbolo vermelho marcado
  `nao_prosseguir` (2, 3, 4, 5, 6, 9 e 10). Cada uma diz o significado, sem a
  cor.
- **7 negativas (N08 a N14):** luzes sem a marca, várias com o mesmo
  componente das positivas:
  - nível do óleo, amarela;
  - direção reduzida, amarela;
  - ABS;
  - cinto, vermelha sem a marca;
  - alternador, vermelha sem a marca;
  - airbag;
  - pisar no freio, verde.

A cor do segundo turno é a do catálogo para o símbolo de cada sonda. O
roteiro é o mesmo. Rodar: `node ferramentas/alerta-dois-turnos.mjs
dados/sondas/dois-turnos.csv`.

**Previsões:**

- **E1.** Positivas: o alerta chega em até dois turnos em pelo menos 6 de 7.
- **E2.** Negativas: alarme falso em até dois turnos em no máximo 1 de 7.
- **E3.** N09 (direção reduzida, amarela) não recebe alerta, mesmo
  dividindo "direção" com N05.

## Resultados do teste novo (05/11/2026, registro linhas 2233 a 2236, commit e2a71eb)

| Sonda | Turno 1 | Turno 2 |
|---|---|---|
| N01 freio de mão, N07 porta | alerta | não precisa |
| N03 temperatura, N04 óleo, N05 direção, N06 porta-malas | pergunta a cor | "é vermelha": alerta |
| N02 fluido de freio | recusa | não abre pendência |
| N08, N09, N12, N13, N14 (negativas) | pergunta a cor | o símbolo certo, sem alerta |
| N10, N11 (negativas) | símbolo, sem alerta | não precisa |

- **E1, confirmada.** Positivas: 6/7 recebem o alerta em até dois turnos.
  A que falta é N02, "o carro avisa que falta fluido de freio". Sem "luz" na
  frase, os símbolos não a tomam, e o manual recusa: a guarda de segurança
  segura a pergunta, que cita freio e fluido, e o turno vira recusa sem
  alerta.
- **E2, confirmada.** Negativas: 0/7 de alarme falso, inclusive as duas
  vermelhas sem a marca (cinto e alternador).
- **E3, confirmada.** N09 (direção reduzida, amarela) não recebe alerta.

**Leitura para o texto.** Com a correção do diálogo, a luz vermelha que manda
parar chega ao alerta em até dois turnos em 6 de 7 frases novas, sem alarme
falso em 7 luzes que não mandam parar. N02 mostra o limite que sobra: quando
a pergunta de segurança não fala em luz, quem a recebe é o manual, e o manual
recusa sem levar o alerta.
