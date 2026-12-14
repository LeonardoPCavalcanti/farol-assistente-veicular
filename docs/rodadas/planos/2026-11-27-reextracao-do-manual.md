# Reextração do manual: índice v2

Escrito em 27/11/2026, antes de qualquer medida com perguntas sobre o índice
novo.

## Por que

Três rodadas seguidas (resposta extrativa, modelo local maior, busca híbrida)
esbarraram no mesmo defeito: o texto extraído do PDF sai, em parte das páginas,
com as duas colunas intercaladas linha a linha, com número separado da unidade
e com rodapé e glifo de símbolo no meio da frase. O caso que derruba todos os
modelos é o da página 150: o manual diz "A carga máxima admissível sobre o teto
é de 45 kg" e o índice traz "é de / em boas condições de uso. / kg". O extrator
de 16/10 separa as colunas pelo meio da largura da página e agrupa linhas por
y arredondado.

O PDF usado é o do site da Volkswagen
(`manual-novo-polo/MY 2019_D192.5B1.POL.66.pdf`, 15.017.244 bytes). Baixado de
novo em 27/11, reproduz os 791 trechos do índice que está no git, um a um.

## O que muda e o que não muda

- Extrator novo em `servidor/ingestao/extrair.js`, usado por
  `node ingestao/indexar.js <pdf> 2 --v2 --saida dados/indice-v2.json`. Ele é
  ajustado **olhando páginas, nunca resultado de pergunta**: quem o escreve não
  roda gabarito, sondas nem curva.
- `dados/indice.json` e `dados/vetores.json` não são tocados. O servidor
  escolhe a extração por `INDICE` e `VETORES`; sem as variáveis, vale o índice
  das medidas anteriores, que continuam refazíveis. A linha do registro leva o
  nome do índice quando ele não é o padrão.
- Limiar, constante de confiança, vocabulário e regras da extrativa não mudam
  nesta rodada. Foram calibrados no índice antigo; se o v2 pedir outra
  calibração, isso é outro plano.

## O que se mede, com `INDICE=indice-v2.json`

1. **Extração, sem pergunta nenhuma** (`ferramentas/conferir-extracao.mjs`,
   v1 e v2): trechos com linha órfã, com glifo de área privada, com código de
   rodapé; páginas com a calha fora do meio. E a leitura de 18 páginas contra o
   PDF.
2. **Dev, sem LLM** (`ferramentas/marco-da-reserva.mjs`, sem `--marco`).
   Hoje: roteamento 45/62, manual 8/24, recusa 14/14, página exata 26/44,
   falso alarme 1/54.
3. **Resposta extrativa no dev** (`ferramentas/medida-extrativa.mjs`).
4. **Sondas genéricas sem LLM** (`ferramentas/sondas-genericas.mjs`). Hoje:
   3/32 respondidas, 8/8 fora de escopo recusadas.
5. **Busca nas genéricas** (`ferramentas/sondas-genericas-busca.mjs`), lexical
   e híbrida (vetores refeitos para o v2). Hoje: lexical 14/31 e 23/31; híbrida
   19/31 e 27/31.
6. **Modelo de 3 bilhões nas genéricas**, limiar 0,10, lexical, com a mesma
   leitura contra a referência. Hoje: 19 respondidas, 9 certas, 5 parciais, 5
   erradas.

## Previsões, antes da medida

- **X1.** Extração: nenhum trecho do v2 com glifo de área privada nem com o
  código de rodapé, e os trechos com linha órfã caem pelo menos à metade.
- **X2.** Dev: a recusa fora de escopo continua em 14/14.
- **X3.** Dev: manual roteado entre 6 e 11 de 24. O limiar foi calibrado no
  texto antigo; frases inteiras mudam o BM25 para os dois lados.
- **X4.** Dev: página exata entre 24 e 30 de 44; roteamento entre 43 e 48 de
  62.
- **X5.** Busca lexical nas genéricas: referência entre os quatro em pelo
  menos 23 de 31 e no primeiro em pelo menos 14.
- **X6.** Modelo de 3 bilhões nas genéricas: no máximo 4 erradas, e a S24
  responde 45 kg.
- **X7.** Sondas sem LLM: de 3 a 8 respondidas, 8/8 fora de escopo recusadas.

## Regra de decisão, fixada antes

O v2 vira o índice padrão se, no dev: recusa 14/14, roteamento de pelo menos
45/62, página exata de pelo menos 26/44 e falso alarme de no máximo 1/54; e,
nas sondas, 8/8 fora de escopo recusadas. Basta uma condição falhar para o v2
ficar como opção documentada (`INDICE=indice-v2.json`) e o padrão continuar o
de antes.

Se o v2 virar padrão:

- as medidas antigas continuam valendo para o índice antigo e passam a ser
  conferidas com `INDICE=indice.json`;
- a reserva foi medida uma vez, com o índice antigo. O número da reserva no
  texto continua sendo aquele. Medir a reserva com o v2 seria um **segundo
  marco**, admissível porque a mudança (extração) foi decidida sem olhar
  resultado da reserva, e só com previsões próprias, escritas antes, em plano
  separado.

