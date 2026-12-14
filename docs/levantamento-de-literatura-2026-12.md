# Trabalhos relacionados: candidatos verificados para a revisão da literatura do Farol

Levantamento feito em 14/12/2026. Cada obra abaixo teve o registro buscado no Crossref, na API do arXiv ou no OpenAlex nesse dia; título, autores, ano, veículo e DOI/arXiv id vieram do registro, e os resumos em português foram escritos só a partir do abstract. Nada foi copiado de memória. Nenhuma das obras consta em `referencias.bib` (conferido por DOI, arXiv id e título).

## Método da busca

### Fontes e consultas executadas (todas em 14/12/2026)

**1. Busca web (ferramenta de busca web do ambiente de trabalho; não é o Google Scholar nem uma base bibliográfica).** Três consultas, cada uma devolvendo 10 links:

| # | Consulta | Links devolvidos | Candidatos examinados e destino |
|---|---|---|---|
| W1 | `retrieval-augmented generation automotive owner's manual question answering LLM arXiv` | 10 | 7 examinados: CarExpert (já no .bib, descartado); arXiv 2408.05933 (incluído); MDPI Applied Sciences 15(15):8387, Hyundai Staria (incluído); arXiv 2511.22584, HIL-GPT (excluído: testes hardware-in-the-loop, não perguntas sobre manual); arXiv 2603.20534 (excluído: engenharia de requisitos); artigo EPSTEM de Yildirim e Samli (excluído: não verificado em Crossref/arXiv); duas teses/repositórios (TUM, GUPEA) (excluídos: não revisados por pares) |
| W2 | `LLM-based in-vehicle voice assistant user study driving 2024 2025` | 10 | 5 examinados: arXiv 2508.08101 (incluído); arXiv 2601.15034 (incluído); arXiv 2602.15569 (incluído); arXiv 2601.16740 (excluído: artigo de método sobre avaliação de IA generativa em laboratório, fora do escopo); tese de Chalmers (excluída: não revisada por pares) |
| W3 | `smart glasses LLM assistant Ray-Ban Meta study 2025 arXiv audio` | 10 | 4 examinados: arXiv 2602.22340 (excluído: estudo autoetnográfico de sucessos e falhas conversacionais com Ray-Ban Meta, mesmo tema de `zhu2026`, já no .bib; não buscado o registro); arXiv 2601.02391, WearVox (incluído); arXiv 2604.03486, VisionClaw (incluído); artigo PMC sobre óculos Meta e deficiência visual (excluído: não verificado). Os demais links eram páginas de produto, imprensa e um repositório GitHub (excluídos) |

**2. API do arXiv, busca por campo (`https://export.arxiv.org/api/query?search_query=...`).** Onze consultas, até 5 resultados cada:

| # | Consulta | Resultados | Destino |
|---|---|---|---|
| X1 | `ti:Talk2Car` | 2 | 1909.10838 (incluído); Talk2Care (fora do tema) |
| X2 | `ti:Memoro AND ti:memory` | 1 | 2403.02135 (incluído, via DOI) |
| X3 | `ti:OmniActions` | 3 | 2405.03901 (examinado e excluído, ver abaixo); OmniAct e OmniACT (fora do tema) |
| X4 | `ti:WorldScribe` | 1 | 2408.06627 (incluído, via DOI) |
| X5 | `ti:"Large Language Models on Mobile Devices"` | 5 | nenhum incluído (PLMM, EdgeMoE, porting para QA, panorama de tendências, GenieBlue); o artigo de medição foi verificado pelo DOI |
| X6 | `ti:"technical manual" AND abs:retrieval` | 0 | nenhum |
| X7 | `ti:manuals AND ti:question AND ti:answering` | 1 | 2304.09660, MPMQA (incluído) |
| X8 | `abs:Portuguese AND ti:retrieval AND ti:augmented` | 2 | nenhum incluído (QA cultural com grafo de conhecimento; RAG em patologia); nenhum sobre manuais em português |
| X9 | `ti:"in-car" AND ti:assistant AND abs:LLM` | 3 | 2609.35812 (examinado e excluído, ver abaixo); 2611.33974 (fora do tema: corpus de itens de carro); 2602.15569 (já obtido em W2) |
| X10 | `ti:"product manual"` | 1 | 2304.09660 (repetido de X7) |
| X11 | `ti:"user manual" AND abs:retrieval` | 3 | 2506.23958 (incluído); 2210.17395 e 2610.23012 (fora do tema) |

