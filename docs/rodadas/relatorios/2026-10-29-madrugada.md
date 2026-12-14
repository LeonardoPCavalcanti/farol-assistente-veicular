# Relatório de 28/10 (tarde) a 29/10 (madrugada)

Ramo `linha-de-base-r2`, 22 commits à frente da `origin/main`, **sem mesclar e
sem push** (as duas coisas esperam autorização sua, separadas). Tudo no dev (62
perguntas); a reserva não foi aberta. Nenhum rótulo individual dos juízes
aparece aqui, só contagens; os arquivos lacrados ficam fora do git
(`servidor/dados/julgamento/lacrado/`). Toda rodada foi pré-registrada no plano,
com as previsões commitadas antes de medir.

Suíte: 460 testes, 450 passam, 10 pulados, 0 falhas. Todo teste novo foi
conferido por mutação: com o defeito de volta, falha por asserção.

## Resumo em seis linhas

1. **Rodada 2** (veículo nomeado no prompt, variante "essencial"): S1 vai para
   o produto; S2 não, porque a incompletude subiu.
2. **Rodada 3** (regra de instrução executável): melhora o texto de G037
   (macaco), mas não passa nas previsões; G038 (pneu) para na preparação.
3. **Rodada 3b** (continuação "Quer que eu continue?" / "sim"): implementada e
   medida; **não salvou G038**, porque a busca nunca traz a página da troca de
   roda. A instrução fica fora do produto, como a regra escrita antes mandava.
4. **Segurança:** o servidor aceitava qualquer aparelho da rede sem
   autenticação, e um único pedido malformado o derrubava. Os dois estão
   corrigidos e conferidos no ar.
5. **Voicebox:** provedor de voz ligado e testado ao vivo; o "streaming" dele
   não é incremental, então a síntese é por frase.
6. **Ajuste fino:** plano e gerador prontos, com regra de contaminação
   testada; a geração espera cota do modelo professor.

## 1. Console: definição de cada classe (c7c94f0)

Seus 62 julgamentos deram kappa 0,04 contra os juízes. Descartei erro de
alinhamento por teste de deslocamento: a causa era o botão mostrar só o nome
da classe, lido pelo sentido comum. O console agora mostra a definição embaixo
de cada botão. Você preferiu não julgar de novo, então seus julgamentos entram
como **parecer qualitativo**, não como rótulo (53560eb). Nas 48 cegas contra o
juiz a5: kappa 0,087, e você é mais tolerante (37 corretas contra 15).

## 2. Rodada 2 (provisória, juiz a5, 24 do manual)

| braço | correta | incompleta | incorreta |
|---|---|---|---|
| B, sem recuperação | 7 | 6 | 11 |
| S0, produção antiga | 8 | 8 | 5 |
| S1, veículo nomeado (1.0 TSI automático) | 9 | 5 | 6 |
| S2, "diga o essencial completo" | 9 | 8 | 5 |

B contra S1 em incorreta: 7 contra 2 pareado (p = 0,18, teste do sinal exato).
A previsão de S2 falhou (incompleta subiu), então S2 não vai para o produto.

## 3. Rodada 3: instrução executável

Seu pedido: "como usar o macaco" e "onde fica o macaco" devem sair leves,
diretos, executáveis por qualquer pessoa. Virou a variante `instrucao` do
prompt (`PROMPT_RESPOSTA=instrucao`), com três regras a mais: passos em
"primeiro, depois e por fim", com o cuidado de segurança antes e no máximo
quatro passos; para "onde fica", o lugar e como chegar; nunca citar figura ou
seta, e explicar o termo técnico. Para medir, um juiz novo (**x**, de
execução), que não vê a referência e responde só se dá para executar o que foi
dito, nas 15 perguntas de ação.

| braço | correta | incompleta | incorreta | desvio | recusa | executável (15) | cita figura | palavras (mediana) |
|---|---|---|---|---|---|---|---|---|
| S1 produção | 9 | 5 | 6 | 3 | 1 | 12 | 0 | 24 |
| S3 instrução | 10 | 5 | 5 | 2 | 2 | 13 | 1 | 43 |
| S4 instrução + vizinhos | 10 | 7 | 3 | 2 | 2 | 12 | 1 | 45,5 |

