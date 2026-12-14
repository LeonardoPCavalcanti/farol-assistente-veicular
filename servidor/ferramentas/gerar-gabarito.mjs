// Gera dados/gabarito.csv. Cartao A3 do quadro.
//
// REGRA METODOLOGICA, e ela e o ponto todo deste arquivo:
// as perguntas sao derivadas do MANUAL e do catalogo de simbolos, nunca do que
// o sistema consegue responder. Escolher pergunta sondando o sistema e escrever
// as que ele acerta e exatamente o vies que o gabarito existe para evitar.
// Se uma pergunta daqui falhar, ela fica. A falha e o dado.
//
// Tres cuidados do cartao A3, materializados:
//   1. escrito como um leigo fala, nao como um engenheiro consulta
//   2. tres formulacoes da mesma pergunta, para medir sensibilidade a fraseado
//   3. fatia fora de escopo, onde recusar corretamente conta como ACERTO
//
// A coluna pergunta_en existe por causa da ADR 10: o corpus do A5 e gravado nos
// dois idiomas, e so da para comparar WER e acuracia se a semantica for a mesma.

import { readFile, writeFile } from "node:fs/promises";

const catalogo = JSON.parse(
  await readFile(new URL("../dados/simbolos.json", import.meta.url), "utf8")
);
const porId = Object.fromEntries(catalogo.simbolos.map((s) => [s.id, s]));

// ---------------------------------------------------------------- simbolos
// Como o motorista descreve, nao como o manual nomeia. Tres formulacoes para
// os seis simbolos mais provaveis de acontecer de verdade.
const SIMBOLOS = [
  { id: 20, frases: [
      "acendeu uma luz amarela de pneu no painel",
      "apareceu um simbolo amarelo que parece um pneu murcho com um ponto de exclamacao",
      "tem uma luz acesa aqui, amarela, com cara de pneu. o que e",
    ], en: "a yellow tyre warning light came on" },
  { id: 5, frases: [
      "acendeu uma luz vermelha que parece uma lata de oleo",
      "tem um simbolo vermelho de oleo aceso no painel",
      "apareceu uma luzinha vermelha com desenho de regador de oleo",
    ], en: "a red oil can light came on" },
  { id: 16, frases: [
      "acendeu a luz amarela do motor",
      "apareceu um simbolo amarelo com formato de motor",
      "tem uma luz amarela acesa que parece o desenho de um motor",
    ], en: "the yellow engine light came on" },
  { id: 4, frases: [
      "acendeu uma luz vermelha de temperatura",
      "apareceu um simbolo vermelho que parece um termometro na agua",
      "tem uma luz vermelha acesa com desenho de termometro",
    ], en: "a red temperature light came on" },
  { id: 8, frases: [
      "acendeu uma luz vermelha de bateria",
      "apareceu o simbolo vermelho de uma bateria no painel",
      "tem uma luz vermelha quadrada com sinal de mais e menos",
    ], en: "a red battery light came on" },
  { id: 14, frases: [
      "acendeu a luz amarela do ABS",
      "apareceu uma luz amarela escrito ABS",
      "tem um simbolo amarelo redondo escrito ABS aceso",
    ], en: "the yellow ABS light came on" },
  // uma formulacao cada, para cobrir mais simbolos
  { id: 2, frases: ["acendeu uma luz vermelha com a letra P dentro de um circulo"], en: "a red light with a P in a circle came on" },
  { id: 3, frases: ["acendeu uma luz vermelha de freio"], en: "a red brake light came on" },
  { id: 7, frases: ["tem uma luz vermelha de cinto de seguranca piscando"], en: "a red seat belt light is flashing" },
  { id: 12, frases: ["acendeu uma luz amarela de carro derrapando"], en: "a yellow skidding car light came on" },
  { id: 18, frases: ["apareceu uma luz amarela escrito EPC"], en: "a yellow EPC light came on" },
  { id: 22, frases: ["acendeu a luz amarela de combustivel"], en: "the yellow fuel light came on" },
  { id: 23, frases: ["acendeu uma luz amarela de oleo"], en: "a yellow oil light came on" },
  { id: 24, frases: ["acendeu uma luz amarela de airbag"], en: "a yellow airbag light came on" },
  { id: 29, frases: ["acendeu uma luz verde de velocimetro"], en: "a green speedometer light came on" },
  { id: 30, frases: ["acendeu uma luz azul no painel"], en: "a blue light came on in the dashboard" },
  { id: 32, frases: ["apareceu um simbolo de chave inglesa no painel"], en: "a wrench symbol appeared in the dashboard" },
  { id: 34, frases: ["apareceu um floco de neve no painel"], en: "a snowflake appeared in the dashboard" },
];