**3. Consultas diretas de registro (verificação).**
- API do arXiv por id (`id_list`): 2508.08101, 2601.15034, 2602.15569, 2401.17217, 2601.02391, 2604.03486, 2408.05933, 2402.14905, 2409.00088, 2401.15884, 2310.11511, 1909.10838, 2403.02135, 2405.03901, 2408.06627, 2304.09660, 2506.23958, 2609.35812.
- Crossref (`https://api.crossref.org/works/<DOI>`): 10.18653/v1/D19-1215, 10.1145/3349263.3351314, 10.1145/3613904.3642450, 10.1145/3613904.3642068, 10.1145/3654777.3676375, 10.3390/app15158387, 10.1145/3662006.3662059.
- OpenAlex (`https://api.openalex.org/works/doi:<DOI>`), só para obter o abstract que o Crossref não trazia: 10.1145/3349263.3351314 e 10.1145/3662006.3662059.

**Origem dos candidatos que não vieram de busca.** GazeGPT, Memoro, OmniActions, WorldScribe e Talk2Car foram citados como exemplos no pedido; Lessons from Oz, MobileLLM, a medição de LLMs em celulares, a revisão de modelos no dispositivo (2409.00088), CRAG e Self-RAG foram lembrados de leitura anterior. Todos foram tratados como candidatos e só entraram depois de verificados pelas consultas do item 3; nenhum dado veio de memória.

### Critérios de inclusão
- Publicado entre 2018 e 2026.
- Revisado por pares (anais ou periódico com DOI) ou preprint no arXiv.
- Tema: assistente por voz ou com LLM no carro; assistente com LLM em óculos, vestíveis ou visão egocêntrica; perguntas e respostas ou RAG sobre manuais, documentação técnica ou documentos automotivos; modelos de linguagem pequenos ou executados no celular; decisão de responder ou não em RAG.
- Registro conferido no Crossref, no arXiv ou no OpenAlex, com abstract lido.

### Critérios de exclusão
- Não verificável por DOI ou arXiv id (EPSTEM, artigo PMC).
- Teses, dissertações, páginas de produto, blogs, imprensa, repositórios de código e patentes.
- Já presente em `referencias.bib` (CarExpert; o tema de 2602.22340 já é coberto por `zhu2026`).
- Fora do tema após ler o abstract (HIL-GPT, requisitos automotivos, método de avaliação em laboratório e resultados fora do tema das buscas X).
- Limite de até 5 obras por grupo: OmniActions (grupo B; estudo de diário sobre ações digitais, menos ligado a voz), 2609.35812 (grupo A; avaliação automática de diálogos com juiz LLM) e 2409.00088 (grupo D; revisão geral de modelos no dispositivo) foram verificados mas ficaram de fora por esse limite. Podem voltar se faltar espaço em outro grupo.

Resultado: 18 obras incluídas (A: 5, B: 5, C: 4, D: 4, sendo 2 de modelos no dispositivo e 2 de recusa/controle em RAG).

---

## A. Assistentes de voz e LLMs no carro

### deruyttere2019 (A)

```bibtex
@inproceedings{deruyttere2019,
  author = {Deruyttere, Thierry and Vandenhende, Simon and Grujicic, Dusan and Van Gool, Luc and Moens, Marie-Francine},
  title = {{Talk2Car}: Taking Control of Your Self-Driving Car},
  year = {2019},
  booktitle = {Proceedings of the 2019 Conference on Empirical Methods in Natural Language Processing and the 9th International Joint Conference on Natural Language Processing (EMNLP-IJCNLP)},
  publisher = {Association for Computational Linguistics},
  pages = {2088--2098},
  doi = {10.18653/v1/D19-1215}
}
```

Verificado em: https://api.crossref.org/works/10.18653/v1/D19-1215 (abstract em https://export.arxiv.org/api/query?id_list=1909.10838)

Apresenta o Talk2Car, primeiro conjunto de dados de referência a objetos com comandos em linguagem natural escritos para carros autônomos, em que um passageiro pede uma ação ligada a um objeto da cena de rua. O trabalho compara o conjunto com outros (ReferIt, RefCOCO e similares) e analisa o desempenho de modelos do estado da arte, concluindo que a tarefa é desafiadora. Os comandos são escritos e ligados à cena visual, e não a perguntas faladas sobre o próprio veículo.

Relação com o Farol: compartilha linguagem natural dirigida ao carro; não tem voz, recuperação em documentos, recusa, português nem latência medida.

### large2019 (A)

