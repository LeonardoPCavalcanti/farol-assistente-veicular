# Curva de operação da busca híbrida, com a regra de 26/10

**Data.** 04/11/2026, escrito antes de rodar a curva híbrida. Só o dev.
Nenhuma chamada de LLM.

## Por quê

O limiar de produção, 0,275, saiu da curva **lexical** do dev com a regra de
26/10 (`2026-10-26-limiar-por-classe.md`): w = 10, constante de massa 7, menor
custo, empate para o menor limiar. A busca híbrida usa o mesmo limiar, mas o
trecho que vence nela não é sempre o da lexical, e a confiança lê o primeiro
trecho. Na bancada de latência de 04/11, o híbrido no limiar 0,10 recusou 4 das
24 perguntas de manual (G031, G050, G052, G061), contra 1 da lexical (G052).
O híbrido nunca teve ponto de operação escolhido pela regra; quem liga
`EMB_PROVEDOR=local` hoje roda com um limiar escolhido para outra busca.

## Instrumento, antes da medida

- `npm run curva` passa a gravar no registro a linha da constante 7: manual
  roteado, recusa e custo com w = 10, por limiar.
- Com `--hibrido`, a curva soma no fim as buscas vetoriais que caíram para a
  lexical (`quedasDoVetorial`) e descarta a rodada se houver alguma. Antes ela
  conferia o vetorial só no começo. Teste reprova com o somador zerado.
- **Controle a seco** (registro desviado): a curva lexical do HEAD reproduz a
  de 26/10 no ponto atual, (7; 0,275): manual 8/24, recusa 14/14, custo 17,
  mínimo de w = 10 em 5 pontos, entre eles o atual.

## Regra de decisão, fixada agora

- **R1, ponto do híbrido.** O limiar de menor custo com w = 10 na linha da
  constante 7 da curva híbrida; em empate, o menor limiar.
- **R2, adoção.** O ponto R1 só vira ponto de operação da configuração
  híbrida se o custo dele for **estritamente menor** que o da lexical no ponto
  atual (17). Empate fica com a lexical, que não depende de servidor de
  embeddings (offline primeiro).
- **Se R2 passar:** um limiar próprio para quando o vetorial está ligado
  (`LIMIAR_CONFIANCA_HIBRIDO`), com o padrão lexical intocado. **Se R2
  falhar:** nada muda no código, e a documentação diz que o híbrido não deve
  rodar o roteamento sem LLM; o ganho dele é o top-5 que só o LLM lê (26/10).
- Qualquer ponto escolhido aqui é escolha do dev. Só vale medido na reserva,
  em marco, que não acontece neste plano.

## Previsões, escritas antes de medir

- **C1.** Nenhuma busca vetorial cai durante a grade (o servidor de
  embeddings sobe antes e é conferido).
- **C2.** Na linha da constante 7, o manual roteado do híbrido é menor ou
  igual ao da lexical em todo limiar a partir de 0,10.
- **C3.** Na mesma linha, a recusa do híbrido é igual à da lexical em todo
  limiar a partir de 0,15.
- **C4.** O ponto R1 do híbrido fica em 0,275 ou abaixo.
- **C5.** R2 falha: o menor custo do híbrido com w = 10 é 17 ou mais.
- **C6.** No ponto atual, (7; 0,275), o híbrido roteia 8/24 ou menos no
  manual e recusa 14/14.

## Resultados

Medido em 04/11/2026, 22h50, commit c136d1c com o registro modificado.
Lexical nas linhas 1595 a 1639, híbrido nas linhas 1640 a 1684 (ferramenta
`curva`), CSV em `dados/curva/`.

### Linha da constante 7 (manual roteado de 24 / recusa de 14)

| Limiar | 0,05 | 0,10 | 0,125 | 0,15 | 0,20 | 0,25 | **0,275** | 0,30 | 0,35 | 0,40 |
|---|---|---|---|---|---|---|---|---|---|---|
| Lexical | 24/3 | 23/10 | 20/10 | 17/11 | 14/11 | 10/13 | **8/14** | 7/14 | 4/14 | 2/14 |
| Híbrido | 22/4 | 20/10 | 17/10 | 16/11 | 13/11 | 9/13 | **7/14** | 6/14 | 3/14 | 2/14 |

Custo com w = 10 no ponto atual: 17 na lexical, 18 no híbrido. O mínimo do
híbrido na grade inteira também é 18, em 5 pontos, entre eles (7; 0,275).

### Previsões

- **C1, confirmada.** Zero quedas do vetorial em 24 buscas embutidas.
- **C2, confirmada.** O híbrido roteia menos ou igual no manual em todo
  limiar a partir de 0,10, e menos em todos até 0,35.
- **C3, confirmada.** A recusa é igual nos dois a partir de 0,15. Abaixo
  disso o híbrido recusa uma a mais (0,05 e 0,075).
- **C4, confirmada.** O ponto R1 do híbrido é 0,275, o mesmo da lexical.
- **C5, confirmada.** R2 falha: 18 contra 17. **Nada muda no código.**
- **C6, confirmada.** No ponto atual, híbrido 7/24 e 14/14.

### Leitura

1. **A diferença é quase sempre a mesma pergunta.** No ponto atual o híbrido
   perde só a G031 ("qual a pressao certa dos pneus do meu carro"): a
   confiança cai de 0,362 para 0,091, porque o trecho que vence na fusão não é
   o da lexical e cobre menos termos da pergunta. No limiar 0,10 somam-se a
   G050 (0,139 para 0,019) e a G061 (0,133 para 0,030), as duas sobre travar e
   destravar o carro. São as três recusas a mais da bancada de latência
   híbrida.
2. **Uma pergunta não é efeito.** No ponto atual o par discorda em 1 de 24
   (McNemar exato, p = 1). O que se pode afirmar é que o híbrido não melhora o
   roteamento sem LLM em ponto nenhum da curva, e não que piora.
3. **O que fica para o texto.** A confiança heurística lê o primeiro trecho,
   e no híbrido o primeiro trecho é escolhido por outra medida. Essa é a
   mesma tensão de 26/10, quando a confiança lia o escore da fusão: corrigida
   a escala, sobra a troca do vencedor. O híbrido continua valendo pelo top-5
   que o LLM lê (80% contra 76% em 22/10), não pelo roteamento.

### O que muda

Nenhuma constante. O comentário do limiar em `config.js` passa a dizer que
0,275 foi escolhido na lexical e que, pela curva de 04/11, o híbrido no
mesmo ponto roteia 7/24, uma pergunta a menos.
