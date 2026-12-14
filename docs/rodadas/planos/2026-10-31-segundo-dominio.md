# Segundo domínio mínimo, com o diff medido (cartão C1, versão mínima)

**Data.** 31/10/2026, início às 02:41 (horário de Natal). Escrito e commitado
antes de qualquer linha de código do domínio.

## O que é e o que não é

Não é o C1 completo. O C1 pede o `ProvedorDeDominio` da API ao vivo do
Conect2AI, e essa API não está acessível daqui. O que se faz é a parte do C1
que prova a tese: um domínio de **natureza diferente** do manual (dado
numérico de viagem, sem recuperação de texto e sem LLM), plugado no roteador,
exercido ponta a ponta pelo mesmo WebSocket do aplicativo, com o aplicativo
**intocado**.

**A fonte é dado real, não inventado.** As duas viagens gravadas pelo App2Car
em 12/08/2026 e publicadas pelo próprio laboratório em
`conect2ai/WPMC-2026-Glasses2Car` (`data/telemetry_trip1.csv` e
`telemetry_trip2.csv`, licença MIT, o aviso de copyright vai junto do arquivo).
O VIN é de um Volkswagen fabricado no Brasil, modelo 2019. "Última viagem" é a
`trip2` (17:01 às 17:12).

## Regras fixadas antes do código

1. **Nome do domínio: `conect2ai`**, porque é o `dominio_esperado` que o
   gabarito já usa nas cinco perguntas de telemetria desde antes da partição.
   O gabarito não muda.
2. **O vocabulário de intenção é portado, não escrito aqui.** As palavras que
   decidem se a pergunta é do domínio são as de `VoiceIntent.swift` do
   Glasses2Car, sem acrescentar nenhuma: comportamento ("dirigindo",
   "direcao", "conducao", "comportamento", "driving", "drive", "behavior"),
   emissão ("emitindo", "emissao", "emissoes", "emissa", "poluindo", "co2",
   "emitting", "emission", "polluting", "carbon", "meeting", "mission") e
   resumo ("resumo", "viagem", "ultima", "summary", "trip", "last"), na mesma
   ordem de prioridade e com o mesmo casamento por substring do texto sem
   acento. Motivo: eu já li o texto das cinco perguntas, inclusive a da
   reserva (G088), ao listar o gabarito nesta madrugada; escrever o
   vocabulário daqui seria afinar contra elas.
3. **Só se diz o que a gravação mede.** Distância (velocidade integrada no
   tempo), duração, velocidade média com as paradas incluídas, velocidade
   máxima e nível do tanque no começo e no fim, em por cento. A gravação não
   traz emissão de CO2 e traz o comportamento só como código numérico, sem
   legenda no repositório; nesses dois casos a resposta diz que a gravação
   não registra aquilo, e não traduz o código.
4. **Posição no roteador:** depois de `simbolos` e antes de `manual`, a regra
   de sempre (do mais específico para o mais geral).
5. **A ferramenta de medida passa a esperar `conect2ai`** nas cinco perguntas,
   em vez de "nenhum". Isso muda o que o roteamento mede, e a linha "sem a
   fatia conect2ai" continua sendo reportada para comparar com o passado.
6. **Reserva não roda.** A G088 não entra em medida nenhuma desta rodada.

## Previsões registradas

- **P1. Android: zero linha.** `git diff --stat` de `aplicativo/` entre o
  commit deste plano e o do domínio pronto é vazio.
- **P2. Servidor:** um arquivo de domínio novo, os dados com a licença, e a
  fiação de registro em `src/montagem.js` com no máximo 3 linhas alteradas.
  Fora isso só teste e a ferramenta de medida (regra 5).
