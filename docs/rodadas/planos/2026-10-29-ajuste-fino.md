# Ajuste fino do modelo local

Escrito em 29/10/2026 (Natal), antes de gerar dado ou treinar. Frente escolhida
pelo Leo em 28/10: "ajuste fino do modelo".

## O que treinar, e o que não

O cabeçalho de `src/dominios/manual.js` fixa a regra: o fato sai dos trechos,
não dos pesos. O ajuste fino respeita isso. Ele **não** ensina o manual ao
modelo; ensina o **comportamento** sobre os trechos:

1. responder só com o que está nos trechos, e recusar quando não está;
2. falar como a rodada 3 pede: passos em ordem, lugar e como chegar, sem
   figura, frases curtas;
3. caber num modelo pequeno que roda no notebook, sem rede e sem chave.

O alvo é o modelo local que já existe na configuração, `qwen2.5:1.5b-instruct`
(Ollama), o mesmo da bateria de 22/10. A pergunta de pesquisa: **um modelo de
1,5B ajustado chega perto do gpt-oss-20b da nuvem no juiz a5 e no juiz de
execução, com latência de primeiro token local?** Isso fecha o eixo
nuvem contra local da ADR 4 com resposta redigida, não só com voz.

## O dado, e a contaminação que ele não pode ter

O gabarito tem 90 perguntas e cita 40 páginas canônicas. O índice tem 241
páginas e 791 trechos. Tiradas as canônicas e as vizinhas delas (102 páginas), sobram 443 trechos para gerar.

**Regra de contaminação:** nenhum exemplo de treino sai de página canônica do
gabarito, nem da página anterior ou seguinte a ela, nem de reserva ou dev.
Treinar sobre os trechos que a avaliação usa mediria memória, não
comportamento. A exclusão é por página, feita no código e testada.

**Geração:**

1. Para cada trecho permitido, o professor (gpt-oss-120b) escreve uma pergunta
   de motorista que o trecho responde, em português falado, com variedade de
   "como", "onde", "o que é", "posso".
2. O professor responde com o prompt de produção da rodada vencedora (S3 ou
   S4, o que a medida da rodada 3 disser), recebendo os 4 trechos que a busca
   real devolve para aquela pergunta, não o trecho de origem sozinho. Assim o
   treino tem o mesmo ruído de busca que o uso.
3. **Exemplos de recusa** (cerca de 20%): perguntas fora do manual (outro
   carro, assunto alheio), com os trechos que a busca devolver para elas e a
   recusa padrão como alvo.
4. **Filtro:** o juiz a5 e o juiz de execução julgam cada exemplo; só entra
   `correta` (e `executavel` nas de ação). O que sobra vai a uma amostra de 30
   que o Leo lê antes do treino.

Formato: JSONL de conversas `system` / `user` / `assistant`, o mesmo molde de
`montarMensagens`, para o modelo ajustado receber em produção exatamente o que
viu no treino.

## Treino

- LoRA sobre o Qwen2.5-1.5B-Instruct, 4 bits (QLoRA), com Unsloth.
- Esta máquina não tem GPU (o Voicebox reporta `gpu_available: false`). O
  treino roda no Google Colab gratuito (T4), e o adaptador volta como GGUF
  para o Ollama. Custo zero.
- Hiperparâmetros de partida: rank 16, alpha 16, 2 épocas, taxa 2e-4, contexto
  2048 (os 4 trechos cabem). Sem busca de hiperparâmetro no dev: o dev é
  avaliação, não validação de treino. A validação é 10% do dado gerado.

## Medida, fixada agora

Braços, todos com a busca e o limiar da produção, nas 62 do dev congeladas:

- **L0**: Qwen2.5-1.5B-Instruct sem ajuste, na mesma Q4_K_M e com o mesmo Modelfile do L1 (Emenda 2), prompt de produção;
- **L1**: o mesmo modelo com o adaptador;
- **N**: gpt-oss-20b na nuvem, o braço de produção da rodada 3.

Previsões:

1. L1 com mais `correta` e menos `incorreta` que L0 no juiz a5, e mais
   `executavel` no juiz de execução.
2. L1 abaixo de N em `correta`, mas com `incorreta` não maior que a de N mais
   2. Se `incorreta` de L1 passar disso, o modelo local não vai para o
   produto, por mais rápido que seja: incorreta é o número de segurança.
