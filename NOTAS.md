# Assistente veicular por voz em óculos inteligentes

Trabalho de Conclusão de Curso. Leonardo Pessoa Cavalcanti, Engenharia de
Computação, UFRN. Orientador: Prof. Dr. Ivanovitch Medeiros Dantas da Silva.

Regras e decisões já medidas que o código materializa. Quebrar uma delas sem
perceber custa semanas.

---

## 1. A pergunta de pesquisa

> Óculos inteligentes de consumo podem funcionar como interface de voz
> reutilizável para aplicações de terceiros em Android, com latência e acurácia
> compatíveis com uso ao volante?

**A contribuição não é o assistente do carro. É a camada.** O assistente
veicular é o estudo de caso; um segundo domínio, bem menor, prova que a camada
é camada. Três números respondem a pergunta:

1. **Latência.** Segundos até o começo da fala, comparada com os 440 ms e 390 ms
   do Glasses2Car (IEEE WPMC 2026) pela **mesma definição de TTFA**.
2. **Acurácia.** Contra o gabarito, em cinco classes. *Uma resposta veloz e
   errada é pior que nenhuma resposta.*
3. **Custo de estender.** Linhas e horas para plugar um domínio novo, com
   **alvo de zero linha alterada no aplicativo Android**.

Veículo do estudo de caso: **VW Polo 1.0 TSI 2019 automático**, o mesmo do
artigo. **Desde 06/11/2026 não há carro disponível**, e não haverá: nenhuma
medida depende de veículo. O cenário real se simula com imagens de painel
(trilha D no kanban) e com ruído de cabine gravado. A falta do teste em campo
está declarada como ameaça E6.

---

## 2. Regras que não se quebram

Se uma mudança conflitar com uma destas, pare e pergunte.

**O texto que o motorista ouve sai do manual, nunca de um modelo.** O LLM
reescreve para soar falado; não acrescenta fato. Na trilha de imagem, o modelo
de visão só aponta qual símbolo é; o que se fala sai da tabela do manual.

**Alerta de segurança é determinístico.** Texto que decide se alguém para o
carro é emitido literal pelo servidor. Medido: perguntado se podia seguir com a
luz de temperatura acesa, um modelo de 1,5B respondeu "não posso continuar
dirigindo", em primeira pessoa. Veja `PARADA` em `src/dominios/manual.js`.

**O domínio não conhece voz. O aplicativo não conhece domínio.** O contrato está
em `src/dominios/base.js`. Se plugar um domínio exigir tocar no Android, a
abstração falhou, e isso é achado a reportar.

**Nunca treinar modelo para saber fatos.** Fundamentação, não treinamento.
Ajuste fino só para **forma** da resposta, e só depois de a medida mostrar que o
problema é de forma.

**Não ajustar nada ao gabarito, inclusive arquivos de dados.**
`dados/vocabulario.json` e `dados/aparencia.json` parecem dado, mas são o que
mais move o número. Acrescentar um sinônimo porque a G037 falhou é ajustar ao
teste.

```bash
npm run avaliar                            # DEV, 62 perguntas, use à vontade
node ferramentas/avaliar.mjs dev reserva   # RESERVA, 28, só em marco
```

**Afine no dev, reporte na reserva.** A partição respeita grupos de variante. A
reserva aberta em 23/10 (93% contra 82% do dev) **não prova ausência de
ajuste**: o limiar de 22/10 foi escolhido com a reserva dentro. A medida da
reserva que vale é a do marco.

Prefira varrer o parâmetro e reportar a curva (`ferramentas/varrer-limiar.mjs`)
a escolher um valor e justificar depois.

**Medir antes de otimizar.** Hipótese se registra antes, mede-se depois, e
refutação se reporta.

**Dado gravado só recebe acréscimo.** `dados/registro/experimentos.jsonl` e os
congelados de `dados/julgamento/` nunca se reescrevem. `dados/julgamento/lacrado`
não se abre. O histórico foi reescrito em 06/11 (só mensagens de commit): SHA
antigo citado no registro se resolve por `docs/mapa-de-commits.txt`.

---

## 3. Onde estão os números

Os números atuais estão em `docs/tabela-de-afirmacoes.md`, cada um com a linha
do registro que o sustenta, e `npm run conferir` refaz a conta. Planos com a
hipótese de cada rodada em `docs/rodadas/planos/`, o que saiu delas em
`docs/rodadas/relatorios/`. Ameaças à validade em `docs/ameacas-a-validade.md`.

---

## 4. Mapa do código

```
servidor/
  src/dominios/base.js          CONTRATO. O arquivo mais importante do projeto.
  src/dominios/simbolos.js      descrição do motorista -> símbolo
  src/dominios/manual.js        recuperação sobre o manual + redação falada
  src/dominios/roteador.js      escolhe o domínio, ou recusa
  src/busca/                    BM25, vocabulário, embeddings e fusão por rank
  src/provedores/               LLM (Groq, OpenAI, local) e voz (Piper, Voicebox)
  src/telemetria/cronometro.js  TTFA do artigo e TTFA percebido
  src/conversa/                 memória de sessão e pergunta de volta
  src/banco/                    turnos em Postgres, opcional
  src/acesso.js                 loopback, ou token de fora
  src/servidor.js, src/api.js   HTTP, WebSocket e rotas do console
  web/                          console, monitor, conferência, entrada
  ingestao/                     PDF -> trechos com página -> vetores
  ferramentas/                  avaliar, varrer, congelar, juízes, medidas, latência
  dados/                        índice, símbolos, gabarito, julgamentos, registro
aplicativo/                     Android; regras próprias em aplicativo/NOTAS.md
docs/                           arquitetura (ADRs), kanban, mapa do TCC, rodadas
monografia/                     abnTeX2, modelo UFRN
```

