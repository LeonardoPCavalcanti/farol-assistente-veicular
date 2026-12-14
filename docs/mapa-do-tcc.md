# Mapa do TCC: perguntas, evidência e lacunas

Escrito em 31/10/2026. Liga cada pergunta de pesquisa (seção 1 da
arquitetura) ao que já está medido, com a situação da tabela de afirmações,
e diz o que falta para cada uma ser respondida no texto. Um número só aparece
aqui se tiver linha na tabela; as ameaças estão em `ameacas-a-validade.md`.

**Pergunta principal.** Óculos inteligentes de consumo podem funcionar como
interface de voz reutilizável para aplicações de terceiros em Android, com
latência e acurácia compatíveis com uso ao volante?

## Situação por pergunta derivada

| Pergunta | Situação | O que sustenta hoje | O que falta |
|---|---|---|---|
| Q1. Gatilho hands-free para usuário brasileiro, e em que idioma | **aberta, depende dos óculos** | ADR 14: invocação só em inglês (EUA), Speech experimental e não publicável, nome registrado diferente do produto | T1 a T5 do plano de validação; 20 aberturas por nome candidato (Car Mentor, Dash Guide, Car Manual); conferir país no Developer Center |
| Q2. Reconhecimento: ASR dos óculos ou STT próprio via HFP | **parcial** | reconhecedor do Android: o pedido de silêncio menor é ignorado (1015 contra 1028 ms, n = 8); custo de o app decidir o fim da fala, mediana 296 ms; curva de ruído do Whisper por domínio; no manual limpo, o whisper-large-v3-turbo e o viés pelo léxico da camada dão 5/24 cada, contra 3/24 do small e 8/24 do texto, sem significância e sem somar; as perguntas que o turbo erra são erradas do mesmo jeito pelo small, o que aponta para a voz; com Kokoro e texto acentuado (04/11) os dois ficam em 6/24, WER limpa 5,6% e 2,5%, e sobram nome e sigla estrangeiros (G056, G062); com ruído de cabine real (DEMAND) na mesma SNR da banda, a WER no SNR -5 cai à metade da do rosa e o turbo fica quase plano (7/24 no manual); o microfone dos óculos chega a 8 kHz pelo HFP (documentação do toolkit), e o corpus foi transcrito a 16 kHz (banda estreita em medida); o Speech dos óculos transcreve no idioma do Meta AI e não tem campo de idioma (#209, confirmado em 29/10) | T6 e T7 (Speech com o Meta AI em português, rota HFP com o Meta AI em inglês, viés de contexto) nos óculos; o mesmo corpus no reconhecedor do Android |
| Q3. Orçamento de latência e gargalos controláveis | **parcial; a bancada varia entre rodadas, aparelho aberto** | pela bancada do repositório (`npm run latencia`, linhas 939 a 958), no manual: TTFT 638, primeira frase 662, TTFA de artigo 774, fim 992 ms de mediana em 31/10 às 3h46, com a busca lexical na prática (o registro dizia híbrido; corrigido em 04/11), e TTFT 846, TTFA de artigo 996 ms na mesma configuração em 04/11 às 22h16 (linhas 1575 a 1594), sem mudança de código: o número da nuvem varia com a hora. Só nas respondidas, o TTFA de artigo das três rodadas dá 776, 964 e 999 ms, e 0, 1 e 3 de 24 turnos passam dos 2 s da ADR 7 (linhas 1990 a 2016): a meta por turno não é garantida pela nuvem, e a previsão L4 caiu. O primeiro token é 82% do TTFA e a voz custa 139 ms depois do corte na vírgula; rotear em processo 0,007 a 0,25 ms por domínio (a decomposição de 29/10, feita com rascunho fora do repositório, está superada) | TTFA nos óculos (T8), com o marco de primeiro som corrigido no app; 3 a 5 rodadas em horas diferentes para a dispersão; TTFA do domínio novo contra o do manual |
| Q4. Acurácia contra o gabarito, e se ela se mantém com outro domínio | **parcial; roteamento firme, resposta provisória** | roteamento 45/62 [60%, 82%]; símbolo 19/20; recusa 14/14; página certa nos 4 trechos 20/24; telemetria 3/4 e 0/58 de roubo; inventado 3/25 (piso) | julgamento cego do Leo (S3C e S5, as 48); reserva no marco; gabarito do domínio novo maior que 4 perguntas |
| Q5. Custo de plugar um domínio | **núcleo firme** | 0 linha no aplicativo (tag `app-congelado-c1`), 2 de fiação, 4 no contrato (`base.js`) e 6 novas e 2 apagadas na ferramenta de medida, provedor de 104 linhas (75 sem comentário e linha em branco); o que vazou está descrito (rótulo fora do contrato, vírgula decimal, texto de recusa no roteador) | horas não foram cronometradas (os commits do domínio saíram em lote, em 4 minutos, e não servem de cronômetro); TTFA do domínio novo contra o do manual |

## Hipóteses de trabalho, e o que os dados já dizem delas

- **H1, a camada é camada (Q5).** Um domínio novo entra sem tocar o
  aplicativo. *Sustentada*: 0 linha, com a medida refeita no HEAD pela
  conferência de 31/10. O custo apareceu do lado do servidor, e é o achado:
  o contrato do domínio não tinha `rotulo`, e o corte de frase partia
  número decimal. **A camada compõe, mas não de graça:** com o segundo
  domínio veio a primeira interferência medida entre domínios. O vocabulário
  portado do Glasses2Car leria 41% dos trechos do próprio manual como
  telemetria, e 16 de 20 sondas de manual com essas palavras iam para o
  conect2ai (plano de interferência, 05/11). Palavra inteira e o manual antes
  baixam para 8/20 com o dev igual, e são o padrão. Mas 5 das 8 sondas de
  segurança ("posso continuar dirigindo?") seguem roubadas em qualquer ordem:
  o manual recusa, e o domínio seguinte recebe a pergunta com confiança 1.
  A guarda de segurança (05/11, padrão) baixou isso para 1/8, e para 0/10
  em sondas de teste novas, sem mudar telemetria nem dev. A régua comum de
  cobertura, tentada antes, foi recusada porque derrubava a telemetria.
  Sob ruído houve 1 roubo, por `conducao`, numa das 174 transcrições do SNR -5
  (as mesmas 58 perguntas sob 16 transcrições somam 928, que não é amostra
  de 928). Interferência é propriedade da camada, não de um domínio, e está no
  contrato: uma confiança constante deixa o domínio novo transformar recusa
  em resposta errada. A pergunta de escala (o
  roteamento dos domínios existentes degrada quanto a cada domínio novo?) só
  se mede com um terceiro domínio, e fica no fim da ordem abaixo.
- **H2, determinístico primeiro (Q4).** Perguntas de símbolo e de dado
  gravado se respondem sem LLM, com erro perto de zero. *Sustentada no
  texto*: 19/20 e 3/4; *sob ruído*, as perguntas de símbolo roteadas para o
  domínio de símbolos (roteamento, não identificação; 20 perguntas, 3 sorteios
  de ruído) ficam em 60/60 em SNR 20 e 10, 59/60 em SNR 5, 56/60 em SNR 0 e
  41/60 em SNR -5 (linhas 896 a 916).
  A camada determinística tem um modo de falha próprio: palavra genérica do
  vocabulário rouba pergunta de outro domínio ("direção"). E o alerta de
  parada do manual, que o gabarito nunca mediu, chega em 4 das 14 situações
  de "Não prosseguir" numa medida de um turno (plano do alerta, 05/11).
- **H3, recuperar antes de gerar (Q4).** A informação certa chega ao LLM na
  maioria das perguntas de manual. *Sustentada para a chegada* (20/24 nos 4
  trechos), *aberta para o uso* (depende do julgamento humano).
- **H4, mais contexto troca acionável por cautela (Q4).** A seção inteira
  reduz conclusão falsa e incorreta e reduz executável. *Tendência, não
  efeito*: as três diferenças vão no sentido previsto e nenhuma é
  significativa com 15 perguntas (p de 0,25 a 0,50).
- **H5, a latência que o desenvolvedor controla está na geração e na voz
  (Q3).** *Sustentada em bancada*: rotear custa menos de 1 ms, o primeiro
  token é 82% do TTFA de artigo (774 ms de mediana em 31/10, 996 ms na
  mesma configuração em 04/11, sem mudança de código) e a voz soma 139 ms.
  Falta medir nos óculos.
- **H6, escolher entre recuperadores rende mais que melhorar um (Q4).**
  *Hipótese, sem medida.* No modo conectado, lexical e híbrido empatam
  (12/24 e 11/24) e discordam em 9 das 24. O oráculo que escolhesse o melhor
  por pergunta chegaria a 16/24, acima do critério de atendimento de 14/24
  registrado em 28/10. Então, se o veredito se confirmar, a informação para
  atender o critério está nos dois recuperadores, e o que falta é um
  seletor por pergunta (confiança de cada um, concordância de rank,
  comprimento da consulta), não um limiar melhor. Três ressalvas:
  - o oráculo usa o veredito, que o sistema não tem;
  - o veredito ainda é provisório (juiz A);
  - um seletor treinado em 24 perguntas do dev é ajuste ao dev, e só a
    reserva diria quanto ele generaliza.

  Depende do julgamento cego.

## Capítulos, e de onde cada um sai

| Capítulo | Fonte no repositório |
|---|---|
| Introdução e motivação | arquitetura, seções 1 e 13 (posicionamento contra o Glasses2Car) |
| Fundamentação | ADRs 2, 3, 6, 7, 11 e 12 (voz, recuperação, domínio plugável, latência, offline, "não entendi") |
| Trabalhos relacionados | arquitetura, seção 13; relatório do DAT |
| Método | gabarito e divisão dev/reserva (seção 10.2), registro de experimentos, previsões antes da medida, rigor estatístico (plano de 31/10), conferência das afirmações |
| Arquitetura e implementação | arquitetura, seções 2 a 6 |
| Resultados | tabela de afirmações, uma seção por pergunta, com intervalo |
| Ameaças à validade | `ameacas-a-validade.md` |
| Conclusão | H1 a H6 acima, com a situação de cada uma no fechamento |

## Ordem do que falta, pelo que destrava mais

1. **Julgamento cego do Leo** (S3C, S5 e as 48): transforma Q4 de
   provisória em firme e mede o kappa (ameaça I3). Não depende de nada.
2. **Óculos** (T1 a T8): única via para Q1 e para a metade de Q2 e Q3 que
   falta. Depende do nome registrado e do Developer Center.
3. **Reserva no marco**: mede o tamanho do ajuste no dev (ameaça I1).
4. **Pergunta de segurança protegida do domínio seguinte.** As sondas de
   05/11 já mediram o roubo que o dev não via; falta o mecanismo que impede o
   conect2ai de receber o que o manual recusou (contrato de confiança
   comparável, ou o alerta de dois turnos), com plano próprio.
5. **Catálogo de símbolos conferido pelo autor** nos três casos do plano do
   alerta (símbolos 20, 25 e 35) e nos 35 textos de orientação (0/35
   conferidos).
6. **Escala da interferência (H1)**: um terceiro domínio, mesmo que pequeno,
   e o roteamento dos dois existentes medido antes e depois, com a previsão
   escrita antes. Com dois domínios: 16/20 sondas roubadas de partida, 8/20
   com o padrão de 05/11.
