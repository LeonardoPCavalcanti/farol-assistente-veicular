# Resposta extrativa: sem LLM, falar o que o manual diz, e não só a página

Escrito em 27/11/2026, antes do código e da medida.

## Por que

Sem LLM (o padrão do servidor, e o único modo quando não há rede nem modelo
local), a pergunta de manual é respondida com "Isso está no manual do Polo, na
página N.". É verdadeiro e seguro, mas não responde: o motorista ainda teria de
abrir o manual, que é o que o trabalho quer evitar. O pedido do Leo em 27/11 é
que o modo sem rede responda com o conteúdo da página.

O comentário de `src/dominios/manual.js` explica por que o trecho cru nunca foi
falado: ele sai do PDF com códigos de página, colunas misturadas e palavras
cortadas. A ideia desta rodada é não falar o trecho, e sim **uma ou duas frases
inteiras dele**, escolhidas e limpas.

## O que muda

`src/dominios/extrativa.js`, sem modelo e sem rede:

1. limpa o trecho: tira setas de remissão ("→ Página 185", "→ Fig. 154"),
   cabeçalho de página ("204 Manual de instruções"), marcas "NOTA" soltas, e
   junta palavra partida por hífen de fim de linha;
2. parte em frases e só aceita frase bem formada: começa com maiúscula, termina
   com ponto, tem de 5 a 45 palavras, não é legenda de figura nem remissão;
3. pontua cada frase pelos termos da pergunta (os mesmos da busca, com a
   expansão do vocabulário) que ela contém, pesados pelo IDF do índice;
4. devolve a melhor frase e, se couber em 320 caracteres, a frase seguinte do
   mesmo trecho;
5. sem frase boa com ao menos um termo da pergunta, cai para a resposta de
   página, a de hoje.

A fala fica "Segundo o manual, na página N: <frases>". Toda frase falada é
literal do manual: não há geração, logo não há o que inventar. A página citada
é a do trecho de onde a frase saiu.

Entra atrás de `RESPOSTA_SEM_LLM` (`pagina` ou `extrativa`). Nasce desligada e
só vira padrão se a medida abaixo sustentar.

**O que não muda:** busca, corte de confiança, roteamento, alerta e guarda. A
resposta extrativa só troca o texto das perguntas que o manual já respondia;
quem era recusado continua recusado. A regra do marco da reserva (nenhum
parâmetro de recuperação, roteamento ou alerta muda depois dela) fica intacta.

## O que se mede

Só no dev, nas 24 perguntas de manual. Dois cortes: 0,275 (produção, onde 8 das
24 são respondidas) e 0,10 (o do modo conectado, 23 das 24), o segundo só para
ter mais frases para olhar, sem virar padrão.

- **Cobertura da referência:** fração das palavras de conteúdo da
  `resposta_referencia` do gabarito que aparecem na resposta (mesma
  tokenização da busca). A resposta de página serve de piso, e as respostas
  congeladas do LLM da nuvem (`dados/julgamento/t1/respostas-dev-lexical-010.json`)
  servem de comparação nas mesmas perguntas.
- **Página:** a frase veio da página canônica (exata, e a até 2).
- **Forma:** frases bem formadas, número de palavras, e quantas caem para a
  resposta de página.
- **Literalidade:** toda frase devolvida é subcadeia do trecho limpo (teste
  automático, não métrica).

A cobertura da referência é um substituto barato de "respondeu": mede se a
resposta fala das mesmas coisas que o gabarito, não se está certa. O arquivo
lado a lado (pergunta, referência, extrativa, LLM) fica em
`dados/exportacao/`, para o Leo julgar.

## Previsões, antes da medida

- **X1.** No corte 0,10, a cobertura mediana da referência da extrativa fica
  entre 0,25 e 0,60. A de página fica em 0 em todas.
- **X2.** A extrativa cobre menos que o LLM congelado: mediana da diferença
  (LLM menos extrativa) acima de zero. O LLM lê 4 trechos e reescreve; a
  extrativa lê 1 e copia.
- **X3.** Pelo menos 90% das respostas extrativas têm de 8 a 60 palavras.
- **X4.** No máximo 3 das 23 caem para a resposta de página.
- **X5.** No corte 0,275, as 8 respondidas têm frase extraída (0 quedas), porque
  passar do corte exige cobertura alta no primeiro trecho.
