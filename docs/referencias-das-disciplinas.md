# Referências das disciplinas para a monografia do Farol

Levantamento de 06/11/2026. Cada edição foi conferida em pelo menos uma fonte catalográfica real. As fontes usadas foram:

- **Catálogo Koha do IFPB** (`biblioteca.ifpb.edu.br`), com registro MARC completo: edição, local, editora, ano, páginas e ISBN. Alguns registros foram catalogados a partir da ficha da Biblioteca Nacional (`040 BR-RjBN`).
- **Catálogo Koha do IFAP** (`biblioteca.ifap.edu.br`), usado como segunda fonte.
- **Agência ISBN da CBL**, consultada pelo agregador `brasilapi.com.br/api/isbn/v1/<isbn>` (`provider=cbl`), para confirmar que o ISBN pertence ao título e à editora.
- **Open Library** (`openlibrary.org/books/<id>.json`), para as obras em inglês.
- **Sites oficiais** das obras gratuitas: SLP3, Engenharia de Software Moderna, BIPM e Cockburn.

O link de busca do Koha usado em todas as linhas é `https://biblioteca.ifpb.edu.br/cgi-bin/koha/opac-search.pl?q=nb:<ISBN>`. Basta trocar `<ISBN>` para reabrir o registro.

Não se conferiu número de página de nenhum trecho. As páginas citadas no texto devem sair do exemplar físico ou do PDF.

## 1. Quadro de referências

