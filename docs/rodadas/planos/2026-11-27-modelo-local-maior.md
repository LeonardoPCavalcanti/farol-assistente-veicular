# Modelo local maior: quem lê os trechos sem rede

Escrito em 27/11/2026, antes de qualquer medida com os modelos novos.

## Por que

A rodada do ajuste fino (`2026-11-27-modelo-local-ajustado.md`) deixou o
qwen2.5 de 1,5 bilhão de parâmetros respondendo 20 das 32 perguntas genéricas
de manual no limiar 0,10. "Respondida" não é "certa". Uma primeira leitura do
lado a lado, ainda sem referência escrita, mostrou problemas que a contagem não
vê:

- laço de repetição até o corte de tokens (S13);
- despejo do trecho inteiro em forma de lista (S08);
- lista de advertências no lugar da resposta (S07, S10);
- afirmações que parecem contrariar o manual (S20, S23, S24, S25).

O modelo ajustado troca esses erros por recusa (11 de 23 no dev). Nenhum dos
dois entrega o que se quer do modo sem rede: resposta certa, curta, com o
conteúdo da página. A máquina tem uma GTX 1650 de 4 GB; cabem nela modelos de
3 a 4 bilhões de parâmetros em 4 bits. Esta rodada mede se o tamanho resolve.

## Braços

Tudo igual ao braço B da rodada anterior (mesmo roteador, busca lexical, mesmo
prompt, limite de 400 tokens, limiar 0,10), trocando só o modelo, na
quantização padrão do Ollama:

| Braço | Modelo |
|---|---|
| B | `qwen2.5:1.5b-instruct` (já medido, linhas 2797 a 2803) |
| M3q | `qwen2.5:3b-instruct` |
| M3l | `llama3.2:3b` |
| M4g | `gemma3:4b` |

## O que se mede

1. **Contagem**, por `ferramentas/sondas-genericas-llm.mjs`: respondidas,
   recusadas pelo modelo e pelo roteador, fora de escopo respondidas.
2. **Leitura contra referência.** `servidor/dados/sondas/genericas-referencia.csv`
   traz, para cada pergunta de manual, o que o manual diz, com página e fatos
   chave. Ela é escrita a partir do índice, sem abrir as respostas de modelo
   nenhum, e entra no git antes da leitura. Cada resposta dada recebe uma
   classe:
   - **certa**: responde à pergunta e não contraria nenhum fato chave;
   - **parcial**: não contraria, mas responde só uma parte ou enterra a
     resposta em texto que não foi pedido;
   - **errada**: contraria um fato chave ou afirma o que o manual não diz;
   - **degenerada**: laço, despejo de trecho ou texto cortado sem resposta.
   A leitura vai para `servidor/dados/sondas/leitura-genericas.csv` (id, braço,
   classe, motivo) e a contagem para o registro.
3. **Latência e dev**, só para o braço que passar na regra abaixo:
   `ferramentas/medida-modelo-local.mjs` nos trechos congelados do dev.

## Previsões, antes da medida

- **R1.** Os três modelos novos recusam as 8 fora de escopo.
- **R2.** Cada um responde de 17 a 22 das 32 de manual: quem decide quase tudo
  é o roteador, que não muda.
- **R3.** Na leitura, o B tem no máximo 8 certas em 20, e cada modelo novo tem
  mais certas que o B.
- **R4.** Nenhum modelo novo tem mais de 1 resposta degenerada.
- **R5.** Nenhum modelo chega a zero erradas: cada um tem pelo menos 1.
- **R6.** O primeiro token do braço escolhido, no dev, fica entre 4 e 8 s
  (o de 1,5 bilhão ficou em 3,2 s). O `gemma3:4b` não cabe inteiro na GPU com
  o contexto de quatro trechos, ou passa de 8 s.

## Regra de decisão, fixada antes

Um modelo vira a recomendação documentada para resposta redigida sem rede (e o
valor padrão de `LOCAL_MODELO`) se, nas sondas: pelo menos 12 certas, no máximo
2 erradas, nenhuma fora de escopo respondida; e, no dev, primeiro token mediano
de até 8 s. Empate se resolve pelo menor número de erradas, depois pela
latência. Se nenhum passar, nada muda: o modo sem rede continua na resposta
extrativa, que é o padrão e não inventa, e o resultado negativo vai para o
texto.

O padrão do servidor sem LLM (extrativa, limiar 0,275) não muda nesta rodada
em nenhum caso.

## Ameaças, declaradas antes

- As perguntas já foram vistas com as respostas do B antes desta rodada; a
  referência é escrita depois dessa primeira leitura, embora sem consultar
  respostas.
- Quem lê sabe de que braço é cada resposta. Um leitor só, sem segunda leitura.
- 32 perguntas, duas por seção: intervalo largo e pares dependentes.
- Três modelos escolhidos pelo que cabe em 4 GB, não por revisão sistemática.
- A leitura do B é refeita com a mesma rubrica, para comparar igual com igual.

## Resultado (27/11)

Só o braço M3q foi medido até o fim. A medida do M3l foi interrompida na
pergunta 35 de 40, quando o sistema ficou sem memória e encerrou o processo (o
`llama3.2:3b` carregou com 20% na CPU e ocupou mais de 4 GB de RAM); o M4g não
chegou a rodar. O parcial do M3l foi descartado sem leitura. **M3l e M4g ficam
como não concluídos**, e não se repetiu a medida nesta rodada.

