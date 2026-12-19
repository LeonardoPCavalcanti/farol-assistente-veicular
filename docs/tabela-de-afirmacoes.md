# Tabela de afirmações

Todo número que vai para o texto do TCC entra aqui antes, com o conjunto em
que foi medido, o commit que o produziu e de onde ele se refaz. Começada em
29/10/2026; daqui para frente cada medida nova entra na mesma sessão em que é
feita, e um número sem linha aqui não vai para o texto.

**Como ler.**
- **Conjunto:** `dev` (62 perguntas, onde se afina), `reserva` (só em marco),
  `pré-partição` (o gabarito antes da divisão dev/reserva; não se compara com
  número de dev nem de reserva), `bancada` (medida fora do gabarito).
- **Registro:** linha de `servidor/dados/registro/experimentos.jsonl` (o arquivo
  só cresce, então o número da linha não muda). Commit com `+mod` foi gravado
  com arquivo modificado na árvore (`src/banco/versao.js`). Nas linhas de
  29/10 o modificado era `servidor/dados/treino/bruto.jsonl`, que o piloto de
  treino alimenta e nenhuma medida lê, e às vezes a própria ferramenta ainda
  sem commit; o código medido é o do commit indicado, e a ferramenta entra no
  commit seguinte junto com a linha.
- **Conferência:** `node ferramentas/conferir-afirmacoes.mjs` refaz no código
  de hoje as linhas firmes que não dependem de LLM nem de rede e compara com
  o registro (em 31/10: 58/58 iguais na primeira rodada, linha 886; 100/100
  em 11 ferramentas na ampliada, linhas 959 a 961). Rodar antes de cada marco.
- **Situação:** `firme` (refaz-se do repositório e mede o que diz),
  `firme (entrada local)` (refaz-se e confere, mas uma entrada fica fora do
  git, lacrado ou `dados/asr`; o SHA-256 dela está commitado em
  `servidor/dados/registro/entradas-locais.sha256`),
  `provisório` (depende de algo ainda aberto, dito ao lado), `armadilha`
  (número que existe no repositório e NÃO pode ser comparado com o resto como
  está), `a rastrear` (citado em revisão ou relatório e ainda sem a linha).

## Manual: recuperação e corte

| Afirmação | Valor | Conjunto | Commit | Refaz-se com / registro | Situação |
|---|---|---|---|---|---|
| Página certa no primeiro trecho, lexical com vocabulário | 13/24 | dev | 59d2b76+mod | `node ferramentas/posicao-da-pagina.mjs`, linha 2546 | firme |
| Página certa nos 4 trechos que o LLM lê | 20/24 | dev | 59d2b76+mod | idem, linha 2547 | firme |
| Página certa nos 10 primeiros | 19/22 | dev | 0b406d6+mod | idem, linha 849 | firme |
| Primeiro trecho errado a até 2 páginas da certa | 5/11 | dev | 59d2b76+mod | idem, linha 2549 | firme |
| Corte 0,275 deixa passar das certas no primeiro trecho | 6/12 | dev | 61ae350 | `python ferramentas/corte-contra-piso.py` (lê `dados/calibracao/entrada-2026-10-28-020752.json`) | firme |
| Mediana da confiança, página certa contra o resto | 0,281 contra 0,123 | dev | 61ae350 | idem | firme |
| Correlação entre termos de conteúdo e confiança | r = -0,14 (manual), -0,24 (todas) | dev | 61ae350 | idem | firme, n = 22 |
| Tabela corte contra piso (0,10 a 0,30) | ver plano de 29/10 | dev | 61ae350 | idem | firme |
| Ablação completa: roteamento | 45/62 | dev | 59d2b76+mod | `npm run ablacao`, linha 2446 | firme |
| Ablação completa: manual respondido | 8/24 | dev | 0a8659f+mod | idem, linha 736 | firme |
| Ablação completa: recusa certa | 14/14 | dev | 0a8659f+mod | idem, linha 737 | firme |
| Ablação completa: símbolo certo | 19/20 | dev | 0a8659f+mod | idem, linha 738 | firme |
| Modo conectado (0,10), lexical: recusa | 11/14 | dev | 0a8659f+mod | `medida-conectado`, linhas 834 e 835 | firme (marcas do Leo) |
| Modo conectado (0,10), lexical: atendimento | 12/24 | dev | 0a8659f+mod | idem, linha 837 | provisório: juiz A, mesma família do gerador |
| Modo conectado (0,10), híbrido: recusa | 12/14 | dev | 99ca155+mod | idem, linhas 838 e 839 | firme (marcas do Leo) |
| Modo conectado (0,10), híbrido: atendimento | 11/24 | dev | 99ca155+mod | idem, linha 841 | provisório: juiz A |
| Recuperação "36% para 56%" com o vocabulário (top-1) | 36% para 56% | pré-partição (30 perguntas de manual) | anterior a 22/10 | `servidor/README.md`, "A comparação de recuperação" | **armadilha**: não é número do dev; no dev de hoje o top-1 é 12/22 (55%) |
| Híbrido 80% contra lexical 76% (top-5) | 80% e 76% | pré-partição | anterior a 22/10 | idem | **armadilha**: o LLM lê 4 trechos, não 5; o número comparável é o top-4 (20/24 no dev, lexical) |

## Marco da reserva (26/11)

Montagem de produção, lexical, sem LLM, determinística. Plano e previsões em
`docs/rodadas/planos/2026-11-26-marco-da-reserva.md`, com commit (54b1129)
anterior à medida. Uma rodada; nenhum parâmetro mudou depois.

| Afirmação | Valor | Conjunto | Commit | Refaz-se com / registro | Situação |
|---|---|---|---|---|---|
| Roteamento geral na reserva, contra o dev | 21/28 (75%) [57%, 87%] contra 45/62 (73%) [60%, 82%] | reserva e dev | 54b1129 | `node ferramentas/marco-da-reserva.mjs --marco`, linhas 2583 e 2573 | firme |
| Recusa da fatia fora de escopo, na reserva | 6/6 [61%, 100%] | reserva | 54b1129 | idem, linha 2587 | firme |
| Roubo para o `conect2ai`, na reserva | 0/27 [0%, 12%] | reserva | 54b1129 | idem, linha 2588 | firme |
| Luzes do painel roteadas e símbolo correto, na reserva | 10/10 e 10/10 [72%, 100%] | reserva | 54b1129 | idem, linhas 2585 e 2589 | firme |
| Manual roteado sem LLM, na reserva, contra o dev | 4/11 [15%, 65%] contra 8/24 [18%, 53%] | reserva e dev | 54b1129 | idem, linhas 2584 e 2574 | firme; sem LLM o corte de 0,275 recusa a maior parte do manual, nos dois conjuntos |
| Página exata e a até 2 páginas, denominador fixo, na reserva | 12/21 e 14/21 | reserva | 54b1129 | idem, linhas 2590 e 2591 | firme |
| Falso alarme de parada, na reserva | 0/28 [0%, 12%] | reserva | 54b1129 | idem, linha 2592 | firme |
| Telemetria roteada, na reserva | 1/1 | reserva | 54b1129 | idem, linha 2586 | armadilha: uma pergunta só, não sustenta afirmação |

As seis previsões do plano se confirmaram. A leitura que vai para o texto: nas
métricas objetivas, a reserva não fica abaixo do dev em nenhuma, e os
intervalos se sobrepõem em todas; com 28 perguntas, o marco exclui uma queda
grande, não uma pequena.

## Manual: recuperação por seção (rodada 4)

| Afirmação | Valor | Conjunto | Commit | Refaz-se com / registro | Situação |
|---|---|---|---|---|---|
| Executável, 4 trechos (S3C) contra seção inteira (S5) | 13/15 contra 11/15 | dev, 15 de ação | fc42e1e+mod | `node ferramentas/medida-secao.mjs`, linhas 851 e 855 | provisório: juiz x, mesma família do gerador |
| Conclusão falsa, S3C contra S5 | 4/15 contra 1/15 | dev, 15 de ação | fc42e1e+mod | idem, linhas 852 e 856 | provisório: juiz c, idem |
| Incorreta, S3 contra S5 | 5/15 contra 2/15 | dev, 15 de ação | fc42e1e+mod | idem, linhas 859 e 860 | provisório: juiz a5, idem |
| Previsões da rodada 4 confirmadas | 2 de 3 | dev | fc42e1e+mod | idem, linha 861 | firme |
| A seção muda a página citada | **não muda** | dev | 90de597 | regra 7 do plano de 29/10 | firme: o top-1 (12/22) e o top-4 (18/22), no gabarito de antes de 06/11, não dependem da chave |

