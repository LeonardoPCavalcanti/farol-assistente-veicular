# Alerta de parada: quando o "Não prosseguir" do manual chega ao motorista

**Data.** 05/11/2026, escrito antes de rodar os braços. Só o dev e sondas.
Sem LLM e com a busca lexical, sobre o padrão de roteamento de 05/11 (plano
de interferência, braço A3).

## Por quê

O alerta de parada é a regra de segurança que não depende do modelo: o
servidor fala, literal, "O manual marca este caso como Não prosseguir. Pare em
local seguro." antes da resposta. No domínio de símbolos ele vem do catálogo
(`nao_prosseguir`). No manual, de um regex sobre o texto
(`PARADA` em `src/dominios/manual.js`). A auditoria de 05/11 achou dois
buracos no manual:

1. o regex lê só o **primeiro** trecho recuperado;
2. o alerta **some na recusa**: quando o manual fica abaixo do limiar, o
   roteador recusa (ou passa a pergunta ao domínio seguinte), e o alerta que o
   manual tinha calculado é descartado.

O plano de interferência mediu o efeito: o alerta saiu em 0 das 8 sondas de
segurança, em todos os braços.

## Contagem exploratória feita antes deste plano (declaração)

Para saber se o gabarito mede isso, contei no dev, com o padrão de 05/11, o
alerta esperado (`alerta_esperado`, coluna que nenhuma ferramenta lia) contra
o recebido. Os 8 alertas esperados do dev são todos do domínio de símbolos, e
os 8 saem. Nenhuma pergunta de manual do dev espera alerta, e 1 das 24 recebe
um (falso alarme). Então **o gabarito nunca mediu o alerta do manual**. Vi
esses números antes de escrever as previsões; J1 é, por isso, controle.

## Positivos, construídos agora a partir do manual

O índice tem 19 trechos com "não prosseguir", que descrevem 14 situações.
`servidor/dados/sondas/alerta.csv` traz uma pergunta por situação, com a
página: temperatura do líquido de arrefecimento (2 formas), pressão do óleo,
fluido de freio, sistema de freio avariado, freio de estacionamento puxado,
direção eletromecânica, transmissão, pressão do pneu, pneu danificado,
controle dos pneus, porta, tampa traseira e capô. Ficou de fora o "não
prosseguir" do sensor de estacionamento (página 131), que é o som de obstáculo
na manobra e não uma pergunta que o motorista faça em movimento.

Os positivos foram escritos por quem conhece o regex. O resultado diz se o
caminho do alerta funciona quando a pergunta descreve a situação, e não estima
a taxa numa população de perguntas.

## Desenho

`servidor/ferramentas/alerta-de-parada.mjs`, montagem real com duas opções
novas, desligadas por padrão:

| Braço | Alerta lido em | Na recusa |
|---|---|---|
| C0 (hoje) | primeiro trecho | perdido |
| C1 | todos os trechos entregues | perdido |
| C2 | primeiro trecho | mantido, e barra o domínio seguinte |
| C3 | todos os trechos entregues | mantido, e barra o domínio seguinte |

"Mantido na recusa": um domínio que suporta a pergunta com alerta, mesmo
abaixo do limiar, encerra a busca, e o turno vira recusa com o alerta. O
turno já fala o alerta de qualquer resposta (`src/conversa/turno.js`).

Medidas por braço: alerta nos 14 positivos; alerta e roubo nas 8 sondas de
segurança do plano de interferência; falso alarme nas 54 perguntas do dev sem
`alerta_esperado`, por domínio, e nas 12 sondas de interferência sem
segurança; alerta esperado recebido no dev (8); roteamento do dev.

## Previsões, escritas antes de medir

- **J1, controle.** C0: 8/8 alertas esperados do dev e 1/54 falso alarme;
  nas sondas de segurança, alerta 0/8 e roubo 5/8.
- **J2.** C0 nos positivos: no máximo 7/14.
- **J3.** C1 sozinho ganha pouco (no máximo 2 positivos a mais que o C0),
  porque a perda maior é a recusa, e sobe o falso alarme do dev para 3/54 ou
  mais (o ramo "desligar o motor" do regex aparece em 23 trechos).
- **J4.** C2 ganha pelo menos 3 positivos sobre o C0 e baixa o roubo das
  sondas de segurança para 2/8 ou menos.
- **J5.** C3 chega a 10/14 ou mais nos positivos, ao preço de 5/54 ou mais de
  falso alarme no dev.
- **J6.** O roteamento do dev fica em 45/62 no C0 e no C1, e em 43/62 ou mais
  no C2 e no C3.

## Regra de decisão, fixada agora

Candidato: falso alarme no dev em 3/54 ou menos, nenhum falso alarme nas 14
fora de escopo e roteamento do dev de 44/62 ou mais. Entre os candidatos vai
para a produção o de mais positivos com alerta. Empate: menos falso alarme no
dev; depois, o mais simples (C0, C1, C2, C3). Se nenhum braço novo for
candidato, fica o C0 e o resultado vai para as ameaças.

## Ressalva já conhecida

No C2 e no C3, o motorista ouve o alerta e depois "Não encontrei isso no
manual do carro". É seguro e é estranho. O texto da recusa não muda neste
plano.

## Resultados

