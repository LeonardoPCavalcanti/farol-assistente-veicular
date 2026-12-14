#!/usr/bin/env python3
"""
Servidor de embeddings local, compativel com a API da OpenAI.

Existe para o projeto rodar offline e de graca: o servidor Node fala /v1/embeddings
e nao sabe nem precisa saber se do outro lado esta a OpenAI, o Ollama ou isto aqui.

Modelo: intfloat/multilingual-e5-small, exportado em ONNX e quantizado em int8.
118 MB. Foi o modelo com que a comparacao de 22/10 foi medida.

    pip install onnxruntime tokenizers numpy
    python assistente-veicular-embeddings-local.py

    # no servidor Node:
    EMB_PROVEDOR=local EMB_BASE=http://localhost:8099/v1 npm run embutir

Baixe os dois arquivos do modelo uma vez:
    https://huggingface.co/intfloat/multilingual-e5-small/resolve/main/onnx/model_qint8_avx512_vnni.onnx
    https://huggingface.co/intfloat/multilingual-e5-small/resolve/main/onnx/tokenizer.json
e deixe-os ao lado deste arquivo como model_q8.onnx e tokenizer.json.
"""

import json
import os
from http.server import BaseHTTPRequestHandler, HTTPServer

import numpy as np
import onnxruntime as ort
from tokenizers import Tokenizer

AQUI = os.path.dirname(os.path.abspath(__file__))
MODELO = os.environ.get("MODELO_ONNX", os.path.join(AQUI, "model_q8.onnx"))
TOKENIZADOR = os.environ.get("TOKENIZADOR", os.path.join(AQUI, "tokenizer.json"))
PORTA = int(os.environ.get("PORTA", "8099"))

tok = Tokenizer.from_file(TOKENIZADOR)
tok.enable_truncation(max_length=512)
sessao = ort.InferenceSession(MODELO, providers=["CPUExecutionProvider"])
USA_TIPO = any(e.name == "token_type_ids" for e in sessao.get_inputs())
DIM = sessao.get_outputs()[0].shape[-1]


def embutir(textos, lote=16):
    """Mean pooling mascarado, que e o que a familia e5 espera. Depois normaliza."""
    saida = []
    for i in range(0, len(textos), lote):
        encs = [tok.encode(t) for t in textos[i : i + lote]]
        larg = max(len(e.ids) for e in encs)
        ids = np.array([e.ids + [1] * (larg - len(e.ids)) for e in encs], dtype=np.int64)
        att = np.array(
            [e.attention_mask + [0] * (larg - len(e.attention_mask)) for e in encs],
            dtype=np.int64,
        )
        entrada = {"input_ids": ids, "attention_mask": att}
        if USA_TIPO:
            entrada["token_type_ids"] = np.zeros_like(ids)
        bruto = sessao.run(None, entrada)[0]
        mascara = att[..., None].astype(np.float32)
        v = (bruto * mascara).sum(1) / np.maximum(mascara.sum(1), 1e-9)
        saida.append(v / np.maximum(np.linalg.norm(v, axis=1, keepdims=True), 1e-9))
    return np.vstack(saida)


class Handler(BaseHTTPRequestHandler):
    def _json(self, dados, status=200):
        corpo = json.dumps(dados).encode("utf-8")
        self.send_response(status)
        self.send_header("content-type", "application/json; charset=utf-8")
        self.send_header("content-length", str(len(corpo)))
        self.end_headers()
        self.wfile.write(corpo)

    def do_GET(self):
        if self.path.rstrip("/") in ("/v1/models", "/models"):
            return self._json({"object": "list", "data": [
                {"id": "multilingual-e5-small", "object": "model", "owned_by": "local"}]})
        self._json({"erro": "rota desconhecida"}, 404)

    def do_POST(self):
        if self.path.rstrip("/") not in ("/v1/embeddings", "/embeddings"):
            return self._json({"erro": "rota desconhecida"}, 404)
        n = int(self.headers.get("content-length", 0))
        if n > 20_000_000:
            return self._json({"erro": "corpo grande demais"}, 413)
        try:
            corpo = json.loads(self.rfile.read(n) or b"{}")
        except json.JSONDecodeError:
            return self._json({"erro": "json invalido"}, 400)

        entrada = corpo.get("input", [])
        if isinstance(entrada, str):
            entrada = [entrada]
        if not entrada:
            return self._json({"erro": "input vazio"}, 400)

        vetores = embutir([str(t) for t in entrada])
        self._json({
            "object": "list",
            "model": corpo.get("model", "multilingual-e5-small"),
            "data": [
                {"object": "embedding", "index": i, "embedding": [round(float(x), 6) for x in v]}
                for i, v in enumerate(vetores)
            ],
            "usage": {"prompt_tokens": 0, "total_tokens": 0},
        })

    def log_message(self, *a):
        pass


if __name__ == "__main__":
    print(f"embeddings locais em http://localhost:{PORTA}/v1  (dim {DIM})")
    HTTPServer(("127.0.0.1", PORTA), Handler).serve_forever()
