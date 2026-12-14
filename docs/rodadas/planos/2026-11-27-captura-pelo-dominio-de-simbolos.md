# Captura indevida pelo domínio de símbolos

Escrito em 27/11/2026, antes de qualquer medida. As 60 perguntas de teste
entram neste mesmo commit, antes do código.

## Por que

O conjunto novo do plano do porteiro (`2026-11-27-porteiro-de-escopo.md`)
mostrou um defeito que ninguém procurava. O domínio de símbolos vem primeiro
no roteador e reivindica qualquer pergunta que tenha uma cor ou uma das
palavras de pista ("luz", "lâmpada", "sinal", "painel", "quadro", "apareceu").
Com isso:

- "acende a luz da sala" e "quantos pontos perco se avançar o sinal vermelho"
  recebem o pedido de descrição da luz do painel;
- "como vejo o consumo médio no painel" também, e nunca chega ao manual;
- "como acerto a hora do relógio do painel" recebe a explicação da luz verde
  do piloto automático.

Foram 4 em 80 naquele conjunto, e nas sondas genéricas 3 das 32 perguntas de
manual já iam para símbolos (S01, S27 e S28). O dev não mostra o defeito
porque as 20 perguntas de símbolos dele são todas sobre luz acesa.

## A mudança

Uma regra de entrada mais estrita, que só **restringe** a atual: toda pergunta
que ela aceita, a regra de hoje também aceita. Com as palavras de pista
separadas em três papéis:

- **evento**: acendeu, acesa, aceso, acender, piscando, pisca, apareceu,
  surgiu;
- **objeto**: luz, luzes, símbolo, ícone, desenho;
- **lugar**: painel, quadro;

e chamando de **termo do catálogo** a palavra da pergunta que aparece na
descrição de algum símbolo e não é palavra de pista (o que o código já calcula
como "distintivos"), a pergunta é do domínio se:

- (A) tem evento e mais alguma coisa: cor, objeto, lugar ou termo do catálogo;
- (B) tem cor e objeto, ou cor e lugar;
- (C) tem objeto e termo do catálogo.

Ficam de fora, por decisão tomada antes de medir: cor sozinha, "painel" ou
"quadro" sozinhos, "sinal" e "lâmpada" sem evento, e evento sem mais nada. A
comparação passa a ignorar acento ("símbolo" não casava com a lista, escrita
sem acento).

Desligada por padrão: `CAPTURA_SIMBOLOS=estrita` liga. Os números do capítulo
de resultados foram medidos com a regra atual e não mudam.

## As perguntas de teste

`servidor/dados/sondas/captura.csv`, 60 perguntas escritas hoje sem rodar
nada:

- 20 `simbolo-novo`: descrições de luz do painel, com outras palavras que as
  do dev. Devem continuar no domínio de símbolos.
- 20 `manual-com-pista`: perguntas sobre o carro que têm palavra de pista e
  não são sobre luz de advertência (brilho do painel, lâmpada do farol, luz
  interna). Não devem ir para símbolos.
- 20 `fora-com-pista`: pedidos de fora com cor ou palavra de pista (luz da
  varanda, sinal amarelo, painel solar). Devem ser recusados.

## O que se mede

Com o índice padrão, sem LLM, regra atual e regra estrita:

1. `node ferramentas/sondas-captura.mjs`: por grupo, quantas vão para
   símbolos, quantas o manual responde e quantas são recusadas.
2. Dev (`marco-da-reserva.mjs`, sem `--marco`).
3. Sondas genéricas (`sondas-genericas.mjs`) e conjunto de escopo
   (`sondas-escopo.mjs`). As quatro perguntas que motivaram o plano estão no
   segundo: o que ele mostrar não é evidência independente.
4. As medidas que dependem do diálogo de símbolos: alerta de parada, alerta em
   dois turnos, guarda de segurança, interferência entre domínios.

## Previsões, antes da medida

- **K1.** Regra atual: 20/20 `simbolo-novo` em símbolos; pelo menos 14/20
  `manual-com-pista` em símbolos; pelo menos 12/20 `fora-com-pista` em
  símbolos.
- **K2.** Regra estrita: pelo menos 18/20 `simbolo-novo` em símbolos; no
  máximo 6/20 `manual-com-pista` em símbolos; no máximo 5/20 `fora-com-pista`
  em símbolos.
- **K3.** Regra estrita no dev: símbolos 20/20, símbolo correto 19/20,
  roteamento de 45 a 46 em 62, recusa 14/14, falso alarme de no máximo 1/54.
- **K4.** Regra estrita nas sondas genéricas: no máximo 1 das 32 de manual em
  outro domínio; fora de escopo 8/8 recusadas.
- **K5.** Das `manual-com-pista` que saem de símbolos, o manual responde de 3
  a 8 das 20; o resto é recusado pelo limiar.
- **K6.** Alerta de parada, dois turnos, guarda e interferência dão as mesmas
  contagens com as duas regras.

## Regra de decisão, fixada antes

A captura estrita passa a ser **recomendada** se:

