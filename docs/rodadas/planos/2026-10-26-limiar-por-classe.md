# Reescolha do limiar no dev, com custo declarado antes de medir

Registrado em 26/10/2026, antes de contar qualquer coisa por classe.

## Por que

O limiar 0,15 foi escolhido em 22/10 sobre as 90 perguntas, no mesmo commit da
partição dev e reserva (9525f9e). Na curva só do dev (`npm run curva`), com a
constante de massa em 7, o 0,15 não minimiza o custo para nenhum peso: o mínimo
fica em 0,10 com w de 1 a 3 e em 0,275 com w de 5 ou 10.

## Custo declarado

w = 10: responder pergunta fora de escopo custa dez vezes recusar pergunta
legítima. Recusar entrega "não sei, confira no manual"; responder errado entrega
instrução confiante e errada, e no caso de luz vermelha o motorista segue
dirigindo.

## Regra do ponto global

A constante de massa fica em 7 (só uma constante muda por vez). O limiar global
é o de menor custo com w = 10 na linha da constante 7 da curva do dev; em
empate, o menor limiar, que atende mais. Pela curva de 26/10 isso é 0,275.

## Hipótese por classe

O custo não é uniforme. A resposta cara é a que traz `alerta`: no manual, trecho
que casa o regex `PARADA`; nos símbolos, símbolo com `nao_prosseguir`. Hipótese:
limiar próprio para resposta com alerta (w = 10) e outro para o resto (w = 1).

## Regra de parada, antes de medir

A classe cara se mede assim, no dev: perguntas legítimas cujo gabarito aponta
símbolo com `nao_prosseguir` ou página canônica com trecho que casa `PARADA`,
mais perguntas fora de escopo cuja resposta, no limiar 0,05, traz `alerta`.

Se a classe cara tiver **menos de 10 perguntas, ou menos de 2 fora de escopo**,
a divisão não se sustenta: limiar por classe ajustado em poucos exemplos é
ajuste disfarçado. Nesse caso fica o ponto global, 0,275, aceitando ser
subótimo na classe barata. A hipótese por classe só se mede se a classe passar
dos dois mínimos.

## O que muda e como se reporta

Mudar o limiar muda os números publicados, inclusive 17/24 e 11/14. No texto:
"o ponto de operação foi reescolhido do dev depois de descoberto o vazamento,
com o critério de custo declarado antes". O ponto só fica validado medido na
reserva, em marco.

## Resultado (26/10/2026)

Contagem pela regra acima: a classe cara tem 13 perguntas legítimas (8 de
símbolo com `nao_prosseguir`: G004, G005, G006, G010, G011, G012, G019, G020; 5
de manual com página que casa `PARADA`: G034, G043, G049, G059, G062) e **1 fora
de escopo** (G066, que o manual responderia com alerta no limiar 0,05). Total 14,
acima do mínimo de 10, mas abaixo do mínimo de 2 fora de escopo. **A regra de
parada vale: fica o ponto global, 0,275.** A hipótese por classe não foi medida.

Ablação no novo ponto (`npm run ablacao`, dev, configuração completa):
roteamento 45/62, símbolos 20/20, manual 8/24, recusa 14/14, identificação
19/20, página fixa 26/42. No ponto anterior (0,15): 51/62, 20/20, 17/24, 11/14,
19/20, 32/42. O manual perde 9 de 24 e a recusa ganha 3 de 14, que é o que w =
10 pede. "Onde fica o macaco" passa a ser recusada.

## Perguntas novas para a classe com alerta (29/10, antes de qualquer medida)

A regra de parada barrou a hipótese por classe: só 1 pergunta fora de escopo
do dev caía na classe com alerta, e o mínimo é 2. Foram escritas 10 perguntas
fora de escopo que **soam** como alerta de veículo sem serem sobre este carro
(outro veículo, outro aparelho, trânsito, saúde), em
`servidor/dados/fora-de-escopo-alerta.csv`, no formato do gabarito.

- **Escritas antes de rodar qualquer coisa nelas**, e commitadas assim. O
  critério foi o sentido da pergunta, não as regras de alerta do código, que
  não foram consultadas para escrevê-las.
- **Ressalva de autoria:** foram escritas por quem conhece o sistema, e não
  por pessoa de fora. Vai declarado na metodologia.
- **Divisão por sorteio**, semente 20261029, com `embaralhar` de
  `ferramentas/julgamento.mjs`: as 5 primeiras da ordem sorteada vão para o
  dev (X001, X004, X007, X008, X010), as outras 5 para a reserva.
- **Arquivo à parte, de propósito.** O `gabarito.csv` não muda: as 62 do dev
  e as rodadas congeladas sobre elas continuam comparáveis. Só a medida da
  classe com alerta lê este arquivo, somado ao gabarito.

Se nenhuma das 5 do dev cair na classe com alerta, isso também é resultado:
o alerta não dispara em pergunta fora de escopo que só soa como alerta, e a
hipótese por classe perde o motivo.
