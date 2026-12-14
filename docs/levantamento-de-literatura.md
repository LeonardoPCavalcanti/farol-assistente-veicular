# Levantamento de literatura e de prática para o TCC Farol

Assistente de voz veicular (manual do proprietário do VW Polo 2019) usado por óculos Ray-Ban Meta, com roteamento entre domínios (símbolos do painel, manual, telemetria), recusa calibrada por custo, LLM opcional com 4 trechos recuperados e TTS em fluxo.

Convenções deste documento:

* Cada fonte traz: referência, endereço, o que ela de fato diz (conferido na página do artigo, no resumo oficial ou no texto) e a relação com o TCC.
* "Apoia" indica que a fonte sustenta uma escolha do trabalho; "Desafia" indica que a fonte questiona uma escolha ou expõe um risco.
* Números citados entre aspas ou com valor exato foram lidos no resumo ou no corpo do trabalho. Onde só o resumo foi lido, isso está dito.
* Data do levantamento: 05/11/2026. Os endereços foram consultados nessa data.
* A seção final ordena o que a literatura sugere que falta; o que já foi feito depois do levantamento está marcado em "Situação", no fim.

---

## 1. Assistentes de voz no carro, distração e latência aceitável

### 1.1 NHTSA (2013). Visual-Manual NHTSA Driver Distraction Guidelines for In-Vehicle Electronic Devices. Federal Register 78 FR 24817 a 24890, documento 2013-09883, processo NHTSA-2010-0053.
URL: https://regulations.justia.com/regulations/fedreg/2013/04/26/2013-09883.html (há também a página do DOT: https://www.transportation.gov/regulations/federal-register-documents/2013-09883)

O que diz: diretrizes voluntárias (Fase 1) para dispositivos instalados de fábrica. O critério de aceitação de tarefa é olhar para fora da estrada no máximo 2 s por olhada (média) e no máximo 12 s somados por tarefa; recomenda bloquear entrada manual de texto com o veículo em movimento. Uma Fase 2 (81 FR 87656, 2016) estende a ideia a dispositivos portáteis e de pós-venda. As diretrizes tratam só da interface visual-manual; a interface auditivo-vocal ficou de fora.

Relação com o TCC: Apoia a escolha de interação só por voz pelos óculos (sem tela, sem toque), que por construção fica fora do orçamento de 2 s/12 s de olhar. Desafia a leitura ingênua de que "não olhar = seguro": a própria NHTSA não regulou a carga cognitiva da fala, e o texto do TCC deve dizer que a norma não cobre o caso auditivo-vocal em vez de usar a norma como aval.

### 1.2 Strayer, D. L.; Turrill, J.; Cooper, J. M.; Coleman, J. R.; Medeiros-Ward, N. et al. (2015). Assessing Cognitive Distraction in the Automobile. Human Factors, 57(8). DOI: 10.1177/0018720815575149
URL: https://doi.org/10.1177/0018720815575149 (relatório técnico AAA de 2013: https://aaafoundation.org/measuring-cognitive-distraction-automobile/)

O que diz: em três estudos (laboratório, simulador, veículo instrumentado) com oito tarefas, ouvir rádio ou audiolivro teve carga cognitiva baixa, conversar (passageiro ou celular, inclusive viva-voz) teve carga moderada, e um sistema de e-mail por fala para texto teve carga alta. Conclui que a adoção de sistemas por voz no veículo pode ter consequências não intencionais para a segurança. No relatório AAA de 2013, na escala de 1 a 5, rádio ficou em 1,21 e fala para texto em 3,06.

Relação com o TCC: Desafia diretamente a premissa de que mãos livres equivale a sem distração. O TCC deve tratar a distração cognitiva como ameaça à validade de construto ("ajuda o motorista") e ser modesto: o trabalho mede acerto e latência, não segurança. Apoia respostas curtas e a recusa ("não sei, confira o manual") como mecanismo que encurta a interação.

### 1.3 Strayer, D. L.; Cooper, J. M.; McCarty, M. M.; Getty, D. J. et al. (2019). Visual and Cognitive Demands of CarPlay, Android Auto, and Five Native Infotainment Systems. Human Factors, 61(8). DOI: 10.1177/0018720819836575
URL: https://doi.org/10.1177/0018720819836575 (relatório AAA de 2017 com 30 veículos: https://aaafoundation.org/research/visual-cognitive-demands-using-vehicle-information-systems/)

O que diz: teste em estrada com 24 participantes por configuração; a carga de trabalho foi maior nos sistemas nativos das montadoras do que em CarPlay e Android Auto, e a demanda varia por tipo de tarefa e modalidade. No relatório de 2017, a voz reduziu a demanda visual, mas tarefas por voz ficaram mais longas, o que compensa parte do ganho.

Relação com o TCC: Apoia o argumento de que o desenho da interface (e não só a modalidade) define a carga. Desafia: tempo de tarefa longo por voz é custo real; respostas longas do LLM aumentam o tempo de tarefa. Sugere medir duração da resposta falada (segundos de áudio) além do TTFA.

### 1.4 Sogemeier, D.; Forster, Y.; Naujoks, F.; Krems, J. F.; Keinath, A. (2024). The Importance of Timing: An Expert Evaluation on Latencies for Voice Assistants. Proceedings of the HFES Annual Meeting, 68(1), pp. 1098-1100. DOI: 10.1177/10711813241260290
URL: https://doi.org/10.1177/10711813241260290 (registro TRID: https://trid.trb.org/View/2754236)

O que diz: em simulador, seis especialistas avaliaram latências de um assistente de voz veicular. Para manter satisfação, a latência não deve passar de 5 s; um atraso leve de 1,5 s foi o mais bem avaliado, e latências mais curtas tiveram a maior variância entre especialistas. A tolerância foi maior no domínio de navegação.

Relação com o TCC: Apoia fixar um limiar de TTFA na casa de 1,5 s (alvo) e 5 s (teto) para o contexto veicular, em vez do alvo humano de 200 ms. Ressalva: n = 6 especialistas, resumo de congresso; usar como indicação, não como norma.

### 1.5 Stivers, T. et al. (2009). Universals and cultural variation in turn-taking in conversation. PNAS, 106(26), pp. 10587-10592. DOI: 10.1073/pnas.0903616106
URL: https://doi.org/10.1073/pnas.0903616106 (texto aberto: https://pmc.ncbi.nlm.nih.gov/articles/PMC2705608)

O que diz: em 10 línguas, todas evitam sobreposição e minimizam o silêncio entre turnos; a média de intervalo entre turnos difere entre línguas apenas dentro de cerca de 250 ms da média geral.

### 1.6 Levinson, S. C.; Torreira, F. (2015). Timing in turn-taking and its implications for processing models of language. Frontiers in Psychology, 6:731. DOI: 10.3389/fpsyg.2015.00731
URL: https://doi.org/10.3389/fpsyg.2015.00731

O que diz: os intervalos entre turnos são da ordem de 200 ms, enquanto a latência de produção da fala passa de 600 ms; logo, o ouvinte prevê o fim do turno e prepara a resposta antes.

Relação com o TCC (1.5 e 1.6): Apoiam a escolha do TTFA como métrica central e o uso de TTS em fluxo. Desafiam qualquer afirmação de "conversa natural": um pipeline ASR, roteamento, LLM e TTS em cascata não chega a 200 ms. O texto deve separar o referencial humano (200 ms) do referencial aceitável para assistente veicular (1.4).

### 1.7 Skantze, G. (2021). Turn-taking in Conversational Systems and Human-Robot Interaction: A Review. Computer Speech and Language, 67, 101178. DOI: 10.1016/j.csl.2020.101178
URL: https://doi.org/10.1016/j.csl.2020.101178

O que diz: revisão sobre como sistemas de diálogo detectam fim de turno (silêncio, prosódia, sintaxe, modelos preditivos) e por que limiares fixos de silêncio são a abordagem mais simples e a mais lenta.

Relação com o TCC: Desafia o reconhecedor que espera cerca de 1 s de silêncio: esse tempo de fim de turno entra no tempo percebido pelo usuário e não aparece se o TTFA for medido a partir do texto reconhecido.

### 1.8 Kramer, K. H. (lead author). Voice AI and Voice Agents: An Illustrated Primer (atualizado em junho de 2026). Guia de praticante (Daily/Pipecat).
URL: https://voiceaiandvoiceagents.com/

O que diz: resposta típica em conversa humana em torno de 500 ms; muitas latências divulgadas não são "voz a voz" porque medem só a inferência e omitem processamento de áudio, atraso de detecção de fim de fala, transporte de rede e sistema operacional. Recomenda medir gravando a conversa e marcando, na forma de onda, do fim da fala do usuário ao início da fala do agente; cita orçamento de 1.000 ms voz a voz como alvo de referência e decisões de fim de turno em cerca de 250 ms com VAD mais modelo de turno.

Relação com o TCC: Apoia a decomposição do TTFA em origens (o TCC já separa 3 origens). Desafia: se o TTFA do TCC começa no texto final do ASR, ele omite o atraso de fim de fala (cerca de 1 s) e o transporte Bluetooth e WebSocket. Sugere uma medição de ponta a ponta por gravação, ao menos em poucas amostras.

