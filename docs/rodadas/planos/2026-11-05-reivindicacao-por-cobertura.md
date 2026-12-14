# Reivindicação por cobertura: o domínio seguinte não leva o que o anterior explica melhor

**Data.** 05/11/2026, escrito antes de medir. Só o dev, lexical, sem LLM. Sem
acesso ao Polo.

## Por quê

O plano de interferência (05/11) mostrou que a segurança continua exposta:

- 5 de 8 sondas de segurança vão para o conect2ai em todos os braços;
- a causa é a tentativa ordenada;
- o manual recusa porque a confiança dele (0,05 a 0,15) fica abaixo do limiar;
- o conect2ai, que devolve confiança 1 ao achar uma palavra do vocabulário,
  leva a pergunta.

Exemplo: "o freio ficou mole durante a condução" responde sobre o
comportamento na viagem. Comparar as confianças não resolve, porque cada
domínio calcula a sua de um jeito (comentário do `roteador.js`). E o
vocabulário do conect2ai é o do Glasses2Car, portado sem acréscimo, e não se
ajusta.

## Mecanismo

**Um contrato comparável entre domínios.** Toda resposta `suportada` pode
trazer `cobertura_termos`: a fração dos termos da pergunta (`tokenizar` de
`busca/lexical.js`, o mesmo para todos) que o domínio explica.

- **Manual:** termos da pergunta presentes no primeiro trecho, sem peso de
  idf. É a mesma fórmula do ramo sem vocabulário, calculada à parte. A
  confiança não muda.
- **Conect2ai:** termos da pergunta que estão no vocabulário da intenção
  reconhecida.

Com `reivindicacao` ligada, o roteador guarda a maior `cobertura_termos` entre
os domínios que suportaram a pergunta e ficaram abaixo do limiar. Um domínio
seguinte que passe do limiar só leva a pergunta se a cobertura dele for pelo
menos essa. Senão, o turno vira recusa, a mesma de hoje. O roteador continua
sem saber nome de domínio, e o aplicativo não muda. Domínio que não declara
cobertura não reivindica nada.

**Braços:**

- **R0:** a produção de hoje (A3).
- **R1:** R0 com a reivindicação.

## Conjuntos

- **Sondas novas, de teste** (`dados/sondas/reivindicacao.csv`, H01 a H24):
  - 10 de segurança com palavra do vocabulário do conect2ai, tiradas das
    situações do manual;
  - 6 de manual sem risco, também com palavra do vocabulário;
  - 8 de telemetria em frases novas.

  Foram escritas e gravadas neste commit, antes de qualquer diagnóstico do
  mecanismo, e não se editam depois.
- **Sondas antigas** (`interferencia.csv`): já foram vistas, então valem como
  conjunto de desenvolvimento, não de teste.
- **Dev do gabarito:** roteamento, roubo e respostas por domínio.
- **Sondas de alerta** (`alerta.csv`): o alerta não pode cair.

## Previsões

- **V1.** Sondas novas de segurança: R0 manda ao conect2ai pelo menos 5 de
  10, e R1 no máximo 2 de 10.
- **V2.** Telemetria das sondas novas: R1 perde no máximo 1 das 8 que R0
  acerta.
- **V3.** Dev: o roteamento de R1 fica a 1 pergunta de R0 (45/62), e o roubo
  continua 0/58.
- **V4.** Sondas antigas: a segurança roubada cai de 5/8 para no máximo 1/8, e
  a telemetria fica em pelo menos 4/6.
- **V5.** Alerta: os positivos de R1 ficam iguais aos de R0 (4/14), e os
  alarmes falsos não sobem.

**Decisão, fixada antes:** R1 vira padrão se V1, V2 e V3 se confirmarem. Se
V2 falhar, o custo na telemetria é escrito e a decisão fica para o Leo.

## O que não se responde aqui

O caminho com LLM; a fala real (as sondas são texto); e se recusar é a
melhor saída para a pergunta de segurança. Recusar é melhor que responder
outra pergunta, mas não diz ao motorista o que fazer.

## Resultados (05/11/2026, registro linhas 2024 a 2059, commit 5afbceb)

| | R0 | R1 |
|---|---|---|
| Sondas novas, segurança roubada | 4/10 | 2/10 |
| Sondas novas, sem risco roubada | 4/6 | 1/6 |
| Sondas novas, telemetria certa | 7/8 | 3/8 |
| Sondas antigas, segurança roubada | 5/8 | 1/8 |
| Sondas antigas, telemetria certa | 5/6 | 4/6 |
| Dev, roteamento | 45/62 | 43/62 |
| Dev, conect2ai certo | 3/4 | 1/4 (G087 e G090 barradas) |
| Dev, roubo | 0/58 | 0/58 |
| Alerta, positivos | 4/14 | 4/14 |
| Dev, falso alarme | 1/54 | 1/54 |

**Previsões:**

- **V1, falhou.** R1 ficou em 2/10, dentro do previsto. Mas R0 roubou 4/10, e
  não 5 ou mais. A parte de R0 da previsão falhou.
- **V2, falhou feio.** R1 perdeu 4 das 7 telemetrias que R0 acertava (H18,
  H21, H22 e H23; H17 já se perdia em R0).
- **V3, falhou.** O roteamento caiu 2, porque as duas perguntas de telemetria
  do dev foram barradas (G087 e G090). O roubo ficou em 0/58.
- **V4, confirmada.** Segurança roubada nas sondas antigas: 1/8. Telemetria:
  4/6.
- **V5, confirmada.** O alerta e o falso alarme não mudaram.

**Decisão, a fixada antes.** R1 não vira padrão. A reivindicação fica no
código, desligada (`REIVINDICACAO=1`), como o registro do que foi tentado.

**Por que falhou.** A régua é a mesma para os dois domínios, mas os
vocabulários não têm o mesmo tamanho:

- o manual tem 791 trechos de português comum, e "velocidade", "carro",
  "tempo" e "viagem" estão em algum deles;
- numa pergunta de telemetria, o manual explica de 50% a 75% dos termos;
- o conect2ai, com uma dúzia de palavras de gatilho, explica de 25% a 50%.

Exemplos:

| Pergunta | Manual | Conect2ai |
|---|---|---|
| "quanto tempo durou minha viagem" | 0,50 | 0,25 |
| "qual foi a velocidade máxima da última viagem" | 0,75 | 0,50 |

A fração explicada favorece o domínio de vocabulário grande. Ela não é mais
comparável entre domínios do que a confiança. A conclusão da ADR 6 fica mais
forte: o que separa os domínios tem de vir de dentro do domínio (o que ele
sabe responder), e não de uma régua lexical comum.

**O que fica para o próximo plano.** O sinal precisa ser específico da
segurança, e não da cobertura geral. Os casos marcados como "Não prosseguir"
no manual já têm termos próprios (luz vermelha, freio, óleo, temperatura,
direção). Um bloqueio que só age quando a pergunta casa um sintoma desses
deixaria a telemetria em paz. Esse bloqueio precisa de um conjunto de teste
novo, porque as sondas H já foram vistas.
