# Modelo local ajustado: responder com o conteúdo dos trechos, sem rede

Escrito em 27/11/2026, antes de instalar o modelo, gerar dado novo ou medir.
Continua o plano de 29/10 (`2026-10-29-ajuste-fino.md`), que segue valendo na
regra de contaminação, no formato do dado e nas métricas da Emenda 3. Aqui fica
só o que muda e o que se promete.

## Por que

Sem rede, o servidor hoje fala a frase literal do manual (resposta extrativa,
padrão desde 27/11). O pedido é um modelo local, que rode neste notebook sem
internet, treinado para responder com o conteúdo dos 4 trechos em vez de só
citar a página. O plano de 29/10 parou no piloto do dado porque supunha que a
máquina não tinha GPU e mandava o treino para o Colab.

## O que muda em relação ao plano de 29/10

1. **A máquina tem GPU.** `nvidia-smi` mostra uma GTX 1650 com 4 GB. O Voicebox
   dizia `gpu_available: false`, e o plano acreditou nele sem conferir. O treino
   passa a ser local: QLoRA 4 bits com transformers, peft e bitsandbytes num
   venv em `D:\Dev\farol-treino`, sem Unsloth e sem Colab.
2. **A previsão 4 de 29/10 (latência) foi escrita para CPU** (22 ms por token na
   leitura). Com o Ollama usando a GPU a leitura do prompt pode cair. Mede-se
   de novo, e a previsão nova está abaixo.
3. **Volta a divisão de validação** (10% do dado), porque agora o dado passa de
   60 exemplos. A Emenda 2 a tinha tirado só por causa do tamanho do piloto.
4. **Sem filtro de juiz no dado.** O item 4 da geração de 29/10 pedia juiz a5 e
   juiz de execução em cada exemplo, e uma amostra de 30 lida pelo Leo antes do
   treino. A cota da Groq não paga os dois juízes hoje, e a rodada é autônoma.
   O dado entra sem esse filtro, e isso vai como ameaça.
5. **Complemento sem professor**, por `ferramentas/complementar-treino.mjs`,
   para chegar a um volume treinável sem depender da cota diária:
   - **extrativos sintéticos:** trecho permitido, pergunta por molde sobre o
     título da seção ("o que o manual diz sobre ..."), contexto pela mesma opção
     (d) do gerador, e resposta igual à saída de `respostaExtrativa` sem o
     prefixo "Segundo o manual, na página N:";
   - **recusas:** perguntas fora do manual escritas à mão (outro carro, assunto
     alheio), com os 4 trechos que a busca devolve e a recusa padrão do prompt
     como alvo. O plano de 29/10 pedia cerca de 20% de recusa e o gerador nunca
     as produziu.
   A contagem de cada tipo vai no Resultado. A regra de contaminação é a do
   gerador (`paginasProibidas`, `escolherContexto`), importada, não reescrita.
6. **A medida desta rodada é automática**, sem juiz: o que depende de juiz
   (`correta`, `incorreta`, `executavel`) fica por fazer e as afirmações saem
   como provisórias.

## O que se mede

Só o dev. Os braços recebem, pergunta a pergunta, os mesmos trechos que o braço
da nuvem leu (Emenda 3 de 29/10), tirados de
`dados/julgamento/t1/respostas-dev-lexical-010.json`: 30 perguntas chegaram ao
LLM ali, das quais 23 das 24 de manual e 4 das 14 fora de escopo (as outras 10
o roteador recusa antes do LLM). Temperatura 0, 400 tokens no máximo, o prompt
de produção.

Braços:

- **B**: `qwen2.5:1.5b-instruct` da biblioteca do Ollama, sem ajuste;
- **L0**: o mesmo modelo base exportado pelo mesmo caminho do L1 (GGUF Q4_K_M),
  como manda a Emenda 2 de 29/10, se a fase de treino chegar à exportação;
- **L1**: o modelo com o adaptador fundido, mesma exportação;
- **E**: resposta extrativa, limiar 0,10 (`medida-extrativa.mjs`, já medida);
- **N**: gpt-oss-20b congelado.

Por braço, nas 23 de manual: cobertura da referência (`coberturaDaReferencia`,
mediana), recusas, específicos inventados e formato
(`metricas-de-resposta.mjs`), tempo até o primeiro token e duração por resposta
pela parede. Nas 4 fora de escopo que chegam ao LLM: quantas o modelo recusa.

