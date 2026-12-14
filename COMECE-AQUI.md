# Começar a rodar

Abra a pasta `assistente-veicular` no VSCode. O código está em `servidor/`.

Três níveis. O nível 1 já faz bastante e não precisa de download nenhum além
do `npm install`. Suba um nível quando quiser.

---

## Nível 1: roda agora, sem nada além do Node

```bash
cd servidor
npm install        # só duas dependências: pdfjs-dist e ws
npm start
```

Abra `http://localhost:8787`. A página inicial apresenta o Farol; o console de avaliação fica em `http://localhost:8787/console`.

O que funciona já:

- **Console de avaliação** (`/console`) nas três abas: julgar, catálogo e testar
- **Identificação das luzes do painel**, que é o caminho A, com 97% de acerto
- **Busca no manual**, lexical com a camada de vocabulário
- **Recusa** de pergunta fora de escopo
- **Alerta de segurança** quando o manual diz "Não prosseguir"

Teste rápido pela linha de comando, sem subir o servidor:

```bash
npm run simbolos "acendeu uma luz amarela com um pneu murcho"
npm run avaliar          # roda as 90 perguntas e mede
npm run varrer           # a curva do limiar de recusa
```

**Nesta altura as respostas do manual saem como citação da página** ("Isso está no manual do Polo, na página 163."), porque não há
LLM. É proposital: o sistema nunca fica refém de um serviço para funcionar.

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

Agora o trecho do manual vira resposta falada, em duas frases, em português.
Sem chave de API e sem custo. Medido em 22/10: o modelo de 1,5B responde certo
e fundamentado, sem nenhum treinamento.

Alternativa gratuita na nuvem, mais rápida: crie uma chave em
`console.groq.com/keys`, ponha em `GROQ_API_KEY` no `.env` e troque para
`LLM_PROVEDOR=groq`, e suba do mesmo jeito, com `--env-file=.env`.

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

O `dados/indice.json` **já está no repositório**, com os 791 trechos do manual
prontos. Você só precisa do PDF se quiser mudar a ingestão e reindexar:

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