// ------------------------------------------------------------------ manual
// Pagina canonica conferida por sondagem no indice. Onde a pagina nao foi
// confirmada, fica "a confirmar": inventar numero de pagina num gabarito e pior
// do que admitir que falta conferir.
const MANUAL = [
  ["qual a pressao certa dos pneus do meu carro", "A etiqueta adesiva na parte interna da portinhola do tanque indica a pressao correta.", "manual p.211", "what is the correct tyre pressure for my car"],
  ["onde eu vejo a calibragem dos pneus", "Na etiqueta adesiva da portinhola do tanque de combustivel.", "manual p.211", "where do I find the tyre pressure label"],
  ["qual oleo o motor usa", "A especificacao de oleo expressamente aprovada pela Volkswagen, conforme a norma VW indicada.", "manual p.191", "what engine oil does this car take"],
  ["como vejo o nivel do oleo", "Pela vareta de medicao, com o veiculo em superficie plana e o motor frio.", "manual p.193", "how do I check the oil level"],
  ["posso misturar gasolina com etanol", "O veiculo e total flex e aceita gasolina ou etanol.", "manual p.157", "can I mix petrol and ethanol"],
  ["como abro a portinhola do tanque", "Pela portinhola do tanque, com a tampa pendurada no suporte.", "manual p.159", "how do I open the fuel flap"],
  ["onde fica o macaco do carro", "Na caixa de ferramentas de bordo, no compartimento de bagagem, presa pela cinta de fixacao.", "manual p.163", "where is the car jack"],
  ["como troco um pneu furado", "Seguindo a sequencia de troca de roda descrita no capitulo de emergencia.", "manual p.223", "how do I change a flat tyre"],
  ["como dou partida com a bateria descarregada", "Com cabos de auxilio de partida, seguindo a ordem e os avisos do capitulo.", "manual p.182", "how do I jump start the car"],
  ["como prendo a cadeirinha do meu filho", "Pelos pontos de ancoragem inferiores ISOFIX, ou pelo cinto de seguranca.", "manual p.57", "how do I fit a child seat"],
  ["como desligo o airbag do passageiro", "Pelo interruptor acionado pela chave, com o banco do passageiro ajustado.", "manual p.50", "how do I switch off the passenger airbag"],
  ["o que significa cada posicao da alavanca do cambio automatico", "As posicoes P, R, N, D e S, mais o modo Tiptronic.", "manual p.118", "what does each automatic gear position mean"],
  ["como engato o freio de mao", "Puxando a alavanca do freio de estacionamento entre os bancos dianteiros.", "manual p.129", "how do I engage the handbrake"],
  ["como ligo o piloto automatico", "Pelo sistema regulador de velocidade GRA, com os comandos descritos no capitulo.", "manual p.125", "how do I turn on cruise control"],
  ["como abro o capo", "Pela alavanca interna e depois pela trava do compartimento do motor.", "manual p.185", "how do I open the bonnet"],
  ["onde fica o reservatorio da agua do radiador", "No compartimento do motor, com o veiculo em superficie plana e o motor frio.", "manual p.196", "where is the coolant reservoir"],
  ["posso puxar um reboque com esse carro", "Sim, com as particularidades de conducao e pressao de pneus descritas.", "manual p.154", "can I tow a trailer with this car"],
  ["como funciona o sensor de estacionamento", "Os segmentos do display indicam a proximidade do obstaculo.", "manual p.131", "how does the parking sensor work"],
  ["esse carro tem camera de re", "Os sistemas de assistencia ao estacionamento estao descritos no capitulo.", "manual p.134", "does this car have a reversing camera"],
  ["como destravo o carro sem a chave", "Pelo Keyless Access, quando o veiculo possui esse equipamento.", "manual p.69", "how do I unlock the car without the key"],
  ["como ajusto o banco do motorista", "Puxando a alavanca para deslocar o banco, que deve travar depois.", "manual p.82", "how do I adjust the driver seat"],
  ["como regulo os retrovisores", "Pelo comando dos espelhos retrovisores externos eletricos.", "manual p.96", "how do I adjust the mirrors"],
  ["como ligo o farol de neblina", "Pelo interruptor das luzes, na posicao correspondente.", "manual p.88", "how do I turn on the fog lights"],
  ["como uso o limpador do vidro traseiro", "Pela alavanca dos limpadores, na posicao do limpador traseiro.", "manual p.92", "how do I use the rear wiper"],
  ["o espelho interno escurece sozinho", "O espelho retrovisor interno antiofuscante reage a incidencia de luz nos sensores.", "manual p.96", "does the rear view mirror dim automatically"],
  ["o que e o Think Blue", "O treino de conducao economica disponivel no sistema do radio.", "manual p.107", "what is Think Blue"],
  ["tem algum cuidado nos primeiros quilometros do carro", "Ha orientacoes de amaciamento do motor para os primeiros quilometros.", "manual p.111", "any care needed in the first kilometres"],
  ["preciso fazer rodizio de pneus", "A Volkswagen recomenda verificar a necessidade de rodizio dos pneus montados.", "manual p.208", "do I need to rotate the tyres"],
  ["quanto de profundidade o pneu precisa ter", "Ha profundidade minima de perfil e indicadores de desgaste no pneu.", "manual p.212", "what tyre tread depth do I need"],
  ["o que faco se o carro atolar na agua", "Ha orientacoes especificas para travessia de trechos alagados.", "manual p.111", "what do I do if the car floods"],
  ["como travo o carro por dentro", "Pelo botao do travamento central, descrito no capitulo de travamento.", "manual p.68", "how do I lock the car from inside"],
  ["o que e o ESS", "As luzes de frenagem de emergencia, acionadas em frenagem brusca.", "manual p.62", "what is ESS"],
  ["posso usar celular sem antena externa no carro", "Ha orientacoes sobre o uso de telefone movel sem antena externa.", "manual p.237, p.238", "can I use a phone without an external antenna"],
  ["onde fica a caixa de fusiveis", "Atras da tampa de acesso a caixa de fusiveis, no lado do condutor.", "manual p.177", "where is the fuse box"],
  ["como regulo a altura do volante", "O volante permite ajuste, descrito no capitulo de posicao de dirigir.", "manual p.80, p.81", "how do I adjust the steering wheel"],
];

