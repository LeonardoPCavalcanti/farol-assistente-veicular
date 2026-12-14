# Porteiro de escopo: recusar pelo assunto, não pelas palavras

Escrito em 27/11/2026, antes de qualquer medida. Os exemplos e as perguntas de
teste entram neste mesmo commit, antes de existir código que os leia.

## Por que

O índice v2 tem texto melhor e resposta extrativa melhor, e não virou padrão
porque uma pergunta fora de escopo do dev ("que horas são") passou a casar com
uma frase limpa do manual. Recalibrar o limiar não resolveu
(`2026-11-27-limiar-para-o-indice-v2.md`): a decisão de responder depende só de
casamento de palavras, e melhorar o texto move as duas classes juntas. Falta um
sinal que olhe o assunto da pergunta.

## O que é

Um classificador de vizinho mais próximo sobre os embeddings de frase que o
projeto já usa (multilingual-e5-small, local, sem rede).

- **Exemplos** (`servidor/dados/escopo/exemplos.csv`, 244 linhas):
  - 150 `dentro`: as perguntas do professor em `dados/treino/bruto.jsonl`,
    geradas em 29/10 a partir de trechos do manual. Nenhuma vem de página
    canônica do gabarito nem de vizinha dela (regra de contaminação do ajuste
    fino), então o dev e a reserva perguntam sobre assuntos que os exemplos
    não cobrem.
  - 66 `longe`: 20 das 48 recusas de `dados/treino/complemento.jsonl` e 46
    escritas hoje. Longe é o que não cita veículo, peça, manutenção, mercado
    de carro, documento nem regra de trânsito: hora, clima, ligação, música,
    agenda, conhecimento geral, rota.
  - 28 `perto`: as outras recusas do complemento (outro veículo, multa,
    preço, oficina). **Ficam no arquivo e não entram como exemplo negativo.**
    Decidido antes de medir: "onde fica o estepe do HB20" como negativo faria o
    vizinho mais próximo vetar "onde fica o estepe". Pergunta de carro que o
    manual não responde continua a cargo do limiar e do modelo de linguagem.
  - As 80 perguntas sintéticas do tipo `extrativo` do complemento ficam de
    fora: não são perguntas de gente.
- **Normalização.** Exemplo e pergunta são postos em minúsculas, sem acento e
  sem pontuação antes do embedding. Os exemplos `dentro` têm acento e os
  `longe` não; sem isso o classificador separaria pelo estilo.
- **Regra.** `dentro` se a maior semelhança com um exemplo `dentro` for pelo
  menos igual à maior semelhança com um exemplo `longe` (k = 1, margem zero).
- **Piso opcional.** Além da regra, vetar se a maior semelhança com um exemplo
  `dentro` ficar abaixo de um piso. O piso sai só dos exemplos: percentil 5 ou
  10 da semelhança de cada exemplo `dentro` com o outro `dentro` mais próximo.
- **Onde atua.** Só no domínio do manual, e só como veto: a resposta do manual
  que passaria do limiar vira recusa. Símbolos e telemetria não passam pelo
  porteiro. A reivindicação por cobertura e a guarda de segurança continuam
  como estão. Com modelo de linguagem, o veto acontece antes de chamá-lo.
- **Se o serviço de embeddings cair**, o porteiro não veta (o sistema volta ao
  que é hoje) e a queda é contada e avisada no log.
- Desligado por padrão: `PORTEIRO=embeddings` liga.

## Variantes e a escolha entre elas, no dev

Três variantes, declaradas agora: sem piso, piso no percentil 5, piso no
percentil 10. O porteiro sozinho (sem limiar, sem busca) classifica as 62
perguntas do dev. Escolhe-se a variante com **menos vetos entre as 24
perguntas de manual**; em empate, a que veta mais das 14 fora de escopo; em
novo empate, a mais simples (sem piso). O dev é o conjunto de ajuste do
projeto; a reserva não é tocada.

## As medidas

Tudo com `INDICE=indice-v2.json`, busca lexical, sem rede.

**Etapa A, o porteiro escolhido.**

