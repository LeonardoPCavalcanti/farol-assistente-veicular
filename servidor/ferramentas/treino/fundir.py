"""Funde o adaptador LoRA no modelo base e grava em safetensors, para o
convert_hf_to_gguf.py do llama.cpp. Sem --adaptador grava o base como esta
(braco L0, mesma exportacao do L1).

  python fundir.py --saida D:/Dev/farol-treino/fundido [--adaptador D:/Dev/farol-treino/adaptador]
"""
import argparse

import torch
from transformers import AutoModelForCausalLM, AutoTokenizer

p = argparse.ArgumentParser()
p.add_argument("--base", default="Qwen/Qwen2.5-1.5B-Instruct")
p.add_argument("--adaptador")
p.add_argument("--saida", required=True)
a = p.parse_args()
modelo = AutoModelForCausalLM.from_pretrained(a.base, torch_dtype=torch.float16, low_cpu_mem_usage=True)
if a.adaptador:
    from peft import PeftModel
    modelo = PeftModel.from_pretrained(modelo, a.adaptador).merge_and_unload()
modelo.save_pretrained(a.saida, safe_serialization=True)
AutoTokenizer.from_pretrained(a.base).save_pretrained(a.saida)
print("gravado em", a.saida)
