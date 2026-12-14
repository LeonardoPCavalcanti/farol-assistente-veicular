// Montagem do prompt do manual: o prompt de producao nao pode mudar, e as
// estrategias de contexto precisam fazer exatamente o que dizem.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { criarDominioManual } from "../src/dominios/manual.js";
import { criarExpansor } from "../src/busca/vocabulario.js";
import { SISTEMA, ESTRATEGIAS, montarContexto, montarMensagens } from "../src/dominios/contexto-manual.js";

const lerJson = async (p) => JSON.parse(await readFile(new URL(p, import.meta.url), "utf8"));
const indice = await lerJson("../dados/indice.json");
const vocabulario = await lerJson("../dados/vocabulario.json");

// Mensagens capturadas rodando manual.js ANTES de mover a montagem, com o
// indice e o vocabulario reais e tres perguntas do DEV de paginas diferentes.
const OURO = [
  {
    "id": "G031",
    "pergunta": "qual a pressao certa dos pneus do meu carro",
    "mensagens": [
      {
        "role": "system",
        "content": "Voce e o assistente de bordo de um Volkswagen Polo 1.0 TSI 2019 com cambio automatico. Fale com o motorista.\n1. Se a resposta estiver nos trechos do manual abaixo, responda usando o que esta la.\n2. Recuse APENAS se os trechos nao tiverem a informacao. Nesse caso diga: Nao encontrei isso no manual do carro.\n3. Nunca invente numero, prazo ou procedimento que nao esteja nos trechos.\n4. No maximo duas frases curtas, em linguagem falada, sem listas e sem marcadores, porque a resposta vai ser ouvida por quem esta dirigindo.\n5. Fale do carro na terceira pessoa, nunca em primeira pessoa."
      },
      {
        "role": "user",
        "content": "Trechos do manual:\n\n[pagina 204]\nel em um local seguro a todos os passageiros do veículo\ne aos demais condutores.\nNOTA\ngaste do pneu.\nObservar sempre as luzes de controle acesas e as\nmensagens de texto para evitar danos no veículo.\n\nexpandir um pouco e, assim, pode ser emitido um\núnico alerta de pressão dos pneus.\n204 Manual de instruções\nIntrodução ao tema\nO sistema de controle dos pneus alerta o\ncondutor quanto à pressão muito baixa\ndos pneus.\nATENÇÃO\nVerificar regularmente a pressão dos pneus e\nmanter sempre o valor indicado para a pressão dos pneus → Página 210. Se a pressão do\npneu for muito baixa, o pneu pode se aquecer tanto que a banda de rodagem pode se\nsoltar e o pneu estourar.\nCom os pneus frios calibrar sempre a pressão, conforme indicado na etiqueta adesiva\n→ Página 210.\nVerificar regularmente a pressão com o pneu\nfrio. Se necessário, calibrar os pneus montados no carro a frio de acordo com os dados\nindicados na etiqueta → Página 210.\nVerificar os pneus regularmente, procurando\nsinais de desgaste e de danos.\nNunca exceder a velocidade máxima e a capacidade de carga permitidas para os pneus\nmontados.\n\n[pagina 211]\nsão dos pneus\nVerificar a pressão dos pneus somente se os\npneus tiverem rodado não mais que alguns quilômetros e em baixa velocidade nas últimas 3 horas.\n– Verificar a pressão dos pneus pelo menos uma\nvez a cada 15 dias e, adicionalmente, antes de\nqualquer condução mais longa.\n– Verificar a pressão apenas com os pneus frios.\nA pressão indicada para os pneus é válida para\num pneu frio . A pressão dos pneus é mais alta\nem pneus quentes que em pneus frios. Por esse motivo, nunca solte o ar de pneus quentes\npara ajustar sua pressão.\n– Adequar a pressão dos pneus sempre à condi-\n3\nção de carga do veículo → Fig. 159 .\n– Após adequar a pressão dos pneus, atentar para a recolocação das tampas das válvulas e seguir as informações sobre o sistema de controle dos pneus → Página 204.\n– Calibrar os pneus sempre com as pressões indicadas na etiqueta. Nunca exceder a pressão\nmáxima dos pneus que está indicada no flanco\ndos pneus.\n192.5B1.POL.66\nATENÇÃO\nUma pressão dos pneus muito baixa ou muito\n\n[pagina 211]\n3\nPressão dos pneus com carregamento total.\n4 Pressão dos pneus para a roda de emergência.\nA etiqueta adesiva indica apenas a pressão correta para os pneus liberados e se encontra na parte\ninterna da portinhola do tanque de combustível\n→ Fig. 160.\nDependendo da versão do veículo, a aparência da\netiqueta pode variar. Podem estar contidos tamanhos adicionais de pneus → Página 215.\nUma pressão dos pneus muito baixa ou muito alta encurta a vida útil dos pneus e tem efeitos\ndesfavoráveis sobre o comportamento de direção\ndo veículo → . A pressão correta dos pneus é\nespecialmente importante, principalmente em\nalta velocidade . Uma pressão dos pneus inadequada leva a um desgaste elevado do pneu ou\naté ao estouro do pneu.\nA pressão dos pneus indicada na etiqueta é válida\npara um pneu frio . A pressão dos pneus é mais\nalta em pneus quentes do que em pneus frios.\nVerificar a pressão dos pneus\nVerificar a pressão dos pneus somente se os\npneus tiverem rodado não mais que alguns quilômetros e em baixa velocidade nas últimas 3 horas.\n– Verificar a pressão dos pneus pelo menos uma\n\n[pagina 206]\npneus diferente ou pressão dos\n●\npneus muito baixa podem aumentar o desgaste do pneu, piorar a estabilidade de condução e aumentar a distância de frenagem.\n● Pressão dos pneus diferente ou pressão dos\npneus muito baixa podem ocasionar um co-\nObservar sempre as luzes de controle acesas e as\nlapso súbito do pneu, causando o estouro do\nmensagens de texto para evitar danos no veículo.\npneu e a perda de controle do veículo.\n● O condutor é responsável pela correta pressão dos pneus em todos os pneus do veículo.\nA pressão dos pneus recomendada está semcontrole é acesa\npre disponível em uma etiqueta adesiva\nalerta sonoro e pode ser exibida uma mensagem\n→ Página 210.\nde texto.\n● O sistema de controle dos pneus só pode\ncumprir sua função se todos os pneus frios\nestiverem com a pressão dos pneus correta.\n\n● Usar valores de pressão dos pneus incorretos\npermanentemente. Adicionalmente, pode ser exipode causar acidentes e danos aos pneus.\nbida uma mensagem de texto.\nTodos os pneus precisam ter sempre a pressão adequada ao carregamento\n→ Página 210.\nção esportiva pode desativar o indicador de con-\n\nPergunta: qual a pressao certa dos pneus do meu carro"
      }
    ]
  },
  {
    "id": "G032",
    "pergunta": "onde eu vejo a calibragem dos pneus",
    "mensagens": [
      {
        "role": "system",
        "content": "Voce e o assistente de bordo de um Volkswagen Polo 1.0 TSI 2019 com cambio automatico. Fale com o motorista.\n1. Se a resposta estiver nos trechos do manual abaixo, responda usando o que esta la.\n2. Recuse APENAS se os trechos nao tiverem a informacao. Nesse caso diga: Nao encontrei isso no manual do carro.\n3. Nunca invente numero, prazo ou procedimento que nao esteja nos trechos.\n4. No maximo duas frases curtas, em linguagem falada, sem listas e sem marcadores, porque a resposta vai ser ouvida por quem esta dirigindo.\n5. Fale do carro na terceira pessoa, nunca em primeira pessoa."
      },
      {
        "role": "user",
        "content": "Trechos do manual:\n\n[pagina 211]\nsão dos pneus\nVerificar a pressão dos pneus somente se os\npneus tiverem rodado não mais que alguns quilômetros e em baixa velocidade nas últimas 3 horas.\n– Verificar a pressão dos pneus pelo menos uma\nvez a cada 15 dias e, adicionalmente, antes de\nqualquer condução mais longa.\n– Verificar a pressão apenas com os pneus frios.\nA pressão indicada para os pneus é válida para\num pneu frio . A pressão dos pneus é mais alta\nem pneus quentes que em pneus frios. Por esse motivo, nunca solte o ar de pneus quentes\npara ajustar sua pressão.\n– Adequar a pressão dos pneus sempre à condi-\n3\nção de carga do veículo → Fig. 159 .\n– Após adequar a pressão dos pneus, atentar para a recolocação das tampas das válvulas e seguir as informações sobre o sistema de controle dos pneus → Página 204.\n– Calibrar os pneus sempre com as pressões indicadas na etiqueta. Nunca exceder a pressão\nmáxima dos pneus que está indicada no flanco\ndos pneus.\n192.5B1.POL.66\nATENÇÃO\nUma pressão dos pneus muito baixa ou muito\n\n[pagina 211]\n3\nPressão dos pneus com carregamento total.\n4 Pressão dos pneus para a roda de emergência.\nA etiqueta adesiva indica apenas a pressão correta para os pneus liberados e se encontra na parte\ninterna da portinhola do tanque de combustível\n→ Fig. 160.\nDependendo da versão do veículo, a aparência da\netiqueta pode variar. Podem estar contidos tamanhos adicionais de pneus → Página 215.\nUma pressão dos pneus muito baixa ou muito alta encurta a vida útil dos pneus e tem efeitos\ndesfavoráveis sobre o comportamento de direção\ndo veículo → . A pressão correta dos pneus é\nespecialmente importante, principalmente em\nalta velocidade . Uma pressão dos pneus inadequada leva a um desgaste elevado do pneu ou\naté ao estouro do pneu.\nA pressão dos pneus indicada na etiqueta é válida\npara um pneu frio . A pressão dos pneus é mais\nalta em pneus quentes do que em pneus frios.\nVerificar a pressão dos pneus\nVerificar a pressão dos pneus somente se os\npneus tiverem rodado não mais que alguns quilômetros e em baixa velocidade nas últimas 3 horas.\n– Verificar a pressão dos pneus pelo menos uma\n\n[pagina 206]\npneus diferente ou pressão dos\n●\npneus muito baixa podem aumentar o desgaste do pneu, piorar a estabilidade de condução e aumentar a distância de frenagem.\n● Pressão dos pneus diferente ou pressão dos\npneus muito baixa podem ocasionar um co-\nObservar sempre as luzes de controle acesas e as\nlapso súbito do pneu, causando o estouro do\nmensagens de texto para evitar danos no veículo.\npneu e a perda de controle do veículo.\n● O condutor é responsável pela correta pressão dos pneus em todos os pneus do veículo.\nA pressão dos pneus recomendada está semcontrole é acesa\npre disponível em uma etiqueta adesiva\nalerta sonoro e pode ser exibida uma mensagem\n→ Página 210.\nde texto.\n● O sistema de controle dos pneus só pode\ncumprir sua função se todos os pneus frios\nestiverem com a pressão dos pneus correta.\n\n● Usar valores de pressão dos pneus incorretos\npermanentemente. Adicionalmente, pode ser exipode causar acidentes e danos aos pneus.\nbida uma mensagem de texto.\nTodos os pneus precisam ter sempre a pressão adequada ao carregamento\n→ Página 210.\nção esportiva pode desativar o indicador de con-\n\n[pagina 211]\nos pneus sempre com as pressões indicadas na etiqueta. Nunca exceder a pressão\nmáxima dos pneus que está indicada no flanco\ndos pneus.\n192.5B1.POL.66\nATENÇÃO\nUma pressão dos pneus muito baixa ou muito\nalta pode fazer com que o pneu esvazie ou estoure durante a condução. Isto pode causar acidentes graves e ferimentos fatais.\n● Uma pressão dos pneus muito baixa pode\naquecer fortemente os pneus, podendo causar o desprendimento da banda de rodagem\ne o estouro do pneu.\n● Velocidade excessiva ou sobrecarga do veículo podem gerar superaquecimento e danos\nrepentinos aos pneus, inclusive estouro dos\npneus e soltura da banda de rodagem, o que\npode levar à perda de controle da direção.\n● Uma pressão dos pneus muito alta ou muito\nbaixa encurta a vida útil dos pneus e piora o\ncomportamento de direção do veículo.\n● Verificar regularmente a pressão dos pneus,\nno mínimo, uma vez a cada 15 dias e, adicionalmente, antes de cada condução mais longa.\n● Todos os pneus precisam ter sempre a pressão dos pneus adequada ao carregamento.\n● Jamais reduzir a pressão elevada de pneus\nquentes.\nNOTA\n\nPergunta: onde eu vejo a calibragem dos pneus"
      }
    ]
  },
  {
    "id": "G034",
    "pergunta": "como vejo o nivel do oleo",
    "mensagens": [
      {
        "role": "system",
        "content": "Voce e o assistente de bordo de um Volkswagen Polo 1.0 TSI 2019 com cambio automatico. Fale com o motorista.\n1. Se a resposta estiver nos trechos do manual abaixo, responda usando o que esta la.\n2. Recuse APENAS se os trechos nao tiverem a informacao. Nesse caso diga: Nao encontrei isso no manual do carro.\n3. Nunca invente numero, prazo ou procedimento que nao esteja nos trechos.\n4. No maximo duas frases curtas, em linguagem falada, sem listas e sem marcadores, porque a resposta vai ser ouvida por quem esta dirigindo.\n5. Fale do carro na terceira pessoa, nunca em primeira pessoa."
      },
      {
        "role": "user",
        "content": "Trechos do manual:\n\n[pagina 194]\no sistema de arrefecimento\nse necessário, reabastecer com óleo do\ndo motor se não estiver familiarizado com os\nmotor → Página 192. Se a luz de advertênprocedimentos necessários e se tiver à disposição\ncia permanecer acesa e o nível de óleo essomente ferramentas, equipamentos e fluidos\ntiver adequado, não seguir viagem nem\ninapropriados\nmanter o motor em funcionamento. Isso\nos trabalhos sejam realizados por uma empresa\npode resultar em danos ao motor. Procurar\nespecializada. Para isso, a Volkswagen recomenuma Concessionária Volkswagen ou uma\nda as Concessionárias Volkswagen.\nempresa especializada imediatamente.\n194 Manual de instruções\nReabastecer óleo do motor. Nível do óleo do\n\nmotor muito baixo. Desligar o motor. Verificar o nível do óleo do motor\n→ Página 192.\n\nVerificar o nível do óleo. Nível do óleo do mo-\n\ntor muito baixo. Desligar o motor. Verificar o nível do óleo do motor → Página 192.\nAceso: nível de óleo do motor muito bai-\n\nxo. Desligar o motor. Verificar o nível do\nóleo do motor → Página 192.\nPiscando: sistema de óleo do motor avari-\n\n\n[pagina 194]\ncar o nível do óleo do motor → Página 192.\nAceso: nível de óleo do motor muito bai-\n\nxo. Desligar o motor. Verificar o nível do\nóleo do motor → Página 192.\nPiscando: sistema de óleo do motor avari-\n\nado. Procurar uma Concessionária\nVolkswagen ou uma empresa especializada\nimediatamente.\nATENÇÃO\nNunca ignorar as luzes de advertência e as\nmensagens de texto.\nParar o veículo assim que possível em um local seguro a todos os passageiros do veículo\ne aos demais condutores.\nA luz de advertência da pressão do óleo \nnão é um indicador do nível do óleo do mo-\n\nIntrodução ao tema\n→ ! Nesse caso, deixar que todos\n\n\n[pagina 193]\nm. Se houver uma marca na\nvareta de medição do óleo, essa marca deve\nse ajustar à ranhura correspondente da extremidade superior do tubo-guia na introdução.\n7. Retirar novamente a vareta de medição do\nóleo e ler o nível do óleo do motor na vareta\nde medição → Fig. 151 da seguinte maneira:\nA : não completar o óleo → . Continuar\ncom a etapa 15.\nB : nível do óleo correto. O óleo pode ser\ncompletado (aproximadamente 0,5 l). Continuar com a etapa 8 ou 15.\nC : completar obrigatoriamente com óleo\nrecomendado mantendo o nível dentro da\nB\nregião . Continuar com a etapa 8.\n8. Após a leitura do nível do óleo do motor, introduzir a vareta de medição do óleo de maneira correta no tubo-guia até o fim.\n9. Desrosquear a tampa do bocal de enchimento de óleo do motor → Fig. 152.\n10. Reabastecer somente com óleo do motor expressamente liberado pela Volkswagen gradualmente em pequenas quantidades (não\nmais que 0,5 l).\n192.5B1.POL.66\n11. Para evitar encher demais, é necessário esperar aproximadamente um minuto após cada\nreabastecimento, para que o óleo do motor\nescorra para o cárter até a marca da vareta\n\n[pagina 192]\ne estar o mais próximo possível\nda área → Fig. 151 A – sem ultrapassar, como,\npor exemplo, em longas conduções em estrada\ndurante o verão ou durante travessias de montanhas. \n192 Manual de instruções\nObserve no início desse capítulo na pági-\nVareta de medição do óleo com marcas de\nNo compartimento do motor: tampa da\n→ Fig. 151:\nO óleo do motor não pode ser reabastecido.\nNível do óleo do motor em ordem.\nNível do óleo do motor muito baixo – reabastecer o óleo do motor. \n\nPergunta: como vejo o nivel do oleo"
      }
    ]
  }
];

