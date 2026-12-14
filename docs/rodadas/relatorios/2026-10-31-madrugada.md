# Madrugada de 31/10/2026

Das 02:36 às 03:00, horário de Natal. Ordem da revisão de 31/10: nome
registrado, indexação por seção, segundo domínio, métricas de treino. Nada
foi empurrado: `main` local está 19 commits à frente de `origin/main`
(7a5c649), e o push espera autorização.

## 1. Nome registrado e lista de países (ADR 14, bc85d38)

As discussões #209, #211 e #225 foram relidas. Confirmam a revisão: não há
aprovação a esperar, o teste de voz é em canal Beta com Developer Mode
desligado, o lançamento só foi validado em inglês (US), e a conversa pode ser
em pt-BR pelo Speech. Duas coisas novas:

- **A ADR 1 lia a frase da Meta ao contrário.** Dizia que nomes **com** "AI"
  eram reconhecidos melhor; a frase é "Names without "AI" in them are
  recognized more reliably". Corrigida.
- **O Speech não pode ser publicado.** "available in the development and beta
  release channels only, so you can build and test with it, but apps that
  use it can't be published yet." Vai para as limitações.

Decisão registrada: "Farol" fica como nome do produto e da tela; o nome
**registrado** é outro, em inglês, sem "AI" e sem marca. Candidatos: **Car
Mentor**, Dash Guide, Car Manual. O protocolo v1 basta, e não se faz v2.

**País:** o Brasil aparece na lista "AI glasses supported countries" pelo
trecho que o buscador indexou; a página da Meta só abre com JavaScript e não
foi lida inteira. A #225 está sem resposta da Meta.

**Para você:** escolher o nome; conferir se o Wearables Developer Center abre
na sua conta e deixa criar canal Beta (se deixar, o bloqueio por país não
existe aqui).

## 2. Recuperação por seção, rodada 4 (dc5aa9e)

Os juízes que a falta de memória derrubou foram retomados e terminaram sem
erro.

| | Executável | Conclusão falsa | Incorreta |
|---|---|---|---|
| 4 trechos (S3C / S3) | 13/15 | 4/15 | 5/15 |
| Seção inteira (S5) | 11/15 | 1/15 | 2/15 |

Previsões: 2 de 3 (a de "nenhuma conclusão falsa" falhou por 1). A seção troca
um erro por outro: menos resposta que termina como se estivesse completa,
menos incorreta, e 2 executáveis a menos (um deles é a G052 recusada).
Provisório: 15 perguntas, juízes da mesma família do gerador. A chave fica
desligada até o seu julgamento.

**Correção para a revisão:** a hipótese "G038, G050, G061 e a do pneu
passam a acertar a página" não se aplica. A seção muda o que o LLM lê, não o
ranking; top-1 12/22 e top-4 18/22 ficam iguais com a chave ligada.

## 3. Segundo domínio, com o diff medido (fc42e1e a 531e9ee)

A API ao vivo do Conect2AI não está acessível daqui, mas o laboratório
publicou duas viagens reais gravadas pelo App2Car em
`conect2ai/WPMC-2026-Glasses2Car` (licença MIT). O domínio `conect2ai`
responde sobre a última delas (distância, tempo, velocidade, tanque) e diz
que não registrou o que a gravação não mede (emissão; comportamento só vem
como código sem legenda). As palavras que decidem a intenção foram portadas
do `VoiceIntent.swift` do Glasses2Car, sem acréscimo, porque eu já tinha lido
o texto das cinco perguntas do gabarito, inclusive a da reserva.

| Previsão (commitada antes do código) | Medido |
|---|---|
| Aplicativo: zero linha | **0 linhas** |
| Fiação no servidor até 3 linhas | **2** |
| Telemetria do dev: 3 de 4, G089 erra | **3/4**, a G089 vai para o manual |
| Outras 58 do dev: no máximo 1 muda | **0/58** |
| Turno pelo WebSocket com a mensagem do app | volta de `conect2ai` |

**O que vazou, e é o melhor resultado da noite:**

1. O turno manda ao app um `rotulo` de cada domínio que o contrato em
   `base.js` não documentava. Achado pelo teste, não pela leitura. Documentado.
2. **Defeito real na camada de voz:** o corte da primeira frase partia na
   vírgula decimal, "5,6 quilômetros" saía "5, 6" na tela e na voz. O manual
   quase não tem número com vírgula, então ninguém tinha visto. Corrigido em
   cfcdfdf, com teste que falha sem a correção.
3. A recusa do roteador diz "Não encontrei isso no manual do carro": texto de
   domínio dentro da camada genérica. Anotado, não mudado.

## 4. Métricas de treino (Emenda 3, bc99cf7; ferramenta, e7d4da2)

A Emenda 2 já tinha L0 na mesma quantização, sem divisão de validação e com
os recusados por tamanho contados. A Emenda 3 acrescenta: trechos congelados
(L0 e L1 leem os mesmos trechos que o N leu), específico inventado, formato,
tokens estimados, a divisão dentro e fora do treino, e a previsão 5 (formato
mexe, qualidade não, com 60 exemplos).

**O medidor, provado no braço N antes de existir L0 e L1:** a primeira rodada
acusou 6 de 25; 3 eram o "2019" do prompt de sistema, defeito do medidor,
corrigido. Os 3 que restam são invenção conferida à mão: G041 e G044 mandam
pôr a chave ou o interruptor "na posição ON/OFF", o que nenhum trecho diz;
G053 cita um controle "(AT)" que só existe como começo de "ATENÇÃO". **Linha
de base: 3 de 25 respostas geradas com específico inventado.** É piso: número
que está no trecho e foi usado errado escapa.

Nota sobre o insumo: o professor do piloto cita página em 1 de 42 exemplos,
então "cita página" não tem para onde se mover; a previsão 5 se decide por
palavras e pela primeira frase.

## O que não foi feito, e por quê

- **Terceiro juiz por conversa.** Colar os lotes numa conversa com o modelo
  mostraria as classes para você antes do seu julgamento cego das mesmas
  respostas. Só faz sentido depois que você julgar; aí eu monto o exportador.
- **Espeto dos óculos:** precisa de você e do aparelho, com Developer Mode
  desligado, canal Beta e o nome novo registrado.

## Em segundo plano

O piloto de treino voltou a rodar (42 de 60 exemplos), agora que os juízes
liberaram a cota do gpt-oss-120b. Log em `%TEMP%\treino-piloto.log`.
`dados/treino/bruto.jsonl` continua fora do commit.

## Pendências suas

1. Autorizar o push dos 19 commits.
2. Escolher o nome registrado e conferir o Developer Center.
3. Julgar as 15 de ação dos dois braços (S3C e S5) antes de decidir a chave
   da seção.
4. As 48 da linha de base, que continuam esperando.

## Adendo, 03:02: piloto completo

O gerador chegou a **60 exemplos aceitos** (11 descartados por contaminação no
total). Com os 60, o professor cita página em 2, recusa em 4, e a mediana é
28 palavras. A nota da Emenda 3 continua valendo: "cita página" não tem para
onde se mover. Próximo passo do piloto é o caderno no Colab, que precisa de
você. O `bruto.jsonl` segue fora do commit até você decidir se ele entra.
