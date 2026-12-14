# Kanban do TCC: assistente veicular por voz em óculos inteligentes

Leonardo Pessoa Cavalcanti, Engenharia de Computação, UFRN. Orientador: Prof. Dr. Ivanovitch Medeiros Dantas da Silva.

Estado do quadro em 26/11/2026 (o bloco abaixo); os cartões guardam o texto de 05/11 e 06/11. Desde 24/10 o detalhe de cada entrega está no plano dela, em `docs/rodadas/planos/`, e os números que vão para o texto estão em `docs/tabela-de-afirmacoes.md`.

---

## Estado em 26/11/2026

**Decisão de escopo (26/11):** os óculos ficam para o fim e podem virar trabalho
futuro. O trabalho se fecha com o que se mede sem eles: servidor, aplicativo no
telefone, bancada de voz e painel simulado. Só o autor testa; não há
participantes, e o cartão E1 (comitê de ética) se fecha com essa declaração na
metodologia.

| Cartão | Situação em 26/11 |
|---|---|
| A2, A2b, A3, A4, A5 | feitos (ver FEITO); a seção "PRÓXIMO" abaixo é histórica |
| **Reserva** | marco medido em 26/11: roteamento 21/28 contra 45/62 do dev; as seis previsões confirmadas (`planos/2026-11-26-marco-da-reserva.md`) |
| C1 | feito em 31/10 (0 linha no aplicativo); horas não cronometradas, declarado |
| B0.2, B3, B4, B5, B6, B8, B10, D1, D2 | dependem dos óculos: trabalho futuro se não houver sessão com eles |
| B7 | latência no aparelho pelo Wi-Fi, pergunta digitada, em medida (`planos/2026-11-26-latencia-no-aparelho.md`); o TTFA do fim da fala fica para os óculos |
| D3 | painel simulado: molde 200/245 (06/11, refeito em 26/11); braço de visão em medida |
| E2, E3 | capítulos 2, 3 e 4 escritos; E4 (resultados) e conclusão em escrita |
| E1 | fechado: só o autor testa |

**O que mudou fora do repositório** (`docs/discussoes-dat-2026-11.md`): DAT 1.1.0
em 20/11; issue #253, de conta brasileira, com o lançamento por voz sem chegar
ao aplicativo mesmo em inglês e sem resposta da Meta; a Meta só validou o
lançamento com o assistente em inglês; um relato de que o Speech não suporta
português. O risco "Gatilho por voz" da tabela de riscos sobe para alto.

**Achado de 26/11 no aparelho:** a telemetria saía antes do primeiro som nos
turnos sem LLM; corrigido com teste, tag `app-congelado-c2`.

---

## A frase que organiza o quadro

> A contribuição não é o assistente do carro. É a camada.

Óculos inteligentes de consumo como interface de voz reutilizável para aplicações de terceiros em Android, com o assistente veicular como estudo de caso principal e um segundo domínio para provar que a camada é camada.

Três números respondem a pergunta: **segundos** até o começo da resposta, **percentual de acerto** contra o gabarito, e **custo de plugar um domínio novo** em linhas e horas.

---

## Como usar este quadro

Cada cartão tem um identificador, o que é, **pronto quando**, de quem depende, e a fonte que justifica. Mova os cartões entre as seções conforme avança. O campo "pronto quando" existe para você não declarar pronto o que está pela metade.

As trilhas **A**, **C** e **E** não dependem da Meta e podem rodar em paralelo com tudo. Essa é a decisão de planejamento mais importante do quadro: mesmo que o Device Access Toolkit não funcione para conta brasileira, metade da pergunta de pesquisa continua respondível. O projeto não tem ponto único de falha.

| Prefixo | Trilha | Depende dos óculos? |
|---|---|---|
| **B0** | Bloqueantes de viabilidade | sim |
| **A** | Domínio, gabarito e avaliação em texto | **não** |
| **B** | Óculos, voz e campo | sim |
| **C** | Camada e segundo domínio | **não** |
| **D** | Imagem | sim |
| **E** | Escrita e burocracia | **não** |

---

## BLOQUEANTE AGORA

Faça nesta semana. Estes três gatam o **gatilho por voz**, não o projeto inteiro: desde que o CameraAccess subiu e transmitiu com a conta brasileira, a parte de capacidades está provada.

### O mal-entendido que vale resolver antes de ler os cartões

Developer Mode e release channel **não são o mesmo eixo**, e no Android são mutuamente exclusivos.

| | Developer Mode | Release channel |
|---|---|---|
| Credenciais | `APPLICATION_ID` e `CLIENT_TOKEN` vazios ou `0` | reais, do Developer Center |
| Developer Mode no app Meta AI | ligado | **desligado** |
| Registro, sessão, câmera, stream | sim | sim |
| Speech, Motion, Inputs, foto, bateria (1.0) | sim | sim |
| **Ser aberto por "Hey Meta, start X"** | **não** | sim |

O motivo: voice invocation não é capacidade de sessão. É a Meta AI dos óculos ouvindo um nome, procurando esse nome num registro de aplicativos e lançando o que casar. Quem alimenta esse registro é o Developer Center, pelo app name em Product listing de uma versão atribuída a um canal. Developer Mode não cria essa entrada, então a Meta AI ouve e não tem o que lançar. É exatamente o sintoma da #209: **7 admissões de wake word, 0 invocações**.

