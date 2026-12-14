# Rodada acadêmica de 31/10/2026

Continuação da madrugada (`2026-10-31-madrugada.md`), com o pedido de
aprofundar a estrutura acadêmica do TCC: rigor estatístico, reprodutibilidade,
ruído no segundo domínio, ameaças à validade e o mapa do trabalho. Cada
frente teve plano e previsões commitados antes da medida; as previsões que
falharam estão escritas como falhas.

## Placar das previsões

| Frente | Previsões | Confirmadas | Falharam |
|---|---|---|---|
| Rigor estatístico (E1 a E5) | 5 | 4 | E2: o executável pede 57 pares, não mais de 100 |
| Conferência das afirmações (R1 a R3) | 3 | 3 | nenhuma |
| Segundo domínio sob ruído (N1 a N4) | 4 | 3 | N2: 1 roubo em 928, por `conducao` |
| Latência pela ferramenta do repositório (L1 a L4) | 4 | 4 | nenhuma |

## 1. Rigor estatístico

- Wilson 95% em toda proporção firme da tabela, e McNemar exato nos pares.
- **Rodada 4:** nenhuma das três diferenças é significativa (p de 0,25 a
  0,50). E a leitura mudou: não é melhora, é **troca**. S5 tem menos
  conclusão falsa e menos incorreta, S3C tem mais executável. A primeira
  versão do parágrafo dizia que as três apontavam para o mesmo braço; foi
  corrigida num commit próprio.
- **Lexical contra híbrido no modo conectado:** p = 1,0 nos dois, mas o
  atendimento discorda em 9 das 24 perguntas. Os dois acertam perguntas
  diferentes; o teto de um oráculo seria 16/24 (hipótese, não resultado).
- **Zero não é zero:** com 0/n, o limite de Wilson só fica abaixo de 5% a
  partir de 73 perguntas. "0/58" se escreve "no máximo 6%".

## 2. Reprodutibilidade

- `ferramentas/conferir-afirmacoes.mjs` refaz no HEAD as linhas firmes sem
  LLM e compara com o registro. Na primeira rodada, 58/58 iguais em 9
  ferramentas, inclusive a ablação de 0a8659f; na ampliada, **100/100 em
  11** (fim deste relatório).
- Antes de acreditar no 58/58: mutações da comparação reprovam o teste, e
  uma rodada de controle apontada para o congelado errado acusou exatamente
  as três linhas que mudam.
- **7 de 11 conferências dependem de arquivo fora do git** (lacrado e
  `dados/asr`; eram 5 de 9 na primeira rodada), então o rótulo `firme` delas estava mais forte que a
  definição. Saída: SHA-256 de cada entrada local commitado
  (`entradas-locais.sha256`), conferido a cada rodada, e a situação nova
  `firme (entrada local)`. O hash não revela classe nenhuma.
- **A tabela agora se confere sozinha:** um teste lê cada linha da tabela
  e exige que toda fração esteja na linha de registro citada (39 linhas).
  Motivo: duas citações saíram erradas seguidas nesta mesma rodada. O teste achou uma
  terceira coisa, uma soma ("1/928") apresentada como se fosse uma linha.

## 3. Segundo domínio sob ruído

Whisper small sobre a voz do Piper, limpo e SNR 20 a -5, 16 transcrições por
pergunta:

- Telemetria: 3/4 no limpo, 9/12 em SNR 20 e 10, 8/12 em SNR 5 e 0, 4/12 em
  SNR -5.
- **Roubo:** 1 em 928, e a causa não é o ruído: `conducao` e `direcao` estão
  no vocabulário portado. Conferido no roteador: "a direção está pesada" e
  "a direção elétrica falhou" vão para a telemetria. O 0/58 do texto limpo
  não via isso porque o dev não tem pergunta assim. O vocabulário fica como
  foi portado; o caso vira ameaça à validade e item do mapa (gabarito do
  domínio novo com essas palavras, escrito antes de medir).
- **O manual cai de 8/24 para 2/24 já no limpo do Whisper.** Antes de
  acreditar: o mesmo roteador no texto do gabarito dá 8/24, igual à
  ablação. A queda é do reconhecimento ("Fala testar o seta dos pneus do
  meu carro").
- Latência de rotear: conect2ai 0,007 ms, símbolos 0,022, manual 0,239 de
  mediana.

## 4. Ameaças à validade

`docs/ameacas-a-validade.md`: conclusão, interna, construto e externa, cada
ameaça com a evidência medida, a mitigação e o que sobra. Três perguntas
abertas no fim.

## 5. Mapa do TCC

`docs/mapa-do-tcc.md`: Q1 a Q5 contra a evidência, cinco hipóteses de
trabalho com a situação de cada uma, os capítulos e de onde saem, e a ordem
do que falta pelo que destrava mais. Q5 tem o núcleo firme; Q1 está toda nos
óculos; as horas de implementação do domínio novo não foram cronometradas e
o texto diz isso.

## 6. Latência pela ferramenta do repositório

A decomposição de 29/10 tinha sido medida com um rascunho fora do
repositório. Não foi portada: `npm run latencia` já faz o mesmo com o
gabarito e os marcos do servidor. Rodada nas 24 de manual (Groq, Piper,
híbrido, limiar 0,10), linhas 939 a 958:

- TTFT 638 ms, primeira frase 662, **TTFA de artigo 774**, fim 992
  (medianas; p90 731, 766, 954, 1211). Máximo de TTFA 983 ms.
- A voz custa 139 ms por pergunta na mediana depois do corte na vírgula.
- O gargalo do servidor é o primeiro token (82% do TTFA). O maior pedaço
  do turno falado continua fora do servidor: cerca de 1 s do reconhecedor
  do Android até declarar o fim da fala.

**Conferência ampliada:** com o ruído e o pareado do modo conectado, a
conferência cobre 11 ferramentas e **100/100 linhas iguais** (registro
959 a 961). O CSV da latência também tem compromisso por hash.
Suíte: 556 testes, 0 falhas.

## Pendências suas

1. Autorizar o push (os commits desta rodada se somam aos da madrugada; nada foi empurrado).
2. Julgamento cego de S3C e S5 e das 48: é o que mais destrava (mapa, item 1).
3. Nome registrado e Developer Center.

## Emenda de 05/11/2026

A rodada de latência citada aqui como "Groq, Piper, híbrido" foi lexical na
prática: o servidor de embeddings estava fora e a queda era silenciosa
(corrigido em af4bffa). O TTFA de artigo dela (mediana 774 ms) segue válido
como medida da lexical. Ver a emenda de 05/11 no plano
`2026-10-29-latencia-com-voz.md`.