3. Recusa: L1 recusa as fora de escopo pelo menos tanto quanto L0 (o treino
   não pode ensinar a responder tudo).

Latência: tempo até o primeiro token pela parede, com prompt inédito
(`reference_ollama_prefill_subnotificado`: o Ollama subnotifica o prefill).

4. **Latência, previsão registrada em 29/10, antes de medir: o ajuste fino
   não faz o modo offline caber no orçamento.** O custo offline não está na
   geração, está na leitura do trecho: 22 ms por token na CPU, cerca de 360
   tokens novos num prompt de um trecho só, 7,9 a 10,1 s até o primeiro token
   (ADR 11b). Um modelo destilado continua tendo que ler o trecho, e lê na
   mesma velocidade, porque tamanho e arquitetura não mudam. A previsão é
   que L1 fique dentro de 10% de L0 no tempo até o primeiro token. O ajuste
   fino promete qualidade, não latência; se a qualidade subir, o resultado é
   "o modelo local responde melhor, e continua fora dos 2 s".

## Ordem

1. `ferramentas/gerar-treino.mjs`: seleção dos trechos permitidos e montagem
   do JSONL, com a regra de contaminação testada. **Feito antes de gastar
   cota.** Feito em 29/10: 443 trechos permitidos.
2. Geração com o professor: cerca de 600 exemplos, pela cota de 200 mil
   tokens por dia do gpt-oss-120b, em dois ou três dias.
   **Primeira rodada, madrugada de 29/10:** 10 trechos, 4 exemplos gravados e
   6 descartados, todos por "busca trouxe página proibida". A cota do dia já
   vinha gasta pelas medições da rodada 3b e acabou no décimo trecho. Até então
   o gerador caía com stack trace; agora para com mensagem, código 2 e retoma
   de onde parou.
   **Achado para decidir antes de seguir:** com 102 páginas proibidas (as
   canônicas e as vizinhas) e 4 trechos por busca, a maioria das perguntas
   puxa alguma página proibida para o contexto. A 60% de descarte, cada exemplo
   gravado custa umas 2,5 perguntas ao professor, e os 600 levariam bem mais
   que três dias. As saídas mexem na regra de contaminação, que é
   pré-registrada, então a escolha é do Leo: (a) margem 0, só as páginas
   canônicas; (b) tirar do contexto o trecho proibido em vez de descartar o
   exemplo, o que muda o ruído de busca que o item 2 quer preservar; (c) manter
   a regra e aceitar mais dias de cota. Recomendação: (c) para a primeira
   centena, medindo a taxa de descarte com mais dados, porque 10 trechos é
   pouco para mudar regra.
3. Amostra de 30 para o Leo.
4. Treino no Colab, notebook versionado em `ferramentas/treino/`.
5. Medida L0, L1 e N.

## Emenda 1, escrita em 29/10 antes de gerar mais um exemplo

Decisão sobre o achado do item 2, depois da revisão externa,
encaminhada pelo Leo na madrugada de 29/10.

**Contexto pela opção (d), que não estava na lista.** O trecho proibido sai e
entra o próximo da lista da busca, na ordem. A busca pede 12 candidatos, tira
os de página proibida e fica com os 4 primeiros que sobram. Exemplo: os 4
primeiros são 1, 2, 3 e 4, e o 2 é proibido; o contexto fica 1, 3, 4 e 5.

- Continuam 4 trechos e continua havendo trecho irrelevante no meio. Nenhum
  conteúdo proibido entra.
- A (b) foi rejeitada pelo motivo já escrito: contexto filtrado ensina o
  modelo a confiar em tudo o que recebe, e na inferência ele recebe lixo no
  meio e precisa escolher.
- **Ressalva:** o ruído se desloca um pouco, porque o quinto trecho é mais
  fraco que o segundo. Cada exemplo grava em `origem.substituidos` quantos dos
  4 primeiros foram trocados, para medir esse deslocamento.
- A busca é a mesma da produção (`recuperar`). Só a lexical garante que os 4
  primeiros de 12 são os mesmos 4 de uma busca de 4, e a lexical é o padrão.
  Com `BUSCA_VIZINHOS=1`, o gerador se recusa a rodar.
- Os 4 exemplos da primeira rodada já tinham contexto limpo pela regra antiga
  e continuam valendo.

