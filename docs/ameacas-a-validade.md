# Ameaças à validade

Rascunho da seção de ameaças do TCC, escrito em 31/10/2026 a partir do que já
está medido no repositório. Segue as quatro categorias de Wohlin et al.
(*Experimentation in Software Engineering*, 2012): conclusão, interna,
construto e externa. Cada ameaça diz **a evidência** (onde ela aparece
medida), **o que a mitiga** e **o que sobra**. Ameaça sem evidência não entra:
entra como pergunta aberta no fim.

Números com a linha do registro estão em `docs/tabela-de-afirmacoes.md`.

## 1. Validade de conclusão

A relação medida entre tratamento e resultado é real, ou é ruído?

**C1. Amostras pequenas.** O dev tem 62 perguntas: 24 de manual, 20 de
símbolo, 14 fora de escopo, 4 de telemetria; as comparações de resposta
gerada usam as 15 de ação.
- Evidência: o intervalo de Wilson de 13/15 é [62%, 96%]; o de 3/4 é
  [30%, 95%]. Nenhuma das três diferenças da rodada 4 é significativa
  (McNemar exato, p de 0,25 a 0,50), e para detectar a de executável com
  poder 0,8 seriam precisos 57 pares (plano de rigor estatístico, E2).
- Mitiga: todo número vai ao texto com o intervalo; as comparações pareadas
  usam McNemar exato; a redação proibida ("melhora" sem teste) está escrita
  no plano de rigor.
- Sobra: as conclusões sobre resposta gerada são de tendência, não de
  efeito. Zero observado se escreve como limite: 0/58 é "no máximo 6%", e
  só a partir de 73 perguntas o limite cai abaixo de 5%.

**C2. Muitos braços sobre o mesmo dev.** S1 a S5, lexical e híbrido, limiar,
vocabulário, seção: tudo medido nas mesmas 62.
- Evidência: o registro tem mais de 900 linhas, quase todas do dev.
- Mitiga: cada rodada tem hipótese e regra commitadas antes da medida
  (o padrão "hipóteses registradas antes de medir" vem desde o plano de
  26/10), e previsões que falham ficam escritas como falhas (E2 do
  rigor, N2 do ruído, uma da rodada 4). A reserva (28 perguntas) só se mede
  em marco.
- Sobra: não há correção formal para comparações múltiplas. Como nenhuma
  diferença é declarada significativa, isso não infla nenhuma conclusão,
  mas também impede usar o dev para afirmar qualquer efeito.

**C3. Geração não determinística.** Os braços congelados que sustentam as
afirmações (linha de base, lexical e híbrido 0,10, S1 a S4, em
`dados/julgamento/t1`) gravam temperatura 0. Só o congelado de 26/10 tem 0,2.
Os braços S3C e S5 da rodada 4 não gravaram nem temperatura nem busca: o
congelador de continuação usava o padrão do ambiente (0,2 sem
`LLM_TEMPERATURA`) e não registrava o valor (corrigido em 05/11; o nome dos
arquivos e o plano dizem lexical). Temperatura 0 na Groq não garante a mesma
resposta duas vezes, e nenhum braço se regerou igual.
- Mitiga: o artefato é o congelado (`dados/julgamento/t1`), não o comando;
  toda métrica sobre resposta gerada se refaz sobre o congelado, e a
  conferência de 31/10 refez 100 de 100 linhas, de 11 ferramentas, no
  código de hoje.
- Sobra: a variabilidade entre gerações não está medida. Um segundo
  congelado do mesmo braço daria a dispersão; não foi feito.
- **Também a voz sorteia.** O Piper (VITS) sorteia o ruído dentro do onnx,
  sem semente: quatro sínteses da mesma frase deram quatro durações
  (plano do viés do ASR, 31/10). O corpus t2 é um sorteio só da voz. O hash
  dele está commitado, então o número se confere, mas não se regenera. O
  corpus do viés guarda o áudio limpo (`dados/asr/audio-vies`), e todos os
  braços leem o mesmo sorteio. A diferença entre os dois sorteios no mesmo
  ASR é a dispersão que o 2/24 carrega.

