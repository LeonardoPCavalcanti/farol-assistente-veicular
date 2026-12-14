# Relatório da madrugada de 29/10, segunda parte

Na `main` local, 5 commits à frente da `origin/main`, **sem push**: o push
anterior (até 1e08e4e) foi autorizado; estes pedem autorização nova. A reserva
não foi aberta. Nada dos óculos foi tocado, como combinado.

Suíte do servidor: 468 testes, 468 passam, 0 pulados (com o banco de teste).
Aplicativo: 15 testes de JVM, 0 pulados. Todo teste novo foi conferido por
mutação: com o defeito de volta, reprova por asserção.

## Resumo em cinco linhas

1. **Monitor do servidor** em `/monitor`: o servidor ao vivo, com cada conexão,
   cada quadro do protocolo nos dois sentidos e cada turno numa cascata contra
   o orçamento de 2 s. Dá para perguntar e ouvir a resposta pela própria página.
2. **Aplicativo Android** em `aplicativo/`, instalado e conferido no Poco X6
   Pro contra o servidor real: **489 ms do envio ao primeiro som** no
   alto-falante do telefone (o servidor mediu 327 ms até mandar o áudio).
3. **O aplicativo não conhece domínio.** `dominio` e `fonte` chegam como texto
   e só são mostrados, o que sustenta o protocolo de congelamento.
4. **Treino:** a cota do professor acabou no décimo trecho. O gerador agora
   para limpo e retoma de onde parou. **Achado:** 6 dos 10 trechos foram
   descartados pela regra de contaminação, e isso pede uma decisão sua.
5. **Banco:** a produção está intacta (62 turnos do gabarito); a migração 004
   aceita a origem `monitor` nos dois bancos.

## 1. Monitor do servidor (afa5a93, bc7343b, ef43f91)

`http://localhost:8787/monitor`. O console julga respostas congeladas; o
monitor mostra o servidor vivo, para quem desenvolve o aplicativo.

- **Barra de cima:** LLM, voz, busca, limiar, prompt, banco, tempo no ar,
  memória, commit e o endereço que o telefone usa, com aviso quando falta
  `API_TOKEN`.
- **TTFA mediano e p90** numa escala com a linha dos 2 s (ADR 7). Cada turno
  diz qual TTFA está mostrando: o percebido, o do artigo ou a primeira frase
  sem voz.
- **Turnos em cascata:** ouvir, escolher o domínio, montar a resposta, falar e
  o tique do primeiro áudio, todos na mesma régua. Luz de "Não prosseguir" em
  vermelho, com o texto do manual. Clicar abre os marcos em ms e os quadros
  daquele turno.
- **Quadros ao vivo:** filtro por tipo, pausa e JSON ao clicar. O áudio
  aparece só com o tamanho.
- **Perguntar:** abre o mesmo `/ws/dialogo` do aplicativo com
  `origem: "monitor"`. A migração 004 criou essa origem para a pergunta de
  bancada não entrar na análise como uso real.

Por baixo, `/ws/monitor` tem a mesma regra de acesso do `/ws/dialogo`. Ao
abrir, manda os últimos 500 eventos, para a página aberta no meio da conversa
não começar vazia. Assinante que falha não derruba o turno observado.

Conferido no navegador nos dois temas, em 1440 px e 390 px, com Groq e Piper
ligados: quatro perguntas, mediana de 342 ms e p90 de 950 ms. Um teste de
contrato garante que a página trata todo tipo de evento que o servidor publica.
Página e servidor mudam em arquivos diferentes, e um evento esquecido
simplesmente sumiria da tela.

## 2. Aplicativo Android (884d2b1)

Kotlin e Compose, com as versões do sample CameraAccess, para o DAT entrar
depois sem trocar a pilha. Pacote `br.ufrn.assistenteveicular`; dá para trocar
antes do B0.2, se você quiser outro.

**Portas para os óculos entrarem sem mexer no resto:**

- `EntradaDeVoz`: hoje o reconhecedor do Android em pt-BR;
- `SaidaDeVoz`: uma fila só para o TTS do aparelho e o PCM do servidor, em
  ordem;
- `ClienteDialogo`: confere `protocolo` em `/saude` e religa sozinho, com
  espera crescente.

**Tela:**

- **Anel de voz:** um alvo grande, para tocar sem olhar. Fica parado em
  contorno, pulsa com a voz enquanto ouve, gira enquanto procura e mostra a
  onda enquanto fala. Tocar faz a coisa óbvia em cada estado: falar, enviar ou
  interromper.
- **Cartão da resposta:** traz a fonte (página do manual) e o domínio. A luz
  de não prosseguir vem numa faixa vermelha.
- **"Como cheguei nesta resposta":** os quatro passos do turno, cada um com o
  tempo que levou e uma barra proporcional. Termina com "a primeira palavra
  saiu em X, dentro da meta de 2 s".
- **Boas-vindas didáticas:** o caminho de uma pergunta em quatro passos, mais
  perguntas de exemplo.

