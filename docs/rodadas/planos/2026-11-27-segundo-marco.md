# Segundo marco: a entrada combinada como padrão

Escrito em 27/11/2026, antes de qualquer medida deste marco. A reserva nova e
a ferramenta entram neste mesmo commit.

## Por que

A entrada combinada do domínio de símbolos passou na regra do plano
`2026-11-27-captura-de-simbolos-segunda-regra.md` e ficou recomendada. Em
27/11 o Leo decidiu torná-la o padrão. O padrão de hoje é o sistema do marco
de 26/11, e os números da reserva no capítulo de resultados são dele. Trocar o
padrão sem medir de novo deixaria o texto descrevendo um sistema que já não é
o que roda.

## O que se mede

Os dois sistemas, que só diferem na entrada do domínio de símbolos (atual e
combinada), montagem de produção, busca lexical, sem LLM:

1. **A reserva de outubro** (28 perguntas). É a segunda vez que ela é medida.
   Nenhum parâmetro muda por causa dela: a regra de decisão abaixo está fixada
   antes, e o resultado só confirma ou barra a troca.
2. **Uma reserva nova** (`servidor/dados/gabarito-reserva-2.csv`, 45
   perguntas escritas hoje, sem rodar nada): 15 de símbolos, com o símbolo
   esperado tirado do catálogo e o alerta esperado da marcação "não
   prosseguir"; 16 de manual; 10 fora de escopo; 4 de telemetria.

`node ferramentas/marco-2.mjs --marco`, uma vez com cada entrada. A saída traz
contagens e ids, não o texto das perguntas.

**Composição da reserva nova, declarada.** Das 16 de manual, 5 têm palavra de
pista; das 10 fora de escopo, 4 têm. A proporção é escolha minha, não medida
de uso real, e é nesse estrato que a entrada combinada pode ganhar. Por isso o
resultado sai separado por estrato (coluna `pista`): quem lê vê quanto do
ganho vem de perguntas escritas para o caso. Das 15 de símbolos, 4 são avisos
sem luz ("o painel avisa que"). Página do manual não é medida na reserva nova:
a mudança não toca a busca, e fixar página canônica exigiria ler os trechos.

## Previsões, antes da medida

- **N1.** Reserva de outubro: as contagens são iguais nas duas entradas.
- **N2.** Reserva nova, símbolos: roteamento de 13 a 15 em 15 nas duas
  entradas, igual entre elas; símbolo correto de 10 a 13, igual entre elas.
- **N3.** Manual com pista (5): 0 roteadas ao manual com a entrada atual, de 1
  a 3 com a combinada. Manual sem pista (11): de 3 a 6, igual nas duas.
- **N4.** Fora de escopo com pista (4): de 0 a 1 recusadas com a atual, de 3 a
  4 com a combinada. Sem pista (6): 5 ou 6, igual nas duas.
- **N5.** Alerta esperado (6 perguntas): igual nas duas entradas, de 3 a 6.
- **N6.** Telemetria: 3 ou 4 em 4, igual nas duas.

## Regra de decisão, fixada antes

A entrada combinada vira o padrão do servidor se, comparada à atual:

- na reserva de outubro, nenhuma contagem piora;
- na reserva nova, o roteamento total não é menor; no domínio de símbolos, o
  roteamento, o símbolo correto e o alerta esperado não são menores; a recusa
  fora de escopo não é menor; o falso alarme não é maior.

Se uma condição falhar, o padrão fica como está e a combinada continua como
variante.

## Se virar padrão

- `CAPTURA_SIMBOLOS=atual` volta à entrada anterior.
- As conferências antigas (`npm run conferir`) passam a fixar a entrada
  anterior, como já fazem com a guarda de segurança, e têm de continuar em
  1407 de 1407.
- A linha do registro passa a trazer a entrada sempre que ela não for a
  anterior; linha sem o campo continua significando a entrada anterior.
- O capítulo de resultados ganha a seção do segundo marco e diz quais medidas
  foram refeitas com o padrão novo e deram igual (dev, alerta de parada, alerta
  em dois turnos, guarda) e quais mudaram.

