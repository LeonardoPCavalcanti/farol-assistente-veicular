# Farol, o aplicativo Android

Cliente do servidor (`../servidor`) pelo protocolo v1 do WebSocket. Toque no
orbe e pergunte, e a resposta sai frase por frase, na voz do servidor (Piper)
quando ele tem voz, ou na voz do telefone. Kotlin, Jetpack Compose, minSdk 31.

## Instalar no telefone pelo cabo

1. No telefone: Opções do desenvolvedor, **Depuração USB** ligada (no HyperOS,
   também **Instalar via USB**). Conecte o cabo e aceite a chave do computador.
2. No computador, nesta pasta (PowerShell):

   ```
   $env:JAVA_HOME = 'C:\Program Files\Java\jdk-17'
   .\gradlew.bat assembleDebug
   & "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" install -r app\build\outputs\apk\debug\app-debug.apk
   & "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" reverse tcp:8787 tcp:8787
   ```

3. Suba o servidor (`npm start` em `../servidor`) e abra **Farol** no
   telefone. O cabeçalho diz "Conectado" com o LLM e a voz.

O `adb reverse` faz o `localhost:8787` do telefone chegar ao computador. Ele
some quando o cabo sai, então rode de novo ao reconectar.

## Pela rede de casa, sem cabo

Ligue o servidor com `API_TOKEN` (README do servidor, "Quem pode acessar"),
abra `http://localhost:8787/monitor` no computador, copie o endereço da barra
de cima e cole nos ajustes do app (ícone de ajustes), com o token.

## O que a tela mostra

A identidade é a do Farol: a luz de um farol de halogênio sobre o asfalto à
noite. A luz é o assistente, o laranja indica aviso e o vermelho fica só para
a luz de não prosseguir. O monitor do servidor usa a mesma paleta.

- **Conversa:** como nos aplicativos de chat. A pergunta vai num balão à
  direita, e a resposta aparece solta à esquerda, crescendo frase por frase.
  Embaixo dela, a fonte com o rótulo que o servidor manda ("Luz do painel",
  "Manual do carro") e duas ações: **Ouvir de novo**, com o áudio do servidor
  guardado dos últimos turnos, e **Como cheguei**. Luz de "não prosseguir"
  vem num quadro vermelho acima da resposta.
- **Barra de baixo:** escreva a pergunta, ou toque no botão de onda para o
  modo voz. Enquanto o assistente responde, o botão vira parar.
- **Modo voz:** a tela para o carro. O orbe no meio respira parado, cresce
  com a sua voz enquanto ouve, ganha um arco girando enquanto procura e
  ondula enquanto fala. Tocar nele faz a coisa óbvia em cada estado: falar,
  enviar ou interromper. A fala entendida e a resposta aparecem em letra
  grande.
- **Como cheguei:** os quatro passos do turno (ouvir, escolher onde procurar,
  achar, começar a falar), com o tempo de cada um e a meta de 2 s até a
  primeira palavra.

## Testes

`.\gradlew.bat testDebugUnitTest` roda os testes de JVM do protocolo e da
conversa, sem aparelho.
