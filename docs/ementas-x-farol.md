# Ementas das disciplinas x Farol

Análise de 06/11/2026, complementar a `referencias-das-disciplinas.md`. Usa as 19 obras já verificadas e acrescenta só o que faltava.

## 0. O que mudou desde o levantamento anterior

- **O PPC tem as ementas e a bibliografia básica.** O Projeto Pedagógico do Curso de Engenharia de Computação de 2024 (em vigor desde 2024.2, portanto o do seu vínculo de 2025) está público no SIGAA. Ele traz ementa, bibliografia básica e complementar de cada componente. Foi a fonte das ementas citadas abaixo para os componentes da Engenharia de Computação. Para os componentes cursados na C&T (códigos ECT, DCO1003, DCA0103, DCA1202, IMD0036), as ementas vêm da leitura das turmas no SIGAA feita no doc "Disciplinas cursadas x TCC Farol".
- **A bibliografia do PPC indica outras obras em várias disciplinas** (seção 1.2). Nenhuma das 19 escolhidas precisa sair: em quase todos os casos a turma usou outro livro, ou a disciplina foi cursada na C&T com outra bibliografia.
- **Não há disciplina de segurança, criptografia, IHC nem ergonomia no seu histórico.** No PPC, esses conteúdos aparecem em optativas que você não cursou (Interação Humano-Computador, DIM0443, e as de segurança da informação). Nas obrigatórias, o PPC atribui "Segurança de sistemas de computação" a Redes, Programação Paralela e Sistemas Distribuídos, e só Sistemas Distribuídos traz "Segurança" na ementa da sua turma. É por ela que entram HMAC, SHA-256 e o token (seção 2).
- **Obras novas: Coulouris (indicada pelo PPC para Sistemas Distribuídos e Programação Paralela), o próprio PPC e quatro referências primárias** (RFC 2104, RFC 6750, FIPS 180-4 e Silero VAD).

**Legenda da coluna Situação**
- **verificado**: número e título do capítulo conferidos no sumário publicado pela editora ou pelo autor.
- **título verificado**: título conferido, número do capítulo não (ou conferido em outra edição, indicada).
- **não verificado**: número e título vêm do conhecimento da obra e precisam ser conferidos no exemplar. Nenhum vai para o texto sem essa conferência.

Os títulos de capítulo estão como aparecem no sumário da edição brasileira, quando ela foi conferida. As obras em inglês ficam com o título original.

## 1. Ementa x Farol, disciplina por disciplina

Partes do Farol: 1 óculos e DAT; 2 app Android; 3 servidor e protocolo; 4 recuperação de informação; 5 modelos de linguagem; 6 voz; 7 metodologia de medição; 8 painel simulado.

Capítulos da monografia: 2 fundamentação; 3 sistema; 4 metodologia; 5 resultados.

### 1.1 Tabela

