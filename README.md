# Farol

Assistente de voz para tirar dúvidas sobre o VW Polo 2019, feito como
Trabalho de Conclusão de Curso em Engenharia de Computação na UFRN.

Autor: Leonardo Pessoa Cavalcanti. Orientador: Prof. Dr. Ivanovitch Medeiros
Dantas da Silva.

O Farol responde, em voz e em português, três tipos de pergunta: o que quer
dizer uma luz do painel, o que o manual do proprietário diz sobre um assunto e
como foi uma viagem gravada. Quando não acha a resposta, ele diz que não
achou, em vez de inventar.

## Em que pé está

- É um **estudo de graduação**, e não um produto pronto. Foi testado apenas
  pelo próprio autor, fora do carro, com perguntas digitadas ou faladas no
  celular.
- Roda em um **celular Android** conectado a um **servidor no computador**, os
  dois na mesma rede Wi-Fi. A ideia inicial era usar os óculos Ray-Ban Meta,
  que ficaram como trabalho futuro, mas o código dos óculos continua no
  aplicativo.
- É um **projeto isolado**: o aplicativo, o servidor e a API foram todos feitos
  aqui, sem ligação com outros sistemas do laboratório. Para responder sobre
  viagens, o Farol lê um arquivo público com uma viagem gravada, copiado para
  `servidor/dados/telemetria` (a origem está em `ORIGEM.txt`).
- O modelo de linguagem é **opcional**. Sem ele, a resposta sobre o manual é
  uma frase copiada do próprio manual, acompanhada da página.

## Como funciona

Esta seção acompanha uma pergunta do começo ao fim: do celular ao servidor, do
servidor às fontes de resposta e de volta à voz. As partes marcadas como
opcionais podem ficar desligadas, e o Farol continua respondendo.

### As peças

```mermaid
flowchart LR
    M(["Motorista"])
    subgraph CEL["Celular Android"]
        A["Aplicativo Farol<br/>ouve, mostra e fala"]
    end
    subgraph PC["Computador na mesma rede Wi-Fi"]
        S["Servidor Node.js<br/>porta 8787"]
        D1[("Luzes do painel<br/>simbolos.json")]
        D2[("Manual do Polo<br/>indice.json")]
        D3[("Viagem gravada<br/>dados/telemetria")]
    end
    subgraph OPC["Opcionais, podem ficar desligados"]
        L["Modelo de linguagem<br/>na nuvem ou no computador"]
        V["Vozes do servidor<br/>Piper ou Kokoro"]
        B[("Banco PostgreSQL<br/>sessões e turnos")]
    end

    M -- "fala ou digita" --> A
    A -- "ouve a resposta" --> M
    A <-->|"WebSocket /ws/dialogo<br/>com chave de acesso"| S
    S --> D1
    S --> D2
    S --> D3
    S -.->|"só se ligados"| OPC
```

- **Aplicativo** (`aplicativo/`): cuida só da voz e da tela. Ele não sabe nada
  de carro, apenas envia o texto da pergunta e fala as frases que recebe.
- **Servidor** (`servidor/`): decide quem responde, busca a resposta e a envia
  frase por frase.
- **Fontes de resposta**: três arquivos lidos do disco. A tabela das luzes do
  painel, os trechos do manual gerados por `npm run indexar` e uma viagem
  gravada.
- **Opcionais**: o modelo de linguagem redige a resposta a partir dos trechos
  do manual, as vozes do servidor substituem a voz do celular, e o banco grava
  as conversas para análise. Nenhum dos três é necessário para responder.

### Uma pergunta, passo a passo

```mermaid
sequenceDiagram
    autonumber
    actor M as Motorista
    participant A as Aplicativo
    participant S as Servidor
    participant D as Fonte de resposta
    participant L as Modelo de linguagem (opcional)
    participant B as Banco (opcional)

    M->>A: toca no orbe e fala
    Note over A: o reconhecedor do Android<br/>transforma a fala em texto
    A->>S: pergunta (texto, sessão, turno, confiança)
    S->>S: confere a chave de acesso
    S->>D: roteador escolhe a fonte<br/>(luzes, manual ou viagem)
    D-->>S: resposta, página e confiança
    opt modelo de linguagem ligado, só no manual
        S->>L: trechos do manual e a pergunta
        L-->>S: frases, à medida que são escritas
    end
    opt luz ou trecho que manda parar
        S-->>A: alerta de parada
    end
    S-->>A: uma mensagem por frase
    A->>M: fala cada frase assim que ela chega
    S-->>A: resposta completa com a fonte e fim do turno
    A->>S: marcos de tempo do turno
    S-)B: grava sessão e turno, sem atrasar a resposta
```