## 2. Validade interna

O efeito vem do tratamento, ou de outra coisa que mudou junto?

**I1. Ajuste no dev.** Vocabulário, limiar, ordem do roteador e chaves do
escore foram escolhidos olhando o dev.
- Evidência: o README registra que o limiar de 22/10 foi escolhido sobre as
  90 perguntas, com a reserva dentro; o vocabulário, o gabarito e a divisão
  dev/reserva entraram no mesmo commit (9525f9e) e o histórico não diz o que
  veio antes (plano de validação, adendo 4).
- Mitiga: depois de 22/10 nenhum parâmetro foi escolhido pela reserva; as
  ferramentas de medida recusam a reserva (e o conjunto "tudo", que a
  contém), e só a aceitam as que têm `--marco`.
- Sobra: o número do dev é otimista por construção, e o da reserva mede
  generalização para perguntas não usadas no ajuste, não independência total
  do vocabulário.
- **Medido em 26/11 (marco da reserva).** Com a montagem de produção, lexical
  e sem LLM, o roteamento deu 21/28 (75%) [57%, 87%] na reserva contra 45/62
  (73%) [60%, 82%] no dev; recusa fora de escopo 6/6; luzes do painel 10/10;
  roubo para a telemetria 0/27; falso alarme 0/28. As seis previsões,
  escritas e commitadas antes da medida, se confirmaram. Nessas métricas o
  dev não se mostrou otimista. O que o marco não mede: as respostas geradas
  com LLM, cujo julgamento da reserva segue lacrado, e diferenças pequenas,
  que 28 perguntas não resolvem.

**I2. Juiz da mesma família do gerador.** Os vereditos de resposta gerada
(juízes x, c, a5, a) são do gpt-oss-120b, julgando respostas do gpt-oss-20b.
- Evidência: a tabela marca todas essas linhas como `provisório`.
- Mitiga: os vereditos ficam lacrados até o Leo julgar às cegas; o hash de
  cada arquivo lacrado está commitado (`entradas-locais.sha256`), então o
  veredito que produziu o número não pode ser trocado depois sem a
  conferência acusar.
- Sobra: até o julgamento humano, nenhuma afirmação sobre qualidade de
  resposta é firme.

**I3. Leitura das classes pelo avaliador.** Um kappa de 0,04 entre o Leo e
os juízes, antes de c7c94f0, era leitura das classes pelo sentido comum, não
discordância de mérito.
- Mitiga: desde c7c94f0 o console mostra a definição de cada classe no
  botão de julgar.
- Sobra: o kappa depois da mudança ainda não foi medido.

**I4. Instrumento quebrado lido como resultado.** Já houve sessão com 99
reprovações falsas por artefato de medida.
- Mitiga: todo teste novo é conferido com o defeito de volta e tem de
  reprovar por asserção; toda medida nova com resultado limpo demais tem
  rodada de controle (em 31/10: a conferência apontada para o congelado
  errado acusou as três linhas que mudam; o roteador do ruído, no texto do
  gabarito, reproduziu a ablação). A tabela de afirmações tem teste que
  confere cada fração contra a linha de registro citada (39 linhas).
- Sobra: ferramenta de medida antiga, escrita antes da regra, pode ter
  defeito que ninguém procurou.

**I5. Código medido com arquivo modificado.** Parte do registro tem commit
`+mod`.
- Evidência e mitigação: explicada na tabela; o arquivo modificado era o
  `bruto.jsonl` do piloto, que nenhuma medida lê, e a conferência de 31/10
  refaz essas linhas no HEAD limpo de código.

## 3. Validade de construto

A métrica mede o que o texto diz que ela mede?

**K1. Página citada como prova de fundamentação.** "Página certa nos 4
trechos" mede se a informação chegou ao LLM, não se a resposta a usou.
- Evidência: a seção não muda a página citada (top-1 12/22 e top-4 18/22
  com e sem a chave), mas muda a conclusão falsa.