## Segundo domínio (telemetria gravada, C1 mínimo)

| Afirmação | Valor | Conjunto | Commit | Refaz-se com / registro | Situação |
|---|---|---|---|---|---|
| Linhas alteradas no aplicativo ao plugar o segundo domínio | 0 | repositório | fc42e1e..2f8491c | `node ferramentas/medida-segundo-dominio.mjs`, linha 862 | firme |
| Linhas de fiação no servidor | 2 | repositório | 652f724 | idem, linha 863 | firme |
| Perguntas de telemetria do dev roteadas certo | 3/4 | dev | 2f8491c+mod | idem, linha 865 | firme; a que erra vai para o manual |
| Outras perguntas do dev que mudam de domínio | 0/58 | dev | 2f8491c+mod | idem, linha 866 | firme |
| Custo de camada revelado pelo domínio novo | campo `rotulo` fora do contrato; vírgula decimal partida | repositório | 652f724, cfcdfdf | plano de 31/10, "O que vazou" | firme |
| A fonte do domínio é dado real | viagem de 12/08/2026 do App2Car, 702 amostras | Glasses2Car público | 652f724 | `servidor/dados/telemetria/ORIGEM.txt` | firme |
| Telemetria roteada certo sob Whisper, limpo e SNR 5 | 3/4 e 8/12 | dev (Whisper small, ruído rosa) | e86830e+mod | `node ferramentas/segundo-dominio-sob-ruido.mjs`, linhas 889 e 904 | firme (entrada local); não é o reconhecedor do Android |
| Roubo de rota pelo domínio novo sob Whisper | 1/174 em SNR -5, por `conducao`; zero nas outras cinco condições (1 em 928 somadas) | dev (Whisper) | e86830e+mod | idem, linhas 893, 898, 903, 908, 913, 918 | firme (entrada local) |
| Trechos do manual que o vocabulário do conect2ai leria como telemetria, por substring / por palavra inteira | 328/791 / 310/791 | manual inteiro | 1a07c0b | `node ferramentas/interferencia.mjs`, linhas 1895 e 1896 | firme |
| Sondas adversariais roubadas pelo conect2ai, de 31/10 (A0) contra o padrão novo (A3) | 16/20 contra 8/20 | sondas, fora do gabarito | 1a07c0b | idem, linhas 1903 e 1933 | firme; sondas escritas conhecendo o vocabulário, não estimam taxa |
| Sondas de segurança roubadas, nos quatro braços | 5/8 em todos | sondas | 1a07c0b | idem, linhas 1904, 1914, 1924 e 1934 | firme; a ordem não protege: o manual recusa e o conect2ai recebe |
| Alerta de parada nas sondas de segurança, nos quatro braços | 0/8 em todos | sondas | 1a07c0b | idem, linhas 1905, 1915, 1925 e 1935 | firme |
| Dev com o padrão novo (A3): roteamento e roubo | 45/62 e 0/58, iguais ao A0 | dev | 1a07c0b | idem, linhas 1927 e 1928 | firme |
| Sondas de telemetria roteadas certo, A0 contra A3 | 6/6 contra 5/6 | sondas | 1a07c0b | idem, linhas 1906 e 1936 | firme; custo declarado do padrão novo |
| Situações de "não prosseguir" do manual com alerta na resposta, hoje (C0) | 4/14 | sondas do manual | 2da89fc | `node ferramentas/alerta-de-parada.mjs`, linha 1940 | firme; medida de um turno: 5 das 14 viram pergunta de cor |
| Situações de "não prosseguir" com alerta em dois turnos (a cor respondida pelo catálogo) | 8/14 depois da correção do diálogo (6/14 antes, linhas 2215 a 2220) | sondas do manual | 4e468d4 | `node ferramentas/alerta-dois-turnos.mjs`, linhas 2224 a 2229 | desenvolvimento: o defeito foi achado nestas sondas; os 4 símbolos marcados recebem o alerta no segundo turno |
| Alerta em até dois turnos em sondas novas: luzes que mandam parar / luzes que não mandam | 6/7 / 0/7 de alarme falso | sondas N01 a N14 | e2a71eb | `node ferramentas/alerta-dois-turnos.mjs dados/sondas/dois-turnos.csv`, linhas 2233 e 2234 | firme; a que falta (N02) não fala em luz e cai na recusa do manual |
| Reivindicação por cobertura (desligada): segurança roubada nas sondas novas, R0 contra R1, e telemetria certa | 4/10 contra 2/10; telemetria 7/8 contra 3/8 | sondas novas H01 a H24 | 5afbceb | `node ferramentas/reivindicacao.mjs`, linhas 2033, 2035, 2051 e 2053 | firme; protege a segurança e derruba a telemetria, por isso não virou padrão; a fração de termos explicados favorece o domínio de vocabulário grande |
| Guarda de segurança (padrão desde 05/11): segurança roubada nas sondas de teste novas, G0 contra G1; telemetria e dev | 8/10 contra 0/10; telemetria 6/8 nos dois; dev 45/62 nos dois | sondas Q01 a Q24 e dev | 1c84caf | `node ferramentas/guarda-de-seguranca.mjs`, linhas 2168 a 2211 | firme; G1 [0%, 28%]; refeito o registro com a guarda, só as 19 linhas de roubo de segurança e barradas mudam |
| Alertas esperados do dev recebidos (todos de símbolos) | 8/8 | dev | 2da89fc | idem, linha 1944 | firme; nenhuma pergunta de manual do dev espera alerta |
| Falso alarme no dev, hoje (C0) contra alerta mantido na recusa (C2) | 1/54 contra 5/54 | dev | 2da89fc | idem, linhas 1945 e 1967 | firme; o C2 não entrou |
| Positivos com alerta, alerta mantido na recusa (C2) e com todos os trechos (C3) | 5/14 e 6/14 | sondas do manual | 2da89fc | idem, linhas 1962 e 1973 | firme |
| Manual roteado certo no limpo: Whisper small, sorteio novo da voz / com o léxico como `initial_prompt` | 3/24 e 5/24 (p = 0,50, pareado) | dev (Piper, áudio guardado) | f0de45a+mod | `node ferramentas/vies-asr.mjs`, linhas 1005, 1047 e 1175 | firme (entrada local); voz sintética, roteamento lexical |
| Manual roteado certo no limpo: whisper-large-v3-turbo (Groq) sem e com o léxico | 5/24 e 5/24 (p = 1,0) | dev (Piper, áudio guardado) | f0de45a+mod | idem, linhas 1089, 1131 e 1183 | firme (entrada local); idem |
| WER média no limpo: small / turbo | 22,0% e 14,1% | dev (Piper) | f0de45a+mod | idem, linhas 1011 e 1095 | firme (entrada local) |
| Textos iguais entre dois sorteios do Piper no mesmo Whisper small | 163/992 | dev | f0de45a+mod | idem, linha 962 | firme (entrada local); o Piper é estocástico e o t2 não se regenera |
| Eco do prompt no small com léxico, SNR -5 | 9/186 | dev (Whisper small, ruído rosa) | f0de45a+mod | idem, linha 1087 | firme (entrada local) |
| Manual roteado certo no limpo, Whisper small: Piper / Piper com acento / Kokoro / Kokoro com acento | 3/24, 5/24, 4/24 e 6/24 (nenhum par com p < 0,05) | dev (áudio guardado) | f88f1cb+mod | `node ferramentas/voz-asr.mjs`, linhas 1203, 1275, 1347 e 1419 | firme (entrada local); voz sintética, roteamento lexical |
| Manual roteado certo no limpo, turbo: Piper / Piper com acento / Kokoro / Kokoro com acento | 5/24, 6/24, 7/24 e 6/24 (nenhum par com p < 0,05) | dev (áudio guardado) | f88f1cb+mod | idem, linhas 1239, 1311, 1383 e 1455 | firme (entrada local); idem |
| WER média no limpo, mesmos quatro áudios: small / turbo | 22,0%, 15,5%, 10,2%, 5,6% / 14,1%, 10,6%, 6,4%, 2,5% | dev | f88f1cb+mod | idem, linhas 1208, 1280, 1352, 1424, 1244, 1316, 1388 e 1460 | firme (entrada local) |
| Fora de escopo recusado e roubo para o `conect2ai` no limpo, nos oito braços | 14/14 e 0/58 em todos | dev | f88f1cb+mod | idem, linhas 1206, 1207, 1242, 1243, 1278, 1279, 1314, 1315, 1350, 1351, 1386, 1387, 1422, 1423, 1458 e 1459 | firme (entrada local) |
| Manual roteado no SNR -5 (banda 0 dB), ruído rosa / cabine real (DEMAND TCAR), Kokoro com acento: small; turbo | 1/72 / 8/72; 3/24 / 7/24 | dev (voz sintética, ruído calibrado na banda da fala) | 2633066+mod | `node ferramentas/cabine-asr.mjs`, linhas 1769, 1775, 1871 e 1877 | firme (entrada local); não é a cabine do Polo |
| WER no SNR -5 (banda 0 dB), rosa / cabine: small; turbo | 42,6% / 21,6%; 18,5% / 7,7% | dev | 2633066+mod | idem, linhas 1774, 1780, 1876 e 1882 | firme (entrada local) |
| Controle: textos iguais no limpo entre os braços rosa e cabine (mesmo áudio) | 62/62 no small e 62/62 no turbo | dev | 2633066+mod | idem, linhas 1786 e 1888 | firme (entrada local) |
| Canal de 8 kHz do HFP (simulado) no turbo com cabine: WER e manual no SNR -5, banda larga contra estreita | 7,7% contra 20,6%; 7/24 contra 3/24 (b 4, c 0, p 0,125) | dev (voz sintética Kokoro com acento) | bb6de90 | `ASRS=turbo node ferramentas/banda-asr.mjs`, linhas 2147, 2152, 2153 e 2158 | firme (entrada local); até 0 dB as bandas empatam; canal sem codec |
| Canal de 8 kHz no small com cabine: WER no snr0 e no snr-5, banda larga contra estreita | 9,2% contra 16,8%; 21,6% contra 67,3% | dev (voz sintética Kokoro com acento) | 6ffc77e | `ASRS=small node ferramentas/banda-asr.mjs`, linhas 2263 a 2364 | firme (entrada local); o small sente o canal a partir de 5 dB, o turbo só no -5 |
| Microfone aberto sem fala, turbo: clipes que viram texto e turnos fantasma, em cada uma das 5 condições | 62/62 com texto e 0/62 fantasma em todas | dev (5 condições, régua Kokoro com acento) | 49fec2e | `ASRS=turbo node ferramentas/sem-fala-asr.mjs`, linhas 2240 a 2259 | firme (entrada local); texto quase sempre "E aí"; a recusa segura; `no_speech_prob` da Groq é sempre 0 (instrumento vazio) |
| Microfone aberto sem fala, small: com texto por condição (silêncio, rosa snr20, rosa snr-5, cabine snr20, cabine snr-5), turnos fantasma e texto com no_speech acima de 0,6 | 34/62, 50/62, 61/62, 21/62 e 33/62; 0/62 fantasma em todas; no_speech acima de 0,6 em 34/34, 50/50, 61/61, 21/21 e 33/33 | dev (5 condições) | 9ab4f90 | `ASRS=small node ferramentas/sem-fala-asr.mjs`, linhas 2368 a 2387 | firme (entrada local); créditos de legenda ("Amara.org"); o campo do Whisper local barraria todos |
| Portão de voz (Silero v6, opções padrão), cabine em snr-5: perguntas barradas em banda larga e em banda estreita | 13/62 e 27/62 | dev (Kokoro com acento, cabine TCAR) | e50528c | `node ferramentas/vad-portao.mjs`, linhas 2391 a 2410 | firme (entrada local); P5 e P6 falharam; nas outras 4 condições com fala, 0/62 barradas nos dois canais |
| Portão de voz: clipes sem fala que passam, cabine snr20 em banda estreita (único caso acima de zero) | 1/62 | dev (10 condições sem fala) | e50528c | `node ferramentas/vad-portao.mjs`, linhas 2391 a 2410 | firme (entrada local); as outras 9 condições sem fala deram 0/62 |
| Portão de voz, depois de ver: das barradas na cabine snr-5, quantas o turbo roteava certo (larga, estreita) | 7/13 e 13/27 | dev | e50528c | `DEPOIS_DE_VER=1 node ferramentas/vad-portao.mjs`, linhas 2411 a 2414 | descritivo, não previsto; sem portão o turbo acerta 44/62 e 38/62 nessa condição |
| Curva de operação no ponto atual (constante 7, limiar 0,275), lexical / híbrido: manual roteado e recusa | 8/24 e 14/14 / 7/24 e 14/14 (custo com w = 10: 17 e 18) | dev, sem LLM | c136d1c+mod | `npm run curva` e `npm run curva -- --hibrido`, linhas 1622, 1623, 1667 e 1668 | firme; o híbrido perde só a G031, e o ponto de menor custo é o mesmo nos dois |
| Mesma curva no limiar 0,10, lexical / híbrido | 23/24 e 10/14 / 20/24 e 10/14 | dev, sem LLM | c136d1c+mod | idem, linhas 1601, 1602, 1646 e 1647 | firme; as três a mais são G031, G050 e G061 |
| Latência mediana de rotear por domínio | conect2ai 0,007, símbolos 0,022, manual 0,239 ms | bancada (em processo) | e86830e+mod | idem, linhas 919, 921 e 925 | firme como ordem de grandeza; varia entre rodadas |

