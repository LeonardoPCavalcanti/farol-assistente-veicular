# Relatório da madrugada de 29/10, terceira parte

Na `main` local, 16 commits à frente da `origin/main`, **sem push**. A reserva
não foi aberta. Nada dos óculos foi tocado.

Suíte do servidor: 477 testes, 477 passam, 0 pulados (com o banco de teste).
Aplicativo: 18 testes de JVM. Todo teste novo foi conferido por mutação: com o
defeito de volta, ele reprova por asserção.

## Resumo

1. **Protocolo (85b4f94):** a `resposta` ganhou `rotulo` ("Luz do painel",
   "Manual do carro") e as mensagens faladas ganharam `texto_falado`. Os dois
   são campos opcionais da v1, e o `protocolo` continua 1.
2. **Aplicativo (399bc76, ba3f32d):** foi redesenhado com a identidade
   App2Car e a conversa no molde do ChatGPT e do Gemini. Tem modo voz com
   orbe e botão "Ouvir de novo". Conferido no Poco.
3. **Monitor (79798cd):** a página foi refeita em três colunas, com a
   conversa ao vivo no centro e na mesma identidade do aplicativo.
4. **Documentação (6c1014d):** a ADR 7b traz a tabela dos três TTFAs e diz
   qual deles se compara com o Glasses2Car. Ela registra também um achado
   sobre o `ttfa_percebido`, que precisa de decisão sua.
5. **Treino (b650746, d3b0597):** o caderno do Colab para o piloto de QLoRA
   está pronto, mas ainda não rodou. O piloto de 60 exemplos está gerando,
   preso na cota.

## 1. `rotulo` e `texto_falado`

Os dois pontos da revisão externa foram aplicados assim:

- **`rotulo`:** cada domínio define o seu (`rotulo: "Luz do painel"` em
  `simbolos.js`). O servidor o põe na `resposta`, e o valor é `null` na recusa
  e na interrupção. O aplicativo mostra `rotulo` e, se faltar, `dominio`. Um
  teste exige que todo domínio da produção tenha um rótulo diferente do nome
  interno.
- **`texto_falado`:** é calculado uma vez, em `src/conversa/pronuncia.js`,
  com um dicionário de palavras que não têm outra leitura sem acento ("nao",
  "voce", "pagina", "tambem", "ate"...). "esta" e "e" ficam de fora. O campo
  vai em `parcial`, `alerta` e `erro` só quando difere do texto. O Piper
  sintetiza o mesmo texto falado, e o TTS do aparelho lê `texto_falado`, ou
  `texto` quando o campo não vem, sem regra própria.
- **O que não mudou:** a tela, o banco e o prompt. O hash do prompt continua
  o mesmo, e as respostas congeladas continuam válidas.

## 2. Aplicativo

Base: o App2Car instalado no Poco (azul-noite `#041228`, ciano `#4CA7CC`) e o
desenho de conversa dos assistentes de chat.

- **Conversa:**
  - a pergunta vai num balão à direita;
  - a resposta aparece solta à esquerda e cresce frase por frase;
  - embaixo dela ficam a fonte, com o rótulo, e duas ações: **Ouvir de novo**
    e **Como cheguei** (os quatro passos com o tempo de cada um, mantidos);
  - a luz de não prosseguir vem num quadro vermelho acima da resposta.
- **Barra de baixo:** é uma pílula com o campo de texto e o botão de onda, que
  abre o modo voz. Enquanto o assistente responde, o botão vira parar.
- **Modo voz:** é a tela para o carro.
  - O orbe ciano respira parado, cresce com o volume da voz enquanto ouve,
    ganha um arco girando enquanto procura e ondula enquanto fala.
  - A fala reconhecida e a resposta aparecem em letra grande.
  - Três botões ficam no alcance do polegar: escrever, falar ou parar, e sair.
- **Ouvir de novo:** guarda o PCM do servidor dos últimos 12 turnos. A frase
  sem áudio é falada pelo TTS.
- **Defeito achado e corrigido (ba3f32d):** sair do modo voz enquanto ele
  ouvia deixava o aviso "Não ouvi nada" na conversa. Agora a escuta é
  cancelada.

Conferido no Poco pelo cabo, contra o servidor com Groq e Piper e o banco de
teste:

- a tela inicial;
- uma pergunta com resposta da página 204 e rótulo "Luz do painel";
- "Como cheguei", com a primeira palavra em 456 ms;
- o modo voz ouvindo;
- "Ouvir de novo", com o botão virando "Parar";
- o cancelamento do modo voz: 12 s depois, nenhum aviso.