1. **Ouvir.** O motorista toca no orbe e fala, ou escreve na barra de baixo. O
   reconhecedor de fala do próprio Android transforma a voz em texto.
2. **Enviar.** O aplicativo manda o texto ao servidor por uma conexão
   WebSocket, que fica aberta durante o uso. Se a rede cair, ele reconecta
   sozinho e a conversa continua de onde parou.
3. **Conferir o acesso.** O servidor só aceita quem vem do próprio computador
   ou quem apresenta a chave do `API_TOKEN`.
4. **Escolher a fonte.** O roteador consulta as fontes sempre na mesma ordem e
   fica com a primeira que tem confiança suficiente, como mostra o diagrama
   da próxima seção.
5. **Buscar a resposta.** Cada fonte responde do seu jeito, com o significado
   da luz, uma ou duas frases do manual acompanhadas da página, ou um resumo
   da viagem.
6. **Redigir, se houver modelo de linguagem.** Com o modelo ligado, os quatro
   trechos mais relevantes do manual são passados a ele, com a instrução de
   responder só a partir deles.
7. **Responder em fluxo.** O servidor envia a resposta frase por frase, e o
   aplicativo começa a falar a primeira sem esperar as outras. Quando o manual
   manda parar o carro, um alerta chega antes de tudo.
8. **Mostrar o caminho.** A tela exibe a fonte da resposta e, no botão "Como
   cheguei", cada etapa com o tempo que levou.
9. **Guardar.** Com o banco ligado, a sessão e o turno são gravados em segundo
   plano. Se o banco falhar, a resposta não muda nem atrasa.

### Como o servidor escolhe quem responde

```mermaid
flowchart TD
    P["Pergunta"] --> Q{"Há uma pergunta de volta<br/>esperando resposta (até 60 s)?"}
    Q -- sim --> J["Junta a resposta curta<br/>com a pergunta anterior"]
    Q -- não --> L1
    J --> L1
    L1{"Fala de uma luz do painel?<br/>cor, desenho, acendeu, painel"}
    L1 -- sim --> L2{"A descrição basta para<br/>saber qual é a luz?"}
    L2 -- não --> PV["Pergunta de volta<br/>a cor ou o desenho"]
    L2 -- sim --> LR["Significado da luz,<br/>segundo o manual"]
    L1 -- não --> MA{"O manual tem um trecho<br/>com confiança suficiente?"}
    MA -- sim --> MR["Frase do manual com a página,<br/>ou resposta do modelo de linguagem"]
    MA -- não --> G{"É um assunto de segurança,<br/>como freio ou pneu?"}
    G -- sim --> R["Recusa: não achei<br/>isso no manual"]
    G -- não --> T{"É sobre a viagem gravada?"}
    T -- sim --> TR["Resumo da viagem"]
    T -- não --> R
```

A ordem é fixa porque as confianças das fontes não estão na mesma escala, e
comparar uma com a outra daria resultados enganosos. Quando nenhuma fonte tem
confiança suficiente, o Farol recusa em vez de arriscar um palpite. Assuntos
de segurança que o manual não alcança são recusados ali mesmo e não seguem
para a viagem gravada.

### O que aparece no celular

| Abertura | Luz do painel | Como cheguei |
|:---:|:---:|:---:|
| <img src="monografia/figs/telas/03-conectado.png" width="220" alt="Tela inicial do Farol com o orbe e sugestões de pergunta"> | <img src="monografia/figs/telas/04-luz-amarela-pneu.png" width="220" alt="Resposta sobre a luz amarela do pneu, com a página do manual"> | <img src="monografia/figs/telas/05-como-cheguei.png" width="220" alt="Etapas da pergunta com o tempo de cada uma"> |
| Toque no orbe e fale, ou escreva embaixo. | A resposta vem com a fonte e a página do manual. | Cada etapa da pergunta, com o tempo gasto. |