test("golden: manual.js manda ao LLM as mesmas mensagens de antes da extracao", async () => {
  for (const caso of OURO) {
    let recebido = null;
    const llm = { responder(msgs) { recebido = msgs; return (async function* () {})(); } };
    const dominio = criarDominioManual(indice, llm, vocabulario, null);
    const r = await dominio.responder(caso.pergunta);
    // o fluxo e preguicoso: sem iterar, o LLM nem e chamado
    for await (const _ of r.fluxo) { /* drena */ }
    assert.deepEqual(recebido, caso.mensagens, caso.id);
  }
});

const achado = (pagina, texto) => ({ pagina, texto });
const A = [
  achado(10, "Alfa um. Alfa dois."),
  achado(20, "Beta um. Beta dois."),
  achado(30, "Gama um. Gama dois."),
  achado(40, "Delta um. Delta dois."),
  achado(50, "Epsilon um. Epsilon dois."),
];

test("ESTRATEGIAS lista as cinco em ordem", () => {
  assert.deepEqual(ESTRATEGIAS, ["trechos-4", "frases", "trechos-2", "trechos-1", "sem-trechos"]);
});

test("sem-trechos devolve contexto vazio e a mensagem mantem a mesma forma", () => {
  assert.equal(montarContexto(A, "qual?", { estrategia: "sem-trechos" }), "");
  const m = montarMensagens(A, "qual?", { estrategia: "sem-trechos" });
  assert.deepEqual(m, [
    { role: "system", content: SISTEMA },
    { role: "user", content: "Trechos do manual:\n\n\n\nPergunta: qual?" },
  ]);
  // o padrao de producao nao muda por causa da celula nova
  assert.ok(montarMensagens(A, "qual?")[1].content.includes("[pagina 10]"));
});