| Disciplina | Tópico da ementa | Parte do Farol | Obra e capítulo | Cap. da monografia | Situação |
|---|---|---|---|---|---|
| DCA3606 Inteligência Artificial | Aprendizagem de máquinas | 4, 5 (generalização, overfitting, avaliação; regra "só forma, nunca fatos" do ajuste fino) | Russell e Norvig (2022), cap. 19, Aprender a partir de exemplos | 2 | verificado |
| DCA3606 Inteligência Artificial | Redes neurais e deep learning | 5, 6, 8 (Whisper, e5-small, Silero, modelo de visão) | Russell e Norvig (2022), cap. 21, Aprendizado profundo; cap. 24, Aprendizado profundo para processamento de linguagem natural | 2 | verificado |
| DCA3606 Inteligência Artificial | Modelos de linguagem; RAG e banco vetorial (material da turma, aulas 17 e 18) | 4, 5 | Jurafsky e Martin (2026), cap. 5, Embeddings; cap. 7, Transformers and Pretraining; cap. 11, Information Retrieval and RAG | 2 | verificado |
| DCA3606 Inteligência Artificial | Redes neurais e deep learning (aplicação à fala) | 6 (Whisper, taxa de erro de palavras) | Jurafsky e Martin (2026), cap. 16, Automatic Speech Recognition (a seção 16.6 define WER); cap. 17, Text-to-Speech | 2, 4 | verificado |
| DCA3606 IA e DCA3702 AED II | Busca; análise de algoritmos aplicada a texto | 4 (BM25, índice invertido, cosseno, top-k) | Manning et al. (2008), cap. 1, Boolean retrieval; cap. 6, Scoring, term weighting & the vector space model; cap. 8, Evaluation in information retrieval; cap. 11, Probabilistic information retrieval | 2, 4 | verificado |
| DCA3602 Processamento Digital de Sinais | Processamento em tempo discreto de sinais de tempo contínuo | 1, 6 (HFP de 8 kHz, captura em 16 kHz) | Oppenheim e Schafer (2012), cap. 4, Amostragem de sinais de tempo contínuo | 2 | título verificado |
| DCA3602 Processamento Digital de Sinais | Mudança de taxa de amostragem; sistemas multitaxa | 6 (degradação de 16 para 8 kHz) | Oppenheim e Schafer (2012), cap. 4 (mesmo capítulo; a mudança de taxa fica nele) | 4 | título verificado |
| DCA3602 Processamento Digital de Sinais | Técnicas de projeto de filtros FIR e IIR | 6 (passa-baixa antes de decimar) | Oppenheim e Schafer (2012), cap. 7, Técnicas de projetos de filtros | 4 | título verificado |
| DCA3602 Processamento Digital de Sinais | Transformada discreta de Fourier | 6 (espectro do ruído de cabine, análise por quadros) | Oppenheim e Schafer (2012), cap. 8, A transformada de Fourier discreta; Jurafsky e Martin (2026), cap. 15, Phonetics and Speech Feature Extraction (quadros, janelas, 8 kHz no telefone contra 16 kHz no microfone) | 2, 4 | O&S: título verificado; SLP3: verificado |
| DCA0103 Análise de Sinais e Sistemas | Amostragem e reconstrução | 1, 6 (limite de Nyquist: 4 kHz úteis no HFP) | Oppenheim e Willsky (2010), cap. 7, Amostragem | 2 | não verificado |
| DCA0103 Análise de Sinais e Sistemas | Sinais e sistemas lineares; convolução | 6 | Oppenheim e Willsky (2010), cap. 2, Sistemas lineares invariantes no tempo | 2 | não verificado |
| ECT2207 Probabilidade e Estatística | Estatística descritiva | 7 (mediana e p90 de latência) | Montgomery e Runger (2012), cap. 6, Estatística descritiva | 4 | título verificado (6. ed.) |
| ECT2207 Probabilidade e Estatística | Intervalos de confiança | 7 (Wilson) | Montgomery e Runger (2012), cap. 8, Intervalos estatísticos para uma única amostra | 4, 5 | título verificado (6. ed.) |
| ECT2207 Probabilidade e Estatística | Testes de hipóteses | 7 (H1 a H6, McNemar pareado) | Montgomery e Runger (2012), cap. 9, Testes de hipóteses para uma única amostra; cap. 10, Inferência estatística para duas amostras | 4, 5 | título verificado (6. ed.) |
| DCA3704 Sistemas Distribuídos | Modelos e arquiteturas | 2, 3 (cliente-servidor, telefone na borda) | Tanenbaum e van Steen (2007), cap. 2, Arquiteturas; Coulouris et al. (2013), cap. 2, Modelos de sistema | 3 | verificado |
| DCA3704 Sistemas Distribuídos | Comunicação entre processos | 3 (WebSocket, protocolo próprio, resposta em fluxo) | Tanenbaum e van Steen (2007), cap. 4, Comunicação; Coulouris et al. (2013), cap. 4, Comunicação entre processos | 3 | verificado |
| DCA3704 Sistemas Distribuídos | Tolerância a falhas | 1, 3 (evento duplicado no lançamento, prazos de silêncio) | Tanenbaum e van Steen (2007), cap. 8, Tolerância a falhas; Coulouris et al. (2013), cap. 5, Invocação remota (semânticas de chamada e operações idempotentes) | 3 | verificado |
| DCA3704 Sistemas Distribuídos | Segurança | 1, 3 (token Bearer, cookie com HMAC, assinatura do app) | Tanenbaum e van Steen (2007), cap. 9, Segurança; Coulouris et al. (2013), cap. 11, Segurança | 3 | verificado |
| DCA3603 Engenharia de Software | Padrões de projeto | 2 (portas e adaptadores) | Valente (2020), cap. 6, Padrões de Projeto | 3 | verificado |
| DCA3603 Engenharia de Software | Arquiteturas de software | 2, 3 | Valente (2020), cap. 7, Arquitetura | 3 | verificado |
| DCA3603 Engenharia de Software | Técnicas de teste de software | 2, 3, 7 | Valente (2020), cap. 8, Testes | 3, 4 | verificado |
| DCA3603 Engenharia de Software | DevOps | 3, 7 (integração contínua, registro por acréscimo) | Valente (2020), cap. 10, DevOps | 3 | verificado |
| DCO1003 Redes de Computadores | Camada de aplicação; camada de transporte (material da turma) | 3 (HTTP, WebSocket sobre TCP, adb reverse) | Kurose e Ross (2021), cap. 2, Camada de aplicação; cap. 3, Camada de transporte | 3 | verificado |
| DCO1003 Redes de Computadores | Enlace; acesso ao meio | 1, 3 (Bluetooth HFP e A2DP; Wi-Fi local) | Kurose e Ross (2021), cap. 6, A camada de enlace e as LANs; cap. 7, Redes sem fio e redes móveis | 3 | verificado |
| IMD0036 Sistemas Operacionais | Processos e programação concorrente | 2 (corrotinas, fila de áudio, portão de 50 ms) | Silberschatz et al. (2019), cap. 4, Threads; cap. 5, Sincronização de processos | 3 | verificado (sumário da 9. ed. na GEN) |
| IMD0036 Sistemas Operacionais | Entrada e saída | 2 (AudioTrack) | Silberschatz et al. (2019), cap. 13, Sistemas de I/O | 3 | verificado |
| IMD0036 Sistemas Operacionais | Virtualização | 3 (Postgres e Ollama em contêineres) | Silberschatz et al. (2019), cap. 16, Máquinas virtuais | 3 | verificado |
| DCA3703 Programação Paralela | Avaliação de desempenho e escalabilidade paralela | 5 (LLM local na CPU contra nuvem com GPU) | Pacheco (2011), cap. 2, Parallel Hardware and Parallel Software | 3, 5 | verificado (capítulo; a seção de desempenho fica nele, conferir) |
| DCA3703 Programação Paralela | Mecanismos de sincronização | 2 | Pacheco (2011), cap. 4, Shared Memory Programming with Pthreads | 3 | verificado |
| DCA3604 Banco de Dados | Modelo conceitual (ER); modelo lógico (relacional) | 3 (sessao, turno, julgamento) | Elmasri e Navathe (2018), cap. 3, Modelagem de dados usando o modelo Entidade-Relacionamento (ER); cap. 5, O modelo de dados relacional e as restrições em bancos de dados relacionais | 3 | verificado |
| DCA3604 Banco de Dados | SQL: DDL e DML; modelo físico | 3 (migrações, índice por sessão) | Elmasri e Navathe (2018), cap. 6, SQL básica; cap. 17, Estruturas de indexação para arquivos e projeto de banco de dados físico | 3 | verificado |
| DCA3702 AED II | Análise assintótica de algoritmos | 4 | Cormen et al. (2012), cap. 3, Crescimento de funções | 2 | não verificado |
| DCA3503 AED I | Tabelas de dispersão (hash); heaps | 4 (índice invertido, top-k) | Cormen et al. (2012), cap. 11, Tabelas de espalhamento; cap. 6, Heapsort | 2, 3 | não verificado |
| ECT2302 Metodologia Científica e Tecnológica | Hipóteses e variáveis; pesquisa quantitativa (material da turma) | 7 | Marconi e Lakatos (2021), capítulos sobre métodos científicos e hipóteses | 4 | não verificado (sumário não encontrado) |
| ECT2401 Computação Numérica | Mínimos quadrados | 5, 7 (regressão do tempo até o primeiro token) | Chapra e Canale (2016), cap. 17, Regressão por mínimos quadrados | 5 | não verificado |
| ECT2401 Computação Numérica | Ponto flutuante | 5 (quantização do modelo local) | Chapra e Canale (2016), cap. 3, Aproximações e erros de arredondamento | 2 | não verificado |
| ECT2307 e ECT2403 Física Experimental I e II | Medidas e incertezas (apostilas da turma) | 7 | Vuolo (1996), capítulos de incerteza padrão e propagação; JCGM 100:2008 (documento inteiro) | 4 | não verificado (Vuolo) |
| DCA1202 Programação Avançada | Orientação a objetos; classes abstratas; padrões de projeto | 2 | Gamma et al. (2000), cap. 4, Padrões estruturais (Adapter); Cockburn (2005) | 3 | não verificado (Gamma) |