---

## 2. Robustez do ASR na cabine

### 2.1 Stefanakis, N.; Kalaitzakis, M.; Symiakakis, A.; Papadakis, S.; Pavlidi, D. (2025). CAVEMOVE: An Acoustic Database for the Study of Voice-enabled Technologies inside Moving Vehicles. arXiv:2508.19691. Dados: DOI 10.5281/zenodo.13594242
URL: https://arxiv.org/abs/2508.19691

O que diz: base com respostas ao impulso (condição estática) e ruído em várias velocidades e aberturas de janela, com arranjo compacto e microfones distribuídos, e API em Python para gerar misturas fala mais ruído. O texto calcula SNR como nível A-ponderado da fala (esforço vocal normal, medido com alto-falante calibrado no banco do motorista) menos nível A-ponderado do ruído; o ruído parte de 42,0 dBA parado e passa de 80 dBA nas maiores velocidades; a faixa de SNR passa de 30 dB entre a condição mais quieta e a mais ruidosa, e a 70 km/h com janelas fechadas o SNR pode ficar abaixo de 0 dB. O artigo avisa que a métrica assume esforço vocal normal.

Relação com o TCC: Apoia a calibração por SNR e dá a faixa de referência pública. Desafia a comparação direta: o TCC calibra SNR na banda de fala, e o CAVEMOVE usa ponderação A em nível de pressão sonora; as duas escalas não são intercambiáveis sem conversão explícita. O texto deve dizer qual é a diferença e em que sentido ela enviesa (a ponderação A atenua as baixas frequências, onde está a maior parte do ruído de rolagem).

### 2.2 Thiemann, J.; Ito, N.; Vincent, E. (2013). The Diverse Environments Multi-channel Acoustic Noise Database (DEMAND). Proceedings of Meetings on Acoustics, 19. DOI: 10.1121/1.4799597
URL: https://doi.org/10.1121/1.4799597 (dados: https://zenodo.org/records/1227121)

O que diz: gravações de ruído real em 16 canais (arranjo com distâncias de 5 cm a 21,8 cm), disponíveis a 48 kHz e 16 kHz, em categorias que incluem TCAR (interior de carro), TBUS e STRAFFIC; licença CC BY-SA 3.0.

Relação com o TCC: Apoia o uso do TCAR como ruído real de cabine. Desafia: é uma única gravação de carro (um veículo, uma condição), sem variação de velocidade; não substitui a faixa do CAVEMOVE. Declarar como limitação.

### 2.3 Lee, B.; Hasegawa-Johnson, M. et al. (2004). AVICAR: Audio-Visual Speech Corpus in a Car Environment. Interspeech 2004.
URL: https://www.isca-archive.org/interspeech_2004/lee04m_interspeech.html

O que diz: corpus audiovisual gravado em carro com 100 falantes (50 homens, 50 mulheres), dígitos, letras, números de telefone e frases em inglês, em cinco condições: parado, 35 mph e 55 mph com janelas abertas ou fechadas.

### 2.4 Hansen, J. H. L.; Angkititrakul, P.; Plucienkowski, J.; Gallant, S. et al. (2001). CU-Move: Analysis and Corpus Development for Interactive In-Vehicle Speech Systems. Eurospeech 2001, pp. 2023-2026. DOI: 10.21437/Eurospeech.2001-477
URL: https://doi.org/10.21437/Eurospeech.2001-477

O que diz: análise de ruído em 6 veículos e 14 condições (fase I) e plano de coleta multicanal de fala para diálogo de navegação (fase II).

Relação com o TCC (2.3 e 2.4): Apoiam a seção de trabalhos relacionados sobre corpora veiculares. Mostram que a prática da área é gravar falantes reais no carro; o TCC não pode (carro indisponível), o que deve aparecer como limitação, não como escolha.

### 2.5 Barker, J.; Marxer, R.; Vincent, E.; Watanabe, S. (2015). The third CHiME speech separation and recognition challenge: Dataset, task and baselines. IEEE ASRU 2015. DOI: 10.1109/ASRU.2015.7404837
URL: https://doi.org/10.1109/ASRU.2015.7404837

O que diz: desafio de reconhecimento com fala real e simulada em ambientes ruidosos (incluindo ônibus), com conjuntos simulados (fala limpa mais ruído) e reais (gravados no ambiente) avaliados lado a lado.

Relação com o TCC: Apoia o desenho "simulado e real" como método aceito. Desafia: a prática do desafio é reportar os dois tipos de dado separadamente justamente porque o simulado não substitui o real; o TCC só tem a parte simulada (com ruído real somado), e isso precisa ser dito.

### 2.6 Radford, A.; Kim, J. W.; Xu, T.; Brockman, G.; McLeavey, C.; Sutskever, I. (2022). Robust Speech Recognition via Large-Scale Weak Supervision (Whisper). arXiv:2212.04356.
URL: https://arxiv.org/abs/2212.04356

O que diz (seção 3.7): com ruído branco e ruído de bar (Audio Degradation Toolbox) somados à LibriSpeech, vários modelos treinados em LibriSpeech superam o Whisper com 40 dB de SNR, mas todos degradam rápido e ficam piores que o Whisper com ruído de bar abaixo de 10 dB. O SNR é calculado pela potência de cada exemplo.

Relação com o TCC: Apoia o protocolo de ruído aditivo com SNR por exemplo, que é o mesmo tipo de protocolo do TCC. Também mostra que o resultado depende do tipo de ruído (branco versus bar): justifica usar ruído rosa e ruído real, e reportar separado.

### 2.7 Koenecke, A.; Choi, A. S. G.; Mei, K. X.; Schellmann, H.; Sloane, M. (2024). Careless Whisper: Speech-to-Text Hallucination Harms. ACM FAccT 2024. arXiv:2402.08021
URL: https://arxiv.org/abs/2402.08021

O que diz: cerca de 1% das transcrições do Whisper continham frases inteiras alucinadas, sem correspondência no áudio; as alucinações ocorrem desproporcionalmente em falas com trechos longos sem voz.

Relação com o TCC: Desafia o pipeline em um ponto específico: silêncio ou ruído sem fala pode virar texto plausível, que chega ao roteador como pergunta. A recusa por cobertura protege parte disso, mas falta um teste com entradas só de ruído (cabine sem fala) medindo quantas viram resposta.

### 2.8 Junqua, J.-C. (1993). The Lombard reflex and its role on human listeners and automatic speech recognizers. JASA, 93(1). DOI: 10.1121/1.405631
URL: https://doi.org/10.1121/1.405631

O que diz: falantes mudam a produção da fala em ruído (efeito Lombard); a mudança difere entre homens e mulheres e varia muito de falante para falante, e os reconhecedores são mais ou menos sensíveis a ela conforme a tarefa.

Relação com o TCC: Desafia a voz sintética mais ruído somado: a mistura aditiva mantém a fala "de laboratório" e ignora que o motorista fala mais alto e diferente no ruído. O efeito pode tanto ajudar (SNR real maior) como prejudicar (desvio acústico). Ameaça à validade externa a declarar; o CAVEMOVE (2.1) faz a mesma ressalva sobre esforço vocal normal.

### 2.9 Lau, J. K.; Kong, K. K. W.; Yong, J. H.; Tan, P. H.; Yang, Z. et al. (2023). Synthesizing Speech Test Cases with Text-to-Speech? An Empirical Study on the False Alarms in Automated Speech Recognition Testing. arXiv:2305.17445
URL: https://arxiv.org/abs/2305.17445

O que diz: falhas encontradas com áudio de TTS foram confrontadas com áudio humano do mesmo texto; em média, 21% a 34% das falhas eram alarmes falsos (o humano era transcrito certo), e a taxa depende do TTS (Google TTS 17%, eSpeak 32%).

Relação com o TCC: Desafia de forma direta a validade de usar Piper e Kokoro como entrada de teste: parte dos erros medidos pode ser artefato da síntese, e o sentido do viés não é fixo. Apoia a prática do TCC de usar duas vozes sintéticas diferentes (se os resultados divergirem, a divergência mede o artefato).

### 2.10 Asyrofi, M. H.; Yang, Z.; Lo, D. (2021). CrossASR++: A Modular Differential Testing Framework for Automatic Speech Recognition. ESEC/FSE 2021 (demo). arXiv:2105.14881
URL: https://arxiv.org/abs/2105.14881

O que diz: gera áudio por TTS a partir de textos (o texto é o gabarito) e compara vários ASR entre si para achar casos que falham, sem transcrição manual.

Relação com o TCC: Apoia o uso de TTS para teste de ASR como prática publicada em engenharia de software. Lido junto com 2.9, mostra que a prática é aceita para encontrar falhas, mas não para estimar a taxa de erro com fala humana.

### 2.11 Rossenbach, N.; Schlüter, R.; Sakti, S. (2024). On the Problem of Text-To-Speech Model Selection for Synthetic Data Generation in Automatic Speech Recognition. arXiv:2407.21476
URL: https://arxiv.org/abs/2407.21476

