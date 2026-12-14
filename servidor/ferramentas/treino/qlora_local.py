"""QLoRA local do modelo de bordo (docs/rodadas/planos/2026-11-27-modelo-local-ajustado.md).

  python qlora_local.py --dados D:/Dev/farol-treino/dados --saida D:/Dev/farol-treino/adaptador

Le treino.jsonl e validacao.jsonl (conversas system/user/assistant, montadas por
ferramentas/complementar-treino.mjs --montar). A perda so conta na resposta do
assistente. Exemplo que nao cabe no contexto e recusado e contado em
recusados.json. Grava o adaptador e registro.json com a perda de treino e de
validacao por epoca, o tempo e o pico de memoria da GPU.
"""
import argparse, json, math, os, statistics, time

import torch
from peft import LoraConfig, get_peft_model, prepare_model_for_kbit_training
from transformers import AutoModelForCausalLM, AutoTokenizer, BitsAndBytesConfig

p = argparse.ArgumentParser()
p.add_argument("--base", default="Qwen/Qwen2.5-1.5B-Instruct")
p.add_argument("--dados", required=True)
p.add_argument("--saida", required=True)
p.add_argument("--ctx", type=int, default=2048)
p.add_argument("--epocas", type=int, default=2)
p.add_argument("--taxa", type=float, default=2e-4)
p.add_argument("--rank", type=int, default=16)
p.add_argument("--alpha", type=int, default=16)
p.add_argument("--acumular", type=int, default=8)
p.add_argument("--max-passos", type=int, default=0, help="so para o teste de fumaca")
p.add_argument("--semente", type=int, default=20261127)
a = p.parse_args()
torch.manual_seed(a.semente)
os.makedirs(a.saida, exist_ok=True)

tok = AutoTokenizer.from_pretrained(a.base)
FIM = "<|im_end|>\n"


def ler(nome):
    with open(os.path.join(a.dados, nome), encoding="utf-8") as f:
        return [json.loads(l) for l in f if l.strip()]


def preparar(exemplos, nome):
    prontos, recusados = [], []
    for ex in exemplos:
        m = ex["messages"]
        texto = tok.apply_chat_template(m[:-1], tokenize=False, add_generation_prompt=True)
        prefixo = tok(texto, add_special_tokens=False)["input_ids"]
        resposta = tok(m[-1]["content"] + FIM, add_special_tokens=False)["input_ids"]
        ids = prefixo + resposta
        if len(ids) > a.ctx:
            recusados.append({"tokens": len(ids), "pergunta": m[1]["content"].rsplit("Pergunta: ", 1)[-1][:200]})
            continue
        prontos.append((ids, [-100] * len(prefixo) + resposta))
    tam = [len(i) for i, _ in prontos]
    print(f"{nome}: {len(prontos)} cabem, {len(recusados)} recusados por tamanho; tokens mediana {statistics.median(tam):.0f}, maior {max(tam)}")
    return prontos, recusados


treino, rec_t = preparar(ler("treino.jsonl"), "treino")
valid, rec_v = preparar(ler("validacao.jsonl"), "validacao")
with open(os.path.join(a.saida, "recusados.json"), "w", encoding="utf-8") as f:
    todos = rec_t + rec_v
    json.dump({"contexto": a.ctx, "recusados": len(todos),
               "mediana": statistics.median([r["tokens"] for r in todos]) if todos else None,
               "maior": max([r["tokens"] for r in todos]) if todos else None, "itens": todos}, f, ensure_ascii=False, indent=1)

modelo = AutoModelForCausalLM.from_pretrained(
    a.base, device_map={"": 0},
    quantization_config=BitsAndBytesConfig(load_in_4bit=True, bnb_4bit_quant_type="nf4", bnb_4bit_use_double_quant=True,
                                           # Precisao simples de proposito. A GTX 1650 nao acelera meia precisao: uma
                                           # passada de 1.400 tokens levou 11,4 s em float16 e 2,1 s em float32, medido
                                           # nesta maquina antes do treino.
                                           bnb_4bit_compute_dtype=torch.float32))
modelo = prepare_model_for_kbit_training(modelo, use_gradient_checkpointing=True)
modelo = get_peft_model(modelo, LoraConfig(
    r=a.rank, lora_alpha=a.alpha, lora_dropout=0.05, bias="none", task_type="CAUSAL_LM",
    target_modules=["q_proj", "k_proj", "v_proj", "o_proj", "gate_proj", "up_proj", "down_proj"]))
