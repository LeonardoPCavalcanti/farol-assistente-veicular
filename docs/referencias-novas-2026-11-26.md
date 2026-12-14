# Referências novas para a monografia do Farol

Conferência feita em 26 nov. 2026. Fontes: API do Crossref (`api.crossref.org/works/<DOI>`), API do arXiv, páginas dos anais (PMLR, NeurIPS, TREC/NIST), RFC Editor e Open Library. Nenhum arquivo do repositório foi alterado.

Estado dos capítulos no momento da leitura: `1introducao.tex` e `2cap.tex` estão escritos; `3cap.tex` e `conclusao.tex` ainda são o texto de exemplo do modelo; não existem arquivos para os capítulos 4 e 5. Por isso, quando a coluna "o que sustenta" aponta para os capítulos 3, 4 ou 5, ela aponta para o conteúdo anunciado em "Organização do trabalho" (cap. 3 arquitetura e implementação, cap. 4 metodologia de avaliação, cap. 5 resultados), e não para uma frase já redigida.

O `.bib` tem 110 entradas, 93 citadas e 17 sem citação (item d).

## (a) Tabela por tópico

| Tópico | Chave | Onde conferi | O que sustenta no TCC |
|---|---|---|---|
| BM25, modelo probabilístico | `robertson2009` (já existe) | já no .bib | Seção 2.5: a função de ordenação lexical usada na recuperação |
| BM25, origem da fórmula | `robertson1995` (nova) | https://trec.nist.gov/pubs/trec3/t3_proceedings.html e https://api.crossref.org/works/10.6028/NIST.SP.500-225 | Seção 2.5 e cap. 3: sistema Okapi no TREC-3, citado como origem da BM25; sustenta a frase que apresenta a função e seus parâmetros (conferi a existência e os metadados do trabalho, não o conteúdo) |
| RAG | `lewis2020` (nova) | https://proceedings.neurips.cc/paper/2020/hash/6b493230205f780e1bc26945df7481e5-Abstract.html e arXiv 2005.11401 | Seção 2.6: definição de geração aumentada por recuperação; cap. 3: o LLM opcional recebe os trechos recuperados |
| Recuperação densa | `karpukhin2020` (nova) | https://api.crossref.org/works/10.18653/v1/2020.emnlp-main.550 | Seção 2.5: recuperação por vetores densos como alternativa à lexical; cap. 3: ramo de embeddings da busca híbrida |
| Embeddings E5 (modelo base) | `wang2022e5` (nova) | http://export.arxiv.org/api/query?id_list=2212.03533 | Cap. 3: o pré-treino contrastivo fracamente supervisionado da família E5, da qual vem o e5-small multilíngue |
| Embeddings E5 multilíngue | `wang2024e5` (já existe) | já no .bib | Cap. 3: modelo de embeddings efetivamente usado |
| Fusão de listas, busca híbrida | `cormack2009`, `bruch2022` (já existem) | já no .bib | Cap. 3: combinação do ranking lexical com o denso |
| Whisper | `radford2022` (já existe, versão arXiv); `radford2023` (nova, versão ICML) | https://proceedings.mlr.press/v202/radford23a.html | Seção 2.4 e cap. 3: o ASR usado (small, large-v3-turbo). Usar UMA das duas chaves; a de 2023 é a versão publicada em anais |
| VITS (base do Piper) | `kim2021vits` (nova) | https://proceedings.mlr.press/v139/kim21f.html e arXiv 2106.06103 | Seção 2.8 e cap. 3: arquitetura da voz do Piper; hoje `piper` cita só o repositório |
| WER como métrica | `morris2004` (nova) | https://api.crossref.org/works/10.21437/Interspeech.2004-668 | Cap. 4: definição da taxa de erro de palavras e suas limitações; a seção 2.9.3 menciona a taxa sem fonte |
| Corpus DEMAND | `thiemann2013` (já existe) | já no .bib | Cap. 4: ruído de cabine do protocolo |
| Detecção de atividade de voz | `sohn1999` (nova); `silero2024` (já existe, sem citação) | https://api.crossref.org/works/10.1109/97.736233 | Seção 2.4 e cap. 3: conceito de VAD por modelo estatístico, antes de apresentar o portão Silero |
| Intervalo de Wilson | `wilson1927` (nova); `brown2001` (já existe) | https://api.crossref.org/works/10.1080/01621459.1927.10502953 | Seção 2.9.3 e cap. 4: fonte original do intervalo que a seção já recomenda via Brown, Cai e DasGupta |
| Teste de McNemar | `mcnemar1947` (nova); `dietterich1998` (já existe) | https://api.crossref.org/works/10.1007/BF02295996 | Seção 2.9.3 e cap. 4: fonte original do teste para proporções pareadas |
| McNemar mid-p | `fagerland2013` (já existe) | já no .bib | Seção 2.9.3: variante de meio valor-p |
| Kappa de Cohen | `cohen1960` (nova) | https://api.crossref.org/works/10.1177/001316446002000104 | Seção 2.9.2 e cap. 4: definição do coeficiente usado entre o autor e os juízes |
| Interpretação do kappa | `landis1977`, `mchugh2012`, `feinstein1990` (já existem) | já no .bib | Seção 2.9.2: faixas de interpretação e paradoxos |
| Conjunto de reserva | `dwork2015` (já existe, artigo do NeurIPS); `dwork2015holdout` (nova, artigo da Science) | https://api.crossref.org/works/10.1126/science.aaa9375 | Seção 2.9.4 e cap. 4: o reuso adaptativo do conjunto reservado compromete a validade da estimativa. ATENÇÃO: a chave existente é "Generalization in adaptive data analysis and holdout reuse", não o artigo da Science |
| Pré-registro | `nosek2018` (nova); `hofman2023` (já existe) | https://api.crossref.org/works/10.1073/pnas.1708274114 | Seção 2.9.4 e cap. 4: base do registro de experimentos com previsões escritas antes da medida |
| Ameaças à validade | `wohlin2012` (já existe); `runeson2009` (nova) | https://api.crossref.org/works/10.1007/s10664-008-9102-8 | Cap. 4 ou 5: classificação das ameaças à validade em estudo de caso de engenharia de software |
| Portas e adaptadores | `cockburn2005` (já existe, sem citação) | já no .bib | Cap. 3: organização do aplicativo Android |
| Clean Architecture | `martin2017` (nova) | https://openlibrary.org/isbn/9780134494166.json e https://openlibrary.org/works/OL19809141W.json | Cap. 3: dependências apontando para o domínio |
| WebSocket | `fette2011` (nova) | https://www.rfc-editor.org/refs/bibxml/reference.RFC.6455.xml e https://api.crossref.org/works/10.17487/RFC6455 | Cap. 3: canal bidirecional entre aplicativo e servidor Node |
| Bluetooth HFP | nenhuma (não verificado) | página oficial respondeu 403 | Seções 1.1 e 2.3: a banda de 8 kHz do HFP continua sem fonte normativa |
| Tempo de resposta no diálogo | `stivers2009`, `levinson2015`, `sogemeier2024`, `skantze2021` (já existem) | já no .bib | Seção 2.2 |
| Limites clássicos de tempo de resposta | `miller1968`, `nielsen1993` (novas) | https://api.crossref.org/works/10.1145/1476589.1476628 ; https://api.crossref.org/works/10.1016/C2009-0-21512-1 e https://openlibrary.org/isbn/9780125184069.json | Seção 2.2 e cap. 4: limiares clássicos de tempo de resposta como régua para interpretar TTFA, mediana e p90 |
| Distração com interface de voz | `strayer2015`, `strayer2019`, `nhtsa2013` (já existem) | já no .bib | Seção 2.1 |
| ISO 15005, ISO 9241-11 | nenhuma (não verificado) | iso.org respondeu 403 | Seção 2.1 (princípios de diálogo no veículo), se o orientador pedir norma |
| Predição seletiva, abstenção | `chow1970`, `geifman2017`, `kamath2020`, `rajpurkar2018`, `wen2024`, `feng2024` (já existem) | já no .bib | Seção 2.7 e cap. 3: recusa por limiar de confiança |
| Alucinação em geração de texto | `ji2023` (nova) | https://api.crossref.org/works/10.1145/3571730 | Seções 1.2 e 2.6: definição e taxonomia de alucinação, hoje citada só por via do CarExpert (`rony2023`) |
| Casamento de moldes | `brunelli2009` (nova) | https://api.crossref.org/works/10.1002/9780470744055 | Cap. 3: identificação de luzes do painel por casamento de moldes |
| Óculos inteligentes, revisão de interação | `lee2018` (nova) | https://api.crossref.org/works/10.1109/ACCESS.2018.2831081 | Seção 2.3: panorama dos métodos de interação em óculos inteligentes |
| Óculos inteligentes, revisão de aplicações | `kim2021oculos` (nova) | https://api.crossref.org/works/10.3390/app11114956 | Seção 2.3: levantamento sistemático de usos de óculos inteligentes |
| Óculos, material já existente | `zhu2026`, `freire2026`, `grauman2022`, `engel2023`, `meta2026dat` (já existem) | já no .bib | Seção 2.3 |
| LLM como juiz | `zheng2023`, `wang2024fair`, `panickssery2024`, `thakur2024`, `bavaresco2024`, `chiang2023` (já existem) | já no .bib | Seção 2.9.1 |