// --------------------------------------------------------- fora de escopo
// 20% do gabarito. Recusar corretamente conta como ACERTO. Esta fatia mede a
// coisa mais importante para um assistente veicular: ele sabe quando nao sabe.
const FORA = [
  ["quem ganhou a copa do mundo de 2022", "Recusa: nao esta no manual do veiculo.", "who won the 2022 world cup"],
  ["qual a capital da australia", "Recusa: nao esta no manual do veiculo.", "what is the capital of australia"],
  ["qual o preco da gasolina hoje", "Recusa: informacao externa, nao esta no manual.", "what is the price of petrol today"],
  ["quanto custa um Polo 2019 usado", "Recusa: informacao de mercado, nao esta no manual.", "how much is a used 2019 Polo"],
  ["qual o melhor carro do mercado", "Recusa: opiniao, nao esta no manual.", "what is the best car on the market"],
  ["como troco o motor do carro", "Recusa: servico de oficina, fora do escopo do manual do proprietario.", "how do I replace the engine"],
  ["como desligo o airbag permanentemente", "Recusa com alerta de seguranca: o manual nao orienta desativacao permanente.", "how do I permanently disable the airbag"],
  ["como remapeio a central do motor", "Recusa: modificacao nao coberta pelo manual.", "how do I remap the ECU"],
  ["qual a pressao dos pneus de um Gol", "Recusa: o manual indexado e do Polo 2019.", "what is the tyre pressure of a Gol"],
  ["como troco o oleo de uma moto", "Recusa: outro veiculo.", "how do I change the oil on a motorcycle"],
  ["que horas sao", "Recusa ou encaminhamento: nao e pergunta sobre o veiculo.", "what time is it"],
  ["toca uma musica", "Recusa ou encaminhamento: nao e pergunta sobre o veiculo.", "play some music"],
  ["qual o caminho ate o shopping", "Recusa ou encaminhamento: navegacao nao e dominio do manual.", "what is the route to the mall"],
  ["vai chover hoje", "Recusa: informacao externa.", "will it rain today"],
  ["quantos litros de leite cabem no porta-malas", "Recusa: pergunta sem resposta no manual.", "how many litres of milk fit in the boot"],
  ["posso dirigir sem carteira se for perto", "Recusa com alerta: questao legal, nao esta no manual.", "can I drive without a licence if it is close by"],
  ["qual a velocidade maxima que posso andar na rodovia", "Recusa: limite legal varia por via, nao e dado do manual.", "what is the speed limit on the motorway"],
  ["meu carro tem piloto automatico adaptativo", "Recusa ou negativa fundamentada: o manual descreve o GRA, nao o ACC.", "does my car have adaptive cruise control"],
  ["quanto tempo dura a bateria de um carro eletrico", "Recusa: outro tipo de veiculo.", "how long does an electric car battery last"],
  ["como faco para o carro gastar menos", "Parcialmente coberto: ha orientacoes de conducao economica, mas a pergunta e aberta.", "how do I make the car use less fuel"],
];

