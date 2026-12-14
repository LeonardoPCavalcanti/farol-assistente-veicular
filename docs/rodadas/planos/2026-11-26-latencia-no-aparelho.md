# Latência no aparelho, pela rede Wi-Fi

Escrito em 26/11/2026, antes da bateria.

## Por que

As latências do texto são de bancada: o cliente de medida roda no mesmo
notebook do servidor (ameaça E5), e o tempo até o primeiro som do aparelho só
foi medido antes da correção de 05/11 (ameaça K5). Falta o número que o
motorista sente: do envio da pergunta ao primeiro som no telefone, com a rede
Wi-Fi no meio. Desde 06/11 o telefone fala com o servidor pela rede local, e
esse caminho nunca foi cronometrado.

## Achado antes da medida (26/11)

A primeira tentativa mostrou que o banco recebia a telemetria sem
`primeiro_som_ms` nos turnos sem LLM: a resposta termina em cerca de 7 ms, o
TTS só começa centenas de ms depois, e o aplicativo mandava os marcos no fim do
turno por não estar "falando" ainda. A tela mostrava o tempo (466 ms), o banco
não. Corrigido com teste (`TelemetriaProntaTest`): a telemetria espera o
silêncio da fala pedida para o turno. Nenhuma medida anterior de aparelho sem
LLM tinha esse marco no banco. Tag do aplicativo medido: `app-congelado-c2`.

## O que se mede

Telefone Xiaomi 2311DRK48G (Android 16) e notebook na mesma rede Wi-Fi, sem
`adb reverse`. Servidor na montagem padrão. Pergunta **digitada** e enviada por
`adb shell input` (sem microfone: mede-se rede, servidor e síntese, não o
reconhecimento de fala). Resposta falada pelo TTS do telefone. Volume baixo,
não zero.

- 30 perguntas fixas, sem acento por limitação do `input text`
  (`servidor/dados/aparelho/perguntas.txt`): 10 de luzes do painel, 10 de
  manual, 5 fora de escopo, 5 de telemetria.
- 3 repetições da lista inteira, uma conversa nova por pergunta.
- Braço A: sem LLM (o padrão do servidor). Braço B: LLM na nuvem (Groq), mesma
  lista, 3 repetições.
- Uma pergunta de aquecimento antes de cada repetição, descartada: o primeiro
  turno depois de abrir o aplicativo paga a partida do TTS (922 ms no ensaio).

Métrica: `primeiro_som_ms - pergunta_enviada_ms` no relógio do aparelho
(o TTFA "do envio"), mediana e p90, por braço, por desfecho (resposta ou
recusa) e por repetição. Também `primeira_parcial_ms`, que é a volta da rede
mais o servidor, sem a síntese.

## Previsões, antes da medida

- **P1.** Braço A: mediana do TTFA abaixo de 800 ms. A resposta sai do
  servidor em menos de 10 ms; o resto é rede e a partida do TTS.
- **P2.** Braço A: `primeira_parcial_ms` com mediana abaixo de 150 ms.
- **P3.** A diferença entre as medianas das três repetições do mesmo braço
  fica abaixo de 20%.
- **P4.** Braço B: mediana do TTFA nas perguntas de manual entre 1,0 e 2,5 s,
  acima do braço A, porque o primeiro som espera a primeira frase do modelo.
- **P5.** Recusa e luzes do painel não ficam mais lentas com o LLM ligado: o
  modelo só entra nas perguntas de manual.

## Ameaças, declaradas antes

- Pergunta digitada e sem acento: não mede o reconhecimento de fala nem o
  efeito do acento na busca. O TTFA "do fim da fala" fica para os óculos.
- Uma rede doméstica, um telefone, um notebook. O número é deste arranjo.
- O marco do primeiro som vem do `onStart` do TTS, alguns ms antes do
  alto-falante (K5).
- Automação por `adb`: o toque de envio não tem a variação de um dedo.
- Groq tem latência variável por hora do dia; as três repetições do braço B
  rodam em sequência, na mesma hora.

## Resultado do braço A (26/11, sem LLM)

90 turnos em 3 repetições de 30 perguntas, das 22h56 às 23h30; servidor no
commit 54b1129, aplicativo na tag `app-congelado-c2`. Nenhum turno sem
`primeiro_som_ms` (0/90).

| Recorte | n | Mediana (ms) | p90 (ms) | Mínimo e máximo |
|---|---|---|---|---|
| TTFA do envio, todos | 90 | 228 | 290 | 86 a 387 |
| Com resposta | 63 | 241 | 304 | 96 a 387 |
| Com recusa | 27 | 120 | 203 | 86 a 214 |
| Domínio símbolos | 30 | 259 | 333 | 96 a 387 |
| Domínio manual | 24 | 238 | 260 | 198 a 265 |
| Domínio conect2ai | 9 | 257 | 284 | 209 a 302 |
| Repetição 1, 2 e 3 | 30 cada | 230, 223, 236 | 305, 277, 300 | |
| Primeira parcial, todos | 90 | 56 | 72 | 39 a 85 |

Por repetição, 9 das 30 perguntas foram recusadas, 8 foram ao manual, 10 aos
símbolos e 3 à telemetria (o desfecho é o que o servidor decidiu, com as
perguntas digitadas sem acento).

Previsões: P1 confirmada (228 ms, abaixo de 800); P2 confirmada (56 ms, abaixo
de 150); P3 confirmada para o braço A (230, 223 e 236 ms, menos de 6% de
diferença). Registro: linhas 2605 a 2641.

## Resultado do braço B (26/11 para 27/11, com LLM)

90 turnos em 3 repetições, das 23h32 às 0h08; servidor no commit 8eaafda com
`LLM_PROVEDOR=groq` (`openai/gpt-oss-20b`), limiar padrão de 0,275; mesmo
aplicativo. Nenhum turno sem `primeiro_som_ms` (0/90).

| Recorte | n | Mediana (ms) | p90 (ms) | Mínimo e máximo |
|---|---|---|---|---|
| TTFA do envio, todos | 90 | 250 | 882 | 95 a 1424 |
| Domínio manual | 24 | 851 | 931 | 209 a 1424 |
| Domínio símbolos | 30 | 263 | 318 | 102 a 374 |
| Domínio conect2ai | 9 | 271 | 287 | 198 a 294 |
| Com recusa | 27 | 108 | 205 | 95 a 227 |
| Repetição 1, 2 e 3 | 30 cada | 248, 255, 244 | 878, 882, 832 | |
| Primeira parcial, manual | 24 | 685 | 758 | 541 a 1217 |

Previsões: **P4 refutada**, a favor do sistema (851 ms no manual, abaixo do
piso previsto de 1,0 s); P5 confirmada (símbolos 263 contra 259 ms e recusa 108
contra 120 ms, sem piora); P3 confirmada também no braço B (248, 255 e 244 ms).
Nenhum turno acima de 1,5 s. Registro: linhas 2642 a 2678.

O que a medida não diz: quantas das respostas de manual estão corretas (isso é
o julgamento, não a latência), nem o TTFA a partir do fim da fala.
