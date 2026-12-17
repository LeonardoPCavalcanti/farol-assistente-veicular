// Porta de LLM. OpenAI, Groq e Ollama falam a mesma API, entao uma
// implementacao serve a todos: trocar de provedor e trocar base e modelo.
//
// Streaming e obrigatorio: sintetizar a fala desde o primeiro token, em vez de
// esperar a resposta inteira, costuma poupar mais de um segundo de TTFA.

import { config } from "../config.js";

// Amostragem da resposta falada. Exportada porque o congelador grava estes
// valores junto das respostas: acima de zero, cada resposta e um sorteio.
// LLM_TEMPERATURA=0 serve para comparar rodadas que so diferem na busca.
const temperaturaDoAmbiente = process.env.LLM_TEMPERATURA === undefined ? 0.2 : Number(process.env.LLM_TEMPERATURA);
if (!(Number.isFinite(temperaturaDoAmbiente) && temperaturaDoAmbiente >= 0 && temperaturaDoAmbiente <= 2)) {
  throw new Error(`LLM_TEMPERATURA invalida: ${process.env.LLM_TEMPERATURA} (de 0 a 2)`);
}
export const AMOSTRAGEM_RESPOSTA = Object.freeze({ temperatura: temperaturaDoAmbiente, maxTokens: 400 });