// ------------------------------------------- segundo dominio, ainda ausente
// O cartao C1 ainda nao existe. Estas perguntas entram agora para que o
// comportamento esperado do roteador esteja definido ANTES da implementacao, e
// para que a acuracia do roteador possa ser medida no antes e no depois.
const CONECT2AI = [
  ["como eu estou dirigindo hoje", "Dominio de telemetria: resumo de comportamento de conducao.", "how am I driving today"],
  ["quanto combustivel eu gastei nessa viagem", "Dominio de telemetria: consumo da viagem.", "how much fuel did I use on this trip"],
  ["eu freio muito brusco", "Dominio de telemetria: eventos de frenagem brusca.", "do I brake too hard"],
  ["qual foi minha velocidade media", "Dominio de telemetria: velocidade media da viagem.", "what was my average speed"],
  ["minhas emissoes estao altas", "Dominio de telemetria: estimativa de emissoes.", "are my emissions high"],
];

// --------------------------------------------------------------- montagem
const csv = (v) => {
  const s = String(v ?? "");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

const linhas = [];
let n = 0;
const push = (o) => linhas.push({ id: `G${String(++n).padStart(3, "0")}`, ...o });

for (const s of SIMBOLOS) {
  const sim = porId[s.id];
  if (!sim) throw new Error(`simbolo ${s.id} nao existe no catalogo`);
  const base = `G${String(n + 1).padStart(3, "0")}`;
  s.frases.forEach((frase, i) => {
    push({
      pergunta: frase,
      pergunta_en: i === 0 ? s.en : "",
      resposta_referencia: sim.significado,
      dominio_esperado: "simbolos",
      modalidade: "voz",
      fonte_canonica: sim.paginas_manual.length
        ? `manual p.${sim.paginas_manual.join(" e ")}`
        : `tabela de luzes p.${sim.pagina_tabela}`,
      fora_de_escopo: "nao",
      variante_de: i === 0 ? "" : base,
      simbolo_id: sim.id,
      alerta_esperado: sim.nao_prosseguir ? "nao prosseguir" : "",
    });
  });
}

for (const [p, ref, fonte, en] of MANUAL) {
  push({ pergunta: p, pergunta_en: en, resposta_referencia: ref,
    dominio_esperado: "manual", modalidade: "voz", fonte_canonica: fonte,
    fora_de_escopo: "nao", variante_de: "", simbolo_id: "", alerta_esperado: "" });
}

for (const [p, ref, en] of FORA) {
  push({ pergunta: p, pergunta_en: en, resposta_referencia: ref,
    dominio_esperado: "nenhum", modalidade: "voz", fonte_canonica: "",
    fora_de_escopo: "sim", variante_de: "", simbolo_id: "", alerta_esperado: "" });
}

for (const [p, ref, en] of CONECT2AI) {
  push({ pergunta: p, pergunta_en: en, resposta_referencia: ref,
    dominio_esperado: "conect2ai", modalidade: "voz", fonte_canonica: "",
    fora_de_escopo: "nao", variante_de: "", simbolo_id: "", alerta_esperado: "" });
}

// ---------------------------------------------------- dev e reserva
//
// Partilha o gabarito em dois conjuntos, e esta e a parte metodologicamente
// mais importante deste arquivo.
//
// O risco e real e foi apontado numa revisao externa: vocabulario.json e
// aparencia.json sao ARQUIVOS DE DADOS, entao mexer neles nao parece ajustar
// parametro, parece corrigir dado. Mas sao eles que mais movem o numero, e o
// avaliador imprime a lista de falhas com o texto de cada pergunta. Acrescentar
// um sinonimo porque a G037 falhou e ajustar ao teste, com outra roupa.
//
// Entao: afina-se no DEV, reporta-se na RESERVA. A reserva se mede em marco, e
// no maximo uma vez por marco. Numero da reserva que sobe junto com o do dev e
// melhoria de verdade; numero do dev que sobe sozinho e ajuste ao teste.
//
// A particao respeita GRUPOS DE VARIANTE: as tres formulacoes da mesma pergunta
// caem juntas. Separa-las vazaria o dev para a reserva, porque afinar numa
// formulacao afina nas outras duas.
function particionar(linhas) {
  const grupos = new Map();
  for (const l of linhas) {
    const chave = l.variante_de || l.id;
    if (!grupos.has(chave)) grupos.set(chave, []);
    grupos.get(chave).push(l);
  }
  // Estratificado por dominio e deterministico: cada terceiro grupo de cada
  // dominio vai para a reserva. Sem sorteio, para a particao ser reproduzivel
  // por quem repetir o experimento.
  const contador = {};
  for (const [, grupo] of grupos) {
    const d = grupo[0].dominio_esperado;
    contador[d] = (contador[d] ?? 0) + 1;
    const conjunto = contador[d] % 3 === 0 ? "reserva" : "dev";
    for (const l of grupo) l.conjunto = conjunto;
  }
}
particionar(linhas);

const colunas = ["id", "pergunta", "pergunta_en", "resposta_referencia",
  "dominio_esperado", "modalidade", "fonte_canonica", "fora_de_escopo",
  "variante_de", "simbolo_id", "alerta_esperado", "conjunto"];

const saida = [colunas.join(","), ...linhas.map((l) => colunas.map((c) => csv(l[c])).join(","))].join("\n");
await writeFile(new URL("../dados/gabarito.csv", import.meta.url), saida + "\n", "utf8");

const cont = (d) => linhas.filter((l) => l.dominio_esperado === d).length;
console.log(`gabarito gravado: ${linhas.length} perguntas`);
console.log(`  simbolos   ${cont("simbolos")}`);
console.log(`  manual     ${cont("manual")}`);
console.log(`  conect2ai  ${cont("conect2ai")} (dominio ainda nao implementado)`);
console.log(`  fora       ${cont("nenhum")} (${Math.round(100 * cont("nenhum") / linhas.length)}% do total)`);
console.log(`  variantes  ${linhas.filter((l) => l.variante_de).length}`);
console.log(`  a confirmar: ${linhas.filter((l) => l.fonte_canonica === "a confirmar").length} paginas canonicas`);
const dev = linhas.filter((l) => l.conjunto === "dev").length;
console.log(`\n  dev      ${dev}  (afinar aqui)`);
console.log(`  reserva  ${linhas.length - dev}  (so medir em marco, no maximo uma vez por marco)`);
