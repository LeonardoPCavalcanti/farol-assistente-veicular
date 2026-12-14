# Discussões e issues do DAT, de 26/11 a 14/12/2026

Varredura de 14/12/2026 pela API do GitHub (REST para issues, commits, tags e
releases; GraphQL para discussões), só leitura. Atualizadas desde 26/11:
`facebook/meta-wearables-dat-android` com 27 issues e 27 discussões;
`facebook/meta-wearables-dat-ios` com 25 issues e 54 discussões. Nos dois
repositórios houve um único commit no período ("Release 1.1.1", 09/12). Corpo
e comentários lidos em cerca de 45 threads: todas as que tocam voice
invocation, áudio, Speech, país ou idioma, registro e verificação; das threads
antigas, só os comentários feitos a partir de 26/11. Complementa
`discussoes-dat-2026-11.md`. "Meta" abaixo é quase sempre `alexsinkmeta`;
"And" é o repositório Android e "D#" indica discussão (no Android, issue e
discussão dividem a mesma numeração: a #253 é issue, a #256 é discussão).

## O que mudou na plataforma

**DAT 1.1.1, de 08/12/2026** (CHANGELOG dos dois repositórios; commit
"Release 1.1.1" de 09/12; tag `1.1.1` no iOS). Uma única linha em Fixed:
"Fixed an issue that limited camera streams to 500 kbps even when the
connection could support a higher video bitrate." O resto do commit só troca
o número da versão (README, AGENTS.md, plugins, amostras). Nada muda em voice
invocation, Speech, áudio, idioma ou país. A API de releases do GitHub voltou
vazia nos dois repositórios; o Android não tem tags.

**Verificação obrigatória da conta de desenvolvedor, desde 09/12/2026.** Não
está no CHANGELOG; vem da documentação citada pela Meta: a conta do Wearables
Developer Center "must be verified through business verification (BV) or
identity verification (IDV) before you can use Developer Mode on the Meta AI
app or test your app or integration via release channels" (iOS D#402 e D#406).
A conta do Meta AI usada nos óculos precisa ser ligada em Team > Members >
Connect (iOS D#408). Houve falhas em série: foto do documento recusada pela
Persona sem canal de recurso (iOS D#400, com relatos de EUA, Alemanha, Grécia
e Marrocos), código de e-mail recusado, que a Meta admitiu ser "a problem on
our side" (iOS #401), e "Couldn't use this email" ao ligar a conta, que a
Meta diz ter corrigido em 11/12 e que ainda falhou para outros em 12 e 13/12
(iOS #407). O Meta AI responde "Developer mode needs a verified account"
(iOS #412).

**Publicação.** A Meta segue sem data: "we don't have anything to share on
early production publishing right now" (iOS D#391, 01/12; também And D#229 e
iOS D#264, 03/12). Um desenvolvedor da comunidade cita um post da Meta de
10/12 sobre abertura de submissões (iOS D#421 e #422); a Meta não confirmou
isso em nenhuma thread lida, e o post não foi aberto nesta varredura.

## Tabela das threads que tocam o Farol

| N.º | Data | Assunto | O que diz de novo | Quem afirma | Impacto no Farol |
|---|---|---|---|---|---|
| And issue #253 | 26/11 a 03/12 | Voice invocation não entregue, conta do Brasil | Meta pede para confirmar Voice Invocation em Experimental capabilities e uma versão criada depois disso; diz que a documentação não informa países nem idiomas | Meta; autor não respondeu | É o caso do Farol; ver seção abaixo |
| And D#256 | 26/11 a 07/12 | Permissão Voice Invocation não aparece | A opção apareceu depois de um e-mail para autenticar o perfil de desenvolvedor; com ela ligada, o comando faz o registro cair (UNREGISTERING) e nenhum `LaunchApp` chega | comunidade mediu; Meta respondeu | Liga a "permissão que some" à verificação da conta |
| And issue #267 | 10/12 | Gen 2, inglês, Beta com Voice Invocation ligada, DAT 1.1.1 | "there is no way to open the automesh vision app right now"; zero `LaunchApp`; a lista de idiomas mostra "English" sem a opção "English (US)" | comunidade, sem resposta da Meta | Falha também fora do Brasil, com inglês e tudo configurado |
| And D#186 | 14/12 | Chave "Launch with Hey Meta" ausente | App Beta conectado, Meta AI 302; os óculos mandam ativar no telefone, mas a chave não existe; inglês (US) também falhou | comunidade, sem resposta da Meta | Mais um bloqueio de configuração antes do app |
| And issue #245 | 26/11 a 03/12 (fechada) | Voice invocation chega ao app | Funcionou com Developer Mode desligado, Meta AI 300 e registro refeito; a primeira sessão falha com `DAT_APP_ON_THE_GLASSES_UPDATE_REQUIRED` enquanto o app é instalado nos óculos | comunidade mediu; Meta resumiu | Única receita de sucesso publicada; continua valendo |
| And D#225 | 03/12 | Recursos do DAT fora da lista de países (Türkiye) | "folks have had success with features across supported countries, with the exception of beta features like voice invocation"; suporte de idioma no Meta AI não confirma voice invocation nesse idioma; TTS pelo A2DP não precisa de voice invocation | Meta | Confirma que voice invocation é o recurso que falha por país ou idioma |
| iOS D#389 | 03/12 | "open [app]" inicia o Live AI | Frase do guia: "Hey Meta, start {YOUR APP NAME}"; o nome é a palavra-chave; evitar "AI" no nome; a documentação não diz se funciona em Developer Mode | Meta | Escolha do nome do app e da frase |
| iOS D#392 | 30/11 a 05/12 | Speech e "Hey Meta" | Com o Speech escutando, "Hey Meta" para de responder; a Meta não confirma se é esperado e recomenda escutar só em janelas curtas; "Speech and Voice Invocations aren't supported for this flow in production today" | comunidade relata; Meta responde | Reforça Speech só durante a pergunta |
| iOS D#365 e D#399 | 03/12 | Speech | Reconhecimento roda nos óculos; "Dev and beta only"; nenhuma palavra sobre idiomas | Meta | Nenhuma novidade sobre pt-BR |
| iOS D#402 e D#333 | 03/12 | Ray-Ban Meta Gen 3 | A lista de hardware do DAT não inclui Gen 3; o TTS do app toca nos alto-falantes pelo A2DP | Meta | O autor da #253 usa Gen 3; conferir o modelo antes de comprar |
| And issue #220 | 02 e 03/12 | HFP e áudio no stream | Áudio no stream é beta, só canais de desenvolvimento e beta, `audioCodec` marcado `@Unpublishable`; sem beamforming; com HFP aberto antes do stream não houve timeouts de foto | Meta e comunidade | Mantém o HFP como caminho do microfone |
| And issue #244 | 26/11 a 09/12 | Alto-falantes mudos com áudio no stream | Reproduz na 1.1.0; contorno: tocar pelo HFP (`USAGE_VOICE_COMMUNICATION`); Meta: "We're looking into this" | comunidade mediu; Meta investiga | TTS junto da captura no stream continua inviável |
| And issues #159, #181, #196 | 26/11 | HFP com câmera | Na 1.0.1, o microfone dos óculos pelo SCO não dá mais silêncio nem derruba o fps; ligar o microfone depois do primeiro quadro | comunidade | Receita útil se o Farol usar câmera |
| iOS D#366 | 03/12 | Saída HFP durante o stream | "the HFP route must be settled before the stream starts" (guia); a comunidade relata saída audível assim | Meta cita o guia; comunidade relata | Ordem de rota para o TTS |
| iOS issue #393 | 30/11 a 02/12 | Voice processing da Apple | Com voice processing ligado, nada toca nos óculos pelo HFP; a Meta não tem configuração confirmada | comunidade; Meta sem solução | Só iOS; registrar como risco geral do HFP |
| And D#255 | 03/12 | Áudio sem vídeo | O HFP não precisa de stream de câmera e usa beamforming; o áudio no stream exige câmera e é só beta | Meta | Confirma o HFP para o Farol |
| iOS D#400, D#408, D#421; issues #401, #407, #412, #414 | 02 a 14/12 | Verificação de 09/12 | Developer Mode e canais de teste exigem conta verificada e conta do Meta AI ligada; falhas na Persona, nos códigos e na ligação | Meta e comunidade | Novo pré-requisito para qualquer teste com óculos |
| And D#261, iOS D#406 | 07/12 | País da conta | Ligar conta de outro país "should work" se o país for suportado; a documentação não descreve restrição regional ao Developer Mode | Meta | Conta brasileira não aparece como impedimento declarado |
| iOS issue #415, And #247, #263 | 26/11 a 14/12 | Atualização do app nos óculos | `datAppOnTheGlassesUpdateRequired` sem caminho de atualização; permissões antigas presas nos óculos até desregistrar pelo app | comunidade; Meta orienta na #247 | Desregistrar e registrar de novo pelo app ao trocar de modo |

## Situação das #253 e #256

**And issue #253** (aberta). Depois dos logs do autor (26/11), a Meta respondeu
uma vez, em 03/12. Diz que, como o `simulateLaunchAppAction` chega ao
tratador e nenhuma tentativa real gera intent, o problema está "a step before
your app is launched". Pede para confirmar que Voice Invocation está marcada em
Experimental capabilities e que a versão do canal Beta foi criada depois disso,
e para testar "Hey Meta, start" com o nome do app. Sobre o Brasil: "The public
docs don't say which countries or assistant languages voice invocations
support, so I can't confirm whether the Brazil account or the Portuguese phrase
plays a part. There has been more success among English during the
Beta/Experimental phase of this feature." Não confirma nem nega lista de
permissão do lado do servidor, e manda o Application ID pelo suporte. O autor
não respondeu até 14/12. Causa em aberto.

**And D#256** (discussão, sem solução). A Meta respondeu em 03/12 e duas vezes
em 07/12. O autor relata que a opção Voice Invocation só apareceu depois de um
e-mail pedindo para autenticar o perfil de desenvolvedor; criou a versão 2.0.0
com Speech e Voice Invocation e testou em francês e inglês. O comando agora
derruba o registro (UNREGISTERING, depois REGISTERED de 7 a 18 s mais tarde) e
nenhum `LaunchApp` chega. A Meta: "There's no supported way for your app to
keep the voice invocation stream connected through unregistration, and DAT
doesn't guarantee that `LaunchApp` will be retried once the stream reconnects."
Notou `isDevMode: true` no log e pediu novo teste com Developer Mode desligado,
IDs reais e o app em segundo plano. Sem retorno do autor até 14/12.

## O que isso muda para o TCC

- Nada muda no diagnóstico do gatilho por voz: a 1.1.1 não toca em voice
  invocation (CHANGELOG), a #253 segue aberta sem causa, e a própria Meta
  escreveu que a documentação não diz quais países e idiomas o recurso suporta
  e que o sucesso tem sido maior em inglês (And #253, And D#225). Isso entra
  no texto como limitação declarada pelo fornecedor, não só como hipótese.
- A falha não é exclusiva do Brasil: há relatos novos com tudo configurado, em
  inglês, na Índia (And #267, Gen 2, DAT 1.1.1) e na França (And D#256), e um
  com a chave "Launch with Hey Meta" ausente (And D#186). O único sucesso
  publicado continua sendo a receita da And #245. Isso sustenta tratar o
  gatilho por voz como trabalho futuro dependente da plataforma.
- Qualquer teste futuro com óculos ganhou um pré-requisito: desde 09/12 o
  Developer Mode e os canais de teste exigem conta de desenvolvedor verificada
  (identidade ou empresa) e a conta do Meta AI ligada à organização (iOS D#402,
  D#406, D#408). A seção de trabalhos futuros deve citar esse passo; a
  verificação teve falhas em vários países (iOS D#400, #401, #407).
- A conferir antes da defesa: o autor da #253 usa Ray-Ban Meta Gen 3, modelo
  que a lista de hardware do DAT não inclui (iOS D#333, D#402). Se o texto
  citar a #253 como "o caso do Farol", vale dizer em qual modelo foi.
- Para o áudio nada muda: o HFP segue como caminho do microfone e da resposta
  falada (And D#255, iOS D#366), o áudio no stream segue só beta e emudece os
  alto-falantes (And #220, #244), e não houve nenhuma palavra nova sobre
  português no Speech (iOS D#365, D#399). Speech só durante a pergunta ganha
  mais um motivo: há relato de que, com o Speech escutando, "Hey Meta" para de
  responder (iOS D#392, não confirmado pela Meta).

## Não lido ou não confirmado

- O post da Meta de 10/12 sobre abertura de submissões, citado só por um
  desenvolvedor (iOS D#421, #422), e as páginas de documentação citadas
  (guia de voice invocations, verificação, lista de países).
- Anexos: imagens, logs e vídeos das threads.
- Discussões de iOS sobre MFi, criptografia, Display e Wi-Fi: só os títulos e
  as respostas da Meta que apareceram na busca por palavra-chave.
- A busca por "portugu", "brazil", "brasil", "pt-BR" e "locale" no texto
  baixado de todas as threads do período só achou a #253 e uma empresa
  portuguesa sem relação com idioma (iOS D#410).