- **X6.** Roteamento, recusa, símbolo e página no dev ficam idênticos com a
  opção ligada (45/62, 14/14, 19/20): a conferência do registro continua
  dando todas as linhas iguais.

## Ameaças, declaradas antes

- 8 respostas no corte de produção é pouco; a leitura principal vem do 0,10,
  que não é a configuração padrão.
- Cobertura por palavras premia resposta longa. Por isso o limite de 320
  caracteres vale para a extrativa, e o número de palavras é relatado junto.
- As regras de limpeza foram escritas olhando trechos do dev (G031, G032, G044,
  G046, G056, vistos em 27/11). Não foram olhados trechos da reserva.
- Frase literal fora de contexto pode enganar ("Deixar o motor esfriar" sem o
  resto). O julgamento humano do lado a lado é o que decide isso.

## Resultado (27/11)

Quatro rodadas no dev. A primeira é a do plano; as três seguintes vieram de
**ler as oito respostas do corte de produção**, e não da métrica.

| Rodada | O que mudou | Corte 0,275: cobertura, quedas, palavras | Registro |
|---|---|---|---|
| 1 | o plano, como escrito | 0,417; 0/8; 8/8 | 2679 a 2688 |
| 2 | título de seção colado e coluna intercalada | 0,417; 0/8; 7/8 | 2699 a 2708 |
| 3 | ponto seguido de minúscula, hífen solto, número solto no fim, marca "Think Blue." | 0,417; 1/8; 6/7 | 2709 a 2718 |
| 4 | mínimo de 8 palavras (legenda de figura fica de fora) | 0,417; 1/8; 7/7 | 2719 a 2728 |

Na rodada 1, a do plano sem ajuste, o corte 0,10 deu cobertura 0,286, nenhuma
queda em 23 e mediana de LLM menos extrativa igual a 0 (linhas 2689 a 2698): por
ela, a X2 estaria refutada nos dois cortes.

Estado final, linhas 2719 a 2738:

| Métrica | Corte 0,275 | Corte 0,10 |
|---|---|---|
| Respondidas pelo manual | 8/24 | 23/24 |
| Caíram para a resposta de página | 1/8 | 1/23 |
| Cobertura mediana da referência: página, extrativa, LLM congelado | 0; 0,417; 0,400 (n 7) | 0; 0,250; 0,375 (n 21) |
| Pares com LLM: extrativa cobre menos, igual, mais | 2, 2, 2 de 6 | 10, 6, 4 de 20 |
| De 8 a 60 palavras | 7/7 | 22/22 |
| Frase da página canônica: exata, a até 2 | 6/7, 6/7 | 11/22, 15/22 |

Previsões:
- **X1 confirmada** (0,250 no corte 0,10, dentro de 0,25 a 0,60; página em 0).
- **X2 confirmada no 0,10 por pouco** (mediana de LLM menos extrativa 0,063) e
  **não no 0,275** (mediana 0, empate em 6 pares). O LLM cobre mais em metade
  dos pares e a extrativa em um quinto.
- **X3 confirmada** (7/7 e 22/22).
- **X4 confirmada** (1 queda em 23).
- **X5 refutada** (1 queda em 8: a G062, do ESS, cujo trecho mistura duas
  colunas e não deixa frase inteira).
- **X6 confirmada**: roteamento, recusa, símbolo e página do dev idênticos
  (45/62), e a conferência do registro deu 1407/1407 linhas iguais.

**O que a métrica não viu, e a leitura viu.** Na rodada 1 a cobertura já era
0,417 e três das oito respostas eram impróprias para a voz: título de seção
colado na frase (G044), duas colunas intercaladas (G062) e número de página no
meio (G059). A cobertura por palavras não distingue frase limpa de frase
quebrada. Depois das correções, lidas uma a uma: boas G044, G046, G056, G059 e
G064; verdadeiras mas ao lado da pergunta G031 e G032 (falam de calibrar e de
quando verificar, não de onde está a etiqueta); G062 cai para a página.

**Decisão:** a resposta extrativa vira o padrão sem LLM
(`RESPOSTA_SEM_LLM=pagina` volta ao de antes). Ela nunca inventa, porque só
copia, e na pior hipótese diz uma frase verdadeira que não é a resposta.

**O que ela não resolve:** a pergunta de "onde" e de "como" cuja resposta pede
juntar frases ou reescrever, e as 16 das 24 perguntas de manual que o corte de
0,275 recusa. Isso é trabalho do modelo de linguagem local.