### 1.2 Onde a ementa indica outra obra

Fonte: bibliografia básica do PPC de 2024, apêndice com os programas dos componentes. As obras do PPC não foram conferidas em catálogo, por isso nenhuma entrou no BibTeX.

| Componente no PPC | Obra indicada (como está no PPC) | Situação no TCC |
|---|---|---|
| DCA3606 Inteligência Artificial | Russell e Norvig, *Inteligência artificial*, 3. ed., Campus/Elsevier | Mesmos autores. Fica a 4. ed. (2022), mais nova e com aprendizado profundo para PLN. |
| DCA3602 Processamento Digital de Sinais | Oppenheim e Schafer, *Discrete-time signal processing*, 3rd ed., Pearson, 2010 | É a mesma obra: fica a tradução (Pearson, 2012). |
| DCA3502 Sinais e Sistemas (sucessora de DCA0103) | Haykin e Van Veen, *Sinais e sistemas*, Bookman, 2001 | Você cursou DCA0103 na C&T. Conferir a bibliografia da sua turma: se for Haykin, pode trocar. |
| ECT3304 Probabilidade e Estatística | Spiegel et al. (Schaum); Devore; Levine et al.; Bussab e Morettin; Larson e Farber | Montgomery não está na lista. Você cursou ECT2207 na C&T: conferir a bibliografia da turma. |
| DCA3704 Sistemas Distribuídos e DCA3703 Programação Paralela | Coulouris, Dollimore e Kindberg, *Sistemas distribuídos: conceitos e projeto*, Bookman, 2007 | Entra como obra nova (5. ed., 2013, ver BibTeX). Tanenbaum e van Steen continua. |
| DCA3603 Engenharia de Software | Sommerville, *Engenharia de software*, 8. ed., Pearson, 2007 | A turma usou Valente (doc de 06/11). Fica Valente. |
| DCA3604 Banco de Dados | Date, *Introdução a sistemas de bancos de dados*, Elsevier, 2004 | Fica Elmasri e Navathe, que cobre o mesmo tópico. |
| DCA3605 Redes de Computadores | Tanenbaum e Wetherall, *Redes de computadores*, Pearson, 2011 | Você cursou DCO1003 na C&T. Fica Kurose e Ross. |
| DCA3505 Sistemas Operacionais | Oliveira, Carissimi e Toscani, *Sistemas operacionais*, 4. ed.; Silberschatz et al., 4. ed., LTC, 2004 | Você cursou IMD0036. Fica Silberschatz na 9. ed. |
| DCA3503 e DCA3702 AED I e II | Ascencio, *Estrutura de dados*, Pearson, 2011 (complementar: Ziviani) | Fica Cormen et al. |
| DCA3705 Autômatos e Linguagens Formais | Hopcroft, Motwani e Ullman (complementar: Sipser) | Continua fora (seção 3). |