O que diz: comparando cinco arquiteturas de TTS para gerar dados de treino de ASR, métricas computáveis como NISQA MOS e inteligibilidade não tiveram relação clara com o desempenho do ASR.

Relação com o TCC: Desafia escolher a voz sintética "que soa melhor" como se isso garantisse validade. A qualidade percebida do TTS não prevê o comportamento do ASR.

### 2.12 Buccoli, M.; Du, Y.; Soendergaard, J.; Cazzaniga, S. S. (2025). Effects of automotive microphone frequency response characteristics and noise conditions on speech and ASR quality: an experimental evaluation. arXiv:2510.09236
URL: https://arxiv.org/abs/2510.09236

O que diz: com ruído gravado em veículos reais, estuda como largura de banda e resposta em frequência do microfone afetam qualidade (ETSI TS 103 281: S-MOS, N-MOS, G-MOS) e WER; parte do fato de que montadoras especificam banda larga ou superior seguindo ITU-T P.1110 e P.1120.

Relação com o TCC: Apoia a hipótese de que banda e microfone importam para o WER no carro, o que conecta com a restrição de 8 kHz dos óculos (seção 6).

### 2.13 ITU-T P.1100 (narrow-band) e P.1110 (wideband, 50 a 7.000 Hz) Hands-free communication in motor vehicles.
URL: https://www.itu.int/rec/T-REC-P.1110-202510-I (resumo: https://www.itu.int/dms_pubrec/itu-t/rec/p/T-REC-P.1110-202510-I!!SUM-HTM-E.htm)

O que diz: requisitos e métodos de teste para viva-voz veicular, cobrindo sistemas embarcados, kits de pós-venda, headsets sem fio e celulares ligados por rádio de curto alcance. A P.1110 (edição 10/2025 em vigor) trata de banda larga de 50 a 7.000 Hz.

Relação com o TCC: Apoia citar uma norma de telecomunicações como referência para o enlace de áudio (o TCC usa um headset sem fio, os óculos, dentro do carro). Mostra que a referência industrial atual é banda larga, enquanto os óculos entregam banda estreita (seção 6).

---

## 3. Recuperação em manuais técnicos e RAG

### 3.1 Robertson, S.; Zaragoza, H. (2009). The Probabilistic Relevance Framework: BM25 and Beyond. Foundations and Trends in Information Retrieval, 3(4). DOI: 10.1561/1500000019
URL: https://doi.org/10.1561/1500000019

O que diz: referência canônica do modelo probabilístico de relevância e da função BM25 (saturação de frequência por k1, normalização de comprimento por b).

Relação com o TCC: Apoia o BM25 como base lexical; é a citação correta para os parâmetros k1 e b usados.

### 3.2 Carpineto, C.; Romano, G. (2012). A Survey of Automatic Query Expansion in Information Retrieval. ACM Computing Surveys, 44(1). DOI: 10.1145/2071389.2071390
URL: https://doi.org/10.1145/2071389.2071390

O que diz: revisão de expansão automática de consulta como resposta ao descasamento de vocabulário entre usuário e documento (sinônimos, tesauros, realimentação de relevância).

Relação com o TCC: Apoia a camada de expansão de vocabulário (fala coloquial do motorista versus termos do manual) como técnica estabelecida. Desafia: expansão manual montada olhando o conjunto de desenvolvimento é uma forma de ajuste ao conjunto; precisa estar congelada antes da reserva.

### 3.3 Thakur, N.; Reimers, N.; Rücklé, A.; Srivastava, A.; Gurevych, I. (2021). BEIR: A Heterogeneous Benchmark for Zero-shot Evaluation of Information Retrieval Models. NeurIPS Datasets and Benchmarks. arXiv:2104.08663
URL: https://arxiv.org/abs/2104.08663

O que diz: em 18 conjuntos heterogêneos, o BM25 é uma linha de base robusta fora do domínio, e muitos modelos densos treinados em MS MARCO generalizam pior que ele em zero-shot.

Relação com o TCC: Apoia começar pelo BM25 e tratar o denso como opcional; sustenta a expectativa de que o híbrido não ganha sempre.

### 3.4 Wang, L.; Yang, N.; Huang, X.; Yang, L.; Majumder, R. et al. (2024). Multilingual E5 Text Embeddings: A Technical Report. arXiv:2402.05672 (e o E5 original: Wang et al., 2022, arXiv:2212.03533)
URL: https://arxiv.org/abs/2402.05672

O que diz: três tamanhos (small, base, large) com equilíbrio entre custo e qualidade; pré-treino contrastivo em cerca de 1 bilhão de pares multilíngues e ajuste fino em dados rotulados.

Relação com o TCC: Apoia a escolha do multilingual-e5-small por custo. O texto deve citar a exigência dos prefixos "query: " e "passage: " do E5 (documentada no repositório do modelo) e confirmar que o código os usa, já que a ausência deles degrada o resultado.

### 3.5 Cormack, G. V.; Clarke, C. L. A.; Büttcher, S. (2009). Reciprocal Rank Fusion outperforms Condorcet and individual rank learning methods. SIGIR 2009. DOI: 10.1145/1571941.1572114
URL: https://doi.org/10.1145/1571941.1572114

O que diz: a fusão por posto recíproco (soma de 1/(k + posto), com k = 60) supera Condorcet e métodos aprendidos de combinação de listas.

### 3.6 Bruch, S.; Gai, S.; Ingber, A. (2022). An Analysis of Fusion Functions for Hybrid Retrieval. arXiv:2210.11934
URL: https://arxiv.org/abs/2210.11934

O que diz: ao contrário de estudos anteriores, encontra que o RRF é sensível aos seus parâmetros; que a combinação convexa (CC) de escores normalizados supera o RRF dentro e fora do domínio; e que a CC precisa de poucos exemplos para ajustar seu único parâmetro.

Relação com o TCC (3.5 e 3.6): 3.5 apoia o RRF como escolha padrão sem treino. 3.6 desafia: k = 60 não é neutro, e com 90 perguntas o TCC pode ou deve reportar a sensibilidade a k (por exemplo k em 10, 30, 60, 100) no conjunto de desenvolvimento e a comparação com CC, antes de congelar e usar a reserva.

### 3.7 Bonifacio, L.; Jeronymo, V.; Abonizio, H. Q.; Campiotti, I.; Fadaee, M. et al. (2021). mMARCO: A Multilingual Version of the MS MARCO Passage Ranking Dataset. arXiv:2108.13897
URL: https://arxiv.org/abs/2108.13897

### 3.8 Bueno, M.; de Oliveira, E. S.; Nogueira, R.; Lotufo, R. A.; Pereira, J. A. (2024). Quati: A Brazilian Portuguese Information Retrieval Dataset from Native Speakers. arXiv:2404.06976
URL: https://arxiv.org/abs/2404.06976

O que dizem (3.7 e 3.8): o mMARCO traduz o MS MARCO para vários idiomas, inclusive português; o Quati traz consultas escritas por falantes nativos de português do Brasil sobre documentos de sites brasileiros, com rótulos de relevância dados por LLM com concordância comparável à humana nas avaliações dos autores, e avalia vários recuperadores como linha de base.

Relação com o TCC: Apoiam a seção de trabalhos relacionados em recuperação em português. O Quati é o exemplo nacional de "consultas de nativos", e também usa LLM como anotador, o que se conecta com os juízes do TCC.

### 3.9 Castelli, V. et al. (2019). The TechQA Dataset. arXiv:1911.02984
URL: https://arxiv.org/abs/1911.02984

O que diz: QA no domínio de suporte técnico com perguntas reais de fórum (não geradas a partir do documento) e com perguntas sem resposta no corpus.

### 3.10 Nandy, A.; Sharma, S.; Maddhashiya, S.; Sachdeva, K.; Goyal, P.; Ganguly, N. (2021). Question Answering over Electronic Devices: A New Benchmark Dataset and a Multi-Task Learning based QA Framework. Findings of EMNLP 2021, pp. 4600-4609. arXiv:2109.05897
URL: https://aclanthology.org/2021.findings-emnlp.392

O que diz: corpus de 307.957 manuais eletrônicos, RoBERTa pré-treinado nele e pipeline que primeiro acha a seção do manual e depois o trecho da resposta; inclui perguntas de especialistas sobre dois manuais e perguntas reais de fórum.

### 3.11 Rony, M. R. A. H.; Suess, C.; Bhat, S. R.; Sudhi, V.; Schneider, J. et al. (2023). CarExpert: Leveraging Large Language Models for In-Car Conversational Question Answering. arXiv:2310.09536
URL: https://arxiv.org/abs/2310.09536

O que diz: sistema de QA conversacional dentro do carro com recuperação aumentada; LLMs controlam a entrada, fornecem documentos do domínio para respostas extrativas e generativas e controlam a saída para garantir respostas seguras e específicas do carro; aponta como falhas típicas a alucinação, a fala complexa do usuário e a recuperação errada.

