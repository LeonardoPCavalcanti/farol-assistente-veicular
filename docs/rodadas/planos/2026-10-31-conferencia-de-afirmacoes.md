# Conferência das afirmações firmes

**Data.** 31/10/2026, escrito antes de rodar a conferência.

## Por quê

A tabela de afirmações chama de `firme` o número que "refaz-se do
repositório e mede o que diz". Até hoje isso foi declarado linha a linha, à
mão, e nunca refeito em bloco. Uma afirmação de reprodutibilidade que nunca
foi reproduzida é do mesmo tipo da documentação que afirma cobertura e
envelhece em silêncio.

## O que se faz

Uma ferramenta, `ferramentas/conferir-afirmacoes.mjs`, com uma lista fixa de
conferências. Cada conferência é um comando de ferramenta já existente e as
linhas do registro que ele produziu. Para cada uma:

1. roda o comando no código de hoje (HEAD), com `REGISTRO_EXPERIMENTOS`
   desviado para um arquivo temporário, de modo que a conferência não escreve
   no registro de onde o capítulo se gera;
2. casa cada linha citada com a linha nova de mesma `metrica` (e mesma
   `config.configuracao`, quando houver, para a ablação);
3. compara `acertos`, `total` e `valor`; igual é igual exato (tolerância de
   1e-12 só para o ponto flutuante de `valor`);
4. para cada entrada declarada do comando, diz se ela está no git
   (`git ls-files`) ou só nesta máquina.

Só ferramentas sem LLM e sem rede: os números que dependem de geração já
estão congelados em arquivo, e o que se refaz é a conta sobre o congelado.
Nada da reserva.

## Regras, fixadas agora

1. **HEAD, não o commit registrado.** O texto do TCC descreve o sistema
   final, então o que interessa é se o número ainda vale hoje. Uma
   diferença é uma de duas coisas, e o relatório da conferência tem de
   dizer qual: **deriva** (o código mudou depois do registro e se aponta o
   commit que muda o número) ou **irreprodutível** (nada mudou e o número
   não volta). Deriva atualiza a tabela com uma linha nova; não se apaga a
   antiga.
2. Conferência que falha por entrada ausente é **não conferível**, não
   reprovada, e conta à parte.
3. A ferramenta lê os vereditos lacrados só através das ferramentas que já
   os leem e imprimem agregado. Ela não abre `dados/julgamento/lacrado`.
4. Nenhuma linha citada muda de texto na tabela antes do resultado estar
   escrito neste plano.

## Previsões registradas

- **R1.** Todas as conferências conferíveis reproduzem igual, inclusive a
  ablação de 0a8659f: o domínio de telemetria entrou depois, mas a conta de
  `medicao` espera "nenhum" quando ele não é tentado e "conect2ai" quando
  é, e as 4 perguntas de telemetria têm o mesmo desfecho de acerto nos dois
  casos (3 certas, G089 vai para o manual).
- **R2.** Pelo menos três conferências dependem de entrada fora do git:
  `correcao-asr` (lê `dados/asr`, ignorado) e as que leem o lacrado
  (`medida-secao`, `rigor-rodada4`, o atendimento de `medida-conectado`).
  Um clone novo do repositório não as refaz, e portanto o rótulo `firme`
  delas está mais forte do que a definição da tabela permite.
- **R3.** Nenhuma conferência é irreprodutível no sentido da regra 1.

## Se R2 se confirmar

O lacrado fica fora do git de propósito (o Leo não pode ver as classes antes
de julgar). A saída que não quebra isso é um **compromisso por hash**:
commitar o SHA-256 de cada arquivo lacrado e de cada entrada ignorada. Quem
tiver os arquivos confere que são os mesmos que produziram o número, e quem
não tiver sabe exatamente o que falta. A tabela ganha a situação
`firme (entrada local)` para essas linhas.

## Resultado (31/10/2026)

`node ferramentas/conferir-afirmacoes.mjs`, registro linhas 886 a 888.

| Previsão | Medido | Situação |
|---|---|---|
| R1, todas as conferíveis iguais, ablação inclusive | 58/58 linhas iguais em 9 conferências | confirmada |
| R2, pelo menos três com entrada fora do git | 5 de 9 (as duas de `medida-conectado`, `correcao-asr`, `medida-secao`, `rigor-rodada4`) | confirmada |
| R3, nenhuma irreprodutível | 0 diferentes, 0 não conferíveis | confirmada |

**O instrumento, antes de acreditar nele.** 58 de 58 em 4 segundos é o tipo
de resultado limpo que pode ser medidor quebrado. Três provas:
(1) quatro mutações da comparação (igualdade sempre verdadeira, chave sem a
configuração, tolerância de 1e-3, falta contada como igual) reprovam o teste
por asserção; (2) uma rodada de controle apontou a conferência do modo
conectado lexical para o congelado híbrido, e a ferramenta acusou DIFERENTE
nas três linhas que mudam (11 para 12, 11 para 12, 12 para 11) e igual na
que não muda; (3) a primeira versão declarava como entrada um juiz que a
ferramenta não lê e que não existe (`juiz-a5` de S3C), e contava isso como
"fora do git". O teste "toda entrada declarada está no repositório ou tem
compromisso" foi escrito para esse defeito e reprova com ele de volta.

**Consequência de R2.** As 9 entradas locais distintas (8 vereditos lacrados
e as transcrições do Whisper) têm o SHA-256 commitado em
`servidor/dados/registro/entradas-locais.sha256`, gerado por
`--comprometer`. A conferência recalcula o hash a cada rodada e reprova se
mudar. Isso não torna essas linhas refazíveis de um clone novo, e a tabela
passa a dizer `firme (entrada local)`: quem tem os arquivos confere que são
os mesmos, quem não tem sabe exatamente o que falta. O hash não revela a
classe de nenhuma pergunta.
