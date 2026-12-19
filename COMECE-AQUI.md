# Comece aqui: rodar o Farol do zero

Este guia parte de um computador sem nada instalado e termina com o Farol
inteiro funcionando na sua máquina: o servidor, o console no navegador, o
celular, o banco de dados, o modelo de linguagem, a voz do servidor e a busca
híbrida. Tudo roda localmente, sem conta paga e sem serviço externo
obrigatório.

Se quiser entender antes como as peças se ligam, veja a seção "Como funciona"
do [README](README.md#como-funciona).

## O mapa

Os passos 1 a 3 são obrigatórios e já mostram o Farol respondendo. Os outros
são independentes entre si, então faça só os que quiser, em qualquer ordem.

| Passo | O que você ganha | O que precisa instalar |
|---|---|---|
| [1. Preparar o computador](#1-preparar-o-computador) | as ferramentas básicas | Git e Node.js |
| [2. Baixar o projeto e o manual](#2-baixar-o-projeto-e-o-manual) | o código e o índice do manual | nada além do passo 1 |
| [3. Ligar o servidor](#3-ligar-o-servidor-e-perguntar) | o Farol respondendo no navegador e no terminal | nada além do passo 1 |
| [4. Usar no celular](#4-usar-no-celular) | perguntas faladas pelo aplicativo | um Android 12 ou mais novo |
| [5. Gravar as conversas](#5-gravar-as-conversas-no-banco) | cada pergunta salva no PostgreSQL | Docker Desktop |
| [6. Respostas redigidas](#6-respostas-redigidas-por-modelo-de-linguagem) | o modelo de linguagem escrevendo a resposta | Ollama |
| [7. Voz do servidor](#7-voz-do-servidor) | a resposta falada pela voz Piper | Python |
| [8. Busca híbrida](#8-busca-híbrida) | busca por sentido, além da busca por palavras | Python |

Os comandos estão escritos para o **PowerShell**, o terminal do Windows.
Quando o comando muda no Linux ou no macOS, a versão para esses sistemas
aparece logo abaixo.

---

## 1. Preparar o computador

1. Instale o **Git** em [git-scm.com](https://git-scm.com/downloads). No
   Windows, aceite as opções padrão do instalador.
2. Instale o **Node.js 22 ou mais novo** em [nodejs.org](https://nodejs.org),
   na versão LTS.
3. Abra um terminal novo (no Windows, procure "PowerShell" no menu Iniciar) e
   confira:

```powershell
git --version
node --version
```

O segundo comando deve mostrar `v22` ou um número maior. Se aparecer "não é
reconhecido", feche e abra o terminal de novo, porque ele só enxerga o que
foi instalado antes de ser aberto.

## 2. Baixar o projeto e o manual

```powershell
git clone https://github.com/LeonardoPCavalcanti/farol-assistente-veicular.git
cd farol-assistente-veicular/servidor
npm install
```

O `npm install` baixa as três bibliotecas do servidor (`pdfjs-dist`, `ws` e
`pg`) para a pasta `node_modules`.

O manual do carro não vem no repositório, porque o texto é da Volkswagen.
Baixe o **Manual de Instruções do Polo 2019** no site da Volkswagen do Brasil,
na seção de manuais, e salve o PDF exatamente como
`servidor/dados/manual-polo-2019.pdf`. Depois, ainda dentro de `servidor/`:

```powershell
npm run indexar
```

Deve aparecer `271 paginas lidas, 791 trechos gravados em dados/indice.json`.
Esse arquivo é o índice em que o Farol procura as respostas, e só precisa ser
gerado uma vez.

## 3. Ligar o servidor e perguntar

```powershell
npm start
```

O terminal mostra `servidor em http://localhost:8787` e fica ocupado enquanto
o servidor estiver ligado. Para desligar, aperte `Ctrl+C`. Os avisos
`LLM desligado`, `voz: nenhum` e `banco desligado` são normais nesta etapa,
porque essas partes são opcionais.

### No navegador

| Endereço | O que mostra |
|---|---|
| `http://localhost:8787` | a apresentação do Farol |
| `http://localhost:8787/console` | o console. Na aba **testar**, digite uma pergunta e veja a resposta, a fonte e o caminho que ela fez |
| `http://localhost:8787/monitor` | o servidor ao vivo, com as conexões, as mensagens e os turnos, inclusive os do celular |
| `http://localhost:8787/guia` | a API que o aplicativo usa |
| `http://localhost:8787/perguntar?q=acendeu+uma+luz+amarela+de+pneu` | a resposta crua, em JSON |

Experimente estas quatro perguntas no console, uma de cada caminho:

| Pergunta | Quem responde |
|---|---|
| acendeu uma luz amarela de pneu | luzes do painel |
| como ajusto o banco do motorista? | manual, com a página |
| quanto combustível eu gastei nessa viagem | viagem gravada |
| qual a previsão do tempo? | ninguém, o Farol recusa |

### No terminal

Abra **outro** terminal, entre em `servidor/` e converse pelo mesmo canal que
o celular usa:

```powershell
npm run conversar
```

Digite uma pergunta por linha. Experimente `acendeu uma luz no painel` e, em
seguida, só `amarela`. O Farol pergunta de volta e junta as duas respostas.
Para sair, aperte `Ctrl+Z` e `Enter` no Windows, ou `Ctrl+D` no Linux e no
macOS.

Estes comandos não precisam do servidor ligado:

```powershell
npm test                                   # a suíte de testes
npm run simbolos "acendeu uma luz vermelha de óleo"
npm run avaliar                            # mede o Farol no gabarito de perguntas
npm run varrer                             # mostra como o limiar de recusa muda o resultado
```

O `npm test` termina com `# fail 0`. Os testes marcados como `skipped` são os
de banco de dados, que só rodam com um banco de teste separado, como explica
o [README do servidor](servidor/README.md#o-banco-de-teste).

**Sem modelo de linguagem, a resposta do manual é uma ou duas frases copiadas
do próprio manual, com a página.** É uma escolha, porque assim o Farol não
depende de nenhum serviço e não tem como inventar. O custo é que ele recusa
bastante coisa, sobretudo perguntas diferentes das que foram usadas para
ajustá-lo.

## 4. Usar no celular

O celular e o computador precisam estar **no mesmo Wi-Fi**.

1. Gere uma chave de acesso e crie o arquivo de configuração, dentro de
   `servidor/`:

   ```powershell
   node -e "console.log(require('crypto').randomBytes(24).toString('base64url'))"
   Copy-Item .env.example .env
   ```

   No Linux e no macOS, use `cp .env.example .env` na segunda linha.

2. Abra o `.env` num editor de texto, cole a chave gerada depois de
   `API_TOKEN=` e salve. Essa é a única linha do `.env` que o `npm start` lê
   sozinho.
3. Desligue o servidor com `Ctrl+C` e ligue de novo com `npm start`. O
   terminal agora mostra o endereço do computador na rede, algo como
   `no telefone, mesmo Wi-Fi: 192.168.1.6:8787`.
4. No Windows, se aparecer o aviso do firewall, permita o Node.js em **redes
   privadas**. Sem isso, o celular não alcança o computador.
5. No celular, baixe o `farol-0.1-debug.apk` na página de
   [releases](https://github.com/LeonardoPCavalcanti/farol-assistente-veicular/releases)
   e abra o arquivo. O Android vai pedir permissão para instalar um app de
   fora da Play Store. Permita só para este caso.
6. Abra o **Farol**. Na tela "Entrar no Farol", digite o endereço do passo 3
   e, em "Chave de acesso", a mesma chave do `API_TOKEN`.
7. Aceite o pedido do microfone e toque no orbe para perguntar falando.

Com a página `/monitor` aberta no computador, dá para ver cada pergunta do
celular chegando ao servidor. Quem preferir compilar o aplicativo encontra os
passos em [`aplicativo/README.md`](aplicativo/README.md).

## 5. Gravar as conversas no banco

O banco é um PostgreSQL que roda dentro do Docker. Sem ele, o Farol responde
igual, só não guarda nada.

1. Instale o [Docker Desktop](https://www.docker.com/products/docker-desktop/),
   abra o programa e espere ele indicar que está rodando.
2. No `.env` de `servidor/` (crie como no passo 4, se ainda não existir),
   escreva uma senha qualquer depois de `BANCO_SENHA=`. Ela só vale na sua
   máquina.
3. Dentro de `servidor/`, suba o banco e espere aparecer `healthy`:

   ```powershell
   docker compose up -d
   docker compose ps
   ```

4. No mesmo terminal em que o servidor vai rodar, informe o endereço do banco
   com a mesma senha, crie as tabelas e ligue o servidor:

   ```powershell
   $env:DATABASE_URL="postgres://assistente:SUA_SENHA@127.0.0.1:5432/assistente"
   npm run banco:migrar
   npm start
   ```

   No Linux e no macOS, a primeira linha é
   `export DATABASE_URL="postgres://assistente:SUA_SENHA@127.0.0.1:5432/assistente"`.

O servidor agora mostra `banco: gravando conversas`. Faça uma pergunta pelo
console ou pelo celular e confira o que foi gravado:

```powershell
docker compose exec banco psql -U assistente -d assistente -c "select seq, dominio, pergunta from turno"
```

O `DATABASE_URL` vai no terminal, e não no `.env`, de propósito. Se o
servidor lesse o `.env` inteiro, ligar o banco poderia ligar junto um modelo
de linguagem esquecido no arquivo e mudar as respostas sem ninguém perceber.
Para desligar o banco, use `docker compose stop`. As conversas continuam
guardadas para a próxima vez.

## 6. Respostas redigidas por modelo de linguagem

Com um modelo de linguagem, o Farol passa os trechos do manual ao modelo, que
escreve a resposta. O jeito sem custo e sem conta é rodar o modelo no próprio
computador com o Ollama.

1. Instale o [Ollama](https://ollama.com). No Windows, ele fica rodando
   sozinho perto do relógio.
2. Baixe o modelo pequeno, de cerca de 1 GB:

   ```powershell
   ollama pull qwen2.5:1.5b-instruct
   ```

3. No `.env`, troque `LLM_PROVEDOR=nenhum` por `LLM_PROVEDOR=local`.
4. Ligue o servidor lendo o `.env` inteiro:

   ```powershell
   node --env-file=.env src/servidor.js
   ```

O terminal mostra `LLM: local (qwen2.5:1.5b-instruct)`. **A primeira resposta
demora**, porque é nesse momento que o modelo é carregado na memória. Em
processador comum, ela pode passar de um minuto. As seguintes são mais
rápidas.

Use este passo para ver o caminho funcionar, e não para confiar na resposta.
Nas medidas da monografia, nenhum modelo local passou na regra de uso, e o de
1,5 bilhão de parâmetros contrariou o manual em boa parte das respostas.

Quem tiver uma chave gratuita da [Groq](https://console.groq.com/keys) pode
usar um modelo na nuvem, bem mais rápido. Basta pôr a chave em
`GROQ_API_KEY`, trocar para `LLM_PROVEDOR=groq` e ligar do mesmo jeito.

## 7. Voz do servidor

Por padrão, quem fala a resposta é a voz do próprio celular. Com o Piper, o
servidor sintetiza a voz e manda o áudio pronto. Ele roda sem internet e
responde rápido.

1. Instale o [Python](https://www.python.org/downloads/) 3.11 ou mais novo.
   No Windows, marque a opção "Add python.exe to PATH" no instalador.
2. Dentro de `servidor/`, crie um ambiente só para a voz e instale o Piper:

   ```powershell
   python -m venv ferramentas/voz/.venv
   ferramentas/voz/.venv/Scripts/python -m pip install piper-tts
   ```

   No Linux e no macOS, troque `Scripts/python` por `bin/python`.

3. Baixe os dois arquivos da voz `faber` para `servidor/ferramentas/voz/`:
   [`pt_BR-faber-medium.onnx`](https://huggingface.co/rhasspy/piper-voices/resolve/main/pt/pt_BR/faber/medium/pt_BR-faber-medium.onnx)
   e
   [`pt_BR-faber-medium.onnx.json`](https://huggingface.co/rhasspy/piper-voices/resolve/main/pt/pt_BR/faber/medium/pt_BR-faber-medium.onnx.json).
4. Ligue o servidor com a voz:

   ```powershell
   $env:VOZ="faber"
   $env:PIPER_PYTHON="ferramentas/voz/.venv/Scripts/python.exe"
   npm start
   ```

   No Linux e no macOS: `VOZ=faber PIPER_PYTHON=ferramentas/voz/.venv/bin/python npm start`.

O terminal mostra `voz: piper (pcm_s16le, 22050 Hz)`. Para ouvir sem o
celular, grave a resposta num arquivo de áudio, em outro terminal:

```powershell
"acendeu uma luz amarela parece um pneu" | node ferramentas/conversar.mjs --voz --wav resposta.wav
```

No Linux e no macOS, troque as aspas do começo por `echo "acendeu uma luz amarela parece um pneu"`.

Depois é só abrir o `resposta.wav`. As outras vozes, inclusive as do Kokoro e
do Supertonic, que soam mais naturais mas são bem mais lentas, estão no
[README do servidor](servidor/README.md#vozes-locais-variável-voz).

## 8. Busca híbrida

A busca padrão compara palavras. A híbrida soma a ela uma busca por sentido,
feita com um modelo pequeno que transforma cada trecho do manual numa lista
de números.

1. Baixe os dois arquivos do modelo para `servidor/ferramentas/`:
   [`model_qint8_avx512_vnni.onnx`](https://huggingface.co/intfloat/multilingual-e5-small/resolve/main/onnx/model_qint8_avx512_vnni.onnx),
   renomeado para **`model_q8.onnx`** (118 MB), e
   [`tokenizer.json`](https://huggingface.co/intfloat/multilingual-e5-small/resolve/main/onnx/tokenizer.json)
   (17 MB).
2. Crie um ambiente Python e ligue o serviço de vetores, que fica ocupando
   este terminal:

   ```powershell
   python -m venv ferramentas/.venv-embeddings
   ferramentas/.venv-embeddings/Scripts/python -m pip install onnxruntime tokenizers numpy
   ferramentas/.venv-embeddings/Scripts/python ferramentas/embeddings-local.py
   ```

3. Em outro terminal, dentro de `servidor/`, gere os vetores do manual (leva
   cerca de um minuto) e ligue o servidor:

   ```powershell
   $env:EMB_PROVEDOR="local"
   npm run embutir
   npm start
   ```

O terminal mostra `embeddings: local (multilingual-e5-small, 791 vetores)`, e o
endereço `/saude` passa a dizer `"busca":"hibrido"`. Nas medidas da
monografia, a busca híbrida não superou a de palavras, e por isso ela fica
desligada por padrão.

---

## Se algo der errado

| O que aparece | O que fazer |
|---|---|
| `node` ou `git` "não é reconhecido" | feche e abra o terminal, ou reinstale marcando a opção de adicionar ao PATH |
| `Falta servidor/dados/indice.json` | o PDF não está em `servidor/dados/manual-polo-2019.pdf` ou faltou `npm run indexar` |
| `EADDRINUSE` ao ligar o servidor | já há um servidor ligado na porta 8787. Feche o outro terminal ou escolha outra porta com `$env:PORTA="8788"` |
| O celular não conecta | confira o mesmo Wi-Fi, o firewall liberado para redes privadas, o endereço com `:8787` e o `API_TOKEN` preenchido |
| "O servidor recusou a chave de acesso" | a chave do celular tem de ser igual à do `API_TOKEN`, sem espaço |
| A rede da faculdade ou do trabalho bloqueia | algumas redes isolam um aparelho do outro. Use o roteador de casa ou o roteamento do celular |
| `defina BANCO_SENHA no servidor/.env` | faltou a senha no `.env`, ou o comando não foi rodado de dentro de `servidor/` |
| `banco desligado` mesmo depois do passo 5 | o `DATABASE_URL` foi definido em outro terminal. Ele só vale no terminal em que foi digitado |
| `LLM desligado` depois do passo 6 | o servidor foi ligado com `npm start`. Use `node --env-file=.env src/servidor.js` |
| `voz desligada: ...` | o motivo vem na própria linha. Em geral falta um dos arquivos da voz ou o caminho do `PIPER_PYTHON` está errado |
| "não achei isso no manual" para muita coisa | é o comportamento esperado sem modelo de linguagem. Veja "Limites conhecidos" no [README](README.md#limites-conhecidos) |

## O que abrir primeiro no código

| Arquivo | Por quê |
|---|---|
| `servidor/src/dominios/base.js` | o contrato que todo domínio cumpre. É curto, e é a base da proposta do trabalho |
| `servidor/src/dominios/roteador.js` | como o servidor escolhe quem responde e quando recusa |
| `servidor/src/dominios/simbolos.js` | como uma descrição leiga vira uma luz do painel |
| `servidor/src/busca/vocabulario.js` | como "calibragem" passa a encontrar "pressão" no manual |
| `servidor/src/conversa/turno.js` | a ordem das mensagens de cada resposta, frase por frase |
| `servidor/README.md` | o protocolo completo, as variáveis de configuração e todas as medidas |

Quase toda decisão que não é óbvia tem um comentário dizendo o que foi medido
e o que aconteceu quando se tentou de outro jeito.