Relação com o TCC (3.9 a 3.11): São os trabalhos mais próximos do Farol. O CarExpert é o paralelo direto (manual de carro, RAG, controle de saída) e deve aparecer na comparação. TechQA e E-Manual mostram que perguntas reais de usuários diferem de perguntas escritas olhando o manual: desafia o conjunto de 90 perguntas se ele foi escrito com o manual aberto (viés de sobreposição lexical que favorece o BM25).

### 3.12 Liu, N. F.; Lin, K.; Hewitt, J.; Paranjape, A.; Bevilacqua, M. et al. (2023). Lost in the Middle: How Language Models Use Long Contexts. TACL 2024. arXiv:2307.03172
URL: https://arxiv.org/abs/2307.03172

O que diz: o desempenho cai quando a informação relevante está no meio de contextos longos e é maior quando ela está no início ou no fim.

Relação com o TCC: Apoia limitar o contexto a 4 trechos (contexto curto reduz o efeito). Sugere um teste barato: trocar a ordem dos 4 trechos e ver se a resposta muda.

### 3.13 Es, S.; James, J.; Espinosa-Anke, L.; Schockaert, S. (2023). Ragas: Automated Evaluation of Retrieval Augmented Generation. arXiv:2309.15217
URL: https://arxiv.org/abs/2309.15217

### 3.14 Saad-Falcon, J.; Khattab, O.; Potts, C.; Zaharia, M. (2023). ARES: An Automated Evaluation Framework for Retrieval-Augmented Generation Systems. arXiv:2311.09476
URL: https://arxiv.org/abs/2311.09476

O que dizem (3.13 e 3.14): o RAGAS propõe avaliação sem referência de RAG (fidelidade ao contexto, relevância da resposta, relevância do contexto). O ARES avalia relevância do contexto, fidelidade e relevância da resposta com juízes leves treinados em dados sintéticos e corrige o erro dos juízes com algumas centenas de anotações humanas por inferência com predição (PPI).

Relação com o TCC: Apoiam separar a avaliação da recuperação da avaliação da geração. O ARES apoia especificamente a ideia de usar poucas anotações humanas para corrigir o viés dos juízes automáticos, o que é aplicável ao TCC com os rótulos do autor.

### 3.15 Gao, T.; Yen, H.; Yu, J.; Chen, D. (2023). Enabling Large Language Models to Generate Text with Citations (ALCE). EMNLP 2023. arXiv:2305.14627
URL: https://arxiv.org/abs/2305.14627

O que diz: benchmark de geração com citações; métricas de fluência, correção e qualidade de citação; mesmo os melhores modelos deixam de ter suporte completo de citação em 50% das vezes no ELI5.

Relação com o TCC: Apoia medir atribuição (cada afirmação da resposta é sustentada por um dos 4 trechos?) como métrica distinta de acerto.

### 3.16 Joren, H.; Zhang, J.; Ferng, C.-S.; Juan, D.-C.; Taly, A. et al. (2024). Sufficient Context: A New Lens on Retrieval Augmented Generation Systems. arXiv:2411.06037
URL: https://arxiv.org/abs/2411.06037

O que diz: separa os erros de RAG entre "o contexto era suficiente" e "o contexto não era suficiente"; modelos grandes acertam com contexto suficiente, mas muitas vezes respondem errado em vez de se abster quando o contexto é insuficiente; propõe geração seletiva usando o sinal de suficiência.

Relação com o TCC: Apoia fortemente a heurística de cobertura como decisor de recusa antes do LLM (é um sinal de suficiência do contexto). Sugere uma análise de erro estratificada: para cada erro do LLM, o contexto recuperado era suficiente?

---

## 4. Predição seletiva, abstenção e recusa

### 4.1 Chow, C. K. (1970). On optimum recognition error and reject tradeoff. IEEE Transactions on Information Theory, 16(1). DOI: 10.1109/TIT.1970.1054406
URL: https://doi.org/10.1109/TIT.1970.1054406

O que diz: formulação clássica do compromisso entre erro e rejeição e da regra ótima de rejeição em função dos custos.

### 4.2 Elkan, C. (2001). The Foundations of Cost-Sensitive Learning. IJCAI 2001, pp. 973-978.
URL: https://mlanthology.org/ijcai/2001/elkan2001ijcai-foundations (dblp: https://dblp.org/rec/conf/ijcai/Elkan01)

O que diz: decisão ótima quando erros têm custos diferentes; no caso binário, o limiar de probabilidade deixa de ser 0,5 e passa a depender da razão entre os custos.

Relação com o TCC (4.1 e 4.2): Apoiam a função de custo 10:1. Consequência que o texto pode explicitar: se responder a uma pergunta fora do escopo custa 10 e recusar uma legítima custa 1, e se a confiança fosse uma probabilidade calibrada, a regra ótima seria responder só quando a probabilidade de a pergunta ser legítima e respondível passasse de 10/11 (cerca de 0,91). Desafia: a cobertura do TCC é uma heurística, não uma probabilidade calibrada; o limiar ótimo precisa ser achado empiricamente (como o TCC faz), e o texto deve dizer que o 10/11 vale só sob calibração.

### 4.3 Geifman, Y.; El-Yaniv, R. (2017). Selective Classification for Deep Neural Networks. NeurIPS 2017. arXiv:1705.08500
URL: https://arxiv.org/abs/1705.08500

O que diz: constrói um classificador seletivo a partir de um modelo treinado, em que o usuário fixa o risco desejado e o método rejeita o necessário para garanti-lo com alta probabilidade (exemplo: 2% de erro top-5 no ImageNet garantido com 99,9% de probabilidade e quase 60% de cobertura).

Relação com o TCC: Apoia apresentar a recusa como curva risco-cobertura. Sugere reportar a curva inteira (e a área sob ela) e o ponto escolhido, em vez de um único limiar, e um limite superior de risco com intervalo, que conversa com o Wilson do TCC.

### 4.4 Rajpurkar, P.; Jia, R.; Liang, P. (2018). Know What You Don't Know: Unanswerable Questions for SQuAD. ACL 2018. arXiv:1806.03822
URL: https://arxiv.org/abs/1806.03822

O que diz: SQuAD 2.0 junta mais de 50.000 perguntas sem resposta escritas de forma adversarial para parecerem respondíveis; um sistema com 86% de F1 no SQuAD 1.1 cai para 66% no 2.0.

Relação com o TCC: Apoia ter perguntas fora do escopo no conjunto ouro. Desafia: as perguntas fora do escopo do TCC são parecidas com as legítimas (adversariais) ou obviamente fora (receita de bolo)? Perguntas fáceis de recusar inflam a métrica de recusa.

### 4.5 Kamath, A.; Jia, R.; Liang, P. (2020). Selective Question Answering under Domain Shift. ACL 2020. arXiv:2006.09462
URL: https://arxiv.org/abs/2006.09462

O que diz: políticas de abstenção baseadas só na probabilidade do modelo vão mal porque ele é superconfiante fora do domínio; um calibrador treinado para prever erro do modelo responde 56% das perguntas mantendo 80% de acurácia, contra 48% usando a probabilidade direta.

Relação com o TCC: Apoia usar um sinal externo ao gerador (cobertura) em vez da confiança do próprio LLM. Sugere uma comparação simples: cobertura sozinha versus cobertura mais um ou dois atributos (escore do BM25, diferença entre o 1º e o 2º trecho) em um calibrador logístico, avaliado com a mesma disciplina dev/reserva.

### 4.6 Kadavath, S. et al. (2022). Language Models (Mostly) Know What They Know. arXiv:2207.05221
URL: https://arxiv.org/abs/2207.05221

O que diz: modelos grandes são bem calibrados em múltipla escolha no formato certo; P(True) e P(IK) funcionam razoavelmente, mas a calibração de P(IK) falha em tarefas novas.

### 4.7 Wen, B.; Yao, J.; Feng, S.; Xu, C.; Tsvetkov, Y. et al. (2024). Know Your Limits: A Survey of Abstention in Large Language Models. arXiv:2407.18418
URL: https://arxiv.org/abs/2407.18418

O que diz: organiza a abstenção sob três perspectivas (consulta, modelo, valores humanos) e revisa métodos, benchmarks e métricas.

### 4.8 Kirichenko, P.; Ibrahim, M.; Chaudhuri, K.; Bell, S. J. (2025). AbstentionBench: Reasoning LLMs Fail on Unanswerable Questions. arXiv:2506.09038
URL: https://arxiv.org/abs/2506.09038

O que diz: em 20 conjuntos e 20 LLMs, a abstenção é um problema em aberto e aumentar o modelo ajuda pouco; o ajuste fino de raciocínio piora a abstenção em 24% em média; um prompt de sistema bem feito ajuda mas não resolve.

Relação com o TCC (4.6 a 4.8): Apoiam não delegar a recusa ao LLM. O gpt-oss-20b é um modelo de raciocínio (ver o model card, arXiv:2508.10925), justamente a classe que o AbstentionBench mostra abstendo pior; isso reforça a decisão de recusar antes de chamar o LLM. O survey (4.7) serve de moldura para a seção de fundamentação.