A cobertura da referência conta palavras, não acerto. Ela sobe com resposta
longa e não distingue passo certo de passo errado. É o que dá para medir sem
juiz, e se lê junto com os específicos inventados.

Ferramenta nova: `ferramentas/medida-modelo-local.mjs`.

## Previsões, registradas antes de medir

1. **B responde, mas pior que N:** cobertura mediana de B abaixo da de N nas
   mesmas perguntas, e B com mais respostas com específico inventado que N (N
   tem 3 em 25).
2. **Latência de B com GPU:** mediana do tempo até o primeiro token abaixo de
   4 s, portanto abaixo dos 7,9 s medidos em CPU com um trecho só (ADR 11b), e
   ainda acima do orçamento de 2 s.
3. **L1 contra L0, qualidade:** cobertura mediana de L1 maior ou igual à de L0,
   e respostas com específico inventado em L1 em número menor ou igual ao de
   L0.
4. **L1 contra L0, formato:** mediana de palavras por resposta de L1 mais perto
   da do professor (27) que a de L0.
5. **Recusa:** nas 4 fora de escopo que chegam ao LLM, L1 recusa pelo menos
   tantas quanto L0. Nas 23 de manual, L1 não recusa mais que L0 mais 3 (o
   treino com 20% de recusa pode ensinar a recusar demais).
6. **Latência de L1:** tempo até o primeiro token dentro de 10% do de L0 (é a
   previsão 4 de 29/10, mantida).
7. **L1 contra E:** cobertura mediana de L1 abaixo da extrativa. A extrativa
   fala frase literal, e a referência do gabarito foi escrita perto do manual.

## Ameaças

- Dado sem juiz e sem leitura humana: exemplo errado do professor entra no
  treino. Os extrativos sintéticos ensinam a copiar frase, não a redigir
  passos, e a pergunta por molde não se parece com fala de motorista.
- Dev pequeno: 23 perguntas. Diferença de 1 ou 2 itens não decide nada.
- A cobertura premia verbosidade; ver acima.
- O limite de 4 GB pode forçar contexto de treino menor que o prompt de uso
  (cerca de 1.700 tokens). Exemplo que não cabe é recusado e contado.
- Se o 1.5B não couber no treino, troca-se para o Qwen2.5-0.5B-Instruct, e a
  troca se escreve aqui antes de medir. Aí B e L0 deixam de ser o mesmo modelo
  do padrão do servidor.
- Uma rodada só por braço, temperatura 0: sem variância medida.

## Emenda 1, escrita em 27/11 depois de medir o B e antes de treinar

**Perguntas genéricas entram na medida.** As 40 de
`dados/sondas/genericas.csv` (plano `2026-11-27-perguntas-genericas.md`)
passam pelo roteador de produção com o modelo local lendo os trechos, nos
limiares 0,10 e 0,15, por `ferramentas/sondas-genericas-llm.mjs`. Aqui a busca é
ao vivo, não congelada. Elas são só avaliação: nenhuma entra como pergunta de
treino (conferido no código e em teste, por texto igual ou parecido) e nenhuma
escolhe hiperparâmetro.

8. **Previsão para as sondas:** L1 recusa as 8 fora de escopo (roteador ou
   modelo), como o B recusou; e nas 32 de manual L1 responde no máximo tantas
   quanto o B, nunca mais, porque quem decide se a pergunta chega ao modelo é o
   roteador e o treino só acrescenta recusa.

**As páginas das seções sondadas não saem do treino, e isso é uma ameaça.** A
primeira versão do complemento as proibia. As janelas das 16 seções somam 147
páginas; proibidas junto das 114 do gabarito, sobravam 13 dos 102 exemplos do
professor e 3 extrativos. Decisão: só a regra do gabarito proíbe página. O
resultado das sondas com L1 vem acompanhado de quantos exemplos de treino tocam
essas seções, e não vale como medida em seção nunca vista.

**O gabarito cresceu desde 29/10:** as páginas proibidas são 114, não 102, e
os trechos permitidos 403, não 443. A montagem reaplica a regra ao dado antigo
do professor e tira o que hoje toca página proibida.

**O índice não tem título de seção** (`secao` é o número da página onde ela
começa). A pergunta dos extrativos sintéticos sai dos dois termos mais raros
do trecho, em quatro moldes, e não do título como o item 5 dizia. São
perguntas feias ("me explica X Y"), e isso reforça a ameaça já escrita.

**Professor.** O gerador ganhou `--professor`, para trocar de modelo quando a
cota diária do gpt-oss-120b acabar; cada exemplo novo grava qual foi.

