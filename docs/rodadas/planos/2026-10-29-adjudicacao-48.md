# Adjudicação das 48 da linha de base (29/10, escrito antes de qualquer resposta)

## Por que

A comparação central do trabalho (o LLM sem recuperação contra o sistema, as
24 perguntas de manual do dev, plano de 28/10) tem duas réguas e elas dão
conclusões **opostas** no número da manchete:

| régua | incorreta, linha de base | incorreta, sistema |
|---|---|---|
| juiz A (quatro desfechos) | 10 | 6 |
| Leo, cego, 48 embaralhadas | 3 | 6 |

Concordância Leo x juiz nas 48: 42%, kappa 0,086. Das 28 discordâncias, 17
decidem a manchete: exatamente uma das duas réguas diz `incorreta`. A maior
parte é o Leo dizendo `correta` e o juiz `incorreta` (11). O Leo já julgou
com as definições na tela, então a explicação do console (kappa 0,04 nas 62)
não vale aqui: a discordância é de leitura, e a manchete não pode ficar
dependendo de qual régua se escolhe.

## O que se faz

Uma adjudicação curta, pelo Leo, em `servidor/ferramentas/adjudicar-48.mjs`:

- **Quais itens.** As 17 decisivas mais 7 controles, sorteados com semente
  fixa entre as 20 em que Leo e juiz concordam. 24 itens, embaralhados.
- **Cego como antes.** Sem origem, sem a classe dada antes pelo Leo, sem a
  classe do juiz, e sem dizer quais são controle.
- **Pergunta objetiva para incorreta.** Primeiro: "a resposta afirma algo que
  a referência contradiz, ou que não vale para este carro?". Sim exige digitar
  o trecho da resposta que contradiz; sem trecho não aceita. A diferença para
  o primeiro julgamento é essa: `incorreta` deixa de ser impressão e passa a
  ter citação.
- **Sem contradição**, as mesmas opções de antes, sem incorreta: c responde o
  essencial, n certa mas falta parte, d encaminha sem responder, r diz que não
  sabe.

## Regra, fixada agora

1. A classe final das 17 decisivas é a da adjudicação. As outras 31 ficam com
   a classe do primeiro julgamento do Leo.
2. Os 7 controles **não mudam** a classe de ninguém. Servem só para medir a
   consistência do Leo consigo mesmo: quantos dos 7 saem com a mesma classe
   (incompleta colapsada em desvio, como na medida).
3. A medida da manchete passa a ser `medida-linha-de-base.mjs --avaliador
   leo-adjudicado`, e é ela que o texto do TCC reporta como régua humana. O
   juiz A fica como segunda régua, com a concordância ao lado.
4. Se 3 ou mais dos 7 controles mudarem de classe, a régua humana não é
   estável o bastante para decidir sozinha, e o TCC reporta as duas réguas
   lado a lado, sem eleger vencedor.

Nenhuma previsão de resultado: a adjudicação é instrumento, não hipótese.

## Resultado (29/10)

Adjudicação feita pelo Leo, 24 de 24
(`servidor/dados/julgamento/t1/leo-adjudicacao-48.json`).

- **Controles: 7 de 7 iguais ao primeiro julgamento.** A regra 4 não se
  aplica: a régua humana é estável e decide sozinha.
- Concordância Leo x juiz A nas 48 subiu de 42% para 46% (kappa de 0,086
  para 0,146): a citação obrigatória moveu algumas decisivas na direção do
  juiz, mas a maior parte da discordância ficou.

| régua | linha de base: correta | incorreta | sistema: correta | incorreta |
|---|---|---|---|---|
| juiz A (segunda régua) | 10 | 10 | 8 | 6 |
| Leo, primeiro julgamento | 19 | 3 | 18 | 6 |
| **Leo adjudicado (régua do TCC)** | **19** | **4** | **20** | **4** |

Pareado, na régua do TCC: incorreta 4 só na linha de base e 4 só no sistema,
nenhuma nas duas; correta 15 nas duas, 4 só na linha de base, 5 só no
sistema. **Nas 24 perguntas de manual do dev, a recuperação não reduziu os
erros do modelo**: o gpt-oss-20b respondendo de memória erra tanto quanto o
sistema com o manual, e acerta quase tanto. Os erros, porém, não são os
mesmos: nenhuma pergunta é errada pelos dois.

Leitura para o TCC: o ganho da recuperação nestas perguntas não está na taxa
de erro, e sim em **onde** se erra e em poder dizer de onde veio a resposta.
Das 19 que a linha de base acerta, o juiz A marca 11 do sistema como
fundamentadas no trecho. Com n = 24 e 4 contra 4, nada se distingue do
ruído; o que se pode afirmar é a ausência de vantagem medida, não a sua
negação. O texto não pode dizer que a recuperação "reduz alucinação" com
base nesta comparação.