### 4.9 Feng, S.; Shi, W.; Wang, Y.; Ding, W.; Balachandran, V. et al. (2024). Don't Hallucinate, Abstain: Identifying LLM Knowledge Gaps via Multi-LLM Collaboration. ACL 2024. arXiv:2402.00367
URL: https://arxiv.org/abs/2402.00367

O que diz: métodos de calibração e autorreflexão falham por excesso de confiança e por dependência de conjuntos reservados; propõe abstenção por colaboração entre LLMs.

Relação com o TCC: Apoia a crítica a limiares ajustados em conjunto reservado pequeno (o TCC mitiga com a divisão dev/reserva).

---

## 5. Metodologia de avaliação

### 5.1 Zheng, L. et al. (2023). Judging LLM-as-a-Judge with MT-Bench and Chatbot Arena. NeurIPS 2023 Datasets and Benchmarks. arXiv:2306.05685
URL: https://arxiv.org/abs/2306.05685

O que diz: juízes fortes (GPT-4) chegam a mais de 80% de concordância com preferências humanas, o mesmo nível entre humanos; documenta vieses de posição, de verbosidade e de autofavorecimento, e raciocínio limitado.

### 5.2 Wang, P. et al. (2023). Large Language Models are not Fair Evaluators. ACL 2024. arXiv:2305.17926
URL: https://arxiv.org/abs/2305.17926

O que diz: a ordem de apresentação das respostas altera o ranking produzido pelo juiz (viés de posição), a ponto de inverter resultados.

### 5.3 Panickssery, A.; Bowman, S. R.; Feng, S. (2024). LLM Evaluators Recognize and Favor Their Own Generations. arXiv:2404.13076
URL: https://arxiv.org/abs/2404.13076

O que diz: quando o mesmo LLM avalia e é avaliado, há viés de autopreferência ligado à capacidade de reconhecer o próprio texto.

### 5.4 Thakur, A. S.; Choudhary, K.; Ramayapally, V. S.; Vaidyanathan, S.; Hupkes, D. (2024). Judging the Judges: Evaluating Alignment and Vulnerabilities in LLMs-as-Judges. arXiv:2406.12624
URL: https://arxiv.org/abs/2406.12624

O que diz: em cenário simples com alta concordância entre humanos, só os maiores juízes se alinham razoavelmente, ainda abaixo da concordância humana, com escores que podem diferir em até 5 pontos; os juízes tendem à leniência e são sensíveis à complexidade e ao comprimento do prompt.

### 5.5 Bavaresco, A. et al. (2024). LLMs instead of Human Judges? A Large Scale Empirical Study across 20 NLP Evaluation Tasks. arXiv:2406.18403
URL: https://arxiv.org/abs/2406.18403

O que diz: grande variância entre modelos e tarefas; a confiabilidade depende da propriedade avaliada e do nível de especialidade dos humanos; conclui que juízes LLM devem ser validados contra humanos antes do uso.

### 5.6 Chiang, C.-H.; Lee, H.-y. (2023). Can Large Language Models Be an Alternative to Human Evaluations? arXiv:2305.01937
URL: https://arxiv.org/abs/2305.01937

Relação com o TCC (5.1 a 5.6): Apoiam o uso de juízes cegos com kappa. Desafiam em três pontos concretos: (a) se o juiz é da mesma família do gerador (gpt-oss), há risco de autopreferência (5.3); (b) a tendência à leniência (5.4) superestima o acerto, o que é perigoso num sistema cujo custo principal é responder errado; (c) 5.5 diz que a validação contra humano é obrigatória, e o rótulo humano no TCC é o do autor, que também é parte interessada. O kappa do juiz contra o autor deve ser reportado ao lado do kappa entre juízes, e a definição das classes precisa estar na tela do anotador (discordância por leitura das classes é um defeito do instrumento, não do sistema).

### 5.7 Landis, J. R.; Koch, G. G. (1977). The Measurement of Observer Agreement for Categorical Data. Biometrics, 33(1). DOI: 10.2307/2529310
URL: https://doi.org/10.2307/2529310

### 5.8 McHugh, M. L. (2012). Interrater reliability: the kappa statistic. Biochemia Medica, 22(3), pp. 276-282. DOI: 10.11613/BM.2012.031
URL: https://doi.org/10.11613/BM.2012.031

O que diz: a interpretação sugerida por Cohen pode ser branda demais, pois aceitaria kappa de 0,41; compara kappa com concordância percentual e propõe níveis mais exigentes de ambos.

### 5.9 Feinstein, A. R.; Cicchetti, D. V. (1990). High agreement but low kappa: I. The problems of two paradoxes. Journal of Clinical Epidemiology, 43(6). DOI: 10.1016/0895-4356(90)90158-L
URL: https://doi.org/10.1016/0895-4356(90)90158-L

O que diz: com classes desbalanceadas, a concordância observada pode ser alta e o kappa baixo (paradoxos da prevalência e do viés).

Relação com o TCC (5.7 a 5.9): Landis e Koch são a tabela de faixas usual; McHugh é a crítica de que as faixas são lenientes; Feinstein e Cicchetti explicam por que um kappa baixo pode aparecer com concordância alta quando quase todas as respostas são "corretas". O TCC deve reportar concordância bruta, kappa e a matriz de confusão juntos, e citar o paradoxo se a distribuição das classes for desigual.

### 5.10 Dietterich, T. G. (1998). Approximate Statistical Tests for Comparing Supervised Classification Learning Algorithms. Neural Computation, 10(7). DOI: 10.1162/089976698300017197
URL: https://doi.org/10.1162/089976698300017197

O que diz: compara testes para decidir se um classificador é melhor que outro e recomenda o teste de McNemar quando os algoritmos só podem ser executados uma vez, por ter baixo erro do tipo I.

### 5.11 Fagerland, M. W.; Lydersen, S.; Laake, P. (2013). The McNemar test for binary matched-pairs data: mid-p and asymptotic are better than exact conditional. BMC Medical Research Methodology, 13:91. DOI: 10.1186/1471-2288-13-91
URL: https://doi.org/10.1186/1471-2288-13-91

O que diz: em 9.595 cenários, o teste exato condicional de McNemar e o assintótico com correção de continuidade não foram bem em nenhum cenário (conservadores demais); o teste mid-p não violou o nível nominal em nenhum cenário e teve poder quase igual ao assintótico; recomenda o mid-p ou o exato incondicional.

Relação com o TCC (5.10 e 5.11): 5.10 apoia o uso de McNemar para sistemas pareados nas mesmas perguntas. 5.11 desafia a escolha do McNemar exato: com 90 perguntas e poucos pares discordantes, o exato condicional é conservador e pode esconder diferenças reais. Proposta: manter o exato como teste pré-registrado (não trocar depois de ver dados) e reportar o mid-p como análise de sensibilidade declarada, ou pré-registrar o mid-p nas próximas hipóteses.

### 5.12 Brown, L. D.; Cai, T. T.; DasGupta, A. (2001). Interval Estimation for a Binomial Proportion. Statistical Science, 16(2). DOI: 10.1214/ss/1009213286
URL: https://doi.org/10.1214/ss/1009213286

O que diz: o intervalo de Wald tem cobertura ruim e errática mesmo com n grande; recomenda Wilson ou Jeffreys para n pequeno e Agresti-Coull para n maior.

Relação com o TCC: Apoia diretamente o uso de intervalos de Wilson.

### 5.13 Card, D.; Henderson, P.; Khandelwal, U.; Jia, R.; Mahowald, K. et al. (2020). With Little Power Comes Great Responsibility. EMNLP 2020. arXiv:2010.06595
URL: https://arxiv.org/abs/2010.06595

O que diz: experimentos subdimensionados são comuns em PLN; conjuntos de teste pequenos tornam a maioria das comparações sem poder estatístico adequado; oferece guias e notebooks de análise de poder.

Relação com o TCC: Desafia o tamanho do conjunto ouro: com 90 perguntas divididas em dev e reserva, a reserva tem poder baixo para detectar diferenças de poucos pontos percentuais. O texto deve trazer uma análise de poder ou do menor efeito detectável e interpretar resultados não significativos como "inconclusivos", não como "sem diferença".

### 5.14 Dror, R.; Baumer, G.; Shlomov, S.; Reichart, R. (2018). The Hitchhiker's Guide to Testing Statistical Significance in Natural Language Processing. ACL 2018. DOI: 10.18653/v1/P18-1128
URL: https://aclanthology.org/P18-1128/

O que diz: guia para escolher o teste de significância conforme a métrica e a estrutura dos dados em PLN, e levantamento de quão pouco a área reporta testes.

Relação com o TCC: Apoia a escolha de McNemar para acerto binário pareado e oferece a referência para testes por reamostragem (bootstrap pareado, permutação) em métricas não binárias como TTFA e WER.