| Disciplina | Obra (autor, ano) | Conceito do Farol que ela sustenta | Cap. | Fonte da verificação | ISBN |
|---|---|---|---|---|---|
| DCA3606 Inteligência Artificial | Russell e Norvig, *Inteligência artificial: uma abordagem moderna*, 4. ed., Rio de Janeiro: GEN LTC, 2022 | Agente, aprendizado de máquina, modelos de linguagem, avaliação (loss, overfitting, métricas) | 2 | Koha IFPB, MARC biblionumber 34555 (`opac-MARCdetail.pl?biblionumber=34555`) e CBL | 9788595158870 |
| DCA3606 Inteligência Artificial (e Autômatos, Ciência de Dados) | Jurafsky e Martin, *Speech and Language Processing*, 3. ed. (rascunho de 19 ago. 2026) | LLMs, transformers, recuperação e RAG, embeddings e cosseno, tokenização e expressões regulares, ASR e TTS | 2 | https://web.stanford.edu/~jurafsky/slp3/ (página oficial: "August 19, 2026 release") | não tem (livro online) |
| DCA3602 Processamento Digital de Sinais | Oppenheim e Schafer, *Processamento em tempo discreto de sinais*, 3. ed., São Paulo: Pearson, 2012 | Amostragem, quantização, mudança de taxa (decimação de 16 para 8 kHz), filtro passa-baixa FIR, DFT | 2, 4 | Koha IFPB (`q=nb:9788581431024`): "São Paulo: Pearson, 2012. Edição: 3. ed., xxi, 665 p."; Open Library OL40281137M registra 2013 | 9788581431024 |
| DCA0103 Análise de Sinais e Sistemas | Oppenheim e Willsky, *Sinais e sistemas*, 2. ed., São Paulo: Pearson, 2010 | Sistemas LIT, convolução, Fourier, teorema da amostragem (banda útil de 4 kHz no HFP de 8 kHz) | 2 | Koha IFPB, biblionumber 19311: "São Paulo: Pearson, 2010. Edição: 2. ed., xxii, 568 p." | 9788576055044 |
| ECT2207 Probabilidade e Estatística | Montgomery e Runger, *Estatística aplicada e probabilidade para engenheiros*, 5. ed., Rio de Janeiro: LTC, 2012 | Estatística descritiva (mediana, percentis/p90), intervalo de confiança para proporção, teste de hipótese, regressão linear | 4, 5 | Koha IFPB (`q=nb:9788521619024`): "Rio de Janeiro: LTC, c2012. 5. ed., xiv, 521 p."; Koha IFAP bib/726 (5. ed., 2013) | 9788521619024 |
| DCA3704 Sistemas Distribuídos | Tanenbaum e van Steen, *Sistemas distribuídos: princípios e paradigmas*, 2. ed., São Paulo: Pearson, 2007 | Arquitetura cliente-servidor, comunicação entre processos e por mensagens, tolerância a falhas, prazos | 3 | Koha IFPB (`q=nb:9788576051428`): "São Paulo: Pearson, c2008. 2007. Edição: 2. ed., 402 p."; CBL | 9788576051428 |
| DCA3603 Engenharia de Software | Valente, *Engenharia de Software Moderna*, Editora Independente, 2020 | Princípios de projeto, padrão Adaptador, arquitetura, testes de unidade e integração, DevOps e CI | 3 | https://engsoftmoderna.info/ ("Citar o livro?") e https://engsoftmoderna.info/bibtex.txt | 978-65-00-01950-6 (impresso); 978-65-00-00077-1 (e-book) |
| DCO1003 Redes de Computadores | Kurose e Ross, *Redes de computadores e a Internet: uma abordagem top-down*, 8. ed., Porto Alegre: Bookman, 2021 | Camada de aplicação (HTTP, WebSocket sobre TCP), transporte, enlace sem fio (Bluetooth) | 3 | Koha IFPB (`q=nb:9788582605585`): "São Paulo: Pearson; Porto Alegre: Bookman, 2021. 8. ed., 608 p."; CBL (Bookman, Porto Alegre, 2021, 608 p.) | 9788582605585 |
| IMD0036 Sistemas Operacionais | Silberschatz, Galvin e Gagne, *Fundamentos de sistemas operacionais*, 9. ed., Rio de Janeiro: LTC, 2019 (ver nota) | Processos e threads, condição de corrida, sincronização (fila do AudioTrack, corrotinas), E/S, virtualização | 3 | Koha IFPB, MARC biblionumber 30643 (catalogação BR-RjBN): "9. ed., Rio de Janeiro: LTC, 2019, xiv, 508 p." | 9788521629399 |
| DCA3703 Programação Paralela | Pacheco, *An introduction to parallel programming*, Boston: Morgan Kaufmann, 2011 | Avaliação de desempenho e escalabilidade, programas limitados por memória (ADR 11b: 22 ms por token na CPU) | 3, 5 | British Library https://eld.bl.uk/catalog/017593215 (Amsterdam; Boston: Morgan Kaufmann, ©2011); Elsevier https://www.elsevier.com/books/catalog/isbn/9780123742605; Open Library OL25421345M | 9780123742605 |
| DCA3604 Banco de Dados | Elmasri e Navathe, *Sistemas de banco de dados*, 7. ed., São Paulo: Pearson, 2018 | Modelo ER, modelo relacional, SQL (tabelas sessao, turno, julgamento) e índices | 3 | Koha IFPB (`q=nb:9788543025001`): "São Paulo: Pearson, 2018. 7. ed., 1126 p."; Open Library OL27962523M registra 2019 | 9788543025001 |
| DCA3702 AED II e DCA3503 AED I | Cormen, Leiserson, Rivest e Stein, *Algoritmos: teoria e prática*, 3. ed., Rio de Janeiro: Elsevier, 2012 | Análise assintótica, tabelas de dispersão, heaps e seleção top-k | 2, 3 | Koha IFPB (`q=nb:9788535236996`): "Rio de Janeiro: Elsevier, 2012. 3. ed., 926 p."; Koha IFAP (mesmo registro) | 9788535236996 |
| DCA3702 AED II e DCA3606 IA | Manning, Raghavan e Schütze, *Introduction to information retrieval*, New York: Cambridge University Press, 2008 | Índice invertido, tokenização e normalização, modelo probabilístico e BM25, avaliação top-k | 2, 3 | Open Library https://openlibrary.org/books/OL22550857M.json (Cambridge University Press, New York, 2008, 482 p.) | 9780521865715 |
| ECT2302 Metodologia Científica e Tecnológica | Marconi e Lakatos, *Fundamentos de metodologia científica*, 9. ed., São Paulo: Atlas, 2021 | Método hipotético-dedutivo, hipóteses e variáveis, pesquisa quantitativa (H1 a H6 registradas antes de medir) | 4 | CBL (Atlas, São Paulo, 2021, 376 p.); Koha IFPB (9. ed., Atlas, 2021, 354 p.); Koha IFAP (9. ed., São Paulo: Atlas, 2022) | 9788597026566 |
| ECT2401 Computação Numérica | Chapra e Canale, *Métodos numéricos para engenharia*, 7. ed., Porto Alegre: AMGH, 2016 | Mínimos quadrados (regressão do tempo até o primeiro token contra tokens novos), erros de arredondamento e ponto flutuante | 4, 5 | Koha IFPB (`q=nb:9788580555684`): "Porto Alegre: AMGH, 2016. 7. ed., xvii, 846 p."; CBL (AMGH) | 9788580555684 |
| ECT2307 e ECT2403 Física Experimental I e II | Vuolo, *Fundamentos da teoria de erros*, 2. ed., São Paulo: Blucher, 1996 | Incerteza de medida e forma de relatar cada número com intervalo | 4 | Koha IFAP (`q=nb:9788521200567`): "São Paulo: Blucher, 1996. 2. ed., 210 p."; CBL (Editora Edgard Blucher) | 9788521200567 |
| ECT2307 e ECT2403 Física Experimental I e II | JCGM 100:2008, *Evaluation of measurement data: Guide to the expression of uncertainty in measurement* (GUM), BIPM, 2008 | Incerteza padrão e incerteza expandida: a norma que a apostila de laboratório resume | 4 | https://www.bipm.org/en/committees/jc/jcgm/publications (DOI 10.59161/JCGM100-2008E) | não tem (norma) |
| DCA1202 Programação Avançada | Gamma, Helm, Johnson e Vlissides, *Padrões de projeto: soluções reutilizáveis de software orientado a objetos*, Porto Alegre: Bookman, 2000 | Padrão Adapter e programação para interfaces (portas EntradaDeVoz, SaidaDeVoz, ProvedorDeDominio) | 3 | Koha IFAP (`q=nb:9788573076103`): "Porto Alegre: Bookman, 2000, 346 p."; Koha IFPB (reimpressão 2008, 364 p.); CBL (Artmed/Bookman) | 9788573076103 |
| DCA1202 Programação Avançada (complemento, não é livro-texto) | Cockburn, *The Hexagonal (Ports & Adapters) Architecture*, HaT Technical Report 2005.02, 2005 | Origem do nome "portas e adaptadores" da arquitetura do app | 3 | https://alistair.cockburn.us/hexagonal-architecture/ ("HaT Technical Report 2005.02, Date: 2005-09-04") | não tem |

