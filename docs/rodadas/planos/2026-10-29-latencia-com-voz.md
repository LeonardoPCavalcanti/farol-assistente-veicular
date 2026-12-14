# Latência com voz: de volta para dentro dos 2 s

Escrito em 29/10/2026 (Natal), depois de medir. Pedido do Leo: "pode prosseguir
nesse planejamento", sobre a decomposição do caminho do manual e a detecção
do fim da fala no aplicativo.

## Por que isto não é otimização

A meta da ADR 7 é 2 s até o primeiro som. Os 489 ms medidos antes eram de
pergunta **digitada**. Com voz, o motorista espera desde que para de falar, e
nesse relógio o caminho do manual passa da meta. Consertar isto é trazer o
sistema de volta para dentro do orçamento que ele mesmo declarou.

## O que foi medido em 29/10

**Do fim da voz ao texto reconhecido** (Poco X6 Pro, frase falada pelo
alto-falante do PC, marco `ultima_voz_ms` do aplicativo, 8 perguntas):

| | mediana | faixa |
|---|---|---|
| última voz até o Android declarar o fim | 1015 ms | 956 a 1087 |
| última voz até o texto final | 1184 ms | 1146 a 1262 |
| última voz até o primeiro som (símbolo) | 1608 ms | 1581 a 1731 |

O pedido de silêncio menor (`EXTRA_SPEECH_INPUT_*_SILENCE_LENGTH_MILLIS` em
600 ms) não mudou nada: 1028 ms de mediana. O reconhecedor do Google ignora.
Registrado em `aplicativo/NOTAS.md`.

**O caminho do manual no servidor** (6 perguntas digitadas pelo WebSocket com
`voz: true`, Groq `gpt-oss-20b`, busca lexical, Piper):

| trecho | mediana | faixa |
|---|---|---|
| roteador e busca | 2 ms | 1 a 4 |
| primeiro token da Groq | 540 ms | 397 a 701 |
| até fechar a primeira frase | 30 ms | 11 a 99 |
| Piper sintetizando a primeira frase | 344 ms | 97 a 484 |
| **primeiro áudio enviado** (`ttfa_artigo_ms`) | **899 ms** | 809 a 1056 |

A síntese cresce com o tamanho da frase: 38 caracteres levam 97 ms; 154 e 155
caracteres levam 484 e 481 ms. A metade "não explicada" dos 1,2 s era o Piper.

**A conta com voz, caminho do manual:** ~1,18 s de reconhecimento + ~0,9 s do
servidor + ~0,1 s de rede e reprodução no aparelho ≈ **2,2 s**. Passa da meta.

## O que fica de fora, e por quê

**Especular a recuperação durante o silêncio** (sugestão da revisão de 29/10):
a busca custa 2 ms na configuração em uso. Não há o que ganhar enquanto a busca
for lexical. Volta à mesa se o e5 for ligado, porque aí embutir a pergunta
custa tempo de verdade.

**Encurtar o primeiro token da Groq:** depende do provedor, e o texto do prompt
não muda (o hash dele indexa as respostas congeladas).

## Etapa A: primeira frase curta (servidor, sem risco para o motorista)

**O que muda:** quando a primeira frase da resposta passa de um tamanho, ela é
partida na primeira vírgula depois de um mínimo de caracteres, e o primeiro
pedaço vai sozinho para o Piper. As frases seguintes não mudam.

- Onde: `src/conversa/frases.js` (quem decide a quebra) e o laço de
  `conduzirTurno` em `src/conversa/turno.js`, só para `seq` 1.
- Invariante do protocolo que continua valendo: o texto da `resposta` são as
  `parcial` unidas por um espaço. Partir em "A, B" dá "A," e "B", que unidos
  voltam a "A, B".
- Só pela vírgula, nunca no meio de uma oração: cortar "Puxe a alavanca / do
  capô" muda a entonação e o sentido do que se ouve primeiro.

**Testes, cada um falhando por asserção sem a mudança:**

1. primeira frase de 150 caracteres com vírgula depois do mínimo sai em dois
   pedaços, e o primeiro termina na vírgula;
