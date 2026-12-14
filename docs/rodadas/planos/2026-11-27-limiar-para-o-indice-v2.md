# Limiar para o índice v2

Escrito em 27/11/2026, antes de rodar a curva com o índice v2.

## Por que

O índice v2 (`2026-11-27-reextracao-do-manual.md`) melhorou o texto e a
resposta extrativa e não virou padrão porque, com o limiar 0,275, a recusa no
dev caiu de 14 para 13 em 14. O 0,275 foi escolhido em 26/10 sobre o texto
antigo. A comparação justa é cada índice no limiar escolhido para ele, pela
mesma regra.

## A regra, a mesma de 26/10

`2026-10-26-limiar-por-classe.md`: custo com w = 10 (responder pergunta fora de
escopo custa dez vezes recusar pergunta de manual), constante de massa 7, menor
custo na curva do dev. Em empate de custo, o limiar mais alto, que recusa mais.

`INDICE=indice-v2.json npm run curva`. A ferramenta lia `dados/indice.json`
fixo; passa a ler o índice escolhido por `INDICE`, sem mudar o padrão.

Constante de massa, vocabulário e regras da extrativa não mudam.

## O que se mede depois, no limiar escolhido (chame-se L2)

Com `INDICE=indice-v2.json LIMIAR_CONFIANCA=L2`:

1. dev (`ferramentas/marco-da-reserva.mjs`, sem `--marco`);
2. resposta extrativa no dev (`ferramentas/medida-extrativa.mjs`);
3. sondas genéricas sem LLM (`ferramentas/sondas-genericas.mjs`), que não
   entram na escolha do limiar e servem de conferência fora da amostra.

## Previsões, antes da medida

- **L1.** O menor custo do v2 fica num limiar acima de 0,275, entre 0,30 e
  0,45.
- **L2.** O menor custo do v2 é de no máximo 17, o do índice antigo no ponto
  atual.
- **L3.** Em L2 o dev tem recusa 14/14 e pelo menos 8 de 24 perguntas de
  manual respondidas.
- **L4.** Em L2 as sondas têm 8/8 fora de escopo recusadas e de 2 a 6
  perguntas de manual respondidas.
- **L5.** Em L2 a extrativa mantém cobertura mediana de pelo menos 0,300.

## Regra de decisão, fixada antes

O par (índice v2, L2) vira o padrão do servidor se, no dev: recusa 14/14,
roteamento de pelo menos 45/62, página exata de pelo menos 26/44, falso alarme
de no máximo 1/54; e, nas sondas, 8/8 fora de escopo recusadas. É a mesma
regra do plano da reextração. Basta uma condição falhar para o padrão
continuar o de antes.

Se virar padrão, vale o que o plano da reextração já fixou: medidas antigas
conferidas com o índice antigo, e a reserva só em segundo marco, com plano
próprio.

## Ameaças, declaradas antes

- O limiar é escolhido e avaliado no mesmo dev, como foi o de 26/10. O que se
  compara é ajuste contra ajuste. A conferência fora da amostra são as sondas,
  que têm só 8 perguntas fora de escopo.
- Com 14 perguntas fora de escopo no dev, uma pergunta move a recusa em 7
  pontos percentuais.
- O limiar 0,10 usado com modelo local não é recalibrado aqui: a S40
  respondida no v2 continua sendo um risco daquele modo.

## Resultado (27/11)

Curva do dev com o índice v2, linha da constante 7 (linhas 3013 a 3057 do
registro; arquivo `dados/curva/curva-2026-11-27-085651.csv`, fora do git):

| Limiar | Manual roteado | Recusa | Roteamento | Custo com w = 10 |
|---|---|---|---|---|
| 0,25 | 12/24 | 12/14 | 47/62 | 33 |
| **0,275** | 9/24 | 13/14 | 45/62 | **26** |
| 0,30 | 7/24 | 13/14 | 43/62 | 28 |
| 0,35 | 4/24 | 13/14 | 40/62 | 31 |
| 0,40 | 3/24 | 13/14 | 39/62 | 32 |

**O limiar de menor custo do v2 é o mesmo 0,275** (linhas 3040 a 3042). Subir
o limiar não devolve a recusa: a pergunta que escapa (G076, "que horas são")
tem confiança 0,403, acima de toda a grade, e até lá o manual roteado cai de 9
para 3. As medidas previstas "no limiar escolhido" são, portanto, as que a
rodada da reextração já fez.

**Previsões.** L1 refutada (o mínimo não fica acima de 0,275). L2 refutada
(custo 26, contra 17 do índice antigo no mesmo ponto). L3 refutada (recusa
13/14). L4 confirmada pelas medidas da rodada anterior (sondas: 8/8 e 3
respondidas). L5 confirmada (cobertura 0,400).

**Decisão: o padrão continua o índice antigo.** Pela regra, falha a recusa.

**O que isso diz.**

1. O limiar não é o que separa os dois índices. O que separa é uma pergunta
   em 14: no texto limpo existe uma frase sobre "horas" que casa bem com "que
   horas são", e no texto antigo ela estava partida entre colunas.
2. O critério de custo, que pesa dez vezes a pergunta fora de escopo
   respondida, prefere o índice antigo (17 contra 26). O ruído do texto antigo
   funcionava, sem ter sido projetado, como freio para perguntas vagas.
3. Fora da linha da constante 7 a curva tem pontos de custo 22 sem nenhuma
   pergunta fora de escopo respondida (constante 15 com limiar 0,30, por
   exemplo), ainda acima dos 17 do índice antigo, e com 22 perguntas legítimas
   roteadas errado. Mudar a constante não estava neste plano e não foi feito.
4. Onde a resposta sai, ela sai melhor com o v2 (extrativa 0,400 contra
   0,250, página do gabarito em 8 de 9). O ganho é de qualidade do que se
   fala, não de quantas perguntas se respondem.
5. A separação entre pergunta de manual e pergunta fora de escopo por BM25 e
   cobertura chegou ao limite com este dado: melhorar o texto move as duas
   classes juntas. Um classificador de escopo que não dependa do casamento de
   palavras fica como trabalho futuro.

Limite: tudo isso é dev, com 14 perguntas fora de escopo. Uma pergunta decide.
