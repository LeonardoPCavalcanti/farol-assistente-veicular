# Gera dados/dicionario-pt.txt.gz, a lista de palavras do portugues que a
# correcao de reconhecimento de voz usa para saber o que NAO e palavra
# (src/busca/correcaoAsr.js, ADR 12).
#   python -m pip download pyspellchecker==0.8.1 --no-deps -d <pasta>
#   python ferramentas/gerar-dicionario.py <pasta>/pyspellchecker-0.8.1-py3-none-any.whl
#
# Fonte: o pt.json.gz do pyspellchecker 0.8.1 (MIT), que vem das listas de
# frequencia do OpenSubtitles de Hermit Dave (FrequencyWords, CC BY-SA 4.0).
# Fala de legenda e mais perto do motorista que texto escrito. Sai sem
# frequencia e sem acento, do jeito que tokenizar (src/busca/lexical.js)
# deixa a palavra, uma por linha, em ordem.
import gzip, json, re, sys, unicodedata, zipfile
from pathlib import Path

roda = zipfile.ZipFile(sys.argv[1])
nome = next(n for n in roda.namelist() if n.endswith("resources/pt.json.gz"))
freq = json.loads(gzip.decompress(roda.read(nome)))

def sem_acento(p):
    return "".join(c for c in unicodedata.normalize("NFD", p.lower()) if unicodedata.category(c) != "Mn")

palavras = sorted({sem_acento(p) for p in freq if re.fullmatch(r"[a-z]+", sem_acento(p))})
saida = Path(__file__).resolve().parent.parent / "dados" / "dicionario-pt.txt.gz"
saida.write_bytes(gzip.compress(("\n".join(palavras) + "\n").encode("ascii"), mtime=0))
print(len(palavras), "palavras em", saida)