- **P3. Roteamento nas 4 perguntas de telemetria do dev:** 3 de 4. A G089
  ("qual foi minha velocidade media") **erra**, porque nenhuma palavra do
  vocabulário portado aparece nela. A G087 ("quanto combustivel eu gastei
  nessa viagem") cai no resumo pela palavra "viagem", o que é rota certa e
  resposta indireta.
- **P4. Nada roubado:** nas outras 58 perguntas do dev, no máximo 1 muda de
  domínio por causa do novo (o candidato é "drive" ou "ultima" casando por
  substring dentro de outra palavra).
- **P5. Ponta a ponta:** um turno pelo WebSocket `/ws/dialogo`, com a mesma
  mensagem `pergunta` do protocolo v1 que o aplicativo manda, volta com
  `dominio: "conect2ai"`.

## Como se mede

- `git diff --stat <commit deste plano> <commit do domínio> -- aplicativo/`
  e o mesmo para `servidor/`, guardados no registro de experimentos.
- `npm run ablacao` no dev, antes e depois, comparando o domínio de cada
  pergunta.
- Hora do primeiro turno respondido, contra o início acima.

## Resultado (31/10/2026, 02:51)

`node ferramentas/medida-segundo-dominio.mjs`, registro linhas 862 a 866
(carimbo 2f8491c+mod; o modificado era o `bruto.jsonl` do piloto).

| Previsão | Medido | Situação |
|---|---|---|
| P1 aplicativo: zero linha | 0 linhas em 0 arquivos, de fc42e1e a 2f8491c | **confirmada** |
| P2 fiação em `montagem.js` até 3 linhas | 2 linhas (um import, um registro) | **confirmada** |
| P3 telemetria do dev: 3 de 4, G089 erra | 3/4; a G089 foi para o **manual** | **confirmada** |
| P4 no máximo 1 das outras 58 muda de domínio | 0/58 | **confirmada** |
| P5 turno pelo WebSocket volta de `conect2ai` | volta, com `rotulo` "Sua viagem" (`test/conect2ai-ponta.test.js`) | **confirmada**, depois da correção abaixo |

**Custo no servidor, no commit do domínio (652f724).** Domínio novo, 104
linhas; teste, 60; fiação, 2; contrato em `base.js`, 4 (só comentário); a
regra 5 em `ferramentas/medicao.mjs`, 6 a mais e 2 a menos; e os dados com a
licença. Tempo de relógio do commit do plano (02:42) ao do turno de ponta a
ponta (02:51): 9 minutos. Isso não é o tempo de um desenvolvedor que chega
novo ao código, e não vai para o texto como tal.

**O que vazou, e é o resultado mais útil da rodada.** Nenhuma linha do
aplicativo mudou, mas a camada não estava tão limpa quanto o contrato dizia:

1. **Um campo fora do contrato.** O turno manda ao aplicativo um `rotulo`
   legível de cada domínio, que o `ProvedorDeDominio` de `base.js` não
   documentava. Quem descobriu foi o teste de pronúncia, não a leitura do
   contrato. Agora está no contrato.
2. **Um defeito latente na camada de voz.** O corte da primeira frase partia
   na vírgula decimal: "5,6 quilômetros" saía "5, 6" na tela e na voz. O
   manual quase não fala número com vírgula, então ninguém tinha visto; o
   domínio numérico mostrou no primeiro turno. Corrigido em cfcdfdf (14
   linhas a mais e 3 a menos em `src/conversa/frases.js`), com teste que
   falha por asserção sem a correção. É custo da camada, não do domínio, e
   se reporta separado.
3. **A G089 foi para o manual.** "qual foi minha velocidade media" não tem
   palavra do vocabulário portado, e o manual passou do limiar com ela. O
   manual respondendo pergunta de telemetria é o modo de erro do roteador que
   a ADR 6 previa ("perguntar ao domínio errado"). Não se acrescenta palavra
   para consertar nesta rodada: a regra 2 vale, e acrescentar "velocidade"
   seria afinar no dev contra uma pergunta lida.
4. **O texto da recusa do roteador fala de manual.** "Não encontrei isso no
   manual do carro" sai de `roteador.js`, que deveria ser genérico. Com dois
   domínios, uma pergunta de telemetria recusada diria que não está no
   manual. Não foi mudado nesta rodada; fica anotado como acoplamento.