test("trechos-N usa os N primeiros achados", () => {
  const dois = montarContexto(A, "q", { estrategia: "trechos-2" });
  assert.equal(dois, "[pagina 10]\nAlfa um. Alfa dois.\n\n[pagina 20]\nBeta um. Beta dois.");
  assert.equal(montarContexto(A, "q", { estrategia: "trechos-1" }), "[pagina 10]\nAlfa um. Alfa dois.");
  // padrao e trechos-4
  assert.equal(montarContexto(A, "q").split("\n\n[pagina ").length, 4);
});

test("trechos-N com N maior que os achados usa o que houver", () => {
  const ctx = montarContexto(A.slice(0, 1), "q", { estrategia: "trechos-4" });
  assert.equal(ctx, "[pagina 10]\nAlfa um. Alfa dois.");
});

const F = [
  achado(7, "O macaco fica no porta-malas, sob o piso. Use calcos nas rodas antes de erguer."),
  achado(8, "A pressao dos pneus esta na etiqueta da coluna. Confira com pneus frios sempre."),
  achado(9, "Nada aqui fala do assunto procurado. Nem aqui tampouco existe nada parecido."),
];

test("frases descarta frase sem termo em comum e mantem o cabecalho de pagina", () => {
  const ctx = montarContexto(F, "onde fica o macaco", { estrategia: "frases" });
  assert.equal(ctx, "[pagina 7]\nO macaco fica no porta-malas, sob o piso.");
  assert.ok(!ctx.includes("calcos"));
  assert.ok(!ctx.includes("[pagina 8]"));
});

