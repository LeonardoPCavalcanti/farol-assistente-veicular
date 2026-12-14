# Roteiro: Meta AI no Brasil (B0.1) e app no Developer Center (B0.2)

Escrito em 06/11/2026 a partir do kanban (B0.1, B0.2), da ADR 14 e das
discussões #186, #209 e #211 do `meta-wearables-dat-android`. Corrigido no
mesmo dia com o que a tela do Developer Center mostrou no registro do B0.2
(e com a issue #80, sobre o formato da assinatura). A interface muda sem
aviso: se um botão sumir, anote.

## Antes de começar

- Óculos carregados e pareados com o app Meta AI no telefone.
- Telefone com o idioma do Meta AI em **English (US)** para o B0.1 e para o
  lançamento por nome (ADR 10 e ADR 14: é o único idioma validado).
- Uma planilha simples para anotar cada tentativa: data, frase dita, o que
  aconteceu, palavra por palavra. Sem isso não vira número.

## B0.1: a Meta AI responde no Brasil?

Não depende de nada e leva dez minutos.

1. Com os óculos no rosto, diga cinco vezes **"Hey Meta, what time is it?"**.
2. Anote a resposta literal de cada vez (hora certa, "I can't help with
   that", silêncio, outro idioma).
3. Troque o idioma do Meta AI para português e repita cinco vezes "Hey Meta,
   que horas são?".
4. Pronto quando: você souber se a Meta AI responde pedidos básicos com a sua
   conta, nos dois idiomas.

Se falhar em inglês, o gatilho por voz sai do trabalho: o app abre pelo
telefone e a limitação regional vai declarada (kanban, risco de B0.1). Se
falhar só em português, é o esperado (#209, caso coreano) e também é número.

## B0.2: registrar o app

O lançamento por voz não é capacidade da sessão: é a Meta AI procurando o
nome num registro que só o Developer Center alimenta. Developer Mode dá
tudo, menos isso.

Feito em 06/11/2026, por volta de 12h25. O que segue é o que a tela mostrou.

### 1. Conta, organização e projeto

- Organização "Leonardo Pessoa Cavalcanti Team" (id 1445227210761205), na conta
  da UFRN.
- Projeto "Farol". O Application ID é igual ao id do projeto:
  **1151741970837670**. Não é segredo.
- **A conta gerenciada (a da UFRN) não serve como testadora.** O convite vai
  para uma conta Meta comum, a mesma do Meta AI e dos óculos.

### 2. Configuration > Android

- Package: **`br.ufrn.assistenteveicular`** (o `applicationId` do app).
- **App signature:** o SHA-256 do certificado em **base64url, sem o `=` do
  fim** (formato indicado pelo mantenedor da Meta na issue #80). Não é a linha
  `SHA256:` em hexadecimal do keytool. Para o `debug.keystore`:

  ```powershell
  $kt = 'C:\Program Files\Java\jdk-17\bin\keytool.exe'
  $der = "$env:TEMP\cert-debug.der"
  & $kt -exportcert -keystore "$env:USERPROFILE\.android\debug.keystore" `
    -alias androiddebugkey -storepass android -file $der
  $h = [Security.Cryptography.SHA256]::Create().ComputeHash([IO.File]::ReadAllBytes($der))
  [Convert]::ToBase64String($h).TrimEnd('=').Replace('+','-').Replace('/','_')
  Remove-Item $der
  ```

  Nesta máquina dá `Sho6sVQCsXYyktLhngMO9h4TQabdBUwFCnLgk7ZYKYI`, conferido
  em 06/11 contra o keystore e contra o APK de debug (`apksigner verify
  --print-certs`). O projeto não tem keystore próprio nem `signingConfig`: o
  debug assina com o keystore padrão do Android. Outra máquina tem outro
  keystore e outro hash. A impressão digital não é segredo; o `.keystore` é.
- **Permissions:** Camera access e Microphone access. Na 1.0.0 os dois estão
  desligados: basta para o B3, que só precisa do lançamento. O Speech exige
  Microphone access (seção 7).
- **Client token:** fica em Configuration, no bloco `<meta-data>`. **É
  segredo:** vai só para o `aplicativo/local.properties`, que está no
  `.gitignore`:

  ```properties
  mwdat_application_id=1151741970837670
  mwdat_client_token=<o token da tela>
  ```

  Sem as duas linhas, o build usa `0` e `0`, que é o Developer Mode. Com só
  uma das duas, o build para com erro, porque meia credencial quebra a
  atestação em silêncio no telefone.

### 3. Nome em Product listing, ANTES da versão

**A ordem não pode errar: versões são imutáveis.** Defina o app name em
Product listing primeiro, e só depois crie a versão. Na 1.0.0 o nome é **Car
Mentor**. Os ícones e as páginas de privacidade e de termos estão em
`docs/developer-center/` (README ali).

O nome registrado é palavra-chave de reconhecimento em inglês, não marca
(ADR 14). "Farol" fica como nome do produto na tela do telefone. Candidatos,
nesta ordem: **Car Mentor**, **Dash Guide**, **Car Manual** (risco: a Meta AI
tentar responder "open the car manual" ela mesma).

**Divergência sobre "AI" no nome, com as duas fontes:**

- A documentação das Voice Invocations, nas boas práticas, manda **evitar
  "AI"** no nome e escolher um nome foneticamente claro.
- Em #209, `alexsinkmeta` (Collaborator da Meta) escreveu que nomes **com**
  "AI" são reconhecidos com mais confiabilidade.

Nenhum dos três candidatos tem "AI". Se os três falharem no B3, um nome com
"AI" é o teste que resolve a divergência.

**Trocar de nome é versão nova.** Depois de renomear, o nome antigo persiste
até remover o app em App connections no Meta AI e registrar de novo (#209,
relato de 23/10). Os três nomes são, portanto, três versões: 1.0.0 Car Mentor,
depois Dash Guide, depois Car Manual. Entre uma e outra: remover em App
connections, atribuir a versão nova ao canal, registrar de novo.

### 4. Versão e canal

1. Crie a versão (a permissão de voice invocation entra sozinha numa versão
   nova; não há aprovação a esperar, #209). Na 1.0.0: Major, descrição "Nome
   Car Mentor, pacote br.ufrn.assistenteveicular, assinatura debug. Medida B3."
2. **A build da versão demora:** a 1.0.0 ficou mais de 10 minutos em "In
   Progress". **O canal não aceita versão "In Progress"**: espere terminar.
3. **O canal Beta já vem criado** (não existe botão de criar canal). Para
   atribuir a versão: Distribute > Beta > View > Version > Edit.

### 5. Convite

1. Convide a conta Meta comum para o canal Beta.
2. **O convite falha ("Failed")** se o canal ainda não tem versão, ou se o
   e-mail não tem conta Meta. A primeira tentativa de 06/11 falhou pelos dois
   motivos; a segunda ficou "Invited".
3. Aceite em wearables.meta.com/invites, com a mesma conta do Meta AI e dos
   óculos.
4. No Meta AI, confirme o canal: menu do dispositivo > Settings > Release
   Channel > Confirm.
5. Pronto quando: o app aparecer em App connections no Meta AI.

### 6. Configuração do telefone

- **Developer Mode desligado** no app Meta AI. Com ele ligado, o canal Beta
  não vale ("turn Developer Mode off", #209 e #211).
- Interruptor **"Launch with 'Hey Meta'"** ligado. Desligado, "the command is
  heard, nothing launches".
- O app instalado tem de ser o mesmo pacote e a mesma assinatura cadastrados:
  o APK de debug desta máquina, com as duas linhas no `local.properties`.

### 7. Microfone para o Speech (versão 1.1.0)

A documentação do Speech manda habilitar a capacidade para o app no Developer
Center e obter `Permission.MICROPHONE` antes de iniciar. Sem Microphone access
na versão, o Speech dos óculos (T6) não abre. A captura pela perna HFP (T7)
não passa pelo DAT: é o perfil Bluetooth do Android, com a permissão
`RECORD_AUDIO` do telefone (issue #141: "Audio does not flow from inside the
SDK").

A 1.1.0 liga Microphone access, com a justificativa abaixo (Camera access
continua desligado: o trabalho não usa a câmera). Mantém o nome Car Mentor.

> **Português.** O Farol é um assistente por voz para o motorista consultar o
> manual do proprietário do carro sem tirar as mãos do volante nem os olhos da
> estrada. O microfone dos óculos é usado só enquanto o motorista faz uma
> pergunta, depois de ele abrir o app pela voz ou tocar para falar: o
> reconhecimento de fala dos óculos transforma a pergunta em texto, e o app
> recebe apenas o texto. O app não grava nem guarda áudio. É um protótipo de
> pesquisa de trabalho de conclusão de curso na UFRN, que mede a latência e o
> acerto das respostas.

> **English.** Farol is a voice assistant that lets drivers look up their
> car's owner's manual without taking their hands off the wheel or their eyes
> off the road. The glasses' microphone is used only while the driver asks a
> question, after opening the app by voice or tapping to talk: the glasses'
> speech recognition turns the question into text, and the app receives only
> that text. The app does not record or store audio. It is an undergraduate
> thesis research prototype at UFRN (Brazil) that measures answer latency and
> accuracy.

### 8. A medida (B3)

20 tentativas por nome candidato, com a frase **"Hey Meta, open the Car
Mentor app"** (dita exatamente como cadastrada, com os espaços). Conte
separado:

- a Meta AI ouviu (reagiu ao "Hey Meta");
- o app abriu.

A diferença entre as duas contagens é o que a #209 chama de admissões contra
invocações (lá: 7 a 0). Nome com taxa acima de 80% de abertura fica.

O app trata a invocação nos dois caminhos (`onCreate` a frio, `onNewIntent` a
quente), responde a cada `LaunchApp` exatamente uma vez e junta o Intent e o
`LaunchApp` do mesmo lançamento, que chegam com cerca de 50 ms entre si
(#209): um lançamento é uma escuta só. O teste está em
`InvocacaoPorVozTest` (emulador, MockDeviceKit).

## O que anotar para o texto

Data, versão do app Meta AI, firmware dos óculos, versão do DAT, idioma do
Meta AI, e o texto literal de cada recusa. A metodologia (E3 do kanban) pede
as versões fixadas.