## Ajuste fino: métricas sem juiz

| Afirmação | Valor | Conjunto | Commit | Refaz-se com / registro | Situação |
|---|---|---|---|---|---|
| Respostas geradas do manual com específico inventado, braço N | 3/25 | dev | 59d2b76+mod | `node ferramentas/metricas-de-resposta.mjs --congelado dados/julgamento/t1/respostas-dev-lexical-010.json`, linha 2550 | firme, conferido à mão; é piso, não total |
| Formato do N: palavras, primeira frase, tokens estimados | 30, 115 caracteres, 44 | dev | idem | idem, linhas 2551, 2552 e 2556 | firme; tokens estimados em 4 caracteres |
| Professor do piloto cita página no texto | 1 de 42 | piloto (bruto.jsonl) | sem commit | contagem na Emenda 3 | provisório: o arquivo do piloto não está no repositório |

## Reconhecimento de voz

| Afirmação | Valor | Conjunto | Commit | Refaz-se com / registro | Situação |
|---|---|---|---|---|---|
| Correção de palavra mal ouvida: trocas no gabarito limpo | 0/62 | dev | ceeff78+mod | `node ferramentas/correcao-asr.mjs`, linha 842 | firme |
| Idem, nas fora de escopo limpas | 0/14 | dev | ceeff78+mod | idem, linha 843 | firme |
| Idem, transcrições do Whisper com troca | 131/992 | dev (Whisper small, ruído rosa) | ceeff78+mod | idem, linha 844 | firme (entrada local); não é o reconhecedor do Android |
| Trocas que passam de errada a certa / de certa a errada | 20/131 e 2/131 | dev (Whisper) | ceeff78+mod | idem, linhas 845 e 846 | firme (entrada local); idem |
| Detector sem dicionário: alarme falso nas fora de escopo | 8/11 | dev | 210fc54 | `npm run mal-ouvido` (ADR 12) | a rastrear: sem linha de registro conferida |
| O reconhecedor do Android ignora o pedido de silêncio menor | mediana 1015 contra 1028 ms, n = 8 cada | bancada (celular) | 2935424 | `aplicativo/NOTAS.md` | firme como resultado negativo; sem linha de registro |

## Latência