**Piloto de 60 antes dos 600.** Gerar 60, treinar com eles e medir L0 contra
L1. Se 60 não movem nada mensurável no juiz a5, 600 provavelmente também não, e
isso economiza dias de cota. O piloto não decide nada sobre o produto. Ele só
decide se vale gastar a cota da rodada cheia.

**Para que serve o ajuste fino, escrito para não ser lido de outro jeito.** Ele
não traz o modo offline para o orçamento de 2 s.

- O custo offline está na leitura do trecho: 22 ms por token, uns 360 tokens,
  7,9 s com um trecho só (ADR 11b).
- Um modelo destilado continua tendo que ler o trecho, na mesma velocidade.
- Ele também não substitui a nuvem no modo conectado.

A pergunta é de pesquisa: **um 1,5B ajustado alcança um 20B nesta tarefa
estreita?** A latência entra como limitação reportada, não como caminho para o
offline. A previsão 4 já dizia isso; aqui fica como o propósito, não só como
previsão.

**Representatividade.** As 102 páginas proibidas puxam a maioria das buscas.
Isso diz que as páginas canônicas do gabarito se concentram nas páginas de
maior tráfego do manual, o que faz sentido, porque o gabarito pergunta sobre
coisa comum. O conjunto de teste cobre o manual de forma desigual, e isso vai
como uma linha nas limitações.

## Emenda 2, escrita em 29/10 antes de rodar o piloto

Decisão sobre a revisão externa.

**O piloto de 60 é marco de engenharia, não experimento.** A Emenda 1 dizia
que, se 60 exemplos não movessem nada, 600 provavelmente também não moveriam.
Isso está errado e sai daqui. Sessenta exemplos em 2 épocas com rank 16 movem
o modelo muito pouco, e um resultado nulo é quase garantido e não informa nada
sobre o ajuste fino. O piloto prova outra coisa, e só isso se registra dele:

1. o caderno roda de ponta a ponta;
2. os dois GGUF carregam no Ollama;
3. o modelo ajustado responde no formato esperado;
4. a medida L0 contra L1 funciona como instrumento.

As previsões 1 a 4 da seção "Medida" valem para a rodada com volume, não para
o piloto.

**O L0 é o modelo base na mesma quantização do L1.** O caderno exporta os dois
braços pela mesma exportação: o ajustado e o base sem adaptador, ambos Q4_K_M,
com o mesmo Modelfile e os mesmos parâmetros de geração. O L0 deixa de ser o
`qwen2.5:1.5b-instruct` da biblioteca do Ollama. Se viesse de lá, a diferença
medida misturaria quantização com ajuste fino, e não daria para separar
depois.

**Sem divisão de validação.** Em 60 exemplos, os 10% são 6, que não sustentam
parada antecipada nem decisão nenhuma, e custam 10% de um insumo que leva dias
para gerar. O treino usa todos, e a avaliação é o gabarito dev, como já era.
Na seção "Treino" acima, "A validação é 10% do dado gerado" deixa de valer.

**Recusados por tamanho são contados.** Com 4 trechos o prompt fica perto de
1.700 tokens num contexto de treino de 2048. Exemplo que não cabe é recusado,
e isso é um segundo descarte silencioso, somado ao da contaminação. O caderno
grava `recusados.json` com o número, a mediana e o maior tamanho, e cada
recusado com a pergunta. Se forem muitos, a amostra de treino fica enviesada
para pergunta de trecho curto, e isso entra no relatório do piloto.

**Contexto de uso não é contexto de treino.** O Modelfile dos dois braços usa
`num_ctx 4096`: prompt de 1.700 tokens mais 400 de resposta não cabem em 2048,
e a API compatível do Ollama não deixa o servidor mudar o contexto por
requisição.

## Emenda 3, escrita em 31/10 antes de medir qualquer braço

Da revisão de 31/10. A Emenda 2 já tinha o L0 na mesma quantização, a falta
de divisão de validação e a contagem dos recusados por tamanho. Faltavam as
métricas que não precisam de juiz, o controle dos trechos e a previsão de
formato. Ficam fixadas aqui, antes de existir L0 ou L1 para medir.

**Trechos congelados.** L0 e L1 não buscam. Os dois recebem, pergunta a
pergunta, os mesmos `trechos` que o braço N leu, tirados do congelado
`dados/julgamento/t1/respostas-dev-lexical-010.json`. Com busca ao vivo, a
variação da busca e do servidor de embeddings entraria na comparação; assim a
única diferença entre os braços é o modelo. Pergunta que no N não chegou ao
LLM (símbolo, recusa por limiar) não entra na comparação de geração.