## 2. Partes novas do Farol

| Parte nova | Disciplina que sustenta | Obra e capítulo | Referência primária | Cap. da monografia | Situação |
|---|---|---|---|---|---|
| Evento duplicado e idempotência no lançamento por voz (portão de cerca de 50 ms) | DCA3704 Sistemas Distribuídos (tolerância a falhas); IMD0036 Sistemas Operacionais (concorrência) | Tanenbaum e van Steen (2007), cap. 8, Tolerância a falhas; Coulouris et al. (2013), cap. 5, Invocação remota; Silberschatz et al. (2019), cap. 5, Sincronização de processos | A documentação das Voice Invocations do DAT, que avisa da entrega duplicada (conferir se é a entrada `meta2026dat`) | 3 | verificado |
| Assinatura do app (SHA-256 do certificado) e cookie assinado com HMAC-SHA256 | DCA3704 Sistemas Distribuídos (a ementa tem "Segurança"). Não há disciplina de segurança ou criptografia no histórico. | Tanenbaum e van Steen (2007), cap. 9, Segurança; Coulouris et al. (2013), cap. 11, Segurança | `krawczyk1997` (RFC 2104, HMAC) e `nist2015` (FIPS 180-4, SHA-256) | 3 | verificado |
| Token em texto claro na rede local | DCA3704 Sistemas Distribuídos (segurança, canais seguros); DCO1003 Redes (o capítulo de segurança é do livro da disciplina, mas não estava na ementa da sua turma) | Tanenbaum e van Steen (2007), cap. 9, Segurança; Kurose e Ross (2021), cap. 8, Segurança em redes de computadores | `jones2012` (RFC 6750: o token Bearer pressupõe TLS) | 3 (decisão); 5 ou 6 (limitação) | verificado |
| Detecção de atividade de voz (Silero) | Nenhuma disciplina cobre VAD. PDS dá a análise por quadros e IA dá o classificador neural. | Jurafsky e Martin (2026), cap. 15 (quadros e janelas); Russell e Norvig (2022), cap. 21, Aprendizado profundo | `silero2024` (obra nova). O SLP3 só cita VAD de passagem e não o explica. | 2 (conceito), 4 (portão de voz) | verificado |
| Taxa de erro de palavras do ASR | DCA3606 Inteligência Artificial | Jurafsky e Martin (2026), cap. 16, Automatic Speech Recognition (seção 16.6) | `radford2022` (Whisper), já na bibliografia | 2, 4 | verificado |
| Fatores humanos e distração ao volante | Nenhuma. Não há IHC nem ergonomia no histórico: IHC (DIM0443) é optativa e não foi cursada, e a ementa da sua turma de Engenharia de Software não trata do tema, embora o PPC atribua IHC a ela. | Nenhum livro-texto de disciplina | `nhtsa2013`, `strayer2015`, `strayer2019`, `sawyer2014` e `tippey2017`, já na bibliografia | 2, 6 | não se aplica |