- Sobra: recuperação e resposta se reportam separadas, e nunca uma pela
  outra.

**K2. "Inventado" é piso.** A métrica sem juiz conta número e sigla que não
estão nos trechos (3/25 no braço N); não vê afirmação inventada sem número.
- Sobra: é escrito como piso, não como taxa de alucinação.

**K3. Roteamento certo não é resposta útil.** O roteador pode acertar o
domínio e o domínio responder mal (ou recusar).
- Mitiga: roteamento e atendimento são métricas separadas desde a ablação.

**K4. Recusa grava confiança 1.** No congelado, a recusa aparece com
confiança 1; o motivo só se mede chamando o domínio.
- Sobra: qualquer análise de confiança tem de separar recusa antes.

**K5. Latência: três TTFA.** O tempo até o primeiro áudio tem três origens
(ADR 7b), e o custo de rotear em processo (0,007 a 0,25 ms) não é o que o
motorista sente. Com Ollama, `prompt_eval_duration` subnotifica a leitura
do prompt; mede-se pela parede com prompt inédito.
- Sobra: toda latência no texto diz qual das origens e qual relógio.
- **O TTFA do aparelho era otimista até 05/11.** Na tag `app-congelado-c1` e
  antes dela, o `primeiro_som_ms` do aplicativo era marcado antes de
  `tts.speak` e antes da primeira escrita no AudioTrack (auditoria de 05/11).
  Todo número de aparelho medido com essa versão carrega essa ressalva.
  Depois da tag, o marco mudou:
  - no TTS, vem do `onStart` do motor, quando a fala começa a tocar;
  - no PCM, vem da posição tocada da trilha (`AudioTrack.getTimestamp`, ou a
    cabeça de reprodução enquanto o carimbo não estabiliza).

  Os dois ficam alguns ms antes do alto-falante, nunca antes da escrita. Os
  números de antes e de depois não se comparam sem dizer isso. O
  `aplicativo/` deixou de ser igual ao da tag, e uma medida nova de aparelho
  pede tag nova.
- **TTFA de todas as perguntas mistura a taxa de recusa.** A recusa sai em
  73 a 124 ms. Comparar configurações exige separar por desfecho (desde
  73a3bbd).

**K6. O alerta de parada não era medido.** O gabarito tem a coluna
`alerta_esperado`, e nenhuma ferramenta a lia; todas as perguntas que a
preenchem são de símbolos.
- Evidência (plano `2026-11-05-alerta-de-parada`): o "Não prosseguir" das 14
  situações do manual chega com alerta em 4/14 numa medida de um turno; 5
  viram pergunta de cor, e 3 identificam um símbolo sem a marca de parada.
- Em dois turnos (plano `2026-11-05-alerta-em-dois-turnos`), o alerta chegou
  a 6/14. No freio, o diálogo jogava fora a pergunta de volta estreita, com o
  alerta, e pedia o desenho. Corrigido o diálogo, chega a 8/14. Esse número é
  de desenvolvimento, porque o defeito foi achado nas mesmas sondas. Em
  sondas novas, as luzes que mandam parar chegam ao alerta em até dois
  turnos em 6/7, sem alarme falso em 7 luzes que não mandam (0/7).
- Sobra: o alerta do manual não é afirmação firme do trabalho até a
  conferência do catálogo pelo autor (símbolos 20, 25 e 35); e a pergunta
  de segurança que não fala em luz cai na recusa do manual sem o alerta.

## 4. Validade externa

O resultado vale fora das condições do experimento?

**E1. Um carro, um manual, um idioma.** VW Polo 1.0 TSI 2019, manual em
português, gabarito escrito pelo projeto, não por motoristas.
- Sobra: generalização a outro manual exige outro índice e outro gabarito;
  o vocabulário é deste carro.