### Notas de verificação

- **Silberschatz.** A 9ª edição e o ISBN estão confirmados. O registro do IFPB foi catalogado pela Biblioteca Nacional e traz "2019", provavelmente uma reimpressão. Outras fontes dão anos diferentes: a Open Library traz 2021, e a primeira tiragem brasileira da 9ª edição costuma aparecer como 2015, mas isso **não foi verificado**. O ano deve ser conferido na ficha catalográfica do exemplar usado. O BibTeX abaixo usa 2019.
- **Montgomery e Runger.** A 6ª edição (ISBN 9788521632412) existe na CBL. Só o catálogo do IFAP dá ano e edição ("6.ed, 2018"), e esse catálogo errou o ano de outra obra (Russell, 3ª edição como "1995"). Por isso o BibTeX usa a 5ª edição, que tem dois registros concordantes. Se a 6ª estiver à mão, conferir a ficha dela antes de trocar.
- **Marconi e Lakatos.** O local diverge entre as fontes: o IFPB registra Rio de Janeiro (a Atlas pertence ao GEN), enquanto a CBL e o IFAP registram São Paulo. O BibTeX segue a CBL (São Paulo, 2021). A ordem dos nomes segue a folha de rosto: Marconi, Lakatos.
- **Oppenheim e Schafer.** O IFPB registra 2012 e a Open Library 2013. O BibTeX segue o registro MARC do IFPB.
- **Elmasri e Navathe.** O IFPB registra 2018 e a Open Library 2019. O BibTeX segue o IFPB.
- **Tanenbaum e van Steen.** O registro traz "c2008. 2007". O BibTeX usa 2007.
- **Russell e Norvig.** O IFPB registra 998 p. e a CBL 1080 p. Edição, local, editora e ano concordam.
- **Introduction to Information Retrieval.** O site oficial (nlp.stanford.edu/IR-book) não respondeu de dentro desta máquina. A verificação é a da Open Library. O PDF gratuito fica nesse site.
- **Sipser, *Introdução à teoria da computação*, Cengage Learning, São Paulo, ISBN 9788522104994.** A obra e a editora estão confirmadas (CBL e IFPB), mas o ano e a edição divergem: a Open Library traz 2005, o IFPB traz 2017 sem edição. Status: **não verificado**, ficou fora do BibTeX. Para tokenização e expressões regulares, o capítulo 2 do SLP3 (Jurafsky e Martin) cobre o que o Farol usa.
- **Cormen, 4. ed.** (GEN LTC, Rio de Janeiro, 2024, ISBN 9788595159907) existe na CBL, mas nenhum catálogo com ficha completa foi encontrado. O BibTeX usa a 3ª edição, que tem dois registros.