Sobre os fatores humanos: CTS I e II podem aparecer no texto como formação crítica, na discussão de impacto ou de limitação, sem virar citação. A base empírica continua nos artigos que você já tem.

## 3. Revisão das disciplinas puladas

Critério: só volta a disciplina que sustenta algo que o Farol usa.

| Disciplina | Volta? | Motivo |
|---|---|---|
| DCA3706 Sistemas Embarcados | Não | A bibliografia do PPC é Barnett et al. (C e AVR) e Vahid. Nada disso é usado: o Farol não programa microcontrolador nem FPGA. A ideia de borda se apoia em artigo, não em livro da disciplina. |
| DCA3801 Projeto Integrado | Não como obra | A bibliografia do PPC é "variável conforme o projeto". Ela entra no quadro da introdução como a disciplina onde a monografia foi escrita, e o PPC entra como referência. |
| IMD1151 Ciências de Dados | Não | O pré-processamento de texto já está em Jurafsky e Martin (cap. 2) e em Manning et al. (cap. 2). |
| DCA3705 Autômatos e Linguagens Formais | Não | A ementa do PPC é sobre autômatos finitos, autômatos probabilísticos, cadeias de Markov e redes de Petri. O Farol não usa nenhum desses. |
| DCA3504 Otimização de Sistemas | Não | A varredura do limiar não é programação linear nem não linear. Continua `elkan2001`. |
| ECT2106 CTS e ECT3308 CTS II | Não como obra | Podem aparecer no quadro e na discussão, como dito na seção 2. |
| ECT3517 Ciências e Tecnologias Aplicadas 3 | Não | A bibliografia do PPC são as normas ABNT (NBR 6023 e 10520), que regem a formatação e não sustentam um conceito do Farol. |

Nenhuma volta. As obras novas são Coulouris (pela ementa e pelo PPC), o próprio PPC e as quatro referências primárias da seção 2.

## 4. BibTeX das obras novas

```bibtex
%% Obras novas de 06/11/2026 (segunda rodada). Edicoes conferidas na pagina da
%% editora (Grupo A), na agencia ISBN da CBL (brasilapi.com.br, provider=cbl),
%% no RFC Editor, no NIST CSRC, no GitHub do Silero e no SIGAA da UFRN.
%% Ver ementas-x-farol.md.

@book{coulouris2013,
  author = {Coulouris, George and Dollimore, Jean and Kindberg, Tim and Blair, Gordon},
  title = {Sistemas distribu{\'i}dos: conceitos e projeto},
  edition = {5},
  address = {Porto Alegre},
  publisher = {Bookman},
  year = {2013},
  isbn = {9788582600535}
}

@misc{ufrn2024ppc,
  author = {{UNIVERSIDADE FEDERAL DO RIO GRANDE DO NORTE. Centro de Tecnologia}},
  title = {Projeto pedag{\'o}gico do curso superior de bacharelado em Engenharia de Computa{\c c}{\~a}o na modalidade presencial},
  howpublished = {Natal: UFRN},
  year = {2024},
  url = {https://sigaa.ufrn.br/sigaa/public/curso/ppp.jsf?lc=pt_BR&id=2000026},
  urlaccessdate = {6 nov. 2026}
}

@misc{krawczyk1997,
  author = {Krawczyk, Hugo and Bellare, Mihir and Canetti, Ran},
  title = {{HMAC}: Keyed-Hashing for Message Authentication},
  howpublished = {RFC 2104},
  year = {1997},
  doi = {10.17487/RFC2104},
  url = {https://www.rfc-editor.org/info/rfc2104},
  urlaccessdate = {6 nov. 2026}
}

@misc{jones2012,
  author = {Jones, Michael B. and Hardt, Dick},
  title = {The {OAuth} 2.0 Authorization Framework: Bearer Token Usage},
  howpublished = {RFC 6750},
  year = {2012},
  doi = {10.17487/RFC6750},
  url = {https://www.rfc-editor.org/info/rfc6750},
  urlaccessdate = {6 nov. 2026}
}

@misc{nist2015,
  author = {{NATIONAL INSTITUTE OF STANDARDS AND TECHNOLOGY}},
  title = {{FIPS} 180-4: Secure Hash Standard ({SHS})},
  howpublished = {Gaithersburg: NIST},
  year = {2015},
  doi = {10.6028/NIST.FIPS.180-4},
  url = {https://csrc.nist.gov/pubs/fips/180-4/upd1/final},
  urlaccessdate = {6 nov. 2026}
}

@misc{silero2024,
  author = {{Silero Team}},
  title = {Silero {VAD}: pre-trained enterprise-grade Voice Activity Detector ({VAD}), Number Detector and Language Classifier},
  howpublished = {Reposit{\'o}rio GitHub},
  year = {2024},
  url = {https://github.com/snakers4/silero-vad},
  urlaccessdate = {6 nov. 2026}
}
```

