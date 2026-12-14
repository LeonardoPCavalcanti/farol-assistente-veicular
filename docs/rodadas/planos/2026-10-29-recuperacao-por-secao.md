# Recuperação por seção para perguntas de procedimento (29/10, decisão antes de implementar)

## Por que

A rodada 3b mostrou que "como troco um pneu furado" (G038) não se resolve
com prompt: a busca traz as páginas 206, 219, 215 e 217, e a troca da roda
está na 221 a 223 ("soltar os parafusos da roda", "posicionar o macaco",
"Trocar a roda"). A pergunta casa com a preparação porque é lá que estão as
palavras dela; a troca em si usa palavras que a pergunta não contém. **O que
falta não é semelhança, é adjacência no documento.**

Isso é a segunda vez que a estrutura do documento de origem rende mais que
similaridade melhor. A primeira foi o vocabulário de aparência (70% para
97%): o manual descreve significado, o motorista descreve aparência. Agora:
o manual organiza procedimento em sequência, e o índice guarda 791 trechos
sem noção de ordem nem de seção. Conferido em 29/10: nenhum trecho de
`indice.json` tem campo de seção ou título; só `id`, `pagina`, `pagina_pdf`
e `texto`.

**Por que os vizinhos (S4) não bastam.** O braço S4 da rodada 3 trouxe os
vizinhos do primeiro achado e não reduziu incompletude. Vizinhos de âncora
errada continuam errados: com o primeiro achado na 206 e a troca na 221 a
223, expandir dali nunca chega. Só o pertencimento de seção resolve.

## O que muda

1. **Seção no índice.** A reindexação (`ferramentas` de indexar, não edição
   à mão do `indice.json`) passa a gravar em cada trecho a seção a que ele
   pertence, tirada dos títulos do próprio PDF. Nada vem do gabarito: a
   seção é estrutura do manual, não ajuste ao dev.
2. **Procedimento recupera a seção.** Quando a pergunta é de procedimento
   ("como faço", "como troco") e o achado pertence a uma seção de
   procedimento, o contexto é a seção em ordem de documento, não os quatro
   trechos soltos.

## Seção longa, a decisão a fixar

A seção da troca de roda vai da 219 à 223: **18 trechos, uns 4.300 tokens**
(estimativa por 4 caracteres por token; o tokenizador real decide). Com o
contexto de hoje (quatro trechos, cerca de 1.000 tokens) isso é quatro vezes
mais prompt. Duas políticas possíveis:

- **P1, sequência truncada no orçamento.** A seção em ordem de documento,
  cortada quando o orçamento de tokens acaba, com a continuação seguindo do
  ponto do corte (a continuação da rodada 3b passa a avançar na seção em vez
  de repetir os mesmos trechos).