O próprio sample que você roda diz isso, no `AndroidManifest.xml`, linha 40: *"Without Developer Mode, these values need to be set with credentials from the app registered in Wearables Developer Center"*.

### B0.1 A Meta AI dos óculos responde no Brasil
Com os óculos no rosto, dizer cinco vezes em inglês "Hey Meta, what time is it?" e registrar a resposta literal. Depois tentar em português.
**Pronto quando:** você souber se a Meta AI responde pedidos básicos nos óculos com a sua conta.
**Depende de:** nada.
**Escopo revisado em 16/10:** o DAT já está provado na sua conta, porque o CameraAccess registra, abre sessão e transmite. A Meta AI é **outro subsistema**, e é dela que o gatilho depende. Então este cartão deixou de ser risco de projeto e virou risco do gatilho.
**Se falhar:** o gatilho vira botão ou wake word no telefone, e o trabalho declara a dependência regional como limitação. Custo real: é justamente o que diferencia o seu trabalho do Glasses2Car, que usou wake word no telefone por não existir invocação nativa na 0.8.0.
**Fonte:** #186, onde `alexsinkmeta` dá esse teste de diagnóstico, diz que Israel não está entre os países suportados e que as voice invocations dependem da Meta AI rodando nos óculos; #3; #145.

### B0.2 Ser aberto por voz: app próprio, versão e release channel
Criar organização e app no Wearables Developer Center com o **seu** package name, cadastrar assinatura, definir o app name em Product listing, criar versão, criar release channel, convidar a própria conta e aceitar.
**Pronto quando:** a versão estiver atribuída a um canal, o convite aceito, e o app aparecer em App connections no Meta AI.
**Ordem que não pode errar:** definir o **app name em Product listing antes** de criar a versão. Versões são imutáveis depois de criadas.
**Depende de:** B0.1, B0.3.
**Por que não dá para adaptar o sample:** o `applicationId` dele é `com.meta.wearable.dat.externalsampleapps.cameraaccess`, que é da Meta. O registro é do seu package name, então este caminho exige app próprio.
**Se falhar:** segue em Developer Mode, que cobre tudo menos o gatilho por voz, e o gatilho vira botão.
**Fonte:** #186, #209 e #211; #182 relata o botão de criar canal sumindo da página Distribute; issue #163 relata app preso no bucket de Developer Mode.
**Estado (06/11/2026, em andamento):** registrado no Developer Center por volta de 12h25. Organização "Leonardo Pessoa Cavalcanti Team" (id 1445227210761205); projeto "Farol", Application ID 1151741970837670; pacote `br.ufrn.assistenteveicular`; assinatura do `debug.keystore` em base64url do SHA-256 (conferida contra o keystore e o APK). Product listing com o nome **Car Mentor**; versão 1.0.0 (Major) ativa no canal Beta, que já vem criado; Camera e Microphone access desligados. Convite para a conta Meta comum com status Invited (a da UFRN, gerenciada, não serve como testadora). O app trata a invocação (onCreate e onNewIntent, uma resposta por LaunchApp, Intent e LaunchApp do mesmo lançamento juntados), com teste no emulador. Passo a passo e justificativa do microfone em `docs/guia-developer-center.md`; ícones e páginas de privacidade e termos em `docs/developer-center/`.
**Feito à tarde (06/11):** convite aceito; client token no `local.properties` (o manifesto montado leva o Application ID e um token de 52 caracteres, não `0`); política e termos públicos em leonardopcavalcanti.github.io/farol-paginas; build instalado no telefone (Xiaomi 2311DRK48G, Android 16, Meta AI 297.1.0.23.166), abre sem erro; `FalaDosOculosTest` e `InvocacaoPorVozTest` passam no telefone físico, não só no emulador. O Meta AI deste telefone está sem óculos pareados.

**Rede (06/11, 4437055):** o telefone fala com o servidor pelo Wi-Fi, sem cabo: `npm start` puro lê do `.env` só o `API_TOKEN`; o servidor imprime ao subir o endereço para o telefone (192.168.0.20:8787 nesta rede); "Onde fica o estepe?" respondido pela rede com `adb reverse` vazio. O cabo fica para instalar e como alternativa sem Wi-Fi. O Leo já trocou as URLs do Product listing pelas de farol-paginas. Conferido no Meta AI: conta @leonardopcavalcanti, sem óculos pareados; Configurações > Apps é a lista de serviços (Gmail, Agenda), não as App connections do DAT, que só aparecem no menu do dispositivo.

**Retomar aqui (segunda 09/11, com os óculos):** 1) subir o servidor (`npm start` em `servidor/`) e conferir a linha "no telefone, mesmo Wi-Fi"; instalar o APK atual (`adb install -r`, o telefone ficou com o build de antes da entrada vazia); 2) parear os óculos no Meta AI; 3) confirmar o canal (menu do dispositivo > Settings > Release Channel > Confirm), Developer Mode desligado, "Launch with 'Hey Meta'" ligado; 4) abrir o Farol, registrar e ver o Car Mentor em App connections (fecha o B0.2); 5) B3: 20 vezes "Hey Meta, open the Car Mentor app", contando "ouviu" e "abriu" separados; 6) para o Speech (T6), criar a versão 1.1.0 com Microphone access (justificativa na seção 7 do guia).