Notas sobre as entradas:

- **coulouris2013.** A página do Grupo A dá a 5. ed., 2013, ISBN 9788582600542, com o sumário usado na tabela. Na CBL esse ISBN aparece como formato digital, e há outro ISBN digital do mesmo título (9788582600535). O ISBN do impresso não foi encontrado. O PPC indica a 4. ed. (Bookman, 2007), que o catálogo da FACET registra como Porto Alegre: Bookman, 2008, ISBN 9788560031498. Ela tem outra numeração de capítulos. Se o exemplar da BCZM for a 4. ed., troque a entrada e confira os capítulos.
- **ufrn2024ppc.** O autor é a entidade, como pede a NBR 6023 para documento institucional. O ano 2024 vem da folha de rosto ("Natal, RN, 2024"). O documento no SIGAA vem dentro de um processo (23077.176714/2023-02) e não traz número de resolução de aprovação. O link aponta para a página pública do curso, que é estável, e não para o PDF, que tem uma chave de download.
- **nist2015.** "Gaithersburg" é a sede do NIST. A página confirma o NIST como autor, a data de agosto de 2015 e o DOI, mas não a cidade.
- **silero2024.** O ano e o título são os do bloco de citação do README. O README pede o hash do commit usado: anote o do `vad-portao.mjs` na nota da tabela de afirmações.
- Chaves conferidas contra as 103 de `monografia/referencias.bib`: nenhuma repete.

## 5. Como citar as disciplinas (abnTeX2, ABNT)

### 5.1 Onde mencionar

- **Subseção no fim da introdução**, por exemplo "1.x Formação que sustenta o trabalho": um parágrafo e um quadro. É o lugar certo, porque mostra a integração de conteúdos que a ementa de Projeto Integrado pede.
- **Nos capítulos 2 a 5, cite as obras e não as disciplinas.** O nome da disciplina não volta ao corpo do texto.
- **Agradecimentos não são o lugar**, porque agradecem a pessoas. Se quiser, agradeça aos professores pelo nome ali.
- **Cite o PPC, e não a disciplina.** Disciplina não é documento. O PPC é um documento publicado que contém as ementas, então é ele que entra na fonte do quadro, como (UFRN, 2024). Aulas, slides e notebooks de turma ficam de fora: não são publicados e não dá para recuperá-los pela referência.

### 5.2 Referência do PPC pela NBR 6023:2018

UNIVERSIDADE FEDERAL DO RIO GRANDE DO NORTE. Centro de Tecnologia. **Projeto pedagógico do curso superior de bacharelado em Engenharia de Computação na modalidade presencial**. Natal: UFRN, 2024. Disponível em: https://sigaa.ufrn.br/sigaa/public/curso/ppp.jsf?lc=pt_BR&id=2000026. Acesso em: 6 nov. 2026.

A chamada no texto fica (UNIVERSIDADE FEDERAL DO RIO GRANDE DO NORTE, 2024). Para encurtar, a NBR 10520 permite usar a sigla depois da primeira menção por extenso: (UFRN, 2024).

### 5.3 Parágrafo-modelo

> O desenvolvimento do Farol articula conteúdos de diversos componentes curriculares do curso de Engenharia de Computação da UFRN, cujas ementas constam do Projeto Pedagógico do Curso \cite{ufrn2024ppc}. O tratamento do áudio, da captura nos óculos ao canal Bluetooth de 8 kHz, apoia-se em Análise de Sinais e Sistemas e em Processamento Digital de Sinais, sobretudo na amostragem e na mudança de taxa. A recuperação de trechos do manual e o uso de modelos de linguagem vêm de Inteligência Artificial e de Algoritmos e Estruturas de Dados. A arquitetura cliente-servidor, o protocolo e o controle de acesso vêm de Sistemas Distribuídos, Redes de Computadores e Sistemas Operacionais. A organização do aplicativo em portas e adaptadores vem de Engenharia de Software e de Programação Avançada. A metodologia de medição apoia-se em Probabilidade e Estatística, Metodologia Científica e Tecnológica e Física Experimental. O \autoref{qua:formacao} resume essa relação e indica o capítulo em que cada conceito é desenvolvido.