```bibtex
@inproceedings{large2019,
  author = {Large, David R. and Burnett, Gary and Clark, Leigh},
  title = {Lessons from {Oz}: Design Guidelines for Automotive Conversational User Interfaces},
  year = {2019},
  booktitle = {Proceedings of the 11th International Conference on Automotive User Interfaces and Interactive Vehicular Applications: Adjunct Proceedings},
  publisher = {ACM},
  pages = {335--340},
  doi = {10.1145/3349263.3351314}
}
```

Verificado em: https://api.crossref.org/works/10.1145/3349263.3351314 (abstract em https://api.openalex.org/works/doi:10.1145/3349263.3351314)

A partir da literatura e de estudos Mágico de Oz com interfaces conversacionais em linguagem natural no carro, os autores reúnem efeitos positivos observados sobre carga cognitiva, fadiga passiva, confiança, aceitação e engajamento com o ambiente. Disso derivam um conjunto inicial de diretrizes de projeto para tornar a interação com um agente no veículo segura, eficaz e agradável. As diretrizes ainda não foram avaliadas (o abstract diz que serão refinadas em trabalho futuro) e os estudos usam um humano no lugar do sistema.

Relação com o Farol: compartilha o carro e a interface conversacional; não tem sistema real (Mágico de Oz), recuperação, recusa, português nem latência medida.

### bond2025 (A)

```bibtex
@misc{bond2025,
  author = {Bond, Yeana Lee and Choe, Mungyeong and Hasan, Baker Kasim and Siddiqui, Arsh and Jeon, Myounghoon},
  title = {{ChatGPT} on the Road: Leveraging Large Language Model-Powered In-vehicle Conversational Agents for Safer and More Enjoyable Driving Experience},
  year = {2025},
  eprint = {2508.08101},
  archivePrefix = {arXiv},
  note = {arXiv:2508.08101},
  url = {https://arxiv.org/abs/2508.08101}
}
```

Verificado em: https://export.arxiv.org/api/query?id_list=2508.08101

Investiga um agente no veículo baseado no ChatGPT, capaz de diálogo contínuo em vários turnos, contra um agente com falas pré-roteirizadas e a ausência de agente. Quarenta motoristas participaram em simulador de direção com base móvel (delineamento intrassujeitos); com o agente ChatGPT houve menor variabilidade de aceleração longitudinal, lateral e de desvio de faixa, e avaliações mais altas de competência, confiança afetiva e preferência. É estudo em simulador, sem fonte documental controlada nem medição de latência, e ainda está como preprint submetido.

Relação com o Farol: compartilha assistente com LLM no carro e conversa com o motorista; não tem recuperação em manual, recusa, português, latência medida nem execução local.

### monk2026 (A)

```bibtex
@misc{monk2026,
  author = {Monk, Chris and Ayala, Allegra and Yu, Christine S. P. and Fitch, Gregory M. and Gruber, Dara},
  title = {Visual and Cognitive Demands of a Large Language Model-Powered In-vehicle Conversational Agent},
  year = {2026},
  eprint = {2601.15034},
  archivePrefix = {arXiv},
  note = {arXiv:2601.15034},
  url = {https://arxiv.org/abs/2601.15034}
}
```

Verificado em: https://export.arxiv.org/api/query?id_list=2601.15034

Avalia em direção real a demanda visual e cognitiva do agente conversacional Gemini Live, comparado a chamada telefônica viva-voz, orientação visual de rota (referência de baixa carga) e a tarefa OSPAN (referência de alta carga). Trinta e dois motoristas fizeram cinco tarefas secundárias, com tarefa de resposta à detecção (DRT), rastreamento ocular e escalas subjetivas; as interações com o Gemini Live tiveram carga cognitiva semelhante à da chamada viva-voz e duração média de olhadas bem abaixo do limite de 2 segundos. Mede a demanda sobre o motorista, não a correção das respostas nem a latência do sistema.

Relação com o Farol: compartilha voz e LLM no carro e dá base para o argumento de segurança da interação só por voz; não tem recuperação em manual, recusa, português nem latência medida.

### kirmayr2026 (A)

```bibtex
@misc{kirmayr2026,
  author = {Kirmayr, Johannes and Wennmacher, Raphael and Huynh, Khanh and Stappen, Lukas and Andr{\'e}, Elisabeth and Alt, Florian},
  title = {What Are You Doing? Effects of Intermediate Feedback from Agentic {LLM} In-Car Assistants During Multi-Step Processing},
  year = {2026},
  eprint = {2602.15569},
  archivePrefix = {arXiv},
  note = {arXiv:2602.15569. Aceito no CHI 2026},
  url = {https://arxiv.org/abs/2602.15569}
}
```