### B0.3 Subir da 0.9.0 para a 1.0.1 e sair do GitHub Packages
Hoje o seu `CameraAccess` está em `mwdat = "0.9.0"` e ainda resolve as dependências por `maven.pkg.github.com` com um PAT em `local.properties`.
**Pronto quando:** o projeto compilar em 1.0.1 resolvendo pelo Maven Central, com o bloco `maven { url = ... }` e as credenciais removidos do `settings.gradle.kts`.
**Depende de:** nada.
**Por que é bloqueante:** na 0.9 **não existe** Speech, nem Inputs, nem Motion, nem `Camera.photo`, nem `batteryLevel`, nem voice invocation. Tudo que este TCC usa chegou na 1.0. O seu sample funciona, mas funciona na plataforma anterior à que o trabalho precisa.
**Fonte:** CHANGELOG 1.0.0 de 24/09/2026; a mudança para o Maven Central em 15/09/2026 tornou o PAT desnecessário.
**Enquanto estiver lá:** o token em `local.properties` pode ser revogado, porque deixou de ter função.
**Atenção de migração:** declare `BLUETOOTH_SCAN` no seu app. O sample não declara, e a ausência dela é a causa número um de falha silenciosa de sessão (#130, atribuída a engenheiro da Meta na issue #144).

---

## PRÓXIMO, E NÃO DEPENDE DE NINGUÉM

Comece por aqui hoje, em paralelo com os bloqueantes.

### A2 Indexar o manual
Dividir por seção preservando número de seção e página, gerar embeddings, índice em memória.
**Pronto quando:** uma consulta devolve trecho correto com referência de seção e página em menos de 150 ms.
**Depende de:** A1 (feito).
**Embeddings multilíngues são obrigatórios**, porque o manual é em português e as consultas podem chegar nos dois idiomas. Ver ADR 10.

### A2b Enriquecer a tabela de símbolos com cor
Mapear cada um dos cerca de 35 símbolos do capítulo "Luzes de advertência e de controle" para a cor da lâmpada, usando as classes de prioridade do manual: prioridade 1 é vermelho, prioridade 2 é amarelo.
**Pronto quando:** cada símbolo do índice tiver um atributo de cor buscável, junto com forma e significado.
**Depende de:** A1.
**Por que existe este cartão, descoberto em 16/10:** a tabela do manual tem as colunas "Acesa ou piscando" e "Causa possível / Solução". **Não há coluna de cor por símbolo.** A cor aparece só em outro capítulo, como classe de prioridade. Sem este mapeamento, o caminho A não funciona, porque a primeira coisa que um motorista diz é a cor da luz.
**Custo:** cerca de 35 itens, meia hora. Mas tem que entrar agora e não ser descoberto na semana 6.

### A3 Montar o gabarito
De 80 a 120 perguntas escritas **antes** da implementação, para não enviesar. Colunas: pergunta, resposta de referência, `dominio_esperado`, `modalidade`, fonte canônica, `fora_de_escopo`.
**Pronto quando:** o arquivo existir com a fatia de 15 a 20% de perguntas sem resposta em nenhum domínio.
**Depende de:** A1.
**Três cuidados:** escreva como um leigo fala, não como um engenheiro consulta; inclua três formulações da mesma pergunta; e lembre que recusar corretamente conta como acerto.

### A4 Medir acurácia em texto
Rodar o gabarito três vezes, classificar nas cinco classes, reportar por domínio e por modalidade.
**Pronto quando:** você tiver os números de correta e fundamentada, incorreta, e recusa, separados por domínio.
**Depende de:** A2, A3.
**Alvos:** manual acima de 70% de correta e fundamentada, **incorreta abaixo de 5%** porque esse é o número de segurança, recusa correta acima de 80% na fatia fora de escopo, acerto do roteador acima de 95%.
**Por que é o primeiro de verdade:** responde metade da pergunta de pesquisa sem depender da Meta.

### A5 Gravar o corpus fixo de áudio, nos dois idiomas
Conjunto fixo de perguntas gravadas, usado em toda medição daqui para frente. **Em português e em inglês**, as mesmas perguntas, para que idioma deixe de ser decisão concedida e vire variável medida (ADR 10).
**Pronto quando:** os arquivos existirem nos dois idiomas e estiverem versionados. **Nunca regrave.**
**Depende de:** A3.
**Por que importa mais do que parece:** permite comparar duas configurações sem que a variação da sua própria fala entre na medição, e torna a coleta repetível depois de qualquer mudança de versão. A ideia é sua, do canvas, e é a melhor das três regras de viabilização que você escreveu.

### E1 Confirmar comitê de ética com o orientador
Avaliadores de naturalidade e participantes do teste de descrição de luzes são participantes de pesquisa.
**Pronto quando:** você souber se precisa de submissão e, se precisar, tiver protocolo enviado.
**Depende de:** nada.
**Por que está aqui e não no fim:** comitê de ética tem prazo e é o item que mais atrasa defesa.

---

## DEPOIS DOS BLOQUEANTES, TRILHA DOS ÓCULOS

### B1 Sample oficial sobe sem modificação: FEITO na 0.9.0, refazer na 1.0.1
Rodar `samples/CameraAccess` sem alterar nada, com Developer Mode ativo e sem credenciais em `local.properties`.
**Estado:** feito. O CameraAccess compila, registra, abre sessão e transmite com a conta brasileira em Developer Mode. Isso descarta a hipótese de que a plataforma não funciona no Brasil.
**Falta:** repetir depois do B0.3, na 1.0.1, para confirmar que a migração não quebrou nada e para exercitar Speech e Inputs, que não existem na 0.9.
**Fonte:** verificado no projeto local em 16/10/2026.

### B2 Esqueleto do app rodando com MockDeviceKit
Registro, sessão, máquina de turno e telemetria funcionando sem hardware.
**Pronto quando:** um turno completo rodar no mock, com CSV sendo escrito.
**Depende de:** B1.
**Estado (06/11):** a perna do Speech está feita e provada contra o DAT 1.0.1 de verdade. `FalaDosOculos` implementa a mesma `EntradaDeVoz` do telefone; `SessaoDosOculos` abre a sessão na ordem da #176; e o teste no emulador (`connectedDebugAndroidTest`, MockDeviceKit com transcrição injetada) faz dois turnos em menos de 1 s. A telemetria marca `voz_dos_oculos` e `oculos_simulados`. **Falta:** o turno inteiro no app com o servidor e o CSV, falando no modo "Óculos simulados" (o Speech do mock usa o reconhecedor do telefone).
**Achado:** a final do Speech **não encerra a escuta**. O estado fica em STARTED e um segundo `start()` volta `INVALID_STATE`; a documentação não diz isso. O app para o Speech ao fim de cada escuta, e assim o microfone dos óculos não fica aberto enquanto o assistente fala.

### B3 Fixar o nome do app e validar o gatilho em inglês
Teste A/B/C com três nomes, cada um em sua própria versão no canal beta. Candidatos: `Garage`, `Car Mentor`, `Auto Mentor`. 20 tentativas por nome, alternando "Hey Meta, start X" e "Hey Meta, open the X app".
**Pronto quando:** um nome tiver taxa de disparo acima de 80% com `LaunchApp` chegando.
**Depende de:** B0.2, B2.
**Métrica certa:** conte admissões de wake word contra invocações recebidas, como em #209, para separar "a Meta AI ouviu" de "o app foi chamado".
**Divergência a registrar:** a documentação manda evitar "AI" no nome; `alexsinkmeta` escreveu em #209 que nomes com "AI" são reconhecidos com mais confiabilidade.

### B4 Gatilho em português
Nova versão com nome em português, 20 tentativas, telefone em English (US) e em pt-BR.
**Pronto quando:** você tiver o número, qualquer que seja.
**Depende de:** B3.
**Expectativa:** provavelmente falha, pelo paralelo coreano de #209. **Qualquer disparo confirmado é achado inédito.**

### B5 Speech transcreve português? O cartão que decide a ADR 10
50 enunciados do domínio, lidos duas vezes, em silêncio e em movimento, **em português e em inglês**. WER contra referência.
**Pronto quando:** você tiver WER por condição e por idioma, e a distribuição de `confidence`.
**Depende de:** B2, A5.
**Alvo:** WER abaixo de 15% em silêncio. Abaixo de 25% em movimento já viabiliza com confirmação.
**Por que é inédito:** os idiomas suportados pelo Speech não estão documentados em lugar nenhum, e em 95 discussões ninguém perguntou. Qualquer número aqui é o primeiro público. O inglês entra como linha de base para saber se um WER ruim é do idioma ou da captação.
**Se falhar em português:** segue com a perna HFP e STT próprio no telefone, e a comparação entre as duas pernas vira resultado. Resultado negativo também é publicável.

### B6 A capacidade Speech abre HFP?
`dumpsys audio` antes, durante e depois da transcrição, mais tom de 440 Hz por `AudioTrack` gravado com microfone externo para medir a banda real da saída.
**Pronto quando:** você souber se o SCO fica ativo durante o Speech.
**Depende de:** B5.
**Por que é o teste de maior retorno do plano:** decide se a voz do assistente sai em estéreo de 44,1 kHz ou em mono de voz. HFP e A2DP são mutuamente exclusivos segundo a documentação, e ela **não diz** se o Speech usa HFP por baixo.
**Método do tom:** é o de `DylanWalch-Immerse` em #82, que foi como ele provou que o A2DP estava suspenso.

### B7 Latência ponta a ponta
30 turnos por configuração, com o corpus fixo. Quatro configurações cruzando entrada e provedor de TTS.
**Pronto quando:** você tiver mediana e p95 de `ttfa_artigo_ms` e `ttfa_percebido_ms` por configuração.
**Depende de:** B5, B6, A5.
**Duas variações que estão na sua mão:** tamanho do buffer de playback, comparando os 500 ms comuns contra algo menor; e sintetizar a partir do primeiro token do LLM em vez de esperar a resposta completa. A segunda sozinha costuma valer mais de um segundo.
**Comparação obrigatória:** contra os 440 ms e 390 ms do Glasses2Car, com a mesma definição de TTFA.

### B8 Interrupção por toque
30 tentativas de interromper a resposta com double tap, que gera `Select`.
**Pronto quando:** taxa acima de 90% e silêncio em menos de 300 ms.
**Depende de:** B7.
**Atenção:** toque simples e toque e segura são reservados pelo sistema e o app **não os recebe**. Se testar e não chegar, não é bug.

### B9 Carro, ruído e sessão longa: ENCERRADO em 06/11
**Não haverá carro disponível até o fim do trabalho (decisão de 06/11).** O
cartão está encerrado, não adiado. Entrou na bancada o que dá para medir sem o
carro:
- ruído de cabine gravado (DEMAND TCAR), em `2026-11-04-ruido-de-cabine.md`;
- o canal de 8 kHz do HFP dos óculos, em `2026-11-05-banda-estreita.md`;
- o microfone aberto sem fala, em `2026-11-05-entradas-sem-fala.md`.

A falta do teste no veículo está declarada como ameaça E6 em
`docs/ameacas-a-validade.md`. O texto original fica abaixo como registro do
que se planejou.

Três trajetos de 30 a 60 minutos, um turno a cada dois minutos, com janelas fechadas, abertas e ar condicionado alto.
**Pronto quando:** você tiver desconexões por trajeto, WER por condição de ruído e TTFA ao longo do tempo.
**Depende de:** B7.
**Segurança, e vai explícito na metodologia:** o motorista é outra pessoa, ou o veículo está parado.
**Por que vale muito:** o Glasses2Car declara que **não avaliou** robustez em cabine ruidosa. É a lacuna mais visível que eles deixaram.

### B10 Bateria
Três cenários de 30 minutos, amostrando `Device.batteryLevel` a cada 30 s.
**Pronto quando:** você tiver curvas de consumo e o passo de resolução do indicador declarado.
**Depende de:** B7.
**Por que é novo:** até a 1.0.0 não existia jeito de ler bateria dos óculos pelo SDK, e ninguém no repositório publicou um número.

---

## TRILHA DA CAMADA

### C1 Segundo domínio e custo de estender
Implementar o `ProvedorDeDominio` da API do Conect2AI, **cronometrando**, em um commit isolado.
**Pronto quando:** um turno for respondido pelo domínio de telemetria, com o `git diff --stat` do commit registrado.
**Depende de:** A4.
**Métricas:** linhas do provedor novo, **linhas alteradas no aplicativo Android com alvo zero**, horas até o primeiro turno, TTFA e acurácia comparados ao manual, e acerto do roteador.
**Por que é o cartão mais importante do quadro:** latência e acurácia qualquer aplicativo bem feito teria. O que diferencia este trabalho é a afirmação de que a interface serve para qualquer aplicação, e afirmação dessas só vale medida.
**Se der diferente de zero no Android:** descreva exatamente o que vazou. É achado melhor que o sucesso.

---

## TRILHA DA IMAGEM

**Desde 06/11, sem carro.** A identificação (D3) se mede sobre painéis
simulados a partir dos 35 recortes do manual, com sete condições (noite, dia,
desfoque, pequena, inclinada, jpeg, várias luzes), em
`docs/rodadas/planos/2026-11-06-painel-simulado.md` (`npm run painel`). D1 e D2
continuam valendo para a câmera dos óculos, mas sem foto do Polo; o D4 com
participantes leigos usa os mesmos painéis simulados.

### D1 A captura de foto exige stream ativo?
Com sessão STARTED e **sem** stream aberto, tentar capturar. 20 repetições, medindo tempo, resolução e enquadramento.
**Pronto quando:** você souber se existe caminho de foto independente do stream.
**Depende de:** B2.
**Por que bloqueia o resto da trilha:** se for independente, a câmera abre por menos de um segundo e o risco de coexistência some. Se exigir stream, abra uma vez por sessão e mantenha pausado, porque `removeStream()` colapsa o canal de mídia.
**Estado:** na 0.9 era `stream.capturePhoto()`. O CHANGELOG da 1.0.0 lista `Camera.photo` e `PhotoCaptureData` como item separado, e o anúncio #193 fala em resolução total. Sugere caminho independente, **não confirmado em fonte pública**.
**Medir também o ângulo:** a issue #140 mediu cerca de 53 graus no stream contra 88 nativos. Se a foto herdar o corte, enquadrar o painel muda a instrução ao usuário.

### D2 Captura e recorte do painel
Captura sob demanda, recorte para a região do painel antes de enviar.
**Pronto quando:** uma foto do painel chegar ao servidor com menos de 300 KB.
**Depende de:** D1.
**Regra de ouro:** microfone e câmera **nunca** abertos ao mesmo tempo. Sequencial sempre.
**O recorte serve a duas coisas:** latência e LGPD. A diferença entre "mandamos uma foto do painel" e "mandamos uma foto de dentro do carro".

### D3 Domínio de visão
Modelo de visão identifica o símbolo, e o identificador consulta a tabela de símbolos do manual.
**Pronto quando:** uma foto de painel com luz acesa produzir resposta citando a seção do manual.
**Depende de:** D2, A2.
**Regra de segurança:** o texto que o motorista ouve sai do **manual**, não do modelo de visão. O modelo só aponta qual símbolo é. Assim a resposta continua auditável e um modelo alucinando não vira conselho errado sobre o carro.
**Degradação:** abaixo do limiar de confiança, cair para o caminho A em vez de errar.

### D4 Caminho A contra caminho B
15 a 20 luzes, duas condições, com **participantes leigos** e não você.
**Pronto quando:** você tiver acurácia e TTFA dos dois caminhos, mais a classificação da qualidade das descrições no caminho A.
**Depende de:** D3.
**Por que é o experimento mais interessante:** a resposta não é óbvia. B deve ganhar em acurácia, A deve ganhar em latência com folga. Se A empatar em acurácia, a premissa do slide 2 precisa de matização, e isso também é achado.
**Variar em B:** dia e noite, que deve ser a condição que mais pesa.

---

## ESCRITA

### E2 Estrutura e capítulo de fundamentação
**Depende de:** nada. O material já existe nos quatro documentos.
**Pronto quando:** sumário aprovado pelo orientador e fundamentação escrita.

### E3 Metodologia
**Pronto quando:** descrever rota, veículo, aparelho, versões fixadas, protocolo de cada teste, e as declarações de segurança e de ética.
**Lembre de fixar:** versão do SDK resolvida pelo Gradle, DAT nos óculos, firmware, app Meta AI, modelo e SoC do telefone. Sem isso nenhum resultado é reproduzível, e a plataforma mudou de 0.9.0 para 1.0 em uma semana.

### E4 Resultados e discussão
**Depende de:** A4, B7, C1, D4.

### E5 Artigo do Seminário de Automação e Sistemas
Relacionado, não é o TCC. Compartilha fundamentação e parte dos resultados.

---

## FEITO

| | O quê | Quando |
|---|---|---|
| ✅ | Levantamento completo das 95 discussões do repositório, com registros estruturados | 16/09/2026 |
| ✅ | Relatório de capacidades, limitações, problemas recorrentes e lacunas | 16/09/2026 |
| ✅ | Levantamento do delta da 1.0 e leitura da documentação oficial nova | 15/10/2026 |
| ✅ | Arquitetura com nove decisões registradas | 16/10/2026 |
| ✅ | Plano de validação com 18 testes | 16/10/2026 |
| ✅ | Esqueleto de código. **O servidor acabou em Node, não em FastAPI**: ver ADR do provedor de LLM, que fala a API da OpenAI | 16/10/2026 |
| ✅ | Posicionamento contra o Glasses2Car, com tabela de onze diferenças | 16/10/2026 |
| ✅ | Decisão de escopo: OBD fora, dois domínios, foto sob demanda, vídeo fora | 16/10/2026 |
| ✅ | **B1**: CameraAccess rodando com a conta brasileira, registro, sessão e stream confirmados em Developer Mode, DAT 0.9.0 | 16/10/2026 |
| ✅ | **A1**: veículo fixado no VW Polo 1.0 TSI 2019 automático, o mesmo do artigo, e manual oficial MY 2019 localizado | 16/10/2026 |
| ✅ | **ADR 10**: idioma dividido entre gatilho e conversa | 16/10/2026 |
| ✅ | **ADR 11**: offline-first com SLM, nuvem como linha de base | 16/10/2026 |
| ✅ | **A2**: manual indexado, 271 páginas em 791 trechos, sumário e índice remissivo excluídos | 16/10/2026 |
| ✅ | **A2b**: catálogo dos 35 símbolos com cor lida do glifo, significado e páginas | 16/10/2026 |
| ✅ | **A3**: gabarito com 90 perguntas, 22% fora de escopo, 12 variantes de fraseado | 16/10/2026 |
| ✅ | **A4 parcial**: linha de base lexical medida, sem LLM e sem embeddings | 16/10/2026 |
| ✅ | **Identificação das luzes resolvida**: 70% para 97%, separando aparência de significado | 22/10/2026 |
| ✅ | Busca vetorial e híbrida, com embeddings locais e de graça. Hipótese refutada em parte: o vocabulário à mão ganhou do vetorial | 22/10/2026 |
| ✅ | SLM local rodando sem chave de API, validado na cadeia completa | 22/10/2026 |
| ✅ | Console de avaliação com as cinco classes, teclado e kappa de Cohen | 22/10/2026 |
| ✅ | Gabarito partido em dev (62) e reserva (28). Reserva 93% contra 82% do dev | 23/10/2026 |
| ✅ | Memória de conversa, pergunta de volta e sessão que sobrevive à reconexão | 23/10/2026 |
| ✅ | Banco Postgres opcional, exportação em CSV e 91 testes | 23/10/2026 |
| ✅ | Repositório sob git, privado, com 30 commits | 24/10/2026 |
| ✅ | `ws` atualizado para 8.22.0, resolvendo duas advisories de severidade alta | 24/10/2026 |
| ✅ | Resposta em fluxo e voz no aplicativo (plano 2026-10-24-resposta-em-fluxo-e-voz) | 24/10/2026 |
| ✅ | Demonstração sem LLM, nuvem Groq como linha de base e fronteira de contexto (plano 2026-10-25-*) | 25/10/2026 |
| ✅ | Limiar por classe e robustez (plano 2026-10-26-*) | 26/10/2026 |
| ✅ | Linha de base com LLM (R2) e instrução executável (plano 2026-10-28-*) | 28/10/2026 |
| ✅ | Adjudicação, ajuste fino, espeto de voz, latência com voz e recuperação por seção (plano 2026-10-29-*) | 29/10/2026 |
| ✅ | Rigor estatístico (Wilson e McNemar exato) e conferência de afirmações por hash (plano 2026-10-31-rigor-estatistico, 2026-10-31-conferencia-de-afirmacoes) | 31/10/2026 |
| ✅ | **Segundo domínio (conect2ai)** sem mudar uma linha do aplicativo, e o mesmo sob ruído (plano 2026-10-31-segundo-dominio*) | 31/10/2026 |
| ✅ | Viés do ASR, voz e acento, ruído de cabine e curva do híbrido (plano 2026-10-31-vies-do-asr, 2026-11-04-*) | 04/11/2026 |
| ✅ | Interferência entre domínios: casamento por palavra inteira e manual antes do conect2ai viram padrão (plano 2026-11-05-interferencia-entre-dominios) | 05/11/2026 |
| ✅ | Alerta de parada medido (4/14 situações do manual); nenhum braço novo virou padrão (plano 2026-11-05-alerta-de-parada) | 05/11/2026 |
| ✅ | Reivindicação por cobertura testada e recusada: protege a segurança e derruba a telemetria (plano 2026-11-05-reivindicacao-por-cobertura) | 05/11/2026 |
| ✅ | Sensibilidade do McNemar com mid-p: nenhuma conclusão muda (plano 2026-11-05-mcnemar-mid-p) | 05/11/2026 |
| ✅ | Aplicativo: falha nunca termina em silêncio e o primeiro som é marcado quando soa; tag `app-congelado-c1` antes da mudança (plano ameaças K5) | 05/11/2026 |

---

## TRABALHO FUTURO, FORA DO ESCOPO

Registrado de propósito, porque cada um destes tem o ponto de integração já encaixado e isso é argumento a favor da arquitetura.

| | Por que está fora | Onde encaixa |
|---|---|---|
| **OBD-II** | o custo não é ler o código, é a telemetria contínua, soft sensors, banco e coleta em viagem, que o grupo já publicou | seria apenas mais um `ProvedorDeDominio` |
| **Vídeo contínuo** | é onde mora toda a dor documentada e entrega pouco a mais que a foto | modalidade nova no app, sem mexer na camada |
| **iOS em Swift** | o Glasses2Car já cobre iOS; a contribuição aqui é Android | a camada é a mesma, o app muda |
| **SLM local no telefone** | o trabalho futuro declarado pelo próprio artigo do grupo, e o assunto da sua IC no Edge4AI | trocar o provedor de LLM, que já é interface |
| **Mais de um modelo de carro** | o trabalho demonstra utilidade e usabilidade, não generalização entre veículos | trocar o PDF indexado |

---

## RISCOS NO QUADRO

| Risco | Probabilidade | Impacto | Mitigação | Cartão que resolve |
|---|---|---|---|---|
| ~~DAT não funciona com conta brasileira~~ | não se aplica | não se aplica | **descartado em 16/10**: o CameraAccess registra, abre sessão e transmite | B1 |
| Meta AI dos óculos não responde no Brasil, derrubando o gatilho por voz | média | **alto** | gatilho vira botão ou wake word no telefone; vira limitação declarada | B0.1 |
| Continuar na 0.9.0, que não tem nenhuma das capacidades do trabalho | não se aplica | **crítico** | migrar para 1.0.1 antes de qualquer outra coisa da trilha B | B0.3 |
| Gatilho por voz não funciona em português | alta | médio | gatilho em inglês, conversa em português pela perna HFP (o Speech segue o idioma do Meta AI, emenda de 04/11 à ADR 14); vira resultado | B4 |
| Speech não suporta pt-BR | média | médio | perna HFP com STT próprio | B5 |
| Speech transcreve no idioma do Meta AI, sem campo de idioma (#209, 29/10) | **confirmada** | médio | Meta AI em pt-BR se o gatilho em pt-BR funcionar; senão, gatilho em inglês e pergunta por HFP | B4, B5 |
| Speech abre HFP e derruba a saída para mono | média | médio | aceitar mono, ou áudio no stream de câmera | B6 |
| Developer Center não libera release channel | média | alto | Developer Mode cobre tudo menos voice invocation | B0.2 |
| APIs beta mudam no meio da coleta | alta | médio | fixar versões, não atualizar durante a coleta | E3 |
| Foto exige stream e complica a trilha D | média | baixo | abrir uma vez por sessão e manter pausado | D1 |
| Segundo domínio custar mais que o esperado | baixa | baixo | é resultado, não falha | C1 |
| Comitê de ética atrasar a defesa | média | alto | confirmar agora, não depois | E1 |

---

## DECISÕES JÁ TOMADAS

Índice das nove decisões registradas. O detalhe e a justificativa estão em `arquitetura-assistente-veicular.md`.

| ADR | Decisão |
|---|---|
| 1 | Gatilho por voice invocation nativa, com nome em inglês |
| 2 | Entrada de voz atrás de interface, com Speech e HFP como implementações |
| 3 | A escolha da entrada determina a qualidade da saída, porque HFP e A2DP são exclusivos |
| 4 | Saída com três provedores de TTS, medidos por time to first audio |
| 5 | Barge-in por toque, não por voz, porque não há AEC confirmado |
| 6 | Camada de domínio plugável, e o domínio não conhece a voz |
| 6b | OBD-II fora do escopo, com a porta encaixada |
| 7 | Orçamento de latência compatível com a definição do Glasses2Car |
| 8 | Instrumentação é requisito, não enfeite |
| 9 | Multimodalidade por foto sob demanda, não por vídeo contínuo |
| 10 | Idioma dividido: gatilho em inglês porque a plataforma obriga, conversa em português. B5 decide se a conversa usa Speech ou a perna HFP |
| 11 | Offline-first com SLM no telefone, e a nuvem como linha de base de comparação |

---

## ORDEM SUGERIDA POR SEMANA

| Semana | Trilha sem óculos | Trilha com óculos |
|---|---|---|
| 1 | A2, A2b, A3, E1 | **B0.3**, B0.1, B0.2 |
| 2 | A4 | B1 refeito na 1.0.1, B2 |
| 3 | A5, A4 refinado | B3, B4 |
| 4 | C1 | B5, **B6** |
| 5 | A6 bancada, A7 naturalidade | B7 |
| 6 | E2, E3 | D1, D2 |
| 7 | | D3, D4 |
| 8 | E4 | B8, B10 (B9 encerrado em 06/11: sem carro) |

Os dois cartões em negrito são os que mudam decisões de arquitetura: **B0.1** decide se o trabalho tem parte prática com óculos, e **B6** decide a qualidade de áudio do produto inteiro.

## Decisão de 27/11/2026: estudo sem os óculos

Não haverá teste com os óculos neste trabalho. O texto passa a tratar o Farol
como estudo conduzido no telefone e em bancada, com o caminho dos óculos
exercitado pelo simulador da plataforma. Tudo o que exige o equipamento sai do
quadro de pendências e vai para trabalhos futuros (capítulo 6): acionamento por
voz com conta brasileira, reconhecimento embarcado em português, adaptador
Hands-Free com a taxa negociada, primeiro som nos alto-falantes dos óculos,
bateria, migração para o DAT 1.1.0 e fotografia do painel pela câmera.

O objetivo geral e o primeiro objetivo específico foram reescritos nesse
sentido. A mudança foi sugestão do orientador, que já está ciente de que os
objetivos diferem da primeira entrega.

Segue em desenvolvimento, sem óculos: busca e extração do manual no limiar
baixo, resposta sem rede, vozes locais e julgamento humano das respostas.

### Estado no fim de 27/11

Medido depois do marco da reserva, cada item com plano, previsões e regra de
decisão anteriores à medida. Só a entrada do domínio de símbolos mudou o
padrão do servidor, por decisão do Leo em 27/11 e depois de um segundo marco.

| Frente | Resultado | Situação |
|---|---|---|
| Modelos locais nas sondas genéricas | nenhum atinge a regra de adoção | modo sem rede continua extrativo |
| Reextração do manual (índice v2) | texto e extrativa melhores; recusa no dev 13/14 | opcional, `INDICE=indice-v2.json` |
| Limiar para o v2 | menor custo no mesmo 0,275 | padrão não muda |
| Porteiro de escopo por embeddings | não atende à regra sem LLM; com modelo local recusa 8/8 antes do modelo | desligado, `PORTEIRO=embeddings` |
| Captura do domínio de símbolos, primeira regra | derruba o alerta de parada | não recomendada |
| Captura do domínio de símbolos, segunda regra | passa na regra e no segundo marco | padrão do segundo ao terceiro marco; substituída no mesmo dia |
| Entrada de símbolos com variações de forma, terceiro marco | a regra do segundo marco perdia 10 de 30 descrições de luz no plural ou com "como procedo"; a terceira reconhece 30 de 30; reservas idênticas | **padrão desde 27/11**; `CAPTURA_SIMBOLOS=combinada` volta à do segundo marco |
| Segundo marco (reserva de outubro e reserva nova de 45) | reserva de outubro idêntica; na nova, roteamento de 24 para 29 em 45 e recusa de 5 para 9 em 10 | feito, uma medida por entrada |

Pendências que dependem do Leo:

- julgamento cego das respostas (as leituras certa, parcial e errada têm um
  leitor só).

Limitações novas, já no texto: avisos descritos sem palavra de pista são
recusados (5 em 20); uma regra de palavras não separa "a luz do porta-malas
fica acesa" de uma luz do painel.