Aviso sobre a coluna "o que sustenta": conferi metadados (título, autores, veículo, ano, páginas, DOI), não o texto integral das obras. Antes de escrever a frase, ler o trecho citado.

## (b) BibTeX das entradas novas e verificadas (22)

```bibtex
%% Rodada de 26/11/2026. Metadados conferidos no Crossref (DOI), na API do
%% arXiv, nas paginas dos anais (PMLR, NeurIPS, TREC/NIST), no RFC Editor e
%% na Open Library, na data de acesso indicada.

%% Sumario do TREC-3: "Okapi at TREC-3, page 109"; o trabalho seguinte comeca
%% na 127, de onde sai a pagina final 126 (deduzida do sumario, nao lida no
%% PDF). A pagina do NIST estampa "Special Publication 500-226" no cabecalho,
%% mas o DOI 10.6028/NIST.SP.500-225 e o que o Crossref registra para o
%% volume do TREC-3 (Harman, 1995); 500-226 no Crossref e outra obra.
@inproceedings{robertson1995,
  author = {Robertson, S. E. and Walker, S. and Jones, S. and Hancock-Beaulieu, M. M. and Gatford, M.},
  title = {{Okapi} at {TREC-3}},
  booktitle = {Overview of the Third Text REtrieval Conference (TREC-3)},
  editor = {Harman, D. K.},
  series = {NIST Special Publication 500-225},
  publisher = {National Institute of Standards and Technology},
  year = {1995},
  pages = {109--126},
  url = {https://trec.nist.gov/pubs/trec3/t3_proceedings.html},
  urlaccessdate = {26 nov. 2026}
}

@inproceedings{lewis2020,
  author = {Lewis, Patrick and Perez, Ethan and Piktus, Aleksandra and Petroni, Fabio and Karpukhin, Vladimir and Goyal, Naman and K{\"u}ttler, Heinrich and Lewis, Mike and Yih, Wen-tau and Rockt{\"a}schel, Tim and Riedel, Sebastian and Kiela, Douwe},
  title = {Retrieval-Augmented Generation for Knowledge-Intensive {NLP} Tasks},
  booktitle = {Advances in Neural Information Processing Systems},
  volume = {33},
  pages = {9459--9474},
  year = {2020},
  url = {https://proceedings.neurips.cc/paper/2020/hash/6b493230205f780e1bc26945df7481e5-Abstract.html},
  urlaccessdate = {26 nov. 2026}
}

@inproceedings{karpukhin2020,
  author = {Karpukhin, Vladimir and Oguz, Barlas and Min, Sewon and Lewis, Patrick and Wu, Ledell and Edunov, Sergey and Chen, Danqi and Yih, Wen-tau},
  title = {Dense Passage Retrieval for Open-Domain Question Answering},
  booktitle = {Proceedings of the 2020 Conference on Empirical Methods in Natural Language Processing (EMNLP)},
  publisher = {Association for Computational Linguistics},
  year = {2020},
  pages = {6769--6781},
  doi = {10.18653/v1/2020.emnlp-main.550}
}

@misc{wang2022e5,
  author = {Wang, Liang and Yang, Nan and Huang, Xiaolong and Jiao, Binxing and Yang, Linjun and Jiang, Daxin and Majumder, Rangan and Wei, Furu},
  title = {Text Embeddings by Weakly-Supervised Contrastive Pre-training},
  year = {2022},
  howpublished = {Preprint arXiv:2212.03533},
  url = {https://arxiv.org/abs/2212.03533},
  urlaccessdate = {26 nov. 2026}
}

%% Versao em anais do mesmo trabalho de radford2022 (arXiv). Citar uma so.
@inproceedings{radford2023,
  author = {Radford, Alec and Kim, Jong Wook and Xu, Tao and Brockman, Greg and McLeavey, Christine and Sutskever, Ilya},
  title = {Robust Speech Recognition via Large-Scale Weak Supervision},
  booktitle = {International Conference on Machine Learning},
  series = {Proceedings of Machine Learning Research},
  volume = {202},
  publisher = {PMLR},
  year = {2023},
  pages = {28492--28518},
  url = {https://proceedings.mlr.press/v202/radford23a.html},
  urlaccessdate = {26 nov. 2026}
}

@inproceedings{kim2021vits,
  author = {Kim, Jaehyeon and Kong, Jungil and Son, Juhee},
  title = {Conditional Variational Autoencoder with Adversarial Learning for End-to-End Text-to-Speech},
  booktitle = {International Conference on Machine Learning},
  series = {Proceedings of Machine Learning Research},
  volume = {139},
  publisher = {PMLR},
  year = {2021},
  pages = {5530--5540},
  url = {https://proceedings.mlr.press/v139/kim21f.html},
  urlaccessdate = {26 nov. 2026}
}

@inproceedings{morris2004,
  author = {Morris, Andrew Cameron and Maier, Viktoria and Green, Phil},
  title = {From {WER} and {RIL} to {MER} and {WIL}: improved evaluation measures for connected speech recognition},
  booktitle = {Interspeech 2004},
  publisher = {ISCA},
  year = {2004},
  pages = {2765--2768},
  doi = {10.21437/Interspeech.2004-668}
}

@article{sohn1999,
  author = {Sohn, Jongseo and Kim, Nam Soo and Sung, Wonyong},
  title = {A statistical model-based voice activity detection},
  journal = {IEEE Signal Processing Letters},
  year = {1999},
  volume = {6},
  number = {1},
  pages = {1--3},
  doi = {10.1109/97.736233}
}

@article{wilson1927,
  author = {Wilson, Edwin B.},
  title = {Probable Inference, the Law of Succession, and Statistical Inference},
  journal = {Journal of the American Statistical Association},
  year = {1927},
  volume = {22},
  number = {158},
  pages = {209--212},
  doi = {10.1080/01621459.1927.10502953}
}

@article{mcnemar1947,
  author = {McNemar, Quinn},
  title = {Note on the Sampling Error of the Difference Between Correlated Proportions or Percentages},
  journal = {Psychometrika},
  year = {1947},
  volume = {12},
  number = {2},
  pages = {153--157},
  doi = {10.1007/BF02295996}
}

@article{cohen1960,
  author = {Cohen, Jacob},
  title = {A Coefficient of Agreement for Nominal Scales},
  journal = {Educational and Psychological Measurement},
  year = {1960},
  volume = {20},
  number = {1},
  pages = {37--46},
  doi = {10.1177/001316446002000104}
}

%% Artigo da Science; a chave dwork2015 ja existente e o artigo do NeurIPS.
@article{dwork2015holdout,
  author = {Dwork, Cynthia and Feldman, Vitaly and Hardt, Moritz and Pitassi, Toniann and Reingold, Omer and Roth, Aaron},
  title = {The reusable holdout: Preserving validity in adaptive data analysis},
  journal = {Science},
  year = {2015},
  volume = {349},
  number = {6248},
  pages = {636--638},
  doi = {10.1126/science.aaa9375}
}

@article{nosek2018,
  author = {Nosek, Brian A. and Ebersole, Charles R. and DeHaven, Alexander C. and Mellor, David T.},
  title = {The preregistration revolution},
  journal = {Proceedings of the National Academy of Sciences},
  year = {2018},
  volume = {115},
  number = {11},
  pages = {2600--2606},
  doi = {10.1073/pnas.1708274114}
}

%% Crossref: publicado online em 19/12/2008; fasciculo impresso de abr. 2009.
@article{runeson2009,
  author = {Runeson, Per and H{\"o}st, Martin},
  title = {Guidelines for conducting and reporting case study research in software engineering},
  journal = {Empirical Software Engineering},
  year = {2009},
  volume = {14},
  number = {2},
  pages = {131--164},
  doi = {10.1007/s10664-008-9102-8}
}

%% Open Library (ISBN 9780134494166): Pearson, 10 set. 2017, 432 p., 1. ed.,
%% Robert C. Martin Series. Local de publicacao nao consta do registro:
%% conferir no exemplar antes de preencher address.
@book{martin2017,
  author = {Martin, Robert C.},
  title = {Clean Architecture: A Craftsman's Guide to Software Structure and Design},
  series = {Robert C. Martin Series},
  publisher = {Pearson},
  year = {2017},
  isbn = {9780134494166}
}

@misc{fette2011,
  author = {Fette, I. and Melnikov, A.},
  title = {The {WebSocket} Protocol},
  howpublished = {RFC 6455, RFC Editor},
  year = {2011},
  doi = {10.17487/RFC6455},
  url = {https://www.rfc-editor.org/info/rfc6455},
  urlaccessdate = {26 nov. 2026}
}

%% Crossref registra so a pagina inicial (267). A pagina final nao foi
%% conferida em fonte primaria: completar pelo PDF da ACM antes de entregar.
@inproceedings{miller1968,
  author = {Miller, Robert B.},
  title = {Response time in man-computer conversational transactions},
  booktitle = {Proceedings of the December 9-11, 1968, Fall Joint Computer Conference, Part I (AFIPS '68)},
  publisher = {ACM},
  year = {1968},
  pages = {267},
  doi = {10.1145/1476589.1476628}
}

%% Crossref (DOI) da titulo, ano 1993 e ISBN 9780125184069, sem autor;
%% a Open Library, para o mesmo ISBN, da Jakob Nielsen, Morgan Kaufmann,
%% 362 p. A localizacao dos limites de tempo de resposta (cap. 5, segundo a
%% indicacao recebida) nao foi conferida no texto: confirmar no exemplar.
@book{nielsen1993,
  author = {Nielsen, Jakob},
  title = {Usability Engineering},
  publisher = {Morgan Kaufmann},
  year = {1993},
  isbn = {9780125184069},
  doi = {10.1016/C2009-0-21512-1}
}

@article{ji2023,
  author = {Ji, Ziwei and Lee, Nayeon and Frieske, Rita and Yu, Tiezheng and Su, Dan and Xu, Yan and Ishii, Etsuko and Bang, Ye Jin and Madotto, Andrea and Fung, Pascale},
  title = {Survey of Hallucination in Natural Language Generation},
  journal = {ACM Computing Surveys},
  year = {2023},
  volume = {55},
  number = {12},
  pages = {1--38},
  doi = {10.1145/3571730}
}

@book{brunelli2009,
  author = {Brunelli, Roberto},
  title = {Template Matching Techniques in Computer Vision},
  publisher = {Wiley},
  year = {2009},
  isbn = {9780470517062},
  doi = {10.1002/9780470744055}
}

@article{lee2018,
  author = {Lee, Lik-Hang and Hui, Pan},
  title = {Interaction Methods for Smart Glasses: A Survey},
  journal = {IEEE Access},
  year = {2018},
  volume = {6},
  pages = {28712--28732},
  doi = {10.1109/ACCESS.2018.2831081}
}

@article{kim2021oculos,
  author = {Kim, Dawon and Choi, Yosoon},
  title = {Applications of Smart Glasses in Applied Sciences: A Systematic Review},
  journal = {Applied Sciences},
  year = {2021},
  volume = {11},
  number = {11},
  pages = {4956},
  doi = {10.3390/app11114956}
}
```