Verificado em: https://export.arxiv.org/api/query?id_list=2602.15569

Estuda quando e quanto um assistente agêntico com LLM no carro deve informar o progresso durante tarefas de vários passos, comparando retorno de passos planejados e resultados intermediários contra operação silenciosa com resposta só no final. Em estudo controlado de métodos mistos (N=45), com paradigma de dupla tarefa e assistente de voz no carro, o retorno intermediário melhorou a velocidade percebida, a confiança e a experiência, e reduziu a carga de tarefa. Trata da percepção da espera, não de reduzir a latência real nem da origem documental das respostas.

Relação com o Farol: compartilha voz, carro e a preocupação com o tempo de espera percebido; não tem recuperação em manual, recusa, português nem latência medida do sistema.

---

## B. Assistentes com LLM em óculos, vestíveis e visão egocêntrica

### konrad2024 (B)

```bibtex
@misc{konrad2024,
  author = {Konrad, Robert and Padmanaban, Nitish and Buckmaster, J. Gabriel and Boyle, Kevin C. and Wetzstein, Gordon},
  title = {{GazeGPT}: Augmenting Human Capabilities using Gaze-contingent Contextual {AI} for Smart Eyewear},
  year = {2024},
  eprint = {2401.17217},
  archivePrefix = {arXiv},
  note = {arXiv:2401.17217},
  url = {https://arxiv.org/abs/2401.17217}
}
```

Verificado em: https://export.arxiv.org/api/query?id_list=2401.17217

Propõe o GazeGPT, que usa rastreamento ocular para indicar ao modelo multimodal qual objeto da câmera frontal dos óculos o usuário está olhando. Em avaliações com usuários, o mecanismo guiado pelo olhar foi mais rápido e preciso para apontar do que as alternativas, melhorou a acurácia numa tarefa de classificação de raças de cães e foi considerado mais natural do que a seleção por cabeça ou corpo. Depende de rastreador ocular, que os óculos com câmera e alto-falante visados pelo Farol não têm.

Relação com o Farol: compartilha óculos com câmera e assistente com LLM; não tem carro, recuperação em documentos, recusa, português nem latência medida.

### zulfikar2024 (B)

```bibtex
@inproceedings{zulfikar2024,
  author = {Zulfikar, Wazeer Deen and Chan, Samantha and Maes, Pattie},
  title = {{Memoro}: Using Large Language Models to Realize a Concise Interface for Real-Time Memory Augmentation},
  year = {2024},
  booktitle = {Proceedings of the CHI Conference on Human Factors in Computing Systems},
  publisher = {ACM},
  pages = {1--18},
  doi = {10.1145/3613904.3642450}
}
```

Verificado em: https://api.crossref.org/works/10.1145/3613904.3642450 (abstract em https://export.arxiv.org/api/query?id_list=2403.02135)

Apresenta o Memoro, assistente de memória vestível baseado em áudio que usa um LLM para inferir a necessidade de memória na conversa, buscar semanticamente memórias gravadas e mostrar sugestões mínimas, com um modo por pergunta falada e outro preditivo sem pergunta. Num estudo com 20 participantes em conversa em tempo real, reduziu o tempo de interação com o dispositivo e aumentou a confiança na lembrança sem prejudicar a qualidade da conversa. Busca nas memórias do próprio usuário, e não em documentação técnica, e não trata de recusa.

Relação com o Farol: compartilha vestível só de áudio, pergunta falada e busca antes de responder; não tem carro, manual técnico, recusa explícita, português nem latência medida.

### chang2024 (B)

```bibtex
@inproceedings{chang2024,
  author = {Chang, Ruei-Che and Liu, Yuxuan and Guo, Anhong},
  title = {{WorldScribe}: Towards Context-Aware Live Visual Descriptions},
  year = {2024},
  booktitle = {Proceedings of the 37th Annual ACM Symposium on User Interface Software and Technology},
  publisher = {ACM},
  pages = {1--18},
  doi = {10.1145/3654777.3676375}
}
```

Verificado em: https://api.crossref.org/works/10.1145/3654777.3676375 (abstract em https://export.arxiv.org/api/query?id_list=2408.06627)