| Alerta de parada | Pergunta de volta | Recusa | Viagem gravada |
|:---:|:---:|:---:|:---:|
| <img src="monografia/figs/telas/08-alerta-de-parada.png" width="170" alt="Alerta vermelho de luz de não prosseguir"> | <img src="monografia/figs/telas/11-pergunta-de-volta.png" width="170" alt="O Farol pergunta como é o desenho da luz"> | <img src="monografia/figs/telas/09-recusa-fora-de-escopo.png" width="170" alt="Recusa de pergunta fora do assunto"> | <img src="monografia/figs/telas/10-telemetria.png" width="170" alt="Resumo da última viagem"> |
| Quando o manual manda parar, o alerta vem primeiro. | Se a descrição não basta, ele pergunta a cor ou o desenho. | Fora do assunto, ele diz que não achou. | Distância, tempo e velocidade da viagem gravada. |

### O que fica guardado

- **Na memória do servidor**, por 60 segundos, a pergunta de volta que está
  esperando resposta. É isso que permite responder só "amarela" e o Farol
  entender de que luz se trata.
- **No banco PostgreSQL**, quando a variável `DATABASE_URL` está definida, três
  tabelas: `sessao` (cada vez que o aplicativo se conecta), `turno` (cada
  pergunta, com a fonte, a confiança e os tempos medidos no servidor e no
  celular) e `julgamento` (as avaliações das respostas feitas no console). Sem
  essa variável, nada é gravado e as respostas são as mesmas.
- **No registro de experimentos** (`servidor/dados/registro/experimentos.jsonl`),
  o resultado de cada medida feita para a monografia.

## Experimentar do zero

O caminho rápido está abaixo. A [DEMO](DEMO.md) ensina tudo do computador
vazio até cada parte opcional, com o que o terminal deve mostrar em cada passo.

O Farol tem duas partes: o **servidor**, que roda no seu computador e sabe
responder, e o **aplicativo**, que roda no celular e cuida da voz. Sozinho, o
celular não responde nada, porque precisa alcançar o servidor pela mesma rede
Wi-Fi.

### O que você precisa