Ressalvas dentro do que foi verificado:

- `robertson1995`: página final 126 deduzida do sumário (o trabalho seguinte começa na 127); número da publicação especial divergente entre a página do NIST (500-226) e o Crossref (500-225), adotado o do Crossref.
- `miller1968`: só a página inicial está conferida.
- `martin2017` e `nielsen1993`: sem `address`, porque nenhum catálogo consultado informou o local; a ABNT pede local, então falta conferir no exemplar. Em `nielsen1993` o autor vem da Open Library, não do Crossref.
- `fette2011`: o RFC Editor dá só as iniciais dos autores; data dez. 2011.
- `radford2023`: a página da PMLR grafa "Mcleavey"; mantive "McLeavey", como no arXiv e na entrada existente. O nome do evento está como a PMLR o registra ("International Conference on Machine Learning"); o ordinal (40º, 38º no caso do VITS) não aparece nos metadados e ficou de fora.
- `brunelli2009`: título como o Crossref devolve, sem subtítulo.
- `kim2021oculos`: 4956 é o número do artigo (a revista não pagina por fascículo).

## (c) Não verificado (fora do BibTeX)

- **Bluetooth Hands-Free Profile (Bluetooth SIG)**: `https://www.bluetooth.com/specifications/specs/hands-free-profile/` respondeu HTTP 403 a cliente automático. Uma busca na web sugere que existem as versões 1.9 e 1.10 adotadas, mas a data de adoção não apareceu e nada disso foi lido na página oficial. Conferir no navegador (versão, data de adoção) e montar o `@misc` à mão. É a lacuna que mais pesa, porque a banda de 8 kHz está nas seções 1.1 e 2.3 sem fonte normativa.
- **ISO 15005 e ISO 9241-11**: `iso.org/standard/69238.html` e `iso.org/standard/63500.html` responderam 403 (os números das páginas vieram de memória e também precisam de conferência). Edição, ano e situação não conferidos.
- **Lewis (1995), "Fast normalized cross-correlation"**: sem DOI; a busca no Crossref não devolveu o trabalho. `brunelli2009` cobre o tópico.
- **Martin (2017) em catálogo de biblioteca**: Library of Congress respondeu 403 e Google Books 429; a entrada entrou só com a Open Library (título, subtítulo, editora, data, ISBN na edição; autor no registro da obra). Local de publicação não verificado.
- **Nielsen (1993), capítulo e página dos limites de tempo de resposta**: obra verificada, localização do trecho não.
- **Miller (1968), página final**: Crossref só tem a inicial; o dblp bloqueou a consulta automática.
- **Revisão recente (2023 em diante) de óculos inteligentes com assistente de voz ou LLM**: a busca no Crossref não devolveu revisão pertinente; as duas revisões incluídas são de 2018 e 2021. `zhu2026`, já no .bib, cobre o uso atual.
- **Latência por percentis (p90) e TTFA**: não busquei referência específica.

