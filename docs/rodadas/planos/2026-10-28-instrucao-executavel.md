# Rodada 3: instrução executável

Escrito em 28/10/2026 (Natal), antes de qualquer código ou medida.

## Por que

O parecer do Leo nas 62 do console, em notas, pede outra coisa que as rodadas
1 e 2 não mediam: a resposta tem que deixar qualquer pessoa **fazer** a coisa.
"Faltou o principal, ensinar como trocar o pneu" (G038); "não diga nada de
figura, o usuário não está vendo o manual" (G032); "descreva como é o símbolo,
o usuário estará apenas escutando" (G046); "tem a resposta no manual e você
não usou" (G037, G040, G047, G052, G061, G065).

A rodada 2 tirou um suspeito: soltar o limite de duas frases (S2) não reduziu a
incompletude (5 para 8). Ficam dois:

1. **O prompt não pede instrução.** A regra 4 pede frases curtas e proíbe
   lista; nada diz "em ordem", "o que fazer primeiro" ou "onde, e como chegar
   lá".
2. **A busca corta o procedimento.** A troca de roda ocupa as páginas 219 a
   223, cerca de 8 trechos; o modelo recebe 4, nem sempre em sequência, e não
   diz o que não leu.

15 das 24 perguntas de manual do dev são de "como" ou "onde": G032 G034 G037
G038 G040 G041 G043 G044 G046 G050 G052 G053 G061 G064 G065.

## Braços

Todos com gpt-oss-20b, raciocínio low, temperatura 0, busca lexical, limiar
0,10, as 62 do dev congeladas (as 24 julgadas):

- **S1**: o de produção, já congelado na rodada 2
  (`respostas-dev-lexical-010-s1.json`). Não se recongela.
