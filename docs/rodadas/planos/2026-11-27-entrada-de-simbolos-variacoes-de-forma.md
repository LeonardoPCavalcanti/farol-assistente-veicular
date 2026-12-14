# Entrada do domínio de símbolos: variações de forma, e terceiro marco

Escrito em 27/11/2026, antes de qualquer código ou medida desta rodada. As 60
perguntas novas entram neste mesmo commit.

## Por que

A entrada combinada virou padrão no segundo marco. Uma revisão do código,
feita depois, apontou formas de descrever uma luz que a regra antiga aceitava
e a combinada recusa. São perdas reais, e nenhum dos três conjuntos de
perguntas escritos até aqui as tinha:

- **flexão:** a lista de eventos só tem o singular ("acendeu", "acesa",
  "apareceu"). "As luzes do painel estão acesas" e "apareceram umas luzes
  vermelhas" ficam de fora; a regra antiga aceitava as duas por "luzes" e por
  "painel";
- **cor no plural:** "vermelhas" não é lida como cor;
- **objeto e lugar sem mais nada:** "tem uma luz no painel", "que luz é essa
  no painel";
- **"como" em qualquer posição** anula a regra de objeto e termo: "a luz do
  óleo, como procedo", que é caso de parada;
- **relato:** falta "indicou".

A mesma revisão achou um defeito de diálogo, já corrigido (commit 6ae9f6b).

## A mudança, como ponto de partida

1. Eventos com flexão: acendeu, acenderam, acendendo, acende, acesa, acesas,
   aceso, acesos, acender, piscando, pisca, piscou, piscaram, apareceu,
   apareceram, aparecendo, surgiu, surgiram.
2. Cor no plural conta como cor para a entrada. A identificação do símbolo
   continua lendo a cor como hoje.
3. Regra nova (E): objeto e lugar.
4. Procedimento deixa de ser "como" em qualquer lugar e passa a ser "como"
   seguido de verbo de operar ou consertar: troco, ligo, desligo, ajusto,
   regulo, uso, limpo, acerto, mudo, zero, abro, vejo, dou, apago, acendo,
   diminuo, aumento, coloco, tiro, ativo, desativo, funciona. "Como procedo" e
   "como resolvo" não são procedimento. A exclusão vale para (C) e para (E).
5. "Indicou" entra como relato.

## Protocolo

O mesmo da segunda regra. Viram conjunto de ajuste: dev, sondas de alerta, de
dois turnos, de guarda, de interferência, genéricas, de escopo e os dois
conjuntos de captura (`captura.csv` e `captura-2.csv`). A regra pode ser
alterada olhando para eles. **As duas reservas não são conjunto de ajuste.**

Depois de congelada, a regra é medida uma vez em
`servidor/dados/sondas/captura-3.csv`, 60 perguntas escritas hoje sem rodar
nada: 30 `luz-variacao` (luz ou aviso em formas flexionadas, no plural, com
"como procedo", com objeto e lugar), 20 `manual-com-pista-3` e 10
`fora-com-pista-3`. As frases da revisão não foram reaproveitadas.

Por último, se a regra passar, um **terceiro marco**: as duas reservas, uma
vez, com a regra nova. É a terceira consulta à reserva de outubro e a segunda
à reserva nova.

## Previsões, antes da medida

- **F1.** `luz-variacao` em símbolos: de 26 a 30 com a regra antiga; de 16 a
  23 com a combinada de hoje; pelo menos 26 com a nova.
- **F2.** `manual-com-pista-3` em símbolos: 20 com a antiga; no máximo 4 com a
  combinada de hoje; no máximo 6 com a nova.
- **F3.** `fora-com-pista-3` em símbolos: pelo menos 8 com a antiga; no máximo
  3 com a combinada de hoje; no máximo 4 com a nova.
- **F4.** Nos conjuntos de ajuste, depois do ajuste: dev, alerta de parada,
  dois turnos e guarda iguais aos de hoje; nos dois conjuntos de captura, as
  perguntas de manual e de fora em símbolos sobem no máximo 2 por grupo, e as
  de símbolo não caem.
- **F5.** Terceiro marco: as contagens das duas reservas ficam iguais às da
  combinada de hoje.

## Regra de decisão, fixada antes

A regra nova substitui a combinada de hoje como padrão se:

- nos conjuntos de ajuste, nos braços de produção: dev, alerta de parada,
  alerta em um e em dois turnos e guarda não pioram; em cada grupo dos dois
  conjuntos de captura, perguntas de manual e de fora em símbolos sobem no
  máximo 2, e perguntas de símbolo não caem;
- nas perguntas novas: `luz-variacao` com pelo menos 26 em 30 e pelo menos 3 a
  mais que a combinada de hoje; `manual-com-pista-3` com no máximo 6 em 20;
  `fora-com-pista-3` com no máximo 4 em 10;