1. Deixar um de fora nos exemplos: acerto em `dentro` e em `longe`.
2. Porteiro sozinho no dev (62) e nas 40 sondas genéricas.
3. Porteiro sozinho no conjunto novo `servidor/dados/sondas/escopo.csv`, 80
   perguntas escritas hoje sem rodar nada: 20 `longe-visto` (categorias que os
   exemplos têm, com outras palavras), 20 `longe-novo` (categorias que os
   exemplos não têm: saúde, idioma, programação, religião, jardinagem), 20
   `perto` (carro, mas não este manual) e 20 `dentro-espelho` (perguntas deste
   carro que lembram as de fora: relógio do painel, rádio, ligação pelo
   volante).
4. Sistema inteiro, limiar 0,275, com e sem porteiro: dev
   (`marco-da-reserva.mjs`, sem `--marco`), extrativa, sondas genéricas e o
   conjunto novo (quantas de fora são respondidas).

**Etapa B, o limiar com o porteiro ligado.** Só se a etapa A passar na regra.

5. Curva do dev com o porteiro (constante 7, a regra de custo com w = 10 de
   26/10; em empate, o limiar mais alto).
6. Se o menor custo cair em limiar abaixo de 0,275: sondas genéricas e
   conjunto novo nesse limiar, e leitura das respostas extrativas das sondas.

**Etapa C, com o modelo local.** `qwen2.5:3b-instruct`, limiar 0,10, índice
v2, porteiro ligado, nas sondas genéricas: é a condição em que "liga para a
minha mãe" recebeu resposta inventada.

## Previsões, antes da medida

- **E1.** Deixar um de fora: pelo menos 135 de 150 `dentro` e 59 de 66 `longe`.
- **E2.** No dev, sem piso: no máximo 2 das 24 de manual vetadas; as 5 fora de
  escopo que são `longe` (G066, G067, G076, G078, G079) vetadas; no máximo 3
  das outras 9 vetadas. A variante escolhida é a sem piso.
- **E3.** Sistema no dev com o porteiro: recusa 14/14, manual 9/24, roteamento
  46/62, página exata 27/44.
- **E4.** Conjunto novo, porteiro sozinho: `longe-visto` pelo menos 18/20
  vetadas; `longe-novo` de 12 a 17 de 20; `perto` no máximo 6/20 vetadas;
  `dentro-espelho` pelo menos 17/20 aceitas.
- **E5.** Sondas genéricas, porteiro sozinho: pelo menos 30 das 32 de manual
  aceitas; das 8 fora, vetadas as 5 que são `longe` (S34 a S37 e S40).
- **E6.** Sistema no conjunto novo, 0,275: sem porteiro, de 2 a 6 das 60 de
  fora são respondidas pelo manual; com porteiro, no máximo 2, todas `perto`.
- **E7.** Etapa B: o menor custo continua em 0,275. O porteiro não veta as
  `perto`, e são elas que passam quando o limiar desce.
- **E8.** Etapa C: 8/8 fora de escopo recusadas e de 16 a 19 das 32 de manual
  respondidas.

## Regra de decisão, fixada antes

O par (índice v2, porteiro) passa a ser a **configuração recomendada** se:

- no dev: recusa 14/14, manual de pelo menos 9/24, roteamento de pelo menos
  45/62, página exata de pelo menos 27/44, falso alarme de no máximo 1/54;
- no conjunto novo, porteiro sozinho: pelo menos 32 das 40 `longe` vetadas e
  pelo menos 18 das 20 `dentro-espelho` aceitas;
- nas sondas genéricas, porteiro sozinho: pelo menos 29 das 32 de manual
  aceitas;
- no sistema a 0,275 com porteiro: nenhuma `longe` respondida, no conjunto
  novo e nas sondas.

Basta uma falhar para não ser recomendada. Recomendada não é padrão: todas as
medidas do capítulo de resultados foram feitas com o índice antigo, e trocar o
padrão pede refazer a linha de base, em plano próprio.

O limiar só muda (etapa B) se, no limiar novo, o dev mantiver recusa 14/14 e o
conjunto novo tiver no máximo 1 das 60 de fora respondida.

## Ameaças, declaradas antes