**E2. Reconhecimento de fala sintético.** Os números de ruído desta fase
vêm do Whisper small sobre a voz `pt_BR-faber-medium` do Piper
(`dados/asr/transcricoes-dev-t2.json`), com ruído rosa de SNR 20 a -5.
- Evidência: no limpo do Whisper o manual cai de 8/24 para 2/24, com
  transcrições como "Fala testar o seta dos pneus do meu carro".
  Com o whisper-large-v3-turbo (WER de 14%) o manual vai a 5/24, e a
  G031 continua errada do mesmo jeito ("Rola pessoal seta dos pneus"): parte
  da perda é da voz, não do ASR (plano do viés do ASR, 31/10).
- Medido em 04/11 (plano `2026-11-04-voz-e-acento`): o gabarito é escrito
  sem acento e a voz lia "pressao". Com a voz Kokoro e o texto acentuado, a
  WER limpa cai para 5,6% no small e 2,5% no turbo, e os dois ficam em 6/24
  no manual. Nenhum par é significativo. O que sobra contra o texto (8/24) são
  "Think Blue" e "ESS", nome e sigla estrangeiros. Sob ruído forte a voz pesa
  mais: no SNR -5 a WER do turbo é 94,9% com o Piper e 18,5% com o Kokoro
  acentuado. A curva de ruído medida com o Piper é pessimista por causa do
  instrumento.
- Medido em 05/11 (plano `2026-11-04-ruido-de-cabine`): com ruído de cabine
  real (DEMAND TCAR) na mesma SNR da banda da fala, a WER no SNR -5 cai à
  metade da do rosa (21,6% contra 42,6% no small, 7,7% contra 18,5% no
  turbo), e o turbo fica quase plano (manual de 6/24 a 7/24). O ruído rosa
  também era pessimista. Na escala ponderada em A da CAVEMOVE, as condições de
  cabine de snr5 a snr-5 cobrem um VW de 40 a 90 km/h com janelas fechadas.
- **Banda estreita.** A documentação do toolkit da Meta diz que o microfone
  dos óculos chega ao app pelo HFP a 8 kHz mono. Todo o corpus acima foi
  transcrito a 16 kHz, então mede um canal melhor que o real. Medido no
  turbo com cabine (plano `2026-11-05-banda-estreita`, linhas 2063 a 2164):
  - até 0 dB, as bandas empatam;
  - no snr-5, a WER vai de 7,7% para 20,6% e o manual de 7/24 para 3/24;
  - no small, a estreita piora a partir de 5 dB, e no snr-5 a WER vai de
    21,6% para 67,3%.

  Os números de 16 kHz do snr-5 são otimistas para os óculos. O canal foi
  simulado por reamostragem, sem codec.
- **Microfone aberto sem fala** (plano `2026-11-05-entradas-sem-fala`):
  - o turbo transcreve texto em 310 de 310 clipes sem fala, até em silêncio
    digital, quase sempre "E aí";
  - o roteador recusa todos, e nenhum vira resposta;
  - o campo `no_speech_prob` da Groq é sempre 0, então não serve de filtro;
  - o small local inventa texto em 199/310 (créditos de legenda), o campo
    passa de 0,6 em todos os 199, e o roteador também recusa todos.

  No caminho HFP, um VAD antes do reconhecedor é requisito.
- **Portão de voz** (plano `2026-11-05-portao-de-voz`): o Silero v6 com as
  opções padrão deixa passar 1 de 620 clipes sem fala, mas na cabine em
  snr-5 barra 13/62 perguntas em banda larga e 27/62 em banda estreita, e o
  turbo acertaria 7 e 13 delas. O portão troca o turno fantasma por pergunta
  perdida no ruído forte, e o custo é maior no canal do HFP. O limiar não foi
  ajustado.
- Sobra: o reconhecedor do produto é o do Android (e o da Meta, nos
  óculos), com voz real, codec do HFP e microfone na haste. Os números medem
  a forma da curva, não o desempenho no carro.

**E3. Segundo domínio com uma viagem e vocabulário genérico.** A telemetria
é uma viagem de 12 minutos (702 amostras) de um carro.
- Evidência: o vocabulário portado do Glasses2Car tem `direcao` e
  `conducao`; "a direção está pesada" vai para a telemetria em vez do
  manual (sonda conferida no roteador, plano do segundo domínio sob ruído).
  O 0/58 de roubo vale para o dev, não para pergunta de manual sobre a
  direção.