A fala real pelo microfone continua sem teste: é de madrugada.

## 3. Monitor

`http://localhost:8787/monitor`, em três colunas:

- **Esquerda:**
  - um mostrador em arco com o TTFA mediano contra a meta de 2 s, e o p90
    como ponto;
  - os números de turnos e de erros;
  - as conexões abertas;
  - a configuração do servidor.
- **Centro, a conversa ao vivo como chat:**
  - a pergunta em balão e a resposta crescendo pelas parciais, com cursor;
  - o alerta vermelho, a fonte com o rótulo e a cascata das etapas com a
    linha dos 2 s;
  - a barra de perguntar em pílula, com botões de ouvir e interromper.
    Interromper agora também cala o áudio que o navegador já tinha na fila.
- **Direita, o inspetor:**
  - aba "Quadros ao vivo", com filtro, pausa e JSON ao clicar;
  - aba "Turno selecionado": clicar numa resposta mostra os marcos do
    servidor e do aplicativo numa linha do tempo, e os quadros daquele turno.

A lógica dos eventos não mudou, e o teste de contrato passa. Conferido no
navegador nos dois temas, em 1440 px e em 390 px (no telefone a conversa vem
primeiro), com uma pergunta de luz de não prosseguir feita pela própria
página.

## 4. Os três TTFAs (ADR 7b)

O TTFA do Glasses2Car é medido **no telefone**, do comando reconhecido ao
começo do áudio, e inclui a rede. Por isso o número comparável com os 440 e
390 ms dele é o do nosso telefone (`pergunta_enviada_ms` até
`primeiro_som_ms`), e não o do servidor. A ADR traz a tabela com os três:

- no telefone;
- no servidor (`ttfa_artigo_ms`);
- primeira frase sem voz.

Cada um é medido num relógio só. O aplicativo já usa `elapsedRealtime`.

Bancada, com duas perguntas digitadas pelo cabo:

| | Telefone | Servidor | Diferença |
|---|---|---|---|
| Primeira pergunta | 489 ms | 327 ms | 162 ms |
| Segunda pergunta | 456 ms | 349 ms | 107 ms |

Pelo cabo, o transporte é o melhor caso. O número do artigo sai da rota real.

**Achado que pede decisão sua:** o `ttfa_percebido_ms` do servidor mede do
**início** da fala ao **envio** do áudio. A tabela da ADR 7 diz "fim da fala
até a primeira amostra", e o comentário no código diz "fim da fala". Não
troquei a definição, porque há turnos gravados com ela. As saídas estão na
ADR 7b. Recomendo medir do fim da fala no telefone e só renomear no servidor.

## 5. Treino

- **Piloto pela opção (d):** o laço roda em segundo plano até 60 exemplos e
  tenta de novo a cada 30 min quando a cota acaba (no máximo 16 tentativas).
  Na hora deste relatório:
  - gravados: 6, sendo 4 da regra antiga e 2 da opção (d), com 0 e 3 trechos
    substituídos;
  - descartados: 6, todos da regra antiga.

  A cota diária do gpt-oss-120b é o gargalo. Cada janela de cota rendeu uns
  2 exemplos.
- **Caderno do Colab** (`servidor/ferramentas/treino/piloto-qlora.ipynb`):
  - os hiperparâmetros são os do plano;
  - a perda conta só na resposta;
  - exporta o GGUF Q4_K_M e o Modelfile do Ollama;
  - recusa exemplo maior que o contexto.

  **Não foi rodado:** esta máquina não tem GPU, e a API do Unsloth muda entre
  versões. A primeira execução é sua, no Colab com T4.

## Para você

1. **Autorizar o push** dos 16 commits. Antes, eu varro o histórico atrás de
   chaves.
2. **Olhar o aplicativo e o monitor:**
   - o aplicativo já está instalado no Poco, e o `adb reverse` continua
     apontado para a porta 8787;
   - o servidor de bancada ficou no ar, na porta 8787, com o banco de teste.
3. **Decidir o `ttfa_percebido`** (ADR 7b), antes da rodada com o aplicativo
   na rota real.
4. **Testar a voz de verdade:** abra o modo voz e fale.
5. **Quando o piloto chegar a 60:**
   - ler a amostra de 30;
   - rodar o caderno no Colab;
   - medir L0 contra L1.
6. Os óculos continuam por último.