export function criarLLM(nomeProvedor = config.llm.provedor, { modelo, raciocinio } = {}) {
  const base = config.llm[nomeProvedor];
  // `modelo` vale so para esta instancia: a config global nao e tocada, para a
  // medicao comparar modelos sem mexer no que o servidor usa.
  const p = base && modelo ? { ...base, modelo } : base;
  if (!p) throw new Error(`provedor de LLM desconhecido: ${nomeProvedor}`);
  // Raciocinio: a opcao manda. Com `modelo` trocado e sem opcao, nenhum, porque
  // o reasoning_effort da config vale para o modelo da config (alguns recusam
  // o campo). Vazio na config desliga.
  const efetivo = raciocinio ?? (modelo ? undefined : base?.raciocinio);
  const esforco = typeof efetivo === "string" && efetivo ? efetivo : null;
  // Provedor local nao usa chave: o modelo roda na propria maquina.
  if (!p.local && !p.chave) {
    throw new Error(
      `falta a chave do provedor ${nomeProvedor}. ` +
      `Defina ${nomeProvedor === "groq" ? "GROQ_API_KEY" : "OPENAI_API_KEY"} no ambiente (variavel de ambiente ou node --env-file=.env)`
    );
  }

  // Um so caminho HTTP para o fluxo e para a resposta inteira, para o erro
  // (status e esperarMs) sair igual dos dois.
  //
  // Prazo de silencio: armado no pedido e rearmado a cada pedaco do fluxo.
  // Vencido, cancela o pedido por um sinal proprio, e o turno trata como falha
  // (fala o erro), nao como interrupcao do motorista. 60 s no provedor local,
  // porque a leitura do prompt no notebook chega a 26 s.
  const prazoMs = Number(process.env.LLM_PRAZO_MS) > 0 ? Number(process.env.LLM_PRAZO_MS) : (p.local ? 60000 : 10000);
  function vigia(sinal) {
    const ctl = new AbortController();
    let t = null;
    const rearmar = () => { clearTimeout(t); t = setTimeout(() => ctl.abort(), prazoMs); };
    const desarmar = () => clearTimeout(t);
    const traduzir = (e) => (ctl.signal.aborted && !sinal?.aborted)
      ? Object.assign(new Error(`${nomeProvedor} sem resposta em ${prazoMs} ms`), { prazo: true })
      : e;
    rearmar();
    return { sinal: sinal ? AbortSignal.any([sinal, ctl.signal]) : ctl.signal, rearmar, desarmar, traduzir };
  }

  async function pedir(corpo, sinal, v = vigia(sinal)) {
    let r;
    try {
      r = await fetch(`${p.base}/chat/completions`, {
      method: "POST",
      signal: v.sinal,
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${p.chave}`,
      },
      body: JSON.stringify(corpo),
    });
    } catch (e) {
      v.desarmar();
      throw v.traduzir(e);
    }
    if (!r.ok) {
      v.desarmar();
      const erro = new Error(`${nomeProvedor} ${r.status}: ${await r.text()}`);
      // O chamador decide se tenta de novo e quanto espera (429 da Groq traz
      // retry-after em segundos).
      const espera = r.headers?.get?.("retry-after");
      const seg = espera == null || espera === "" ? NaN : Number(espera);
      erro.status = r.status;
      erro.esperarMs = Number.isFinite(seg) && seg >= 0 ? seg * 1000 : null;
      throw erro;
    }
    return r;
  }

  return {
    nome: nomeProvedor,
    modelo: p.modelo,
    local: !!p.local,
    raciocinio: esforco,

    /**
     * A resposta inteira de uma vez, sem streaming. Usada pelos juizes de
     * ferramentas/prejulgar.mjs, que devolvem um JSON so valido inteiro. `json`
     * pede response_format json_object; quem chama valida a saida mesmo assim.
     * @returns {Promise<{texto: string, uso: {prompt_tokens:number, completion_tokens:number}|null}>}
     */
    async completar(mensagens, { temperatura = 0, maxTokens = 800, sinal, json = false } = {}) {
      const v = vigia(sinal);
      const r = await pedir({
        model: p.modelo,
        messages: mensagens,
        temperature: temperatura,
        max_tokens: maxTokens,
        stream: false,
        ...(esforco ? { reasoning_effort: esforco } : {}),
        ...(json ? { response_format: { type: "json_object" } } : {}),
      }, sinal, v);
      let corpo;
      try {
        corpo = await r.json();
      } catch (e) {
        throw v.traduzir(e);
      } finally {
        v.desarmar();
      }
      const uso = corpo.usage ?? corpo.x_groq?.usage;
      return {
        texto: corpo.choices?.[0]?.message?.content ?? "",
        uso: uso ? { prompt_tokens: uso.prompt_tokens, completion_tokens: uso.completion_tokens } : null,
        // "length" diz que a saida foi cortada por maxTokens: o juiz refaz com
        // mais orcamento em vez de tratar um JSON pela metade como invalido.
        fim: corpo.choices?.[0]?.finish_reason ?? null,
      };
    },

    /**
     * Gera a resposta em streaming. `aoUso`, se vier, recebe
     * { prompt_tokens, completion_tokens } quando o provedor informa o uso.
     * `aoRaciocinio` recebe cada pedaco de delta.reasoning; ele nunca vira
     * texto devolvido.
     * @returns {AsyncGenerator<string>} pedacos de texto na ordem
     */
    async *responder(mensagens, { temperatura = AMOSTRAGEM_RESPOSTA.temperatura, maxTokens = AMOSTRAGEM_RESPOSTA.maxTokens, sinal, aoUso, aoRaciocinio } = {}) {
      const v = vigia(sinal);
      try {
        yield* lerFluxo(await pedir({
        model: p.modelo,
        messages: mensagens,
        temperature: temperatura,
        max_tokens: maxTokens,
        stream: true,
        ...(esforco ? { reasoning_effort: esforco } : {}),
        ...(aoUso ? { stream_options: { include_usage: true } } : {}),
        }, sinal, v), v, aoUso, aoRaciocinio);
      } catch (e) {
        throw v.traduzir(e);
      } finally {
        v.desarmar();
      }
    },
  };

  async function* lerFluxo(r, v, aoUso, aoRaciocinio) {
      const leitor = r.body.getReader();
      const dec = new TextDecoder();
      let buffer = "";
      while (true) {
        const { done, value } = await leitor.read();
        if (done) break;
        v.rearmar();
        buffer += dec.decode(value, { stream: true });
        const linhas = buffer.split("\n");
        buffer = linhas.pop() ?? "";
        for (const linha of linhas) {
          if (!linha.startsWith("data: ")) continue;
          const corpo = linha.slice(6).trim();
          if (corpo === "[DONE]") return;
          let token, uso, pensamento;
          try {
            const pedaco = JSON.parse(corpo);
            // Groq poe o uso em x_groq.usage; Ollama /v1 e OpenAI em usage.
            // O pedaco de uso pode vir com `choices` vazio: nao atrapalha os tokens.
            uso = pedaco.usage ?? pedaco.x_groq?.usage;
            token = pedaco.choices?.[0]?.delta?.content;
            pensamento = pedaco.choices?.[0]?.delta?.reasoning;
          } catch { /* keepalive ou fragmento, ignora */ }
          // aoUso e yield fora do try: erro de quem consome nao pode ser engolido
          // como se fosse fragmento de keepalive.
          if (aoUso && uso) {
            aoUso({ prompt_tokens: uso.prompt_tokens, completion_tokens: uso.completion_tokens });
          }
          if (aoRaciocinio && pensamento) aoRaciocinio(pensamento);
          if (token) yield token;
        }
      }
  }
}