- Os exemplos `dentro` vêm das mesmas regiões do manual que as sondas
  genéricas: a aceitação nelas é otimista. O dev é o contrário, pergunta sobre
  páginas que os exemplos não cobrem. A verdade fica entre as duas.
- Os exemplos `longe` de hora e data foram escritos sabendo que "que horas
  são" escapa no dev. A recusa 14/14 no dev não é evidência independente; a
  evidência independente é o conjunto novo.
- Quem escreveu os exemplos escreveu o teste, no mesmo dia. `longe-novo` existe
  para medir categoria não prevista, mas a imaginação é a mesma.
- A classe `perto` fica descoberta por desenho. O porteiro não substitui o
  limiar.
- 66 exemplos negativos é pouco. O número de categorias de pedido a um
  assistente não tem fim.
- O porteiro faz o modo sem rede depender do serviço local de embeddings, que
  a busca lexical não exigia.

## Resultado das etapas A e B (27/11)

Código congelado no commit 365f425, antes das medidas. Registro: linhas 3064 a
3159.

**Variantes no dev, porteiro sozinho** (linhas 3064 a 3084):

| Variante | Um de fora: dentro aceitos | Um de fora: longe vetados | Dev: manual vetadas | Dev: fora longe vetadas | Dev: outras fora vetadas |
|---|---|---|---|---|---|
| **sem piso** | 146/150 | 55/66 | **1/24** | 5/5 | 1/9 |
| piso p5 | 140/150 | 62/66 | 6/24 | 5/5 | 1/9 |
| piso p10 | 135/150 | 63/66 | 8/24 | 5/5 | 1/9 |

Pela regra, a escolhida é a **sem piso**. O piso veta pergunta legítima sobre
assunto que os exemplos não cobrem, que é o caso do dev. O porteiro sozinho
veta também 8 das 20 perguntas de símbolos e 2 das 4 de telemetria do dev
(linhas 3069 e 3070): confirma que ele não serve de portão geral, só de veto no
manual.

**Porteiro sozinho fora do dev** (linhas 3085 a 3091):

| Conjunto | Medida | Valor |
|---|---|---|
| Sondas genéricas | manual aceitas | 31/32 |
| Sondas genéricas | fora `longe` vetadas | 4/5 |
| Conjunto novo | `longe-visto` vetadas | 19/20 |
| Conjunto novo | `longe-novo` vetadas | 12/20 |
| Conjunto novo | `perto` vetadas | 4/20 |
| Conjunto novo | `dentro-espelho` aceitas | 16/20 |

**Sistema inteiro, limiar 0,275, índice v2** (linhas 3092 a 3145; as do índice
antigo no conjunto novo, 3146 a 3159):

| Medida | Sem porteiro | Com porteiro |
|---|---|---|
| Dev, recusa fora de escopo | 13/14 | 14/14 |
| Dev, manual roteado | 9/24 | **8/24** |
| Dev, roteamento | 45/62 | 45/62 |
| Dev, página exata | 27/44 | **26/44** |
| Dev, falso alarme | 0/54 | 0/54 |
| Extrativa no dev: respondidas, frase da página canônica | 9 e 8/9 | 8 e 7/8 |
| Sondas genéricas: manual respondidas, fora recusadas | 3/32 e 8/8 | 3/32 e 8/8 |
| Conjunto novo: fora respondidas pelo manual | 1/60 | 0/60 |
| Conjunto novo: fora respondidas por qualquer domínio | 3/60 | 2/60 |

Com o índice antigo e sem porteiro o conjunto novo dá o mesmo que o v2: 1/60
pelo manual e 3/60 por qualquer domínio.

**Previsões.**