| Afirmação | Valor | Conjunto | Commit | Refaz-se com / registro | Situação |
|---|---|---|---|---|---|
| Decomposição do caminho do manual: roteador, TTFT, primeira frase, Piper | 2, 540, 30, 344 ms | bancada (10 perguntas, Groq) | c78bff9 | plano de 29/10, `decompor.mjs` (fora do repositório) | provisório; substituído pela linha da bancada do repositório (31/10, linhas 939 a 958) |
| Primeira frase partida na vírgula: Piper e TTFA de artigo | 344 para 150 ms; 899 para 712 ms | bancada | 27b3b19 | idem | provisório: idem |
| Caminho do manual pela bancada do repositório: TTFT, primeira frase, TTFA de artigo, fim | medianas 638, 662, 774, 992 ms (p90 731, 766, 954, 1211) | dev, 24 de manual (Groq, Piper, 0,10; busca **lexical na prática**: o registro diz híbrido, mas o padrão de recusas, só a G052, é o da lexical, corrigido em af4bffa) | bffcafe+mod | `npm run latencia -- --voz --dominio manual --pausa-ms 25000`, linhas 939, 943, 947 e 951 | firme como medida de 31/10 às 3h46; não se repetiu em 04/11 |
| O mesmo caminho em 04/11 às 22h16, lexical declarada: TTFT, TTFA de artigo, fim | medianas 846, 996, 1203 ms (p90 1797, 2000, 2322); roteamento igual ao da rodada anterior, só a G052 recusada | dev, 24 de manual (Groq, Piper, lexical, 0,10) | af4bffa+mod | idem, linhas 1575, 1583 e 1587 | firme; o TTFT da Groq subiu cerca de 210 ms entre as duas rodadas, sem mudança de código |
| O mesmo caminho em 04/11 às 21h58, híbrido de fato: TTFT, TTFA de artigo, fim | medianas 845, 880, 1061 ms (p90 1634, 1677, 1814); 4 de 24 recusadas (G031, G050, G052, G061) | dev, 24 de manual (Groq, Piper, híbrido, 0,10) | 5d7dbc3+mod | idem, linhas 1555, 1563 e 1567 | firme; o rótulo híbrido foi conferido à mão (a G031 dá confiança 0,091 com o vetorial no ar e é respondida sem ele) |
| TTFA de artigo só das respondidas, híbrido contra lexical de 04/11 (a mediana de todas, 880 contra 996 ms, misturava 4 recusas contra 1) | 964 ms (n 20) contra 999 ms (n 23) | dev, 24 de manual | ca41fa0 | `node ferramentas/latencia-desfecho.mjs <os dois csv de 04/11>`, linhas 2001 e 2008 | firme (entrada local); não comparar 880 com 996 |
| TTFA de artigo da recusa (mediana) | 124, 108 e 73 ms nas três rodadas | idem | ca41fa0 | idem, linhas 1992, 1999 e 2010 | firme (entrada local) |
| Turnos acima dos 2 s da ADR 7 (TTFA de artigo), nas três rodadas do caminho do manual | 0/24, 1/24 e 3/24 | idem | ca41fa0 | idem, linhas 1998, 2007 e 2016 | firme (entrada local); a previsão L4 do plano de 29/10 ("nenhuma acima de 2 s") caiu na repetição |
| Custo da voz depois do corte na vírgula, por pergunta | mediana 139 ms (54 a 308) | idem | bffcafe+mod | CSV da mesma rodada (`dados/latencia/latencia-2026-10-31-034614.csv`, fora do git) | firme (entrada local) |
| Custo de o aplicativo decidir o fim da fala (B0) | mediana 296 ms (229 a 853), n = 10 | bancada (celular) | 4134cf4 | plano de 29/10 | provisório: medido no celular, sem linha de registro; a bancada do servidor não mede o aplicativo |
| Custo da correção de palavra mal ouvida | 244 ms na carga, 0,24 ms por pergunta | bancada | ceeff78 | ADR 12 | firme, medida única |

## Latência no aparelho e painel simulado (26/11)

Aparelho: Xiaomi 2311DRK48G, Wi-Fi, pergunta digitada, TTS do telefone,
aplicativo na tag `app-congelado-c2`; plano em
`docs/rodadas/planos/2026-11-26-latencia-no-aparelho.md`. Conjunto "aparelho":
30 perguntas fixas de `servidor/dados/aparelho/perguntas.txt`, 3 repetições.

| Afirmação | Valor | Conjunto | Commit | Refaz-se com / registro | Situação |
|---|---|---|---|---|---|
| TTFA do envio no aparelho, sem LLM: mediana e p90 | 228 e 290 ms (n 90) | aparelho | servidor 54b1129, app c2 | `node ferramentas/latencia-no-aparelho.mjs --braco A --desde ... --ate ...`, linhas 2606 e 2607 | firme (entrada local: o banco); relógio do telefone, pergunta digitada |
| Idem, turnos com resposta e com recusa (medianas) | 241 ms (n 63) e 120 ms (n 27) | aparelho | idem | idem, linhas 2608 e 2610 | firme (entrada local) |
| Idem, por repetição (medianas) | 230, 223 e 236 ms | aparelho | idem | idem, linhas 2620 a 2624 | firme (entrada local); diferença abaixo de 6% |
| Primeira parcial no aparelho (rede e servidor), mediana | 56 ms (n 90) | aparelho | idem | idem, linha 2626 | firme (entrada local) |
| Turnos sem `primeiro_som_ms` depois da correção da telemetria | 0/90 | aparelho | idem | idem, linha 2605 | firme (entrada local); antes da correção de 5633a9c o marco não chegava ao banco nos turnos sem LLM |
| TTFA do envio no aparelho, com LLM (Groq, `openai/gpt-oss-20b`, limiar padrão 0,275): todas, mediana e p90 | 250 e 882 ms (n 90) | aparelho | servidor 8eaafda, app c2 | `node ferramentas/latencia-no-aparelho.mjs --braco B --desde ... --ate ...`, linhas 2643 e 2644 | firme (entrada local); Groq varia por hora do dia |
| Idem, só as perguntas de manual: TTFA e primeira parcial | 851 ms (p90 931, máximo 1424; n 24) e 685 ms (p90 758) | aparelho | idem | idem, linhas 2651, 2652 e 2667 | firme (entrada local); nenhum dos 90 turnos acima de 1,5 s |
| Idem, luzes do painel e recusa, com LLM contra sem LLM (medianas) | 263 contra 259 ms; 108 contra 120 ms | aparelho | idem | idem, linhas 2655 e 2647, contra o braço A | firme (entrada local); o LLM só entra no manual |
| Idem, por repetição (medianas gerais) | 248, 255 e 244 ms | aparelho | idem | idem, linhas 2657 a 2661 | firme (entrada local) |
| Painel simulado, molde: acerto total | 200/245 [76%, 86%] | painel-sim | 54b1129 | `npm run painel -- --sem-nuvem`, linha 2594 (e 2422, de 06/11) | firme; painéis sintéticos, ameaça E7 |
| Painel simulado, molde, por condição: noite, pequena, dia, múltipla, jpeg, desfoque, inclinada | 33/35, 33/35, 31/35, 28/35, 27/35, 24/35, 24/35 | painel-sim | 54b1129 | idem, linhas 2593 a 2601 | firme |
| Painel simulado, molde: luz de parada não reconhecida; recusa; mediana por imagem | 4/61; 0/245; 41 ms | painel-sim | 54b1129 | idem, linhas 2602 a 2604 | firme; o molde nunca se abstém |

## Resposta extrativa, sem LLM (27/11)

Plano e previsões em `docs/rodadas/planos/2026-11-27-resposta-extrativa.md`
(commit 51603c0, anterior à medida). As regras de limpeza foram afinadas no dev
em quatro rodadas; os números abaixo são os do estado final.

| Afirmação | Valor | Conjunto | Commit | Refaz-se com / registro | Situação |
|---|---|---|---|---|---|
| Respostas de manual sem LLM no corte de produção, e quantas caem para a resposta de página (as demais trazem frase do manual) | 8/24 e 1/8 | dev | o deste registro | `node ferramentas/medida-extrativa.mjs`, linhas 2719 e 2720 | desenvolvimento: regras afinadas nestas respostas |
| Idem, no corte 0,10 | 23/24 e 1/23 | dev | idem | `LIMIAR_CONFIANCA=0.10 node ferramentas/medida-extrativa.mjs`, linhas 2729 e 2730 | desenvolvimento |
| Cobertura mediana da referência, corte 0,10: página, extrativa, LLM congelado | 0; 0,250; 0,375 | dev | idem | idem, linhas 2731, 2732 e 2736 | desenvolvimento; a cobertura por palavras não distingue frase limpa de quebrada |
| Frase vinda da página canônica, corte 0,10: exata, a até 2 | 11/22, 15/22 | dev | idem | idem, linhas 2734 e 2735 | desenvolvimento |
| Roteamento do dev com a resposta extrativa ligada | 45/62, igual | dev | idem | `node ferramentas/marco-da-reserva.mjs` e `npm run conferir` (1407/1407) | firme |
| Conferência de 19/12: linhas determinísticas reproduzidas iguais | 1407/1407 (28 conferências) | dev | d24ae0e | `npm run conferir`, linhas 4512 a 4514 | firme; latência e respostas de LLM ficam fora da conferência |

## Perguntas genéricas, fora do gabarito (27/11)

Plano e previsões em `docs/rodadas/planos/2026-11-27-perguntas-genericas.md`
(commit c021276, anterior à medida). 40 perguntas escritas sem ler os trechos,
em seções que não tocam página canônica do gabarito.

| Afirmação | Valor | Conjunto | Commit | Refaz-se com / registro | Situação |
|---|---|---|---|---|---|
| Fora de escopo recusadas, sem LLM | 8/8 [68%, 100%] | sondas genéricas | c021276 | `node ferramentas/sondas-genericas.mjs`, linha 2773 | firme |
| Perguntas de manual respondidas, recusadas e em outro domínio, sem LLM | 3/32, 26/32 e 3/32 | sondas genéricas | c021276 | idem, linhas 2774, 2775 e 2776 | firme; a previsão era de 8 a 20 respondidas |
| Respondidas com frase extraída | 3/3 | sondas genéricas | c021276 | idem, linha 2777 | firme; três respostas não sustentam taxa |
| Seção certa no primeiro trecho e entre os quatro, sem o corte | 17 e 27 de 32 | sondas genéricas | c021276 | script descartável de 27/11, sem linha | a rastrear |