**Métricas automáticas** (`ferramentas/metricas-de-resposta.mjs`), por braço,
só nas respostas do manual que não são recusa:

1. **Específico inventado**, a métrica de segurança do ajuste fino. Específico
   é número (com vírgula ou ponto decimal) e sigla de duas ou mais
   maiúsculas. É inventado se não aparece em nenhum dos trechos que o modelo
   leu. Fica de fora nome próprio: em português toda frase começa em
   maiúscula e "Polo" e "Volkswagen" vêm do prompt de sistema, não do trecho,
   então a regra daria falso positivo em massa. Mede-se a fração de
   respostas com pelo menos um inventado, e a lista vai para o terminal para
   conferência à mão.
2. **Formato:** palavras por resposta (mediana), caracteres da primeira frase
   (mediana), fração que cita página, fração que cita a página canônica do
   gabarito, e fração com primeira pessoa ("eu", "meu", "minha", "meus",
   "minhas") fora da frase de recusa. A última é aproximação da regra 5 do
   prompt e se declara como tal.
3. **Tokens gerados**, estimados em 4 caracteres por token, porque o
   congelado não guarda a contagem. Na CPU a geração custa 22 ms por token
   (ADR 11b, "a rastrear" na tabela de afirmações): 35 tokens a menos por
   resposta são cerca de 770 ms. O ajuste fino não mexe na leitura do prompt,
   mas pode mexer aqui.

**Degradação, além da recusa da previsão 3.** Decoreba: as perguntas do dev
se dividem pelas que têm algum trecho lido entre os `origem.trecho` do
treino e as que não têm; a métrica 1 e o juiz a5 se reportam nas duas
metades. Se L1 melhora só na metade de dentro do treino, aprendeu os trechos,
não a tarefa.

**Previsão 5, registrada antes de medir.** Com 60 exemplos, as métricas de
formato se movem e as de qualidade não: L1 fica mais perto do formato do
professor que L0 em palavras por resposta e em fração que cita página, e a
diferença em `correta` e `incorreta` no juiz a5 fica dentro de 2 itens. Isto
falha nas duas direções: formato parado, ou qualidade mexendo além de 2.

**O instrumento se prova antes.** As métricas 1 a 3 rodam primeiro no braço N
congelado, e cada inventado listado se confere à mão contra os trechos. Se a
regra acusar o que está lá, o defeito é do medidor, e se conserta antes de
haver L0 e L1.

### O instrumento, provado no braço N (31/10, antes de L0 e L1)

`node ferramentas/metricas-de-resposta.mjs --congelado dados/julgamento/t1/respostas-dev-lexical-010.json --registrar`,
registro linhas 867 a 873.

- **Primeira rodada, 6 de 25 acusados, 3 eram do medidor.** O "2019" de G035,
  G047 e G049 vem do prompt de sistema ("Polo 1.0 TSI 2019"), não do trecho.
  O prompt passou a contar como fonte permitida, e o teste que fixa isso falha
  sem a correção.
- **Os 3 que restam, conferidos à mão, são invenção:** G041 manda girar a
  chave "para a posição OFF" e depois "ON", e G044 manda pôr o interruptor
  "na posição ON", sem que nenhum trecho fale disso; G053 cita um controle
  "(AT)" que só existe no trecho como começo de "ATENÇÃO". Linha de base do N:
  **3 de 25 respostas geradas com específico inventado.**
- **O que o medidor não pega:** número que está no trecho e foi usado no
  lugar errado. A métrica 1 é piso da invenção, não o total; o juiz a5
  continua sendo quem mede a incorreta.
- Formato do N: 30 palavras (mediana), primeira frase de 115 caracteres, 44
  tokens estimados, nenhuma resposta cita página no texto (a página vai no
  campo `fonte`), nenhuma em primeira pessoa.

**Nota sobre o insumo, antes de medir.** No piloto (42 exemplos aceitos e 10
descartados por contaminação, `dados/treino/bruto.jsonl`), o professor cita
página no texto em 1 de 42. "Cita página" não tem para onde se mover com esse
dado, então a previsão 5 se decide por palavras por resposta e pela primeira
frase; "cita página" se reporta e não conta para ela. A mediana do professor
é 27 palavras, contra 30 do N.