Desenvolve o WorldScribe, que gera descrições visuais ao vivo para pessoas cegas, ajustadas à intenção do usuário e ao contexto visual e sonoro (por exemplo, aumenta o volume em ambiente ruidoso e pausa quando começa uma conversa). O pipeline equilibra riqueza da descrição e latência para uso em tempo real, e o estudo com usuários e a avaliação do pipeline indicam descrições em tempo real razoavelmente precisas. O foco é descrever a cena, não responder perguntas a partir de documentos.

Relação com o Farol: compartilha saída falada, adaptação ao ruído e a troca entre riqueza e latência; não tem carro, óculos explícitos no abstract, recuperação em documentos, recusa nem português.

### lin2025 (B)

```bibtex
@misc{lin2025,
  author = {Lin, Zhaojiang and Xu, Yong and Sun, Kai and Zheng, Jing and Huang, Yin and Appini, Surya Teja and Narang, Krish and Tao, Renjie and Jain, Ishan Kapil and Arora, Siddhant and Li, Ruizhi and Huang, Yiteng and Patnaik, Kaushik and Xu, Wenfang and Shon, Suwon and Liu, Yue and Aly, Ahmed A and Kumar, Anuj and Metze, Florian and Dong, Xin Luna},
  title = {{WearVox}: An Egocentric Multichannel Voice Assistant Benchmark for Wearables},
  year = {2025},
  eprint = {2601.02391},
  archivePrefix = {arXiv},
  note = {arXiv:2601.02391},
  url = {https://arxiv.org/abs/2601.02391}
}
```

Verificado em: https://export.arxiv.org/api/query?id_list=2601.02391

Apresenta o WearVox, benchmark com 3.842 gravações egocêntricas multicanal feitas com óculos de IA em cinco tarefas (QA com busca, QA sem busca, rejeição de fala lateral, chamada de ferramentas e tradução de fala), em ambientes internos e externos. Os principais LLMs de fala em tempo real ficaram entre 29% e 59% de acurácia, com forte queda no áudio externo ruidoso, e um estudo de caso mostra que o áudio multicanal aumenta a robustez ao ruído e a separação entre fala dirigida ao dispositivo e fala de fundo. Não trata de documentação técnica nem de carro, e o idioma não é informado no abstract.

Relação com o Farol: compartilha óculos, voz e o problema do ruído real; não tem carro, recuperação em manual nem recusa por falta de evidência (só rejeição de fala não dirigida), nem português.

### liu2026 (B)

```bibtex
@misc{liu2026,
  author = {Liu, Xiaoan and Lee, DaeHo and Gonzalez, Eric J and Gonzalez-Franco, Mar and Suzuki, Ryo},
  title = {{VisionClaw}: Always-On {AI} Agents through Smart Glasses},
  year = {2026},
  eprint = {2604.03486},
  archivePrefix = {arXiv},
  note = {arXiv:2604.03486},
  url = {https://arxiv.org/abs/2604.03486}
}
```

Verificado em: https://export.arxiv.org/api/query?id_list=2604.03486

Apresenta o VisionClaw, agente vestível sempre ligado que roda nos óculos Ray-Ban Meta, une percepção egocêntrica contínua a execução de tarefas e permite iniciar e delegar ações por fala (por exemplo, criar eventos a partir de cartazes ou controlar dispositivos IoT). Foi avaliado num estudo de laboratório controlado (N=12) e numa implantação longitudinal (N=5), com conclusão de tarefas mais rápida e menos sobrecarga de interação do que linhas de base sem percepção contínua e sem agente. Mede tempo de tarefa, não latência do sistema, e não usa base documental nem recusa.

Relação com o Farol: é o trabalho mais próximo no hardware (Ray-Ban Meta, comando por fala); não tem carro, recuperação em manual, recusa, português nem latência do sistema medida.

---

## C. Perguntas e respostas e RAG sobre manuais e documentos técnicos

### liu2024ollama (C)

```bibtex
@misc{liu2024ollama,
  author = {Liu, Fei and Kang, Zejun and Han, Xing},
  title = {Optimizing {RAG} Techniques for Automotive Industry {PDF} Chatbots: A Case Study with Locally Deployed {Ollama} Models},
  year = {2024},
  eprint = {2408.05933},
  archivePrefix = {arXiv},
  note = {arXiv:2408.05933},
  url = {https://arxiv.org/abs/2408.05933}
}
```

Verificado em: https://export.arxiv.org/api/query?id_list=2408.05933