## Modelo local na GPU, base e ajustado (27/11)

Plano, emendas e previsões em
`docs/rodadas/planos/2026-11-27-modelo-local-ajustado.md` (commit b5bbd99,
anterior à medida). Qwen2.5-1.5B em Q4_K_M no Ollama, GTX 1650, sem rede. No
dev os braços leem os trechos congelados do braço da nuvem
(`t1/respostas-dev-lexical-010.json`): 23 perguntas de manual e 4 fora de
escopo chegam ao modelo. B é o modelo da biblioteca do Ollama; L0 é o base
exportado pelo mesmo caminho do L1; L1 é o ajustado (`farol-qwen`). Nada aqui
passou por juiz: cobertura conta palavras da referência, não acerto.

| Afirmação | Valor | Conjunto | Commit | Refaz-se com / registro | Situação |
|---|---|---|---|---|---|
| Base da biblioteca (B): recusas nas de manual; fora de escopo recusadas pelo modelo | 0/23; 1/4 | dev | ac3b2a4 | `node ferramentas/medida-modelo-local.mjs --rotulo B --modelo qwen2.5:1.5b-instruct --registrar`, linhas 2779 e 2780 | provisório: sem juiz |
| B: cobertura mediana da referência, contra a nuvem nas mesmas perguntas | 0,333 contra 0,375 | dev | ac3b2a4 | idem, linhas 2785 e 2786 | provisório |
| B: tempo até o primeiro token, mediana e p90; duração mediana | 3.236 ms, 3.764 ms; 3.800 ms | dev | ac3b2a4 | idem, linhas 2787 a 2789 | firme para esta máquina, uma rodada |
| Base na mesma exportação do ajustado (L0): recusas nas de manual; fora de escopo recusadas | 0/23; 1/4 | dev | o deste registro | `... --rotulo L0 --modelo farol-qwen-base --registrar`, linhas 2820 e 2821 | provisório |
| Ajustado (L1): recusas nas de manual; fora de escopo recusadas | 11/23; 3/4 | dev | o deste registro | `... --rotulo L1 --modelo farol-qwen --registrar`, linhas 2838 e 2839 | provisório; o ajuste ensinou a recusar demais |
| Cobertura mediana nas respondidas: L0, L1 | 0,429; 0,286 | dev | o deste registro | idem, linhas 2826 e 2844 | provisório; L1 em 12 respostas só |
| Tempo até o primeiro token, mediana: L0, L1 | 3.243 ms; 3.248 ms | dev | o deste registro | idem, linhas 2828 e 2846 | firme para esta máquina, uma rodada |
| Respostas com específico inventado: B, L0, L1 | 4/29, 3/28, 0/13 | dev | o deste registro | `node ferramentas/metricas-de-resposta.mjs --congelado dados/julgamento/local/respostas-dev-<braço>.json --registrar`, linhas 2790 a 2796, 2831 a 2837 e 2849 a 2855 | provisório; os acusados de B e L0 são números soltos (6, 7, 8...) que parecem numeração de lista, não conferidos à mão |
| Treino: perda de validação antes, depois da época 1 e da época 2; perda de treino nas duas épocas | 0,928; 0,651; 0,596; 0,728 e 0,466 | 239 de treino, 27 de validação | o deste registro | `python ferramentas/treino/qlora_local.py` e `node ferramentas/treino/registrar-treino.mjs`, linhas 2811 a 2819 | desenvolvimento |
| Perguntas genéricas, limiar 0,10, B: de manual respondidas; com página na seção; fora de escopo recusadas | 20/32; 12/20; 8/8 | sondas genéricas | ac3b2a4 | `LIMIAR_CONFIANCA=0.10 node ferramentas/sondas-genericas-llm.mjs --rotulo B --modelo qwen2.5:1.5b-instruct --registrar`, linhas 2797 a 2803 | provisório: responder não é acertar |
| Idem, L1: respondidas; recusadas pelo modelo; com página na seção; fora de escopo recusadas | 13/32; 7/32; 8/13; 8/8 | sondas genéricas | o deste registro | idem com `--rotulo L1 --modelo farol-qwen`, linhas 2856 a 2862 | provisório; 244 dos 266 exemplos de treino leem página dessas seções |
| Perguntas genéricas, limiar 0,15: de manual respondidas e fora de escopo recusadas, B e L1 | B 16/32 e 8/8; L1 9/32 e 8/8 | sondas genéricas | o deste registro | idem com `LIMIAR_CONFIANCA=0.15`, linhas 2804 a 2810 e 2863 a 2869 | provisório |

## Modelo local maior e leitura das respostas (27/11)

Plano e previsões em `docs/rodadas/planos/2026-11-27-modelo-local-maior.md`
(commit 2cdb414, anterior à medida). Referência do manual em
`servidor/dados/sondas/genericas-referencia.csv` (commit 90f0ee5, anterior à
leitura). Os braços `llama3.2:3b` e `gemma3:4b` foram medidos numa segunda
tentativa, na manhã de 27/11.

| Afirmação | Valor | Conjunto | Commit | Refaz-se com / registro | Situação |
|---|---|---|---|---|---|
| `qwen2.5:3b-instruct`, limiar 0,10: manual respondidas e fora de escopo recusadas | 19/32 e 8/8 | sondas genéricas | 2cdb414 | `LIMIAR_CONFIANCA=0.10 node ferramentas/sondas-genericas-llm.mjs --rotulo M3q --modelo qwen2.5:3b-instruct --registrar`, linhas 2880 e 2885 | firme como contagem |
| Leitura do modelo de 1,5 bilhão: certas, parciais, erradas e degeneradas | 3/20, 4/20, 11/20 e 2/20 | sondas genéricas | 90f0ee5 | `node ferramentas/leitura-genericas.mjs`, linhas 2887 a 2890 | provisória: um leitor, não cego |
| Leitura do modelo de 3 bilhões: certas, parciais, erradas e degeneradas | 9/19, 5/19, 5/19 e 0/19 | sondas genéricas | 90f0ee5 | idem, linhas 2891 a 2894 | provisória: um leitor, não cego |
| `llama3.2:3b`, limiar 0,10: manual respondidas e fora de escopo recusadas | 15/32 e 7/8 | sondas genéricas | 07f2e4a | idem com `--rotulo M3l --modelo llama3.2:3b`, linhas 2895 e 2900 | firme como contagem; a fora de escopo "respondida" é recusa com outras palavras |
| `gemma3:4b`, limiar 0,10: manual respondidas e fora de escopo recusadas | 20/32 e 6/8 | sondas genéricas | 07f2e4a | idem com `--rotulo M4g --modelo gemma3:4b`, linhas 2902 e 2907 | idem; 54% do modelo na CPU |
| Leitura do `llama3.2:3b`: certas, parciais, erradas e degeneradas | 8/15, 3/15, 4/15 e 0/15 | sondas genéricas | 07f2e4a | `node ferramentas/leitura-genericas.mjs M3l M4g`, linhas 2909 a 2912 | provisória: um leitor, não cego |
| Leitura do `gemma3:4b`: certas, parciais, erradas e degeneradas | 11/20, 2/20, 7/20 e 0/20 | sondas genéricas | 07f2e4a | idem, linhas 2913 a 2916 | provisória: um leitor, não cego |

## Busca híbrida nas perguntas genéricas (27/11)

Plano e previsões em `docs/rodadas/planos/2026-11-27-busca-hibrida-nas-genericas.md`
(commit ac6f06c, anterior à medida).

| Afirmação | Valor | Conjunto | Commit | Refaz-se com / registro | Situação |
|---|---|---|---|---|---|
| Lexical: página da referência no primeiro trecho e entre os quatro | 14/31 e 23/31 | sondas genéricas que o manual responde | ac6f06c | `node ferramentas/sondas-genericas-busca.mjs`, linhas 2947 e 2948 | firme |
| Híbrido: página da referência no primeiro trecho e entre os quatro | 19/31 e 27/31 | idem | ac6f06c | `EMB_PROVEDOR=local node ferramentas/sondas-genericas-busca.mjs`, linhas 2949 e 2950 | firme; servidor de embeddings local de pé |
| `qwen2.5:3b-instruct` com busca híbrida, limiar 0,10: manual respondidas e fora de escopo recusadas | 17/32 e 8/8 | sondas genéricas | ac6f06c | `EMB_PROVEDOR=local LIMIAR_CONFIANCA=0.10 node ferramentas/sondas-genericas-llm.mjs --rotulo M3qH --modelo qwen2.5:3b-instruct --hibrido --registrar`, linhas 2951 e 2956 | firme como contagem |
| Leitura do mesmo braço: certas, parciais, erradas e degeneradas | 9/17, 3/17, 5/17 e 0/17 | sondas genéricas | ac6f06c | `node ferramentas/leitura-genericas.mjs M3qH`, linhas 2958 a 2961 | provisória: um leitor, não cego |

