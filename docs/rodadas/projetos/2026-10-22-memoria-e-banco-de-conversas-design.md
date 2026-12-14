# Memória de conversa e banco de conversas

Data: 22/10/2026. Estado de partida: commit 099e3b6.

## 1. Para que serve

Hoje o servidor responde cada fala sozinha e não guarda nada. Isso tem dois custos.

O primeiro aparece na conversa. Quando o domínio de símbolos recebe uma pergunta vaga ("acendeu uma luz amarela"), ele pergunta de volta como é o desenho. Mas a resposta do motorista ("parece um pneu") chega sem a pergunta original e cai em "fora do domínio". A pergunta de volta existe e não leva a lugar nenhum.

O segundo aparece no TCC. Tudo o que o sistema responde precisa virar evidência: o que foi perguntado, o que foi respondido, com que fonte, com que confiança, em quanto tempo e em qual versão do código. Sem isso não há estudo de caso, não há como mostrar que o sistema melhora de um dia para o outro, e o julgamento das cinco classes fica preso num arquivo JSON solto.

Este desenho resolve as duas coisas: uma memória curta por sessão, que fecha a pergunta de volta, e um banco Postgres em Docker, que guarda cada sessão e cada turno como base de evidência do trabalho.

Quem conversa com o sistema são só o Leo e o orientador. Por isso não há termo de consentimento, comitê de ética nem anonimização: as falas são guardadas como foram ditas.

## 2. Objetivos

1. A resposta a uma pergunta de volta é entendida junto com a pergunta original.
2. Todo turno respondido pelo WebSocket, pelo `/perguntar` e pela aba Testar do console fica gravado no banco quando o banco está ligado.
3. Toda rodada do `npm run avaliar` pode ficar gravada como uma sessão de origem `gabarito`, para comparar métricas entre commits ao longo do tempo.
4. Os julgamentos das cinco classes passam do `dados/julgamentos.json` para o banco, ligados ao turno julgado.
5. O banco gera os CSVs do esquema de coleta do `docs/plano-validacao-empirica.md`, para a análise continuar na planilha com a fórmula visível.

## 3. Não objetivos

- Guardar áudio ou imagem. Fica só o texto que o reconhecimento de voz entregou, com a confiança dele. Quando a foto do painel entrar (ADR 9), ela é usada em memória para responder e descartada; o turno registra só que houve imagem e o tempo da captura. Decisão do Leo: áudio e imagem só são guardados se um dia forem necessários para o processamento, e não são.
- Testes com outras pessoas. Hoje só o Leo e o orientador usam o sistema. Testes com participantes podem vir depois, e aí consentimento e anonimização entram num desenho próprio. O campo `origem` da sessão já separa uso de bancada de uso real.
- Memória longa: lembrar o veículo, preferências ou conversas de dias anteriores.
- Usar conversas reais para mudar o gabarito, o `vocabulario.json` ou o `aparencia.json`.
- Painel de análise dentro do console. A análise é feita na planilha a partir dos CSVs.
- Banco na nuvem ou com acesso de fora da máquina do Leo.

## 4. Antiobjetivos

Seria um fracasso, mesmo funcionando, se:

- **O servidor passar a exigir Docker.** A ADR 11 diz que o servidor roda sem chave e sem serviço externo. Sem banco, tudo funciona como hoje, só que sem gravar.
- **Uma falha do banco mudar ou atrasar a resposta falada.** A gravação acontece depois de enviado o `fim` do turno. Erro de gravação vai para o log e não chega ao motorista.
- **As métricas do DEV mudarem.** O `npm run avaliar` mede um turno por pergunta, sem memória. Os números de antes e de depois têm de ser iguais: roteamento 51/62, símbolo 19/20, página exata 32/35, fora de escopo 11/14.
- **Conversa real virar gabarito.** Erros reais são marcados no banco e podem, no máximo, formar um terceiro conjunto separado e datado. Nunca entram no DEV nem na reserva.
- **O app precisar conhecer domínios.** A pergunta em aberto é do servidor. O app só manda um id de sessão.

## 5. Memória curta da sessão

### 5.1 O que é uma sessão

Uma sessão vai de quando o app conecta até quando ele desliga. O `ClienteDialogo` vai reconectar sozinho, então a sessão não pode ser a conexão WebSocket. Ela é identificada por um `id_sessao` que o app gera e manda em toda mensagem `pergunta`.

O app ainda não existe. Por isso o campo entra no contrato agora: depois do congelamento do app, acrescentá-lo custaria uma mudança no Android, e o cartão C1 mede justamente zero linhas mudadas no Android.

Se a mensagem chegar sem `id_sessao`, o servidor usa um id por conexão e o devolve numa mensagem `{ tipo: "sessao", id_sessao }`. Isso mantém os clientes de teste de hoje funcionando.

