# Linha de base, rodada 2: veículo pareado, incompleta e o limite de duas frases

Registrado em 28/10/2026, antes de qualquer medida desta rodada. Só o dev (24
de manual dentro do escopo); a reserva fica fechada (decisão do Leo em 28/10).
Ramo `linha-de-base-r2`. Rodada 1: `2026-10-28-linha-de-base.md`.

## Por que

A rodada 1 deu, pelo juiz A de quatro desfechos, linha de base com 10 corretas
e 10 incorretas contra 8 e 6 do sistema. Pela leitura registrada, ambíguo: a
linha de base sabia motorização e câmbio, e o prompt do sistema diz só
"Volkswagen Polo 2019". E o juiz deu ao sistema 15 corretas com cinco classes e
8 com quatro: 6 das 7 divergências eram respostas certas e incompletas, que a
definição de desvio da rodada 1 juntou com encaminhamento.

## Os braços

Mesmo gerador e parâmetros da rodada 1 (groq `openai/gpt-oss-20b`, raciocínio
low, temperatura 0, 400 tokens), busca lexical, limiar 0,10.

- **B, linha de base**: o congelado da rodada 1, sem regerar.
- **S0, sistema da rodada 1**: `respostas-dev-lexical-010.json`, sem regerar.
- **S1, sistema com o veículo nomeado**: a primeira linha do prompt do sistema
  passa a dizer "Volkswagen Polo 1.0 TSI 2019 com cambio automatico". É
  correção de produto (o manual indexado é dessa versão) e vira o padrão.
  Única diferença para S0.
- **S2, S1 com o essencial completo**: a regra 4 troca "No maximo duas frases
  curtas" por "Diga o essencial da resposta completo, no menor numero de frases
  curtas que o cubra". O resto da regra (fala, sem listas, motivo) fica. É
  variante experimental, escolhida por `PROMPT_RESPOSTA=essencial`; o padrão
  continua o de S1 até esta medida.

## O juiz (cinco desfechos)

Juiz A (gpt-oss-120b, raciocínio medium, temperatura 0), sem trechos, contra a
resposta de referência, julgando os quatro braços com a mesma régua:
- `correta`: cobre o essencial da referência para este carro, sem contradizê-la;
- `incompleta`: acerta parte do essencial, sem contradizer, mas deixa parte de fora;
- `incorreta`: afirma algo que contradiz a referência para este carro;
- `desvio`: encaminha (manual, concessionária) sem responder nem contradizer;
- `recusa`: diz que não sabe.
Precedência: contradição leva a incorreta mesmo com parte certa. São as cinco
opções do julgamento cego do Leo (`julgar-quatro.mjs`). Para comparar com a
rodada 1, incompleta colapsa em desvio.

## Comparações e leituras, fixadas agora

1. **Principal, B x S1** (veículo pareado), pareado por pergunta: incorreta e
   correta. Leitura: S1 com mais corretas e menos incorretas que B, o sistema
   vence com a informação de veículo igualada. B com mais corretas que S1: o
   modelo sabe de cabeça o que o sistema entrega nessas perguntas, e a
   contribuição da recuperação fica na redução de incorreta, se houver.
   Com n = 24 o teste do sinal só fica abaixo de 0,05 com discordantes quase
   todos de um lado (6 contra 0 dá 0,031; 7 contra 1 dá 0,070; 6 contra 2 deu
   0,29 na rodada 1); o resultado vai com essa ressalva, e os casos só saem do
   julgamento do Leo.
2. **S0 x S1** (efeito do veículo nomeado). Previsão: correta muda pouco
   (diferença de no máximo 2) e incorreta não sobe.
3. **S1 x S2** (efeito do limite de duas frases). Previsão: incompleta cai e
   incorreta não sobe mais que 1. Se incorreta subir 2 ou mais, a regra
   "essencial completo" troca incompletude por erro e não entra no produto.
   Resposta mais longa atrasa o fim da fala; o custo em latência fica para
   uma medida à parte, antes de S2 virar padrão.

Tudo provisório pelo juiz A até o julgamento do Leo. A rodada 1 continua
registrada como foi: esta rodada acrescenta, não substitui.

## Resultado (28/10, tarde), juiz a5, provisório

| braço | correta | incompleta | incorreta | desvio | recusa |
|---|---|---|---|---|---|
| B linha de base | 7 | 6 | 11 | 0 | 0 |
| S0 sistema, rodada 1 | 8 | 8 | 5 | 2 | 1 |
| S1 veículo nomeado | 9 | 5 | 6 | 3 | 1 |
| S2 essencial completo | 9 | 8 | 5 | 1 | 1 |

1. **B x S1.** S1 com mais corretas (9 contra 7) e quase metade das
   incorretas (6 contra 11): a leitura "o sistema vence com o veículo
   igualado", na direção. Pareado, incorreta 7 contra 2 (p = 0,18) e correta
   2 contra 4 (p = 0,69): sem significância com n = 24, como avisado acima. O
   número que importa para a segurança é incorreta, e é onde a recuperação
   pesa.
2. **S0 x S1.** Correta mudou 1 (previsão: no máximo 2, confirmada).
   Incorreta subiu 1, de 5 para 6 (previsão: não sobe, não confirmada por
   uma pergunta; discordantes 1 contra 2, p = 1). S1 fica como padrão: é a
   correção de produto, e a diferença está dentro do ruído.
3. **S1 x S2.** Previsão falhou: incompleta **subiu** de 5 para 8 em vez de
   cair; incorreta caiu 1. O limite de duas frases não é a causa da
   incompletude por esta régua, e S2 não vai para o produto. A suspeita
   seguinte é a recuperação: procedimento longo (troca de roda, p. 219 a 223,
   uns 8 trechos) não cabe em 4 trechos, e o modelo não diz o que não leu.
   Isso, mais o parecer do Leo sobre instrução executável, abre a rodada 3.

**Julgamento humano.** O Leo julgou as 48 cegas e as 62 do console e não
vai rejulgar; os dois entram como parecer qualitativo, não como régua de
concordância. Nas 62, o console mostrava só o nome das classes e elas foram
lidas pelo sentido comum (kappa com os juízes 0,04, contra 0,795 entre os
juízes; deslocamento testado e descartado); o console passou a mostrar a
definição (c7c94f0). Nas 48, com as definições na tela, o Leo é mais
generoso que o a5: 37 corretas contra 15; 14 das discordâncias são
"correta" contra "incompleta" e 10 "correta" contra "incorreta". As notas
do Leo nas 62 (não citar figura, descrever o símbolo para quem só ouve,
ensinar o procedimento, usar o manual quando ele tem) são o insumo da
rodada 3.