Otimiza RAG com modelos Ollama executados localmente, em ambiente de baixo desempenho, para documentos da indústria automotiva, com melhorias no processamento de PDF de várias colunas, na recuperação e na compressão de contexto, além de um agente self-RAG. Foi comparado a um RAG ingênuo em um conjunto proprietário de documentos automotivos (relatórios técnicos e normas internas), no QReCC e no CoQA, com ganhos de precisão e revocação de contexto, relevância e fidelidade. Os documentos são de produção industrial, não manual do proprietário, e não há voz, recusa nem latência medida no abstract.

Relação com o Farol: compartilha RAG sobre documentos automotivos e execução local; não tem voz, recusa explícita, português nem latência medida.

### nam2025 (C)

```bibtex
@article{nam2025,
  author = {Nam, Yerin and Choi, Hansun and Choi, Jonggeun and Kwon, Hyukjin},
  title = {{LoRA}-Tuned Multimodal {RAG} System for Technical Manual {QA}: A Case Study on {Hyundai} {Staria}},
  year = {2025},
  journal = {Applied Sciences},
  volume = {15},
  number = {15},
  pages = {8387},
  doi = {10.3390/app15158387}
}
```

Verificado em: https://api.crossref.org/works/10.3390/app15158387

Desenvolve um sistema RAG multimodal para perguntas sobre manuais técnicos estruturados, usando documentos de manutenção do Hyundai Staria, com extração de texto e imagens dos PDFs e conjuntos de QA, RAG e diálogo de vários turnos. Com anotações de similaridade por sentença e ajuste fino LoRA (modelo bLLossom-8B, embeddings BAAI-bge-m3), obteve ganhos de 3,0 pontos em BERTScore, 3,0 em similaridade de cosseno e 18,0 em ROUGE-L sobre RAG anteriores, e satisfação média de 4,4 de 5 com 20 especialistas. É manual de manutenção para técnicos, sem voz, sem recusa e sem medição de latência.

Relação com o Farol: compartilha QA sobre manual de um veículo específico com recuperação; não tem voz, recusa, português, latência medida nem resposta sem LLM.

### zhang2023 (C)

```bibtex
@misc{zhang2023,
  author = {Zhang, Liang and Hu, Anwen and Zhang, Jing and Hu, Shuo and Jin, Qin},
  title = {{MPMQA}: Multimodal Question Answering on Product Manuals},
  year = {2023},
  eprint = {2304.09660},
  archivePrefix = {arXiv},
  note = {arXiv:2304.09660},
  url = {https://arxiv.org/abs/2304.09660}
}
```

Verificado em: https://export.arxiv.org/api/query?id_list=2304.09660

Propõe a tarefa MPMQA, de perguntas e respostas multimodais sobre manuais de produtos, e o conjunto PM209 com 209 manuais de 27 marcas de eletrônicos e 22.021 pares de pergunta e resposta anotados por humanos, em que cada resposta tem uma frase e as regiões visuais relacionadas. A tarefa se divide em recuperar as páginas relevantes e gerar a resposta multimodal, e um modelo unificado alcançou desempenho comparável a modelos específicos de cada subtarefa. Trata de eletrônicos de consumo, com entrada e saída visuais, sem voz e sem recusa.

Relação com o Farol: compartilha QA sobre manual com recuperação de trechos antes da resposta; não tem voz, carro, recusa, português nem latência medida.

### ogbonna2025 (C)

```bibtex
@misc{ogbonna2025,
  author = {Ogbonna, Ikechukwu and Davidson, Lesley and Banerjee, Soumya and Dasgupta, Abhishek and Kenney, Laurence and Nagaraja, Vikranth Harthikote},
  title = {Bridging the Gap with Retrieval-Augmented Generation: Making Prosthetic Device User Manuals Available in Marginalised Languages},
  year = {2025},
  eprint = {2506.23958},
  archivePrefix = {arXiv},
  note = {arXiv:2506.23958. Apresentado no Data Science Africa 2025 Workshop},
  url = {https://arxiv.org/abs/2506.23958}
}
```

Verificado em: https://export.arxiv.org/api/query?id_list=2506.23958

Apresenta um sistema que recebe manuais de próteses em inglês e permite fazer perguntas na língua nativa do usuário, devolvendo respostas localizadas, com um pipeline RAG sobre os manuais e modelos de QA generativo e tradução multilíngue; a demonstração usa o Pidgin. O abstract descreve a arquitetura e a motivação, mas não relata avaliação quantitativa. É trabalho de workshop, curto, sem medida de acurácia, latência ou recusa.

Relação com o Farol: compartilha RAG sobre manual de usuário respondido fora do inglês; não tem voz, carro, recusa, português nem latência medida.