Contra as previsões, as duas falharam:
- executável +3: deu +1;
- figura 0: deu 1 (G064, "no sentido da seta").

Palavras até 2 vezes S1: confirmada. Pareado, nada se distingue do ruído.

No texto, G037 melhora: "levante o revestimento do compartimento de bagagem,
retire a roda de emergência". G038 dá quatro passos e oferece continuar, mas
os quatro passos são só a preparação: parar, freio, P, desligar.

## 4. Rodada 3b: continuação em dois turnos

**Implementação** (f289ff3, 8 testes). A continuação funciona assim:
- A fala terminou em "Quer que eu continue?": abre uma pendência na memória de
  sessão, pelo mesmo mecanismo da pergunta de volta dos símbolos.
- O motorista responde um "sim" curto (sim, pode, continua...): o domínio
  responde à mesma pergunta, recebendo o que já foi dito, e segue do passo
  seguinte.
- O motorista diz qualquer outra coisa, inclusive uma pergunta nova: a oferta
  morre.
- O turno é interrompido no meio da fala: não deixa oferta.

**Medida** (S3C, as 15 de ação pelo diálogo de verdade, até dois "sim"):

| braço | executável (15) | cita figura | frases repetidas | palavras (mediana) | com continuação |
|---|---|---|---|---|---|
| S3, um turno | 13 | 1 | não se aplica | 43 | 0 |
| S3C | 13 | 1 | 0 | 47 | 4 |

As previsões contra o resultado:
- executável 14 ou 15: **falhou**;
- G038 com parafusos e macaco: **falhou**;
- nenhuma repetição: confirmada.

O juiz x deu G038 como executável, mas nenhuma das falas fala de parafuso ou
de macaco. A segunda fala diz "Procedimento concluído" logo depois da
preparação. Ela também sai numerada, contra a regra 4, e traz "engate a marcha
se o carro for automático", que é errado. **Executável não é completa:** o
juiz x não vê a referência, e isso é limite do instrumento.

**A causa está na busca, não no prompt.**
- A continuação refaz a mesma pergunta e recebe os mesmos quatro trechos. Eles
  vêm das páginas 206, 219, 215 e 217; a troca de roda está na 223.
- Conferido sem LLM nas 15 de ação (lexical, quatro trechos, folga de uma
  página): 10 de 13 trazem a página do gabarito. Erram G038, G050 e G061.
- Em G052 a página certa veio e o modelo recusou mesmo assim: falha de
  geração.
- A híbrida não foi medida, porque o serviço local de embeddings estava
  desligado.

**Decisão, pela regra escrita antes:** a instrução **não vai para o produto**,
e o padrão continua `duas-frases`. A continuação fica no código e não atrapalha
nada, porque só abre quando a fala termina na oferta, e `duas-frases` nunca
oferece. A próxima alavanca é a recuperação das perguntas de procedimento. Há
dois caminhos: ligar a busca híbrida, ou fazer a continuação avançar para os
trechos seguintes do manual em vez de repetir os mesmos. Só depois disso se
volta ao prompt.

## 5. Segurança da API (ab173bb, 1081b29)

**O que estava aberto.** O servidor escuta em todas as interfaces, porque o
telefone o alcança pela rede, e nenhuma rota pedia nada. Num Wi-Fi
compartilhado (faculdade, café), qualquer aparelho podia:
- sobrescrever julgamentos (`POST /api/julgamentos`);
- gastar a cota da Groq (`/perguntar`, `/ws/dialogo`);
- ler as conversas gravadas.

**A regra agora** (`servidor/src/acesso.js`):
- O próprio computador passa sem token, desde que o Host seja local. Isso
  cobre o console e as ferramentas.
- Outro aparelho passa só com `Authorization: Bearer <API_TOKEN>`. Sem
  `API_TOKEN` definido, nada de fora passa: o sistema é fechado por padrão.
- Uma página de outro site aberta no seu navegador (cabeçalho `Origin` de
  fora) é recusada, mesmo pelo próprio computador. Isso fecha o caso de um site
  malicioso mandar POST para localhost.
- Um Host de fora chegando pelo loopback (DNS rebinding) exige token.
- O token é comparado em tempo constante. Ele vai no cabeçalho, e não na URL,
  porque URL fica em log.
- A regra vale para HTTP, para o console e para o handshake do WebSocket.