- **S3**: S1 com a regra 4 trocada por `PROMPT_RESPOSTA=instrucao`:
  - "como faço": os passos em ordem, falados ("primeiro", "depois", "por
    fim"), o cuidado de segurança que os trechos trazem antes do primeiro
    passo, até 4 passos; procedimento maior termina com "quer que eu continue?";
  - "onde fica": o lugar e como chegar até ele;
  - nunca citar figura, seta ou ilustração; símbolo se descreve em palavras;
  - palavra técnica só com explicação curta.
- **S4**: S3 com a busca trazendo os **vizinhos** do primeiro achado: o trecho
  anterior e o seguinte na ordem do índice (mesma seção do PDF), no lugar dos
  dois últimos achados. Mesmo número de trechos (4), para a diferença ser de
  quais trechos e não de quantos.

O "quer que eu continue?" só se mede aqui como frase final. O segundo turno
(continuar de onde parou, pela memória de sessão) é produto e vem depois da
medida, se S3 ou S4 forem adotados.

## Medidas

1. **Juiz a5** (cinco desfechos, o mesmo da rodada 2) nas 24.
2. **Juiz de execução** (novo, gpt-oss-120b, lacrado), só nas 15 de "como" e
   "onde": "uma pessoa leiga, só ouvindo esta resposta, conseguiria fazer a
   ação ou achar a peça no carro? sim ou não". Rubrica: lugar ou passos
   presentes, em ordem, sem depender de ver figura, sem termo sem explicação.
   Recusa conta "não".
3. **Determinísticas**, sem juiz: respostas que citam figura ("fig", "figura",
   "seta", "ilustração") nas 24; palavras por resposta (mediana), como proxy do
   custo de fala.

## Previsões e leituras, fixadas agora

1. **S1 x S3**: executável sobe (a previsão é +3 ou mais nas 15); citação de
   figura vai a 0; incorreta não sobe mais que 1. Se incorreta subir 2 ou
   mais, o prompt troca utilidade por erro e S3 não vai para o produto
   sozinho.
2. **S3 x S4**: executável sobe nas de procedimento longo (G038, G040, G050),
   e incompleta cai. Se S4 não mudar nada, o corte de trechos não é a causa e
   a busca fica como está.
3. **Palavras**: S3 e S4 falam mais que S1. A previsão é mediana até 2 vezes a
   de S1; acima disso o custo de latência entra na decisão antes de virar
   padrão.

Teste do sinal pareado, com a mesma ressalva de n pequeno das rodadas
anteriores. O Leo não rejulga: o parecer dele (as notas) é a origem das
hipóteses, e a medida é pelos juízes, provisória e assumida assim.

## Fora desta rodada

Ajuste fino do modelo (a frente de treinamento escolhida pelo Leo) usa o que
esta rodada produzir como referência de estilo; não entra aqui.

## Resultado (29/10, madrugada), juízes a5 e x, provisório

| braço | correta | incompleta | incorreta | desvio | recusa | executável (15) | cita figura (24) | palavras, mediana |
|---|---|---|---|---|---|---|---|---|
| S1 produção | 9 | 5 | 6 | 3 | 1 | 12 | 0 | 24 |
| S3 instrução | 10 | 5 | 5 | 2 | 2 | 13 | 1 | 43 |
| S4 instrução + vizinhos | 10 | 7 | 3 | 2 | 2 | 12 | 1 | 45,5 |

Contra as previsões:

1. **S1 x S3.** Executável subiu 1 (12 para 13); a previsão era +3 ou
   mais: **não confirmada**. O teto explica parte: o juiz de execução já
   dava 12 de 15 a S1, e +3 exigia 15 de 15. Previsão mal calibrada, dito
   como foi. Citação de figura foi de 0 para 1 (previsão: 0): **não
   confirmada**; G064 diz "no sentido da seta", a regra 8 falhou uma vez.
   Incorreta não subiu (6 para 5): confirmada. Pareado, nada se distingue
   do ruído (todos os p = 1).
2. **S3 x S4.** Incompleta **subiu** de 5 para 7 em vez de cair: **não
   confirmada**. Executável 13 para 12. Incorreta caiu de 5 para 3, o menor
   número de todas as rodadas (B tinha 11), mas pareado 4 contra 2 (p =
   0,69). Os vizinhos não resolvem a incompletude.
3. **Palavras.** S3 e S4 falam 1,8 e 1,9 vezes S1: dentro do limite de 2
   vezes, confirmada.

**O que os números não mostram, e os textos mostram.** Em G037 (macaco), S3
e S4 passam a dizer o lugar e como chegar ("levante o revestimento do
compartimento de bagagem, retire a roda de emergência"), que é o pedido do
Leo. Em G038 (pneu), S3 e S4 dão quatro passos em ordem e perguntam "Quer que
eu continue?", mas os quatro passos são só a preparação (parar, freio, P,
desligar): a troca da roda fica toda depois da pergunta, e o sistema **não
sabe continuar**. Para o juiz e para o motorista, a resposta para antes do
essencial. A rodada mostra que o limite de quatro passos sem continuação é
pior que a promessa dela.

**Decisão.** A regra de instrução (S3) vai para o produto **junto com a
continuação**: "sim" depois de "Quer que eu continue?" pede os passos
seguintes da mesma pergunta, pela pendência da memória de sessão que o
domínio de símbolos já usa. Sem a continuação, S3 não vai. Os vizinhos (S4)
ficam desligados: não reduziram incompletude nem aumentaram execução, e o
ganho em incorreta não se distingue do ruído. A continuação se mede numa
rodada própria, de dois turnos, com o juiz de execução sobre a resposta
somada.

## Rodada 3b: a continuação, escrita antes de medir (29/10)

Braço **S3C**: S3 (mesma regra, mesma busca, mesmo modelo) nas 15 de ação,
pelo diálogo de verdade (`criarDialogo` com memória de sessão). Quando a fala
termina em "Quer que eu continue?", o motorista diz "sim", até duas vezes. O
juiz de execução julga o texto somado das falas.

Previsões:

1. S3C com executável 14 ou 15 de 15 (S3 de um turno: 13).
2. G038 (troca de pneu) executável em S3C, com os passos de soltar os
   parafusos e posicionar o macaco ditos em alguma das falas.
3. Nenhuma continuação repete os passos da fala anterior (conferido no
   texto, sem juiz: frase igual em duas falas conta repetição).

Se 1 falhar, a regra de instrução continua fora do produto.

## Resultado da rodada 3b (29/10, madrugada), juiz x, provisório

S3C congelado em `servidor/dados/julgamento/t1/respostas-dev-lexical-010-s3c.json`
(gpt-oss-20b, temperatura 0, limiar 0,10, busca lexical); juiz x lacrado em
`dados/julgamento/lacrado/juiz-x-respostas-dev-lexical-010-s3c.json`.

| braço | executável (15) | cita figura | frases repetidas | palavras, mediana | com continuação |
|---|---|---|---|---|---|
| S3, um turno | 13 | 1 | (não se aplica) | 43 | 0 |
| S3C, até dois "sim" | 13 | 1 (G064) | 0 | 47 | 4 (G034, G038, G040, G050) |

1. Executável 13 de 15, igual a S3: **não confirmada**.
2. G038: o juiz x diz executável, mas **nenhuma fala cita parafuso nem
   macaco**: **não confirmada**. A segunda fala diz "Procedimento concluído"
   logo depois da preparação, sai numerada ("5. 6. 7.", contra a regra 4) e
   traz "engate a marcha se o carro for automático", que é errado para este
   carro. O juiz x não vê a referência: julga se dá para executar o que foi
   dito, não se o que foi dito basta. Executável não é completa.
3. Nenhuma frase repetida entre falas: confirmada.

**Por que a continuação não salvou G038.** A continuação refaz a mesma
pergunta, então recebe os mesmos quatro trechos, e os quatro não têm a troca
da roda. A busca traz as páginas 206, 219, 215 e 217; o gabarito diz 223.
Conferido sem LLM nas 15 de ação (busca lexical, quatro trechos, página do
gabarito com folga de 1): 10 de 13 com página no gabarito acertam; erram
G038, G050 e G061 (G064 e G065 não têm página no gabarito). A busca híbrida
não foi medida desta vez: o serviço local de embeddings estava desligado.
Em G052 a página certa (96) veio e o modelo recusou mesmo assim: falha de
geração, não de busca.

**Decisão, pela regra escrita antes.** A previsão 1 falhou, então a regra de
instrução **continua fora do produto**; o padrão segue `duas-frases`. A
continuação fica no código, inofensiva: só abre quando a fala termina na
oferta, e `duas-frases` nunca a faz. O que G038 pede não é prompt, é busca:
a próxima rodada, se houver, mede a recuperação das perguntas de
procedimento (híbrida ligada, ou continuação que avança para os trechos
seguintes do manual em vez de repetir os mesmos), e só depois volta ao
prompt.

**Classe de defeito nova, registrada em 29/10.** O "Procedimento concluído"
de G038 vira classe própria, `conclusao_falsa`: afirmar o fim de um
procedimento de segurança que não foi descrito. É pior que recusa e pior que
incompleta, porque o motorista para de procurar o que falta. Definição e
medida em `2026-10-29-recuperacao-por-secao.md`.