A mensagem `pergunta` também aceita um `origem` opcional (`aplicativo` ou `oculos`, padrão `aplicativo`), lido no primeiro turno da sessão. A sessão do WebSocket ganha `encerrada_em` quando a conexão fecha.

Fora do WebSocket:

- `/perguntar` aceita `?sessao=` opcional. Sem ele, cada chamada é uma sessão de um turno só, de origem `http`.
- A aba Testar do console manda `origem=console` e um `sessao` fixo enquanto a aba estiver aberta, para dar para testar a pergunta de volta pelo navegador.

### 5.2 O que a memória guarda

Só uma coisa: a pergunta de volta que ficou em aberto, chamada aqui de pendência.

Quando um domínio pergunta algo ao motorista, a `Resposta` dele traz um campo novo e opcional, `pendencia`, com o que o domínio precisa para continuar. No domínio de símbolos:

```
{ dominio: "simbolos", pergunta: "acendeu uma luz amarela", cor: "amarelo",
  candidatos: [17, 23] | null, aberta_em: <instante> }
```

`candidatos` vem preenchido no caso "qual das duas", e vazio no pedido de descrição. O domínio de símbolos devolve `pendencia` nos dois lugares em que hoje responde com `ambiguo: true`: o pedido de descrição da cor sozinha e a escolha entre duas luzes. Uma pendência só abre quando a `Resposta` traz esse campo. A pendência fica na memória do processo, num `Map` por `id_sessao`. Ela não precisa sobreviver a um reinício do servidor.

### 5.3 Como a fala seguinte é tratada

Se a sessão tem uma pendência aberta, o roteador:

1. junta a pergunta original com a fala nova ("acendeu uma luz amarela parece um pneu");
2. chama direto o domínio que perguntou, passando a pendência em `contexto.extras.pendencia`;
3. se esse domínio responder com `suportada: true` e sem nova ambiguidade, a resposta vale e a pendência fecha;
4. se não, descarta a pendência e roteia a fala nova sozinha, pelo caminho normal.

Com candidatos, o domínio de símbolos compara a fala só com a aparência desses candidatos.

A pendência vale para o turno seguinte e por até 60 segundos. Passado isso, ou depois de usada uma vez, ela some. Assim o motorista nunca fica preso num ciclo de perguntas.

### 5.4 O contrato continua de pé

- O domínio continua sem saber de voz: recebe texto e um `contexto.extras`, que já existe em `base.js`.
- O app continua sem saber de domínios: só manda `id_sessao`.
- O que é novo no contrato de domínio é o campo opcional `pendencia` na `Resposta`. Um domínio que nunca pergunta de volta não muda nada.

## 6. Banco de conversas

### 6.1 Onde roda

Postgres 16 num `servidor/docker-compose.yml`, com volume nomeado para os dados e porta 5432 só em `localhost`. O servidor liga o banco quando existe `DATABASE_URL` no ambiente. Sem a variável, ele avisa no início, do mesmo jeito que avisa do LLM desligado, e segue sem gravar.

As tabelas são criadas por arquivos SQL numerados em `servidor/banco/migracoes/`, aplicados por `npm run banco:migrar`.

### 6.2 O que é gravado

**sessao**: uma linha por sessão.

| campo | por quê |
|---|---|
| `id` | o `id_sessao` |
| `origem` | `gabarito`, `console`, `http`, `aplicativo` ou `oculos`, para separar teste de bancada de uso real |
| `commit_git` | versão do código que respondeu |
| `config` | limiar, provedor de LLM e de embeddings em uso; sem nenhuma chave |
| `id_bateria` | opcional, liga a sessão a uma bateria do plano de validação |
| `iniciada_em`, `encerrada_em` | |
| `observacao` | texto livre do Leo, por exemplo "carro parado, sem ruído" |

**turno**: uma linha por fala respondida.

| campo | por quê |
|---|---|
| `id`, `id_sessao`, `seq` | ordem dentro da sessão |
| `id_turno_app` | o `id_turno` que o app mandou, para juntar com os CSVs do app |
| `pergunta` | texto que chegou do reconhecimento de voz |
| `confianca_asr` | quando o app mandar |
| `pergunta_combinada` | o texto juntado, quando a fala fechou uma pendência |
| `dominio`, `texto`, `fonte`, `fonte_orientacao`, `confianca`, `suportada`, `ambiguo`, `urgencia`, `alerta`, `simbolo_id`, `candidatos` | o que o roteador e o domínio decidiram |
| `abriu_pendencia`, `fechou_pendencia` | dão a métrica nova: quantas perguntas vagas viraram resposta depois de uma pergunta de volta |
| `marcos` | o `resumo()` do Cronometro, com todos os marcos em ms |
| `id_pergunta_gabarito` | preenchido nas sessões de origem `gabarito` |
| `erro` | quando o turno terminou em erro |
| `em` | instante do turno |