- Medido em 05/11 (plano `2026-11-05-interferencia-entre-dominios`): 41% dos
  trechos do manual conteriam uma palavra do vocabulário; em 20 sondas de
  manual com essas palavras, 16 iam para a telemetria. Palavra inteira e o
  manual antes do conect2ai baixaram para 8/20, com o dev igual, e são o
  padrão desde então. Mas 5 das 8 sondas de segurança ("posso continuar
  dirigindo?") seguem roubadas em qualquer ordem: o manual recusa e o domínio
  seguinte recebe a pergunta, com confiança 1.
- Corrigido em 05/11 pela guarda de segurança (plano
  `2026-11-05-guarda-de-seguranca`, padrão desde então). O manual segura a
  pergunta que cita um componente de caso de "não prosseguir". Resultados:
  - sondas de teste novas: 0/10 roubadas;
  - antigas: 1/8;
  - telemetria e dev sem mudança.

  Antes, a régua comum de cobertura foi tentada e recusada, porque derrubava
  a telemetria. Sobra a pergunta de segurança sem termo da lista ("cheiro de
  queimado", "o motor esquentou"), que a guarda não vê.
- Sobra: o resultado de 0 linha no aplicativo é sobre a camada, e é
  robusto; o de roteamento é sobre este vocabulário e este gabarito, e o
  contrato de domínio (confiança constante) deixa o domínio novo transformar
  recusa em resposta errada.

**E4. Óculos ainda não medidos.** O gatilho depende da capacidade Speech do
DAT, experimental e não publicável, e a invocação "Hey Meta, open the ...
app" só funciona em inglês (EUA).
- Sobra: nenhum número dos óculos está no texto ainda; o protocolo v1 foi
  desenhado para não depender deles (ADR 14).

**E5. Uma máquina, um provedor.** Latências de bancada são de um notebook e
do Groq, a partir de Natal.
- Evidência: três rodadas do mesmo caminho, sem mudança de código, deram
  TTFA de artigo das respondidas de 776, 964 e 999 ms (medianas), e 0, 1 e 3
  de 24 turnos acima dos 2 s da ADR 7.
- Sobra: valem como ordem de grandeza e como decomposição relativa; a meta de
  2 s por turno não é garantida pela nuvem.

**E6. Nenhum teste em veículo, por decisão.** Desde 04/11 não há acesso ao
Polo, e em 06/11 ficou decidido que não haverá carro até o fim do trabalho: o
cartão B9 está encerrado, não adiado. Nenhum número deste trabalho vem de um
carro em movimento: o ruído de cabine é da DEMAND (outro carro, outra cidade,
uma gravação), a escala de velocidade vem da CAVEMOVE, publicada, e a luz acesa
vem de painéis simulados (E7).
- Sobra: o texto declara isso na metodologia, e as condições de ruído são
  apresentadas como faixa de referência, não como medida do Polo.

**E7. Painel simulado não é painel real.** A identificação por imagem se mede
sobre painéis gerados a partir dos 35 recortes do manual (plano de 06/11).
Três limites:
- o casamento por molde compara o painel com os mesmos recortes que o
  geraram, e as distorções reduzem a vantagem sem eliminá-la: o número dele é
  teto, não medida de campo;
- reflexo, ângulo e sujeira são aproximações; não há foto do Polo;
- o glifo impresso no manual pode diferir da lâmpada acesa, e os símbolos 26
  e 27 têm o mesmo glifo, separados só pelo contexto.
- Sobra: a comparação entre os dois braços no mesmo conjunto vale; o valor
  absoluto de cada um não se transfere para o carro.

## Perguntas abertas, sem evidência ainda

- A dispersão entre duas gerações do mesmo braço (C3).
- O kappa humano contra juiz depois da definição na tela (I3).
- A reserva com as respostas geradas por LLM (o marco de 26/11 mediu só as métricas objetivas, sem LLM).