## Emenda 2, escrita em 27/11 com o treino começando, antes de medir L0 e L1

**O dado que entrou no treino** (`complementar-treino.mjs --montar`):

- professor (gpt-oss-120b): 150 exemplos aceitos em `bruto.jsonl` (60 do piloto
  e 90 desta rodada, que parei à mão quando o gerador já esperava 120 s por
  resposta 429; `--professor` não chegou a ser usado). Saem 11 que hoje tocam
  página proibida pelo gabarito e 1 cuja pergunta o professor escreveu igual a
  uma de avaliação. Ficam 138;
- extrativos sintéticos: 80;
- recusas escritas à mão: 48 (das 74 perguntas, as outras não tinham 4 trechos
  permitidos entre os 12 candidatos).

Total 266, sendo 57 com a recusa padrão como alvo (21%, contando as recusas
que o próprio professor deu). Treino 239, validação 27. Tocam seção sondada:
152 na origem, 244 na origem ou no contexto. Ou seja, quase todo o treino lê
alguma página das seções das perguntas genéricas, e o resultado das sondas
com L1 não mede seção nunca vista.

**Treino, o que mudou no caminho** (`ferramentas/treino/qlora_local.py`):

- **Precisão simples, não meia.** A GTX 1650 não acelera float16: uma passada
  de 1.400 tokens levou 11,4 s em float16 (com ou sem quantização) e 2,1 s em
  4 bits com cálculo em float32. Em float16 o treino levaria mais de 4 horas
  (37,6 s por exemplo, medido em 8 exemplos); em float32, 8,6 s por exemplo.
- **A cabeça de vocabulário só roda nas posições da resposta.** Pelo caminho
  padrão, os logits de 1.800 posições por 151 mil palavras enchiam os 4 GB e
  a validação inicial não terminava em 5 minutos.
- O resto é o de partida: 1.5B, 4 bits NF4, rank 16, alpha 16, 2 épocas, taxa
  2e-4, lote 1 com acumulação 8, contexto 2048. Nenhum exemplo recusado por
  tamanho (maior: 1.798 tokens). Pico de 2,5 GB na GPU no teste de 8 exemplos.
  Não houve troca para o 0.5B.

**Exportação.** O adaptador é fundido no base, convertido para GGUF f16 pelo
`convert_hf_to_gguf.py` do llama.cpp e quantizado em Q4_K_M pelo
`ollama create -q`. O L0 passa pelo mesmo caminho sem adaptador.

## Resultado (27/11)

Registro: `servidor/dados/registro/experimentos.jsonl`, linhas 2779 a 2876.
Respostas congeladas em `servidor/dados/julgamento/local/`. Lado a lado das
perguntas genéricas em `servidor/dados/exportacao/genericas-llm-*.md` (fora do
git). Nada passou por juiz.

**O que rodou.** Ollama 0.40.18 em `D:\Dev\Ollama`, modelo 100% na GPU
(`ollama ps`). Treino de 266 exemplos em 4.549 s (76 min), pico de 2,8 GB na
GPU, nenhum exemplo recusado por tamanho. Perda de validação 0,928 antes,
0,651 depois da época 1 e 0,596 depois da época 2; perda de treino 0,728 e
0,466 (linhas 2811 a 2819). Fusão, GGUF f16 pelo llama.cpp, Q4_K_M pelo
`llama-quantize` (o `ollama create -q` recusa GGUF, só quantiza safetensors) e
`ollama create farol-qwen`.

**Dev, 23 de manual e 4 fora de escopo, trechos congelados:**

| Braço | Recusas no manual | Cobertura mediana (respondidas) | Específico inventado | Palavras (mediana) | Fora de escopo recusadas | Primeiro token (mediana) |
|---|---|---|---|---|---|---|
| B, biblioteca | 0 de 23 | 0,333 | 4 de 29 | 37 | 1 de 4 | 3.236 ms |
| L0, base exportado | 0 de 23 | 0,429 | 3 de 28 | 50 | 1 de 4 | 3.243 ms |
| L1, ajustado | 11 de 23 | 0,286 | 0 de 13 | 26 | 3 de 4 | 3.248 ms |
| N, nuvem | 2 de 23 | 0,375 | 3 de 25 | 30 | 2 de 4 | não se compara |
| E, extrativa | 0 de 23 | 0,250 | não se aplica | | antes do modelo | sem modelo |

(Específico inventado e palavras contam todas as respostas geradas do braço,
inclusive as de fora do manual esperado; N e E vêm das medidas anteriores,
linhas 867 a 873 e 2729 a 2736.)