## 2. Disciplinas puladas e por quê

- **DCA3706 Sistemas Embarcados.** O que o Farol usa da disciplina é a ideia de computação na borda e a conversão AD do microfone. A conversão AD já está coberta por Oppenheim e Schafer (amostragem e quantização). Um livro de microcontroladores, como o de Marwedel, sustentaria pouco do trabalho. Para "borda", o que cabe é um artigo, por exemplo Shi et al. (2016), "Edge Computing: Vision and Challenges", IEEE Internet of Things Journal. Não é livro-texto e não foi verificado aqui.
- **DCA3801 Projeto Integrado.** É a disciplina da própria monografia. O apoio dela é o modelo abnTeX2 e as normas ABNT (NBR 14724 e NBR 6023), não um livro de conteúdo.
- **IMD1151 Ciências de Dados.** O pré-processamento de texto do Farol já cabe em Jurafsky e Martin (cap. 2) e em Manning et al. (cap. 2). Um livro de ciência de dados não acrescentaria nenhum conceito usado.
- **DCA3705 Autômatos e Linguagens Formais.** Sipser ficou sem edição verificada (ver nota acima). Jurafsky e Martin cobrem expressões regulares e tokenização, e os estados do diálogo são simples demais para pedir teoria de autômatos.
- **DCA3504 Otimização de Sistemas.** O limiar 0,275 foi escolhido por varredura de custo, o que não exige teoria de otimização. A referência certa já está na bibliografia: `elkan2001` (custo assimétrico).
- **ECT2106 CTS e ECT3308 CTS II.** Não há livro-texto canônico ligado a um conceito técnico do Farol. A discussão de segurança ao volante já se apoia em `nhtsa2013`, `strayer2015` e `strayer2019`.
- **ECT3517 Ciências e Tecnologias Aplicadas 3.** Mesmo motivo: a motivação (distração ao volante) já tem as referências próprias da bibliografia.

Nenhuma das 19 entradas novas duplica as 84 de `referencias.bib`. Não havia nenhum livro-texto lá; a única obra em formato de livro é `wohlin2012`. As que já existem e se relacionam com o tema continuam sendo a citação primária:

