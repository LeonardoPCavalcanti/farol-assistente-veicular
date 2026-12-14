# Sensibilidade do McNemar: exato contra mid-p

**Data.** 05/11/2026, escrito antes de calcular. Reanálise do registro, sem
medida nova.

## Por quê

O plano de rigor (31/10) fixou o McNemar exato condicional. Fagerland, Lydersen
e Laake (2013, BMC Medical Research Methodology, DOI 10.1186/1471-2288-13-91)
mostram que esse teste é conservador demais e recomendam o mid-p, que mantém o
erro tipo I perto do nominal. Com 24 pares e poucos discordantes, um teste
conservador pode esconder uma diferença. O exato continua sendo o teste
pré-registrado; o mid-p entra só como análise de sensibilidade declarada, para
saber se alguma leitura do texto mudaria.

## Desenho

`servidor/ferramentas/mcnemar-mid-p.mjs` lê todas as linhas `_p_mcnemar` do
registro. Para cada uma, acha os discordantes (as linhas `_b` e `_c` do rigor,
ou `_discordantes` das ferramentas de ASR, gravadas na mesma rodada), recupera
o menor lado pelo p exato e calcula o mid-p: o p exato menos a probabilidade
binomial do próprio valor observado. Confere que o p exato recalculado bate
com o registrado. Marca como descritivo todo teste com mais de um par por
pergunta (os braços ruidosos do small, com 3 sorteios, e os agregados
`_todas`).

## Previsões

- **P1.** O mid-p recalculado nunca é maior que o exato, e o exato
  recalculado bate com o registro em todas as linhas.
- **P2.** Nenhum teste de um par por pergunta passa a ter p abaixo de 0,05
  com o mid-p. Ou seja, nenhuma conclusão "não significativa" do texto muda.
- **P3.** Entre os descritivos, no máximo 3 cruzam 0,05 de cima para baixo.

## Resultados (05/11/2026, registro linhas 2020 a 2023, commit 18dbaaa)

São 39 testes no registro: 23 de um par por pergunta e 16 descritivos.

- **P1, confirmada.** O p exato recalculado bateu com o registro em 39 de 39,
  e o mid-p nunca passou do exato.
- **P2, confirmada.** Nenhum dos 23 testes de um par por pergunta cruza 0,05
  com o mid-p. O menor p exato entre eles é 0,219 (cabine contra rosa no
  turbo, snr-5). Todas as leituras "sem diferença detectável" do texto
  continuam de pé.
- **P3, confirmada.** Só 1 dos 16 descritivos cruza 0,05:
  piper contra kokoro no turbo, agregado de todas as condições. Lá o exato dá
  0,064 e o mid-p 0,043 (b 7, c 17, linha 1545). Por ser agregado, ele segue
  descritivo.

**O que a reanálise ensina.** O teste não é o gargalo. Com 24 pares, o limite
são os poucos discordantes:

- se todos os discordantes caem de um lado só, o exato precisa de 6 deles
  para ficar abaixo de 0,05 (com 5, dá 0,0625);
- o mid-p chega lá com 5 (0,031).

Nos testes de um par por pergunta, 20 dos 23 tiveram 3 discordantes ou
menos. Com 3, nenhum dos dois testes chega a 0,05, seja qual for o lado. Os
três maiores foram estes:

- 5 contra 4 no atendimento conectado (linha 937), um empate;
- 1 contra 5 na cabine do turbo em snr-5 (linha 1885), com exato 0,219 e
  mid-p 0,125;
- 1 contra 3 no small piper contra piper-acento (linha 1493). "Não significativo" aqui quer dizer "o
desenho não teria como detectar". Não quer dizer "não há efeito", e o texto
deve dizer isso com essas palavras.

**Desvio declarado.** A ferramenta lê o próprio registro, que cresce. Por isso
ela não entra na conferência por hash. Rodá-la de novo dá os mesmos 39 testes
enquanto nenhum McNemar novo for gravado.