Conferido no ar com o servidor de verdade em nove casos: pelo loopback, pelo
IP da rede local (192.168.1.4), com Host forjado, com Origin de fora e com
token errado e certo, por HTTP e por WebSocket. Os nove saíram como esperado.

**Achado no caminho:** `Host: a b` fazia o `new URL` lançar fora de try, num
handler async, e o Node 22 encerrava o processo. Um pedido de qualquer
aparelho derrubava o servidor, antes de qualquer checagem. Isso era anterior a
hoje. Reproduzido, corrigido (a regra vem primeiro, o URL é montado em try e
devolve 400) e conferido: o mesmo pedido agora recebe 401 ou 400, e o servidor
continua de pé.

**Resíduo, baixo:** `lerCorpo` rejeita corpo acima de 1 MB, mas continua
acumulando o que chega depois. Agora só quem tem token ou está na máquina chega
lá.

## 6. Voicebox (b67f7fc, 523309f)

Provedor `voicebox` atrás da mesma porta de voz do Piper (`VOZ=voicebox`), com
Kokoro local (`pf_dora` por padrão, 24 kHz):
- o perfil é criado uma vez;
- há tempo-limite por frase;
- o cancelamento corta a síntese em curso;
- valida o WAV recebido.

Medido ao vivo:
- aquecimento de 0,6 s;
- cerca de 1,55 s para sintetizar uma frase de 3,2 s;
- `/generate/stream` **não é incremental**: o primeiro byte chega junto do
  último (1,3 s numa frase curta, 9 s em quatro passos, na CPU).

Por isso a síntese é por frase, e a primeira frase sai antes de a resposta
terminar. A tabela Piper contra Kokoro com o Voicebox ainda precisa do app
aberto: estava desligado nesta madrugada.

## 7. Ajuste fino (943521f, 4d0c282)

O plano está em `docs/rodadas/planos/2026-10-29-ajuste-fino.md`:
- QLoRA no qwen2.5:1.5b-instruct, no Colab T4 (não há GPU aqui);
- o professor é o gpt-oss-120b.

A regra de contaminação está testada: ficam fora as páginas canônicas do
gabarito e as vizinhas delas (102 páginas), e sobram 443 dos 791 trechos.

O gerador descarta quatro casos:
- exemplo sem pergunta;
- busca vazia (achado na revisão: viraria exemplo sem contexto);
- página proibida no contexto;
- resposta vazia ou cortada.

`--contar` roda sem rede. A geração espera a cota diária da Groq: 200 mil
tokens do 120b, que os juízes desta noite consumiram.

## Ressalvas

- Tudo com juiz é **provisório** até um julgamento humano com as definições à
  vista.
- n = 15 e n = 24: diferenças de 1 ou 2 não se distinguem do ruído, e as
  tabelas acima são lidas assim.
- O juiz x mede só se o que foi dito é executável, não se é completo.

## Para você

1. **Autorizar** a mesclagem de `linha-de-base-r2` na main e o push. São duas
   autorizações separadas. Antes do push eu varro o histórico atrás de chaves.
2. **Para o telefone conectar:** gerar um `API_TOKEN` (o comando está no README,
   seção "Quem pode acessar"), pôr no `.env` e configurar o mesmo valor no
   aplicativo.
3. Abrir o Voicebox, se quiser a tabela Piper contra Kokoro.
4. Decidir a próxima rodada: recuperação das perguntas de procedimento
   (híbrida, ou continuação que avança no manual). Recomendo esta antes de
   mexer no prompt de novo.
5. Pendências antigas, que continuam com você:
   - o vocabulário foi escrito antes de ver a reserva?
   - a nota de licença das vozes na metodologia;
   - as linhas 133 e 159 do NOTAS.md;
   - as cerca de 10 perguntas fora de escopo parecidas com alerta, escritas
     por você e divididas por sorteio.

## Para a revisão

Ela não escreve no repositório; o que ela propuser, eu aplico lendo o diff.
Pontos em que uma segunda leitura ajuda:
- a regra de acesso (o modelo de ameaça cobre o que importa para um servidor
  de notebook em Wi-Fi compartilhado?);
- se a próxima rodada deve atacar a busca ou a continuação;
- se o juiz x precisa ver a referência para não confundir executável com
  completo.