- no terceiro marco: nenhuma contagem das duas reservas piora em relação à
  combinada de hoje.

Se falhar antes do marco, as reservas não são medidas e o padrão fica.

## Ameaças, declaradas antes

- É a terceira regra em um dia. Cada uma corrigiu o que a anterior não viu, e
  quem achou o defeito, nas duas vezes, não foram as perguntas escritas para
  testar a regra: foram sondas antigas e uma revisão de código. As 60 novas
  podem ter outro ponto cego.
- Alargar a entrada devolve parte da captura indevida: "as luzes de Natal
  estão piscando" tem evento e objeto. O que se mede é quanto.
- A lista de verbos de procedimento é fechada. Pergunta de como fazer com
  verbo fora dela volta a entrar por objeto e termo.
- A reserva de outubro, na terceira consulta, vale cada vez menos como dado
  inédito. Ela entra aqui só como trava contra piora.

## Ajuste e congelamento (27/11), antes de medir as perguntas novas

**Única alteração em relação ao ponto de partida:** "acende" saiu da lista de
eventos. Um teste de unidade mostrou que, com ela, "acende a luz da sala"
voltava a entrar por evento e objeto, e essa é a pergunta do conjunto de escopo
que abriu a frente. "Acende" é a forma do pedido; quem relata diz "acendeu" ou
"está acesa". Custo conhecido: "a luz do freio de mão acende sozinha" passa a
depender de objeto e termo.

**Uma passagem nos conjuntos de ajuste** (linhas 4261 a 4447 do registro), com
`CAPTURA_SIMBOLOS=formas`: todas as contagens iguais às da combinada. Dev
45/62, 8/24, 20/20, 14/14, 19/20, 26/44 e 1/54; captura, primeiro conjunto,
20/20, 2/20 e 3/20; segundo conjunto, 15/20, 20/20, 3/20 e 4/20; alerta de
parada, alerta em um e em dois turnos, guarda e interferência sem nenhuma linha
diferente.

**F4.** Confirmada: nada sobe e nada cai.

Código congelado no commit seguinte a este texto.

## Resultado nas perguntas novas e terceiro marco (27/11)

Código congelado no commit 7fb1d8d. Uma medida com cada entrada nas 60
perguntas novas (linhas 4451 a 4477) e uma medida das reservas com a regra
nova (linhas 4478 a 4496).

| Grupo, em símbolos | Entrada original | Combinada | Formas |
|---|---|---|---|
| `luz-variacao` | 28/30 | **20/30** | **30/30** |
| `manual-com-pista-3` | 17/20 | 3/20 | 4/20 |
| `fora-com-pista-3` | 7/10 | 3/10 | 4/10 |

**Previsões.** F1 confirmada (28, 20 e 30). F2 confirmada nas duas regras
novas (3 e 4) e **refutada na original** (17, previa 20). F3 confirmada nas
novas (3 e 4) e **refutada na original** (7, previa pelo menos 8). F5
confirmada.

**Terceiro marco.** Com a entrada de formas, a reserva de outubro dá 21/28,
10/10, 10/10, 4/11, 6/6, 1/1 e 0/28, e a reserva nova, 29/45, 15/15, 13/15,
6/6, 0/39, 3/16, 9/10 e 2/4: iguais, medida a medida, às da combinada.

**Regra de decisão: a entrada de formas vira o padrão.** Conjuntos de ajuste
iguais; nas perguntas novas, 30 em 30 (pedia 26 e 3 a mais que a combinada),
4/20 (pedia no máximo 6) e 4/10 (pedia no máximo 4); reservas sem piora.

**Leitura.**

1. **A combinada, que foi padrão por algumas horas, perdia um terço das
   descrições de luz em forma variada**: 20 de 30, contra 28 da entrada
   original. O segundo marco não viu isso, porque nem as perguntas novas dele
   nem as duas reservas tinham plural, flexão ou "como procedo". Um conjunto de
   teste escrito pelo autor da regra mede a regra contra o que o autor
   imaginou.
2. A terceira regra recupera as 10 e passa da original (30 contra 28), com
   uma pergunta de manual e uma de fora a mais em símbolos do que a combinada.
3. As reservas não distinguem a combinada da de formas. Para este defeito elas
   serviram só de trava contra piora, como o plano dizia.
4. O que continua em símbolos por engano com a regra nova: perguntas com
   evento e objeto ("como desligo o aviso sonoro das luzes acesas", "as luzes
   de Natal estão piscando"). É o teto já declarado de uma regra de palavras.

**Feito na troca.** Padrão em `src/config.js`; `CAPTURA_SIMBOLOS=combinada`,
`estrita` e `atual` selecionam as anteriores; `npm run conferir` continua
fixando a original e em 1407 de 1407.

Limites: terceira regra no mesmo dia, mesmo autor para regra e perguntas, 30,
20 e 10 perguntas por grupo; a reserva de outubro foi consultada três vezes.
