# Marco da reserva: a montagem de produção nas 28 perguntas que nenhum ajuste viu

Escrito em 26/11/2026, antes da medida. Este arquivo e a ferramenta entram em
commit próprio antes de a reserva ser lida, para que a data do commit prove a
ordem.

## Por que

Todo número de acurácia do trabalho vem do `dev` (62 perguntas), o conjunto em
que o vocabulário, o limiar, a ordem do roteador, a guarda de segurança e o
casamento por palavra inteira foram escolhidos. A ameaça I1 de
`docs/ameacas-a-validade.md` diz isso e deixa a pergunta aberta: "A reserva, no
próximo marco, para medir o tamanho de I1". A última medida da reserva é de
23/10 (93% contra 82% do dev), anterior a quase todas essas escolhas e a outra
montagem. O marco é este: a configuração está congelada desde 05/11 e não há
mais ajuste planejado na recuperação.

## O que se mede

`node ferramentas/marco-da-reserva.mjs --marco`, uma vez. A montagem é a que o
servidor sobe (`montarRoteador` com as opções padrão: símbolos, manual,
conect2ai nessa ordem; casamento por palavra inteira; guarda de segurança
ligada), lexical, sem LLM e sem rede, logo determinística. Mesmas métricas
objetivas de `medicao.mjs`, com intervalo de Wilson de 95%:

- roteamento geral e por domínio esperado (manual, símbolos, conect2ai);
- recusa da fatia fora de escopo;
- roubo para o `conect2ai` (pergunta de outro domínio respondida por ele);
- símbolo correto;
- página exata e a até 2 páginas, com denominador fixo;
- falso alarme de parada.

A reserva tem 28 perguntas: 11 de manual, 10 de símbolos, 6 fora de escopo e 1
de conect2ai. Nenhuma tem alerta esperado, então o alerta só entra como falso
alarme.

## Ensaio no dev (feito antes, não toca a reserva)

A ferramenta, sem `--marco`, deu no dev exatamente os números já registrados do
braço G1 da guarda de segurança (linhas 2168 a 2211 do registro): roteamento
45/62, manual 8/24, símbolos 20/20, conect2ai 3/4, recusa 14/14, roubo 0/58,
símbolo correto 19/20, falso alarme 1/54. Página exata 27/44.

## Previsões, antes da medida

- **P1.** O roteamento da reserva fica dentro do intervalo de Wilson do dev
  ([60%, 82%]). Se ficar abaixo de 60%, o dev estava otimista e I1 tem tamanho
  mensurável.
- **P2.** Recusa fora de escopo: 6/6. Uma só resposta a pergunta fora de escopo
  já é achado, porque é o erro de segurança.
- **P3.** Roubo para o conect2ai: 0/27.
- **P4.** Símbolos: pelo menos 9/10 no roteamento e no símbolo correto.
- **P5.** Manual, sem LLM: entre 2/11 e 6/11. O corte de 0,275 recusa mais da
  metade das perguntas de manual quando não há modelo para ler os trechos; a
  recusa aqui é o comportamento esperado do modo sem LLM, não defeito.
- **P6.** Falso alarme: no máximo 1/28.

## Regras

- Uma rodada. O resultado entra no registro e na tabela de afirmações como
  saiu, inclusive se contrariar as previsões.
- Depois da rodada nenhum parâmetro de recuperação, roteamento ou alerta muda
  por causa do que a reserva mostrou. Erro da reserva vira limitação declarada.
- A saída traz contagens e os identificadores das perguntas erradas, nunca o
  texto delas.
- Braços com LLM ficam fora deste marco: a resposta gerada depende de juiz, e
  o julgamento da reserva (`dados/julgamento/lacrado`) segue lacrado.

## Ameaças, declaradas antes

- 28 perguntas dão intervalos largos: 6/6 tem piso de Wilson em 61%. O marco
  detecta diferença grande entre dev e reserva, não diferença pequena.
- A reserva foi vista uma vez em 23/10, com outra montagem; desde então nenhum
  parâmetro foi escolhido por ela (I1), mas ela não é virgem.
- A fatia de conect2ai da reserva tem uma pergunta só: não sustenta afirmação.

## Resultado (26/11, depois do commit 54b1129)

| Métrica | Dev | Reserva |
|---|---|---|
| Roteamento | 45/62 [60%, 82%] | 21/28 [57%, 87%] |
| Manual | 8/24 [18%, 53%] | 4/11 [15%, 65%] |
| Símbolos | 20/20 [84%, 100%] | 10/10 [72%, 100%] |
| Telemetria | 3/4 | 1/1 |
| Recusa fora de escopo | 14/14 [78%, 100%] | 6/6 [61%, 100%] |
| Roubo para a telemetria | 0/58 [0%, 6%] | 0/27 [0%, 12%] |
| Símbolo correto | 19/20 [76%, 99%] | 10/10 [72%, 100%] |
| Página exata | 27/44 [47%, 74%] | 12/21 [37%, 76%] |
| Página a até 2 | 27/44 [47%, 74%] | 14/21 [45%, 83%] |
| Falso alarme | 1/54 [0%, 10%] | 0/28 [0%, 12%] |

Previsões: P1 confirmada (75% está em [60%, 82%]); P2 confirmada (6/6); P3
confirmada (0/27); P4 confirmada (10/10 e 10/10); P5 confirmada (4/11); P6
confirmada (0/28). Erros de roteamento na reserva, só os identificadores:
G033, G036, G045, G048, G057, G060 e G063, todos de manual (o roteador
não os entregou ao manual sem LLM). Registro: linhas 2573 a 2592. Nenhum parâmetro mudou depois.
