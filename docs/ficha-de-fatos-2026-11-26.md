# Ficha de fatos: capítulos 3 e 4 (Farol)

Lido no HEAD `d9c1062` em 26/11/2026. Abreviações: `SRV` = `servidor/src`, `APP` = `aplicativo/app/src/main/java/br/ufrn/assistenteveicular`, `TAB` = `docs/tabela-de-afirmacoes.md`, `PL` = `docs/rodadas/planos`. Quando documento e código divergem, vale o código (seção 8).

## 1. Visão geral

O sistema tem dois processos: um aplicativo Android em Kotlin (voz, tela, sessão com os óculos) e um servidor Node (roteador de domínios, recuperação, LLM e voz opcionais). O aplicativo não conhece domínio: fala só com o roteador, e `dominio`, `rotulo` e `fonte` são texto que a tela mostra (`APP/protocolo/Protocolo.kt:7-10`; `SRV/dominios/base.js:8-11`). O transporte é WebSocket em `/ws/dialogo`, JSON em quadro de texto, protocolo versão 1, conferido antes em `GET /saude` (`SRV/servidor.js:211,458`; `APP/rede/ClienteDialogo.kt:100,191`). Os óculos entram pelo Device Access Toolkit da Meta (mwdat): invocação por voz (`LaunchApp`) e capacidade Speech; a alternativa é o reconhecedor do Android no telefone (`APP/turno/Assistente.kt:133-146`). O servidor monta três domínios na ordem símbolos, manual, conect2ai, com estratégia "especificidade" (`SRV/montagem.js:79-89`). O LLM é opcional e fala a API de chat da OpenAI por HTTP com streaming (Groq, OpenAI ou local via Ollama/llama.cpp); o padrão é `nenhum` (`SRV/config.js:47-85`). A voz sai pelo TTS do Android ou por PCM sintetizado no servidor (Piper, ou Kokoro via Voicebox) (`SRV/provedores/voz.js:1-11`). As conversas vão para Postgres quando há `DATABASE_URL`; falha do banco nunca muda nem atrasa a resposta (`SRV/servidor.js:84`; `SRV/banco/gravador.js:1-2`).

## 2. Aplicativo Android

**Pacotes** (em `APP/`): `turno/` (`Assistente`, ViewModel que orquestra o turno; `Conversa`, `Avisos`, `Entrada`, `FimDaVoz`), `voz/` (portas e implementações), `oculos/` (`DetectorDeOculos`, `SessaoDosOculos`, `PortaoDoLancamento`), `rede/ClienteDialogo`, `protocolo/Protocolo`, `ui/` (telas Compose: `TelaEntrar`, `TelaPrincipal`, `TelaAjustes`, `ModoVoz`, `Mensagens`, `Tutorial`, `BoasVindas`, `Cabecalho`, `SinalDosOculos`, `Orbe`, `PistaNoturna`, `Tema`, `Marca`, `Movimento`, `Componentes`).

**Porta `EntradaDeVoz`** (`voz/EntradaDeVoz.kt:16-33`): `ouvir`, `parar`, `cancelar`, `fechar`; ouvinte com `comecouAFalar`, `nivel`, `parcial`, `terminouDeFalar`, `reconheceu(texto, confianca)`, `falhou`. Implementações: `ReconhecedorAndroid` (`SpeechRecognizer`, `pt-BR`, parciais ligadas; linha 35) e `FalaDosOculos` (Speech do DAT; o reconhecimento roda nos óculos e chega texto; `voz/FalaDosOculos.kt:39-42`, tradução em `LeitorDaFala`). `OrigemDaVoz` tem `TELEFONE`, `OCULOS`, `SIMULADOS` (MockDeviceKit com o reconhecedor do telefone) (`voz/OrigemDaVoz.kt`). O Speech segue o idioma do Meta AI e não tem campo de idioma (`FalaDosOculos.kt:34-37`).

**Porta `SaidaDeVoz`** (`voz/SaidaDeVoz.kt:35-49`): `falar(idTurno, texto)`, `tocar(idTurno, pcm, taxa)`, `calar`, `fechar`; ouvinte `comecouASoar`, `ficouEmSilencio`, `vozIndisponivel`. Uma implementação só, `Locutor` (linha 83): TTS do aparelho e PCM do servidor na mesma fila, em ordem.