### 5.15 Dwork, C.; Feldman, V.; Hardt, M.; Pitassi, T.; Reingold, O. et al. (2015). Generalization in Adaptive Data Analysis and Holdout Reuse. NeurIPS 2015. arXiv:1506.02629 (versão curta: The reusable holdout, Science 349, 2015)
URL: https://arxiv.org/abs/1506.02629

O que diz: reutilizar adaptativamente um conjunto reservado leva a sobreajuste a ele; propõe um mecanismo (Thresholdout) que permite muitas validações adaptativas com garantia.

### 5.16 Recht, B.; Roelofs, R.; Schmidt, L.; Shankar, V. (2019). Do ImageNet Classifiers Generalize to ImageNet? ICML 2019. arXiv:1902.10811
URL: https://arxiv.org/abs/1902.10811

O que diz: ao recriar os conjuntos de teste seguindo o processo original, a acurácia cai 3% a 15% (CIFAR-10) e 11% a 14% (ImageNet); os autores atribuem a queda não à adaptatividade, mas à dificuldade um pouco maior das novas imagens.

Relação com o TCC (5.15 e 5.16): 5.15 apoia a divisão dev/reserva e a regra de tocar a reserva o mínimo de vezes; sugere registrar no texto quantas vezes a reserva foi lida. 5.16 traz uma nuance útil: mesmo sem vazamento, um novo conjunto escrito de outro jeito derruba o desempenho. Sugere que o TCC escreva um pequeno conjunto novo de perguntas (de outra pessoa, ou de fontes públicas como fóruns de donos do Polo) para medir a queda de distribuição.

### 5.17 Hofman, J. M.; Chatzimparmpas, A.; Sharma, A.; Watts, D. J.; Hullman, J. (2023). Pre-registration for Predictive Modeling. arXiv:2311.18807
URL: https://arxiv.org/abs/2311.18807

O que diz: propõe adaptar o pré-registro à modelagem preditiva para conter decisões dependentes dos dados e reúso não intencional de dados de teste; traz um modelo leve de pré-registro e um estudo qualitativo com pesquisadores de ML; discute limites do pré-registro.

Relação com o TCC: Apoia de forma direta "hipóteses registradas antes de medir" e o registro somente de acréscimo. Pode ser usado para nomear a prática do TCC com uma referência e comparar os campos do registro do TCC com o modelo dos autores.

### 5.18 Kapoor, S.; Narayanan, A. (2023). Leakage and the reproducibility crisis in machine-learning-based science. Patterns, 4(9). DOI: 10.1016/j.patter.2023.100804
URL: https://doi.org/10.1016/j.patter.2023.100804

O que diz: levantamento de vazamento de dados em ciência baseada em ML em vários campos e proposta de uma taxonomia de tipos de vazamento e de fichas de informação do modelo para documentar a separação treino/teste.

Relação com o TCC: Apoia a tabela de afirmações e o documento de ameaças; a taxonomia de vazamento serve de lista de verificação (por exemplo, a camada de expansão de vocabulário e os exemplos do prompt foram escritos olhando a reserva?).

### 5.19 Wohlin, C.; Runeson, P.; Höst, M.; Ohlsson, M. C.; Regnell, B. (2012). Experimentation in Software Engineering. Springer. DOI: 10.1007/978-3-642-29044-2
URL: https://doi.org/10.1007/978-3-642-29044-2

O que diz: referência padrão para planejar experimentos em engenharia de software e classificar ameaças à validade em quatro tipos: conclusão, interna, de construto e externa.

Relação com o TCC: Apoia o documento de ameaças; sugere organizá-lo nas quatro categorias (por exemplo: conclusão = poder baixo e escolha do teste; interna = autor como rotulador; construto = acerto textual como proxy de "ajudar o motorista"; externa = voz sintética, um carro, um manual).

### 5.20 Ribeiro, M. T.; Wu, T.; Guestrin, C.; Singh, S. (2020). Beyond Accuracy: Behavioral Testing of NLP Models with CheckList. ACL 2020. DOI: 10.18653/v1/2020.acl-main.442
URL: https://aclanthology.org/2020.acl-main.442/

O que diz: testes comportamentais por capacidade (funcionalidade mínima, invariância a perturbações, expectativa direcional) encontram falhas que a acurácia agregada esconde.

Relação com o TCC: Sugere um conjunto pequeno de testes de invariância: a mesma pergunta com paráfrase coloquial, com erro típico do ASR, com e sem artigo, deve ser roteada para o mesmo domínio e dar a mesma decisão de recusa.

---

## 6. Óculos inteligentes, assistentes vestíveis e restrições do áudio Bluetooth

### 6.1 Meta. Wearables Device Access Toolkit: Integration overview (atualizado em 24 de setembro de 2026) e FAQ.
URL: https://wearables.developer.meta.com/docs/develop/dat/build-overview/ e https://developers.meta.com/wearables/faq

O que diz: o app acessa os microfones dos óculos pelo perfil Bluetooth Hands-Free (HFP), pedindo permissão pelos diálogos do Android ou iOS, e "o áudio é transmitido como 8 kHz mono do dispositivo para o seu app"; os alto-falantes são usados pelas funções da plataforma móvel; só uma sessão por dispositivo, que o usuário pausa tocando nos óculos, fechando as hastes ou tirando os óculos. A FAQ informa que o toolkit 1.0 sai da prévia a partir de 30 de setembro de 2026 e lista Ray-Ban Meta (Gen 1 e Gen 2), Meta Ray-Ban Display, Oakley Meta HSTN e Oakley Meta Vanguard.

Relação com o TCC: Desafia diretamente o protocolo de robustez do ASR. Se a voz chega ao servidor a 8 kHz (banda telefônica, aproximadamente até 4 kHz de conteúdo útil), os testes com fala sintética a 16 kHz ou mais medem um canal melhor que o real. É a lacuna mais importante encontrada neste levantamento (ver a seção final).

### 6.2 Seltzer, M. L.; Acero, A. (2005). Training Wideband Acoustic Models using Mixed-Bandwidth Training Data via Feature Bandwidth Extension. IEEE ICASSP 2005. DOI: 10.1109/ICASSP.2005.1415265
URL: https://doi.org/10.1109/ICASSP.2005.1415265

O que diz: sistemas que processam fala de banda estreita têm desempenho pior que os de banda larga, mantido o resto igual; o artigo trata de aproveitar dados de banda estreita para treinar modelos de banda larga.

Relação com o TCC: Apoia a expectativa de que 8 kHz piora o WER e justifica medir isso. (Há resultados mais recentes da mesma direção, mas este é o artigo verificado.)

### 6.3 Sawyer, B. D.; Finomore, V. S.; Calvo, A. A.; Hancock, P. A. (2014). Google Glass: A Driver Distraction Cause or Cure? Human Factors, 56(7). DOI: 10.1177/0018720814555723
URL: https://doi.org/10.1177/0018720814555723

O que diz: em simulador, com frenagem de emergência, mensagens pelo Glass moderaram mas não eliminaram a demanda cognitiva; houve possível custo passivo só de usar o Glass; trocar mensagens com qualquer dos dois aparelhos piorou a direção em relação a dirigir sem tarefa.

### 6.4 Tippey, K. G.; Sivaraj, E.; Ferris, T. K. (2017). Driving While Interacting With Google Glass: Investigating the Combined Effect of Head-Up Display and Hands-Free Input on Driving Safety and Multitask Performance. Human Factors, 59(4). DOI: 10.1177/0018720817691406
URL: https://doi.org/10.1177/0018720817691406

O que diz: a direção piorou com a tarefa secundária de texto; entrada por voz foi melhor que entrada manual nas duas tarefas, e o head-up display do Glass melhorou ainda mais a direção, muitas vezes sem diferença significativa da condição sem tarefa.

Relação com o TCC (6.3 e 6.4): São a evidência empírica mais próxima de "óculos mais voz ao volante". Apoiam o desenho voz-apenas com óculos como melhor que o celular; desafiam qualquer afirmação de ausência de distração. Os Ray-Ban Meta não têm tela no modelo usado, então o TCC está mais perto da condição "voz" do que da "HUD".

### 6.5 Zhu, X. T.; Liu, X.; Harteveld, C.; Desai, S.; McGivney, E. (2026). Conversational Successes and Breakdowns in Everyday Smart Glasses Use. arXiv:2602.22340
URL: https://arxiv.org/abs/2602.22340

O que diz: autoetnografia colaborativa de um mês (n = 2) com óculos sem tela e interação só por voz com LLM; cataloga padrões de sucesso e de quebra da conversa e compara com a literatura de interfaces só de voz.

Relação com o TCC: Apoia a seção sobre óculos sem tela como plataforma de interação só por voz. Fonte fraca (n = 2), útil como relato qualitativo.

### 6.6 Grauman, K. et al. (2022). Ego4D: Around the World in 3,000 Hours of Egocentric Video. CVPR 2022. arXiv:2110.07058; e Engel, J. et al. (2023). Project Aria: A New Tool for Egocentric Multi-Modal AI Research. arXiv:2308.13561
URL: https://arxiv.org/abs/2110.07058 e https://arxiv.org/abs/2308.13561

