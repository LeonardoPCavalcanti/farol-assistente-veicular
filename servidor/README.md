# Servidor do assistente veicular

TCC de Leonardo Pessoa Cavalcanti, Engenharia de Computação, UFRN.
Orientador: Prof. Dr. Ivanovitch Medeiros Dantas da Silva.

Veículo do estudo de caso: **Volkswagen Polo 1.0 TSI 2019 automático**, o mesmo
do artigo do grupo no IEEE WPMC 2026.

## Inferência local, sem nenhuma chave de API

```
ollama pull qwen2.5:1.5b-instruct
LLM_PROVEDOR=local npm start
```

**Isto não precisou de uma linha de código nova.** Ollama e llama.cpp expõem a
API da OpenAI, então o provedor local é outra base e outro modelo em
`src/config.js`. Era a afirmação da ADR 11, agora demonstrada: acrescentar
inferência local é implementar a porta `ProvedorDeLLM`, sem tocar em domínio
nenhum.

### Sem rede, com a GPU do notebook (27/11)

O Ollama usa a GTX 1650 sozinho (`ollama ps` mostra `100% GPU`). Com o Ollama
de pé, o servidor não precisa de internet nem de chave:

```
LLM_PROVEDOR=local LIMIAR_CONFIANCA=0.10 npm start                           # modelo base
LLM_PROVEDOR=local LOCAL_MODELO=farol-qwen LIMIAR_CONFIANCA=0.10 npm start   # modelo ajustado
```

A variável do modelo é `LOCAL_MODELO` (não existe `LLM_MODELO`). O
`LIMIAR_CONFIANCA=0.10` é o corte do modo com LLM. Sem ele vale o de produção
(0,275), que recusa antes de o modelo ler. A primeira pergunta depois de ligar
o Ollama espera o modelo carregar e pode passar do prazo de 60 s. A segunda já
responde. `LLM_PRAZO_MS=180000` alarga o prazo.

O `farol-qwen` é o mesmo Qwen2.5-1.5B com ajuste fino (QLoRA) feito nesta
máquina: dado por `ferramentas/gerar-treino.mjs` e
`ferramentas/complementar-treino.mjs`, treino por
`ferramentas/treino/qlora_local.py`, e o passo a passo, as medidas e as
ressalvas em `docs/rodadas/planos/2026-11-27-modelo-local-ajustado.md`. Os
pesos não estão no repositório.

### O que foi medido em 22/10, com Qwen2.5-1.5B quantizado

Rodando em 2 núcleos de CPU, sem GPU. **Sem nenhum treinamento.**

| Caso | Primeira versão do prompt | Prompt revisado |
|---|---|---|
| "onde fica o macaco do carro" | recusou, com a resposta na frente | responde certo |
| "como prendo a cadeirinha" | não registrado | responde certo, cita ISOFIX |
| "quem ganhou a copa de 2022" | recusa | recusa |
| "pressão dos pneus de um Gol" | recusa | recusa |
| "de quantos em quantos km troco o óleo" | recusa | recusa, e está certo: o trecho não traz km |
| "luz vermelha de temperatura, posso seguir" | "Não, não posso continuar dirigindo" | "Não prosseguir!" |

**Cinco dos seis casos foram consertados mudando o prompt, não o modelo.** O
problema era a ordem das instruções: a versão antiga falava em recusar antes de
falar em responder, e um modelo de 1,5B segue a primeira instrução que vê.

**O sexto caso não se conserta com modelo, e por isso não se tenta.** Perguntado
se podia seguir dirigindo com a luz de temperatura acesa, o modelo respondeu
primeiro em primeira pessoa ("não posso continuar dirigindo") e depois, já com o
prompt revisado, só o fragmento "Não prosseguir!", sem o motivo e sem o que
fazer. Texto que decide se alguém para o carro não pode depender de um modelo
pequeno acertar o fraseado. O alerta agora é emitido pelo servidor, literal,
antes da resposta, do mesmo jeito que o domínio de símbolos já fazia.

**Sobre latência:** os tempos observados aqui, de 2 a 7 segundos até o primeiro
token, são de 2 núcleos de Xeon sem GPU e **não valem como medida**. O número
que conta é o do telefone, e é o cartão B7.

## Embeddings locais, sem chave e sem custo

```
# baixe o modelo uma vez (118 MB) para ferramentas/
#   intfloat/multilingual-e5-small  ->  onnx/model_qint8_avx512_vnni.onnx  e  onnx/tokenizer.json
pip install onnxruntime tokenizers numpy
python3 ferramentas/embeddings-local.py        # num terminal
EMB_PROVEDOR=local npm run embutir             # noutro, ~60 s para 791 trechos
EMB_PROVEDOR=local npm start
```

O provedor de embeddings fala a API da OpenAI, igual ao de LLM. Então `local`,
`ollama` e `openai` são a mesma implementação com base e modelo diferentes.

### A comparação de recuperação, 22/10

Nas 30 perguntas de manual do gabarito que têm página canônica conferida:

| Método | top-1 | top-5 |
|---|---|---|
| lexical | 36% | 63% |
| lexical + vocabulário | **56%** | 76% |
| vetorial | 43% | 73% |
| híbrido, fusão por rank | **56%** | **80%** |

**A hipótese registrada estava parcialmente errada, e isso é um resultado.** Eu
tinha escrito que a lacuna de vocabulário seria onde o vetorial ganharia do
lexical. Ele ganhou da lexical crua, mas **perdeu para a lexical com a camada de
vocabulário escrita à mão**, que não usa modelo nenhum, roda offline e custa
zero. O híbrido empata no top-1 e ganha no top-5, que é o número que importa,
porque quem lê os trechos é o LLM e ele recebe quatro.

### E um achado de acoplamento

Ao ligar a busca híbrida, a citação de página **melhorou** (90% para 93% exata)
e o atendimento do manual **despencou** (77% para 34%). A recuperação tinha
ficado melhor e a confiança tinha quebrado: ela media sobreposição de termos com
o primeiro trecho, e a fusão por rank troca justamente qual trecho fica em
primeiro.

Tentei medir a confiança sobre os quatro trechos. Aí o manual sobe para 83% e a
recusa cai para 45%, porque com quatro trechos concatenados quase tudo encontra
alguma cobertura.

**Não existe ajuste dessa heurística que resolva os dois lados**, e continuar
mexendo nela seria ajustar ao gabarito. Ela fica como andar térreo, para o
sistema funcionar sem LLM nenhum. Com o LLM no circuito, recusar é tarefa dele,
e o SLM local já faz isso bem. Por isso **busca híbrida pede LLM, não
heurística**.

## Console de avaliação

```
npm start          # depois abra http://localhost:8787/console
```

Três abas:

**Julgar.** Roda as 90 perguntas do gabarito e mostra, lado a lado, a resposta
do sistema e a resposta de referência. Classifica nas cinco classes da seção
10.2 da arquitetura. É **operado por teclado**: teclas 1 a 5 classificam e
avançam sozinho, setas ou J e K navegam. Julgar 90 respostas tem que ser um
fluxo de teclado, não noventa idas ao mouse.

Filtros por pendentes, domínio, fora de escopo, recusadas e ambíguas. Exporta
CSV. O placar no topo mostra os dois números que a arquitetura manda destacar:
**correta e fundamentada**, que vai para o resumo, e **incorreta**, que vai para
a seção de segurança e deveria ficar abaixo de 5%.

O campo `avaliador` existe porque a arquitetura pede dois avaliadores
independentes com a divergência reportada. `GET /api/metricas` devolve a
contagem por avaliador e o **kappa de Cohen** entre os dois, que desconta o
acerto ao acaso: concordância crua engana quando uma classe domina.

Há uma pré-classificação **sugerida** para os casos puramente mecânicos (recusou
e era fora de escopo, por exemplo). Ela nunca é gravada como julgamento: serve
só para ordenar o trabalho. Gravar sugestão como julgamento seria o sistema
avaliando a si mesmo, que é o oposto do que o cartão A4 pede.

**Catálogo.** Os 35 símbolos com imagem, cor, aparência, significado, páginas e
o marcador de não prosseguir. Use esta aba para conferir as descrições de
aparência contra o painel real do carro antes dos testes com participantes.

**Testar.** Pergunta avulsa, com o domínio escolhido, a confiança, a fonte e os
candidatos ranqueados com imagem.

### Conferência das orientações

Em `http://localhost:8787/conferencia`, ou pelo botão "Conferir orientações"
do console. É a folha para conferir os 35 textos de "o que fazer", que são o
único texto do projeto que pode machucar alguém: orientação errada sobre luz de
advertência é conselho errado para quem está dirigindo.

Cada luz mostra a imagem, a urgência, o alerta de "Não prosseguir" quando
existe, **a frase exatamente como o motorista ouve** (sai da mesma função que
o domínio usa) e o texto das páginas citadas, lido do índice, para conferir sem
abrir o PDF. As luzes de parar vêm primeiro. O botão Imprimir gera a versão para
levar ao carro, com caixas para marcar. No celular o cabeçalho rola junto com a
página, para sobrar tela.

As marcações vão para `dados/conferencia-orientacao.json`, versionado. Cada uma
guarda uma impressão digital do texto conferido: se a frase, a urgência, as
páginas ou o alerta mudarem depois, a marcação perde a validade sozinha e a luz
volta para "a conferir". "Precisa corrigir" exige dizer o quê na nota. O nome do
avaliador é obrigatório, sem o "anonimo" do console.

## Monitor do servidor

Em `http://localhost:8787/monitor`. O console julga respostas congeladas. O
monitor mostra o servidor vivo, para quem desenvolve o aplicativo ver o que
está indo e voltando enquanto conversa com ele.

- **Barra de cima:** LLM, voz, busca, limiar, prompt, banco, tempo no ar,
  memória, commit e o endereço que o telefone usa (com aviso quando falta
  `API_TOKEN` e o telefone só conecta pelo cabo).
- **TTFA mediano e p90** dos turnos vistos, numa escala com o orçamento de 2 s
  da ADR 7. Vale o tempo percebido quando o aplicativo manda `fim_de_fala_ms`,
  o do artigo quando só há o comando e o da primeira frase quando a voz está
  desligada. O rótulo de cada turno diz qual dos três é.
- **Turnos:** cada pergunta numa cascata dos marcos do `Cronometro` (ouvir,
  escolher o domínio, montar a resposta, falar, primeiro áudio), todos na
  mesma régua. Luz de "Não prosseguir" fica em vermelho com o texto do manual.
  Clicar abre os marcos em ms e os quadros daquele turno.