modelo.config.use_cache = False
treinaveis = [x for x in modelo.parameters() if x.requires_grad]
print(f"parametros treinaveis: {sum(x.numel() for x in treinaveis):,}")

passos_total = math.ceil(len(treino) * a.epocas / a.acumular)
otim = torch.optim.AdamW(treinaveis, lr=a.taxa, weight_decay=0.0)
aquec = max(1, int(0.05 * passos_total))
agenda = torch.optim.lr_scheduler.LambdaLR(
    otim, lambda s: (s + 1) / aquec if s < aquec else max(0.0, (passos_total - s) / max(1, passos_total - aquec)))


nucleo = modelo.base_model.model.model
cabeca = modelo.base_model.model.lm_head


def perda_de(ids, rotulos):
    # A cabeca de vocabulario so roda nas posicoes da resposta. Pelo caminho
    # padrao (labels=...) os logits de 1.800 posicoes por 151 mil palavras
    # passam de 1 GB em precisao simples e nao cabem nos 4 GB junto do modelo:
    # a primeira tentativa encheu a memoria e ficou mais de 5 min sem terminar
    # as 23 passadas de validacao.
    inicio = rotulos.index(next(r for r in rotulos if r != -100))
    x = torch.tensor([ids], device="cuda")
    y = torch.tensor(rotulos[inicio:], device="cuda")
    h = nucleo(input_ids=x).last_hidden_state[0, inicio - 1:-1]
    return torch.nn.functional.cross_entropy(cabeca(h).float(), y)


def validar():
    modelo.eval()
    with torch.no_grad():
        v = [perda_de(i, r).item() for i, r in valid]
    modelo.train()
    return sum(v) / len(v)


registro = {"base": a.base, "ctx": a.ctx, "epocas": a.epocas, "taxa": a.taxa, "rank": a.rank, "alpha": a.alpha,
            "acumular": a.acumular, "treino": len(treino), "validacao": len(valid),
            "recusados_por_tamanho": len(rec_t) + len(rec_v), "validacao_antes": None, "epocas_medidas": [],
            "gpu": torch.cuda.get_device_name(0)}
torch.cuda.reset_peak_memory_stats()
t0 = time.time()
registro["validacao_antes"] = validar()
print(f"validacao antes do treino: {registro['validacao_antes']:.4f} ({time.time() - t0:.0f} s)", flush=True)
modelo.train()
gerador = torch.Generator().manual_seed(a.semente)
feitos = 0
for epoca in range(a.epocas):
    ordem = torch.randperm(len(treino), generator=gerador).tolist()
    soma, n = 0.0, 0
    otim.zero_grad(set_to_none=True)
    for k, i in enumerate(ordem):
        perda = perda_de(*treino[i])
        if not torch.isfinite(perda):
            raise SystemExit(f"perda nao finita no exemplo {i} da epoca {epoca + 1}")
        (perda / a.acumular).backward()
        soma += perda.item()
        n += 1
        if (k + 1) % a.acumular == 0 or k + 1 == len(ordem):
            torch.nn.utils.clip_grad_norm_(treinaveis, 1.0)
            otim.step()
            agenda.step()
            otim.zero_grad(set_to_none=True)
            feitos += 1
            if feitos % 5 == 0 or feitos == 1:
                print(f"epoca {epoca + 1} passo {feitos}/{passos_total} perda media {soma / n:.4f} {time.time() - t0:.0f} s "
                      f"pico {torch.cuda.max_memory_allocated() / 2**20:.0f} MiB", flush=True)
            if a.max_passos and feitos >= a.max_passos:
                break
    val = validar()
    registro["epocas_medidas"].append({"epoca": epoca + 1, "perda_treino": soma / n, "perda_validacao": val})
    print(f"epoca {epoca + 1}: treino {soma / n:.4f}, validacao {val:.4f}", flush=True)
    if a.max_passos and feitos >= a.max_passos:
        break
registro["segundos"] = round(time.time() - t0)
registro["pico_gpu_mib"] = round(torch.cuda.max_memory_allocated() / 2**20)
modelo.save_pretrained(a.saida)
tok.save_pretrained(a.saida)
with open(os.path.join(a.saida, "registro.json"), "w", encoding="utf-8") as f:
    json.dump(registro, f, ensure_ascii=False, indent=1)
print(json.dumps(registro, ensure_ascii=False))
