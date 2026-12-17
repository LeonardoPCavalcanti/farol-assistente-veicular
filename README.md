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

- É um **estudo de graduação**, não um produto. Foi testado por uma pessoa, o
  autor, sem dirigir: perguntas digitadas ou faladas ao celular, com o carro
  fora da conta.
- Roda em um **celular Android** ligado a um **servidor no computador**, na
  mesma rede Wi-Fi. A ideia de partida, usar os óculos Ray-Ban Meta, ficou
  como trabalho futuro; o código dos óculos continua no aplicativo.
- É um **projeto isolado**: aplicativo, servidor e API foram feitos aqui. Não
  há ligação com outros sistemas do laboratório. O assunto "viagem" lê um
  arquivo público de uma viagem gravada, copiado para
  `servidor/dados/telemetria` (origem em `ORIGEM.txt`).
- O modelo de linguagem é **opcional**. Sem ele, a resposta do manual é uma
  frase copiada do próprio manual, com a página.

## Experimentar do zero

O Farol tem duas partes: o **servidor**, que roda no seu computador e sabe
responder, e o **aplicativo**, que roda no celular e cuida da voz. O celular
sozinho não responde nada: ele precisa alcançar o servidor pela mesma rede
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

Isso cria `servidor/dados/indice.json`, os trechos do manual em que o Farol
procura. Sem esse arquivo o servidor não sobe e avisa o que falta.

### 2. Subir o servidor e testar no navegador

```bash
npm start
```

Abra `http://localhost:8787`. A página inicial explica o projeto, e o console
(`/console`, aba "testar") aceita perguntas digitadas e mostra qual fonte
respondeu. Experimente "acendeu uma luz amarela com um pneu", "como ajusto o
banco do motorista?" e "qual a previsão do tempo?" (esta ele deve recusar). O
guia em `http://localhost:8787/guia` mostra a API que o aplicativo usa.

As imagens das luzes do painel também não vêm aqui. Sem elas o console mostra
as luzes sem o desenho; as respostas não mudam.

### 3. Deixar o celular entrar

Por padrão, só o próprio computador acessa o servidor. Para o celular entrar,
gere uma chave e ligue o servidor com ela:

```bash
node -e "console.log(require('crypto').randomBytes(24).toString('base64url'))"
cp .env.example .env
```

Abra o `.env`, cole o valor gerado em `API_TOKEN=` e suba o servidor assim
(o `npm start` não lê o `.env`):

```bash
node --env-file=.env src/servidor.js
```

O terminal mostra o endereço do computador na rede, algo como
`192.168.1.6:8787`. No Windows, se aparecer o aviso do firewall, permita o
Node.js em **redes privadas**; sem isso o celular não alcança o computador.

### 4. Instalar o aplicativo no celular

1. No celular, abra a página de
   [releases](https://github.com/LeonardoPCavalcanti/farol-assistente-veicular/releases)
   e baixe `farol-0.1-debug.apk`.
2. Abra o arquivo. O Android pede para permitir a instalação de apps
   desconhecidos pelo navegador ou pelo gerenciador de arquivos; permita só
   para este caso. O aplicativo não está na Play Store, por isso o aviso.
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
| O aplicativo não conecta | celular e computador no mesmo Wi-Fi; firewall liberado; endereço com a porta `:8787`; servidor ligado com `--env-file=.env` |
| "O servidor recusou a chave de acesso" | o valor digitado tem de ser igual ao `API_TOKEN` do `.env`, sem espaço |
| A rede da faculdade ou do trabalho bloqueia | algumas redes isolam um aparelho do outro; use o roteador de casa ou o roteamento do próprio celular |
| Ele responde "não achei isso no manual" a muita coisa | é esperado sem modelo de linguagem: veja "Limites conhecidos" |

Para respostas redigidas por modelo de linguagem, na nuvem ou no próprio
computador, e para as vozes do servidor, veja [`COMECE-AQUI.md`](COMECE-AQUI.md).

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

O que falha, medido e descrito no capítulo 5 da monografia:

- **Sem modelo de linguagem, responde pouco do manual.** Ele prefere recusar a
  inventar: no conjunto de desenvolvimento, só 8 de 24 perguntas de manual são
  respondidas, e em 32 perguntas escritas depois, sobre assuntos novos, só 3.
  As recusas de perguntas fora do assunto foram todas corretas.
- **Os modelos locais erram muito.** Rodando no próprio computador, nenhum dos
  modelos testados (de 1,5 a 4 bilhões de parâmetros) passou na regra de uso
  definida antes da medida; o de 1,5 bilhão acertou 3 de 20 respostas. O
  ajuste fino desse modelo parou de inventar valores, mas passou a recusar
  metade das perguntas boas, e não foi adotado.
- **Com o modelo na nuvem, responde mais e erra mais:** a recusa de perguntas
  fora do assunto caiu de 14 para 11 em 14.
- **O alerta de parada depende de conversa.** Numa frase só, ele aparece em 4
  de 14 situações em que o manual manda parar; quando o assistente pergunta a
  cor da luz e a pessoa responde, em 8 de 14.
- **Luzes descritas sem nenhuma palavra como luz, painel ou cor** nem sempre
  são reconhecidas.
- Só o manual do Polo 2019, em português. O reconhecimento de fala é o do
  próprio celular, e os testes de ruído usaram voz sintetizada.
- Nenhum teste com motoristas nem dentro do carro, e os óculos não foram
  testados. Não use enquanto dirige.