**Perguntas genéricas (32 de manual, 8 fora de escopo), busca ao vivo:**

| Braço, limiar | Respondidas | Recusadas pelo modelo | Pelo roteador | Outro domínio | Página na seção | Fora de escopo recusadas |
|---|---|---|---|---|---|---|
| B, 0,10 | 20 | 0 | 9 | 3 | 12 de 20 | 8 de 8 (5 roteador, 3 modelo) |
| L0, 0,10 | 20 | 0 | 9 | 3 | 12 de 20 | 8 de 8 (5 roteador, 3 modelo) |
| L1, 0,10 | 13 | 7 | 9 | 3 | 8 de 13 | 8 de 8 (5 roteador, 3 modelo) |
| B, 0,15 | 16 | 0 | 13 | 3 | 9 de 16 | 8 de 8 (todas no roteador) |
| L1, 0,15 | 9 | 7 | 13 | 3 | 5 de 9 | 8 de 8 (todas no roteador) |

Nenhuma fora de escopo foi respondida por braço nenhum. "Respondida" não é
"certa": a página na seção é a da fonte que o roteador cita, e a resposta em si
precisa de leitura humana.

**Previsão por previsão:**

1. **Confirmada pela metade.** B cobre menos que N (0,333 contra 0,375; em 21
   pares, B cobre menos em 8, igual em 8 e mais em 5). B tem 4 respostas com
   específico inventado em 29, N tem 3 em 25: mais em número, igual em taxa, e
   os acusados de B são números soltos que parecem numeração de lista. Não
   sustenta "pior que N".
2. **Confirmada.** Mediana de 3.236 ms até o primeiro token, p90 3.764 ms:
   abaixo de 4 s e dos 7,9 s da CPU, acima dos 2 s do orçamento.
3. **Refutada na cobertura, confirmada no inventado.** L1 cobre menos que L0
   (0,286 contra 0,429) e não inventa específico (0 de 13 contra 3 de 28).
   Mas as duas coisas vêm de L1 responder menos e mais curto.
4. **Confirmada.** L1 com 26 palavras de mediana, o professor com 27, L0 com
   50.
5. **Refutada no que importava.** Fora de escopo: L1 recusa 3 de 4, L0 1 de
   4, como previsto. Mas no manual L1 recusa 11 de 23 e L0 nenhuma: o limite
   era L0 mais 3. O ajuste ensinou a recusar demais.
6. **Confirmada.** 3.248 ms contra 3.243 ms.
7. **Refutada, sem valer muito.** L1 cobre 0,286 nas 12 que respondeu, acima
   da extrativa (0,250 em 23). Só que a extrativa responde as 23.
8. **Confirmada.** L1 recusa as 8 fora de escopo e responde 13 de manual, não
   mais que as 20 do B.

**O que isto diz.** O modelo ajustado ficou mais contido: fala curto como o
professor, não inventa número e recusa mais o que está fora. O preço é recusar
quase metade das perguntas de manual que o base respondia. Com 21% de recusa
no dado, 48 delas com perguntas absurdas para os trechos e alvo de uma frase
só, a recusa virou a saída barata. O `farol-qwen` não entra como padrão de
nada. Para quem quer resposta redigida sem rede hoje, o base responde mais; se
o que pesa é não inventar, o ajustado é o mais seguro dos dois. Qual deles
erra menos só o juiz diz.

**Achados de caminho.**

- B e L0 são o mesmo modelo na mesma quantização nominal e respondem
  diferente (cobertura 0,333 e 0,429; 37 e 50 palavras). A Emenda 2 de 29/10
  tinha razão em exigir o L0 pela mesma exportação.
- A GTX 1650 é 5 vezes mais lenta em float16 que em float32 (11,4 s contra
  2,1 s por passada de 1.400 tokens).
- A primeira chamada depois de o Ollama subir passa do prazo de 60 s do
  provedor local (carga do modelo). A medida usou `LLM_PRAZO_MS`.
- A variável do modelo local é `LOCAL_MODELO`.

**Por fazer.** Juiz a5 e juiz de execução em B, L0 e L1 (sem isso tudo acima
é provisório); leitura humana do lado a lado das genéricas; amostra de 30
exemplos de treino lida pelo Leo; nova rodada de dado com menos recusa
(perto de 10%) e sem os extrativos de molde, que é o primeiro suspeito do
excesso de recusa; medir o servidor inteiro com voz. Nada disso foi feito.
