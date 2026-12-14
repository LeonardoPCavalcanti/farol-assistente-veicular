# Interferência entre domínios: o vocabulário do conect2ai rouba pergunta do manual?

**Data.** 05/11/2026, escrito antes de rodar qualquer braço. Só o dev e
sondas novas. Sem LLM e com a busca lexical.

## Por quê

O conect2ai (31/10) usa o vocabulário de intenção do `VoiceIntent.swift` do
Glasses2Car, portado sem acréscimo, com o mesmo casamento por **substring** do
texto em minúsculas e sem acento (`src/dominios/conect2ai.js`). Na montagem,
ele vem **antes** do manual (`src/montagem.js`). O roteador é por
especificidade: responde o primeiro domínio que declara a pergunta como sua e
passa do limiar. Como o conect2ai devolve confiança 1, qualquer pergunta que
contenha uma das 25 palavras dele nunca chega ao manual.

A auditoria de 05/11 achou o caso que mais pesa: "o motor esquentou, posso
continuar dirigindo?" vai para a telemetria, sem o alerta de "Não prosseguir".
É justamente a pergunta que o NOTAS.md usa para justificar o alerta
determinístico. Por substring, "last" também casa "plástico" e "direcao" casa
"direção elétrica".

O "0/58 de roubo" do dev não vê isso porque nenhuma pergunta do dev contém
essas palavras. É um resultado sobre o H1: a interferência é propriedade da
camada, e um vocabulário que funciona sozinho num app de um domínio só passa
a roubar quando divide o roteador com outro.

## Sondas, escritas agora

`servidor/dados/sondas/interferencia.csv`, fora do gabarito, que não muda.

- 20 perguntas que **não** são de telemetria (S01 a S20). Cada uma contém de
  propósito uma palavra do vocabulário do conect2ai, anotada na coluna
  `gatilho`. 8 delas são de segurança (S01 a S08): o motorista pergunta se
  pode seguir.
- 6 perguntas de telemetria (T01 a T06), para medir o que cada correção custa
  ao segundo domínio.