### 5.4 Quadro-modelo

No abnTeX2, quadro (texto, com bordas fechadas) é diferente de tabela (dados numéricos). Este é um quadro:

```latex
\begin{quadro}[htb]
\caption{Componentes curriculares e conceitos que sustentam o Farol}
\label{qua:formacao}
\centering
\footnotesize
\begin{tabular}{|p{4.2cm}|p{6.6cm}|p{2.2cm}|}
\hline
\textbf{Componente curricular} & \textbf{Conceito usado no Farol} & \textbf{Capítulo} \\ \hline
Análise de Sinais e Sistemas; Processamento Digital de Sinais & Amostragem, mudança de taxa de 16 para 8 kHz, filtro passa-baixa & 2 e 4 \\ \hline
Inteligência Artificial & Aprendizado profundo, modelos de linguagem, recuperação aumentada, reconhecimento de fala & 2 \\ \hline
Algoritmos e Estruturas de Dados I e II & Índice invertido, tabelas de dispersão, seleção dos melhores trechos & 2 e 3 \\ \hline
Sistemas Distribuídos & Arquitetura cliente-servidor, comunicação, tolerância a falhas, segurança de acesso & 3 \\ \hline
Redes de Computadores & HTTP e WebSocket sobre TCP, enlace Bluetooth e Wi-Fi & 3 \\ \hline
Sistemas Operacionais; Programação Paralela & Concorrência no aplicativo, desempenho do modelo local & 3 e 5 \\ \hline
Engenharia de Software; Programação Avançada & Portas e adaptadores, testes, integração contínua & 3 \\ \hline
Banco de Dados & Modelo entidade-relacionamento e SQL do registro de sessões & 3 \\ \hline
Probabilidade e Estatística; Metodologia Científica e Tecnológica; Física Experimental I e II & Hipóteses registradas antes da medição, intervalos de confiança, testes, incerteza de medida & 4 e 5 \\ \hline
Projeto Integrado & Concepção, escrita e apresentação deste trabalho & todos \\ \hline
\end{tabular}
\fonte{Elaborado pelo autor (2026), com base nas ementas de \citeonline{ufrn2024ppc}.}
\end{quadro}
```

Ajustes: se usar a sigla, troque `\citeonline{ufrn2024ppc}` pela forma curta. Se o quadro passar de uma página, troque `tabular` por `longtable`.

## 6. O que conferir à mão

**No exemplar físico (ou no PDF da Minha Biblioteca):**
- Número e título dos capítulos marcados "não verificado": Oppenheim e Willsky, Cormen et al., Marconi e Lakatos, Chapra e Canale, Vuolo e Gamma et al.
- Número dos capítulos de Oppenheim e Schafer (4, 7 e 8). Os títulos foram conferidos num plano de curso da UFPA, que numera por unidade e não pelo livro.
- Montgomery e Runger: o sumário conferido é o da 6. ed. Confirme que a 5. ed. tem a mesma numeração (6, 8, 9 e 10).
- Pacheco: em que seção do cap. 2 fica a avaliação de desempenho.
- O conteúdo que a tabela atribui aos capítulos de segurança e tolerância a falhas: operações idempotentes no cap. 5 de Coulouris e no cap. 8 de Tanenbaum e van Steen, e códigos de autenticação de mensagem (MAC, HMAC) e resumos criptográficos no cap. 11 de Coulouris e no cap. 9 de Tanenbaum e van Steen. Os títulos foram conferidos; as seções, não.
- Coulouris: qual edição a BCZM tem (4. ou 5.). Se for a 4., troque a entrada e confira os capítulos.

**No SIGAA:**
- A redação exata das ementas das turmas da C&T (ECT2207, ECT2302, ECT2401, ECT2307, ECT2403, DCO1003, DCA0103, DCA1202) e de IMD0036. Elas não estão no PPC da Engenharia de Computação.
- A bibliografia dessas turmas: se ECT2207 indicar Devore ou outro livro, ou DCA0103 indicar Haykin, decida se troca.
- No seu histórico, a estrutura curricular do vínculo de 2025 (o PPC é a estrutura 03, em vigor desde 2024.2) e como as disciplinas da C&T aparecem: aproveitamento ou equivalência. Isso decide se o quadro pode citar só o PPC da Engenharia de Computação.

**Na ficha catalográfica:**
- O ano de Silberschatz: o IFPB registra 2019 (catalogação da Biblioteca Nacional) e a GEN dá 2015 para o e-book da 9. ed. Use o ano da ficha do exemplar que você tiver.
- O ano de Oppenheim e Schafer (2012 ou 2013), Elmasri e Navathe (2018 ou 2019) e Marconi e Lakatos (local: São Paulo ou Rio de Janeiro).