O que dizem: o Ego4D reúne 3.670 horas de vídeo egocêntrico de 931 usuários em 74 locais; o Project Aria descreve o dispositivo de pesquisa da Meta Reality Labs para dados egocêntricos multimodais visando assistentes sempre disponíveis e sensíveis ao contexto.

Relação com o TCC: Apoiam a moldura de "assistente egocêntrico" e indicam trabalho futuro (usar a câmera dos óculos para identificar a luz do painel). Não tratam de direção.

### 6.7 Bluetooth HFP: codecs CVSD (banda estreita), mSBC (banda larga, 16 kHz, desde o HFP 1.6) e LC3 (super banda larga, HFP 1.9).
URL de referência técnica verificável: documentação Espressif HFP (https://docs.espressif.com/projects/esp-idf/en/latest/esp32/api-reference/bluetooth/esp_hf_defs.html) e verbete LC3 (https://en.wikipedia.org/wiki/LC3_(codec))

O que dizem: o HFP define CVSD, mSBC e LC3 como codecs de voz, com mSBC a 16 kHz de amostragem. Não foi possível ler a especificação do Bluetooth SIG nesta pesquisa; ao citar no TCC, usar a especificação oficial do HFP (Bluetooth SIG) e não estas páginas secundárias.

Relação com o TCC: Explica o 8 kHz de 6.1 (canal HFP em banda estreita). Desafia: o caminho óculos, celular e servidor tem pelo menos uma conversão de taxa e um codec de voz que o teste sintético não reproduz.

---

## 7. TTS em fluxo, tempo até o primeiro áudio e TTFT

### 7.1 Dekel, A.; Shechtman, S.; Fernandez, R.; Haws, D.; Kons, Z. et al. (2023). Speak While You Think: Streaming Speech Synthesis During Text Generation. ICASSP 2024. arXiv:2309.11210
URL: https://arxiv.org/abs/2309.11210

O que diz: sintetizar a saída do LLM com TTS comum causa latência notável porque o TTS costuma precisar da frase inteira; o LLM2Speech sintetiza enquanto o texto é gerado, mantendo a qualidade de um professor não em fluxo e reduzindo a latência.

Relação com o TCC: Apoia o diagnóstico do TCC (TTS por frase espera a primeira frase completa) e a estratégia de dividir por frase como compromisso simples. O primeiro bloco curto reduz TTFA; o texto deve medir o efeito do tamanho do primeiro bloco.

### 7.2 Du, Z. et al. (2024). CosyVoice 2: Scalable Streaming Speech Synthesis with Large Language Models. arXiv:2412.10117
URL: https://arxiv.org/abs/2412.10117

O que diz: TTS em fluxo com modelo de linguagem e flow matching causal por blocos; o resumo destaca latência de resposta e fator de tempo real como cruciais para a interação, e o texto dá uma fórmula para a latência do primeiro pacote em chat por voz (tokens de texto necessários antes da síntese vezes o tempo por token do LLM, mais a latência do TTS).

Relação com o TCC: Apoia modelar o TTFA como soma de componentes (fim de fala, ASR, roteamento, TTFT do LLM, tokens até a primeira frase, síntese do primeiro bloco, transporte), o que o TCC já faz em parte.

### 7.3 Défossez, A. et al. (2024). Moshi: a speech-text foundation model for real-time dialogue. arXiv:2410.00037
URL: https://arxiv.org/abs/2410.00037

O que diz: pipelines em cascata (VAD, ASR, diálogo textual, TTS) induzem latência de vários segundos e dependem de segmentação em turnos; Moshi gera fala diretamente em modo full-duplex.

Relação com o TCC: Desafia a arquitetura em cascata como estado da arte de latência, mas apoia a escolha por outro motivo: a cascata permite a recusa por cobertura e o aterramento no manual, que um modelo fala a fala não oferece com a mesma auditabilidade. O texto deve fazer essa troca explícita.

### 7.4 Zhong, Y. et al. (2024). DistServe: Disaggregating Prefill and Decoding for Goodput-optimized Large Language Model Serving. OSDI 2024. arXiv:2401.09670
URL: https://arxiv.org/abs/2401.09670

O que diz: separa as fases de leitura do prompt (prefill, que domina o TTFT) e de decodificação (que domina o tempo por token) e otimiza cada uma sob metas de latência.

### 7.5 Agrawal, A. et al. (2024). Etalon: Holistic Performance Evaluation Framework for LLM Inference Systems. arXiv:2407.07000
URL: https://arxiv.org/abs/2407.07000

O que diz: métricas convencionais (TTFT, TBT, latência normalizada, TPOT) não capturam bem a experiência do usuário em geração em fluxo; propõe métricas mais holísticas.

### 7.6 Liu, J. et al. (2024). Andes: Defining and Enhancing Quality-of-Experience in LLM-Based Text Streaming Services. arXiv:2404.16283
URL: https://arxiv.org/abs/2404.16283

O que diz: define qualidade de experiência em texto em fluxo a partir da linha do tempo de cada usuário: primeiro token rápido e tokens seguintes em ritmo digerível.

Relação com o TCC (7.4 a 7.6): Apoiam a separação, já feita no TCC, entre leitura do prompt e geração, e a medição do TTFT pela parede. 7.5 e 7.6 desafiam reportar só o primeiro token: para voz, importa também se o áudio seguinte chega antes de o anterior acabar (sem "buracos" na fala). Sugere medir o número e a duração das pausas entre blocos de áudio.

### 7.7 Implementações usadas: Piper (https://github.com/rhasspy/piper) e Kokoro-82M (https://huggingface.co/hexgrad/Kokoro-82M); gpt-oss-120b e gpt-oss-20b Model Card (OpenAI, 2025, arXiv:2508.10925, https://arxiv.org/abs/2508.10925).

O que dizem: Piper é um TTS neural local e rápido; Kokoro-82M é um modelo de TTS aberto de 82 milhões de parâmetros; o model card descreve o gpt-oss-20b como modelo de raciocínio de pesos abertos com arquitetura de mistura de especialistas.

Relação com o TCC: Citar as versões e os commits exatos usados; o fato de o gpt-oss ser modelo de raciocínio importa para latência (tokens de raciocínio antes da resposta atrasam o TTFT útil) e para abstenção (4.8).

---

## 8. Pessoas e prática: quem discute avaliação de sistemas com LLM

### 8.1 Hamel Husain. Your AI Product Needs Evals (2024) e Using LLM-as-a-Judge For Evaluation: A Complete Guide.
URL: https://hamel.dev/blog/posts/evals/ e https://hamel.dev/blog/posts/llm-judge/

Recomendações concretas lidas nos textos:
* Avaliação em níveis: asserções rápidas como testes de unidade (nível 1), avaliação humana e por modelo sobre rastros registrados (nível 2), testes A/B (nível 3).
* Olhar os dados: ler os rastros de todos os casos de teste no início; "não existe almoço grátis".
* Julgamento binário passa/falha com crítica escrita, em vez de escalas de 1 a 5.
* Um especialista de domínio principal define o padrão.
* Validar o juiz como classificador binário: dividir os rótulos humanos em treino (exemplos do prompt), dev (iterar o prompt) e teste (rodar uma vez com o prompt congelado), com 30 a 50 exemplos de cada rótulo por conjunto quando possível; reportar taxa de verdadeiros positivos e de verdadeiros negativos, porque concordância engana quando falhas são raras.
* Análise de erro: classificar falhas à mão em categorias.

O TCC segue: rótulo binário de acerto, juízes cegos, divisão dev/reserva, registro somente de acréscimo, leitura de casos. O TCC ainda não segue (verificar no texto): reportar TPR e TNR do juiz contra o rótulo humano (não só kappa); garantir 30 ou mais exemplos de cada classe no teste do juiz; uma taxonomia de erros contada por categoria.

### 8.2 Eugene Yan. Evaluating the Effectiveness of LLM-Evaluators (aka LLM-as-Judge) (2024).
URL: https://eugeneyan.com/writing/llm-evaluators/

Recomendações concretas: definir a linha de base do juiz (humano ou classificador ajustado); para tarefas objetivas preferir pontuação direta; se der para reduzir a binário, usar métricas de classificação (precisão, revocação) ou kappa de Cohen; para escalas, usar Spearman ou Kendall; para comparações pareadas, kappa; lembra que a "concordância" do MT-Bench não desconta acaso e que juízes LLM se alinham melhor com anotadores não especialistas do que com especialistas (citando 5.5).

O TCC segue: binário com kappa. Lacuna: precisão e revocação do juiz por classe.

### 8.3 Shankar, S.; Zamfirescu-Pereira, J. D.; Hartmann, B.; Parameswaran, A. G.; Arawjo, I. (2024). Who Validates the Validators? Aligning LLM-Assisted Evaluation of LLM Outputs with Human Preferences. UIST 2024. arXiv:2404.12272
URL: https://arxiv.org/abs/2404.12272

O que diz: avaliadores gerados por LLM herdam os problemas dos LLMs e exigem validação humana; identifica a "deriva de critérios": é preciso ter critérios para rotular, mas rotular é o que define os critérios, e alguns critérios dependem das saídas observadas.

Relação com o TCC: Desafia a ideia de que as classes de avaliação podem ser fixadas antes de ver saídas. Apoia a prática do TCC de versionar a definição das classes e mostrar a definição ao anotador; o texto deve registrar quando e por que as definições mudaram e não rerrotular a reserva depois disso.

### 8.4 Chip Huyen. AI Engineering: Building Applications with Foundation Models. O'Reilly, 2024/2025 (ISBN 9781098166304).
URL: https://www.oreilly.com/library/view/-/9781098166298/

O que diz (pela descrição oficial do livro): trata abordagens para avaliar modelos abertos, inclusive a abordagem de IA como juiz, em capítulos de avaliação.

Relação com o TCC: Referência de livro-texto para a fundamentação; não foi possível conferir recomendações específicas do capítulo nesta pesquisa, então citar só em nível geral.

### 8.5 Kwindla Hultman Kramer (ver 1.8). Recomendação concreta: medir latência voz a voz gravando a conversa e marcando na forma de onda; checar periodicamente com perda de pacotes e jitter simulados. O TCC mede TTFA por instrumentação; falta pelo menos uma checagem por gravação de ponta a ponta.

---

## O que a literatura sugere que ainda falta no trabalho

Ordenado por valor para o TCC (impacto na validade dividido pelo custo de fazer sem o carro).

1. **Medir o ASR no canal real dos óculos: 8 kHz mono, HFP.** A documentação oficial do toolkit (6.1) diz que o microfone chega ao app a 8 kHz mono. Experimento: reamostrar as mesmas falas sintéticas e com ruído para 8 kHz (com filtro anti-alias), e se possível passar por um codec de voz de banda estreita, e repetir a curva WER por SNR. Hipótese a registrar antes: WER a 8 kHz é maior que a 16 kHz em todos os SNR, com diferença crescente em SNR baixo (6.2, 2.12). Se o app já captura pelos óculos, gravar algumas frases reais pelo caminho completo e comparar o espectro com o das sintéticas. Fontes: 6.1, 6.2, 6.7, 2.12, 2.13.

2. **Análise de poder e menor efeito detectável para o conjunto de 90 perguntas.** Com dev e reserva divididas, a reserva tem poucas dezenas de perguntas. Calcular, para o McNemar e para os intervalos de Wilson, qual diferença é detectável com 80% de poder, e reescrever as conclusões não significativas como inconclusivas. Fontes: 5.13, 5.12, 5.10.

3. **Sensibilidade do teste de McNemar: exato versus mid-p.** Manter o exato onde foi pré-registrado e acrescentar o mid-p como análise de sensibilidade declarada (ou pré-registrar o mid-p dali em diante). Uma linha no registro e uma linha na tabela de afirmações. Fontes: 5.11, 5.10, 5.17.

4. **Curva risco-cobertura completa da recusa, com o ponto escolhido e a derivação do custo.** Reportar a curva (risco ponderado pelo custo 10:1 em função do limiar), a área sob ela, o limiar escolhido no dev e o risco na reserva com Wilson. No texto, mostrar que sob calibração o limiar ótimo seria 10/11 e que a cobertura não é probabilidade calibrada, por isso o limiar é empírico. Opcional: calibrador logístico com 2 ou 3 atributos (cobertura, escore do 1º trecho, margem para o 2º) comparado à cobertura sozinha. Fontes: 4.1, 4.2, 4.3, 4.5.

5. **Validar os juízes LLM contra o rótulo humano como classificador (TPR e TNR) e cuidar da autopreferência.** Reportar matriz de confusão juiz versus autor, TPR, TNR, kappa e concordância bruta; citar o paradoxo do kappa se as classes forem desiguais; garantir que o juiz não é da mesma família do gerador (ou medir o efeito trocando o juiz); conferir a leniência. Fontes: 8.1, 8.2, 5.3, 5.4, 5.5, 5.8, 5.9.

6. **Validade da voz sintética: medir o artefato em vez de só declará-lo.** Barato e sem carro: (a) comparar Piper versus Kokoro na mesma frase e SNR com McNemar por frase (se divergirem muito, parte do erro é da síntese); (b) gravar uma amostra pequena de fala humana (o autor e mais duas ou três pessoas lendo 20 a 30 perguntas) e comparar WER com as versões sintéticas das mesmas frases; (c) declarar o efeito Lombard e a fala de esforço normal como ameaça externa. Fontes: 2.9, 2.10, 2.11, 2.8, 2.1, 2.5.

7. **Entradas sem fala: ruído de cabine puro e silêncio.** Medir quantas entradas só de ruído (TCAR, CAVEMOVE, ruído rosa) viram texto no ASR e, destas, quantas a recusa barra. É o teste que conecta a alucinação do Whisper com a função de custo. Fontes: 2.7, 4.4.

8. **TTFA de ponta a ponta incluindo o fim de fala e o transporte.** Somar ao TTFA o atraso de detecção de fim de fala (cerca de 1 s no reconhecedor atual) e o trajeto Bluetooth e WebSocket, ou ao menos uma checagem por gravação de algumas interações. Comparar com os referenciais: 200 ms humano (1.5, 1.6), cerca de 1 s de orçamento prático (1.8), 1,5 s preferido e 5 s de teto no carro (1.4). Medir também lacunas entre blocos de áudio. Fontes: 1.4, 1.6, 1.7, 1.8, 7.1, 7.2, 7.5, 7.6.

9. **Sensibilidade do RRF ao parâmetro k e comparação com combinação convexa.** No dev: k em 10, 30, 60 e 100 e uma CC com peso ajustado; congelar e rodar uma vez na reserva. Se o híbrido não ganhar do BM25, isso é coerente com BEIR e deve ser reportado como resultado, não como falha. Fontes: 3.5, 3.6, 3.3, 3.4.

10. **Análise de erro estratificada por suficiência de contexto e atribuição.** Para cada erro com LLM: os 4 trechos continham a resposta? Se sim, o erro é do gerador; se não, da recuperação ou da recusa. Acrescentar uma métrica de atribuição (cada afirmação está apoiada em um trecho). Fontes: 3.16, 3.15, 3.13, 3.14.

11. **Conjunto de perguntas independente da escrita do autor.** Montar de 20 a 30 perguntas a partir de fontes públicas (fóruns e grupos de donos do Polo, perguntas reais sobre luzes do painel) ou escritas por outra pessoa sem acesso ao manual, e medir a queda em relação ao conjunto ouro. Mede o viés de sobreposição lexical que favorece o BM25. Fontes: 3.9, 3.10, 5.16, 4.4.

12. **Testes comportamentais de invariância.** Paráfrases coloquiais, erros típicos do ASR (trocas de palavra observadas no experimento de ruído) e variações gramaticais da mesma pergunta devem manter o domínio roteado e a decisão de recusa. Fontes: 5.20, 3.2.

13. **Texto: seção explícita sobre distração e segurança, e sobre o que o TCC não mede.** Dizer que a interação só por voz atende ao espírito do critério visual-manual da NHTSA, mas que a NHTSA não regula a carga cognitiva da fala, que a literatura mostra carga moderada a alta em interfaces por voz e que óculos reduzem mas não eliminam a distração; o TCC mede acerto, recusa e latência, não segurança. Se houver tempo, um teste de laboratório sem carro com tarefa de detecção e resposta (ISO 17488; versão de baixo custo com Box Task em Trommler et al., 2021, MethodsX, DOI 10.1016/j.mex.2021.101261) daria um primeiro número de carga cognitiva. Fontes: 1.1, 1.2, 1.3, 6.3, 6.4.

14. **Texto: ameaças à validade nas quatro categorias de Wohlin e lista de vazamento de Kapoor e Narayanan.** Reorganizar o documento de ameaças por conclusão, interna, construto e externa, e conferir cada item da taxonomia de vazamento (expansão de vocabulário, exemplos do prompt, ajuste do limiar). Registrar quantas vezes a reserva foi lida. Fontes: 5.19, 5.18, 5.15, 5.17.

15. **Texto: posicionamento frente aos trabalhos mais próximos.** Comparar o Farol com CarExpert (QA de manual de carro com LLM e controle de saída), E-Manual QA (manuais de eletrônicos) e TechQA (perguntas reais e sem resposta), além do trabalho relacionado do laboratório (Glasses2Car). Deixar claro o que o Farol acrescenta: recusa por custo antes do LLM, uso por óculos e disciplina de avaliação. Fontes: 3.9, 3.10, 3.11.

## Situação, depois do levantamento

- **Item 1 (8 kHz).** Conferido na página oficial do toolkit em 05/11 ("Audio
  is streamed as 8 kHz mono from the device to your app"). Plano
  `docs/rodadas/planos/2026-11-05-banda-estreita.md`, sem codec, em medida.
- **Item 6 (voz sintética).** A parte (a), Piper contra Kokoro, foi feita em
  04/11 (plano de voz e acento). A gravação de fala humana depende do autor.
- **Itens 13, 14 e 15** são de texto e ficam para a escrita.