- BM25: `robertson2009`. Manning et al. entra como livro de base, não como substituto.
- Wilson: `brown2001`.
- McNemar: `fagerland2013`.
- Kappa: `landis1977` e `mchugh2012`.
- Custo assimétrico: `elkan2001`.

## 3. BibTeX (só entradas verificadas)

```bibtex
%% Livros-texto das disciplinas cursadas. Edicoes conferidas em 06/11/2026 no
%% catalogo Koha do IFPB (registro MARC), Koha do IFAP, agencia ISBN da CBL,
%% Open Library e paginas oficiais. Ver referencias-disciplinas.md.

@book{russell2022,
  author = {Russell, Stuart and Norvig, Peter},
  title = {Intelig{\^e}ncia artificial: uma abordagem moderna},
  edition = {4},
  address = {Rio de Janeiro},
  publisher = {GEN LTC},
  year = {2022},
  isbn = {9788595158870}
}

@misc{jurafsky2026,
  author = {Jurafsky, Daniel and Martin, James H.},
  title = {Speech and Language Processing: An Introduction to Natural Language Processing, Computational Linguistics, and Speech Recognition with Language Models},
  howpublished = {3. ed., rascunho de 19 ago. 2026},
  year = {2026},
  url = {https://web.stanford.edu/~jurafsky/slp3/},
  urlaccessdate = {6 nov. 2026}
}

@book{oppenheim2012,
  author = {Oppenheim, Alan V. and Schafer, Ronald W.},
  title = {Processamento em tempo discreto de sinais},
  edition = {3},
  address = {S{\~a}o Paulo},
  publisher = {Pearson},
  year = {2012},
  isbn = {9788581431024}
}

@book{oppenheim2010,
  author = {Oppenheim, Alan V. and Willsky, Alan S.},
  title = {Sinais e sistemas},
  edition = {2},
  address = {S{\~a}o Paulo},
  publisher = {Pearson},
  year = {2010},
  isbn = {9788576055044}
}

@book{montgomery2012,
  author = {Montgomery, Douglas C. and Runger, George C.},
  title = {Estat{\'i}stica aplicada e probabilidade para engenheiros},
  edition = {5},
  address = {Rio de Janeiro},
  publisher = {LTC},
  year = {2012},
  isbn = {9788521619024}
}

@book{tanenbaum2007,
  author = {Tanenbaum, Andrew S. and van Steen, Maarten},
  title = {Sistemas distribu{\'i}dos: princ{\'i}pios e paradigmas},
  edition = {2},
  address = {S{\~a}o Paulo},
  publisher = {Pearson},
  year = {2007},
  isbn = {9788576051428}
}

@book{valente2020,
  author = {Valente, Marco Tulio},
  title = {Engenharia de Software Moderna: Princ{\'i}pios e Pr{\'a}ticas para Desenvolvimento de Software com Produtividade},
  publisher = {Editora Independente},
  year = {2020},
  isbn = {9786500019506},
  url = {https://engsoftmoderna.info/},
  urlaccessdate = {6 nov. 2026}
}

@book{kurose2021,
  author = {Kurose, James F. and Ross, Keith W.},
  title = {Redes de computadores e a Internet: uma abordagem top-down},
  edition = {8},
  address = {Porto Alegre},
  publisher = {Bookman},
  year = {2021},
  isbn = {9788582605585}
}

@book{silberschatz2019,
  author = {Silberschatz, Abraham and Galvin, Peter Baer and Gagne, Greg},
  title = {Fundamentos de sistemas operacionais},
  edition = {9},
  address = {Rio de Janeiro},
  publisher = {LTC},
  year = {2019},
  isbn = {9788521629399}
}

@book{pacheco2011,
  author = {Pacheco, Peter S.},
  title = {An Introduction to Parallel Programming},
  address = {Boston},
  publisher = {Morgan Kaufmann},
  year = {2011},
  isbn = {9780123742605}
}

@book{elmasri2018,
  author = {Elmasri, Ramez and Navathe, Shamkant B.},
  title = {Sistemas de banco de dados},
  edition = {7},
  address = {S{\~a}o Paulo},
  publisher = {Pearson},
  year = {2018},
  isbn = {9788543025001}
}

@book{cormen2012,
  author = {Cormen, Thomas H. and Leiserson, Charles E. and Rivest, Ronald L. and Stein, Clifford},
  title = {Algoritmos: teoria e pr{\'a}tica},
  edition = {3},
  address = {Rio de Janeiro},
  publisher = {Elsevier},
  year = {2012},
  isbn = {9788535236996}
}

@book{manning2008,
  author = {Manning, Christopher D. and Raghavan, Prabhakar and Sch{\"u}tze, Hinrich},
  title = {Introduction to Information Retrieval},
  address = {New York},
  publisher = {Cambridge University Press},
  year = {2008},
  isbn = {9780521865715}
}

@book{marconi2021,
  author = {Marconi, Marina de Andrade and Lakatos, Eva Maria},
  title = {Fundamentos de metodologia cient{\'i}fica},
  edition = {9},
  address = {S{\~a}o Paulo},
  publisher = {Atlas},
  year = {2021},
  isbn = {9788597026566}
}

@book{chapra2016,
  author = {Chapra, Steven C. and Canale, Raymond P.},
  title = {M{\'e}todos num{\'e}ricos para engenharia},
  edition = {7},
  address = {Porto Alegre},
  publisher = {AMGH},
  year = {2016},
  isbn = {9788580555684}
}

@book{vuolo1996,
  author = {Vuolo, Jos{\'e} Henrique},
  title = {Fundamentos da teoria de erros},
  edition = {2},
  address = {S{\~a}o Paulo},
  publisher = {Blucher},
  year = {1996},
  isbn = {9788521200567}
}

@misc{jcgm2008,
  author = {{JOINT COMMITTEE FOR GUIDES IN METROLOGY}},
  title = {{JCGM} 100:2008: Evaluation of measurement data: Guide to the expression of uncertainty in measurement},
  howpublished = {S{\`e}vres: BIPM},
  year = {2008},
  doi = {10.59161/JCGM100-2008E},
  url = {https://www.bipm.org/en/committees/jc/jcgm/publications},
  urlaccessdate = {6 nov. 2026}
}

@book{gamma2000,
  author = {Gamma, Erich and Helm, Richard and Johnson, Ralph and Vlissides, John},
  title = {Padr{\~o}es de projeto: solu{\c c}{\~o}es reutiliz{\'a}veis de software orientado a objetos},
  address = {Porto Alegre},
  publisher = {Bookman},
  year = {2000},
  isbn = {9788573076103}
}

@misc{cockburn2005,
  author = {Cockburn, Alistair},
  title = {The Hexagonal ({Ports} \& {Adapters}) Architecture},
  howpublished = {HaT Technical Report 2005.02},
  year = {2005},
  url = {https://alistair.cockburn.us/hexagonal-architecture/},
  urlaccessdate = {6 nov. 2026}
}
```

