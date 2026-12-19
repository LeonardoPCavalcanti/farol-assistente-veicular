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

## Experimentar do zero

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