**Voz:** quando o servidor tem voz, o aplicativo pede o áudio dele. A frase
que ficar sem áudio (a voz falhou no meio) é falada pelo TTS do telefone, na
ordem. Isso se decide na `resposta`, que o protocolo garante vir depois de
todo áudio sintetizado.

**Telemetria:** marcos do relógio do telefone, relativos ao início da fala (ou
ao envio, quando digitada): `fim_de_fala_ms`, `pergunta_enviada_ms`,
`primeira_parcial_ms`, `primeiro_som_ms` e `silencio_ms`. Com `falado = 1`, o
`primeiro_som_ms` é o TTFA percebido medido do lado do motorista. Até agora o
artigo só tinha o lado do servidor.

**Conferido no telefone** (pelo cabo, `adb reverse`, servidor com Groq e
Piper, banco de teste):

- pneu: resposta da página 204 e voz do Piper;
- freio de mão vermelho: faixa de não prosseguir e resposta da página 129;
- telemetria gravada no banco: 3 turnos com marcos do aplicativo.

Não foi testada a fala pelo microfone: a madrugada não é hora de falar com o
telefone. O caminho do reconhecedor compila e tem a permissão concedida, mas o
primeiro teste de voz real é seu.

## 3. Treino (92d8e32)

A cota diária do gpt-oss-120b (200 mil tokens) já vinha quase gasta pelas
medições da rodada 3b. Acabou no décimo trecho, e o gerador caiu com stack
trace. Corrigido: agora ele para com mensagem e código 2, e retoma de onde
parou. As esperas por 429 também estavam mudas no log (o log era passado como
função e `comEspera` chama `log.warn`); agora aparecem.

**Resultado:** 4 exemplos gravados e 6 descartados, **todos por "busca trouxe
página proibida"**. Com 102 páginas proibidas (as canônicas e as vizinhas) e 4
trechos por busca, a maioria das perguntas puxa alguma página proibida para o
contexto. A 60% de descarte, os 600 exemplos do plano levariam bem mais que
três dias.

As saídas estão no plano (`2026-10-29-ajuste-fino.md`). Todas mexem numa regra
pré-registrada, por isso não mudei nada:

- (a) margem 0, só as páginas canônicas;
- (b) tirar do contexto o trecho proibido em vez de descartar o exemplo, o que
  muda o ruído de busca que o plano quer preservar;
- (c) manter a regra e aceitar mais dias.

Recomendo (c) até a primeira centena: 10 trechos é pouco para mudar regra.

## 4. Achados que não corrigi

- **"Nao" sem acento na voz.** O alerta ("O manual marca esta luz como Nao
  prosseguir"), a recusa e a frase de erro são constantes do servidor escritas
  em ASCII, e o TTS lê como está. Não troquei os textos: a recusa também está
  dentro do prompt, cujo hash entra na chave das respostas congeladas, e
  mudá-la quebraria a comparação entre rodadas. A correção que não toca nada
  medido é um ajuste de pronúncia na camada de voz (servidor e aplicativo),
  aplicado só ao que vai para a síntese.
- **O README manda `PIPER_PYTHON`, e eu esqueci de passar.** Sem ela o servidor
  sobe com a voz desligada e diz isso no log; o README está certo.

## Para você

1. **Autorizar o push** dos 5 commits na `main`. Antes do push eu varro o
   histórico atrás de chaves.
2. **Testar a voz real no carro ou em casa:** abra o aplicativo **Assistente
   Veicular** no Poco, com o servidor no ar (`npm start` com `LLM_PROVEDOR`,
   `VOZ_PROVEDOR=piper` e `PIPER_PYTHON`), toque no anel e fale. O
   `adb reverse` já está apontado para a porta 8787. Ele some quando o cabo
   sai; o comando está em `aplicativo/README.md`.
3. **Decidir a regra de contaminação** do treino: (a), (b) ou (c) acima.
4. **Rodar o gerador de novo** quando a cota voltar (ela renova em 24 h
   corridas). Ele retoma sozinho de onde parou:
   `node --env-file=.env ferramentas/gerar-treino.mjs --max 80 --pausa-ms 4000`.
   Para não competir com os juízes, convém não rodar no mesmo dia de uma
   rodada de julgamento.
5. **Aprovar o ajuste de pronúncia** na camada de voz, se concordar com o
   desenho.
6. Os óculos continuam por último: espeto de voz (Speech do DAT em pt-BR e
   HFP), B0.1 e B0.2.

## Para a revisão

Ela não escreve no repositório; o que ela propuser, eu aplico lendo o diff.
Pontos em que uma segunda leitura ajuda:

- O TTFA percebido medido no telefone (`primeiro_som_ms` com `falado = 1`)
  pode entrar no artigo ao lado do TTFA do servidor? Os relógios não se
  misturam: cada um mede no seu, e o servidor guarda os dois separados.
- A taxa de descarte do treino: (a), (b) ou (c), e se (b) contamina o
  comportamento de busca que o plano quer ensinar.
- O "Como cheguei nesta resposta" mostra o nome do domínio como o servidor
  manda (`simbolos`). Isso é transparência útil para o motorista, ou deveria
  ser um rótulo legível, que viria do servidor sem o aplicativo conhecer o
  domínio?
