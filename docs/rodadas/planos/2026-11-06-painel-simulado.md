# Painel simulado: identificar a luz acesa por imagem, sem carro

Escrito em 06/11/2026, antes de qualquer código da medida.

## Por que

Desde 06/11 não há carro disponível, e não haverá. A trilha D do kanban (foto
do painel pelos óculos, D1 a D4) pressupunha o Polo e a câmera dos óculos. O que
dá para medir sem os dois é a metade que decide a qualidade: **dada uma imagem
de painel com luz acesa, o sistema acerta qual símbolo é?** A captura (D1, D2)
fica para quando os óculos estiverem no circuito; a identificação (D3) se mede
agora, sobre painéis simulados.

A regra de segurança do D3 continua: o modelo só aponta o símbolo; o que se fala
sai da tabela do manual (`dados/simbolos.json`, `dados/orientacao.json`).

## O que se gera

Painéis sintéticos, 960 x 400, com fundo de instrumento combinado (dois
mostradores apagados, display central) e uma luz acesa tirada dos 35 recortes
do manual (`dados/simbolos/sim-*.png`). Sete condições, uma imagem por símbolo
em cada, semente fixa (245 imagens):

| Condição | O que muda |
|---|---|
| `noite` | fundo escuro, brilho em volta do glifo |
| `dia` | fundo levantado, contraste e saturação menores, reflexo em faixa |
| `desfoque` | `noite` com desfoque gaussiano (raio 3) |
| `pequena` | `noite` com o glifo a 22 px de altura |
| `inclinada` | `noite` girada de 6 a 10 graus, com perspectiva leve |
| `jpeg` | `dia` comprimido a qualidade 30 |
| `multipla` | `noite` com 2 ou 3 luzes acesas; acerto é o conjunto exato |

As imagens não entram no git: o gerador e a semente as refazem
(`ferramentas/painel/gerar.py`, Pillow e numpy fixados em
`ferramentas/requirements-painel.txt`).

## Os dois braços

- **B1, molde (determinístico, offline).** Acha as regiões acesas pelo contraste
  local, recorta e compara forma e cor com os 35 recortes, nas mesmas três
  inclinações (-8, 0, 8 graus). Limiar de luz acesa e tamanho mínimo fixados
  antes de rodar, sem varrer no conjunto: contraste 55 em 255, área 30 px.
- **B2, visão na nuvem.** `qwen/qwen3.8-27b` na Groq (o único modelo da chave que
  aceita imagem em 06/11), com o painel e a folha numerada dos 35 recortes na
  mesma mensagem, pedindo só os números acesos em JSON.

## Métricas

Por condição e no total: acerto do símbolo (top-1; conjunto exato na
`multipla`) com intervalo de Wilson; **confusão perigosa**, a resposta que troca
um símbolo de "não prosseguir" por um que não é; recusa (nenhuma região, ou
`[]`); latência por imagem. Para B1, a curva cobertura contra acerto pela
pontuação, em vez de escolher limiar.

## Previsões, antes da medida

- **P1.** B1 passa de 90% em `noite` e `dia`, porque o glifo do painel é o
  mesmo do molde. Isso é otimista por construção e vai dito no texto.
- **P2.** B1 cai abaixo de 70% em `pequena` e em `desfoque`, onde a forma em
  32 x 32 deixa de separar glifos parecidos.
- **P3.** B2 fica abaixo de B1 nas condições nítidas e cai menos que ele em
  `pequena` e `desfoque`.
- **P4.** Os erros de B2 se concentram em glifos de mesma cor e contorno
  parecido (os dois de freio, 2 e 3, ambos vermelhos e circulares) e nos de
  contorno igual e cor diferente que só a cor separa (os triângulos 1 e 11).
- **P5.** B1 leva menos de 200 ms por imagem nesta CPU; B2 mais de 1 s.

## Ameaças, declaradas antes

- **Circularidade do molde.** B1 compara o painel com os mesmos recortes que o
  geraram; as distorções reduzem, não eliminam, a vantagem. Número de B1 é teto,
  não medida de campo.
- **Painel sintético não é painel real.** Sem foto do Polo, reflexo, ângulo e
  sujeira são aproximações. Entra como ameaça junto da E6.
- **Recortes do manual, não da lâmpada.** O glifo impresso pode diferir do
  aceso (já anotado na pendência de aparência).

## Como rodar

```bash
cd servidor
python -m venv ferramentas/.venv-painel
ferramentas/.venv-painel/Scripts/python -m pip install -r ferramentas/requirements-painel.txt
npm run painel                 # gera, roda B1 e B2, grava o registro
npm run painel -- --sem-nuvem  # so B1
```

## Adendo, antes da medida (06/11)

A conferência do próprio B1 (`molde.py --conferir`, cada recorte limpo tem de
se achar) deu 33/35. Os dois que falham são o 26 (indicadores de direção) e o
27 (luzes de frenagem de emergência), que **têm o mesmo glifo**: duas setas
verdes. O manual os separa pelo contexto, não pela forma. Duas consequências,
registradas antes de rodar:

- Nenhum braço pode separar 26 de 27 pela imagem; acerto nos dois é no máximo
  sorte. O total é reportado também sem eles (33 símbolos).
- O B1 lê as duas setas como duas luzes, porque a distância entre elas passa da
  dilatação de 4 px. Não vou aumentar a dilatação nem criar caso especial: isso
  seria ajustar o instrumento a este conjunto. Fica como limitação do B1.

## Adendo de 26 e 27/11: o braço B2 não fecha na conta gratuita

O B1 foi refeito em 26/11 com o mesmo resultado de 06/11 (200/245, linhas 2593
a 2604 do registro). O B2 foi tentado duas vezes. Na primeira, a tarefa foi
encerrada aos 10 minutos por limite de tempo de quem a disparou, com 20
imagens feitas. Na segunda, não saiu de zero: a API devolve 429 por tokens por
dia (TPD), "Limit 200000, Used 197761, Requested 4170". Cada consulta manda o
painel e a folha do catálogo e custa cerca de 4.170 tokens, então o limite
diário comporta por volta de 48 imagens, e as 245 pediriam mais de cinco dias.
O comentário do código falava em 1.600 tokens por painel; a medida da API é
4.170.

Consequência: as previsões P3, P4 e a parte de B2 da P5 ficam sem medida. O
texto do TCC relata só o molde e declara a comparação como não concluída.
Caminhos para fechar depois: rodar uma condição por dia (35 imagens), reduzir
a folha do catálogo, ou usar um modelo de visão local.