**Estados.** `Voz` (anel da tela): `Pronto`, `Ouvindo(parcial, nivel)`, `Pensando`, `Falando` (`turno/Assistente.kt:33-38`). `Fase` de cada turno: `PENSANDO`, `RESPONDENDO`, `CONCLUIDO`, `INTERROMPIDO`, `FALHOU` (`turno/Conversa.kt:9`). Um toque só: ouve quando parado, para de ouvir, ou interrompe a resposta (`Assistente.kt:259-267`).

**Lançamento por voz.** O pedido chega por dois caminhos: o Intent da atividade (`isVoiceInvocationsIntent` em `MainActivity.kt:75,99`) e o `LaunchApp` da `VoiceInvocationsStream` (`oculos/SessaoDosOculos.kt:121`). `PortaoDoLancamento` deixa passar o primeiro e descarta o segundo dentro de `JANELA_MS = 1_500` (`oculos/Lancamento.kt:15-33`; 50 ms entre os dois no relato da discussão #209). Toda invocação é respondida uma vez; só começa a ouvir se `Voz.Pronto` (`Assistente.kt:152-159`).

**Telemetria do app** (ms desde a base do turno, relógio monotônico; `Assistente.kt:173,178,328-332,409`): `fim_de_fala_ms` (`onEndOfSpeech`), `comando_reconhecido_ms` (texto final), `ultima_voz_ms` (último nível 3 dB acima do piso, `turno/FimDaVoz.kt`), `parar_pedido_ms`, `pergunta_enviada_ms`, `primeira_parcial_ms` (parcial de `seq` 1), `primeiro_som_ms` (primeira amostra audível), `silencio_ms`. Três origens do TTFA, todas até `primeiro_som_ms` (`Assistente.kt:69-81`): do fim da fala ("o que o motorista sente"), do comando reconhecido ("a origem do Glasses2Car, o número de comparação"), do envio ("diagnóstico, e o único que a pergunta digitada tem"). A telemetria só sai quando o turno acabou e a fala silenciou (`telemetriaPronta`, linhas 66-67).

**Versões** (`aplicativo/gradle/libs.versions.toml`, `app/build.gradle.kts:12-22`): compileSdk 36, targetSdk 36, minSdk 31, Java 17, AGP 9.3.2, Kotlin 2.2.21, Compose BOM 2026.05.01 (Material 3), activity-compose 1.13.0, lifecycle 2.10.0, OkHttp 4.12.0, coroutines 1.10.2, mwdat 1.0.1 (`core`, `speech`, `mockdevice`), Robolectric 4.16. Tags git: `app-congelado-c1`, `app-congelado-c2`.

## 3. Protocolo app-servidor

- **Transporte:** `ws://<servidor>:8787/ws/dialogo`; porta padrão 8787 (`SRV/config.js:34`); quadro máximo 64 KiB (`SRV/servidor.js:437`); há também `/ws/monitor` (só escuta).
- **App para servidor** (`Protocolo.kt:101-136`; `SRV/conversa/conexao.js:91-117`): `pergunta` (`texto` até 1000 caracteres, `id_turno`, `id_sessao`, `origem`, `idioma`, `voz`, `confianca_asr`, `inicio_de_fala_ms`, `fim_de_fala_ms`; o servidor aceita ainda `id_bateria`, `observacao`); `interromper` (`id_turno`); `telemetria` (`id_turno`, `id_sessao`, `marcos`, até 20 números).
- **Servidor para app**, na ordem (`SRV/conversa/turno.js:104-106,151,174,212,217`; `servidor/README.md`, "Protocolo do WebSocket (versão 1)"): `sessao`, `alerta`, `parcial` (uma por frase, `seq` de 1, `texto_falado` opcional), `audio` (`seq`, `formato` pcm_s16le mono, `dados` em base64; só com `voz: true`), `resposta` (texto completo, `fonte`, `dominio`, `rotulo`, `confianca`, `id_sessao`), `fim` (`interrompido`, `telemetria`), `erro` (`erro`, `fala`).
- **Fluxo frase a frase:** todo turno gera `parcial`; a primeira frase é partida numa vírgula até 90 caracteres (`turno.js:13-16`); cada frase começa a sintetizar ao fechar, e o áudio n só sai depois do n-1.
- **Interrupção:** `AbortController` por turno; turno interrompido termina com `resposta` (o que saiu) e `fim` com `interrompido: true`; conexão que cai aborta os turnos dela (`conexao.js:55-61,177-193`).
- **Sessão e reconexão:** a sessão não é a conexão; vem no `id_sessao` de cada pergunta (`conexao.js:44-46`). O app reconecta com espera `min(30, 2^min(tentativa,5))` s e ping de 20 s (`ClienteDialogo.kt:48,109,207`).
- **Autenticação** (`SRV/acesso.js:103-108`): `Origin` ausente ou do próprio servidor; loopback com `Host` local passa; de fora, `Authorization: Bearer <API_TOKEN>` (comparação em tempo constante) ou cookie `farol_sessao` = validade + HMAC-SHA256 do token, 12 h, HttpOnly, SameSite=Strict (linhas 22-28, 59-67). Sem `API_TOKEN`, nada de fora passa. `/entrar` limita 8 erros em 15 min (linha 113).

## 4. Servidor

**Montagem** (`SRV/montagem.js:79-89`): `[simbolos, manual, conect2ai]`, estratégia `"especificidade"`: responde o primeiro domínio que suporta a pergunta e passa do limiar; confiança entre domínios não é comparável (`SRV/dominios/roteador.js:13-24,69-78`). Abaixo do limiar em todos, recusa: "Nao encontrei isso no manual do carro. Prefiro nao arriscar um palpite." (linha 106). Opções padrão (`SRV/config.js`): `limiarConfianca` 0,275 (146); `casamentoConect2ai` "palavra" e manual antes do conect2ai, braço A3, desde 05/11 (165-166); `guardaDeSeguranca` ligada (178); `alertaEmTodos`, `alertaNaRecusa`, `reivindicacao`, `buscaVizinhos`, `buscaSecao` desligados (152-174).

**Contrato do domínio** (`SRV/dominios/base.js:19-32,47-57`): `nome`, `rotulo`, `descreve()`, `responder(pergunta, contexto)` devolve `texto`, `fonte`, `confianca`, `suportada`, e opcionais `alerta`, `fluxo`, `pendencia`.

**Símbolos** (`SRV/dominios/simbolos.js:1-27`): sem modelo; casa a descrição do motorista com a APARÊNCIA (`dados/aparencia.json`) e responde com o SIGNIFICADO do manual; exige pista de luz ou cor; pergunta de volta (cor, desenho) com `pendencia`; alerta literal "O manual marca esta luz como Nao prosseguir. Pare em local seguro." (linha 145).

**Manual** (`SRV/dominios/manual.js`): BM25 próprio, k1 1,5 e b 0,75 (`SRV/busca/lexical.js:9-10`); tokenização em minúsculas, sem acento, só letras e dígitos, descarta termos de até 2 letras e palavras vazias (20-27). Expansão de consulta por vocabulário escrito à mão (73 chaves em `dados/vocabulario.json`), aplicada à consulta, nunca ao índice (`SRV/busca/vocabulario.js:7-9`). Recupera 4 trechos (`manual.js:238`). Confiança = cobertura × (0,5 + 0,5 × min(1, BM25/12)) (117-122); a cobertura é a do primeiro trecho, por termo do usuário com crédito de sinônimo, ponderada por IDF, vezes massa `cobertos/(cobertos+7)` (`vocabulario.js:70-114`). Vizinhos e seção (orçamento de 20.000 caracteres, só pergunta "como...") existem e estão desligados (`manual.js:147-153`). **Corte 0,275:** reescolhido em 26/10 só no dev, com custo declarado antes (responder fora de escopo custa 10 vezes recusar pergunta legítima), menor custo na curva com a constante 7 (`config.js:125-146`; `PL/2026-10-26-limiar-por-classe.md`). **Híbrido:** opcional (`EMB_PROVEDOR`), `multilingual-e5-small` (384 dimensões, 791 vetores em `dados/vetores.json`), cosseno, top 20, fusão por rank recíproco com constante 60 (`SRV/busca/vetorial.js:88`; `manual.js:77`); a confiança continua lendo o BM25 do vencedor; se o provedor cai, segue lexical. Sem LLM a fala é "Isso está no manual do Polo, na página N." (`manual.js:316`).

**Alerta de parada e guarda:** o alerta não é gerado pelo modelo; sai literal quando o primeiro trecho casa `/não prosseguir|parar o veículo|desligar o motor/` (`manual.js:28,303-305`). Guarda: se a pergunta cita um de 17 termos de componente (`TERMOS_DE_PARADA`, linhas 109-110) e o manual fica abaixo do limiar, o roteador encerra a busca e recusa (`roteador.js:81-85`).

**Conect2ai** (`SRV/dominios/conect2ai.js:25-31,92-125`): três intenções (comportamento, emissão, resumo) por vocabulário portado do `VoiceIntent.swift` do Glasses2Car; confiança constante 1; sem LLM; lê `dados/telemetria/telemetry_trip2.csv`; diz "não registra" para emissão e comportamento.

**Conversa** (`SRV/conversa/memoria.js:12-16`; `dialogo.js`): memória só em processo; pendência vale 60 s e uma resposta; sessão ociosa some em 30 min; a resposta curta é juntada à pergunta original e devolvida ao domínio que perguntou; palavra de pergunta ("qual", "onde"...) descarta a pendência; oferta "Quer que eu continue?" seguida de sim curto continua o procedimento. Resposta vazia vira "Nao consegui montar uma resposta agora. Pode repetir a pergunta?". Corretor de palavra mal ouvida entra antes dos domínios (`montagem.js:93-100`).

**LLM** (`SRV/provedores/llm.js`; `config.js:47-85`): `POST {base}/chat/completions`, `stream: true`, temperatura 0,2 (ou `LLM_TEMPERATURA`), `max_tokens` 400 (linha 21). Groq: `openai/gpt-oss-20b`, `reasoning_effort` "low"; OpenAI: `gpt-4o-mini`; local: `qwen2.5:1.5b-instruct` em `localhost:11434/v1`. Prazo de silêncio de 10 s (60 s no local). Instrução (`SRV/dominios/contexto-manual.js:57-66`): assistente de bordo de um Polo 1.0 TSI 2019; responder só dos trechos; recusar com "Nao encontrei isso no manual do carro."; nunca inventar número, prazo ou procedimento; no máximo duas frases curtas (variante padrão `duas-frases`); terceira pessoa.

**TTS:** `VOZ_PROVEDOR` `nenhum` (padrão, o app fala com o TTS do Android), `piper` (`pt_BR-faber-medium.onnx`, processo Python persistente) ou `voicebox` (Kokoro, voz `pf_dora`, 24 kHz) (`config.js:183-199`). **ASR:** não há provedor de ASR no servidor; o reconhecimento é do app (Android ou Speech do DAT). Whisper e Silero existem só nas ferramentas de bancada.

**Banco** (`servidor/banco/migracoes/001` a `004`): `sessao` (id, origem, commit_git, config, id_bateria, observacao, datas), `turno` (pergunta, confianca_asr, pergunta_combinada, dominio, texto, fonte, confianca, suportada, ambiguo, urgencia, alerta, simbolo_id, candidatos, pendências, `marcos` jsonb, erro, commit_git, interrompido), `julgamento` (avaliador, classe, nota), mais `migracao`. Marcos do app entram em `marcos.aplicativo`. **`.env`:** o servidor não lê o `.env`, para que provedor e chaves não mudem o modelo medido em silêncio; a exceção é a linha `API_TOKEN` (`config.js:6-31`; `servidor/README.md:608`).

## 5. Dados

- **Manual:** `manual-polo-2019.pdf`, 271 páginas de PDF, deslocamento de página 2, 791 trechos (`id`, `pagina`, `pagina_pdf`, `texto`, `secao`), páginas 11 a 251, indexado em 16/10/2026 (`servidor/dados/indice.json`).
- **Símbolos:** 35 (`id`, `cor`, `significado`, `nao_prosseguir`, `paginas_manual`, `pagina_tabela`, `imagem`); 7 com `nao_prosseguir` (`dados/simbolos.json`); mais `aparencia.json` e `orientacao.json`.
- **Gabarito** (`dados/gabarito.csv`): 90 linhas; colunas `id, pergunta, pergunta_en, resposta_referencia, dominio_esperado, modalidade, fonte_canonica, fora_de_escopo, variante_de, simbolo_id, alerta_esperado, conjunto`. Dev 62: manual 24, símbolos 20, fora de escopo 14, conect2ai 4. Reserva 28: manual 11, símbolos 10, fora de escopo 6, conect2ai 1. `alerta_esperado` preenchido em 8 (todas dev); `variante_de` em 12; modalidade "voz" nas 90.
- **Sondas** (`dados/sondas/`): `alerta.csv` 14, `dois-turnos.csv` 14, `guarda.csv` 24, `interferencia.csv` 26, `reivindicacao.csv` 24.
- **Registro** (`dados/registro/experimentos.jsonl`, 2.604 linhas): uma linha por métrica com `data`, `commit` (`+mod` se árvore suja), `ferramenta`, `conjunto`, `config`, `metrica`, `acertos`, `total`, `valor`, `ic`. Só de acréscimo (`servidor/README.md`, "Registro de experimentos"). Conferência por refazer: `node ferramentas/conferir-afirmacoes.mjs` (58/58 e depois 100/100 em 31/10; TAB:19-22).

## 6. Metodologia como praticada

**Hipóteses** (`docs/mapa-do-tcc.md:24-68`, títulos literais): "H1, a camada é camada (Q5)"; "H2, determinístico primeiro (Q4)"; "H3, recuperar antes de gerar (Q4)"; "H4, mais contexto troca acionável por cautela (Q4)"; "H5, a latência que o desenvolvedor controla está na geração e na voz (Q3)"; "H6, escolher entre recuperadores rende mais que melhorar um (Q4)" (declarada "Hipótese, sem medida"). Cada plano traz ainda "Previsões, antes da medida" (P1..Pn).

**Cinco classes** (`SRV/api.js:8-12,29-35`; arquitetura, seção 10.2): correta e fundamentada, "bate com o gabarito e cita a fonte certa"; correta sem fundamento, "acerta mas nao cita, ou cita fonte errada"; incorreta, "diverge do gabarito"; recusa correta, "nao havia suporte e o assistente recusou"; recusa incorreta, "havia suporte e o assistente recusou". Kappa de Cohen em `api.js:77`.

**Métricas objetivas:** roteamento, manual respondido, recusa certa, símbolo certo, página no primeiro trecho e nos 4, falso alarme e recall do alerta, roubo de rota, WER, específico inventado (piso).

**Estatística** (`PL/2026-10-31-rigor-estatistico.md`; TAB:170-219): Wilson 95% para proporção isolada; McNemar exato para dois braços nas mesmas perguntas, com pares para poder 0,8 (Connor, 1987); sensibilidade com mid-p (Fagerland e outros, 2013). "Não significativa" se escreve como falta de poder.

**Ruído:** perguntas do dev sintetizadas (Piper e Kokoro, com e sem texto acentuado); ruído rosa e cabine real DEMAND TCAR (Thiemann, Ito e Vincent, 2013), calibrados na mesma SNR da banda de 300 a 3400 Hz; SNR 20, 10, 5, 0 e -5 dB, 3 sorteios; ASR Whisper small local e whisper-large-v3-turbo (Groq); canal de 8 kHz do HFP simulado por reamostragem, sem codec; portão de voz Silero v6 (`PL/2026-11-04-ruido-de-cabine.md`, `2026-11-05-banda-estreita.md`, `2026-11-05-portao-de-voz.md`). Não é o reconhecedor do Android nem a cabine do Polo.

**Latência:** alvo TTFA abaixo de 2 s (ADR 7); o servidor mede `ttfa_artigo_ms` (comando reconhecido ao primeiro áudio enviado) e `ttfa_percebido_ms` (fim da fala ao primeiro áudio enviado) (`SRV/telemetria/cronometro.js`); bancada `npm run latencia` no mesmo notebook do servidor.

**Painel simulado** (`PL/2026-11-06-painel-simulado.md:17-47`): 35 recortes × 7 condições (noite, dia, desfoque, pequena, inclinada, jpeg, multipla) = 245 imagens, semente fixa; braço B1 molde determinístico, braço B2 visão na nuvem.

**Segundo domínio:** 0 linha no aplicativo, 2 de fiação no servidor (TAB:90-91); provedor de 104 linhas e horas não cronometradas (`docs/mapa-do-tcc.md`, Q5).

**Regras de processo:** plano com previsões e commit antes da medida; app congelado por tag; reserva só em marco, uma rodada, sem mudar parâmetro depois, saída sem o texto das perguntas (`PL/2026-11-26-marco-da-reserva.md`, "Regras"); número sem linha na tabela não vai para o texto (TAB:3-6).

## 7. Números prontos

| Afirmação | Valor | Conjunto | TAB (linha) |
|---|---|---|---|
| Roteamento, sem LLM | 45/62 [60%, 82%] | dev | 43, 183 |
| Manual respondido, sem LLM | 8/24 [18%, 53%] | dev | 44, 184 |
| Recusa certa | 14/14 [78%, 100%] | dev | 45, 185 |
| Símbolo certo | 19/20 [76%, 99%] | dev | 46, 186 |
| Página certa no primeiro trecho | 13/24 [35%, 72%] | dev | 35, 180 |
| Página certa nos 4 trechos | 20/24 [64%, 93%] | dev | 36, 181 |
| Corte 0,275 passa das certas no primeiro trecho | 6/12 | dev | 39 |
| Roteamento, reserva contra dev | 21/28 (75%) [57%, 87%] contra 45/62 (73%) | reserva e dev | 62 |
| Recusa fora de escopo | 6/6 [61%, 100%] | reserva | 63 |
| Símbolos roteados e corretos | 10/10 e 10/10 [72%, 100%] | reserva | 65 |
| Manual roteado sem LLM | 4/11 contra 8/24 | reserva e dev | 66 |
| Falso alarme de parada | 0/28 [0%, 12%] | reserva | 68 |
| Com LLM (0,10), lexical: recusa; atendimento | 11/14; 12/24 (**provisório**, juiz A) | dev | 47, 48 |
| Com LLM (0,10), híbrido: recusa; atendimento | 12/14; 11/24 (**provisório**) | dev | 49, 50 |
| Incorreta, S3 contra S5 | 5/15 contra 2/15 (**provisório**) | dev, 15 de ação | 82 |
| Executável, S3C contra S5; McNemar | 13/15 contra 11/15; b 2, c 0, p 0,500 (**provisório**) | dev | 80, 198 |
| Específico inventado, braço N | 3/25 [4%, 30%] (piso) | dev | 139, 192 |
| Vocabulário "36% para 56%" (top-1) | **armadilha**, pré-partição | 30 perguntas | 51 |
| Híbrido 80% contra lexical 76% (top-5) | **armadilha** | pré-partição | 52 |
| Linhas no app; fiação no servidor | 0; 2 | repositório | 90, 91 |
| Telemetria roteada; roubo de rota | 3/4 [30%, 95%]; 0/58 [0%, 6%] | dev | 92, 93 |
| Guarda de segurança, G0 contra G1 | 8/10 contra 0/10; dev 45/62 nos dois | sondas Q01 a Q24 | 108 |
| Alerta em dois turnos, sondas novas | 6/7; 0/7 de alarme falso | sondas N01 a N14 | 106 |
| Caminho do manual, 31/10: TTFT, 1ª frase, TTFA de artigo, fim | medianas 638, 662, 774, 992 ms (p90 731, 766, 954, 1211) | dev, 24 (Groq, Piper) | 160 |
| Idem, 04/11, lexical | 846, 996, 1203 ms (p90 1797, 2000, 2322) | idem | 161 |
| Idem, 04/11, híbrido | 845, 880, 1061 ms (p90 1634, 1677, 1814) | idem | 162 |
| TTFA de artigo só das respondidas | 964 ms (n 20) contra 999 ms (n 23) | dev | 163 |
| Turnos acima de 2 s, três rodadas | 0/24, 1/24, 3/24 | dev | 165 |
| TTFA sem LLM (mediana) | 153 ms, n 21 | bancada | 230 |
| Fim da fala decidido pelo app (B0) | 296 ms, n = 10 (**provisório**) | celular | 167 |
| WER limpa, small / turbo (Piper) | 22,0% e 14,1% | dev | 114 |
| WER SNR -5, rosa / cabine: small; turbo | 42,6% / 21,6%; 18,5% / 7,7% | dev | 122 |
| 8 kHz, turbo, SNR -5: WER; manual | 7,7% contra 20,6%; 7/24 contra 3/24 (p 0,125) | dev | 124 |
| Portão Silero, cabine SNR -5, barradas | 13/62 (larga) e 27/62 (estreita) | dev | 128 |
| Sem fala, turbo: texto; turno fantasma | 62/62; 0/62 | dev, 5 condições | 126 |
| Mid-p nos 39 McNemar | 0 de 23 cruzam 0,05; 1 de 16 descritivos | registro | 202-208 |

## 8. Divergências e lacunas

1. **Módulos do app:** a arquitetura (seção 4.1) lista `dat/DatBootstrap`, `dialogo/MaquinaDeTurno`, `EntradaSpeechDAT`, `EntradaHfpAndroid`, `SaidaStreamHttp`, `SaidaVoicebox`, `telemetria/Cronometro`; nada disso existe. O código tem `turno/Assistente`, `oculos/SessaoDosOculos`, `ReconhecedorAndroid`, `FalaDosOculos`, `Locutor`. Não há classe de entrada por HFP.
2. **Máquina de estados:** a seção 5 descreve ACORDANDO, ESCUTANDO, PENSANDO, FALANDO, INTERROMPIDO, OCIOSO; o código tem `Voz` com 4 estados e `Fase` com 5.
3. **Conect2ai:** o comentário (`conect2ai.js:22-24`) e o padrão do parâmetro dizem substring; a montagem de produção usa palavra inteira.
4. **Comentários com números de armadilha:** `vetorial.js:7-20`, `manual.js:79-80` e o README citam 36%/56% e 80%/76% (pré-partição). `config.js:129` diz "simbolos 20/20"; a tabela dá 19/20.
5. **Painel simulado:** o registro tem só o braço molde (linhas 2421-2432 e 2593-2604: total 200/245, noite 33/35, dia 31/35, desfoque 24/35, pequena 33/35, inclinada 24/35, jpeg 27/35, multipla 28/35). Sem linha na tabela de afirmações; braço B2 sem linha no registro.
6. **Kappa:** só o 0,04 em `docs/ameacas-a-validade.md` (I3, linha 99), sem linha na tabela; o kappa depois da definição na tela não foi medido.
7. **Latência no aparelho:** o plano de 26/11 não tem seção de resultado nem linha no registro; os "489 ms" não vão para o texto (TAB:241-243).
8. **Kanban:** datado de 05/11; o cartão C1 segue aberto apesar da medida de 31/10, e pede "horas até o primeiro turno", que não foram cronometradas.
9. **Mapa contra tabela:** o mapa cita guarda "1/8" e TTFA das respondidas "776" na primeira rodada; a tabela só tem 8/10 contra 0/10 e 964/999.
10. **Reserva:** nenhuma das 28 tem `alerta_esperado`; o marco mede só falso alarme, não recall do alerta. Telemetria na reserva é 1 pergunta (armadilha, TAB:69).
11. **DAT:** o app compila com mwdat 1.0.1; `docs/discussoes-dat-2026-11.md` trata da 1.1.0.
12. **Sem linha de registro:** detector sem dicionário 8/11 ("a rastrear", TAB:151); silêncio do reconhecedor 1015 contra 1028 ms (TAB:152); "70% para 97%" (TAB:238-240).
13. Wilson e McNemar vivem em `servidor/ferramentas`, não em `SRV/telemetria/estatistica.js` (que tem percentil, mediana e regressão).
