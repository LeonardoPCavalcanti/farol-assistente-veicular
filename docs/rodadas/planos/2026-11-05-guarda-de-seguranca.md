# Guarda de segurança: o manual segura a pergunta que cita um caso de "não prosseguir"

**Data.** 05/11/2026, escrito antes de implementar e de medir. Só o dev,
lexical, sem LLM. Sem acesso ao Polo.

## Por quê

A reivindicação por cobertura (plano `2026-11-05-reivindicacao-por-cobertura`)
protegeu a segurança, mas derrubou a telemetria. A régua lexical comum
favorece o domínio de vocabulário grande. Aquele plano deixou a próxima
tentativa escrita: um sinal **específico da segurança**, que nasce de dentro
do domínio do manual, como pede a ADR 6.

## Mecanismo

O manual marca como `reivindica` a resposta (suportada, mesmo abaixo do
limiar) cuja pergunta cita um componente de uma das 14 situações que o manual
marca como "Não prosseguir". A lista de termos foi tirada dos títulos dessas
situações, nas páginas do manual registradas em `dados/sondas/alerta.csv`
(coluna `situacao`). Fica só o nome do componente, sem qualificadores:

```
temperatura arrefecimento liquido oleo pressao fluido freio freios direcao
eletromecanica transmissao pneu pneus porta portas tampa capo
```

Ficaram de fora palavras genéricas dos títulos: muito, alta, baixa, nível,
sistema, avariado, reduzida, danificado, aberta, puxado, estacionamento,
traseira, fechada, controle, ação, fora e compartimento. A escolha da lista é
julgamento, e está declarada aqui antes de qualquer rodada.

Com `guardaDeSeguranca` ligada, uma resposta `reivindica` abaixo do limiar
encerra a busca, e o turno vira a recusa de hoje. O domínio seguinte não
recebe a pergunta. O roteador continua sem saber de carro: ele lê um campo do
contrato. O alerta não muda.

**Braços:**

- **G0:** a produção de hoje.
- **G1:** G0 com a guarda.

## Conjuntos

- **Teste novo** (`dados/sondas/guarda.csv`, Q01 a Q24), escrito neste commit,
  antes de implementar, e que não se edita depois:
  - 10 de segurança com palavra do vocabulário do conect2ai;
  - 6 de manual sem risco;
  - 8 de telemetria.

  Duas das telemetrias usam palavra da lista: Q23 tem "direção" e Q24 tem
  "combustível", que não está na lista. Isso é de propósito, porque é como se
  pergunta.
- **Já vistos, como desenvolvimento:** as sondas H (`reivindicacao.csv`), as
  S e T (`interferencia.csv`), o dev do gabarito e as sondas de alerta.

## Previsões

- **W1.** Teste novo, segurança roubada: G0 de pelo menos 4/10, G1 de no
  máximo 1/10.
- **W2.** Teste novo, telemetria: G1 perde no máximo 1 das que G0 acerta. A
  perda prevista é Q23.
- **W3.** Dev: o roteamento de G1 fica igual ao de G0 (45/62), com conect2ai
  3/4 e roubo 0/58.
- **W4.** Sondas H: a segurança roubada vai de 4/10 para no máximo 1/10, e a
  telemetria fica em pelo menos 6/8.
- **W5.** Alerta: os positivos e o falso alarme do dev não mudam.

**Decisão, fixada antes:** G1 vira padrão se W1, W2 e W3 se confirmarem.

## O que não se responde aqui

A recusa diz que a resposta não foi achada no manual, e não diz o que fazer.
Também ficam fora a pergunta de segurança sem termo da lista ("senti cheiro
de queimado") e o caminho com LLM.

## Resultados (05/11/2026, registro linhas 2168 a 2211, commit 1c84caf)

| | G0 | G1 |
|---|---|---|
| Teste novo, segurança roubada | 8/10 | 0/10 |
| Teste novo, sem risco roubada | 3/6 | 2/6 |
| Teste novo, telemetria certa | 6/8 | 6/8 |
| Sondas H, segurança roubada | 4/10 | 1/10 |
| Sondas H, telemetria certa | 7/8 | 7/8 |
| Sondas antigas, segurança roubada | 5/8 | 1/8 |
| Sondas antigas, telemetria certa | 5/6 | 5/6 |
| Dev, roteamento | 45/62 | 45/62 |
| Dev, conect2ai certo | 3/4 | 3/4 |
| Dev, roubo | 0/58 | 0/58 |
| Alerta, positivos | 4/14 | 4/14 |
| Dev, falso alarme | 1/54 | 1/54 |

**Previsões:**

- **W1, confirmada.** No teste novo, a segurança roubada vai de 8/10 para
  0/10. O intervalo de G1 é [0%, 28%].
- **W2, confirmada.** A telemetria fica em 6/8 nos dois braços. A perda
  prevista (Q23, "como foi minha direção na última viagem") não veio da
  guarda: Q23 já se perdia em G0, onde o manual passa do limiar e responde.
  O mesmo vale para Q17.
- **W3, confirmada.** O dev fica igual em roteamento, conect2ai e roubo. A
  guarda barrou 5 perguntas do dev (G034, G038, G043, G058 e G075), e as 5
  já eram recusa em G0: o desfecho não muda.
- **W4, confirmada.** Sondas H: a segurança roubada vai de 4/10 para 1/10, e a
  telemetria fica em 7/8.
- **W5, confirmada.** O alerta e o falso alarme não mudam.

**Decisão, a fixada antes.** G1 virou padrão (`GUARDA_DE_SEGURANCA=0`
desliga). As conferências medidas antes rodam com a guarda desligada
(`SEM_GUARDA` em `conferir-afirmacoes.mjs`), e as 1231 linhas conferíveis
reproduzem.

**O que a guarda muda no que já foi medido.** As mesmas conferências foram
rodadas com a guarda ligada, num registro à parte, só para diagnóstico. Das
1231 linhas, 19 mudam, e todas são de roubo de segurança ou de contagem de
barradas:

- interferência: a segurança roubada vai de 5/8 para 1/8 em A2 e A3;
- alerta: o roubo de segurança vai para 1/8 em C0, C1 e C2, e para 0/8 em
  C3;
- reivindicação: R0 fica como G1.

Nenhuma linha do ASR mudou: viés, voz, cabine e banda, nem a latência ou o
roteamento sob ruído. A guarda age onde devia e em mais nada que o registro
mede.

**O que sobra.**

- A sonda de segurança roubada que restou não tem termo da lista. Nas H é
  H07, "cheiro de queimado durante a condução"; nas antigas, é S01, "o motor esquentou, posso continuar dirigindo".
- A recusa ainda não diz ao motorista o que fazer.
- A lista de termos é julgamento e está declarada acima. Ela não foi
  ajustada depois da medida.