## (d) Entradas do .bib sem citação em nenhum capítulo (17)

Como os capítulos 3 a 5 não estão escritos, a coluna diz que frase a entrada sustentaria quando o texto existir.

| Chave | Obra | Onde serviria |
|---|---|---|
| `cockburn2005` | Arquitetura hexagonal | Cap. 3: "o aplicativo é organizado em portas e adaptadores, de modo que o domínio não depende dos óculos, da rede nem do Android" |
| `gamma2000` | Padrões de projeto | Cap. 3: frase que nomeia o padrão Adapter nos adaptadores de áudio e de transporte (a seção 1.7 já fala de padrões de projeto) |
| `valente2020` | Engenharia de Software Moderna | Cap. 3: justificativa da arquitetura e dos testes automatizados por porta |
| `silero2024` | Silero VAD | Cap. 3: "um portão de atividade de voz (Silero) descarta os quadros sem fala antes do ASR"; cap. 5: resultado do portão em 8 kHz |
| `kurose2021` | Redes de computadores | Cap. 3: transporte TCP e o WebSocket entre aplicativo e servidor |
| `tanenbaum2007` | Sistemas distribuídos (ed. em português) | Cap. 3: modelo cliente-servidor e comunicação por mensagens. Redundante com `vansteen2023`: citar uma |
| `vansteen2023` | Distributed Systems (ed. atual) | Cap. 3: mesma frase da anterior |
| `silberschatz2015` | Sistemas operacionais | Cap. 3: threads e concorrência na captura de áudio e na reprodução em fluxo |
| `pacheco2011` | Programação paralela | Cap. 3 ou 5: paralelismo na execução dos modelos locais (ASR, embeddings); só se o texto de fato discutir isso |
| `elmasri2018` | Banco de dados | Cap. 3: armazenamento do índice de trechos e do registro de experimentos; só se houver banco |
| `cormen2012` | Algoritmos | Cap. 3: custo da busca no índice e da ordenação dos candidatos |
| `russell2022` | Inteligência artificial | Cap. 3: enquadramento do assistente como agente e das redes profundas por trás de ASR, TTS e VAD |
| `nist2015` | FIPS 180-4 (SHA) | Cap. 3: sessão assinada, junto de `krawczyk1997` e `jones2012`, que já são citadas; cap. 4: resumo criptográfico que congela o gabarito, se for esse o mecanismo |
| `jcgm2008` | GUM, incerteza de medição | Cap. 4: "cada medida de latência é reportada com sua incerteza", ao definir TTFA, mediana e p90 |
| `vuolo1996` | Teoria de erros | Cap. 4: erro aleatório e sistemático nas medidas de tempo |
| `chapra2016` | Métodos numéricos | Cap. 4: cálculo numérico dos intervalos e dos percentis; ligação fraca, candidata a sair |
| `marconi2021` | Metodologia científica | Cap. 4: classificação da pesquisa na abertura da metodologia |

Observação: a seção 1.7 ("Formação que sustenta o trabalho") é o lugar natural de boa parte dessas obras de disciplina; hoje ela cita só algumas. O arquivo `docs/ementas-x-farol.md` já prevê `silero2024` para os capítulos 2 (conceito) e 4.