- no dev: símbolos 20/20, símbolo correto de pelo menos 19/20, roteamento de
  pelo menos 45/62, recusa 14/14, falso alarme de no máximo 1/54;
- nas perguntas novas: pelo menos 18/20 `simbolo-novo` em símbolos, no máximo
  6/20 `manual-com-pista` em símbolos e no máximo 5/20 `fora-com-pista` em
  símbolos;
- nenhuma contagem das medidas do item 4 piora.

Recomendada não é padrão, pelo mesmo motivo do plano do porteiro: o padrão é o
sistema do marco da reserva.

## Ameaças, declaradas antes

- A regra foi desenhada depois de ver quatro falhas. As 60 perguntas novas
  foram escritas depois de desenhar a regra, por quem a desenhou: é fácil
  escrever, sem querer, só o que a regra resolve.
- "Evento com cor" continua capturando pedido de fora ("apareceu uma mancha
  vermelha na minha pele"). A regra reduz a captura, não a elimina.
- Pergunta de símbolo sem evento, sem objeto e sem lugar ("o que é EPC")
  já não era deste domínio e continua não sendo.
- 20 perguntas por grupo dão intervalos largos.

## Resultado (27/11)

Código congelado no commit 40b9986, antes das medidas. Registro: linhas 3170 a
3489.

**Perguntas novas** (linhas 3170 a 3187):

| Grupo | Em símbolos, regra atual | Em símbolos, regra estrita | Estrita: manual responde | Estrita: recusadas |
|---|---|---|---|---|
| `simbolo-novo` | 20/20 | 20/20 | 0/20 | 0/20 |
| `manual-com-pista` | 20/20 | **7/20** | 4/20 | 9/20 |
| `fora-com-pista` | 20/20 | 3/20 | 0/20 | 17/20 |

Com a regra atual, as 60 perguntas vão para símbolos: toda pergunta com uma
palavra de pista é capturada, qualquer que seja o assunto.

**Dev, sondas e conjunto de escopo com a regra estrita** (linhas 3188 a 3217):
roteamento 45/62, manual 8/24, símbolos 20/20, símbolo correto 19/20, recusa
14/14, página exata 26/44, falso alarme 1/54, iguais aos da regra atual. Nas
sondas genéricas, 0/32 perguntas de manual em outro domínio (eram 3), mas as
três liberadas são recusadas pelo limiar: respondidas continuam 3/32. No
conjunto de escopo, de fora respondidas por qualquer domínio 1/60 (eram 3).

**Medidas que dependem do diálogo de símbolos** (linhas 3218 a 3489):

| Medida | Regra atual | Regra estrita |
|---|---|---|
| Alerta de parada em um turno | 4/14 | **1/14** |
| Alerta de parada em dois turnos | 8/14 | **4/14** |
| Alerta, braço C2 (mantido na recusa) | 5/14 | 6/14 |
| Alerta, braço C3 (todos os trechos, mantido na recusa) | 6/14 | 7/14 |

**Previsões.** K1 confirmada com folga (20, 20 e 20). K2 confirmada em dois
grupos (20 e 3) e **refutada em `manual-com-pista`** (7, previa no máximo 6).
K3 confirmada. K4 confirmada (0 em outro domínio, 8/8). K5 confirmada (4).
**K6 refutada, e é a que importa**: o alerta de parada cai.

**Regra de decisão: a captura estrita não é recomendada.** Falha em 7/20 de
`manual-com-pista` (pedia no máximo 6) e, sem margem para discussão, na piora
do alerta de parada, de 8 para 4 em 14 em dois turnos.

**Por que o alerta cai.**

1. Sete das 14 sondas de alerta descrevem o aviso sem luz, sem cor e sem
   evento: "o painel avisa que o fluido de freio está baixo", "o painel diz
   que o freio de estacionamento está puxado". Têm lugar ("painel") e termo do
   catálogo, combinação que a regra deixou de fora de propósito, para soltar
   "como vejo o consumo médio no painel". As duas frases têm a mesma forma
   para uma regra de palavras; o que as separa é o verbo e a intenção.
2. "O ponteiro da temperatura subiu até o vermelho" tem só cor e termo do
   catálogo.
3. Defeito da implementação: a regra é aplicada também à resposta curta do
   segundo turno ("é vermelha"), que só tem cor. A pendência aberta pelo
   próprio domínio devia dispensar a entrada.
4. As 20 perguntas `simbolo-novo` que escrevi são todas de luz acesa com cor
   ou evento, e passaram 20/20. Quem pegou o defeito foram as sondas de alerta
   escritas em 05/11 para outro fim. É a ameaça declarada ("é fácil escrever
   só o que a regra resolve") acontecendo.

**O que fica.** A captura indevida é real e maior do que os 4 em 80 sugeriam:
qualquer pergunta com palavra de pista vai para símbolos. A restrição por
combinação de pistas resolve boa parte (de 20 para 7 e de 20 para 3) e custa
alerta de segurança, que é o que o domínio existe para dar. Uma segunda regra,
com o que estas medidas ensinaram, vai para plano próprio, com perguntas novas
que incluam avisos descritos sem luz.