---

## D. Modelos pequenos no dispositivo e recusa em RAG

### liu2024mobilellm (D)

```bibtex
@misc{liu2024mobilellm,
  author = {Liu, Zechun and Zhao, Changsheng and Iandola, Forrest and Lai, Chen and Tian, Yuandong and Fedorov, Igor and Xiong, Yunyang and Chang, Ernie and Shi, Yangyang and Krishnamoorthi, Raghuraman and Lai, Liangzhen and Chandra, Vikas},
  title = {{MobileLLM}: Optimizing Sub-billion Parameter Language Models for On-Device Use Cases},
  year = {2024},
  eprint = {2402.14905},
  archivePrefix = {arXiv},
  note = {arXiv:2402.14905. ICML 2024},
  url = {https://arxiv.org/abs/2402.14905}
}
```

Verificado em: https://export.arxiv.org/api/query?id_list=2402.14905

Motivado por custo de nuvem e latência, projeta LLMs com menos de um bilhão de parâmetros para celulares e mostra que, nessa escala, a arquitetura (profunda e estreita, com compartilhamento de embeddings e atenção por grupos de consultas) pesa mais do que dados e parâmetros. O MobileLLM ganhou 2,7 e 4,3 pontos de acurácia sobre modelos anteriores de 125M e 350M, e o compartilhamento de pesos por bloco acrescentou 0,7 e 0,8 pontos com sobrecarga de latência marginal; em chamada de API ficou próximo do LLaMA-v2 7B. Avalia benchmarks gerais, não perguntas sobre documentos nem português.

Relação com o Farol: compartilha a motivação de rodar modelo pequeno no celular por latência e custo; não tem voz, carro, recuperação, recusa nem português.

### li2024 (D)

```bibtex
@inproceedings{li2024,
  author = {Li, Xiang and Lu, Zhenyan and Cai, Dongqi and Ma, Xiao and Xu, Mengwei},
  title = {Large Language Models on Mobile Devices: Measurements, Analysis, and Insights},
  year = {2024},
  booktitle = {Proceedings of the Workshop on Edge and Mobile Foundation Models},
  publisher = {ACM},
  pages = {1--6},
  doi = {10.1145/3662006.3662059}
}
```

Verificado em: https://api.crossref.org/works/10.1145/3662006.3662059 (abstract em https://api.openalex.org/works/doi:10.1145/3662006.3662059)

Mede de forma sistemática LLMs "pequenos" (abaixo de 10 bilhões de parâmetros) já viáveis em aparelhos comuns, motivado por custo e pela privacidade do usuário. Foram implantados 22 modelos em 4 dispositivos móveis, medindo acurácia, latência de inferência e uso de memória para vários tamanhos de entrada, aparelhos e motores de execução. É uma medição de modelos isolados, sem aplicação de assistente, voz ou recuperação.

Relação com o Farol: compartilha latência medida no celular e execução local; não tem voz, carro, recuperação, recusa nem português.

### yan2024 (D)

```bibtex
@misc{yan2024,
  author = {Yan, Shi-Qi and Gu, Jia-Chen and Zhu, Yun and Ling, Zhen-Hua},
  title = {Corrective Retrieval Augmented Generation},
  year = {2024},
  eprint = {2401.15884},
  archivePrefix = {arXiv},
  note = {arXiv:2401.15884},
  url = {https://arxiv.org/abs/2401.15884}
}
```

Verificado em: https://export.arxiv.org/api/query?id_list=2401.15884

Propõe o CRAG, em que um avaliador leve de recuperação estima a qualidade dos documentos recuperados e devolve um grau de confiança que dispara ações diferentes, incluindo busca na web quando o corpus é insuficiente, além de um algoritmo que filtra a informação irrelevante dos documentos. Em quatro conjuntos de dados de geração curta e longa, melhorou significativamente abordagens baseadas em RAG. Diante de recuperação ruim, recorre à web em vez de recusar, o que não serve a um corpus fechado como o manual.

Relação com o Farol: compartilha a ideia de um grau de confiança sobre a recuperação que decide o passo seguinte; não tem voz, carro, recusa como saída, português, latência medida nem execução local.

### asai2023 (D)

```bibtex
@misc{asai2023,
  author = {Asai, Akari and Wu, Zeqiu and Wang, Yizhong and Sil, Avirup and Hajishirzi, Hannaneh},
  title = {{Self-RAG}: Learning to Retrieve, Generate, and Critique through Self-Reflection},
  year = {2023},
  eprint = {2310.11511},
  archivePrefix = {arXiv},
  note = {arXiv:2310.11511},
  url = {https://arxiv.org/abs/2310.11511}
}
```

