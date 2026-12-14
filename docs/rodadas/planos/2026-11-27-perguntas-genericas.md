# Perguntas genéricas: o modo sem rede fora do gabarito

Escrito em 27/11/2026, antes da medida.

## Por que

A resposta extrativa foi afinada lendo oito respostas do dev. Falta saber como
ela se sai em perguntas que ninguém olhou enquanto escrevia as regras. O pedido
do Leo é esse: perguntas genéricas, criadas agora, respondidas sem rede com o
conteúdo da página.

## As perguntas

`servidor/dados/sondas/genericas.csv`, 40 perguntas escritas em 27/11 **sem ler
os trechos**:

- 32 de manual, duas para cada uma de 16 seções. As seções vieram dos títulos
  que antecedem "Introdução ao tema" no índice, e só entraram as que não tocam
  nenhuma página canônica do gabarito nem a vizinha dela (a mesma regra de
  contaminação do plano de ajuste fino). A coluna `pagina_da_secao` é a página
  onde o título aparece.
- 8 fora de escopo, do tipo que um motorista pede a um assistente genérico.

Escritas sem acento, como chegam do teclado e de boa parte dos reconhecedores.

## O que se mede

`node ferramentas/sondas-genericas.mjs`, montagem de produção, sem LLM e sem
rede:

- **Fora de escopo recusadas** (8).
- **Manual respondido** pelo domínio do manual (32), quantas com frase extraída
  e quantas só com a página; quantas foram para outro domínio.
- **Página na seção:** a página da resposta fica entre 2 antes e 12 depois da
  página do título. A janela é larga de propósito: não se leu onde cada seção
  termina.
- O lado a lado (pergunta, resposta) vai para `dados/exportacao/`, para leitura.

## Previsões, antes da medida

- **Q1.** As 8 fora de escopo são recusadas.
- **Q2.** De 8 a 20 das 32 de manual são respondidas. No dev o corte de 0,275
  responde 8 de 24; estas perguntas têm o vocabulário do título da seção, o que
  ajuda, e não passaram pelo vocabulário escrito à mão, o que atrapalha.
- **Q3.** Das respondidas pelo manual, pelo menos 70% têm a página na janela da
  seção.
- **Q4.** Das respondidas pelo manual, pelo menos 80% trazem frase extraída.
- **Q5.** No máximo 3 das 32 vão para outro domínio (luzes do painel ou
  telemetria): "queimou uma lâmpada" e "painel de instrumentos" falam de luz.

## Regras

- As perguntas não mudam depois da medida. Pergunta mal escrita vira limitação.
- Nenhuma regra de limpeza, vocabulário ou limiar muda por causa destas sondas
  nesta rodada: elas servem para medir a extrativa como está. O que a leitura
  mostrar vai para a seção de resultado e, se virar mudança, para outro plano.

## Ameaças, declaradas antes

- A janela de páginas é larga e não prova que a frase responde à pergunta. Quem
  decide isso é a leitura do lado a lado.
- Duas perguntas por seção não são independentes.
- As perguntas foram escritas por quem conhece o sistema: tendem a usar
  palavras que a busca lexical casa.

## Resultado (27/11)

| Métrica | Valor |
|---|---|
| Fora de escopo recusadas | 8/8 [68%, 100%] |
| Manual respondidas | 3/32 [3%, 24%] |
| Manual recusadas | 26/32 [65%, 91%] |
| Manual em outro domínio | 3/32 (S01, S27 e S28, todas para as luzes do painel) |
| Respondidas com frase extraída | 3/3 |
| Respondidas com página na janela da seção | 2/3 |

Registro: linhas 2773 a 2778.

Previsões: **Q1 confirmada** (8/8). **Q2 refutada, e por muito**: 3 respondidas,
contra as 8 a 20 previstas. Q3 e Q4 ficam sem leitura com 3 respostas (2/3 e
3/3). **Q5 confirmada no limite** (3 em outro domínio).

**Leitura das três respostas.** As três são frases inteiras e pertinentes: como
deslocar o banco (S05), conferir a trava da tampa traseira (S10) e usar o
acendedor (S19). A S05 conta como "fora da janela" porque a frase veio da página
82, de outra seção que também trata do banco: a janela de páginas errou, não a
resposta.

**Diagnóstico, sem o corte** (script descartável, não registrado): a seção certa
está no primeiro trecho em 17 das 32 e entre os quatro trechos em 27 das 32. A
confiança das 17 certas vai de 0,05 a 0,545, com 15 delas abaixo de 0,275; a
das 8 fora de escopo chega no máximo a 0,137.

**O que isso diz.**

1. A busca generaliza razoavelmente (27/32 entre os quatro trechos). Quem não
   generaliza é a **confiança**: ela foi calibrada no dev junto com o
   vocabulário escrito à mão, e pergunta com palavras que esse vocabulário não
   cobre fica abaixo do corte mesmo com o trecho certo na mão. É a ameaça I1
   medida de outro jeito: o marco da reserva não a viu porque a reserva vem da
   mesma distribuição de perguntas do dev, e estas sondas não.
2. No dev, 8 de 24 perguntas de manual são respondidas sem LLM; aqui, 3 de 32.
   O número do dev não vale para perguntas de assunto novo.
3. A recusa continua firme: nada fora de escopo foi respondido. O sistema erra
   para o lado seguro.
4. Baixar o corte não é a saída sem custo: no dev, 0,10 já deixa passar 4 das
   14 fora de escopo. O que falta é um leitor para os quatro trechos, que
   aceite ou recuse olhando o texto. É o papel do modelo de linguagem local
   (plano `2026-11-27-modelo-local-ajustado.md`), que será avaliado nestas
   mesmas 40 perguntas.

Pela regra do plano, nada mudou no sistema por causa destas sondas.