2. primeira frase curta sai inteira;
3. primeira frase longa sem vírgula sai inteira (nada de corte no meio);
4. a segunda frase longa não é partida;
5. as `parcial` unidas por espaço reproduzem o texto da `resposta`.

**Medida de aceite:** a mesma bateria de 10 perguntas digitadas
(`ttfa_artigo_ms`, com voz); o trecho do Piper deve cair para a faixa dos
~100 ms. Ganho esperado: ~250 ms na mediana.

**Feito em 29/10.** Janela de 90 caracteres, vírgula a partir do 20º
(`CORTE_DAS_FRASES` em `turno.js`). Mesmas 20 perguntas, as mesmas 6 chegaram
ao manual:

| trecho (mediana) | antes | depois |
|---|---|---|
| Piper na primeira frase | 344 ms | **150 ms** (129 a 230) |
| primeiro áudio enviado | 899 ms | **712 ms** (605 a 876) |
| primeiro token da Groq, que não mudou | 540 ms | 502 ms |

O ganho do Piper foi de ~190 ms, menos que os ~250 previstos: as primeiras
frases que já eram curtas (38 e 70 caracteres) não têm o que partir. O total
caiu 187 ms, e parte disso é a Groq variando entre as rodadas.

## Etapa B: o aplicativo decide o fim da fala