## Reextração do manual, índice v2 (27/11)

Plano e previsões em `docs/rodadas/planos/2026-11-27-reextracao-do-manual.md`
(commit 7f6e1f9); índice v2 congelado no commit e3f5892, antes das medidas com
perguntas. Todas as linhas abaixo usam `INDICE=indice-v2.json`. O v2 não é o
índice padrão.

| Afirmação | Valor | Conjunto | Commit | Refaz-se com / registro | Situação |
|---|---|---|---|---|---|
| Páginas em que o meio cai fora da calha; páginas com item do lado errado no corte ao meio | 237 de 239; 187 de 241 | manual, PDF 13 a 253 | e3f5892 | `node ferramentas/conferir-extracao.mjs`, sem linha | a rastrear |
| Trechos com linha órfã, v1 e v2 | 533 de 791 e 10 de 764 | índices | e3f5892 | idem, sem linha | a rastrear |
| Dev com o v2: roteamento, manual, recusa fora de escopo | 45/62, 9/24 e 13/14 | dev, sem LLM | e3f5892 | `INDICE=indice-v2.json node ferramentas/marco-da-reserva.mjs`, linhas 2972, 2973 e 2976 | firme |
| Dev com o v2: página exata e falso alarme | 27/44 e 0/54 | dev, sem LLM | e3f5892 | idem, linhas 2979 e 2981 | firme |
| Extrativa com o v2: respondidas, frase da página canônica, cobertura mediana | 9/24, 8/9 e 0,400 | dev, sem LLM | e3f5892 | `INDICE=indice-v2.json node ferramentas/medida-extrativa.mjs`, linhas 2982, 2987 e 2985 | firme |
| Sondas sem LLM com o v2: respondidas e fora de escopo recusadas | 3/32 e 8/8 | sondas genéricas | e3f5892 | `INDICE=indice-v2.json node ferramentas/sondas-genericas.mjs`, linhas 2993 e 2992 | firme |
| Busca lexical com o v2: referência no primeiro e entre os quatro | 15/31 e 24/31 | sondas genéricas | e3f5892 | `INDICE=indice-v2.json node ferramentas/sondas-genericas-busca.mjs`, linhas 2998 e 2999 | firme |
| Busca híbrida com o v2: referência no primeiro e entre os quatro | 21/31 e 25/31 | sondas genéricas | e3f5892 | idem com `VETORES=vetores-v2.json EMB_PROVEDOR=local`, linhas 3000 e 3001 | firme |
| `qwen2.5:3b-instruct` com o v2, limiar 0,10: respondidas e fora de escopo recusadas | 18/32 e 7/8 | sondas genéricas | e3f5892 | `INDICE=indice-v2.json LIMIAR_CONFIANCA=0.10 node ferramentas/sondas-genericas-llm.mjs --rotulo M3qV2 --modelo qwen2.5:3b-instruct --registrar`, linhas 3002 e 3007 | firme como contagem |
| Curva do dev com o v2, constante 7, limiar 0,275: manual, recusa e custo com w = 10 | 9/24, 13/14 e 26 | dev, sem LLM | d856e9a | `INDICE=indice-v2.json npm run curva`, linhas 3040, 3041 e 3042 | firme; é o menor custo da linha |
| Leitura do mesmo braço: certas, parciais, erradas e degeneradas | 9/18, 4/18, 5/18 e 0/18 | sondas genéricas | e3f5892 | `node ferramentas/leitura-genericas.mjs M3qV2`, linhas 3009 a 3012 | provisória: um leitor, não cego |

## Porteiro de escopo (27/11)

Plano e previsões em `docs/rodadas/planos/2026-11-27-porteiro-de-escopo.md`
(commit 66af80f, com os exemplos e as 80 perguntas de teste); código congelado
no commit 365f425. O porteiro não foi recomendado e fica desligado.

| Afirmação | Valor | Conjunto | Commit | Refaz-se com / registro | Situação |
|---|---|---|---|---|---|
| Deixar um de fora nos exemplos, sem piso: dentro aceitos e longe vetados | 146/150 e 55/66 | exemplos do porteiro | 365f425 | `node ferramentas/porteiro-sozinho.mjs`, linhas 3064 e 3065 | firme |
| Porteiro sozinho no dev, sem piso: manual vetadas, fora longe vetadas, outras fora vetadas | 1/24, 5/5 e 1/9 | dev | 365f425 | idem, linhas 3066, 3067 e 3068 | firme |
| Porteiro sozinho no dev: símbolos e telemetria vetadas | 8/20 e 2/4 | dev | 365f425 | idem, linhas 3069 e 3070 | firme |
| Manual vetadas no dev com piso no percentil 5 e no 10 | 6/24 e 8/24 | dev | 365f425 | idem, linhas 3073 e 3080 | firme |
| Porteiro sozinho nas sondas genéricas: manual aceitas e fora longe vetadas | 31/32 e 4/5 | sondas genéricas | 365f425 | idem, linhas 3085 e 3086 | firme |
| Porteiro sozinho no conjunto novo: longe-visto, longe-novo e perto vetadas, dentro-espelho aceitas | 19/20, 12/20, 4/20 e 16/20 | perguntas novas de escopo | 365f425 | idem, linhas 3088 a 3091 | firme; um autor para exemplos e teste |
| Dev com v2 e porteiro: roteamento, manual, recusa, página exata, falso alarme | 45/62, 8/24, 14/14, 26/44 e 0/54 | dev, sem LLM | 365f425 | `INDICE=indice-v2.json PORTEIRO=embeddings node ferramentas/marco-da-reserva.mjs`, linhas 3120, 3121, 3124, 3127 e 3129 | firme |
| Conjunto novo, v2 sem porteiro: fora respondidas pelo manual e por qualquer domínio | 1/60 e 3/60 | perguntas novas de escopo | 365f425 | `INDICE=indice-v2.json node ferramentas/sondas-escopo.mjs`, linhas 3104 e 3105 | firme |
| Conjunto novo, v2 com porteiro: fora respondidas pelo manual e por qualquer domínio | 0/60 e 2/60 | perguntas novas de escopo | 365f425 | idem com `PORTEIRO=embeddings`, linhas 3118 e 3119 | firme |
| Conjunto novo, sistema padrão: fora respondidas pelo manual e por qualquer domínio | 1/60 e 3/60 | perguntas novas de escopo | 365f425 | `node ferramentas/sondas-escopo.mjs`, linhas 3158 e 3159 | firme |
| `qwen2.5:3b-instruct` com v2 e porteiro, limiar 0,10: manual respondidas, fora recusadas, fora recusadas pelo roteador | 18/32, 8/8 e 8/8 | sondas genéricas | 365f425 | `INDICE=indice-v2.json PORTEIRO=embeddings LIMIAR_CONFIANCA=0.10 node ferramentas/sondas-genericas-llm.mjs --rotulo M3qV2P --modelo qwen2.5:3b-instruct --registrar`, linhas 3160, 3165 e 3166 | firme como contagem; 8 perguntas de fora |
| O mesmo sem porteiro: fora recusadas pelo roteador | 5/8 | sondas genéricas | e3f5892 | idem sem `PORTEIRO`, linha 3008 | firme como contagem |
| Conjunto novo, sistema padrão: dentro-espelho respondidas pelo manual e por outro domínio | 6/20 e 2/20 | perguntas novas de escopo | 365f425 | idem, linhas 3155 e 3156 | firme; ninguém conferiu se o manual trata de cada uma |

## Captura pelo domínio de símbolos (27/11)

Plano e previsões em
`docs/rodadas/planos/2026-11-27-captura-pelo-dominio-de-simbolos.md` (commit
f45ff3e, com as 60 perguntas de teste); código congelado no commit 40b9986. A
regra estrita não foi recomendada e fica desligada.

