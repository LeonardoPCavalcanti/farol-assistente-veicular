// Roteador: escolhe qual dominio responde.
//
// E o unico componente que o aplicativo conhece. Um dominio novo se registra
// aqui, sem mudar nada no Android.
//
// A escolha e por tentativa ordenada, nao por classificador: cada dominio diz
// se a pergunta e sua (suportada: false quando nao e). Assim o conhecimento
// de cada dominio fica dentro dele.

import { recusa } from "./base.js";
import { config } from "../config.js";

// Estrategias:
//   "especificidade"  responde o primeiro dominio, na ordem de registro, que
//                     aceita a pergunta e passa do limiar.
//   "confianca"       responde o dominio de maior confianca.
//
// Especificidade e o padrao porque confiancas de dominios diferentes nao se
// comparam. Por confianca, "acendeu a luz amarela do ABS" ia para o manual
// (muitas paginas sobre ABS com escore alto), mas quem acerta e o de simbolos.
//
// Opcoes (config.js diz quais ficam ligadas):
//   alertaNaRecusa     dominio que aceita a pergunta com alerta de parada,
//                      mesmo abaixo do limiar, encerra a busca: o turno vira
//                      recusa com o alerta.
//   reivindicacao      dominio abaixo do limiar deixa a sua cobertura_termos;
//                      um dominio seguinte so leva a pergunta se cobrir pelo
//                      menos a mesma fracao dos termos.
//   guardaDeSeguranca  dominio abaixo do limiar que marca `reivindica`
//                      encerra a busca, e o turno vira recusa.
export function criarRoteador(dominios, estrategia = "especificidade",
  { alertaNaRecusa = false, reivindicacao = false, guardaDeSeguranca = false } = {}) {
  return {
    dominios: dominios.map((d) => d.nome),
    estrategia,

    // O dialogo precisa devolver a fala ao dominio que deixou a pendencia,
    // sem passar pelos outros: a resposta curta ("parece um pneu") so faz
    // sentido para quem perguntou.
    obter(nome) {
      return dominios.find((d) => d.nome === nome);
    },

    /** @returns {{resposta: object, dominio: string|null, tentados: string[]}} */
    async rotear(pergunta, contexto = {}) {
      const tentados = [];
      let melhor = null;
      let reivindicada = 0;
      let barrado = null;

      for (const d of dominios) {
        const r = await d.responder(pergunta, contexto);
        tentados.push(d.nome);
        if (!r.suportada) continue;

        if (estrategia === "especificidade") {
          // `vetado` (porteiro de escopo do manual): a resposta passaria do
          // limiar, mas o dominio diz que a pergunta nao e do assunto dele.
          // Segue como resposta abaixo do limiar: reivindicacao e guarda
          // continuam valendo, e o dominio seguinte ainda pode responder.
          if (r.confianca >= config.limiarConfianca && !r.vetado) {
            if (reivindicacao && (r.cobertura_termos ?? 0) < reivindicada) {
              // Quem veio antes explica mais da pergunta: recusar e melhor
              // que responder outra pergunta. `melhor` fica o de antes, abaixo
              // do limiar, e a recusa sai embaixo.
              barrado = d.nome;
              break;
            }
            melhor = { resposta: r, dominio: d.nome };
            break;
          }
          if (reivindicacao) reivindicada = Math.max(reivindicada, r.cobertura_termos ?? 0);
          if (guardaDeSeguranca && r.reivindica) {
            if (!melhor || r.confianca > melhor.resposta.confianca) melhor = { resposta: r, dominio: d.nome };
            barrado = `guarda de ${d.nome}`;
            break;
          }
          if (alertaNaRecusa && r.alerta) {
            melhor = { resposta: r, dominio: d.nome };
            break;
          }
          // Guarda como ultimo recurso, caso nenhum dominio passe do limiar.
          if (!melhor || r.confianca > melhor.resposta.confianca) {
            melhor = { resposta: r, dominio: d.nome };
          }
          continue;
        }

        if (!melhor || r.confianca > melhor.resposta.confianca) {
          melhor = { resposta: r, dominio: d.nome };
        }
        // Confianca alta encerra a busca: nao vale pagar a latencia dos
        // dominios seguintes quando a resposta ja e boa.
        if (r.confianca >= 0.8 && !r.vetado) break;
      }

      if (!melhor || melhor.resposta.confianca < config.limiarConfianca || melhor.resposta.vetado) {
        const r = recusa("Nao encontrei isso no manual do carro. Prefiro nao arriscar um palpite.");
        if (alertaNaRecusa && melhor?.resposta.alerta) r.alerta = melhor.resposta.alerta;
        return {
          resposta: r,
          dominio: null,
          tentados,
          motivo: barrado?.startsWith("guarda") ? `reivindicada: ${barrado}, pergunta de caso de parada`
            : barrado ? `reivindicada: ${barrado} explicava menos termos da pergunta`
            : melhor?.resposta.vetado ? "fora de escopo pelo porteiro"
            : melhor ? "confianca abaixo do limiar" : "nenhum dominio suportou",
          // A confianca da recusa e sempre 1 (base.js); esta guarda quanto o melhor
          // dominio ficou abaixo do limiar.
          confiancaDominio: melhor ? melhor.resposta.confianca : null,
        };
      }
      return { ...melhor, tentados };
    },
  };
}
