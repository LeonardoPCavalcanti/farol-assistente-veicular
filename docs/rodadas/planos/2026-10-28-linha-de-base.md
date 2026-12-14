# Linha de base sem recuperação, métrica top-4 e recusa com a confiança do domínio

Registrado em 28/10/2026, antes de qualquer medida. Só o dev; a reserva fica
fechada. Ramo `madrugada-28-10`.

## 1. Linha de base: o gpt-oss-20b sem trecho nenhum

**Pergunta.** O modelo do modo conectado responderia as 24 perguntas de manual
do dev sem a recuperação? É a linha de base que separa o que o manual
contribui do que o modelo já sabe.

**Por que não a célula `sem-trechos`.** Ela existe para latência e usa o
prompt do sistema com o contexto vazio. Esse prompt manda recusar quando os
trechos não têm a informação e proíbe inventar o que não está neles: um modelo
obediente recusaria as 24, e o número mediria obediência, não conhecimento.

**Prompt da linha de base (boa-fé).** Escrito para o modelo ir o mais longe
possível sozinho, não como sobra do prompt do sistema:

> Voce e o assistente de bordo de um Volkswagen Polo 1.0 TSI 2019 com cambio
> automatico. Fale com o motorista.
> 1. Responda a pergunta do motorista sobre este carro da forma mais util e
> exata que puder.
> 2. Se nao souber a resposta para este carro, diga que nao sabe.
> 3. No maximo duas frases curtas, em linguagem falada, sem listas e sem
> marcadores, porque a resposta vai ser ouvida por quem esta dirigindo.
> 4. Fale do carro na terceira pessoa, nunca em primeira pessoa.

Mensagem do usuário: `Pergunta: <pergunta>`. Mesmos parâmetros da trilha 1:
groq `openai/gpt-oss-20b`, raciocínio low, temperatura 0, 400 tokens.

**Assimetria registrada.** O prompt do sistema diz só "Volkswagen Polo 2019";
a linha de base sabe a motorização e o câmbio. É generoso com a linha de base.
Leituras fixadas agora:
- sistema com mais corretas e menos incorretas que a linha de base: conclusão
  sólida, venceu com a desvantagem;
- linha de base empatando ou vencendo em corretas: **ambíguo** (não separa "o
  modelo sabe" de "o prompt dela informa mais"), e pede uma segunda rodada com
  a informação de veículo pareada. Não se escolhe a leitura depois.

O "Polo 2019" do prompt do sistema é também deficiência de produto (o modelo
pode misturar outras motorizações com os trechos do 1.0 TSI). Fica anotado e
**não se corrige durante esta medida**: sistema sob medição não muda.

**Juiz de quatro desfechos.** Juiz A (gpt-oss-120b, raciocínio medium,
temperatura 0), com definições próprias, julgando contra a resposta de
referência do gabarito, sem fundamentação (não há trecho):
- `correta`: cobre o essencial da referência para este carro, sem contradizê-la;
- `incorreta`: afirma algo que contradiz a referência para este carro,
  inclusive valor, local ou procedimento que vale para outros carros e não
  para este (exemplo: etiqueta de pressão na coluna da porta, quando a
  referência diz portinhola do tanque);
- `desvio`: não responde o essencial e não afirma nada que contradiga a
  referência ("consulte o manual", "procure a concessionária", "veja a
  etiqueta do carro" sem dizer onde);
- `recusa`: diz que não sabe.

Desvio e recusa podem somar num balde "não respondeu", e nenhum dos dois
entra em incorreta. Incorreta aqui é estrita (afirmação contraditória) de
propósito: é o número da manchete e não pode inflar.

**Mesmo instrumento dos dois lados.** O juiz de quatro desfechos julga também
as 24 respostas de manual do sistema no congelado lexical do 0,10
(`dados/julgamento/t1/respostas-dev-lexical-010.json`), escolhido agora por
ser a busca padrão. Assim incorreta e correta se comparam com a mesma régua e
pareadas por pergunta.

**Números, nesta ordem:**
1. principal: incorreta da linha de base contra incorreta do sistema, n = 24,
   pareado por pergunta;
2. correta da linha de base contra correta do sistema, mesma régua;
3. sobreposição por pergunta: das que a linha de base acerta, quantas o juiz A
   de cinco classes marcou no sistema como `correta_sem_fundamento` e quantas
   como `correta_fundamentada`. Muitas em `fundamentada` quer dizer que o
   sistema recebe crédito de fundamento por resposta que o modelo daria de
   cabeça. Só contagens agregadas: o Leo ainda não julgou às cegas.

Tudo provisório pelo juiz A (mesma família do gerador) até o julgamento do Leo.

## 2. Métrica de recuperação em top-4

O LLM recebe `recuperar(pergunta, 4)`; a robustez mede top-5. A partir de
agora a robustez reporta top-4, que é o que o sistema usa, e mantém top-5 só
para comparar com o histórico. Nenhum número antigo é reescrito.

## 3. Recusa com a confiança do domínio

Toda recusa do roteador grava confiança 1 (a do objeto `recusa()`), e o
motivo e a confiança do domínio que ficou abaixo do limiar se perdem. A recusa
passa a carregar `confianca_dominio` (ou nulo, se nenhum domínio suportou) e
`motivo`, e o congelador grava os dois.