Verificado em: https://export.arxiv.org/api/query?id_list=2310.11511

Propõe o Self-RAG, que treina um único modelo para decidir quando recuperar, gerar e criticar os trechos recuperados e a própria resposta por meio de tokens de reflexão, controláveis na inferência. Com 7B e 13B parâmetros, superou o ChatGPT e o Llama2-chat com recuperação em QA de domínio aberto, raciocínio e verificação de fatos, com ganhos de factualidade e de precisão de citação em geração longa. A decisão fica dentro de um modelo treinado e exige chamá-lo, ao contrário de um limiar aplicado antes de qualquer LLM.

Relação com o Farol: compartilha o controle sobre quando usar a evidência recuperada; não tem voz, carro, recusa explícita antes do LLM, português, latência medida nem execução local.

---

## Grade comparativa

Células preenchidas só com o que o abstract (ou o registro) afirma; "n.i." = não informado. A linha do Farol é dada para comparação, a partir da descrição do próprio trabalho.

| trabalho | ano | plataforma | entrada por voz | recuperação em documentos | recusa/abstenção explícita | idioma | latência medida | execução local/offline |
|---|---|---|---|---|---|---|---|---|
| deruyttere2019 (Talk2Car) | 2019 | carro | não (comandos escritos) | não | n.i. | n.i. | n.i. | n.i. |
| large2019 (Lessons from Oz) | 2019 | carro | n.i. | não | n.i. | n.i. | n.i. | n.i. |
| bond2025 (ChatGPT on the Road) | 2025 | carro (simulador) | n.i. | n.i. | n.i. | n.i. | n.i. | n.i. |
| monk2026 (Gemini Live) | 2026 | carro (estrada real) | sim | n.i. | n.i. | n.i. | n.i. | n.i. |
| kirmayr2026 (feedback intermediário) | 2026 | carro | sim | n.i. | n.i. | n.i. | n.i. | n.i. |
| konrad2024 (GazeGPT) | 2024 | óculos | n.i. | não | n.i. | n.i. | n.i. | n.i. |
| zulfikar2024 (Memoro) | 2024 | outro (vestível de áudio) | sim | sim (memórias do usuário) | n.i. | n.i. | n.i. | n.i. |
| chang2024 (WorldScribe) | 2024 | n.i. | n.i. | não | n.i. | n.i. | n.i. | n.i. |
| lin2025 (WearVox) | 2025 | óculos | sim | n.i. | parcial (rejeição de fala lateral) | n.i. | n.i. | n.i. |
| liu2026 (VisionClaw) | 2026 | óculos (Ray-Ban Meta) | sim | n.i. | n.i. | n.i. | n.i. | n.i. |
| liu2024ollama (RAG automotivo) | 2024 | outro (implantação local) | n.i. | sim | n.i. | n.i. | n.i. | sim |
| nam2025 (Hyundai Staria) | 2025 | outro | n.i. | sim | n.i. | n.i. | n.i. | n.i. |
| zhang2023 (MPMQA) | 2023 | outro | n.i. | sim | n.i. | n.i. | n.i. | n.i. |
| ogbonna2025 (manuais de próteses) | 2025 | outro | n.i. | sim | n.i. | inglês e Pidgin | n.i. | n.i. |
| liu2024mobilellm (MobileLLM) | 2024 | celular | n.i. | não | n.i. | n.i. | sim (sobrecarga relatada) | sim |
| li2024 (LLMs em celulares) | 2024 | celular | n.i. | não | n.i. | n.i. | sim | sim |
| yan2024 (CRAG) | 2024 | outro | n.i. | sim | parcial (confiança aciona ações) | n.i. | n.i. | n.i. |
| asai2023 (Self-RAG) | 2023 | outro | n.i. | sim | parcial (decide quando recuperar) | n.i. | n.i. | n.i. |
| Farol (este trabalho) | 2026 | celular (óculos visados, não testados) | sim | sim | sim (limiar antes do LLM) | português | sim | parcial |

Leitura rápida da grade: nenhum dos 18 trabalhos reúne voz, recuperação em manual de veículo, recusa explícita antes do LLM, português e latência medida no celular; os mais próximos cobrem dois ou três desses eixos (VisionClaw no hardware e na voz; Hyundai Staria e o RAG automotivo local na recuperação em documentos de veículo; os estudos de medição em celular na latência).