Quase toda decisão não óbvia tem comentário dizendo o que foi medido e o que
aconteceu quando se tentou diferente. Leia antes de mudar a linha. Comentário
explica *por quê*, com número quando houver.

---

## 5. Plataforma da Meta

Detalhe em `docs/discussoes-dat-1.0.md` e no kanban (B0.1 a B0.3).

- **DAT 1.0** (24/09/2026) trouxe tudo o que o trabalho usa: Speech, Inputs,
  `Camera.photo`, `batteryLevel`, voice invocation. A 1.0.1 está no Maven
  Central.
- **Gatilho por voz validado só em English (US)** (#209). Daí a ADR 10.
- **Developer Mode e release channel são mutuamente exclusivos no Android.**
  Developer Mode dá as capacidades, mas não o lançamento por voz, que depende do
  registro do app no Developer Center.
- **Speech e Inputs são beta**, só nos canais development e Beta.
- **Declare `BLUETOOTH_SCAN`.** A falta dela é a causa número um de sessão que
  falha em silêncio.

### Protocolo de congelamento

O aplicativo chegou ao primeiro turno com um domínio só; a tag
`app-congelado-c1` marca esse binário. O segundo domínio entrou no servidor em
commit isolado, e o binário da tag, sem recompilar, roda contra ele. Funcionar é
a demonstração; o `git diff --stat` é a medida do custo.

---

## 6. Como rodar e como medir

```bash
cd servidor
npm install && npm start          # console em http://localhost:8787
npm run avaliar                   # as 4 métricas objetivas
npm run varrer                    # curva do limiar de recusa
npm test                          # os de banco pedem DATABASE_URL_TESTE
npm run conferir                  # confere a tabela de afirmações contra o registro
docker compose up -d              # Postgres opcional; senha em servidor/.env
```

Funciona sem chave de API. Para respostas redigidas: Groq (`LLM_PROVEDOR=groq`,
chave no `.env`) ou Ollama local. Veja `COMECE-AQUI.md`.

**Mudou recuperação, confiança, prompt ou roteamento: `npm run avaliar` antes e
depois, com os dois números na mensagem do commit.**

---

## 7. Versionamento

O histórico é evidência do desenvolvimento e mede o custo de estender.

- Mensagem `area: o que mudou`, em minúsculas. Métrica que mexe vai com antes e
  depois.
- **Nunca commitar** `.env`, `node_modules/`, o PDF do manual, o `.onnx`,
  `dados/vetores.json`. Antes de push, procurar chave no histórico inteiro:

  ```bash
  git log -p --all | grep -nEi "sk-[a-z0-9_-]{20,}|gsk_[a-z0-9]{20,}" \
    | grep -v "sk-teste-nao-pode-vazar" && echo "ACHOU CHAVE, pare"
  ```

- **Datas no horário de Natal** (UTC-3).
- **Marcos recebem tag.**
- O repositório mora em `C:\dev\assistente-veicular`, fora do OneDrive, que já
  causou perda silenciosa. Só uma pessoa escreve no repositório por vez, e todo
  commit de documentação passa por `git diff` lido antes.
- CI no GitHub Actions: `servidor` (npm test) e `aplicativo` (testes de
  unidade), só na main e em PR, cada um filtrado pela própria pasta.
- **O repositório é privado e fica privado por enquanto.** Os 35 recortes de
  símbolo em `dados/simbolos/` vêm do manual da Volkswagen, com a fonte em
  `simbolos.json`; se um dia abrir, a decisão passa pelo orientador.

---

## 8. Pendências que só o Leo resolve

- **Os 35 textos de orientação** em `dados/orientacao.json`: conferir contra o
  manual. Orientação errada sobre luz de advertência é risco.
- **As descrições de aparência** em `dados/aparencia.json` foram escritas
  olhando os recortes do manual; conferir na aba Catálogo do console.
- **Julgamento cego** (S3C, S5 e as 48) no console.

Limites conhecidos: a confiança heurística do manual tem teto (um trecho
86/77/80, quatro 78/83/45); a busca híbrida a descalibra, então híbrido pede
LLM. O manual usa fonte de ícones na área de uso privado do Unicode; o filtro
está em `limpo()` em `src/dominios/simbolos.js`.

---

## 9. Como escrever

- **Sem travessões em prosa**, em código, documentação e texto do TCC.
- Português do Brasil. Identificadores e comentários sem acento; prosa em
  markdown com acento normal.
- Nomes de domínio em português: `ProvedorDeDominio`, `recuperar`, `confianca`.