Observações sobre o BibTeX:

- `valente2020` usa o ISBN da versão impressa. A cidade não aparece no site oficial, por isso o `address` ficou de fora em vez de ser inventado.
- `jcgm2008` registra "Sèvres: BIPM" porque é a sede do BIPM. O que a página confirma é a publicação pelo JCGM/BIPM e o DOI.
- Sem chaves repetidas: nenhuma das 19 chaves existe em `referencias.bib`.

## 4. Onde citar cada uma

Os números entre parênteses abaixo (testes, quedas, ms por token) vieram dos documentos do repositório e **não foram conferidos aqui**: antes de irem para o texto, cada um passa pela `docs/tabela-de-afirmacoes.md`. Já citadas no cap. 2 (06/11): `oppenheim2010`, `oppenheim2012`, `manning2008`, `jurafsky2026` e `montgomery2012`.

- **russell2022**: cap. 2, na abertura da seção de IA e modelos de linguagem, para definir aprendizado de máquina e generalização. Serve também para justificar a regra "só forma, nunca fatos" do ajuste fino como cuidado contra overfitting.
- **jurafsky2026**: cap. 2, ao apresentar modelos de linguagem, transformers e recuperar-antes-de-gerar (RAG), com embeddings e similaridade do cosseno. Serve também no ponto em que se descrevem a tokenização e a normalização da consulta.
- **oppenheim2012**: cap. 2, ao definir amostragem, quantização em 16 bits e mudança de taxa. Serve também no cap. 4, ao descrever a degradação em `banda-asr.mjs`: decimação de 16 para 8 kHz com filtro passa-baixa antes de descartar amostras.
- **oppenheim2010**: cap. 2, ao enunciar o teorema da amostragem e o limite de Nyquist que deixa no máximo 4 kHz de banda útil no HFP de 8 kHz, contra 22,05 ou 24 kHz no A2DP.
- **montgomery2012**: cap. 4, ao justificar mediana e p90 de latência no lugar da média (distribuição assimétrica) e ao introduzir intervalo de confiança e teste de hipótese. A fórmula de Wilson continua citada por `brown2001`.
- **tanenbaum2007**: cap. 3, ao descrever a arquitetura cliente-servidor com o telefone na borda, a troca de mensagens do protocolo v1 por WebSocket e a tolerância a falha do provedor (prazos de silêncio de 10 s e 60 s).
- **valente2020**: cap. 3, ao apresentar portas e adaptadores, o registro de decisões (ADRs) e a pirâmide de testes (589 testes). Serve também na discussão de CI, apoiada no capítulo de DevOps.
- **kurose2021**: cap. 3, na seção do protocolo: HTTP e WebSocket sobre TCP, `adb reverse` e acesso só por loopback. Também no ponto em que se descreve o enlace Bluetooth e a exclusividade entre HFP e A2DP (ADR 3).
- **silberschatz2019**: cap. 3, ao explicar a condição de corrida no AudioTrack corrigida em 826c2a0 (de 6/12 quedas para 0/45) e a sincronização da fila de voz.
- **pacheco2011**: cap. 3 e cap. 5, na ADR 11b, ao caracterizar a decodificação do LLM local como limitada por memória e ao medir desempenho e escalabilidade (22 ms por token novo na CPU i5 contra a nuvem com GPU).
- **elmasri2018**: cap. 3, no parágrafo do modelo de dados, junto do diagrama ER das tabelas sessao, turno e julgamento e do índice por sessão e seq.
- **cormen2012**: cap. 2, na menção curta à análise assintótica do índice invertido sobre tabelas de dispersão e à seleção top-k.
- **manning2008**: cap. 2, ao definir índice invertido, frequência de termo e modelo probabilístico de relevância antes do BM25 (a fórmula continua em `robertson2009`). Serve também no cap. 4, ao definir as métricas de recuperação top-k.
- **marconi2021**: cap. 4, na abertura da metodologia, ao classificar a pesquisa como quantitativa e hipotético-dedutiva, com hipóteses H1 a H6 registradas antes da medição.
- **chapra2016**: cap. 5, ao ajustar por mínimos quadrados a reta do tempo até o primeiro token contra tokens novos (22,0 ms por token e custo fixo de 0,17 s).
- **vuolo1996**: cap. 4, ao fixar a convenção de relatar cada medida com sua incerteza ou intervalo, nunca o número sozinho.
- **jcgm2008**: cap. 4, junto de `vuolo1996`, como norma internacional da expressão de incerteza (incerteza padrão e expandida).
- **gamma2000**: cap. 3, ao descrever as interfaces EntradaDeVoz, SaidaDeVoz e ProvedorDeDominio como aplicação do padrão Adapter e do princípio "programe para uma interface".
- **cockburn2005**: cap. 3, na mesma seção, para dar a origem do termo "portas e adaptadores" (arquitetura hexagonal).
