// Roteador. Escolhe qual dominio responde.
//
// E o unico componente que o aplicativo conhece. Acrescentar um dominio novo e
// registrar aqui, e nada no Android muda. O cartao C1 mede exatamente isso.
//
// A decisao e por tentativa ordenada e nao por classificador treinado: cada
// dominio ja sabe dizer se a pergunta e sua, devolvendo suportada: false. Isso
// mantem o conhecimento de dominio dentro do dominio, que e a regra da ADR 6.

import { recusa } from "./base.js";
import { config } from "../config.js";

// Duas estrategias de decisao, para comparar em vez de assumir.
//
//   "especificidade"  responde o primeiro dominio que declara a pergunta como
//                     sua e passa do limiar, na ordem de registro, do mais
//                     especifico para o mais geral.
//   "confianca"       responde o dominio de maior confianca.
//
// Medido no gabarito: "acendeu a luz amarela do ABS" ia para o manual na
// estrategia por confianca, porque o manual recupera varias paginas falando de
// ABS com escore alto, enquanto o dominio de simbolos dava a resposta certa com
// confianca menor. Confianca entre dominios diferentes nao e comparavel: cada
// um calcula a sua de um jeito proprio. Especificidade nao tem esse problema.
//
// `alertaNaRecusa` (plano 2026-11-05-alerta-de-parada): um dominio que
// suporta a pergunta com alerta de parada, mesmo abaixo do limiar, encerra a
// busca. O turno vira recusa com o alerta, e o dominio seguinte nao recebe a
// pergunta. Desligado ate a medida.
//
// `reivindicacao` (plano 2026-11-05-reivindicacao-por-cobertura): o dominio
// que suporta a pergunta abaixo do limiar deixa a `cobertura_termos` dele
// como reivindicacao. Um dominio seguinte so leva a pergunta se explicar pelo
// menos a mesma fracao dos termos; senao o turno vira recusa. As confiancas
// continuam incomparaveis; a cobertura e comparavel porque todos contam os
// mesmos termos. Dominio que nao declara cobertura nao reivindica nada.
//
// `guardaDeSeguranca` (plano 2026-11-05-guarda-de-seguranca): o dominio que
// suporta a pergunta abaixo do limiar e marca `reivindica` (no manual: a
// pergunta cita um componente de caso de "Nao prosseguir") encerra a busca, e
// o turno vira recusa. Quem decide o que reivindicar e o dominio; o roteador
// so le o campo.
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
          // A confianca da recusa e sempre 1 (base.js). Sem esta, o congelado
          // nao dizia o quanto o melhor dominio ficou abaixo do limiar, e em
          // 28/10 isso fez a confianca de uma recusa passar por confianca da
          // busca.
          confiancaDominio: melhor ? melhor.resposta.confianca : null,
        };
      }
      return { ...melhor, tentados };
    },
  };
}