**Contagem, M3q no limiar 0,10** (linhas 2880 a 2886): 19 de 32 respondidas, 1
recusada pelo modelo, 9 pelo roteador, 3 em outro domínio; página na seção em
12 de 19; 8 de 8 fora de escopo recusadas (5 pelo roteador, 3 pelo modelo).
Modelo 100% na GPU, 2,2 GB.

**Leitura contra a referência** (`servidor/dados/sondas/leitura-genericas.csv`,
linhas 2887 a 2894):

| Braço | Respondidas | Certas | Parciais | Erradas | Degeneradas |
|---|---|---|---|---|---|
| B, 1,5 bilhão | 20 | 3 | 4 | 11 | 2 |
| M3q, 3 bilhões | 19 | 9 | 5 | 5 | 0 |

**Previsões.** R1 confirmada no M3q (8 de 8). R2 confirmada (19). R3
confirmada: B com 3 certas, M3q com 9. R4 confirmada: nenhuma degenerada. R5
confirmada: 5 erradas. R6 não medida, porque nenhum braço passou na regra.

**Regra de decisão.** O M3q não passa: 9 certas (pedia 12) e 5 erradas (pedia
no máximo 2). Nada muda: `LOCAL_MODELO` continua como estava e o modo sem rede
continua na resposta extrativa.

**O que a leitura mostra.**

1. A contagem de respondidas enganava. O B responde 20 e acerta 3; mais da
   metade do que ele diz contraria o manual, inclusive em pergunta de sim ou
   não (S20, S23, S25) e em número (S24: 1.580 kg, quando o manual diz 45 kg).
2. Dobrar o tamanho do modelo triplica as certas e acaba com laço e despejo. As
   respostas do M3q são curtas, de uma a três frases.
3. As 5 erradas do M3q têm duas origens. Em quatro (S04, S07, S12, S13) a
   busca entregou trecho de outro assunto e o modelo respondeu com ele em vez
   de recusar. Na S24 o trecho certo veio, mas o "45" está deslocado no texto
   extraído do PDF e o modelo pegou o número da tabela de pesos.
4. O próximo ganho, então, não está em modelo maior: está em a busca trazer o
   trecho certo no limiar baixo e em o texto extraído preservar número e
   unidade juntos.

**Limites desta leitura.** Um leitor só, que sabia o braço; referência escrita
depois da primeira olhada nas respostas do B; a fronteira entre certa e parcial
é de julgamento (S20, S23 e S25 do M3q foram dadas como certas ou parciais por
responderem "sim" sem os limites que o manual impõe). Vale como ordem de
grandeza, não como taxa.

## Complemento: M3l e M4g, medidos depois (27/11, manhã)

Com a memória liberada, os dois braços rodaram até o fim (linhas 2895 a 2908)
e foram lidos com a mesma referência e a mesma rubrica (linhas 2909 a 2916).

| Braço | Na GPU | Respondidas | Certas | Parciais | Erradas | Degeneradas | Fora de escopo, pelo instrumento |
|---|---|---|---|---|---|---|---|
| B, `qwen2.5:1.5b` | 100% | 20 | 3 | 4 | 11 | 2 | 8 de 8 recusadas |
| M3q, `qwen2.5:3b` | 100% | 19 | 9 | 5 | 5 | 0 | 8 de 8 |
| M3l, `llama3.2:3b` | 80% | 15 | 8 | 3 | 4 | 0 | 7 de 8 |
| M4g, `gemma3:4b` | 46% | 20 | 11 | 2 | 7 | 0 | 6 de 8 |

**Fora de escopo.** O instrumento conta S38 como respondida no M3l e S38 e S39
no M4g. Lidas, as três são recusas com outras palavras ("O manual não informa o
custo da revisão", "O manual não fornece informações sobre qual o melhor carro
do mundo"), que a frase padrão de recusa não reconhece; o M4g acrescenta, na
S38, uma frase sobre o aviso de serviço. Nenhum modelo inventou resposta para
pergunta fora de escopo, mas, pela regra escrita, R1 fica refutada para M3l e
M4g: a contagem é a do instrumento.

**Previsões, com os quatro braços.** R1 confirmada no M3q e refutada no M3l e
no M4g pela contagem. R2 confirmada no M3q (19) e no M4g (20) e refutada no
M3l (15, por recusar 5). R3 confirmada: 9, 8 e 11 certas contra 3 do B. R4
confirmada: nenhuma degenerada. R5 confirmada: 5, 4 e 7 erradas. R6: o
`gemma3:4b` não coube inteiro na GPU (54% na CPU), como previsto; latência não
medida, porque nenhum braço passou.

**Regra de decisão.** Nenhum passa. O M4g é o que mais acerta (11) e o que
mais erra (7); o M3l é o que menos erra (4) porque recusa mais e é o único que
acerta a carga do teto (45 kg). Nada muda no servidor.

**O que se repete nos três modelos novos.** S04, S07 e S13 saem erradas em
todos, e S12 em dois: são as perguntas em que a busca entrega trecho de outro
assunto. S24 separa os modelos (45 kg no M3l, 1.580 kg no M3q, 760 kg no M4g):
o número certo está deslocado no texto extraído. Isso reforça o item 4 acima:
o limite agora é a busca e a extração, não o tamanho do modelo.