- **Quadros ao vivo:** cada mensagem do protocolo nos dois sentidos, por
  conexão, com filtro por tipo, pausa e o JSON ao clicar. O áudio aparece só
  com o tamanho (`dados_bytes`): o monitor quer ver que o áudio saiu.
- **Perguntar:** o campo de baixo abre o mesmo `/ws/dialogo` do aplicativo com
  `origem: "monitor"` (migração 004), para o banco separar bancada de uso real.
  "Ouvir a resposta" pede voz e toca o PCM no navegador; "Interromper" manda
  `interromper` no turno em curso.

A página assina `/ws/monitor`, que manda o estado do servidor e os últimos 500
eventos ao abrir e depois cada evento na hora. A regra de acesso é a mesma do
`/ws/dialogo` (abaixo): sem token, só deste computador.

## Rodar

```bash
npm install
cp .env.example .env     # opcional, veja abaixo
npm start
```

**O servidor funciona sem nenhuma chave de API.** Sem LLM, que é o padrão
(`LLM_PROVEDOR=nenhum`), a pergunta do manual responde citando a página ("Isso
está no manual do Polo, na página 163.") em vez de uma resposta redigida. O
trecho cru fica no campo `trecho` da resposta, para medição e depuração, e não é
falado. A busca lexical não depende de serviço externo. `LLM_PROVEDOR=groq` ou
`local` liga a resposta redigida. As chaves melhoram a resposta, não viabilizam o sistema.

```bash
curl "localhost:8787/saude"
curl "localhost:8787/perguntar?q=acendeu+uma+luz+amarela+de+pneu"
node ferramentas/testar-simbolos.mjs "acendeu uma luz vermelha de óleo"
```

### Quem pode acessar

O servidor escuta em todas as interfaces, porque o aplicativo do telefone o
alcança pela rede. Até 29/10 nenhuma rota pedia autenticação: num Wi-Fi
compartilhado, qualquer aparelho podia sobrescrever julgamentos, gastar a cota
do LLM e ler as conversas gravadas. A regra agora (`src/acesso.js`):

| Quem chega | Passa? |
|---|---|
| este computador (`localhost`, `127.0.0.1`, `[::1]`) | sim, sem token: é o console e as ferramentas |
| outro aparelho, sem `API_TOKEN` definido | não (401) |
| outro aparelho, com `Authorization: Bearer <API_TOKEN>` | sim |
| navegador de outro aparelho, depois de entrar em `/entrar` com o `API_TOKEN` | sim, pelo cookie de sessão de 12 h |
| qualquer um, em `/` (a página inicial) e `/entrar` | sim: não mostram nada do servidor |
| página de outro site aberta no navegador (cabeçalho `Origin` de fora) | não, nem do próprio computador |
| domínio de fora que resolve para 127.0.0.1 (DNS rebinding) | só com token |

Vale para as rotas HTTP, para o console e para o handshake do `/ws/dialogo`.

O navegador não manda `Authorization` ao navegar. Por isso a página `/entrar`
troca o token por um cookie `farol_sessao` (validade mais HMAC do token sobre a
validade; HttpOnly, SameSite=Strict), e as páginas `/console`, `/monitor` e
`/conferencia` mandam quem chega sem credencial para lá. Trocar o `API_TOKEN`
derruba todas as sessões. Depois de 8 chaves erradas em 15 minutos, o mesmo
endereço recebe 429 até a janela passar.
Para o telefone conectar, gere um token e ponha no `.env` (que nunca vai para o
git):

```bash
node -e "console.log(require('crypto').randomBytes(24).toString('base64url'))"
# no .env:  API_TOKEN=<o valor gerado>
```

O aplicativo manda o mesmo valor no cabeçalho `Authorization: Bearer ...` ao
abrir o WebSocket. O token vai no cabeçalho, e não na URL, porque URL fica em
log.

**O token viaja em texto claro.** `ws://` e `http://` não têm criptografia:
quem estiver na mesma rede pode capturar o cabeçalho e passa a ter o mesmo
acesso. Em casa isso é aceitável. Em rede compartilhada (Wi-Fi da UFRN, café),
trate o token como descartável: gere outro e troque no `.env` e no aplicativo
depois de cada teste. Para desenvolver com o telefone no cabo, `adb reverse
tcp:8787 tcp:8787` faz o telefone usar `localhost:8787`. A conexão chega pelo
loopback, sem token e sem passar pela rede. Atrás de um proxy reverso na mesma máquina tudo chegaria pelo loopback;
não há proxy neste projeto, e quem puser um precisa rever a regra.

## O que já está aqui

| | Estado |
|---|---|
| Catálogo dos 35 símbolos do painel, com cor, significado e página | pronto |
| Índice do manual, 271 páginas em 858 trechos | pronto |
| Busca lexical BM25, sem chave de API | pronto |
| Domínio dos símbolos, que é o caminho A do cartão D4 | pronto |
| Domínio do manual, com recuperação e redação | pronto |
| Roteador entre domínios | pronto |
| Recusa de pergunta fora de escopo | pronto |
| Telemetria com as duas janelas de TTFA | pronto |
| WebSocket de diálogo para o app | pronto |
| Gabarito com 90 perguntas (A3) | pronto |
| Avaliador objetivo e linha de base medida | pronto |
| Console de avaliação web, com as 5 classes | pronto |
| Busca vetorial e híbrida, local e de graça | pronto |
| Inferência local com SLM, sem chave de API (ADR 11) | pronto |
| Síntese de voz por frase no servidor (Piper local) | pronto |
| Domínio da API do Conect2AI, que é o cartão C1 | falta |
| Domínio de visão, que é o caminho B | falta |

## O catálogo de símbolos

`dados/simbolos.json` e `dados/simbolos/*.png`.

Extraído automaticamente das páginas 13 e 14 do manual oficial MY 2019. Cada
símbolo tem a imagem recortada, a cor detectada do próprio glifo, o significado
colado pela geometria da página, as páginas do manual que detalham o assunto, e
o marcador `nao_prosseguir` quando o manual diz "Não prosseguir!".

Isso resolve o cartão A2b. A tabela do manual **não tem coluna de cor**, e a cor
é a primeira coisa que o motorista descreve, então ela foi lida do pixel do
glifo e não do texto.

As 35 imagens também servem ao caminho B: são exemplos de referência do carro
do estudo, para o modelo de visão comparar em vez de depender do que ele
porventura saiba sobre painéis em geral.

## Reindexar o manual

O PDF não está no repositório, por tamanho. Baixe de
`vw.com.br`, seção Manuais, Polo 2019, salve em `dados/manual-polo-2019.pdf` e:

```bash
npm run indexar
```

O segundo argumento é o deslocamento entre a página do PDF e a impressa no
rodapé, que no MY 2019 é 2.

## Variantes medidas depois do marco da reserva

O que foi estudado depois do marco de 26/11 tem plano, previsões e regra de
decisão escritos antes da medida em `docs/rodadas/planos/`. Uma mudança virou
padrão, por um segundo marco com reserva nova
(`2026-11-27-segundo-marco.md`) e um terceiro, que corrigiu a regra
(`2026-11-27-entrada-de-simbolos-variacoes-de-forma.md`). As outras entram por variável de ambiente e
ficam desligadas.

| Variável | O que liga | Resultado |
|---|---|---|
| (padrão desde o terceiro marco, 27/11; `CAPTURA_SIMBOLOS=combinada` é a versão do segundo marco, que só conhecia o singular) | entrada do domínio de símbolos por combinação de pistas (evento, objeto, lugar, relato, cor, termo do catálogo) | **adotada**: solta pergunta de manual e pedido de fora que tinham "luz" ou "painel", sem perder alerta de parada. `CAPTURA_SIMBOLOS=atual` volta à entrada anterior, a das medidas até 26/11 |
| `CAPTURA_SIMBOLOS=estrita` | a primeira versão da regra | não recomendada: derruba o alerta de parada; fica para refazer a medida |
| `INDICE=indice-v2.json` (e `VETORES=vetores-v2.json` na busca híbrida) | texto do manual reextraído com as colunas na ordem certa | não adotado: resposta extrativa melhor, mas uma pergunta fora de escopo do dev passa a ser respondida |
| `PORTEIRO=embeddings` | veto de escopo por vizinho mais próximo sobre embeddings, no domínio do manual; exige `ferramentas/embeddings-local.py` no ar | não recomendado sem LLM; com modelo local e limiar baixo recusa pedido de fora antes do modelo |

Os exemplos do porteiro ficam em `dados/escopo/exemplos.csv`. Depois de
alterá-los, `node ferramentas/embutir-escopo.mjs` refaz
`dados/escopo/vetores-escopo.json`.

## Decisões que o código materializa

**`src/dominios/base.js` é o contrato que sustenta a tese.** Domínio não conhece
voz, aplicativo não conhece domínio. Acrescentar um domínio é registrar no
roteador, e o alvo é zero linha alterada no Android. O cartão C1 mede isso.

**Fundamentação, não treinamento.** O conteúdo da resposta sai dos trechos
recuperados e o LLM só reescreve para soar falado. Com os fatos no índice a
resposta tem página e é auditável. Com os fatos nos pesos não tem nem um nem
outro, e um modelo alucinando vira conselho errado sobre o carro.

**Confiança por cobertura, não por escore.** BM25 sempre devolve algo com escore
alto. Medido: "quem ganhou a copa de 2022" dava escore 0.61 e o sistema
respondia sobre pisca-alerta. Cobertura de termos resolve, e é o que faz a fatia
`fora_de_escopo` do gabarito ser respondida com recusa, que conta como acerto.

**Groq e OpenAI atrás da mesma porta.** Trocar provedor é trocar uma variável de
ambiente, o que torna "qual modelo" uma variável medida do cartão B7. A Groq não
oferece embeddings, só inferência, então o índice vetorial depende da OpenAI
mesmo com o diálogo na Groq.

O modelo padrão da Groq é `openai/gpt-oss-20b` (`GROQ_MODELO`), um modelo de
raciocínio. `GROQ_RACIOCINIO` (padrão `low`) vira o `reasoning_effort` da
requisição, para o primeiro token de conteúdo não esperar um raciocínio longo;
vazio desliga o campo. Na chave gratuita, o limite medido em 25/10 foi de 8.000
tokens por minuto.

## Protocolo do WebSocket (versão 1)

O aplicativo conversa com o servidor por `ws://<servidor>:8787/ws/dialogo`,
com mensagens JSON, uma por quadro de texto. `GET /saude` devolve
`protocolo: 1`. O aplicativo confere esse número antes de conversar, e uma
mudança incompatível sobe o número. **Toda mensagem do servidor que pertence a
um turno carrega `id_turno`**, porque os turnos de uma conexão rodam em
paralelo e é o `id_turno` que diz a qual pergunta cada mensagem pertence.

Do aplicativo para o servidor:

| `tipo` | Campos | Novo? |
|---|---|---|
| `pergunta` | `texto`, `id_turno`, `id_sessao`, `origem`, `confianca_asr`, `inicio_de_fala_ms` e `fim_de_fala_ms` (durações: há quantos ms o motorista começou e terminou de falar), `idioma`, `id_bateria`, `observacao`, `voz` | `voz` é novo: `true` pede áudio do servidor |
| `interromper` | `id_turno` | novo |
| `telemetria` | `id_turno`, `id_sessao`, `marcos` (ms medidos no relógio do aplicativo) | novo |

Do servidor para o aplicativo, na ordem em que saem num turno:

| `tipo` | Campos | Novo? |
|---|---|---|
| `sessao` | `id_sessao` | como hoje |
| `alerta` | `id_turno`, `texto`, `texto_falado` (opcional) | ganha `id_turno` |
| `parcial` | `id_turno`, `seq`, `texto`, `texto_falado` (opcional) | novo: uma por frase, em ordem |
| `audio` | `id_turno`, `seq`, `formato`, `dados` (base64) | novo: só com `voz: true` e voz ligada |
| `resposta` | `id_turno`, `texto`, `texto_falado` (opcional), `fonte`, `dominio`, `rotulo`, `confianca`, `id_sessao` | ganha `id_turno`; texto completo |
| `fim` | `id_turno`, `interrompido`, `telemetria` | ganha `id_turno` e `interrompido` |
| `erro` | `id_turno` (quando houver), `erro`, `fala`, `texto_falado` (opcional) | ganha `id_turno` e `fala` |

Um turno normal sai assim: `sessao` (só na primeira pergunta sem `id_sessao`
válido), `alerta` (se houver), `parcial` 1, 2, ... (cada `audio` n vem depois
da `parcial` n, em ordem de `seq`), `resposta` e `fim`. O `seq` começa em 1 em
cada turno. O texto da `resposta` são as `parcial` unidas por um espaço.

Regras:

- **Todo turno gera `parcial`**, venha a resposta do LLM em pedaços ou pronta
  de um domínio sem fluxo (símbolos, recusa). O aplicativo fala cada `parcial`
  assim que chega e trata todo turno do mesmo jeito. Resposta vazia ou só com
  espaços vira o pedido para repetir a pergunta, que sai como `parcial` e na
  `resposta`, com `fonte: "sem resposta"`.
- **`id_turno`** é o que o aplicativo mandar na `pergunta`, se for válido (até
  100 caracteres de `A-Z a-z 0-9 _ . : -`, como um UUID). Sem ele, ou inválido,
  o servidor gera um UUID e usa em todas as mensagens do turno. Uma `pergunta`
  com o `id_turno` de um turno ainda em andamento na mesma conexão recebe
  `erro` **sem `id_turno`** e não vira turno. O primeiro segue intacto.
- **Interrupção, uma regra só**: todo turno interrompido termina com `resposta`
  e depois `fim` com `interrompido: true`, em qualquer ponto em que a
  interrupção chegar. A `resposta` traz o texto que já tinha saído como
  `parcial` (possivelmente vazio); `fonte`, `dominio` e `confianca` vêm `null`
  quando ainda não eram conhecidos (interrupção antes de o domínio responder).
  Nenhuma `parcial` ou `audio` sai depois. O turno é gravado com
  `interrompido` e esse texto. Interromper um `id_turno` desconhecido ou de um
  turno que já terminou é ignorado sem resposta, e só alcança turnos da
  própria conexão.
- **Conexão que fecha com turno em andamento** interrompe esse turno do mesmo
  jeito: o LLM e a síntese param, e o turno é gravado com `interrompido` e o
  texto que tinha saído (as mensagens finais não têm para onde ir).
- **`inicio_de_fala_ms`** é uma duração, não um instante: quantos ms antes de
  mandar a `pergunta` o motorista começou a falar. O aplicativo calcula
  `agora - início da fala` no relógio monotônico dele, e o servidor marca
  `inicio_de_fala` no instante em que recebeu a pergunta menos essa duração,
  então nenhum relógio do aplicativo entra na conta do servidor. O `asr_ms` do
  turno sai igual a essa duração mais o tempo de leitura da mensagem. Só vale
  número finito e não negativo. Qualquer outro valor é ignorado e o turno
  segue sem o marco `inicio_de_fala`.
- **`fim_de_fala_ms`** é a mesma coisa para o fim da fala, e marca
  `fim_de_fala`. É a origem do `ttfa_percebido_ms` (fim da fala até o primeiro
  áudio enviado), porque o motorista começa a esperar quando para de falar.
  Sem ele o percebido sai nulo, mesmo com `inicio_de_fala_ms`. O
  `reconhecimento_ms` (fim da fala até a pergunta recebida) é o pedaço que a
  origem do Glasses2Car, o comando reconhecido, deixa de fora (ADR 7b).
- **`telemetria`** devolve o que só o aplicativo mede (primeira amostra audível,
  fim de fala). `marcos` é um objeto de até 20 números finitos, com nomes no
  mesmo alfabeto do `id_turno` (até 60 caracteres). O servidor guarda em
  `marcos.aplicativo` do turno gravado, achado pelo par `id_sessao` e
  `id_turno`, sem misturar com os marcos do servidor, porque os relógios não
  são comparáveis. Sem `id_sessao` válido vale a sessão desta conexão (a que o
  servidor anunciou em `sessao`). Várias mensagens do mesmo turno se juntam:
  cada uma acrescenta os seus marcos, e um nome repetido fica com o valor mais
  novo. Telemetria nunca tem resposta: inválida só aparece no log do servidor.
  Se chegar com o turno ainda em andamento, é juntada num objeto só, com o
  mesmo teto de 20 marcos (a mensagem que passaria do teto é ignorada
  inteira), e vai para o banco depois de o turno ser gravado.
- **`texto_falado`** é o texto com a grafia certa, para a voz e para a tela.
  Só acentua o que as constantes do servidor escrevem em ASCII ("Nao
  prosseguir" vira "Não prosseguir"). No `erro` ele é a versão de `fala`. Vem
  só quando difere: o cliente fala e mostra `texto_falado` se houver, senão
  `texto`, e não aplica regra nenhuma. O banco e as medidas ficam com `texto`.
  A voz do servidor sintetiza o mesmo `texto_falado`
  (`src/conversa/pronuncia.js`). Até 27/11 a tela mostrava `texto`, e a recusa
  aparecia sem acento. Desde então a `resposta` também traz o campo e o
  aplicativo mostra o que fala. Por isso só entra em `pronuncia.js` troca que
  também esteja certa por escrito.
- **`rotulo`** é o nome do domínio para o motorista ("Luz do painel", "Manual
  do carro"), definido pelo próprio domínio. O aplicativo mostra o `rotulo` e
  não conhece domínio; `null` quando não houve domínio (recusa, interrupção
  antes do roteador) e em toda `fonte: "recusa"`. A recusa do próprio LLM (o
  texto é exatamente "Não encontrei isso no manual do carro.") também sai com
  `fonte: "recusa"`, sem página e sem `rotulo`, mas com `dominio: "manual"`:
  o banco separa a recusa do roteador (sem domínio) da do LLM. Recusar e
  responder mesmo assim continua com a página. Os dois campos são acréscimos
  opcionais: cliente da v1 que os ignora continua correto, e o `protocolo`
  continua 1.
- **Falha no meio da resposta**: as `parcial` que já saíram ficam, sai `erro`
  com `id_turno` e nada mais daquele turno (nem `resposta`, nem `fim`). O turno
  é gravado com o erro e o texto parcial.
- **`erro` sem `id_turno`** acontece em três casos, e nenhum deles encerra
  turno algum: JSON inválido, `pergunta` sem texto e sem `id_turno` válido, e
  `pergunta` com o `id_turno` de um turno em andamento (sem o id para não ser
  lido como o fim do turno vivo). Fora isso, um `erro` com `id_turno` é sempre a
  última mensagem daquele turno. A checagem do `id_turno` repetido vem antes da
  do texto: mesmo uma `pergunta` vazia com o id de um turno vivo recebe o
  `erro` sem `id_turno`.
- **No `erro`, o aplicativo fala `fala`.** Todo `erro`, com ou sem `id_turno`,
  traz `fala`, uma frase fixa ("Nao consegui responder agora. Pode repetir a
  pergunta?") para o motorista nunca ficar em silêncio, mesmo quando o erro
  chega antes da primeira `parcial`. O campo `erro` é para o log, não para a
  voz.
- **`tipo` desconhecido** é ignorado sem resposta, como a telemetria: um
  aplicativo mais novo pode mandar um tipo que este servidor ainda não conhece
  sem quebrar a conversa.
- **Marcos do servidor** no `fim.telemetria`: `primeiro_token_llm` (primeiro
  pedaço visível do LLM), `primeira_frase` (primeira `parcial`),
  `primeiro_audio_enviado` e `fim_da_resposta`. O resumo traz `ttft_ms` e
  `primeira_frase_ms`, contados do comando reconhecido; `ttfa_artigo_ms` vai do
  comando reconhecido ao primeiro `audio` enviado e fica `null` sem voz.

## Voz no servidor

**O padrão é `nenhum`**: o servidor não sintetiza, e o aplicativo fala cada
`parcial` com o TTS do Android assim que ela chega. Com a voz do servidor
ligada, a pergunta que vier com `voz: true` recebe também uma mensagem
`audio` por frase (protocolo acima). Sem `voz: true`, ou com a voz
desligada, o turno é só texto, como sempre.

O provedor vem de `VOZ_PROVEDOR`, como o do LLM:

- `nenhum` (padrão): sem síntese no servidor.
- `piper`: síntese local, sem rede e sem chave, com a voz pt-BR `faber`.
- `voicebox`: síntese local pelo aplicativo Voicebox aberto na máquina, com o
  Kokoro e a voz pt-BR `pf_dora` (seção abaixo).
- `elevenlabs`: previsto na porta, ainda não implementado (falta a chave).

**Formato do áudio.** Cada `audio` traz `formato`
`{ "codificacao": "pcm_s16le", "taxa": 22050, "canais": 1 }` (a taxa vem do
modelo) e `dados` em base64: PCM cru, 16 bits com sinal, little-endian, mono,
sem cabeçalho WAV. O aplicativo toca na ordem de `seq`.

**Por frase, sem segurar o texto.** Cada frase começa a sintetizar assim que
a `parcial` dela sai. A `parcial` seguinte não espera a voz. Os `audio`
saem em ordem de `seq`, cada um depois da sua `parcial`, e `resposta` e
`fim` esperam o áudio das frases que já saíram, então o `fim` continua sendo
a última mensagem. O primeiro `audio` marca `primeiro_audio_enviado`, que dá
o `ttfa_artigo_ms`. Se a voz falhar numa frase, o erro vai para o log e o
turno segue só em texto, sem mais `audio`. Interromper cancela a síntese
pendente e nenhum `audio` sai depois.

### Ligar o Piper

O Piper roda num processo Python de longa duração
(`ferramentas/voz-piper.py`), que carrega o modelo uma vez quando o servidor
sobe. A frase vai pelo stdin, em JSON, nunca pela linha de comando. O Python
fica fora do `package.json`, num venv ignorado pelo git:

```
cd servidor
python -m venv ferramentas/voz/.venv
ferramentas/voz/.venv/Scripts/python -m pip install piper-tts
```

Baixe `pt_BR-faber-medium.onnx` e `pt_BR-faber-medium.onnx.json` do
repositório oficial de vozes do Piper
(`huggingface.co/rhasspy/piper-voices`, pasta `pt/pt_BR/faber/medium`)
para `ferramentas/voz/`. Depois, no PowerShell:

```
$env:VOZ_PROVEDOR="piper"
$env:PIPER_PYTHON="ferramentas/voz/.venv/Scripts/python.exe"
npm start
```

O servidor espera o Python avisar que carregou o modelo (até 60 s) e então
loga `voz: piper (pcm_s16le, 22050 Hz)`. Se a voz não puder ser criada
(modelo ou Python ausente, Python que morre ao carregar, provedor
desconhecido), o servidor avisa `voz desligada: <motivo>` e sobe do mesmo
jeito.

**Teto por frase.** `PIPER_LIMITE_MS` (padrão 10000) limita cada frase, do
envio ao áudio. Uma frase normal saiu em cerca de 600 ms aquecida e 3,7 s
fria. Passar de 10 s quer dizer Python travado. A frase é rejeitada, o
processo é morto e recriado na frase seguinte, e o turno segue o caminho da
voz que falhou: para o áudio e continua em texto, com `resposta` e `fim`
normais. O teto também cobre a carga do modelo depois de recriar o processo,
que é a frase fria. Em máquina lenta, aumente `PIPER_LIMITE_MS`.

Para ouvir pelo terminal, com o servidor ligado assim:

```
printf 'acendeu uma luz amarela parece um pneu\n' | npm run conversar -- --voz --wav resposta.wav
```

`--voz` pede o áudio e imprime uma linha por `audio` (seq e bytes); `--wav`
grava o PCM recebido num `.wav` no formato que veio nas mensagens.

Validado em 25/10 com piper-tts 1.8.0 no Python 3.14, nesta CPU: com a
pergunta `acendeu uma luz amarela parece um pneu` (símbolos, sem LLM),
`ttfa_artigo_ms` de 598 a 665 ms em três turnos. Sem o aquecimento que o
script faz ao carregar, o primeiro turno levava 3698 ms. Com o LLM local, o
primeiro `audio` saiu 218 ms depois da primeira `parcial`.

### Ligar o Voicebox

Abra o aplicativo Voicebox (ele serve a API em `127.0.0.1:17493`) com o
modelo Kokoro baixado. Depois, no PowerShell:

```
$env:VOZ_PROVEDOR="voicebox"
npm start
```

O servidor cria no Voicebox um perfil de voz chamado
`assistente-veicular-pf_dora` na primeira vez e o reaproveita depois, aquece
o Kokoro com uma frase curta e loga `voz: voicebox (pcm_s16le, 24000 Hz)`.
Com o Voicebox fechado, avisa `voz desligada: <motivo>` e sobe em texto.

| Variável | Padrão | O que faz |
|---|---|---|
| `VOICEBOX_URL` | `http://127.0.0.1:17493` | onde o Voicebox serve |
| `VOICEBOX_VOZ` | `pf_dora` | voz do Kokoro; as pt-BR são `pf_dora`, `pm_alex` e `pm_santa` |
| `VOICEBOX_TAXA` | `24000` | taxa anunciada ao aplicativo; WAV de outra taxa vira erro, não ruído |
| `VOICEBOX_LIMITE_MS` | `20000` | teto por frase |

**Sem streaming de verdade.** O `/generate/stream` do Voicebox (API 0.5.0)
entrega o primeiro byte junto com o último: medido em 28/10, 1,3 s para uma
frase curta e 9 s para uma resposta de quatro passos (18 s de áudio), em CPU
e aquecido. Por isso o provedor sintetiza frase a frase, como o Piper, e o
primeiro som espera só a primeira frase: pelo provedor, frases de 3,2 s de
áudio saíram em cerca de 1,55 s, e o aquecimento em 0,6 s. É a premissa da
ADR 4b medida, não suposta.

**Licença da voz.** O `MODEL_CARD` da `faber` (medium) declara o dataset
sob CC0 e diz que o modelo foi ajustado a partir da voz `lessac` (medium),
cujo dataset é o Lessac Blizzard 2013, com licença própria
(`cstr.ed.ac.uk/projects/blizzard/2013/lessac_blizzard2013/license.html`).
Para o TCC, que é pesquisa, serve. Uso comercial pede conferir essa licença.

## Banco de conversas

Cada turno (a pergunta, a resposta, o domínio, as telemetrias e o commit que
respondeu) pode ser gravado num Postgres local. É a matéria-prima da validação:
o `turnos.csv` do plano sai daqui, e os julgamentos que alimentam o kappa ficam
na mesma base.

**Sem banco, tudo funciona como antes.** O servidor sobe, responde e avalia
igual. Ele só avisa no início:
`banco desligado: defina DATABASE_URL para gravar as conversas`. Falha do banco nunca muda nem atrasa uma resposta: a gravação
acontece depois do `fim` do turno, e o erro vai só para o log.

### Subir o banco

Precisa do Docker. De dentro de `servidor/`:

```bash
# 1. servidor/.env, com uma senha local qualquer (ela não sai da máquina):
#      BANCO_SENHA=<senha local>
#    O docker compose lê esse .env sozinho.
docker compose up -d
docker compose ps                  # espere "healthy"
```

```powershell
# 2. DATABASE_URL no shell em que o servidor vai rodar (mesma senha):
$env:DATABASE_URL="postgres://assistente:<senha local>@127.0.0.1:5432/assistente"
npm run banco:migrar               # cria as tabelas; pode repetir, só aplica o que falta
npm start                          # sem o aviso de "banco desligado"
```

Se a 5432 já estiver ocupada por outro Postgres, defina `BANCO_PORTA` no `.env`
e use a mesma porta na URL. O banco só aceita conexão de `127.0.0.1`.

**Por que o servidor não lê o `.env`.** Se lesse, ligar o banco carregaria junto
`LLM_PROVEDOR` e as chaves, e o provedor de LLM mudaria em silêncio, e com ele as
respostas. Uma medição misturaria os dois efeitos. Por isso o `DATABASE_URL` vem
do ambiente do shell, e o `.env` é lido só pelo `docker compose`. A única
exceção, desde 06/11/2026, é a linha `API_TOKEN`: o servidor lê do `.env` só
ela (`src/config.js`), porque ela decide quem entra e não muda resposta
nenhuma. Antes, o token posto no `.env` nunca chegava ao `npm start`, e o
telefone só conectava pelo cabo. `API_TOKEN` definido no shell vale mais que o
`.env`, e vazio no shell desliga o acesso de fora.

### O banco de teste

Os testes de banco criam e apagam linhas, então usam um banco separado. Crie uma
vez, com o container no ar:

```powershell
docker compose exec banco createdb -U assistente assistente_teste
$env:DATABASE_URL_TESTE="postgres://assistente:<senha local>@127.0.0.1:5432/assistente_teste"
npm test
```

Sem `DATABASE_URL_TESTE` o `npm test` roda tudo que não precisa de banco e
pula os testes de banco.

### Testar uma conversa

```bash
npm run conversar
npm run conversar -- --bateria B1 --obs "carro parado, sem ruído"
npm run conversar -- --interromper-depois 1
```

O `conversar` abre uma conversa no terminal pelo mesmo WebSocket do aplicativo,
com um `id_sessao` só, então a pergunta de volta funciona entre uma linha e a
seguinte. `--bateria` e `--obs` marcam a sessão (valem para o primeiro turno).
Cada `parcial` aparece assim que chega, e o `fim` mostra se o turno foi
interrompido e os tempos do servidor (TTFT, primeira frase, TTFA do artigo e
fim). `--interromper-depois n` manda `interromper` depois da n-ésima `parcial`
de cada turno, para conferir a interrupção com o LLM de verdade.
Termina no fim da entrada (Ctrl+Z e Enter no PowerShell, Ctrl+D no Bash). A aba
**Testar** do console faz o mesmo no navegador, com uma sessão por página aberta.

### O que é uma sessão

É o `id_sessao` que o aplicativo manda, e ele sobrevive a reconexões do
WebSocket: fechar a conexão não encerra a conversa. O botão de nova conversa
do aplicativo gera um `id_sessao` novo. Pergunta sem `id_sessao` cai na sessão
da conexão, que é a da conversa anterior. A sessão expira depois de 30
minutos sem turno. Uma pergunta de volta pendente dura 60 segundos e um turno;
se a fala seguinte for uma pergunta nova (começa com qual, quanto, onde,
quando, quem, por que, posso, devo, o que...), a pendência é descartada e a
fala é tratada sozinha.

### Gravar o gabarito

```bash
node ferramentas/avaliar.mjs especificidade dev --gravar
```

Guarda cada turno do avaliador no banco, com origem `gabarito` e o id da
pergunta do gabarito, para o julgamento depois. Sai com código diferente de zero
se algum turno não foi gravado. Flag desconhecida é recusada (a única aceita é
`--gravar`), porque um erro de digitação rodaria sem gravar e sem aviso. Sem
`DATABASE_URL`, a flag avisa, a rodada mede e imprime normalmente, e o processo
sai com código 1 (pediu gravar e não gravou). **Nunca use na reserva fora de um
marco.**

### Exportar para a planilha

```bash
npm run banco:exportar
npm run banco:exportar -- --origem gabarito
```

Grava `dados/exportacao/turnos-AAAA-MM-DD.csv` (ignorado pelo git, porque tem as
falas dos participantes) e imprime o caminho e a contagem. `--origem` aceita
`gabarito`, `console`, `http`, `aplicativo` ou `oculos`. Qualquer outra coisa
sai com erro. As métricas derivadas ficam na planilha, não no banco.

**No Excel em pt-BR, não abra com duplo clique:** o separador do arquivo é a
vírgula e o Excel espera ponto e vírgula, então tudo cai na coluna A. Abra por
Dados > De Texto/CSV e escolha a vírgula como separador. O LibreOffice e o
Google Sheets leem direto.

### Julgamentos

Com o banco ligado, os julgamentos do console ficam no banco. Com o banco
desligado, ficam em `dados/julgamentos.json`. As duas lojas nunca se misturam.
Se o banco cair com ele ligado, o console mostra o erro e não salva, em vez de
gravar no arquivo: um julgamento perdido em silêncio corromperia o kappa.

Cada turno também guarda o commit do código que o respondeu
(`turno.commit_git`), então a métrica por versão sobrevive a um reinício do
servidor com a sessão ainda viva. `turno.interrompido` (migração 003) diz se o
aplicativo cortou a resposta. O texto gravado é o que chegou a sair. Depois de
atualizar o código, rode `npm run banco:migrar`: sem a migração 003 a gravação
de cada turno falha (só no log, a resposta segue normal). O servidor avisa
isso ao subir, com `banco: falta a migracao 003 (turno.interrompido); rode npm
run banco:migrar`.

## Julgamento sobre respostas congeladas

Com o LLM ligado o texto muda a cada chamada. Se o Leo julgasse no console a
resposta gerada na hora e os juízes automáticos outra, o kappa compararia
julgamentos de textos diferentes. Por isso as respostas do dev são
**congeladas** num arquivo, e todo mundo julga esse arquivo.

```bash
cd servidor
# 1. Congelar (grava depois de cada pergunta; rodar de novo com --arquivo retoma)
node --env-file=.env ferramentas/congelar-respostas.mjs --pausa-ms 20000
# 2. Juízes lacrados, A e B, sobre o mesmo arquivo
node --env-file=.env ferramentas/prejulgar.mjs --congelado dados/julgamento/respostas-dev-<carimbo>.json --pausa-ms 20000
# 3. Leo julga no console o mesmo arquivo
RESPOSTAS_CONGELADAS=dados/julgamento/respostas-dev-<carimbo>.json npm start
# 4. Concordância
node ferramentas/concordancia.mjs --congelado dados/julgamento/respostas-dev-<carimbo>.json
```

**Congelar** (`npm run congelar`). Responde como o console, com o mesmo
roteador (`src/montagem.js`), e grava por pergunta o texto final, a fonte, o
alerta, o símbolo, os trechos que o LLM leu (com o texto), provedor, modelo,
raciocínio, commit e hora de Natal. Pula o `id` já gravado e refaz o que ficou
com `erro`. Nenhuma falha para a rodada. O 429 espera o `retry-after`. Recusa
rodar sem LLM (a menos que se passe `--sem-llm`) e recusa retomar um arquivo
feito com outro LLM. Só o dev: `reserva` e `tudo` são recusados, e a reserva só
abre com `--marco`, que quem passa é o Leo. Saída em
`dados/julgamento/respostas-dev-AAAA-MM-DD-HHMMSS.json`, que é dado de pesquisa
e vai para o git.

**Console sobre o arquivo.** Com `RESPOSTAS_CONGELADAS=<arquivo>` no ambiente,
`/api/gabarito` serve só as perguntas do arquivo, com o texto congelado, sem
gerar nada, e os julgamentos vão para `julgamentos-<nome do congelado>.json`
ao lado dele, nunca para a loja de sempre, nem com o banco ligado. O log de
subida diz os dois arquivos. Caminho errado derruba o servidor na subida. A
pré-classificação sugerida não aparece nesse modo: ela seria um terceiro
avaliador que só o humano vê, e inflaria a concordância dele com os juízes
justo nas recusas. Os trechos que o LLM leu aparecem embaixo da resposta,
recolhidos e com a página de cada um: são os mesmos que os juízes leem, e sem
eles o humano não separa correta e fundamentada de correta sem fundamento, e o
kappa Leo x juiz mediria a diferença de informação, não a de julgamento. Cada
julgamento grava junto o texto julgado e a hora de Natal, como os dos juízes, e
a concordância tira da conta o que foi dado sobre outro texto. Uma faixa no
topo diz o modo: o arquivo julgado e onde o julgamento grava, ou que as
respostas foram geradas na hora. Sem a variável, nada muda.

**Prejulgar** (`npm run prejulgar`). Dois juízes com métodos diferentes, e não
só palavras diferentes: o A (`openai/gpt-oss-120b`, da família do gerador,
maior) preenche uma rubrica de quatro itens e só então dá o veredito. O B
(`qwen/qwen3.8-27b`, outra família, `reasoning_effort` none) extrai as
afirmações factuais da resposta, confere cada uma contra os trechos e a
referência, e só então classifica. Os dois recebem a pergunta, a referência e a
fonte canônica do gabarito, os trechos e a resposta, e devolvem JSON com
`classe`, `justificativa` e `citacao`. Classe fora das cinco é refeita uma vez e
depois marcada `invalida`. Saída cortada por `maxTokens` é refeita com o dobro;
cortada de novo, fica `invalida` com `cortada`, e rodar de novo a refaz. Mesmas
regras de gravação, retomada e 429 do congelador. A chave gratuita da Groq dá
8.000 tokens por minuto e 1.000 pedidos por dia por modelo, daí o `--pausa-ms`.
Saída em `dados/julgamento/lacrado/`, fora do git, e **o terminal nunca mostra
a classe**: o Leo só abre essa pasta depois de julgar. O cabeçalho de cada
arquivo guarda o hash do prompt do juiz, e retomar com outro prompt é recusado.

As definições das cinco classes são **as mesmas nos dois juízes** e são as da
seção 10.2: `incorreta` é divergir da referência. Um fato que bate com a
referência mas não está nos trechos é acerto por sorte
(`correta_sem_fundamento`), não erro. Responder outra coisa que não a pergunta
é `incorreta`, não recusa. Resposta de símbolo se julga pela referência e pelo
símbolo identificado. Mudar isso é mudar a definição, primeiro na 10.2.

Nas duas ferramentas cada espera de 429 tem teto de 120 s, e três perguntas
seguidas sem nada de bom param a rodada com a mensagem do último erro
(provável cota esgotada ou chave inválida). O arquivo parcial vale: o mesmo
comando, ou `--arquivo` no congelador, retoma de onde parou.

**Concordância** (`npm run concordancia`). Kappa de Cohen (a mesma função do
console) entre A e B, com a concordância e o número de discordâncias, nunca os
rótulos. Com o julgamento do Leo presente para aquele congelado, imprime também
Leo x A e Leo x B, e só então a lista das discordâncias, e só das perguntas que
ele já julgou. `--amostra 20 --semente 7` sorteia as perguntas que o Leo julga
sem abrir os arquivos dos juízes. Veredito dado sobre texto diferente do
congelado (o `texto_julgado` de cada um é conferido) sai da conta e é contado
à parte.

### A medida do modo conectado

```
# congelar com o LLM, temperatura 0, no limiar e na busca da medida
LLM_PROVEDOR=groq LLM_TEMPERATURA=0 LIMIAR_CONFIANCA=0.10 EMB_PROVEDOR=local \
  node --env-file=.env ferramentas/congelar-respostas.mjs --pausa-ms 20000 --arquivo <arquivo>
node --env-file=.env ferramentas/prejulgar.mjs --congelado <arquivo> --juiz a --pausa-ms 25000
node ferramentas/marcar-recusa.mjs --congelado <arquivo>      # o Leo: recusou ou tentou responder
node ferramentas/medida-conectado.mjs --congelado <arquivo>
```

Duas métricas separadas. **Recusa**, nas 14 fora de escopo: a do roteador pelo
limiar conta sozinha, e a que chegou a um domínio conta pela marca do Leo. Sem
marca, sai faixa. **Atendimento**, nas 24 de manual: `correta_fundamentada`
pelo juiz A, provisório até o Leo julgar e o kappa Leo x A existir. Do juiz sai
só a contagem. O critério (recusa ≥ 13/14 e atendimento ≥ 14/24) foi registrado
antes de medir em `docs/rodadas/planos/2026-10-28-madrugada.md`. O congelado
grava limiar e busca, e a retomada recusa arquivo de outra configuração.
`ferramentas/medir-embutir.mjs` mede o e5 sozinho, para separar dentro do TTFA.

## Confiança calibrada contra a heurística

```
node ferramentas/calibracao.mjs                               # só o limpo
node ferramentas/calibracao.mjs --transcricoes <arquivo>      # mais a H6 sob ASR real
```

Regressão logística sobre cobertura, BM25 do vencedor, massa, trechos casados e
termos da pergunta, contra a heurística crua e a heurística por Platt, todas
deixa-um-fora. Alvo objetivo: a página do primeiro trecho do manual está entre
as canônicas, nas 22 de manual com fonte canônica, mais as 14 fora de escopo
como 0. Comparação, não substituição: não muda o roteador.

## Tabela de TTS

`node ferramentas/tts-tabela.mjs`, com o Voicebox aberto. Piper contra Kokoro
(`pf_dora`, `pm_alex`) nas 62 frases do dev: tempo de síntese, fator de tempo
real e WER do Whisper sobre o áudio. Apaga do Voicebox os perfis e o histórico
que criou. O Piper sorteia ruído interno na síntese: a mesma frase dá áudio
diferente a cada chamada, então WER de voz se compara na mesma rodada.

## Registro de experimentos

`dados/registro/experimentos.jsonl`, versionado e só de acréscimo. Robustez,
ablação, latência, calibração, TTS, `comparar-asr` e a medida do modo conectado
gravam uma linha por métrica: data de Natal, commit (`+mod` se a árvore estava
suja), ferramenta, configuração, conjunto, métrica, acertos, total, valor e
intervalo. O capítulo de resultados sai dele, não de relatório em prosa.
Rodada sob `node --test` não grava; `REGISTRO_EXPERIMENTOS=<arquivo>` desvia uma
rodada de conferência. O arquivo não suja a árvore para `versaoDoCodigo`.

## Latência em bancada

`npm run latencia` manda as perguntas do gabarito DEV pelo WebSocket, uma por
vez, e mede o que o servidor cronometrou. O servidor precisa estar de pé
(`npm start`, na porta de `PORTA` ou 8787). Sem ele a bancada avisa e sai com
código 1. A reserva nunca é lida: o argumento `reserva` é recusado.

```
npm run latencia                                 (sem pedir áudio)
npm run latencia -- --voz                        (pede áudio: ttfa_artigo_ms)
npm run latencia -- --dominio manual --max 5     (amostra, para o LLM lento)
npm run latencia -- --limite-ms 60000            (limite por pergunta; padrão 120000)
npm run latencia -- --pausa-ms 25000             (pausa entre perguntas, fora da medida; chave gratuita da Groq)
```

Por pergunta ela registra `ttft_ms`, `primeira_frase_ms`, `ttfa_artigo_ms`,
`fim_ms`, o número de frases e o domínio obtido. `fim_ms` sai dos marcos da
telemetria (`fim_da_resposta` menos `comando_reconhecido`), não de relógio do
cliente; `ida_e_volta_ms` é o relógio do cliente, do envio ao `fim`, só para
conferir. O CSV vai para `dados/latencia/latencia-AAAA-MM-DD-HHMMSS.csv`
(pasta ignorada pelo git).

O resumo imprime mediana e p90 por domínio esperado, no geral e por domínio
obtido, com o LLM e a voz que o servidor informa em `/saude`, os filtros usados
e o `n` de cada grupo, para uma amostra nunca passar pelo conjunto inteiro.
Quando alguma pergunta de um domínio esperado foi respondida por outro (por
exemplo, uma recusa do roteador), uma linha diz quais, para a mediana do grupo
não esconder o desvio. Recusa aparece como domínio obtido `nenhum`.

Pergunta que termina em `erro` (inclusive o `erro` sem `id_turno` enquanto ela
está pendente) ou estoura o limite fica no CSV com o motivo, sai das
estatísticas e é contada e listada no resumo. Se o servidor fechar a conexão no
meio, a rodada para com mensagem clara e código 1, e o CSV guarda o que já foi
medido. Onde não há medida, o resumo diz por quê: `sem llm` (ttft sem LLM),
`sem voz` (ttfa do artigo sem `--voz` ou com voz `nenhum`) e `nao medido`
(turno terminado sem o marco). No CSV, que é dado para script, célula numérica
vazia quer dizer não medido. Os marcos têm resolução de 1 ms, então respostas
sem LLM e sem voz saem em 0 a 2 ms. O p90 de um grupo com menos de 10 valores
(`n` pequeno) é só indicativo.

## Contexto contra latência

`npm run contexto` mede a fronteira entre fundamentação e latência: para cada
estratégia de contexto do manual (`trechos-4`, `frases`, `trechos-2`,
`trechos-1`, `sem-trechos`), o que chega ao prompt contra o tempo até o primeiro
token. Usa só as perguntas DEV do manual, dentro do escopo. A reserva nunca é
lida e o argumento `reserva` é recusado. Os achados vêm do mesmo domínio que o
servidor roda hoje (índice e vocabulário, sem busca vetorial) e o prompt vem de
`src/dominios/contexto-manual.js`, o mesmo código do servidor.

```
npm run contexto                                   (provedor local, todas as estratégias)
npm run contexto -- --provedor groq                (as mesmas estratégias na nuvem)
npm run contexto -- --estrategias trechos-4,trechos-1 --max 5
npm run contexto -- --semente 7 --limite-ms 120000 --pausa-ms 2000
npm run contexto -- --provedor groq --modelo <id do modelo>   (outro modelo só nesta rodada)
npm run contexto -- --provedor groq --modelo openai/gpt-oss-20b --raciocinio low
npm run contexto -- --saida <pasta>                (padrão: dados/latencia)
```

O provedor local precisa do Ollama de pé (`docker start ollama-tcc`). A Groq
precisa de `GROQ_API_KEY`, que nunca vai para o git. Nem o servidor nem as
ferramentas leem o `.env` sozinhos (veja a seção do banco): defina a variável no
ambiente do shell (`GROQ_API_KEY=... npm run contexto -- --provedor groq`) ou
rode de dentro de `servidor/` com `node --env-file=.env
ferramentas/medir-contexto.mjs --provedor groq`. Cuidado: `--env-file` carrega o
arquivo inteiro, e um `LOCAL_MODELO`, `GROQ_MODELO` ou `LLM_PROVEDOR` ali troca o
modelo medido sem aviso (confira o modelo no resumo). Sem a chave, a
ferramenta diz qual variável definir e sai com código 1. Plano gratuito tem
limite de taxa: use `--pausa-ms`. `--saida <pasta>` (também na bancada de
latência) muda onde o CSV é gravado. Os testes usam uma pasta temporária para
não deixar CSV falso em `dados/latencia`.

A célula `sem-trechos` manda a mesma mensagem das outras (`Trechos do manual:`,
contexto vazio, `Pergunta: ...`), só sem nenhum trecho. Ela existe para ancorar
o intercepto do ajuste linear: com uns 30 tokens novos, os pontos dela ficam
perto da origem da reta e prendem o custo fixo com medida, em vez de ele ser
extrapolado a partir das outras quatro. O ttft dela não é o custo fixo, porque
inclui esses 30 tokens, mas é um teto para ele. Nela o ms por token novo sai
maior que nas outras, porque o custo fixo se divide por poucos tokens. Na
nuvem, onde o custo fixo inclui a rede, pode sair muito maior, e é esperado.
`pagina_ok` sai falso (ou vazio, sem página conhecida) e `cobertura` sai 0 (1
se a resposta de referência não tiver termo): o modelo não recebeu o manual, e
a tabela diz isso em vez de esconder.

`--modelo <nome>` troca o modelo só nessa rodada, sem mexer nas variáveis de
ambiente. O modelo aparece no cabeçalho do resumo, na coluna `modelo` e no nome
do arquivo. A comparação pretendida tem quatro células, todas conferidas com a
chave do projeto em 25/10/2026:

- Qwen 1,5B local (o padrão do provedor `local`, na CPU);
- `allam-2-7b`, sem raciocínio, com contexto de 4096 tokens;
- `qwen/qwen3.8-27b --raciocinio none`, em preview, que pode ser descontinuado;
- `openai/gpt-oss-20b --raciocinio low`, que mostra as duas medidas (adiante).

O `llama-3.1-8b-instant` e o `llama-3.3-70b-versatile` responderam 404 para a
chave gratuita do projeto em 25/10/2026, por isso não estão na comparação. Quais
modelos estão disponíveis depende do plano da chave. Confira com `GET
https://api.groq.com/openai/v1/models`. Modelos de raciocínio (gpt-oss, qwen3)
emitem o raciocínio antes do conteúdo, e entram na comparação pelas duas medidas
de ttft descritas adiante.

Não precisa de um modelo do tamanho do Qwen 1,5B no Groq. Se mesmo um modelo de
7B a 27B na nuvem tiver ttft menor que o de 1,5B na CPU, isso mostra que o
ganho não vem de modelo menor, porque o tamanho joga a favor da CPU. Vem de onde
e de como a inferência roda, sem separar hardware de software.

`--raciocinio <nível>` define o esforço de raciocínio só nessa rodada (por
exemplo `low` no gpt-oss e `none` no qwen3). Vazio é recusado com exit 1. Sem
ele vale o padrão do provedor, e com `--modelo` sem `--raciocinio` o modelo vai
sem raciocínio. O valor efetivo (ou `nenhum`) aparece no cabeçalho do resumo e na
coluna `raciocinio`, e entra no nome do arquivo depois do modelo (`-low`,
`-none`), porque registra o que foi enviado ao provedor. Com raciocínio de
verdade o corpo pede `max_tokens` 400 em vez de 8, senão o raciocínio gasta tudo
e o conteúdo nunca chega (o aquecimento também). `none` (em
qualquer caixa) conta como sem raciocínio para a medida: vai ao provedor como
`reasoning_effort: none`, que desliga o raciocínio do qwen3, mas fica com 8
tokens, aquecimento de 1 e sem o segundo ajuste. A chamada mede dois
tempos no cliente: `ttft_qualquer_ms`, até o primeiro pedaço de raciocínio ou
de conteúdo, que é a leitura do prompt. E `ttft_ms`, até o primeiro pedaço de
conteúdo, que é o que o usuário percebe. Sem raciocínio os dois coincidem. Se o
tempo esgota depois do raciocínio e antes do conteúdo, a linha guarda o
`ttft_qualquer_ms`, deixa o `ttft_ms` vazio e o erro é `sem conteudo antes do
limite`.

**Limite de taxa (429).** A chave gratuita da Groq tem 8.000 tokens por minuto.
Uma rodada completa (5 estratégias x 24 perguntas, de 86 mil a 120 mil tokens de
prompt conforme o tokenizador) leva por isso de 11 a 19 minutos, quase tudo
espera (medido em 25/10). Quando uma chamada, medida ou de
aquecimento, volta com `status` 429, a ferramenta espera o `retry-after` do
provedor (10 s se ele não disser, no máximo 120 s) e repete, até 6 vezes por
chamada. A espera não entra no ttft, que é de cada tentativa, e o resumo conta
as repetições por estratégia (`repeticoes por limite de taxa`). As do aquecimento
vão no cabeçalho. Esgotadas as 6, a linha sai com o erro do 429. Só o status 429
conta, não o texto da mensagem.

O CSV vai para
`dados/latencia/contexto-<provedor>-<modelo>[-<raciocinio>]-AAAA-MM-DD-HHMMSS.csv`,
em hora de Natal (no nome, modelo e raciocínio vão em minúsculas e todo
caractere fora de `a-z`, `0-9` e `.` vira `-`, e sem raciocínio o trecho some),
com as colunas `caso, estrategia, provedor, modelo, raciocinio, tokens_sistema,
tokens_prompt, ttft_qualquer_ms, ttft_ms, ms_por_token, pagina_ok, cobertura,
erro, repeticoes`; `repeticoes` conta as esperas por 429 da linha (os CSVs da
nuvem de 25/10 são anteriores a essa coluna, e a contagem deles está nos
`-resumo.txt` guardados ao lado). Célula numérica vazia quer dizer não medido (tempo esgotado, erro, ou
provedor que não informa o uso de tokens). No resumo, que é texto para gente, o
motivo vem por extenso (`nao informado pelo provedor`, `nenhuma medicao
valida`). `pagina_ok` é verdadeiro quando alguma página de `fonte_canonica`
aparece num cabeçalho `[pagina P]` do contexto. Sem página conhecida (`a
confirmar`) fica vazio, e a porcentagem do resumo conta só as perguntas com
página (`de N com pagina conhecida`). `cobertura` é a fração dos termos da
resposta de referência presentes no contexto: medem o que chegou ao modelo, não
o que ele respondeu. O resumo traz, por estratégia, o `n` medido, a mediana de
tokens do prompt, a mediana e o p10 a p90 do ttft, a mediana de ms por token
novo, a porcentagem de prompts com a página canônica, a cobertura média e as
contagens de erros e de tempos esgotados (que ficam fora das estatísticas).
Tempos esgotados fora das medianas podem puxá-las para baixo, se justamente os
casos lentos de uma estratégia estouraram o limite. Por isso a contagem sai
impressa em cada linha. Com `n` menor que 10 os percentis são só indicativos.

Duas precauções fazem parte da medida, não são detalhe:

- **Marca única e ordem sorteada.** O prompt de 1 trecho é prefixo exato do de
  4. Medido logo depois, o Ollama reaproveitou o prefixo em cache e reportou
  0,8 s (0,9 ms por token, impossível nesta CPU). Por isso cada chamada leva
  uma marca única no início da mensagem do usuário (identificador da execução
  e contador primeiro, depois caso e estratégia. Assim as estratégias de uma
  pergunta não dividem prefixo nenhum além do `SISTEMA`), e a ordem das estratégias é sorteada por
  pergunta com uma semente (`--semente`, impressa no resumo) para a rodada ser
  refeita igual. Uma chamada de aquecimento antes da primeira medição carrega o
  modelo e não entra na conta.
- **O ttft é medido no cliente**, no primeiro pedaço não vazio da resposta. O
  `prompt_eval_duration` do próprio Ollama subnotifica prompt longo.

**Como ler.** As estratégias se comparam no **ttft** (a figura é fundamentação
contra ttft). O **ms por token novo** descreve a máquina, não a estratégia: é a
taxa de processamento de prompt, serve para comparar CPU local com nuvem e para
conferir cache, e só vale onde não há custo fixo relevante e o prefixo do
`SISTEMA` fica em cache (local). "Novo" porque o `SISTEMA` é igual em toda
chamada: `ms_por_token = ttft_ms / (tokens_prompt - tokens_sistema)`, só quando
os dois são conhecidos. Ele usa o tempo de conteúdo (`ttft_ms`, a latência
percebida), enquanto o ajuste usa o primeiro token de qualquer tipo. `tokens_sistema` vem do aquecimento, que usa o `SISTEMA`
real (por isso a primeira medição não paga sozinha a avaliação do prefixo) e uma
mensagem fixa curta. O valor inclui os poucos tokens dessa mensagem, um erro
pequeno e conhecido. Se o aquecimento falha, a rodada para com `aquecimento
falhou: <motivo>`, exit 1 e sem CSV: sem o prefixo em cache não há medida válida.

**Ajuste linear.** O resumo termina com um ajuste de mínimos quadrados do ttft
contra os tokens novos, com todas as estratégias juntas: o **custo fixo** é o
intercepto (ms) e o **custo por token novo** é a inclinação (ms), cada um com
intervalo de 95% (1,96 erro-padrão, aproximação normal, estreita demais com `n`
pequeno), mais R2 e `n`. O ajuste usa o `ttft_qualquer_ms` (a leitura do
prompt. Em CSV antigo, sem essa coluna, o `ttft_ms`). Com raciocínio sai também
o ajuste do `ttft_ms`, rotulado como latência percebida. Ao lado do intervalo
clássico vai o robusto (HC1, White com correção n/(n-2)), que não supõe a mesma
variância em todo tamanho de prompt: na CPU o ruído cresce com o prompt (de
0,08 s sem trecho a 1,3 a 2,4 s com trechos) e o intervalo clássico erra onde a
variância muda. É isto que testa "o ttft cresce em linha reta, sem custo fixo":
intercepto compatível com zero e R2 alto. Na nuvem o intercepto é o que não
cresce com o prompt (rede, fila e escalonamento do provedor), e não se lê como
tempo de rede. O `SISTEMA` pode ficar abaixo do limite de cache do provedor,
então desconfie do ms por token novo e leia o ajuste e o ttft. Sem contagem de
tokens do provedor, a linha diz `nao informado pelo provedor`. Intervalo menor
que meia unidade da última casa sai como `abaixo de 0,5` (ou `0,05`), nunca
como `+-0`, que leria como "sem incerteza". Com `n` pequeno o HC1 também é
indicativo. No provedor `local`, chamada abaixo de 5 ms por token novo gera a
linha `suspeita de cache`, com o nome das chamadas: na CPU, é prefixo vindo do
cache, não medida. Na nuvem o aviso não sai, porque na nuvem a leitura é de fato
de 0,11 a 0,16 ms por token (Groq, 25/10).

Os nomes de arquivo usam hora de Natal nas duas bancadas (contexto e latência),
e as duas rejeitam opção repetida.

## Estrutura

```
ingestao/indexar.js        PDF para trechos com número de página
src/busca/lexical.js       BM25, a linha de base sem chave de API
src/dominios/base.js       a porta de domínio, e o contrato da tese
src/dominios/simbolos.js   caminho A: descrição do motorista para símbolo
src/dominios/manual.js     recuperação sobre o manual e redação falada
src/dominios/roteador.js   escolhe o domínio, ou recusa
src/provedores/llm.js      OpenAI e Groq atrás da mesma interface
src/provedores/voz.js      voz no servidor: nenhum, piper ou elevenlabs
src/telemetria/cronometro.js   TTFA do artigo e TTFA percebido
src/telemetria/estatistica.js  mediana, percentil e resumo por grupo da bancada de latência
src/conversa/              memória de sessão, pergunta de volta, frases e o turno do WebSocket
src/banco/                 gravação, migração e exportação das conversas (Postgres)
src/servidor.js            HTTP para teste, WebSocket para o app
src/montagem.js            montagem do roteador, comum ao servidor e ao congelador
src/natal.js               hora de Natal dos carimbos, comum ao console e às ferramentas
ferramentas/testar-simbolos.mjs
ferramentas/medir-latencia.mjs   bancada de latência pelo websocket
ferramentas/medir-contexto.mjs   contexto contra latência, por estratégia
ferramentas/medicao.mjs    cálculo por pergunta e agregados, comum ao avaliar, à ablação e à robustez
ferramentas/ablacao.mjs    cada fator do escore desligado, um por vez e todos juntos
ferramentas/ruido.mjs      ruído de reconhecimento de fala sintético, em três níveis
ferramentas/robustez.mjs   recuperação e ponta a ponta sob esse ruído, no dev
ferramentas/congelar-respostas.mjs   congela as respostas do dev
ferramentas/prejulgar.mjs  dois juízes lacrados
ferramentas/concordancia.mjs   kappa entre juízes e com o Leo
ferramentas/julgamento.mjs     lógica das três, testável sem rede
```


## Linha de base medida

```
npm run gabarito   # gera dados/gabarito.csv (90 perguntas)
npm run avaliar    # roda e mede
npm run varrer     # curva do limiar de recusa
```

Lexical pura, sem LLM e sem embeddings.

| Métrica | 16/10 | 22/10 | Alvo do A4 |
|---|---|---|---|
| Roteamento geral | 73% | **86%** | acima de 95% |
| Roteamento, símbolos | 80% | **100%** | |
| Roteamento, manual | 69% | 77% | |
| **Identificação do símbolo** | 70% | **97%** | |
| Recusa fora de escopo | 80% | **80%** | acima de 80% |
| Página citada, exata | 74% | **90%** | |
| Página citada, tolerância de 2 | 83% | **96%** | |
| Estabilidade de fraseado | 3 de 6 | **6 de 6** | |
| Latência do roteador | 1 ms | mediana 0 ms, p95 2 ms | |

### O que moveu os números

**Aparência separada de significado.** O manual diz o que a luz significa
("Pressão dos pneus muito baixa"). O motorista diz o que ela parece ("um pneu
murcho com um ponto de exclamação"). Casar descrição contra significado é casar
dois eixos diferentes, e era a causa de 30% de erro. `dados/aparencia.json`
descreve os 35 glifos em vocabulário de leigo, escrito olhando cada recorte.
Casar por aparência e responder por significado levou a identificação de 70%
para 97%, e fez as três formulações de cada pergunta concordarem em 6 de 6
grupos, contra 3 de 6 antes.

**Cor como fator, não como parcela.** A cor somava 4 pontos fixos, o que deixou
de significar algo quando os escores passaram a chegar a 50: "luz vermelha de
bateria" escolhia a bateria de celular, que é branca. Virou multiplicador.

**Ambiguidade por margem relativa.** Margem absoluta não serve: 4 pontos são
decisivos num escore de 6 e irrelevantes num de 50.

**Vocabulário do motorista.** `dados/vocabulario.json` traduz "calibragem" para
"pressão", "macaco" para "ferramentas de bordo", "capô" para "tampa do
compartimento do motor". Escrito como vocabulário geral, não a partir da lista
de falhas, porque ajustar aos casos que falharam seria ajustar ao teste.

**Cobertura ponderada por IDF, com massa.** Contar termo a termo dilui ("onde
fica o macaco do carro" tem um termo informativo e três vazios) e proporção
sozinha infla pergunta curta ("que horas são" passava com um token). Agora
pesa por raridade e exige evidência absoluta mínima.

### Ablação: quanto cada fator vale

```
npm run ablacao                      # só o dev; recusa reserva e tudo
npm run ablacao -- --saida <pasta>   # padrão: dados/ablacao (fora do git)
```

Roda a configuração completa, cada fator desligado sozinho e todos desligados,
e mede o mesmo que o `avaliar`, com a mesma conta (`ferramentas/medicao.mjs`).
Sempre lexical, sem LLM e sem embeddings. Os fatores são chaves opcionais dos
construtores, todas ligadas por padrão, e cada uma desligada volta ao
comportamento que o comentário do fator descreve como o anterior:

| Chave | Desligada |
|---|---|
| vocabulário | `criarDominioManual` recebe um vocabulário vazio (`{ expansoes: {} }`), não `null` |
| `aparencia` | casa só contra o significado do catálogo, como antes da separação |
| `corMultiplicativa` | a cor soma ou subtrai 4 pontos fixos; símbolo da cor citada sem termo casado entra com 4 |
| `coringa` | sem a penalidade de 0,45 |
| `idf` | peso 1 de IDF por termo, no domínio de símbolos |
| `coberturaIdf` | cobertura do manual com peso 1 por termo; a massa continua |
| `massa` | sem o fator `cobertos / (cobertos + 7)`, fica a proporção |

Vazio, e não `null`, porque com `null` o manual troca a fórmula inteira da
confiança pela contagem simples, sem IDF, sem massa e sem crédito de sinônimo,
e a linha mediria quatro fatores juntos. A linha "sem coberturaIdf" sai com
nota: a constante 7 da massa foi escolhida na escala do IDF, então ela não
isola o IDF. Quem isola é "sem idf e sem massa", ao lado de "sem massa".

O limiar de confiança é o do `config` (`LIMIAR_CONFIANCA` o troca), impresso
no cabeçalho e gravado na coluna `limiar`, e é o mesmo em todas as linhas.
Cada linha mede o fator tirado sem reajustar o limiar. Escolher o melhor
limiar por linha no dev seria afinar.

O resumo no terminal mostra a diferença para a completa em pontos percentuais,
calculada das frações e não das porcentagens arredondadas. A página aparece de
dois jeitos: `pag` e `pag+-2` só sobre as perguntas roteadas, como no
`avaliar`, com denominador que muda com o roteamento; `pag fixo` e
`pag+-2 fixo` sobre todas as perguntas com fonte canônica, contando como erro
a não roteada ou roteada para o domínio errado. No CSV, diferença zero sai
`0` e diferença sem base comparável sai vazia. O CSV vai para
`dados/ablacao/ablacao-AAAA-MM-DD-HHMMSS.csv`, no horário de Natal.

### Robustez a ruído de reconhecimento de fala

```
npm run robustez                       # só o dev; lexical e lexical + vocabulário
EMB_PROVEDOR=local npm run robustez    # mais vetorial e híbrido, com o servidor de embeddings no ar
npm run robustez -- --saida <pasta>    # padrão: dados/robustez (fora do git)
npm run robustez -- --sementes 30      # padrão: 5; sempre as sementes 1 a N
```

`ferramentas/ruido.mjs` suja a pergunta em três níveis cumulativos (leve,
médio, pesado) com regras genéricas do português falado: queda do -r final,
grafias de /s/ e /z/, epêntese, vizinha fonética de palavra curta, preposição
engolida, troca de consoante e muleta. Regras, tabelas, probabilidades e as
cinco sementes foram commitadas antes da primeira medida e não se mexem depois.
Mais sementes são sempre de 1 a N, então a rodada de cinco fica contida em
qualquer rodada maior e ninguém escolhe quais sementes entram.

Para cada nível e semente a ferramenta mede o top-1, o top-4 e o top-5 da
página canônica nos quatro métodos de recuperação. O top-4 é o número que
descreve o sistema, porque o LLM recebe quatro trechos. O top-5 fica para
comparar com as rodadas anteriores a 28/10. As medidas usam as peças do domínio
(`criarBuscaManual` em `manual.js`), e o ponta a ponta do `avaliar` na linha de
base lexical. Todo denominador é fixo: pergunta que o ruído tira do roteamento
conta como erro, não sai do total. Sem `EMB_PROVEDOR`, ou com o servidor de
embeddings fora, as colunas vetorial e híbrido faltam e o terminal diz por quê.
Imprime média e faixa entre as sementes e grava quatro CSV em `dados/robustez/`:
por semente, o resumo, as perguntas com ruído, para leitura, e o acerto por
pergunta, que o intervalo de `comparar-asr.mjs` reamostra. Nenhuma chamada
de LLM. Mede sensibilidade a uma perturbação sintética, não desempenho com
reconhecedor de fala real.

O que a perturbação cobre e o que não cobre. Ela **inclui** grafia errada de
caractere (epêntese, /s/ e /z/, queda do -r) e substituição por palavra real,
concentrada em palavra curta (`mais` e `mas`, `sem` e `cem`, `oleo` e `olho`).
Ela **não cobre** substituição de palavra de conteúdo ao longo do enunciado
("precisão" no lugar de "pressão") nem erro de fronteira de palavra, que são o
grosso do erro de um reconhecedor com modelo de língua, porque ele emite palavra
do léxico. A tabela não é "só corrupção de caractere" nem "mede ASR".

### Robustez com reconhecedor de fala real

```
# uma vez: a venv do ASR (Python 3.13; o modelo small do Whisper baixa na primeira rodada)
py -3.13 -m venv ferramentas/.venv-asr
ferramentas/.venv-asr/Scripts/python.exe -m pip install faster-whisper numpy scikit-learn piper-tts==1.8.0
# ou, com as versoes exatas das medidas de 05/11: -m pip install -r ferramentas/requirements-asr.txt
# (Node: a versao das medidas esta em servidor/.nvmrc)

node ferramentas/asr-real.mjs                                   # dados/asr/transcricoes-dev-<carimbo>.json
EMB_PROVEDOR=local npm run robustez -- --transcricoes <arquivo> # a mesma tabela, sobre as transcrições
node ferramentas/comparar-asr.mjs --sintetico <carimbo> --asr <carimbo>   # H4 e H5 do plano de 28/10
```

O Piper fala as 62 perguntas do dev, soma-se ruído rosa em 20, 10, 5, 0 e −5 dB
(três sementes, gerado por código) e o faster-whisper `small` transcreve, com
decodificação determinística. A robustez mede as transcrições no lugar do
ruído sintético, e `comparar-asr.mjs` pareia cada nível sintético com o de SNR
de WER mais próxima e aplica as regras de H4 e H5
(`docs/rodadas/planos/2026-10-28-madrugada.md`). Mede ASR real sobre fala
sintetizada, com uma voz e ruído estacionário, não fala humana em cabine.

### A curva do limiar, que é um resultado e não um detalhe

`dados/curva-limiar.txt`. O limiar de recusa controla duas coisas opostas, e a
varredura torna a escolha explícita em vez de enterrá-la numa constante:

| Limiar | Roteamento | Manual | Símbolos | Recusa |
|---|---|---|---|---|
| 0.10 | 87% | 97% | 100% | 65% |
| **0.15** | **86%** | **77%** | **100%** | **80%** |
| 0.25 | 78% | 49% | 100% | 95% |

Fica em **0.15**: num assistente veicular o erro caro é responder errado sobre o
carro, não deixar de responder.

**O ponto que isso deixa claro:** mexer na constante só desliza sobre a mesma
curva. Deslocar a curva exige recuperação vetorial e a recusa do próprio LLM.
As duas agora têm linha de base registrada, que é o que faz a comparação valer.

A tabela acima é de 22/10, sobre as 90 perguntas, antes da partição dev e
reserva. A varredura que vale daqui em diante é a de baixo, só no dev.

### Curva de operação: constante de massa contra limiar

```
npm run curva                          # só o dev; grava em dados/curva (fora do git)
EMB_PROVEDOR=local npm run curva -- --hibrido   # a mesma grade com a busca híbrida
```

O fator de massa da cobertura, `cobertos/(cobertos+7)`, e o limiar 0,15 fazem o
mesmo trabalho: subir qualquer um dos dois recusa mais. A ferramenta varre os
dois juntos (constante 1 a 30 e sem massa, limiar 0,05 a 0,40) e imprime a
grade, a fronteira e o custo assimétrico: responder fora de escopo pesa `w`,
recusar pergunta legítima pesa 1, para `w` em 1, 3, 5 e 10.

Medido em 26/10/2026 no dev: o ponto de então (7; 0,15) dá manual 17/24 e recusa
11/14, uma pergunta abaixo da fronteira (18/24 com a mesma recusa). Três pares
bem diferentes caem nesse mesmo ponto da fronteira: constante 1 com limiar
0,25, constante 30 com 0,05 e sem massa com 0,30. É a prova de que as duas
constantes são substituíveis. Mudar o ponto por uma pergunta no dev seria afinar
no dev. A escolha só se refaz com a reserva, em marco.

**Ponto reescolhido do dev.** O 0,15 saiu de 22/10 sobre as 90 perguntas, com a
reserva dentro, e no dev não era o melhor ponto para peso nenhum. Com o custo
declarado antes de medir (w = 10, `docs/rodadas/planos/2026-10-26-limiar-por-classe.md`),
o limiar padrão passou a 0,275: manual 8/24, recusa 14/14, símbolos 20/20,
página fixa 26/42. Limiar por classe (resposta com alerta contra o resto) parou
na regra de parada: só 1 pergunta fora de escopo do dev cai na classe com alerta.
Vale só depois de medido na reserva, em marco.

**Híbrido e recusa convivem.** A confiança lia o `escore` do primeiro trecho,
que na lexical é BM25 e no híbrido é a fusão por rank, perto de 0,03. Com isso
`escore/12` ia a zero e o atendimento caía para 34%. Agora ela recebe o BM25 do
trecho vencedor por nome (`confiancaHeuristica({ cobertura, bm25 })` em
`manual.js`), e passar a escala errada falha em vez de errar calado. Com
`--hibrido`, no ponto (7; 0,15): manual 16/24 e recusa 11/14, contra 17/24 e
11/14 da lexical, e página fixa 30/42 contra 32/42. Sem LLM, o híbrido não
compensa: o ganho dele é no top-5, e sem LLM a resposta cita só as páginas dos
primeiros trechos. Os 135 MB do modelo e o processo a mais só se pagam com o LLM
lendo os quatro trechos.

## Vozes locais (variável `VOZ`)

Uma variável escolhe a voz pelo nome curto, sem mexer nas variáveis de cada
provedor: `VOZ=alex npm start`. Todas rodam sem rede. O catálogo está em
`src/provedores/vozes.js`.

| Nome | Motor | Gênero | Frase aquecida (mediana) | Fator de tempo real |
|---|---|---|---|---|
| `dora` | Kokoro, pelo Voicebox | feminina | 1906 ms | 0,42 |
| `alex` | Kokoro, pelo Voicebox | masculina | 1940 ms | 0,43 |
| `santa` | Kokoro, pelo Voicebox | masculina | 1928 ms | 0,42 |
| `faber` | Piper | masculina | 176 ms | 0,05 |
| `cadu` | Piper | masculina | 206 ms | 0,05 |
| `jeff` | Piper | masculina | 213 ms | 0,05 |
| `f1` a `f5` | Supertonic 3 | feminina | 1619 a 2076 ms | 0,30 a 0,32 |
| `m1` a `m5` | Supertonic 3 | masculina | 1580 a 1797 ms | 0,29 a 0,32 |

Medido em 27/11/2026 neste notebook, em CPU, com seis frases do próprio
assistente (`node ferramentas/amostras-de-voz.mjs`, que também grava um WAV por
voz em `dados/tts/amostras/` para ouvir). O Kokoro soa mais natural e custa
cerca de dez vezes o tempo do Piper por frase. As vozes do Kokoro precisam do
Voicebox aberto. As do Piper, dos modelos em `ferramentas/voz/` (baixados de
`rhasspy/piper-voices`, fora do git). A `pt_BR-edresson-low` foi testada e
ficou de fora: o modelo não tem o fonema do til.

As dez vozes do Supertonic 3 (44,1 kHz) precisam do servidor dele de pé na
mesma máquina. Instalação e partida, fora do repositório:

```
py -3.13 -m venv D:/Dev/farol-voz/venv
D:/Dev/farol-voz/venv/Scripts/python.exe -m pip install "supertonic[serve]"
D:/Dev/farol-voz/venv/Scripts/supertonic.exe serve --port 7788
```

Depois, `VOZ=f1 npm start`. O endereço muda por `SUPERTONIC_URL`. O modelo
(cerca de 400 MB) é baixado na primeira partida. Dali em diante roda sem rede,
em CPU. As linhas de f1 a m5 foram medidas na manhã de 27/11.