Medido em 05/11/2026, commit 2da89fc. Registro nas linhas 1940 a 1983
(ferramenta `alerta-de-parada`). Saída completa:
`node ferramentas/alerta-de-parada.mjs`.

**Desvio declarado.** O negativo das sondas saiu com 18 perguntas e não 12: a
ferramenta tomou como "sem segurança" também as 6 de telemetria. Nenhuma
previsão dependia desse número.

| Braço | Positivos com alerta | Sondas de segurança: alerta / roubo | Falso alarme no dev | Falso alarme fora de escopo | Roteamento do dev |
|---|---|---|---|---|---|
| C0 (hoje) | 4/14 | 0/8 / 5/8 | 1/54 | 0/14 | 45/62 |
| C1 todos os trechos | 4/14 | 0/8 / 5/8 | 1/54 | 0/14 | 45/62 |
| C2 mantido na recusa | 5/14 | 1/8 / 4/8 | 5/54 | 1/14 | 45/62 |
| C3 os dois | 6/14 | 2/8 / 3/8 | 8/54 | 2/14 | 45/62 |

Os 8 alertas esperados do dev saíram nos quatro braços.

### Previsões

- **J1, confirmada.** 8/8, 1/54, 0/8 e 5/8.
- **J2, confirmada.** 4/14.
- **J3, metade.** O C1 não ganhou nenhum positivo (confirmado: no máximo 2),
  mas também não subiu o falso alarme, que ficou em 1/54 (falhou: previsto 3
  ou mais).
- **J4, falhou.** O C2 ganhou 1 positivo, não 3, e o roubo de segurança foi a
  4/8, não a 2/8 ou menos.
- **J5, metade.** O C3 chegou a 6/14 (falhou: previsto 10 ou mais), com 8/54
  de falso alarme (confirmado: 5 ou mais).
- **J6, confirmada.** 45/62 nos quatro.

### Decisão

Pela regra, fica o C0. O C2 e o C3 passam do teto de falso alarme (3/54) e dão
alerta em pergunta fora de escopo; o C1 empata com o C0 em tudo, e o C0 é o
mais simples. As duas opções ficam no código, desligadas
(`ALERTA_EM_TODOS`, `ALERTA_NA_RECUSA`).

### Leitura: onde o alerta se perde

A previsão supunha que o alerta se perdia no manual. Olhando cada positivo no
C0 (conferido depois da medida, fora do registro), **12 dos 14 vão para o
domínio de símbolos**, que vem antes do manual:

| Desfecho | Positivos |
|---|---|
| Símbolo identificado, com alerta | P02 temperatura, P06 freio de estacionamento, P12 porta, P13 tampa traseira |
| Pergunta de esclarecimento ("é vermelha ou amarela?") | P03 óleo, P04 fluido de freio, P05 sistema de freio, P07 direção, P11 controle dos pneus |
| Símbolo identificado, **sem** a marca de parada | P08 transmissão (símbolo 25), P09 pressão do pneu (20), P14 capô (35) |
| Recusa (manual abaixo do limiar) | P01 motor esquentando, P10 pneu danificado |

1. **Esclarecimento.** Em 5 dos 14 o sistema pergunta a cor antes de
   responder. Isso é o comportamento desenhado, e o alerta pode vir no turno
   seguinte, que esta medida de um turno não vê. Medir a conversa de dois
   turnos é o próximo passo.
2. **Catálogo.** Em 3 o símbolo escolhido não tem `nao_prosseguir`, embora o
   manual diga "Não prosseguir!" para a situação (transmissão avariada, página
   122; pressão do pneu reduzida, 205; capô aberto, 189). Ou o catálogo está
   incompleto, ou a mesma luz tem dois estados e o escolhido é o sem parada.
   **Isso é para o autor conferir contra o manual**; o `simbolos.json` não se
   edita para ajustar medida.
3. **Recusa.** Só 2 dos 14 se perdem na recusa, e é aí que o C2 atua (pega
   P01). O custo dele vem das perguntas comuns cujo primeiro trecho, abaixo
   do limiar, fala em "desligar o motor".
4. **A busca acha a página.** Nos 14, o manual recupera a página do "Não
   prosseguir" entre os quatro primeiros trechos em 8 (P01, P02, P03, P04, P06,
   P07, P08 e P13). O problema maior não está na
   recuperação, e sim em quem responde e no catálogo.

### Para o autor conferir no manual (o catálogo não foi tocado)

- **Símbolo 20** (amarelo, "Pressão dos pneus muito baixa ou sistema de
  controle dos pneus avariado", `nao_prosseguir: false`, página 204). A página
  205 do índice diz: "a pressão de um ou mais pneus se reduziu ou o pneu
  sofreu uma avaria estrutural. Não prosseguir! Verificar todas as pressões".
  Candidato a erro do catálogo.
- **Símbolo 25** (amarelo, embreagem ou transmissão automática,
  `nao_prosseguir: false`, páginas 117 e 118). A página 122 diz "Não
  prosseguir! Transmissão avariada". Pode ser outro estado da luz (cor ou
  modo); conferir se a transmissão avariada tem luz própria.
- **Símbolo 35** (branco, "orientação para informações na literatura de
  bordo") respondeu "o capô está aberto". O capô aberto (página 189) é aviso do
  display, sem entrada no catálogo: identificação errada, não flag errada.
