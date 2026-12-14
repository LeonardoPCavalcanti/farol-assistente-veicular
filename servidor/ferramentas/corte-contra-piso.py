# Corte contra piso de atendimento, no dev, sem LLM (29/10/2026).
#   python ferramentas/corte-contra-piso.py
#
# Em vez de derivar o limiar do custo (w), varre o limiar e mostra quantas
# perguntas de manual cada corte responde, quantas com a pagina certa no
# primeiro trecho e quantas fora de escopo ele deixa passar. Alvo objetivo, o
# mesmo da calibracao: a pagina do primeiro trecho esta entre as canonicas.
# Le a entrada ja registrada da calibracao (busca lexical com vocabulario),
# entao nao recalcula nada e nao toca a reserva. Mede tambem se a confianca
# acompanha o numero de termos de conteudo da pergunta.
import json, csv, statistics as st
d = json.load(open('dados/calibracao/entrada-2026-10-28-020752.json', encoding='utf8'))
gab = {r['id']: r for r in csv.DictReader(open('dados/gabarito.csv', encoding='utf8'))}
L = d['limpo']
man = [x for x in L if gab[x['id']]['dominio_esperado'] == 'manual' and gab[x['id']]['fora_de_escopo'] != 'sim']
fora = [x for x in L if gab[x['id']]['fora_de_escopo'] == 'sim']
print('n manual', len(man), 'certas', sum(x['y'] for x in man), 'fora', len(fora))
h = lambda xs: sorted(round(x['heuristica'], 3) for x in xs)
print('conf. manual pagina certa ', h([x for x in man if x['y']]))
print('conf. manual pagina errada', h([x for x in man if not x['y']]))
print('conf. fora de escopo      ', h(fora))
print('mediana certa', round(st.median(x['heuristica'] for x in man if x['y']), 3),
      'errada+fora', round(st.median(x['heuristica'] for x in L if not x['y']), 3))
print('\nlimiar  resp_manual  com_pag_certa  com_pag_errada  fora_respondidas')
for t in [0.10,0.12,0.14,0.15,0.16,0.17,0.18,0.20,0.22,0.25,0.275,0.30]:
    a = [x for x in man if x['heuristica'] >= t]
    print(f"{t:6.3f}  {len(a):5d}/{len(man)}  {sum(x['y'] for x in a):8d}  {len(a)-sum(x['y'] for x in a):10d}  {sum(x['heuristica']>=t for x in fora):10d}/{len(fora)}")
# correlacao com termos
def pear(a, b):
    ma, mb = st.mean(a), st.mean(b)
    return sum((x-ma)*(y-mb) for x, y in zip(a, b)) / (sum((x-ma)**2 for x in a)*sum((y-mb)**2 for y in b))**.5
for nome, grupo in [('manual', man), ('manual certas', [x for x in man if x['y']]), ('todas', L)]:
    t = [x['termos'] for x in grupo]; c = [x['heuristica'] for x in grupo]
    print(nome, 'n', len(grupo), 'r(termos, conf) =', round(pear(t, c), 3))
from collections import defaultdict
g = defaultdict(list)
for x in man: g[x['termos']].append(x)
for k in sorted(g): print('termos', k, 'n', len(g[k]), 'conf media', round(st.mean(x['heuristica'] for x in g[k]),3), 'certas', sum(x['y'] for x in g[k]))