`commit_git` fica na sessão e não no turno, porque o servidor não muda de versão no meio de uma sessão.

**julgamento**: uma linha por avaliador e turno julgado.

| campo | por quê |
|---|---|
| `id_turno` | o turno julgado, quando o julgamento é de uma conversa gravada |
| `id_pergunta_gabarito` | a pergunta julgada, quando o julgamento é feito na aba Julgar sobre o gabarito |
| `commit_git` | versão do código cuja resposta foi julgada |
| `avaliador`, `classe`, `nota`, `em` | o que hoje vai para `julgamentos.json` |

Um dos dois, `id_turno` ou `id_pergunta_gabarito`, é sempre preenchido. A aba Julgar continua julgando o gabarito por id de pergunta, como hoje, e o `commit_git` diz qual versão do código foi julgada. Julgamento de conversa real, pelo `id_turno`, é o que o banco acrescenta.

O `julgamentos.json` não existe ainda, porque nenhum julgamento foi feito. Então não há migração de dados: a API `/api/julgamentos` passa a ler e gravar no banco, mantendo o mesmo formato de resposta, e o kappa continua calculado do mesmo jeito. Sem banco, a API continua usando o arquivo como hoje.

### 6.3 Gabarito no banco

`node ferramentas/avaliar.mjs` ganha a opção `--gravar`. Com ela e com o banco ligado, a rodada vira uma sessão de origem `gabarito`, um turno por pergunta. Sem a opção, nada muda. Isso dá o histórico "métrica por commit" que mostra o sistema melhorando ao longo dos dias, sem tocar no `resultado-gabarito.csv`.

A reserva só é gravada quando rodada de propósito, nos marcos, como manda o NOTAS.md.

### 6.4 Saída para a planilha

`npm run banco:exportar` grava `turnos.csv` com as colunas do esquema de coleta do plano de validação que o servidor conhece, mais `id_sessao`, `origem`, `commit_git` e as colunas novas de pendência. As colunas que só o app mede (como `t_primeira_amostra_ms`) saem vazias quando o app não mandou. As métricas derivadas continuam calculadas na planilha.

## 7. Restrições

- Sem chave de API em lugar nenhum, inclusive no `config` gravado e no `docker-compose.yml`. A senha do banco vem de `.env`, que já está no `.gitignore`.
- Dependência nova só o driver `pg`.
- Identificadores e comentários sem acento, comentários dizendo o porquê com números medidos, como no resto do servidor.
- Toda mudança que mover métrica leva o antes e o depois na mensagem do commit.

## 8. Como saber que ficou pronto

1. `npm run avaliar` sem banco dá os mesmos números do commit 099e3b6.
2. Servidor sem `DATABASE_URL` sobe, responde e avisa que não está gravando.
3. Pelo WebSocket, "acendeu uma luz amarela" seguido de "parece um pneu" na mesma sessão responde a luz de pressão dos pneus, e o segundo turno sai no banco com `fechou_pendencia = true`.
4. A mesma sequência com 61 segundos de intervalo trata "parece um pneu" sozinha.
5. Banco desligado no meio da sessão (`docker compose stop`): as respostas continuam saindo iguais e o erro aparece só no log.
6. `avaliar --gravar` cria uma sessão de origem `gabarito` com 62 turnos.
7. `banco:exportar` gera um CSV que abre na planilha com uma linha por turno.

## 9. O que fica para quem constrói

- Nomes de arquivos e de funções, e onde fica o código de gravação.
- Tipos exatos das colunas e índices.
- Se a gravação é feita turno a turno ou em pequenos lotes, desde que não atrase a resposta.
- Como o console mostra a origem e o commit de cada turno.

## 10. Decisões minhas, para conferir

O Leo aprovou o desenho em linhas gerais e pediu para seguir. As decisões abaixo foram minhas:

1. *(Confirmada pelo Leo: só texto, sem áudio nem imagem.)*
2. **`id_sessao` gerado pelo app** e entrando no contrato antes do congelamento.
3. **Pendência de 60 segundos e de um turno só.**
4. **Pendência guardada só em memória**, sem sobreviver a reinício do servidor.
5. **Gabarito gravado só com `--gravar`**, para não encher o banco a cada ajuste fino.
6. **`commit_git` na sessão, não no turno.**
7. **Postgres 16** em vez de SQLite. O pedido foi Postgres em Docker, e as consultas por sessão e por commit ficam simples nele.
8. **Julgamento do gabarito por id de pergunta mais commit**, e não ligado a um turno gravado. Assim a aba Julgar não depende de ter rodado `avaliar --gravar` antes.
9. **Console com sessão própria e `origem=console`**, para dar para testar a pergunta de volta sem o app.