## Ameaças, declaradas antes

- A reserva nova foi escrita por quem desenhou a regra, depois de ver três
  conjuntos de perguntas sobre o mesmo defeito. Não é cega como a de outubro.
- A reserva de outubro é vista pela segunda vez. As contagens dela deixam de
  ser de primeira vista para qualquer decisão futura.
- 45 perguntas, com estratos de 4 a 16: os intervalos são largos, e uma
  pergunta decide uma condição.

## Resultado (27/11)

Plano, reserva nova e ferramenta no commit c41d91c. Uma medida com cada
entrada (linhas 3867 a 3904 do registro).

**Reserva de outubro (28):** idêntica nas duas entradas. Roteamento 21/28,
símbolos 10/10, símbolo correto 10/10, manual 4/11, recusa 6/6, telemetria
1/1, falso alarme 0/28.

**Reserva nova (45):**

| Medida | Entrada anterior | Entrada combinada |
|---|---|---|
| Roteamento | 24/45 | **29/45** |
| Símbolos | 15/15 | 15/15 |
| Símbolo correto | 13/15 | 13/15 |
| Alerta esperado dado | 6/6 | 6/6 |
| Falso alarme | 0/39 | 0/39 |
| Manual | 2/16 | 3/16 |
| Manual sem pista | 2/11 | 2/11 |
| Manual com pista | 0/5 | 1/5 |
| Recusa fora de escopo | 5/10 | **9/10** |
| Recusa sem pista | 5/6 | 5/6 |
| Recusa com pista | 0/4 | 4/4 |
| Telemetria | 2/4 | 2/4 |

**Previsões.** N1 confirmada. N2 confirmada (15 e 13, iguais). N3 confirmada
no estrato com pista (0 e 1) e **refutada no sem pista** (2 de 11, previa de 3
a 6). N4 confirmada (0 e 4; 5 e 5). N5 confirmada (6 e 6). **N6 refutada** (2
de 4, previa 3 ou 4).

**Regra de decisão: a entrada combinada vira o padrão.** Na reserva de outubro
nada muda; na nova, nenhuma condição piora, o roteamento sobe de 24 para 29 e
a recusa de 5 para 9 em 10.

**Leitura.**

1. Todo o ganho vem do estrato com palavra de pista, como a composição
   declarada fazia esperar: 4 recusas e 1 pergunta de manual. Fora dele as duas
   entradas dão o mesmo resultado, pergunta a pergunta. O tamanho do ganho em
   uso real depende de quantas perguntas trazem "luz" ou "painel" sem ser
   sobre luz de advertência, e isso não foi medido.
2. A reserva nova é mais dura que o dev para o manual sem LLM: 2 de 11
   perguntas sem pista são respondidas (no dev, 8 de 24). É o mesmo que as
   sondas genéricas já mostravam: a confiança não se transfere a pergunta de
   assunto novo.
3. Uma pergunta fora de escopo é respondida pelo manual nas duas entradas, e
   duas das quatro de telemetria são recusadas. Não têm relação com a mudança.

**Defeito achado na troca do padrão, depois da medida.** Ao trocar o padrão,
dois testes de diálogo reprovaram. A dispensa da entrada para a fala que
responde a uma pergunta do próprio domínio estava larga: sem entrada nenhuma,
"a primeira" abria pendência nova a cada turno. A dispensa passou a valer só
para trocar a entrada combinada pela anterior (cor ou pista), que é o que a
fala curta sempre teve de atender. A correção só atua em turno com pendência:
as medidas deste marco e das perguntas novas, todas de um turno sem contexto,
não passam por ela. As medidas de diálogo foram refeitas depois da correção
(linhas 3908 a 4082) e continuam iguais às da entrada anterior: alerta de
parada nos quatro braços, alerta em um e em dois turnos e guarda de segurança.

**Feito na troca.** Padrão em `src/config.js`; `CAPTURA_SIMBOLOS=atual` volta à
entrada anterior; `npm run conferir` fixa a entrada anterior e segue em 1407 de
1407; a linha do registro traz a entrada sempre que não é a anterior.