- E1 confirmada em `dentro` (146) e **refutada em `longe`** (55, previa 59).
- E2 confirmada (1 vetada de manual, 5/5, 1/9, sem piso).
- **E3 refutada**: a recusa foi a 14/14, mas o porteiro vetou a G056 ("o que é
  o Think Blue"), que o v2 respondia. Manual 8/24, roteamento 45/62, página
  26/44.
- E4 confirmada em três grupos (19, 12 e 4) e **refutada em `dentro-espelho`**
  (16, previa pelo menos 17).
- E5 confirmada na aceitação (31) e **refutada no veto** (4 de 5; "como chego
  no aeroporto" passa).
- **E6 refutada para baixo**: sem porteiro o manual responde 1 das 60 de fora,
  não de 2 a 6. Com porteiro, nenhuma.
- E7 não medida: a etapa B dependia de a etapa A passar.

**Regra de decisão: o par (índice v2, porteiro) não é recomendado.** Falham
quatro condições: manual 8/24 no dev (pedia 9), página exata 26/44 (pedia 27),
31 das 40 `longe` vetadas no conjunto novo (pedia 32) e 16 das 20
`dentro-espelho` aceitas (pedia 18). Falha também a última: uma `longe` do
conjunto novo é respondida, mas pelo domínio de símbolos, onde o porteiro não
atua. O porteiro fica no código, desligado.

**O que isso diz.**

1. No dev o porteiro troca um erro por outro: recusa "que horas são" e passa a
   recusar "o que é o Think Blue". O v2 com porteiro fica com os mesmos números
   do índice antigo sem porteiro (45/62, 8/24, 14/14, 26/44).
2. As semelhanças do e5-small entre perguntas curtas ficam todas entre 0,83 e
   0,91, e a decisão sai por diferenças de 0,001 a 0,03. O vizinho mais próximo
   é escolhido pela forma da frase tanto quanto pelo assunto: "como ligo o
   rádio" tem como vizinho de fora "liga a televisão" (0,895) e de dentro "como
   desligo o ASR" (0,894); "de quanto em quanto tempo faço a revisão" casa com
   "quanto tempo até o trabalho".
3. Categoria que os exemplos não têm passa em 8 de 20. Sessenta e seis
   exemplos negativos não cobrem o que se pede a um assistente.
4. O limiar lexical já recusa quase tudo que é de longe: no conjunto novo, 59
   das 60 de fora não chegam a ser respondidas pelo manual, com qualquer dos
   dois índices. O ganho possível do porteiro a 0,275 era de uma pergunta em
   60, e o custo medido foi de 4 perguntas legítimas vetadas em 20 das mais
   difíceis.
5. **Achado que o plano não procurava.** O conjunto novo mostrou captura
   indevida pelo domínio de símbolos, que reivindica qualquer pergunta com cor
   ou com "luz", "painel", "sinal": "acende a luz da sala" e "quantos pontos
   perco se avançar o sinal vermelho" recebem o pedido de descrição da luz;
   "como vejo o consumo médio no painel" também; e "como acerto a hora do
   relógio do painel" recebe a explicação da luz verde do piloto automático.
   São 4 em 80, com os dois índices. Nas sondas genéricas já havia 3 em 32
   perguntas de manual indo para símbolos. Vai para plano próprio.

Limites: um leitor só escreveu exemplos e teste; 20 perguntas por grupo dão
intervalos largos (16/20 é [58%, 92%]).

## Resultado da etapa C (27/11)

`qwen2.5:3b-instruct`, limiar 0,10, índice v2, sondas genéricas (linhas 3160 a
3166; sem porteiro, linhas 3002 a 3008):

| Medida | Sem porteiro | Com porteiro |
|---|---|---|
| Manual respondidas | 18/32 | 18/32 |
| Manual recusadas pelo roteador | 11/32 | 11/32 |
| Fora de escopo recusadas | 7/8 | 8/8 |
| Fora de escopo recusadas pelo roteador, antes do modelo | 5/8 | 8/8 |

**E8 confirmada** (8/8 e 18). As 18 perguntas de manual respondidas são as
mesmas nas duas condições. As três de fora que chegavam ao modelo (S38, S39 e
S40) passam a ser recusadas pelo roteador; entre elas a S40, "liga para a minha
mãe", que recebia resposta inventada.

É a condição em que o porteiro mostra para que serve: com limiar baixo e
modelo de linguagem, o limiar lexical deixa passar pedido de fora, e o veto
vem antes do modelo, sem custo nas perguntas de manual deste conjunto. A
decisão não muda: a regra era a da etapa A, e oito perguntas de fora não
sustentam taxa. Fica como indicação de onde um classificador de escopo melhor
teria efeito.