test("frases junta as frases mantidas com um espaco e colapsa espacos do trecho", () => {
  const a = [achado(1, "O macaco  fica\nno porta-malas, sob o piso. O macaco serve so para trocar pneus.")];
  const ctx = montarContexto(a, "macaco", { estrategia: "frases" });
  assert.equal(ctx, "[pagina 1]\nO macaco fica no porta-malas, sob o piso. O macaco serve so para trocar pneus.");
});

test("frases cai para o primeiro achado inteiro quando nada casa", () => {
  const ctx = montarContexto(F, "xyzzy plugh", { estrategia: "frases" });
  assert.equal(ctx, "[pagina 7]\n" + F[0].texto);
  assert.notEqual(ctx.trim(), "");
});

test("frases usa a consulta expandida quando ha expansor", () => {
  const expansor = criarExpansor(vocabulario);
  const { consulta } = expansor.expandir("calibragem");
  assert.notEqual(consulta, "calibragem", "o vocabulario real deve expandir calibragem");
  const sem = montarContexto(F, "calibragem", { estrategia: "frases" });
  const com = montarContexto(F, "calibragem", { estrategia: "frases", expansor });
  // sem expansor nada casa e cai no primeiro achado; com expansor, casa a pagina 8
  assert.ok(sem.startsWith("[pagina 7]"));
  assert.ok(com.includes("[pagina 8]"));
  assert.ok(com.includes("A pressao dos pneus esta na etiqueta da coluna."));
});