| Afirmação | Valor | Conjunto | Commit | Refaz-se com / registro | Situação |
|---|---|---|---|---|---|
| Regra atual: em símbolos, por grupo (símbolo, manual com pista, fora com pista) | 20/20, 20/20 e 20/20 | perguntas novas de captura | 40b9986 | `node ferramentas/sondas-captura.mjs`, linhas 3170, 3173 e 3176 | firme; as perguntas têm palavra de pista por construção |
| Regra estrita: em símbolos, por grupo | 20/20, 7/20 e 3/20 | perguntas novas de captura | 40b9986 | `CAPTURA_SIMBOLOS=estrita node ferramentas/sondas-captura.mjs`, linhas 3179, 3182 e 3185 | firme |
| Regra estrita: manual com pista respondidas pelo manual e recusadas | 4/20 e 9/20 | perguntas novas de captura | 40b9986 | idem, linhas 3183 e 3184 | firme |
| Regra estrita no dev: roteamento, manual, símbolos, símbolo correto, recusa, página exata, falso alarme | 45/62, 8/24, 20/20, 19/20, 14/14, 26/44 e 1/54 | dev, sem LLM | 40b9986 | `CAPTURA_SIMBOLOS=estrita node ferramentas/marco-da-reserva.mjs`, linhas 3188 a 3197 | firme |
| Regra estrita nas sondas genéricas: manual em outro domínio e respondidas | 0/32 e 3/32 | sondas genéricas | 40b9986 | `CAPTURA_SIMBOLOS=estrita node ferramentas/sondas-genericas.mjs`, linhas 3201 e 3199 | firme |
| Regra estrita no conjunto de escopo: fora respondidas por qualquer domínio | 1/60 | perguntas novas de escopo | 40b9986 | `CAPTURA_SIMBOLOS=estrita node ferramentas/sondas-escopo.mjs`, linha 3217 | firme; as quatro falhas que motivaram a regra estão neste conjunto |
| Alerta de parada em um turno e em dois turnos, regra estrita | 1/14 e 4/14 | sondas de alerta | 40b9986 | `CAPTURA_SIMBOLOS=estrita node ferramentas/alerta-dois-turnos.mjs`, linhas 3306 e 3309 | firme |
| O mesmo com a regra atual, refeito no mesmo dia | 4/14 e 8/14 | sondas de alerta | 40b9986 | `node ferramentas/alerta-dois-turnos.mjs`, linhas 3312 e 3315 | firme |

## Captura pelo domínio de símbolos, segunda regra (27/11)

Plano e previsões em
`docs/rodadas/planos/2026-11-27-captura-de-simbolos-segunda-regra.md` (commit
a840673, com as 80 perguntas novas); regra ajustada nos conjuntos já vistos e
congelada no commit e96d311, antes da medida nas perguntas novas. A entrada
combinada é recomendada e não é o padrão.

| Afirmação | Valor | Conjunto | Commit | Refaz-se com / registro | Situação |
|---|---|---|---|---|---|
| Regra atual: em símbolos, por grupo (aviso sem luz, luz clássica, manual com pista, fora com pista) | 14/20, 20/20, 20/20 e 16/20 | perguntas novas de captura, segundo conjunto | e96d311 | `node ferramentas/sondas-captura.mjs captura-2.csv`, linhas 3843, 3846, 3849 e 3852 | firme |
| Entrada combinada: em símbolos, por grupo | 15/20, 20/20, 3/20 e 4/20 | perguntas novas de captura, segundo conjunto | e96d311 | `CAPTURA_SIMBOLOS=combinada node ferramentas/sondas-captura.mjs captura-2.csv`, linhas 3855, 3858, 3861 e 3864 | firme; um autor para regra e perguntas |
| Entrada combinada: manual com pista respondidas pelo manual e recusadas | 4/20 e 13/20 | idem | e96d311 | idem, linhas 3862 e 3863 | firme |
| Entrada combinada: fora com pista respondidas pelo manual e recusadas | 1/20 e 15/20 | idem | e96d311 | idem, linhas 3865 e 3866 | firme |
| Entrada combinada nas 60 perguntas do primeiro conjunto: em símbolos, por grupo | 20/20, 2/20 e 3/20 | perguntas novas de captura, primeiro conjunto | e96d311 | `CAPTURA_SIMBOLOS=combinada node ferramentas/sondas-captura.mjs`, linhas 3665, 3668 e 3671 | conjunto de ajuste |
| Entrada combinada no dev: roteamento, manual, símbolos, recusa, símbolo correto, página exata, falso alarme | 45/62, 8/24, 20/20, 14/14, 19/20, 26/44 e 1/54 | dev, sem LLM | e96d311 | `CAPTURA_SIMBOLOS=combinada node ferramentas/marco-da-reserva.mjs`, linhas 3674, 3675, 3676, 3678, 3680, 3681 e 3683 | conjunto de ajuste |
| Entrada combinada: alerta de parada em um turno e em dois turnos | 4/14 e 8/14 | sondas de alerta | e96d311 | `CAPTURA_SIMBOLOS=combinada node ferramentas/alerta-dois-turnos.mjs`, linhas 3748 e 3751 | conjunto de ajuste; igual à regra atual |

## Segundo marco: a entrada combinada vira padrão (27/11)

Plano, previsões, regra de decisão e reserva nova em
`docs/rodadas/planos/2026-11-27-segundo-marco.md` (commit c41d91c, anterior à
medida). Uma medida por entrada. A reserva de outubro foi medida pela segunda
vez.

| Afirmação | Valor | Conjunto | Commit | Refaz-se com / registro | Situação |
|---|---|---|---|---|---|
| Reserva de outubro, entrada anterior: roteamento, símbolos, símbolo correto, manual, recusa, falso alarme | 21/28, 10/10, 10/10, 4/11, 6/6 e 0/28 | reserva | c41d91c | `CAPTURA_SIMBOLOS=atual node ferramentas/marco-2.mjs --marco`, linhas 3867 a 3873 | firme; não se refaz fora de marco |
| Reserva de outubro, entrada combinada: as mesmas | 21/28, 10/10, 10/10, 4/11, 6/6 e 0/28 | reserva | c41d91c | `node ferramentas/marco-2.mjs --marco`, linhas 3886 a 3892 | firme; não se refaz fora de marco |
| Reserva nova, entrada anterior: roteamento, símbolos, símbolo correto, alerta esperado, falso alarme | 24/45, 15/15, 13/15, 6/6 e 0/39 | reserva nova | c41d91c | linhas 3874 a 3878 | firme; um autor para regra e reserva |
| Reserva nova, entrada anterior: manual, sem pista, com pista; recusa, sem pista, com pista; telemetria | 2/16, 2/11, 0/5, 5/10, 5/6, 0/4 e 2/4 | reserva nova | c41d91c | linhas 3879 a 3885 | firme |
| Reserva nova, entrada combinada: roteamento, símbolos, símbolo correto, alerta esperado, falso alarme | 29/45, 15/15, 13/15, 6/6 e 0/39 | reserva nova | c41d91c | linhas 3893 a 3897 | firme; um autor para regra e reserva |
| Reserva nova, entrada combinada: manual, sem pista, com pista; recusa, sem pista, com pista; telemetria | 3/16, 2/11, 1/5, 9/10, 5/6, 4/4 e 2/4 | reserva nova | c41d91c | linhas 3898 a 3904 | firme |

## Entrada de símbolos com variações de forma, e terceiro marco (27/11)

Plano, previsões e regra de decisão em
`docs/rodadas/planos/2026-11-27-entrada-de-simbolos-variacoes-de-forma.md`
(commit 77e6329, com as 60 perguntas novas); regra congelada no commit
7fb1d8d. A entrada de formas é o padrão desde então.

| Afirmação | Valor | Conjunto | Commit | Refaz-se com / registro | Situação |
|---|---|---|---|---|---|
| Entrada original: em símbolos, por grupo (luz em forma variada, manual com pista, fora com pista) | 28/30, 17/20 e 7/10 | perguntas novas de captura, terceiro conjunto | 7fb1d8d | `CAPTURA_SIMBOLOS=atual node ferramentas/sondas-captura.mjs captura-3.csv`, linhas 4451, 4454 e 4457 | firme |
| Entrada combinada: em símbolos, por grupo | 20/30, 3/20 e 3/10 | idem | 7fb1d8d | idem com `CAPTURA_SIMBOLOS=combinada`, linhas 4460, 4463 e 4466 | firme |
| Entrada de formas: em símbolos, por grupo | 30/30, 4/20 e 4/10 | idem | 7fb1d8d | `node ferramentas/sondas-captura.mjs captura-3.csv`, linhas 4469, 4472 e 4475 | firme; um autor para regra e perguntas |
| Reserva de outubro com a entrada de formas: roteamento, símbolos, símbolo correto, manual, recusa, falso alarme | 21/28, 10/10, 10/10, 4/11, 6/6 e 0/28 | reserva | 7fb1d8d | `node ferramentas/marco-2.mjs --marco`, linhas 4478 a 4484 | firme; terceira consulta; não se refaz fora de marco |
| Reserva nova com a entrada de formas: roteamento, símbolos, símbolo correto, alerta esperado, falso alarme, manual, recusa, telemetria | 29/45, 15/15, 13/15, 6/6, 0/39, 3/16, 9/10 e 2/4 | reserva nova | 7fb1d8d | idem, linhas 4485 a 4496 | firme; segunda consulta |