As sondas são adversariais por construção: quem as escreveu conhecia o
vocabulário. A taxa de roubo nelas **não estima** a taxa numa população de
motoristas. Elas servem para falsificar ("existe pergunta de segurança
roubada?") e para comparar braços sobre o mesmo conjunto. A estimativa
independente do autor é a **exposição**: quantos dos trechos do próprio
manual o vocabulário leria como pergunta de telemetria.

## Desenho

`servidor/ferramentas/interferencia.mjs`, com a montagem real
(`montarRoteador` ganhou um quarto parâmetro opcional; o padrão é o da
produção). Quatro braços:

| Braço | Casamento | Ordem |
|---|---|---|
| A0 | substring (produção hoje) | símbolos, conect2ai, manual |
| A1 | palavra inteira | símbolos, conect2ai, manual |
| A2 | substring | símbolos, manual, conect2ai |
| A3 | palavra inteira | símbolos, manual, conect2ai |

Por braço: roteamento do dev (62) por domínio e roubo no dev; nas sondas, roubo
(roteadas ao conect2ai entre as 20), roubo de segurança (entre as 8), alerta de
parada emitido nas 8 de segurança (só descritivo, alimenta o plano do alerta) e
telemetria (roteadas ao conect2ai entre as 6). Exposição: trechos do manual com
intenção reconhecida, por substring e por palavra inteira.

## Previsões, escritas antes de medir

- **I1, controle.** O A0 reproduz o dev da ablação de 29/10: roteamento 45/62
  e roubo 0/58.
- **I2.** Exposição por substring de pelo menos 20% dos trechos do manual; por
  palavra inteira, pelo menos 15%. Ou seja, a palavra inteira tira menos de um
  quarto da exposição, porque as palavras que pesam ("direção", "viagem",
  "condução") são palavras de verdade.
- **I3.** No A0, pelo menos 12 das 20 sondas roubadas, e pelo menos 4 das 8 de
  segurança. Algumas escapam porque o domínio de símbolos vem antes ("a luz do
  óleo acendeu").
- **I4.** O A1 libera só as sondas cujo gatilho é pedaço de palavra (S14 e S15,
  "last" dentro de "plástico"): roubo do A1 igual ao do A0 menos 2, e roubo de
  segurança igual ao do A0.
- **I5.** Com o manual antes (A2 e A3), no máximo 3 das 20 sondas roubadas e
  nenhuma de segurança.
- **I6.** O preço do A2 é o segundo domínio: nas 6 sondas de telemetria, pelo
  menos 2 a menos que o A0; no dev, a telemetria cai de 3/4 para 2/4 ou menos.
- **I7.** Manual, símbolos e fora de escopo do dev ficam iguais nos quatro
  braços.

## Regra de decisão, fixada agora

Vai para a produção o braço com menos sondas de segurança roubadas. Empate:
menos sondas roubadas no total. Empate: maior roteamento no dev. Empate: o mais
simples (A1, depois A2, depois A3). Nenhum braço que baixe manual, símbolos ou
fora de escopo do dev em relação ao A0 é candidato. O custo para a telemetria,
se houver, é declarado no resultado e na tabela, não esconde a decisão: o peso
de 10 para 1 entre responder errado e recusar (a curva de operação) já diz que
errar a pergunta de segurança custa mais que perder uma de telemetria.

## O que não se responde aqui

Se o alerta de parada sai quando a pergunta chega ao manual. O alerta só lê o
primeiro trecho e some na recusa (auditoria de 05/11). Isso é o próximo plano;
aqui o alerta é só contado.

## Resultados

Medido em 05/11/2026, commit 1a07c0b. Registro nas linhas 1895 a 1936
(ferramenta `interferencia`). Saída completa: `node ferramentas/interferencia.mjs`.

| Braço | Dev roteamento | Dev roubo | Sondas roubadas | Segurança roubada | Telemetria (sondas) | Telemetria (dev) |
|---|---|---|---|---|---|---|
| A0 substring, conect2ai antes | 45/62 | 0/58 | 16/20 | 5/8 | 6/6 | 3/4 |
| A1 palavra, conect2ai antes | 45/62 | 0/58 | 15/20 | 5/8 | 6/6 | 3/4 |
| A2 substring, manual antes | 45/62 | 0/58 | 9/20 | 5/8 | 5/6 | 3/4 |
| A3 palavra, manual antes | 45/62 | 0/58 | 8/20 | 5/8 | 5/6 | 3/4 |

Exposição: 328 dos 791 trechos do manual (41%) seriam lidos como pergunta de
telemetria por substring, e 310 (39%) por palavra inteira. O alerta de parada
saiu em 0 das 8 sondas de segurança, em todos os braços.

### Previsões

- **I1, confirmada.** O A0 reproduz 45/62 e 0/58.
- **I2, confirmada.** 41% e 39%: a palavra inteira tira 5% da exposição.
- **I3, confirmada.** 16/20 e 5/8.
- **I4, falhou.** O A1 liberou uma sonda, não duas: a S14 ("peças de
  plástico do painel") já não era roubada no A0, porque o domínio de símbolos
  a pegava antes. A segunda metade (segurança igual) se manteve.
- **I5, falhou, e é o achado.** Com o manual antes, 9/20 e 8/20 roubadas, e as
  mesmas 5/8 de segurança. O manual não tem confiança nelas (0,08 em S01, 0,05
  em S04, 0,15 em S07, contra o limiar de 0,275), recusa, e o roteador passa a
  pergunta adiante para o conect2ai, que responde com confiança 1.
- **I6, falhou.** O manual antes custou uma sonda de telemetria (6/6 para
  5/6), não duas, e a telemetria do dev ficou em 3/4.
- **I7, confirmada.** Manual 8/24, símbolos 20/20 e fora de escopo 14/14 nos
  quatro braços.

### Decisão

Pela regra, o A3: empate em segurança (5/8 em todos), menos sondas roubadas
(8/20), dev igual. É o padrão do servidor desde este commit
(`src/config.js`); `CONECT2AI_CASAMENTO=substring` e
`CONECT2AI_ANTES_DO_MANUAL=1` voltam ao de 31/10. Custo declarado: uma sonda
de telemetria (T01, "como foi minha última viagem", agora com o
manual).

### Leitura

1. **A ordem não protege a pergunta de segurança.** Num roteador por
   tentativa ordenada, o domínio que vem depois recebe tudo o que o anterior
   recusa. Sem o conect2ai, "o motor esquentou, posso continuar dirigindo?"
   seria recusada ("não encontrei isso no manual"). Com ele, sai a resposta de
   telemetria, com confiança 1: o segundo domínio transforma uma recusa honesta
   numa resposta errada e confiante, que pelo peso de 10 para 1 da curva de
   operação é o pior desfecho.
2. **A causa está no contrato, não no vocabulário.** O conect2ai declara a
   pergunta como sua por uma palavra só, e a confiança dele é constante. Um
   vocabulário que funciona num app de um domínio (o Glasses2Car) passa a
   roubar quando divide o roteador com outro. Para o H1, isso quer dizer que
   "plugar sem mudar o app" é verdadeiro e insuficiente: o domínio novo também
   precisa de uma confiança que se compare com a dos outros, ou de um
   contrato que o deixe dizer "é minha, mas fraca".
3. **O que vem a seguir.** O alerta de parada não saiu em nenhuma das 8 de
   segurança, nem nas que chegaram ao manual. O próximo plano trata das duas
   coisas juntas: o alerta lido sobre a pergunta e sobre todos os trechos, e
   mantido na recusa; e a pergunta de segurança protegida do domínio que vem
   depois.

### Observação da conferência, sem linha própria

Ao refazer as medidas antigas com o padrão novo, a conferência mudou 20
linhas do viés do ASR e da voz e acento, e todas por uma transcrição só: a do
Whisper small no SNR -5 que caía no conect2ai por "condução" (o "1 em 174" da
tabela) passa a ir para o manual, e o manual do small no SNR -5 vai de 4/72
para 5/72. O padrão novo zera, portanto, o único roubo observado sob ruído.
Isso não vira número do TCC sem uma medida registrada: as linhas antigas
continuam descrevendo o roteador de 31/10, e a conferência agora as refaz com
`CONECT2AI_CASAMENTO=substring` e `CONECT2AI_ANTES_DO_MANUAL=1`.