## Ameaças, declaradas antes

- O defeito foi descoberto olhando respostas às sondas genéricas: a motivação
  vem delas, embora o extrator seja ajustado só por páginas.
- O vocabulário escrito à mão e o limiar foram ajustados ao texto antigo. Um
  texto melhor pode medir pior no dev por esse motivo, e não por ser pior.
- A leitura das respostas continua com um leitor só, não cego.
- A referência das sondas foi escrita buscando no índice antigo.

## Resultado (27/11)

Índice v2 congelado no commit e3f5892, antes das medidas com perguntas.

**Extração** (`node ferramentas/conferir-extracao.mjs`, sem linha no registro):

| Medida | v1 | v2 |
|---|---|---|
| Trechos | 791 | 764 |
| Trechos com linha órfã | 533 | 10 |
| Trechos com glifo de área privada | 571 | 0 |
| Trechos com o código de rodapé | 157 | 0 |
| Trechos que terminam sem pontuação | 626 | 141 |

Causa medida: a página tem 419,5 pt e a calha entre colunas não passa pelo
meio. Em 237 das 239 páginas com calha o meio cai fora dela; 187 páginas
tinham item do lado errado no corte ao meio (2.781 itens). Na página 150 o
"45" é um item em negrito que ia sozinho para a outra coluna. Leitura de 18
páginas contra o PDF: 3 em ordem de leitura no v1, 18 no v2. Ficam sem
resolver no v2: tabelas largas com células de várias linhas, chamadas de
figura soltas, letras isoladas em fonte de símbolo e sobrescritos.

**Com perguntas** (linhas 2972 a 3012; as do v1 refeitas no mesmo dia estão
nas linhas 2962 a 2971):

| Medida | v1 | v2 |
|---|---|---|
| Dev, roteamento | 45/62 | 45/62 |
| Dev, manual roteado | 8/24 | 9/24 |
| Dev, recusa fora de escopo | 14/14 | **13/14** |
| Dev, página exata | 26/44 | 27/44 |
| Dev, falso alarme | 1/54 | 0/54 |
| Extrativa no dev: respondidas, frase da página canônica | 8 e 6/7 | 9 e 8/9 |
| Extrativa no dev: cobertura mediana da referência | 0,250 | 0,400 |
| Sondas sem LLM: respondidas, fora de escopo recusadas | 3/32 e 8/8 | 3/32 e 8/8 |
| Busca lexical nas sondas: primeiro, entre os quatro | 14/31 e 23/31 | 15/31 e 24/31 |
| Busca híbrida nas sondas: primeiro, entre os quatro | 19/31 e 27/31 | 21/31 e 25/31 |
| Modelo de 3 bilhões, 0,10: respondidas, fora de escopo recusadas | 19/32 e 8/8 | 18/32 e **7/8** |
| Modelo de 3 bilhões: certas, parciais, erradas | 9, 5, 5 | 9, 4, 5 |

**Previsões.** X1 confirmada (0 glifos, 0 códigos de rodapé, linha órfã de
533 para 10). **X2 refutada**: a G076 ("que horas são") passou a ser
respondida pelo manual, com confiança 0,403, numa frase limpa sobre o tempo de
viagem em horas e minutos. X3 confirmada (9). X4 confirmada (27 e 45). X5
confirmada (24 e 15). **X6 refutada na contagem** (5 erradas, não 4) e
confirmada no caso que a motivou: a S24 responde 45 kg. X7 confirmada (3 e
8/8).

**Regra de decisão: o v2 não vira padrão.** Falha a recusa no dev (13/14). E,
no limiar 0,10 com o modelo local, uma pergunta fora de escopo (S40, "liga
para a minha mãe") recebe resposta inventada sobre auxílio de estacionamento.
O índice padrão continua o de antes; o v2 fica disponível por
`INDICE=indice-v2.json`.

**Leitura.**

1. O texto ficou muito melhor por qualquer medida que não dependa de pergunta,
   e a resposta extrativa melhorou com ele (cobertura 0,400 contra 0,250; 8 de
   9 frases da página canônica).
2. O que piorou é a recusa, e pela razão declarada nas ameaças: limiar e
   confiança foram calibrados no texto antigo, em que o ruído das colunas
   misturadas derrubava o BM25 de perguntas vagas. Com frases inteiras, "horas"
   casa melhor e passa do corte.
3. O modelo de 3 bilhões continua com 9 certas e 5 erradas em três condições
   seguidas (busca lexical, híbrida, índice v2). As erradas mudam de pergunta
   (a S24 e a S13 saem da lista, a S10 e a S03 entram), o total não. A leitura
   do modelo é o limite que resta, e a variação entre condições é da ordem do
   que se quer medir.
4. Próximo passo, em outro plano: recalibrar o limiar para o v2 no dev, com a
   curva de operação, e só então decidir de novo o padrão.