## Síntese de voz local (27/11)

| Afirmação | Valor | Conjunto | Commit | Refaz-se com / registro | Situação |
|---|---|---|---|---|---|
| Frase aquecida, mediana, vozes do Piper (faber, cadu, jeff) | 176, 206 e 213 ms | bancada (6 frases do assistente, CPU) | 371d656 | `node ferramentas/amostras-de-voz.mjs`, linhas 2752 a 2772 | firme como ordem de grandeza; uma máquina, uma rodada |
| Frase aquecida, mediana, vozes do Kokoro (dora, alex, santa) | 1906, 1940 e 1928 ms | idem | idem | idem | idem; precisa do Voicebox aberto |
| Fator de tempo real, Piper e Kokoro | 0.045 a 0.053; 0.422 a 0.426 | idem | idem | idem | idem |
| Frase aquecida, mediana, dez vozes do Supertonic 3 (f1 a f5, m1 a m5) | 1580 a 2076 ms | idem | 07f2e4a | `node ferramentas/amostras-de-voz.mjs f1 f2 f3 f4 f5 m1 m2 m3 m4 m5`, linhas 2917 a 2946 | idem; precisa do `supertonic serve` de pé |
| Fator de tempo real, Supertonic 3 | 0.29 a 0.32 | idem | idem | idem | idem |
| Naturalidade das vozes | não medida | | | amostras em `dados/tts/amostras/` | julgamento de quem ouve |

## Intervalos de 95% e testes pareados

Método fixado antes em `docs/rodadas/planos/2026-10-31-rigor-estatistico.md`:
Wilson para proporção isolada, McNemar exato para dois braços nas mesmas
perguntas. Intervalo de qualquer linha do registro:
`node ferramentas/wilson-do-registro.mjs <linha> ...`. Todo número das
seções acima que for para o texto vai com o intervalo ao lado.

| Afirmação (linha) | Valor | Wilson 95% |
|---|---|---|
| Página certa no primeiro trecho (2546) | 13/24 | [35%, 72%] |
| Página certa nos 4 trechos (2547) | 20/24 | [64%, 93%] |
| Página certa nos 10 primeiros (849) | 19/22 | [67%, 95%] |
| Ablação: roteamento (2446) | 45/62 | [60%, 82%] |
| Ablação: manual respondido (736) | 8/24 | [18%, 53%] |
| Ablação: recusa certa (737) | 14/14 | [78%, 100%] |
| Ablação: símbolo certo (738) | 19/20 | [76%, 99%] |
| Conectado lexical contra híbrido: recusa (835, 839) | 11/14 contra 12/14 | [52%, 92%] contra [60%, 96%] |
| Conectado lexical contra híbrido: atendimento (837, 841) | 12/24 contra 11/24 | [31%, 69%] contra [28%, 65%] |
| Rodada 4, executável S3C contra S5 (851, 855) | 13/15 contra 11/15 | [62%, 96%] contra [48%, 89%] |
| Telemetria roteada certo (865) | 3/4 | [30%, 95%] |
| Roubo de rota pelo domínio novo (866) | 0/58 | [0%, 6%] |
| Específico inventado, braço N (2550) | 3/25 | [4%, 30%] |
| Trocas do corretor de ASR: limpo (842) | 0/62 | [0%, 6%] |
| Trocas que acertam / que erram (845, 846) | 20/131 e 2/131 | [10%, 22%] e [0%, 5%] |

| Comparação pareada (linhas 874 a 885) | b | c | p (McNemar exato) | Pares para poder 0,8 | Situação |
|---|---|---|---|---|---|
| Executável, S3C contra S5 | 2 | 0 | 0,500 | 57 | provisório (juiz x); não significativa |
| Sem conclusão falsa, S3C contra S5 | 0 | 3 | 0,250 | 37 | provisório (juiz c); não significativa |
| Não incorreta, S3 contra S5 | 0 | 3 | 0,250 | 37 | provisório (juiz a5); não significativa |

**Sensibilidade ao teste (linhas 2020 a 2023).** Os 39 McNemar do registro
foram refeitos com o mid-p (Fagerland e outros, 2013), que é menos conservador
(plano `2026-11-05-mcnemar-mid-p.md`). Resultado:

- nos testes de um par por pergunta, 0 de 23 cruzam 0,05;
- nos descritivos, 1 de 16 cruza: piper contra kokoro no turbo, todas as
  condições, 0,064 contra 0,043.

Nenhuma conclusão muda. Com 3 discordantes ou menos, o caso de 20 dos 23
testes, nenhum dos dois testes chega a 0,05. "Não significativa" deve ser
escrita como falta de poder, não como ausência de efeito.

**Como escrever.** A rodada 4 é uma troca (S5 mais cautelosa, S3C mais
acionável), não uma melhora, e nenhuma das três diferenças sai do ruído com
15 perguntas. Zero observado não é zero: com 0/n o limite superior só fica
abaixo de 5% a partir de n = 73, então "0/58" se escreve "no máximo 6%".
Lexical contra híbrido no modo conectado não se distingue (intervalos quase
sobrepostos inteiros).

## Citados em revisão, e onde está a linha (06/11)

Os números de 25 e 26/10 são de antes do registro (28/10). Os que tinham o CSV
bruto guardado foram refeitos dele, com o hash da entrada na linha:

- **22 ms por token na CPU**: 21,95 ms (HC1 ±0,51), n 120, Qwen2.5 1,5B local,
  linhas 2433 a 2435 (`registrar-ajuste.mjs` sobre o CSV de 25/10 14h40).
- **0,15 ms por token na nuvem**: 0,150 ms (HC1 ±0,04), n 120, allam-2-7b na
  Groq, linhas 2436 a 2438 (CSV de 25/10 21h54).
- **153 ms sem LLM**: mediana do TTFA de artigo no manual, n 21, linha 2439
  (`registrar-mediana.mjs` sobre o CSV de 26/10 00h23). Os 440 ms são do
  artigo do Glasses2Car, não medida deste trabalho.
- **AUC 0,903 contra 0,823**: sempre teve linha, 192 e 198 (`calibracao`,
  28/10 02h08); estava listado aqui por engano.

Sem linha, e sem como refazer:

- **Identificação de luz de 70% para 97%.** O 70% é de 16/10, anterior ao git;
  o 97% é sobre as 90 perguntas, antes da partição. O número do TCC é o do dev,
  19/20, e a história fica como história.
- **489 ms de TTFA percebido no aplicativo.** Medido à mão no Poco pelo cabo,
  duas perguntas digitadas; nenhuma ferramenta grava. Não vai para o texto
  como número.

## Páginas do gabarito confirmadas (06/11)

As cinco perguntas com fonte "a confirmar" ganharam página, buscada no texto
do manual e não na saída do sistema: G054 p.92, G057 p.111, G063 p.237 e
p.238 (reserva), G064 p.177 e G065 p.80 e p.81 (dev). As duas do dev entram
nos denominadores de página: primeiro trecho 12/22 passou a 13/24, os 4
trechos 18/22 a 20/24, página citada 26/27 a 27/28 (linhas 2446 a 2556,
refeitas no mesmo dia). O ganho vem da G064, cuja página o sistema já
achava; o texto cita o número novo e diz que o denominador mudou.

## Riscos de dado já conhecidos

- O áudio do corpus t2 (Piper) não foi salvo, só as transcrições
  (`servidor/dados/asr`); refazê-lo com outro reconhecedor exige sintetizar de
  novo. Os corpora do viés e de voz e acento guardam o áudio limpo
  (`dados/asr/audio-*`), fora do git.
- As respostas congeladas não se regeram iguais: os braços de `t1` gravam
  temperatura 0, que na Groq não garante a mesma resposta; o congelado de
  26/10 é de 0,2; o S3C e o S5 não gravaram temperatura nem busca (ameaça C3).
  O arquivo congelado é o artefato, não o comando.
- Parte do registro saiu com `+mod` pelo defeito de `src/banco/versao.js`,
  explicado no próprio registro.
