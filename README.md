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

## Experimentar em três passos

1. **Servidor.** Com o Node.js 22 ou mais novo instalado:

   ```bash
   cd servidor
   npm install
   npm start
   ```

   O terminal mostra o endereço na rede, algo como `192.168.1.6:8787`.

2. **Navegador.** Abra `http://localhost:8787`. A página inicial explica o
   projeto, e o console (`/console`) aceita perguntas digitadas e mostra qual
   fonte respondeu. Para falar com o servidor de um terminal ou de outro
   programa, o guia em `http://localhost:8787/guia` mostra, passo a passo e
   com respostas reais, as rotas HTTP e o WebSocket que o aplicativo usa.

3. **Celular (opcional).** Instale o aplicativo (instruções em
   [`aplicativo/README.md`](aplicativo/README.md)), abra os ajustes, cole o
   endereço do passo 1 e salve. O tutorial do próprio app guia o resto.

Detalhes de cada nível de instalação, inclusive banco de dados e voz do
servidor, estão em [`COMECE-AQUI.md`](COMECE-AQUI.md).

## O manual não vem no repositório público

O texto do manual pertence à Volkswagen, então a versão pública não traz o
índice (`servidor/dados/indice.json`) nem as imagens das luzes
(`servidor/dados/simbolos/`). Para gerar o índice, coloque o PDF do Manual de
Instruções do Polo 2019 em `servidor/dados/manual-polo-2019.pdf` e rode, dentro
de `servidor/`:

```bash
npm run indexar
```

Sem as imagens, o console mostra as luzes sem o desenho; as respostas não
mudam. Os testes e a conferência dos números precisam do índice.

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

- Só o manual do Polo 2019, em português.
- O reconhecimento de fala é o do próprio celular.
- Nenhum teste com motoristas: a avaliação usa um gabarito de perguntas e voz
  sintetizada.
- Não use enquanto dirige.
