# Material do Product listing (Wearables Developer Center)

Para os campos do Product listing do projeto "Farol" (app name Car Mentor).
Passo a passo do registro em `docs/guia-developer-center.md`.

| Campo | Arquivo | Observação |
|---|---|---|
| App icon (light mode) | `icone-claro.png` | 1024 x 1024, fundo creme, âmbar escurecido para contraste |
| App icon (dark mode) | `icone-escuro.png` | 1024 x 1024, o mesmo fundo e a mesma luz do ícone do app |
| Privacy policy | `privacidade.html` | português e inglês na mesma página |
| Terms of service | `termos.html` | português e inglês; aponta para `privacidade.html` |

Os ícones são o mesmo desenho de
`aplicativo/app/src/main/res/drawable/ic_launcher_foreground.xml` (a luz-espia
do farol baixo), centrado em 1024 px. Os `.svg` são a fonte; para gerar os
PNG de novo:

```powershell
$c = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
$d = (Resolve-Path docs\developer-center).Path
foreach ($n in 'claro','escuro') {
  & $c --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 `
    --user-data-dir="$env:TEMP\chrome-icone" "--screenshot=$d\icone-$n.png" `
    --window-size=1024,1024 "file:///$($d.Replace('\','/'))/icone-$n.svg"
}
```

Conferidos a 24 px (o mínimo que a tela pede): a lente e os fachos se leem;
os quatro fachos quase se juntam num bloco, como no ícone do telefone.

## Os links de privacidade e termos precisam ser públicos

O repositório é privado, então um link do GitHub para estes arquivos não abre
para ninguém além do dono. Por isso as duas páginas são publicadas no
repositório público `LeonardoPCavalcanti/farol-paginas`, pelo GitHub Pages
(no ar desde 06/11/2026):

- Privacy policy: https://leonardopcavalcanti.github.io/farol-paginas/privacidade.html
- Terms of service: https://leonardopcavalcanti.github.io/farol-paginas/termos.html

Os arquivos daqui são a fonte. Mudou aqui, copie para `C:\dev\farol-paginas`,
faça o commit e o push lá: o Pages publica sozinho.

## O que a política afirma, e de onde vem

Cada frase da `privacidade.html` corresponde ao código em 06/11/2026. Se o
código mudar, a política muda junto.

- O servidor grava pergunta, resposta, fontes e tempos, e não grava áudio:
  `servidor/banco/migracoes/001_inicial.sql` (tabelas `sessao` e `turno`).
- O app guarda o áudio dos últimos turnos só na memória:
  `turno/Assistente.kt` (`TURNOS_COM_AUDIO`).
- O texto só sai para Groq ou OpenAI quando o servidor está configurado para
  isso: `LLM_PROVEDOR` e `EMB_PROVEDOR` no `servidor/.env.example` (padrão
  `nenhum`).
- A voz sai do Piper, no próprio servidor, ou do TTS do telefone:
  `VOZ_PROVEDOR` (o `elevenlabs` não está implementado).
- O reconhecimento é o do Android no modo telefone e o dos óculos no modo
  óculos: `voz/ReconhecedorAndroid` e `voz/FalaDosOculos`.
