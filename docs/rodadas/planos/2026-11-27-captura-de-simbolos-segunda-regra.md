# Captura pelo domínio de símbolos: segunda regra

Escrito em 27/11/2026, depois do resultado de
`2026-11-27-captura-pelo-dominio-de-simbolos.md` e antes de qualquer código ou
medida desta rodada. As 80 perguntas novas entram neste mesmo commit.

## Por que

A primeira regra (entrada "estrita") soltou as perguntas capturadas
indevidamente e derrubou o alerta de parada de 8 para 4 em 14, em dois turnos.
A medida mostrou três causas: a regra não previa o aviso descrito sem luz ("o
painel avisa que o fluido de freio está baixo"); não previa o ponteiro ("o
ponteiro da temperatura subiu até o vermelho"); e era aplicada à resposta
curta do segundo turno. Mostrou também que 7 das 20 perguntas de manual com
pista continuavam em símbolos, quase todas de procedimento ("como desligo a
luz do porta-malas").

## A regra de partida

A entrada "combinada" parte da estrita e muda quatro coisas:

1. **Relato com lugar.** Nova classe, relato: avisa, avisou, avisando, diz,
   indica, indicando, acusa, acusou, acusando. Regra (D): lugar e relato. "O
   painel avisa que" entra; "como vejo o consumo no painel" continua fora.
   "Mostra" fica de fora de propósito: "o que mostra o painel de instrumentos"
   é pergunta de manual.
2. **Ponteiro e indicador** entram na classe objeto.
3. **Procedimento.** A regra (C), objeto e termo do catálogo, deixa de valer
   quando a pergunta tem "como".
4. **Pendência.** Se a fala responde a uma pergunta que o próprio domínio fez
   no turno anterior, a entrada não é aplicada.

As regras (A) e (B) ficam como estavam.

## Protocolo: ajustar no que já foi visto, medir uma vez no que não foi

Dev, sondas de alerta, de dois turnos, de guarda, de interferência, sondas
genéricas, conjunto de escopo e as 60 perguntas de captura já foram vistos
nesta frente. Viram conjunto de ajuste: a regra pode ser alterada olhando para
eles, até que nenhuma medida piore em relação à regra atual. A regra final é
descrita no commit que congela o código.

As 80 perguntas novas (`servidor/dados/sondas/captura-2.csv`) só são medidas
depois do congelamento, uma vez:

- 20 `aviso-sem-luz`: avisos descritos sem luz e sem cor, com vários verbos e
  sujeitos ("o painel avisa", "o carro está acusando", "deu um aviso de").
  Parte deles não tem nenhuma palavra de pista e não entra nem com a regra
  atual; o grupo existe para medir isso também.
- 20 `luz-classica`: descrições de luz acesa, diferentes das anteriores.
- 20 `manual-com-pista-2`: perguntas sobre o carro com palavra de pista.
- 20 `fora-com-pista-2`: pedidos de fora com cor ou palavra de pista.

## Previsões, antes da medida

- **M1.** Nos conjuntos de ajuste, depois do ajuste: alerta em um turno 4/14 e
  em dois turnos 8/14; dev igual ao da regra atual (45/62, 8/24, 20/20, 19/20,
  14/14, 26/44, 1/54); nas 60 de captura, `simbolo-novo` 20/20, no máximo 3/20
  `manual-com-pista` e no máximo 3/20 `fora-com-pista` em símbolos.
- **M2.** `luz-classica`: 20/20 em símbolos com a regra atual e pelo menos
  18/20 com a combinada.
- **M3.** `aviso-sem-luz`: de 13 a 17 em símbolos com a regra atual; com a
  combinada, no máximo 3 a menos que a atual.
- **M4.** `manual-com-pista-2`: 20/20 em símbolos com a regra atual; no máximo
  6/20 com a combinada.
- **M5.** `fora-com-pista-2`: pelo menos 18/20 em símbolos com a regra atual;
  no máximo 6/20 com a combinada.

## Regra de decisão, fixada antes

A entrada combinada passa a ser **recomendada** se:

- nos conjuntos de ajuste, nenhuma contagem piora em relação à regra atual:
  dev (as sete medidas de M1), alerta de parada nos quatro braços, alerta em um
  e em dois turnos, guarda de segurança e interferência;
- nas perguntas novas: `luz-classica` com pelo menos 18/20 em símbolos;
  `aviso-sem-luz` com no máximo 2 a menos que a regra atual;
  `manual-com-pista-2` com no máximo 6/20 em símbolos; `fora-com-pista-2` com
  no máximo 6/20 em símbolos.

Recomendada não é padrão: o padrão é o sistema do marco da reserva.

## Ameaças, declaradas antes

- É a segunda tentativa. A primeira falhou em algo que as perguntas novas dela
  não cobriam e que sondas antigas cobriam. O grupo `aviso-sem-luz` corrige
  esse ponto cego, e nada garante que não haja outro.
- A regra de palavras não separa intenção: "a luz do porta-malas fica acesa
  com a tampa aberta" tem evento e objeto e continua em símbolos. O teto do
  que uma regra assim alcança é parte do que se mede.
- A lista de verbos de relato saiu das sondas de alerta ("avisa", "diz"). Os
  outros verbos são palpite.
- Conjuntos de ajuste e perguntas novas têm o mesmo autor.

## Ajuste e congelamento (27/11), antes de medir as perguntas novas

Duas passagens nos conjuntos de ajuste (linhas 3490 a 3664 e 3665 a 3839 do
registro).

**Primeira passagem**, com a regra de partida: alerta de parada e alerta em
dois turnos iguais aos da regra atual; dev igual; nas 60 de captura, 20/20,
2/20 e 3/20 em símbolos. Sobraram duas diferenças. Nas sondas de guarda, "o
painel mostrou falha na direção eletromecânica" saía de símbolos: "mostrou"
não estava entre os verbos de relato.

**Única alteração:** "mostrou" e "mostrando" entram como relato. "Mostra"
continua fora.

**Segunda passagem:** alerta de parada (quatro braços), alerta em um e em dois
turnos e guarda de segurança sem nenhuma linha diferente da regra atual. Dev
45/62, 8/24, 20/20, 19/20, 14/14, 26/44, 1/54. Captura: 20/20, 2/20 e 3/20.

**Uma contagem piora, e fica declarada antes da medida nova.** Na ferramenta
de interferência, o braço A0 (telemetria antes do manual, casamento por
substring, que não é a montagem de produção) passa de 16 para 17 perguntas de
manual roubadas pela telemetria. A pergunta é "como limpar as peças de
plástico do painel": com a regra atual o domínio de símbolos a capturava, e
por isso ela nunca chegava à telemetria. Soltá-la é o que a regra se propõe a
fazer; nos braços com a ordem de produção a contagem não muda. A regra de
decisão pedia que nenhuma contagem piorasse. **Esclarecimento, escrito antes
de medir as perguntas novas:** a condição vale para os braços que correspondem
à montagem de produção; a piora no braço A0 é registrada como custo conhecido
e não reprova a regra sozinha.

**M1.** Confirmada, com `manual-com-pista` em 2/20 e `fora-com-pista` em 3/20.

Código congelado no commit seguinte a este texto. As 80 perguntas novas são
medidas depois dele, uma vez.

## Resultado nas perguntas novas (27/11)

Código congelado no commit e96d311. Uma medida com cada regra (linhas 3843 a
3866).

| Grupo | Em símbolos, regra atual | Em símbolos, combinada | Combinada: manual responde | Combinada: recusadas |
|---|---|---|---|---|
| `aviso-sem-luz` | 14/20 | 15/20 | 0/20 | 5/20 |
| `luz-classica` | 20/20 | 20/20 | 0/20 | 0/20 |
| `manual-com-pista-2` | 20/20 | **3/20** | 4/20 | 13/20 |
| `fora-com-pista-2` | 16/20 | **4/20** | 1/20 | 15/20 |

**Previsões.** M2 confirmada (20 e 20). M3 confirmada (14 com a atual; a
combinada não perde nenhuma no saldo, ganha uma). M4 confirmada (20 e 3).
**M5 refutada na regra atual** (16 em símbolos, previa pelo menos 18) e
confirmada na combinada (4).

**Regra de decisão: a entrada combinada é recomendada.** Nas perguntas novas
passam as quatro condições (20, 15 contra 14, 3 e 4). Nos conjuntos de ajuste,
dev, alerta de parada, alerta em um e em dois turnos e guarda ficam iguais aos
da regra atual; a única piora, no braço A0 da interferência, foi declarada
antes desta medida.

**Leitura.**

1. Nos dois conjuntos novos somados, a captura de pergunta de manual com pista
   cai de 40 em 40 para 5 em 40, e a de pedido de fora, de 36 em 40 para 7 em
   40, sem perder luz descrita (40 em 40 nos dois) nem alerta de parada.
2. **O ganho é parar de responder errado, não passar a responder certo.** Das
   20 perguntas de manual liberadas, o manual responde 4 e o limiar recusa 13.
   A recusa é melhor que dizer "a luz amarela que acendeu pode indicar" a quem
   perguntou qual é a lâmpada da luz de freio, mas a pergunta continua sem
   resposta sem modelo de linguagem.
3. Uma pergunta de fora que saiu de símbolos caiu no manual: "o semáforo está
   vermelho há muito tempo" recebe uma frase sobre deixar o veículo rodar ao se
   aproximar de um semáforo vermelho. Soltar do domínio de símbolos expõe a
   pergunta ao limiar do manual, com os limites que ele tem.
4. O aviso descrito sem palavra de pista não entra com nenhuma das regras: "o
   carro está acusando falha no airbag", "deu um aviso de pressão do óleo", "o
   carro avisou que a bateria não está carregando", "o computador de bordo diz
   que o pneu está murcho". São 5 em 20 com a combinada e 6 em 20 com a atual,
   todos recusados. A combinada troca "tem um aviso de freio no painel", que
   perde, pelo ponteiro e pelo indicador, que ganha. É recusa em situação de
   segurança, e fica como limitação.
5. O que ainda é capturado por engano tem evento e objeto, ou cor e lugar, e
   uma regra de palavras não separa: "a luz do porta-malas fica acesa com a
   tampa aberta", "para que serve o botão vermelho do painel", "acendeu a luz
   da geladeira e não apaga".

Limites: é a segunda regra, ajustada em conjuntos vistos; as perguntas novas
têm o mesmo autor da regra; 20 por grupo.
