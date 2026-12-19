# Começar a rodar

Abra a pasta `assistente-veicular` no VSCode. O código está em `servidor/`.

Três níveis. O nível 1 já faz bastante e só precisa do `npm install` e do
índice do manual. Suba um nível quando quiser. Para o passo a passo até o
celular, veja o [README](README.md).

---

## Nível 1: roda agora, sem nada além do Node

```bash
cd servidor
npm install        # só duas dependências: pdfjs-dist e ws
npm run indexar    # só na primeira vez, e precisa do PDF (veja abaixo)
npm start
```

Abra `http://localhost:8787`. A página inicial apresenta o Farol, e o console de avaliação fica em `http://localhost:8787/console`.

O que funciona já:

- **Console de avaliação** (`/console`) nas três abas: julgar, catálogo e testar
- **Identificação das luzes do painel**, que é o caminho A: 29 de 30 luzes certas na avaliação
- **Busca no manual**, lexical com a camada de vocabulário
- **Recusa** de pergunta fora de escopo
- **Alerta de segurança** quando o manual diz "Não prosseguir"

Teste rápido pela linha de comando, sem subir o servidor:

```bash
npm run simbolos "acendeu uma luz amarela com um pneu murcho"
npm run avaliar          # roda as 90 perguntas e mede
npm run varrer           # a curva do limiar de recusa
```

**Nesta altura a resposta do manual é uma ou duas frases copiadas do próprio
manual, com a página**, porque não há LLM. É proposital: o sistema nunca fica
refém de um serviço para funcionar, e o pior que ele faz é recusar. O custo é
responder pouco: quando a confiança da busca é baixa, ele diz que não achou.

---

## Nível 2: respostas redigidas, com o modelo local

Precisa do [Ollama](https://ollama.com), que é um instalador normal de Windows.

```bash
ollama pull qwen2.5:1.5b-instruct
```

Depois, no `servidor/`:

```bash
copy .env.example .env
# no .env, troque para:  LLM_PROVEDOR=local
node --env-file=.env src/servidor.js
```

O `npm start` sozinho não lê o `.env` (de propósito, README do servidor), e
sem `LLM_PROVEDOR` o padrão é `nenhum`: o log avisa quando isso acontece.

Agora o trecho do manual vira resposta redigida, em português, sem chave de
API e sem custo. **Atenção:** a medida de 27/11 mostrou que esse modelo erra
muito. Em 20 respostas a perguntas novas, só 3 estavam certas, e 11
contrariavam o manual. O de 3 bilhões (`qwen2.5:3b-instruct`) erra menos, mas
nenhum modelo local passou na regra de uso. Use para ver o caminho funcionar,
não para confiar na resposta. Detalhes no capítulo 5 da monografia.

Alternativa gratuita na nuvem, mais rápida: crie uma chave em
`console.groq.com/keys`, ponha em `GROQ_API_KEY` no `.env` e troque para
`LLM_PROVEDOR=groq`, e suba do mesmo jeito, com `--env-file=.env`.

Para ouvir a resposta na voz do servidor em vez da voz do celular, escolha
uma voz pelo nome curto: `VOZ=faber` (também `cadu` e `jeff`) usa o Piper,
a única opção local rápida o bastante para a conversa (cerca de 0,2 s por
frase nesta máquina). `dora`, `alex` e `santa` usam o Kokoro pelo Voicebox, e
`f1` a `f5` e `m1` a `m5` usam o Supertonic. Essas soam mais naturais, mas levam
perto de 2 s por frase em CPU. Como instalar cada uma está no
[README do servidor](servidor/README.md), seção de voz.

---

## Nível 3: busca híbrida, com embeddings locais

Baixe uma vez os dois arquivos do modelo para `servidor/ferramentas/`:

- [`model_qint8_avx512_vnni.onnx`](https://huggingface.co/intfloat/multilingual-e5-small/resolve/main/onnx/model_qint8_avx512_vnni.onnx), renomeie para **`model_q8.onnx`** (118 MB)
- [`tokenizer.json`](https://huggingface.co/intfloat/multilingual-e5-small/resolve/main/onnx/tokenizer.json) (17 MB)

```bash
pip install onnxruntime tokenizers numpy
python ferramentas/embeddings-local.py        # deixe rodando num terminal
```

Noutro terminal:

```bash
set EMB_PROVEDOR=local
npm run embutir        # ~60 s para os 791 trechos
npm start
```

---

## Por que esses arquivos não vieram no repositório

| Arquivo | Tamanho | Como obter |
|---|---|---|
| `node_modules/` | — | `npm install` |
| `ferramentas/model_q8.onnx` | 118 MB | link do nível 3 |
| `ferramentas/tokenizer.json` | 17 MB | link do nível 3 |
| `dados/vetores.json` | 2,8 MB | `npm run embutir`, é gerado |
| `dados/manual-polo-2019.pdf` | 15 MB | só se quiser reindexar, veja abaixo |

O `dados/indice.json` **não vem no repositório público**, porque o texto do
manual é da Volkswagen. Gere-o uma vez, a partir do PDF:

```bash
# baixe o manual MY 2019 em vw.com.br, seção Manuais, para dados/manual-polo-2019.pdf
npm run indexar
```

---

## O que abrir primeiro, se quiser entender o código

| Arquivo | Por quê |
|---|---|
| `src/dominios/base.js` | o contrato que sustenta a tese do TCC. Curto, e é o mais importante |
| `src/dominios/simbolos.js` | o caminho A, e o comentário do topo explica a correção que levou de 70% para 97% |
| `src/busca/vocabulario.js` | por que "calibragem" não achava "pressão" |
| `src/config.js` | por que trocar de provedor de LLM é uma linha |
| `README.md` | todas as medições, com antes e depois |

Quase toda decisão não óbvia tem um comentário dizendo **o que foi medido** e
**o que aconteceu quando se tentou diferente**. Isso é material direto para o
capítulo de resultados.
