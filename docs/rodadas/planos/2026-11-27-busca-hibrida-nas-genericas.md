# Busca híbrida nas perguntas genéricas

Escrito em 27/11/2026, antes da medida.

## Por que

A leitura das respostas dos modelos locais (`2026-11-27-modelo-local-maior.md`)
mostrou que os erros que se repetem em todos os modelos vêm da busca: no limiar
0,10 ela entrega trecho de outro assunto (S04, S07, S12, S13) e o modelo
responde com ele. O servidor tem uma busca híbrida, lexical mais vetores do
`multilingual-e5-small`, com fusão por rank. No dev ela empatou com a lexical
(7 de 24 contra 8 de 24 no ponto de operação) e por isso nunca virou padrão.
Nunca foi medida em perguntas de assunto novo, que é onde o vocabulário escrito
à mão não ajuda a lexical.

## O que se mede

`node ferramentas/sondas-genericas-busca.mjs`, sem LLM. Para cada pergunta de
manual das sondas, os quatro trechos que o domínio do manual recupera
(`recuperar(pergunta, 4)`), sem limiar nenhum. A pergunta conta como acerto
quando a página de um trecho está entre as páginas da referência
(`servidor/dados/sondas/genericas-referencia.csv`, coluna `paginas`):

- **no primeiro trecho**;
- **entre os quatro trechos**.

A S22 fica de fora, porque a referência diz que o manual não responde: sobram
31 perguntas. Dois braços: lexical (padrão) e híbrido (`EMB_PROVEDOR=local`,
servidor de embeddings local de pé, vetores de `dados/vetores.json`).

A página da referência é critério mais estreito que a janela da seção usada no
diagnóstico de 27/11 (17 e 27 de 32): os números não são comparáveis com
aqueles.

## Previsões, antes da medida

- **H1.** Lexical: página da referência entre os quatro trechos em 18 a 25 das
  31 perguntas.
- **H2.** Híbrido acerta, entre os quatro, pelo menos 2 perguntas a mais que o
  lexical.
- **H3.** Híbrido acerta no primeiro trecho pelo menos tantas quanto o lexical.
- **H4.** Das quatro perguntas de trecho de outro assunto (S04, S07, S12,
  S13), o híbrido traz a página da referência entre os quatro em pelo menos 2
  nas quais o lexical não traz.
- **H5.** Nenhuma busca vetorial cai para a lexical durante a medida.

## Regra de decisão, fixada antes

Se o híbrido acertar entre os quatro pelo menos 3 perguntas a mais que o
lexical, sem perder no primeiro trecho, roda-se uma segunda fase: o
`qwen2.5:3b-instruct` lendo os trechos do híbrido nas 40 sondas, no limiar
0,10, com a mesma leitura contra a referência, para ver se as erradas caem.
Abaixo disso, o resultado negativo vai para o texto e a busca não muda.

O padrão do servidor não muda nesta rodada em nenhum caso: híbrido como padrão
exigiria medir também o dev e a recusa, o que é outro plano.

## Ameaças, declaradas antes

- As sondas já foram lidas várias vezes; a referência foi escrita por quem
  buscou no mesmo índice, o que favorece páginas que a busca por palavra acha.
- Uma pergunta pode ter resposta em página que a referência não listou: o
  critério subestima os dois braços, não necessariamente por igual.
- 31 perguntas, duas por seção.
- A confiança, que decide a recusa, não é medida aqui.

## Resultado (27/11)

**Busca, 31 perguntas** (linhas 2947 a 2950):

| Braço | Referência no primeiro trecho | Referência entre os quatro |
|---|---|---|
| Lexical | 14/31 [29%, 62%] | 23/31 [57%, 86%] |
| Híbrido | 19/31 [44%, 76%] | 27/31 [71%, 95%] |

O híbrido recupera S01, S15, S25 e S28, que o lexical perdia, e não perde
nenhuma. Continuam fora nos dois: S04, S09, S16 e S31. Nenhuma busca vetorial
caiu para a lexical.

**Previsões.** H1 confirmada (23). H2 confirmada (4 a mais). H3 confirmada (19
contra 14). **H4 refutada, e a premissa estava errada**: nas perguntas S07, S12
e S13 o lexical já trazia a página da referência entre os quatro trechos, e na
S04 nenhum dos dois traz. O erro dos modelos nessas perguntas não era só da
busca. H5 confirmada.

**Segunda fase, pela regra** (4 a mais entre os quatro, sem perda no primeiro):
`qwen2.5:3b-instruct` com a busca híbrida, limiar 0,10, braço M3qH (linhas 2951
a 2957), lido contra a referência (linhas 2958 a 2961).

| Braço | Respondidas | Página na seção | Certas | Parciais | Erradas | Fora de escopo recusadas |
|---|---|---|---|---|---|---|
| M3q, lexical | 19 | 12 de 19 | 9 | 5 | 5 | 8 de 8 |
| M3qH, híbrido | 17 | 14 de 17 | 9 | 3 | 5 | 8 de 8 |

**A busca melhorou e as respostas não.** As mesmas 9 certas e 5 erradas. Com o
híbrido a S12 deixa de ser respondida errada e passa a ser recusada, e a S02
passa de parcial a certa; em troca, a S20 passa de parcial a errada (o modelo
nega o que a página 142, entregue a ele, permite) e a S24 troca 1.580 kg por
150 kg, com a página 150 em primeiro lugar. S04, S07 e S13 continuam erradas.

**O que isso corrige.** A rodada anterior concluiu que o limite estava na
busca e na extração, e não no modelo. Está incompleto: com a página certa na
mão, o modelo de 3 bilhões ainda erra S13, S20 e S24. Os três limites somam-se:
a busca (4 perguntas sem a página entre os quatro), o texto extraído (o "45"
deslocado na S24) e a leitura do modelo. Trocar só a busca não reduz as
erradas.

**Decisão.** A busca não muda. O híbrido continua opcional
(`EMB_PROVEDOR=local`), agora com medida a favor na recuperação em perguntas
novas. O modo sem rede continua na resposta extrativa.

**Limites.** Os mesmos da leitura anterior: um leitor, não cego, que já conhecia
as respostas do braço lexical. A fronteira entre certa e parcial é de
julgamento.
