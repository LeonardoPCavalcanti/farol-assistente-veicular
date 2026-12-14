# Rigor estatístico das afirmações

**Data.** 31/10/2026, escrito antes de calcular qualquer intervalo ou teste.

## Por quê

A tabela de afirmações diz de onde cada número vem, mas não o quanto ele
pode estar errado. Com 15, 22 ou 24 perguntas, a diferença entre 13/15 e
11/15 pode ser ruído. A banca vai perguntar isso, e a resposta precisa estar
calculada, com o método declarado antes.

## Métodos, fixados agora

1. **Proporção isolada:** intervalo de Wilson a 95% (z = 1,96). Escolhido
   porque não sai de [0, 1] e não colapsa em 0/n nem n/n, ao contrário do
   intervalo de Wald, e porque é o que a literatura recomenda para n pequeno
   (Brown, Cai e DasGupta, 2001).
2. **Dois braços nas mesmas perguntas:** teste de McNemar **exato**
   (binomial bicaudal sobre os pares discordantes), porque os braços são
   pareados por pergunta e n é pequeno demais para a aproximação qui-quadrado.
   Nível 0,05. Reporta-se b (só o primeiro braço acerta), c (só o segundo),
   e o p.
3. **Tamanho de amostra:** quantas perguntas pareadas seriam necessárias
   para detectar a diferença observada com poder 0,8 a 0,05 bicaudal, pela
   aproximação de Connor (1987) para McNemar, usando as proporções de
   discordância observadas. É estimativa de ordem de grandeza, e se diz isso.
4. **Unidade:** a pergunta. Nenhuma reamostragem dentro da pergunta.

## O que se reanalisa

Só dado que já existe; nenhuma medida nova, nenhum juiz novo, nada da
reserva.

- Rodada 4 da seção, pareada nas 15 de ação: executável (juiz x, S3C contra
  S5), conclusão falsa (juiz c, S3C contra S5), incorreta (juiz a5, S3 contra
  S5). Os vereditos lacrados são lidos pela ferramenta e só saem agregados (b,
  c, p); a classe de cada pergunta não aparece.
- Intervalo de Wilson em toda afirmação `firme` da tabela que é proporção.

## Previsões registradas

- **E1.** Nenhuma das três diferenças da rodada 4 é significativa a 0,05.
  Com 15 pares, McNemar exato só chega a p < 0,05 com pelo menos 6
  discordâncias todas no mesmo sentido, e as diferenças observadas são de 2 a
  3 itens.
- **E2.** O tamanho de amostra para a diferença de executável (2 em 15)
  passa de 100 perguntas pareadas, mais do que o dev inteiro tem de pergunta
  de ação.
- **E3.** O intervalo de Wilson de 3/4 (telemetria roteada) cobre mais da
  metade de [0, 1]: com 4 perguntas, o número não sustenta afirmação de
  acurácia, só de funcionamento.

## Resultado (31/10/2026)

`node ferramentas/rigor-rodada4.mjs`, registro linhas 874 a 885.
Intervalos isolados por `node ferramentas/wilson-do-registro.mjs <linhas>`.

| Comparação | Braço A | Braço B | b | c | p | n para poder 0,8 |
|---|---|---|---|---|---|---|
| executável (juiz x) | S3C 13/15 [62%, 96%] | S5 11/15 [48%, 89%] | 2 | 0 | 0,500 | 57 |
| sem conclusão falsa (juiz c) | S3C 11/15 | S5 14/15 | 0 | 3 | 0,250 | 37 |
| não incorreta (juiz a5) | S3 10/15 | S5 13/15 | 0 | 3 | 0,250 | 37 |

| Previsão | Medido | Situação |
|---|---|---|
| E1, nenhuma significativa | p de 0,25 a 0,50 | confirmada |
| E2, executável pede mais de 100 pares | 57 pares | **falhou** |
| E3, Wilson de 3/4 cobre mais da metade | [30%, 95%], 65 pontos | confirmada |

**Por que E2 falhou.** A previsão estimou de cabeça com discordância
espalhada nos dois sentidos. As duas discordâncias observadas estão no mesmo
sentido (b = 2, c = 0), e a fórmula de Connor premia a discordância
unilateral: com pd = d, o segundo termo da raiz some. A conclusão prática
não muda, 57 é quase quatro vezes as 15 perguntas de ação do dev, mas o
número previsto estava errado e fica escrito assim.

**O que se pode e não se pode dizer.** Dentro de cada comparação a
discordância é unilateral (2 a 0, 0 a 3, 0 a 3), o que é sinal, mas nenhuma
sai do ruído. E as comparações não apontam todas para o mesmo braço: S5 tem
menos conclusão falsa e menos incorreta, S3C tem mais executável. A leitura
honesta é uma troca (a seção deixa a resposta mais cautelosa e menos
acionável), não uma melhora. A redação no TCC é "tendência de troca, não
significativa com 15 perguntas"; a palavra "melhora" sozinha não pode
aparecer.

(Primeira versão deste parágrafo, no commit anterior, dizia que as três
apontavam para o mesmo braço. Estava errado: executável favorece S3C.)

**Zero de n.** Para afirmar "menos de 5% de incorreta" com 0 observadas, o
limite superior de Wilson só fica abaixo de 0,05 a partir de 73 perguntas
(conta em `wilson(0, n)`). O dev tem 62 perguntas no total; 0/58 de roubo
de rota dá limite de 6%, e é assim que se escreve.

## Emenda, 31/10/2026: lexical contra híbrido no modo conectado

Escrita antes de calcular. Os dois congelados do modo conectado (limiar
0,10) respondem as mesmas 62 perguntas, então recusa e atendimento são
pareados por pergunta. A recusa por pergunta sai das marcas do Leo (no git);
o atendimento, do juiz A lacrado, e só sai agregado.

- **E4.** Recusa, 11/14 contra 12/14: não significativa, p = 1,0 (uma
  discordância líquida não chega perto).
- **E5.** Atendimento, 12/24 contra 11/24: não significativo, p de 0,5 a
  1,0. Mais discordâncias que a diferença líquida, porque os dois
  recuperadores trazem trechos diferentes para perguntas diferentes.

Ferramenta: `ferramentas/rigor-conectado.mjs`.

### Resultado da emenda

`node ferramentas/rigor-conectado.mjs`, registro linhas 927 a 938. Controle:
as marginais (11, 12, 12 e 11) batem com as linhas 834, 838, 837 e 841 de
`medida-conectado`.

| Comparação | Lexical | Híbrido | b | c | p | Pares para poder 0,8 |
|---|---|---|---|---|---|---|
| Recusa (marcas do Leo) | 11/14 [52%, 92%] | 12/14 [60%, 96%] | 0 | 1 | 1,000 | 108 |
| Atendimento (juiz A, provisório) | 12/24 [31%, 69%] | 11/24 [28%, 65%] | 5 | 4 | 1,000 | 1693 |

E4 e E5 confirmadas. O que E5 mostra além do p: os dois recuperadores
empatam no total e discordam em 9 das 24 perguntas de manual. Não são o
mesmo recuperador com um ponto de diferença; acertam perguntas diferentes.
O teto de um oráculo que escolhesse o melhor dos dois por pergunta seria
16/24, e isso é hipótese para outra rodada (fusão ou escolha por
confiança), não resultado: o oráculo usa o veredito, que o sistema não tem,
e o veredito é provisório.