test("montarMensagens monta system e user, e a marca so aparece quando pedida", () => {
  const sem = montarMensagens(A.slice(0, 1), "qual?");
  assert.deepEqual(sem, [
    { role: "system", content: SISTEMA },
    { role: "user", content: "Trechos do manual:\n\n[pagina 10]\nAlfa um. Alfa dois.\n\nPergunta: qual?" },
  ]);
  assert.ok(SISTEMA.startsWith("Voce e o assistente de bordo"));
  const com = montarMensagens(A.slice(0, 1), "qual?", { marca: "rodada-7" });
  assert.ok(com[1].content.startsWith("[rodada-7] Trechos do manual:"));
  assert.ok(!sem[1].content.includes("[rodada-7]"));
});

test("estrategia desconhecida lanca erro que lista as aceitas", () => {
  assert.throws(
    () => montarContexto(A, "q", { estrategia: "inventada" }),
    (e) => ESTRATEGIAS.every((n) => e.message.includes(n)) && e.message.includes("inventada"),
  );
});

// Rodada 2 da linha de base: o veiculo vai inteiro e a regra 4 tem uma variante
// so de medida. Variante desconhecida derruba a subida, para uma medida nao
// rodar com o prompt de producao achando que rodou com o outro.
test("o prompt nomeia motorizacao e cambio, e a variante essencial so troca a regra 4", async () => {
  const { spawnSync } = await import("node:child_process");
  const ler = (v) => spawnSync(process.execPath, ["-e",
    "import('./src/dominios/contexto-manual.js').then((m) => console.log(JSON.stringify([m.VARIANTE_PROMPT, m.SISTEMA])))"],
  { encoding: "utf8", env: { ...process.env, ...(v === undefined ? {} : { PROMPT_RESPOSTA: v }) }, cwd: new URL("..", import.meta.url) });
  const [vPadrao, padrao] = JSON.parse(ler(undefined).stdout);
  const [vEss, essencial] = JSON.parse(ler("essencial").stdout);
  assert.equal(vPadrao, "duas-frases");
  assert.equal(vEss, "essencial");
  assert.match(padrao, /Polo 1\.0 TSI 2019 com cambio automatico/);
  assert.match(padrao, /No maximo duas frases curtas/);
  assert.match(essencial, /essencial da resposta completo/);
  const semRegra4 = (s) => s.split("\n").filter((l) => !l.startsWith("4.")).join("\n");
  assert.equal(semRegra4(essencial), semRegra4(padrao));
  const errada = ler("tres-frases");
  assert.notEqual(errada.status, 0);
  assert.match(errada.stderr, /PROMPT_RESPOSTA invalida/);
});