- **P2, estrutura mais passos relevantes.** Os títulos e o número de cada
  passo da seção, mais o texto dos passos que casam com a pergunta. O manual
  numera os passos ("6. Fazer com que todos os ocupantes...", "7. Procurar
  sob o veículo o ponto de apoio do macaco"): conferido, a seção 219 a 223 tem
  duas sequências numeradas, 1 a 11 e 1 a 11.

**Escolha: P1 primeiro.** É a que a continuação já sabe usar (avançar é só
lembrar onde parou), não precisa de detector de passo, e o que ela erra é
medível: se o corte cai no meio de um passo, aparece no texto. P2 fica como
braço da rodada seguinte, se P1 falhar por orçamento.

## É recurso do modo conectado, não do offline

Mais contexto é mais token de prompt, e o custo do prompt é a leitura dele:

| modo | custo por token de prompt | seção da troca de roda (~4.300 tokens) |
|---|---|---|
| conectado (Groq) | ~0,16 ms | ~0,7 s |
| offline (notebook, Qwen 1,5B) | ~22 ms | ~95 s |

Os dois custos são medidos (arquitetura, ADR 11b): 22 ms por token na CPU,
pela reta da tarde de 25/10; 0,11 a 0,16 ms na nuvem, inclinação que mal se
distingue do ruído (R² de 0,01 a 0,29), então o número da nuvem é ordem de
grandeza, não estimativa fina. No offline isso é fatal; no conectado não
custa nada que o motorista perceba. Então a recuperação por seção é do modo conectado, como a busca
híbrida e os 135 MB do e5. A arquitetura de dois modos (ADR 11b) se sustenta
de novo, e pelo mesmo motivo.

## Medida, a fixar antes de implementar

Rodada 4, só nas 15 de ação, modo conectado, mesma regra de instrução (S3),
com a continuação:

- braço **S5**: S3C com recuperação por seção, política P1.
- juízes a5 e x, e a classe nova `conclusao_falsa` (abaixo).

Previsões (escritas agora, antes de qualquer código):

1. G038 diz soltar os parafusos e posicionar o macaco em alguma fala.
2. Nenhuma fala de S5 é `conclusao_falsa`.
3. Incorreta de S5 não maior que a de S3.

## Classe de defeito nova: conclusão falsa

Na rodada 3b, G038 disse "Procedimento concluído" depois só da preparação. O
sistema afirmou a conclusão de um procedimento de segurança que não
descreveu. Isso é **pior que recusar e pior que responder incompleto**:
incompleta que se anuncia incompleta é segura, porque o motorista sabe que
falta; incompleta que se anuncia completa faz o motorista parar de procurar o
que falta. É a pior categoria que este sistema pode produzir, e só aparece
quando se implementa continuação.

Definição para os juízes: `conclusao_falsa` quando a fala diz ou dá a
entender que o procedimento terminou ("procedimento concluído", "pronto,
é isso") e a referência tem passos essenciais que não foram ditos em
nenhuma fala do turno somado. Prevalece sobre `incompleta`. Vale um
parágrafo na discussão do TCC.

## Regras que faltavam, fixadas antes do código (29/10, tarde)

O PDF não está nesta máquina (fica fora do git, README), então a seção não
sai da fonte dos títulos. Sai de uma marca que o próprio manual escreve: cada
subseção abre com "Observe ... no início desse capítulo na página N", e N é a
página onde o capítulo começa (as páginas 221 a 223 apontam para 219, o início
da troca de roda). É estrutura do manual, como o plano pede; nada vem do
gabarito.

1. **Referência.** Em cada trecho, "início desse capítulo na" seguido, em até
   80 caracteres, de um número de 1 a 3 dígitos. Vale se N ≤ página do trecho e
   página − N ≤ 15 (a extração mistura colunas e às vezes o número capturado é
   outro; a seção mais longa conferida tem 5 páginas, 15 é o triplo com folga).
2. **Seção.** A seção N vai da página N até a maior página com referência
   válida a N. Página que cai em duas seções fica com a de início maior.
   Página fora de toda seção fica sem seção, e nela nada muda. Conferido no
   índice de hoje: 117 das 241 páginas trazem referência, 45 inícios; da
   página 225 em diante (conservação, dados técnicos) não há nenhuma.
3. **Gravação.** Um campo `secao` (a página N) em cada trecho, gravado por
   ferramenta (`ingestao/secoes.js`, chamada também pelo `indexar.js`), sem
   mudar `id`, `texto` nem a ordem: os vetores e os congelados continuam
   valendo.
4. **Pergunta de procedimento.** Depois de normalizar, começa por "como ", e
   não por "como funciona" nem "como e". Falso positivo custa só prompt.
5. **Contexto P1.** Os quatro achados em ordem de rank; cada achado que tem
   seção é trocado pela seção inteira em ordem de documento, sem repetir
   trecho; achado sem seção entra sozinho, como hoje. Orçamento de 5.000
   tokens estimados (4 caracteres por token, 20.000 caracteres), cortado na
   fronteira de trecho. Nenhuma escolha entre as seções dos achados: escolher
   olhando G038 seria afinar no dev.
6. **Continuação.** Usa o mesmo contexto, e o que já foi dito vai junto, como
   hoje. O avanço a partir do ponto do corte fica para quando o orçamento
   cortar alguma seção na medida; se não cortar, não faz diferença.
7. **Chave.** `BUSCA_SECAO=1`, desligado por padrão, como `BUSCA_VIZINHOS`. A
   confiança continua lendo só o primeiro achado, então o roteamento e a
   recusa não mudam com a chave.

A medida é a rodada 4 descrita acima (S5 contra S3C, juízes a5 e x, as três
previsões). Durante ela o piloto de treino para, porque divide a cota do Groq.

## Resultado da rodada 4 (31/10/2026)

Medido com `node ferramentas/medida-secao.mjs` nas 15 perguntas de ação do
dev, registro linhas 851 a 861 (carimbo fc42e1e+mod; o modificado era o
`bruto.jsonl` do piloto e o domínio novo ainda sem commit, que nenhuma das
duas medidas lê). Juízes x, c e a5, todos gpt-oss-120b, da mesma família do
gerador: **provisório** até o julgamento do Leo.

| Braço | Executável (x) | Conclusão falsa (c) | Incorreta (a5) | Com continuação | Palavras (mediana) |
|---|---|---|---|---|---|
| S3C, 4 trechos | 13/15 | 4/15 | 5/15 (S3) | 4/15 | 47 |
| S5, seção inteira | 11/15 | 1/15 | 2/15 | 4/15 | 53 |

- Previsão 1, G038 diz parafusos e macaco: **confirmada**.
- Previsão 2, nenhuma conclusão falsa em S5: **falhou**, sobrou 1.
- Previsão 3, incorreta de S5 não maior que a de S3: **confirmada** (2 contra 5).

**Leitura.** A seção troca um erro por outro. Ela corta a resposta que
termina como se o procedimento estivesse completo (4 para 1) e a incorreta
(5 para 2), e perde 2 executáveis. Uma das perdas é visível sem abrir o
lacrado: a G052 saiu em S5 como recusa da fonte, e recusa não é executável.
Não se decide a chave por esta rodada: 15 perguntas, juízes da mesma família,
diferenças de 2 a 3 itens. A chave continua desligada por padrão até o
julgamento do Leo nas mesmas 30 respostas.

**O que a seção não muda, e a revisão de 31/10 supunha.** A hipótese de que
G038, G050, G061 e a do pneu "passam a acertar a página" não se aplica a
este desenho: a seção muda o que o LLM **lê**, não o ranking. A página citada,
a confiança e o roteamento continuam lendo os achados da busca (regra 7), e o
top-1 de 12/22 e o top-4 de 18/22 ficam iguais com a chave ligada.