## Fontes desta rodada

- PPC de Engenharia de Computação da UFRN (2024), página pública do curso no SIGAA: https://sigaa.ufrn.br/sigaa/public/curso/ppp.jsf?lc=pt_BR&id=2000026
- Sumário de Kurose e Ross, 8. ed. (Grupo A): https://loja.grupoa.com.br/redes-de-computadores-e-a-internet-eb-p1017904
- Sumário de Russell e Norvig, 4. ed. (GEN): https://www.grupogen.com.br/livro-inteligencia-artificial-uma-abordagem-moderna-stuart-russell-e-peter-norvig-9788595158870
- Sumário de Silberschatz et al., 9. ed. (GEN): https://www.grupogen.com.br/e-book-fundamentos-de-sistemas-operacionais-213186
- Sumário de Tanenbaum e van Steen, 2. ed. (Grupo A): https://loja.grupoa.com.br/sistemas-distribuidos-2ed9788576051428-p1005656
- Sumário de Elmasri e Navathe, 7. ed. (Grupo A): https://loja.grupoa.com.br/sistemas-de-banco-de-dados-7ed9788543025001-p1005542
- Sumário de Coulouris et al., 5. ed. (Grupo A): https://loja.grupoa.com.br/sistemas-distribuidos-ebook-p986861
- Coulouris et al., 4. ed., catálogo da FACET: https://www.facet.br/academico/biblio/material/detalhamento.php?bibliomaterial=4388
- Sumário de Montgomery e Runger, 6. ed. (Oficina de Textos): https://s3-sa-east-1.amazonaws.com/ofitexto.arquivos/sumarios/estatistica-aplicada-e-probabilidade-para-engenheiros_sum.pdf
- Títulos de Oppenheim e Schafer, 3. ed., em plano de curso da UFPA: https://www.fct.ufpa.br/files/seccoes_livros/pds-secoes-livro.pdf
- Sumário e capítulos 15 e 16 do SLP3: https://web.stanford.edu/~jurafsky/slp3/
- Sumário de Manning et al.: https://nlp.stanford.edu/IR-book/information-retrieval-book.html
- Sumário de Valente: https://engsoftmoderna.info/
- Sumário de Pacheco (Elsevier): https://shop.elsevier.com/books/an-introduction-to-parallel-programming/pacheco/978-0-12-374260-5
- RFC 2104: https://www.rfc-editor.org/info/rfc2104
- RFC 6750: https://www.rfc-editor.org/info/rfc6750
- FIPS 180-4: https://csrc.nist.gov/pubs/fips/180-4/upd1/final
- Silero VAD: https://github.com/snakers4/silero-vad
- Agência ISBN da CBL, consulta por ISBN: https://brasilapi.com.br/api/isbn/v1/9788582600542

## Conferência de 06/11/2026

Antes de entrar em `monografia/referencias.bib` e no texto, cada obra nova foi conferida na fonte:

- **Coulouris et al. (2013):** ficha MARC do IFPB (Koha, biblionumber 3765): Porto Alegre, Bookman, 2013, xvi, 1048 p., ISBN impresso **9788582600535**. O 9788582600542 que aparecia acima não é o da ficha; o BibTeX foi corrigido para o ISBN impresso que a ficha traz. A ficha não tem o campo de edição (250), então a "5. ed." segue para conferir no exemplar da BCZM. A página da editora (Grupo A) respondeu 403.
- **PPC (UFRN, 2024):** folha de rosto do PDF público do SIGAA, "Natal, RN 2024", Centro de Tecnologia. A ementa de Sistemas Distribuídos inclui segurança, e Coulouris está na bibliografia do componente.
- **RFC 2104:** Krawczyk, Bellare e Canetti, fevereiro de 1997, DOI 10.17487/RFC2104 (RFC Editor).
- **RFC 6750:** Jones e Hardt, outubro de 2012, DOI 10.17487/RFC6750 (RFC Editor).
- **FIPS 180-4:** NIST, 2015, DOI 10.6028/NIST.FIPS.180-4 (Crossref e CSRC).
- **Silero VAD:** título e ano (2024) do bloco de citação do README do repositório.

Correção no quadro-modelo: as disciplinas cursadas no Bacharelado em Ciências e Tecnologia não estão no PPC da Engenharia de Computação. A fonte do quadro na introdução diz isso: histórico escolar e ementas dos componentes, e as da Engenharia de Computação no PPC.

Ainda à mão: a edição do Coulouris no exemplar; ementas e bibliografia das turmas da C&T no SIGAA; os capítulos marcados "não verificado"; o ano na ficha catalográfica de cada livro usado.