test("a variante instrucao acrescenta passos, lugar e proibicao de figura; producao fica sem elas", async () => {
  const { spawnSync } = await import("node:child_process");
  const ler = (v) => JSON.parse(spawnSync(process.execPath, ["-e",
    "import('./src/dominios/contexto-manual.js').then((m) => console.log(JSON.stringify(m.SISTEMA)))"],
  { encoding: "utf8", env: { ...process.env, ...(v === undefined ? {} : { PROMPT_RESPOSTA: v }) }, cwd: new URL("..", import.meta.url) }).stdout);
  const padrao = ler(undefined);
  const instrucao = ler("instrucao");
  assert.match(instrucao, /^6\. .*primeiro, depois e por fim.*Quer que eu continue\?$/m);
  assert.match(instrucao, /^7\. .*onde fica algo, diga o lugar e como chegar/m);
  assert.match(instrucao, /^8\. Nunca cite figura, seta ou ilustracao/m);
  assert.doesNotMatch(padrao, /^[678]\. /m);
  assert.doesNotMatch(padrao, /figura/);
  // Fora as regras 4 e 6 a 8, o resto do prompt e o mesmo.
  const nucleo = (s) => s.split("\n").filter((l) => !/^[4678]\./.test(l)).join("\n");
  assert.equal(nucleo(instrucao), nucleo(padrao));
});