É a única alavanca sobre o ~1 s de silêncio que o reconhecedor espera. O risco
é cortar o motorista numa pausa ("acendeu uma luz vermelha... parece a letra
P"), então ela entra depois da A e com cautelas desenhadas antes do teste.

**B0, medir antes de desenhar.** Quanto tempo o `stopListening()` leva até o
`onResults`? É o que já acontece quando o motorista toca no orbe para mandar.
Se for perto dos ~170 ms de hoje entre o fim da fala e o texto, a detecção
própria ganha a diferença inteira; se for maior, o ganho encolhe na mesma
medida. Marco novo no aplicativo: `parar_pedido_ms`.

**B0, medido em 29/10.** Marco `parar_pedido_ms` no aplicativo, toque no orbe
mandado pelo `adb` durante a fala:

| | mediana | faixa | n |
|---|---|---|---|
| pedido de parar até o texto | **296 ms** | 229 a 853 | 10 |
| o mesmo, parando já no fim da frase | 195 e 270 ms | | 2 |
| o reconhecedor sozinho, do fim da fala ao texto | ~170 ms | | 8 |

Parar sob pedido custa ~120 ms a mais que o fim natural. A conta da etapa B
fica assim, contra os 1184 ms de hoje da última voz ao texto:

| limite de silêncio do aplicativo | última voz até o texto | ganho |
|---|---|---|
| 900 ms (o previsto para a abertura) | ~1200 ms | **nenhum** |
| 600 ms (o previsto para a continuação) | ~900 ms | ~290 ms |
| 400 ms | ~700 ms | ~490 ms |

**Isto muda o desenho:** na abertura, com o limite longo que protege a pausa
do motorista, a etapa B não ganha nada. Ela só vale na continuação, ou com um
limite de abertura curto, que é justamente o que corta. As 10 medidas
mostraram o corte: o toque chegou com a frase pela metade, e as 10 perderam
"de pneu" ("acendeu uma luz amarela"). Numa medida anterior, parar 2 ms
depois da última voz trocou "pneu" por "mel": parar colado na voz come a última
palavra. Qualquer limite precisa de margem depois da voz, não só de silêncio.

**B1, o sinal: parcial estável, não nível do microfone.** A parcial que não
muda por um tempo diz que o reconhecedor não está mais ouvindo palavra nova, e
não depende de calibrar volume. O nível do microfone já mostrou o defeito na
mesa: 4 das 16 medidas de 29/10 deram a "última voz" fora da faixa (2 a
405 ms antes do fim, contra ~1 s nas outras 12), o que aponta para ruído
contado como voz, embora não esteja provado. No carro a 100 km/h, com janela aberta, o piso de
ruído sobe, e um limiar absoluto ou nunca dispara ou dispara sempre. O nível só
entra como confirmação, e **relativo ao piso medido naquele turno** (o
`FimDaVoz` já mede assim).

**B2, o limite depende do turno, sem o aplicativo conhecer domínio.** Na
resposta a uma pergunta de volta ("como é o desenho?") a fala esperada é curta,
e um limite curto é seguro. Na abertura o motorista pode hesitar, e o limite
fica longo. O aplicativo não sabe o que é símbolo (ADR 6), então o servidor diz
só que **perguntou de volta**: campo opcional `aguarda_resposta: true` na
`resposta`, que o domínio não nomeia. O `dialogo` já sabe disso (pendência
aberta). Cliente da v1 que ignora o campo continua correto; o `protocolo`
continua 1.

**B3, valores iniciais, a confirmar com a voz do Leo:** parcial parada por
600 ms na continuação e 900 ms na abertura. Os dois ficam abaixo dos ~1 s do
reconhecedor, que continua valendo como teto: se ele declarar o fim antes, vale
o dele.

**Testes de JVM** (o `FimPelaParcial` é função pura do tempo e das parciais,
como o `FimDaVoz`): parcial que muda adia o fim; parcial parada pelo limite
dispara uma vez só; limite da continuação menor que o da abertura; sem parcial
nenhuma, não dispara (a fala nem começou).

**Teste no carro, antes de virar padrão.** Mesa não serve para isto. Com o
carro **parado e o motor ligado**, depois **em movimento com o Leo no banco do
passageiro** (ninguém mexe no telefone dirigindo), janela fechada e aberta:

- 10 perguntas de abertura com pausa no meio, contando quantas foram cortadas;
- 10 pares pergunta e resposta de símbolo, contando os cortes da resposta;
- a mesma medida `ultima_voz_ms` até o texto, contra os 1184 ms de hoje.

**Critério:** nenhum corte nas respostas curtas e no máximo 1 em 10 nas
aberturas. Se cortar mais, o limite da abertura sobe, ou a etapa B fica só na
continuação.

## A conta depois das duas etapas

~1,18 s de reconhecimento vira ~0,8 s (B), e ~0,9 s do servidor vira ~0,65 s
(A). Com o ~0,1 s do aparelho, o caminho do manual fica perto de **1,6 s** com
voz, dentro dos 2 s com folga para a variação da Groq.

**Revisto depois da A e da B0 (29/10):** a A entregou ~0,7 s no servidor. A B
só encurta a continuação (~0,9 s em vez de ~1,18 s); a abertura continua em
~1,18 s. Abertura do manual por voz: 1,18 + 0,71 + 0,1 ≈ **2,0 s**, em cima da
meta. Continuação: ≈ 1,7 s. O que sobra para a abertura é o primeiro token da
Groq (~0,5 s, fora do nosso alcance sem trocar o modelo) ou um limite de
abertura curto, que precisa do teste no carro para provar que não corta.

## Achado da mesma medida, fora deste plano: o manual recusa perguntas que ele responde

Das 20 perguntas digitadas, **13 foram recusadas**, entre elas duas sugestões da
própria tela inicial do aplicativo ("Qual a pressão certa do pneu?", "Como eu
ligo o farol de neblina?"). A busca acha a página certa (204 para a pressão,
188 para o capô), mas na busca lexical a confiança heurística fica entre 0,17 e
0,27, abaixo do limiar 0,275, e o turno é recusado antes de a Groq ver os
trechos.

O README já diz que, com o LLM no circuito, recusar é tarefa dele. Mexer no
limiar é ajustar ao gabarito, então isso **não** entra aqui: é decisão do Leo.
As saídas possíveis: ligar a busca híbrida com o e5 no produto, que pede o LLM
como juiz da recusa (README, "E um achado de acoplamento"), ou deixar o LLM
decidir a recusa também na busca lexical. Qualquer das duas se mede na ablação
de dev antes de virar padrão.

### Correção do mesmo dia: a faixa 0,17 a 0,27 era das recusadas, não das certas

A faixa acima saiu só das perguntas que eu já tinha visto recusadas, e lida
sozinha sugere que nenhuma resposta certa passa o limiar. A conta inteira, nas
22 perguntas de manual do dev com página canônica e nas 14 fora de escopo
(`python ferramentas/corte-contra-piso.py`, que lê a entrada já registrada da
calibração; busca lexical com vocabulário, sem LLM), diz outra coisa:

- página certa no primeiro trecho: 12 de 22, confiança de 0,10 a 0,59, mediana 0,281;
- página errada: 10 de 22, de 0,09 a 0,36;
- fora de escopo: de 0 a 0,27.

O corte em 0,275 deixa passar 6 das 12 certas: fica na mediana da faixa de
acerto e descarta metade das respostas certas por construção. Esse é o ponto
que o custo com w = 10 escolheu, porque recusar saía quase de graça.

**O limiar derivado do piso de atendimento, em vez do custo:**

| corte | respondidas | página certa | página errada | fora de escopo respondidas |
|---|---|---|---|---|
| 0,10 | 21/22 | 12 | 9 | 4/14 |
| 0,17 | 14/22 | 9 | 5 | 3/14 |
| 0,22 | 11/22 | 9 | 2 | 3/14 |
| 0,25 | 9/22 | 7 | 2 | 1/14 |
| 0,275 | 7/22 | 6 | 1 | 0/14 |

O teto não é o corte, é a recuperação: só 12 das 22 trazem a página certa no
primeiro trecho, e nenhum limiar entrega mais que isso. Um piso de 16 de 24 não
se atinge mexendo no corte. Abaixo de 0,22 o corte só acrescenta páginas
erradas; 0,22 acrescenta uma única página errada (de 1 para 2) e passa de 6 para
9 certas, ao preço de 3 das 14 fora de escopo respondidas. Fica demonstrado que
nenhum limiar sobre a heurística atual satisfaz ao mesmo tempo o custo e um
piso de atendimento: as faixas de acerto e erro se sobrepõem demais. É
argumento para a confiança calibrada, e também para o próximo ganho estar na
recuperação, não no corte. Nada disto muda o limiar: é achado do dev, e o
ponto de operação só se escolhe em marco.

**Hipótese testada e não confirmada:** que a faixa comprimida venha do
denominador pequeno (3,1 termos de conteúdo na pergunta de manual, ADR 12).
A correlação entre termos e confiança é r = -0,14 nas 22 de manual, -0,26 nas
certas e -0,24 em todas; o sinal é o contrário do previsto (por número de
termos: 1 com 0,37; 2 com 0,34; 3 com 0,20 em 12 perguntas; 4 com 0,27 em 7).
Com n = 22 não prova nada, mas não sustenta a tese, e a sensibilidade à
redação ("desembaçador traseiro" recusado, "desembaçador do vidro traseiro"
respondido) fica sem explicação por esse caminho.

### Correção do "teto de 12 de 22"

O teto acima é do **primeiro trecho**, que é o que cita a página quando o LLM
está desligado. Com o LLM ligado ele lê os quatro primeiros trechos, e neles a
página certa está em **18 de 22** perguntas; nos dez primeiros, em 19
(`node ferramentas/posicao-da-pagina.mjs`, registro de experimentos, linhas
847 a 850). Das 10 que erram no primeiro trecho, 5 erram por até duas páginas
(o procedimento continua na página seguinte, ou a página vizinha é da mesma
seção), e só 3 não têm a página certa entre as dez primeiras: G035 (gasolina
com etanol), G038 (troca de pneu furado) e G050 (destravar sem a chave). A
recuperação, portanto, limita a citação de página do caminho sem LLM; para o
caminho com LLM o limite está em outro lugar (o corte, que recusa antes de ele
ler, e o que ele faz com quatro trechos), e o número que mede isso é o
julgamento das respostas, ainda provisório.

## Emenda de 31/10/2026: a decomposição entra no registro

A decomposição de 29/10 (roteador 2, TTFT 540, primeira frase 30, Piper 344
ms; depois do corte na vírgula, Piper 150 e TTFA de artigo 712) foi medida
com um rascunho fora do repositório, e por isso está `provisório` na tabela.
O rascunho fazia o que `ferramentas/medir-latencia.mjs` já faz com o gabarito
do dev e os marcos do servidor, então não se porta: refaz-se com a
ferramenta do repositório, que grava no registro.

Comando: `npm run latencia -- --voz --dominio manual --pausa-ms 25000`
(servidor local com Groq e Piper, as 24 de manual do dev, pausa pela cota de
tokens por minuto da chave gratuita). Escrito antes de rodar.

Previsões:
- **L1.** TTFA de artigo mediano das perguntas de manual entre 500 e 1000 ms
  (29/10: 712, com outras perguntas).
- **L2.** TTFT mediano entre 300 e 900 ms (29/10: 540).
- **L3.** O custo da voz, TTFA de artigo menos primeira frase, fica abaixo de
  250 ms na mediana (29/10: 150 depois do corte na vírgula).
- **L4.** Nenhuma pergunta passa de 2 s de TTFA de artigo (a meta da ADR 7
  é contada do fim da fala; o TTFA de artigo é a parte do servidor dela).

Se o servidor recusar por cota (429) em alguma pergunta, a pergunta sai do
cálculo e conta à parte; a rodada não se repete escolhendo as que passaram.

### Resultado da emenda (31/10/2026, 03:46)

`npm run latencia -- --voz --dominio manual --pausa-ms 25000`, servidor com
Groq gpt-oss-20b, Piper, limiar 0,10 e busca híbrida (a configuração da
rodada de 28/10), registro linhas 939 a 958. 24 enviadas, 0 excluídas, 0
recusas por cota; uma pergunta sem TTFT (n = 23 nessa coluna).

| Medida, contada do comando reconhecido | Mediana | p90 |
|---|---|---|
| TTFT | 638 ms | 731 |
| Primeira frase pronta | 662 ms | 766 |
| TTFA de artigo (primeiro áudio enviado) | 774 ms | 954 |
| Fim da resposta | 992 ms | 1211 |

| Previsão | Medido | Situação |
|---|---|---|
| L1, TTFA de artigo mediano entre 500 e 1000 ms | 774 | confirmada |
| L2, TTFT mediano entre 300 e 900 ms | 638 | confirmada |
| L3, voz (TTFA menos primeira frase) abaixo de 250 ms na mediana | 139 (54 a 308), mediana das diferenças por pergunta | confirmada |
| L4, nenhuma acima de 2 s | máximo 983 ms | confirmada |

A decomposição de 29/10 deixa de ser provisória no que esta rodada mede: o
gargalo do servidor é o primeiro token do LLM (638 de 774 ms, 82%), e a voz
custa cerca de 140 ms depois do corte na vírgula. O que esta rodada não
mede é o caminho do fim da fala ao texto reconhecido no telefone (mediana
1015 ms do reconhecedor do Android), que continua sendo a maior parcela do
turno falado e não depende do servidor.

## Emenda de 05/11/2026: busca da rodada de 31/10, a L4 e o TTFA por desfecho

Escrita depois da auditoria de 05/11, sem tocar no texto acima.

1. **A rodada de 31/10 foi lexical na prática.** Onde este plano diz "busca
   híbrida (a configuração da rodada de 28/10)", leia-se: o registro diz
   híbrido, mas o servidor de embeddings estava fora e a queda para a lexical
   era silenciosa (corrigido em af4bffa; a tabela de afirmações já traz a
   correção).
2. **A L4 caiu na repetição.** Em 31/10 nenhum TTFA de artigo passou de 2 s
   (máximo 983 ms). Nas duas rodadas de 04/11, 1 de 24 (híbrido, máximo
   2.861 ms) e 3 de 24 (lexical, máximo 2.503 ms) passaram (registro, linhas
   2007 e 2016). A meta de 2 s da ADR 7 é por turno, então a nuvem não a
   garante: o TTFT da Groq variou cerca de 210 ms de uma rodada para a outra,
   sem mudança de código.
3. **Comparar configurações pelo TTFA de todas as perguntas está errado
   quando a taxa de recusa difere.** A recusa não chama o LLM e sai em 73 a
   124 ms (mediana). Só nas respondidas, o híbrido de 04/11 dá 964 ms (n 20)
   e a lexical 999 ms (n 23), e não 880 contra 996. Desde ca41fa0 a bancada
   grava as medidas por desfecho e a contagem acima de 2 s
   (`ferramentas/latencia-desfecho.mjs`).