- Um computador com Windows, Linux ou macOS e o [Node.js](https://nodejs.org)
  22 ou mais novo.
- O PDF do Manual de Instruções do Polo 2019, que se baixa no site da
  Volkswagen do Brasil (seção de manuais). Ele não vem aqui porque o texto é da
  Volkswagen.
- Para o celular: um Android 12 ou mais novo, no mesmo Wi-Fi do computador.

### 1. Baixar o projeto e gerar o índice do manual

```bash
git clone https://github.com/LeonardoPCavalcanti/farol-assistente-veicular.git
cd farol-assistente-veicular/servidor
npm install
```

Salve o PDF do manual como `servidor/dados/manual-polo-2019.pdf` e rode:

```bash
npm run indexar
```

Isso cria `servidor/dados/indice.json`, com os trechos do manual em que o Farol
procura as respostas. Sem esse arquivo, o servidor não sobe e avisa o que falta.

### 2. Subir o servidor e testar no navegador

```bash
npm start
```

Abra `http://localhost:8787`. A página inicial explica o projeto, e o console
(`/console`, aba "testar") aceita perguntas digitadas e mostra qual fonte
respondeu. Experimente "acendeu uma luz amarela com um pneu", "como ajusto o
banco do motorista?" e "qual a previsão do tempo?" (esta ele deve recusar). O
guia em `http://localhost:8787/guia` mostra a API que o aplicativo usa.

As imagens das luzes do painel também não vêm aqui. Sem elas, o console mostra
as luzes sem o desenho, mas as respostas continuam as mesmas.

### 3. Deixar o celular entrar

Por padrão, só o próprio computador acessa o servidor. Para o celular entrar,
gere uma chave e ligue o servidor com ela:

```bash
node -e "console.log(require('crypto').randomBytes(24).toString('base64url'))"
cp .env.example .env
```

Abra o `.env`, cole o valor gerado em `API_TOKEN=` e suba o servidor de novo
com `npm start`. Essa é a única linha do `.env` que o servidor lê.

O terminal mostra o endereço do computador na rede, algo como
`192.168.1.6:8787`. No Windows, se aparecer o aviso do firewall, permita o
Node.js em **redes privadas**, senão o celular não alcança o computador.

### 4. Instalar o aplicativo no celular

1. No celular, abra a página de
   [releases](https://github.com/LeonardoPCavalcanti/farol-assistente-veicular/releases)
   e baixe `farol-0.1-debug.apk`.
2. Abra o arquivo. Como o aplicativo não está na Play Store, o Android pede
   para permitir a instalação de apps desconhecidos pelo navegador ou pelo
   gerenciador de arquivos. Permita só para este caso.
3. Abra o **Farol**. Na tela "Entrar no Farol", digite o endereço do passo 3
   e, em "Chave de acesso", o mesmo valor do `API_TOKEN`.
4. Aceite o pedido do microfone. Toque no orbe para perguntar falando, ou
   escreva na barra de baixo.

Quem prefere compilar o aplicativo, ou ligar o celular pelo cabo sem chave,
encontra os passos em [`aplicativo/README.md`](aplicativo/README.md).

### Se não funcionar

| O que aparece | O que fazer |
|---|---|
| `Falta servidor/dados/indice.json` ao subir | faltou o passo 1: PDF no lugar certo e `npm run indexar` |
| O aplicativo não conecta | celular e computador no mesmo Wi-Fi, firewall liberado, endereço com a porta `:8787` e `API_TOKEN` preenchido no `.env` |
| "O servidor recusou a chave de acesso" | o valor digitado tem de ser igual ao `API_TOKEN` do `.env`, sem espaço |
| A rede da faculdade ou do trabalho bloqueia | algumas redes isolam um aparelho do outro, então use o roteador de casa ou o roteamento do próprio celular |
| Ele responde "não achei isso no manual" a muita coisa | é esperado sem modelo de linguagem: veja "Limites conhecidos" |

Para respostas redigidas por modelo de linguagem, na nuvem ou no próprio
computador, para o banco de dados e para as vozes do servidor, veja a [DEMO](DEMO.md).

## Onde está cada coisa

| Pasta | O que tem |
|---|---|
| `aplicativo/` | App Android em Kotlin (Jetpack Compose): voz, tela e conexão com o servidor. Não sabe nada de carro. |
| `servidor/` | Servidor Node.js: escolhe a fonte da resposta, busca no manual, guarda as conversas. A API está descrita em [`servidor/README.md`](servidor/README.md). |
| `monografia/` | O texto do TCC em LaTeX (abnTeX2), com as figuras. |
| `docs/` | Planos, decisões e a tabela que liga cada número da monografia à sua medida. |

## Como os resultados foram obtidos

Cada experimento teve as previsões escritas antes da medida, e todo resultado
fica em um registro que só recebe linhas novas
(`servidor/dados/registro/experimentos.jsonl`). A tabela
[`docs/tabela-de-afirmacoes.md`](docs/tabela-de-afirmacoes.md) diz de qual
linha saiu cada número citado no texto. `npm run conferir`, dentro de
`servidor/`, refaz as medidas e confere se batem com o registro.

## Limites conhecidos

O capítulo 5 da monografia mede e descreve o que falha:

- **Sem modelo de linguagem, responde pouco sobre o manual.** O Farol prefere
  recusar a inventar. No conjunto de desenvolvimento, respondeu só 8 das 24
  perguntas sobre o manual e, em 32 perguntas escritas depois sobre assuntos
  novos, apenas 3. Já as recusas de perguntas fora do assunto foram todas
  corretas.
- **Os modelos locais erram muito.** Nenhum dos modelos testados no próprio
  computador, de 1,5 a 4 bilhões de parâmetros, passou na regra de uso
  definida antes da medida, e o de 1,5 bilhão acertou só 3 de 20 respostas.
  Depois do ajuste fino, esse modelo parou de inventar valores, mas passou a
  recusar metade das perguntas boas, e por isso não foi adotado.
- **Com o modelo na nuvem, responde mais, mas também erra mais.** Das 14
  perguntas fora do assunto, passou a recusar 11, contra todas as 14 sem o
  modelo.
- **O alerta de parada depende da conversa.** Quando a pessoa descreve tudo
  numa frase só, o alerta aparece em 4 das 14 situações em que o manual manda
  parar. Quando o assistente pergunta a cor da luz e a pessoa responde, ele
  aparece em 8 das 14.
- **Nem sempre reconhece uma luz descrita sem palavras como "luz", "painel"
  ou "cor".**
- Cobre só o manual do Polo 2019, em português. O reconhecimento de fala é o
  do próprio celular, e os testes com ruído usaram voz sintetizada.
- Não houve testes com motoristas nem dentro do carro, e os óculos não foram
  testados. Não use enquanto dirige.
