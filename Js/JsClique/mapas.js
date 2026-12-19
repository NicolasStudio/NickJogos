// =============================================================
//  Bichingrafia — o mundo: mapas, mato alto, pessoas e placas
// -------------------------------------------------------------
//  Cada mapa é uma lista de linhas; cada letra é um quadrado de 32 px:
//   . grama   = trilha   ~ água   b ponte   T árvore   o pedra   * flores
//   H casa (3×3, D = porta)   l lava   P placa   S início do jogo
//   letras de "areas": mato alto (com os Bichins daquele lugar)
//   letras de "pessoas": quem está no mapa (o chão embaixo é grama ou trilha)
//  Os mapas se ligam pelas bordas: "saidas.leste" leva para outro mapa quando o
//  jogador sai pela direita (d = quantas linhas descer/subir na chegada).
//  % poça tóxica (bloqueia; %% = poça grande).
//  R porta de prédio (o prédio é um "objeto" do mapa).
//  Q entrada de caverna e E saída iluminada: "portas" leva para um ponto exato de outro mapa.
// =============================================================
(() => {
const CS = window.CS;

// aparência de cada tipo de mato (textura do chão e cores da cena da foto)
CS.ESTILOS_MATO = {
  campina: { textura: "mato-campina", ceu: ["#9fdcff", "#e8f8ff"], chao: "#7cc063", mato: "#4f9a3c" },
  mata:    { textura: "mato-campina", ceu: ["#8fcf9f", "#dff3e2"], chao: "#4f8a4a", mato: "#2f6f3a" },
  brejo:   { textura: "mato-brejo",   ceu: ["#a8d8d0", "#e6f5ef"], chao: "#5f9e8a", mato: "#3d7a66" },
  lixao:   { textura: "mato-brejo",   ceu: ["#c9d49a", "#eef2d6"], chao: "#7d8a3a", mato: "#5a6a22" },
  vulcao:  { textura: "mato-vulcao",  ceu: ["#ffc59e", "#ffe9d6"], chao: "#a8643d", mato: "#7d3f22" },
  // caverna: não tem mato alto, os Bichins aparecem no chão todo (semMato)
  // chance e passosMin: na caverna o chão todo é área de encontro, então a chance por passo é menor
  caverna: { semMato: true, chance: 0.05, passosMin: 6, ceu: ["#4a4458", "#7a7290"], chao: "#5a5049", mato: "#3a332c" },
  usina:   { semMato: true, chance: 0.05, passosMin: 6, ceu: ["#3a4a3a", "#6a8a62"], chao: "#4b525a", mato: "#2e3338" },
  magma:   { semMato: true, chance: 0.05, passosMin: 6, ceu: ["#5a2a1a", "#a8543a"], chao: "#4a3028", mato: "#2e1c16" },
};
CS.CHANCE_ENCONTRO = 0.14;   // a cada passo no mato alto
CS.MAPA_INICIAL = "vila";

// ---------- Dona Ipê: primeira batalha (vem até o jogador no primeiro passo) ----------
const IPE = {
  id: "ipe", nome: "Dona Ipê", folha: "ipe", camisa: "#3f7d4f", cabelo: "#dcdcdc", dir: 0,
  vemNoInicio: true, cartasContra: true, maxCartas: 1,
  falaDesafio: (nome, rival) => [`Ei, ${nome}! Espere aí!`,
    "Antes de sair fotografando por aí, que tal uma batalha de cartas? É o melhor jeito de aprender.",
    `Eu vou de ${rival}. Uma carta contra uma carta. Preparado?`],
  venceu: "Muito bem! Vocês dois formam uma ótima dupla. Agora sim, o vale é todo seu!",
  perdeu: "Quase! Use o golpe com ▲: ele tira bem mais vida. Fale comigo quando quiser a revanche.",
  depoisDaVitoria: [
    "Agora sim! Saia por aí, explore e fotografe tudo o que encontrar.",
    "Siga a trilha para o leste: ela passa pela campina, chega no Rio Grande e entra na Mata Fechada. Depois da mata fica o vulcão.",
    "Cada lugar tem os seus Bichins. Se não achar um, procure em outro mato!",
    "Fotografar o mesmo Bichim de novo dá pontos para a carta dele, e com pontos ele evolui.",
    "No álbum dá para montar um baralho com até 3 cartas. Os treinadores do caminho vão testar você!",
    "Ah, e mais uma coisa: essa sua câmera é bem velhinha…",
    `Tire ${CS.CAMERAS[0].meta} fotos perfeitas com ela e volte aqui. Eu tenho uma melhor guardada para você!`,
    "Se esquecer de alguma coisa, é só vir falar comigo."],
  conversa(e) {
    // missão da câmera cumprida: troca pela próxima e passa a nova missão
    const cam = CS.cameraAtual();
    if (cam.meta && (e.perfeitas || 0) >= cam.meta) {
      e.camera = (e.camera || 0) + 1; e.perfeitas = 0; CS.salvar();
      const nova = CS.cameraAtual();
      return [`${cam.meta} fotos perfeitas?! Você merece coisa melhor que essa ${cam.nome.toLowerCase()}.`,
        `Tome, ${nova.icone} uma ${nova.nome}! A mira é maior e o foco é mais rápido${nova.filme > cam.filme ? ", e cabe mais filme" : ""}.`,
        nova.meta ? `Novo desafio: ${nova.meta} fotos perfeitas com ela. Depois volte aqui!` : "Essa é a melhor câmera que eu tenho. Agora o vale é todo seu!"];
    }
    const lembrete = cam.meta ? [`Como vai a missão? ${e.perfeitas || 0} de ${cam.meta} fotos perfeitas com a ${cam.nome.toLowerCase()}.`] : [];
    return lembrete.concat(this.conversaNormal(e));
  },
  conversaNormal(e) {
    const especies = new Set(e.cartas.map((c) => c.especie)).size, total = CS.ORDEM.length;
    const vencidos = CS.treinadoresVencidos(e);
    if (especies < 4) return [`Já tem ${especies} Bichim${especies === 1 ? "" : "s"} no álbum? Que começo bonito!`,
      "O quintal aqui da vila é bom para começar. Depois siga a trilha para o leste.",
      "Dica de velha fotógrafa: espere o foco ficar verde. Foto perfeita vale mais pontos!"];
    if (vencidos < CS.TOTAL_TREINADORES) return [`${especies} de ${total} Bichins no álbum. Você leva jeito!`,
      "Se um golpe sair fraco, troque de carta. Tipo certo faz toda a diferença.",
      "Dizem que o Caio, o melhor treinador do vale, fica lá no alto do vulcão…"];
    if (especies < total) return ["Você venceu todo mundo! Estou orgulhosa.", `Mas ainda faltam ${total - especies} Bichins no seu álbum… eles estão por aí!`];
    return ["Álbum completo e nenhum treinador de pé… Você já é melhor fotógrafo que eu fui!"];
  },
};

// treinador comum: vê o jogador (visao = quantos quadrados à frente), vem até ele e desafia
const treinador = (id, nome, aparencia, cartas, fala, venceu, depois, extra = {}) => ({
  id, nome, ...aparencia, cartas, fala, venceu, depois, visao: 3,
  perdeu: "Hehe, ganhei! Treine mais um pouco e volte aqui.", ...extra,
});
// aparências (cores do boneco desenhado até cada um ganhar sprite)
const GAROTO = { camisa: "#3fa34d", cabelo: "#2b1a10", folha: "garoto" }, ESCOTEIRA = { camisa: "#c9a227", cabelo: "#7a3b12", folha: "escoteira" };
const MOCHILEIRO = { camisa: "#7a5230", cabelo: "#1d1d1d", folha: "mochileiro" }, NADADORA = { camisa: "#2bb3c0", cabelo: "#e0b040", folha: "nadadora" };
const GUARDA = { camisa: "#556b2f", cabelo: "#4a3020" }, CIENTISTA = { camisa: "#f0f0f0", cabelo: "#8a8a8a", folha: "marta" };

CS.MAPAS = {
  // ---------------- Vila Ipê: começo do jogo ----------------
  vila: {
    nome: "Vila Ipê",
    linhas: [
      "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
      "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
      "TT....T.......T..oT..T......T..T..TT",
      "TT.HHH......HHH......HHH.*.T......TT",
      "TT.HHH......HHH......HHH....*.*...TT",
      "TTTHDHTT.*..HDH..*...HDH.....*....TT",
      "TT*.I.S......=........=........T..TT",
      "TT..=........=........=....o......TT",
      "TT..=........=........=...........TT",
      "TT..=........=.....o..=.**........TT",
      "TT..=........=........=........P..TT",
      "TT..================================",
      "TT................=...............TT",
      "TT......*.......*.=....T.......T..TT",
      "TT.....T..........=..m...m...T....TT",
      "TT.*.~~~~~~.A......mmmmmmmm...1...TT",
      "TT..~~~~~~~~T......mmmmmmmmm......TT",
      "TTo.~~~~~~~~~.....mmmmmmmmmmm.....TT",
      "TT..~~~~~~~~......mmmmmmmmmmm..*..TT",
      "TT....~~~~~~....*..mmmmmmmmm....T.TT",
      "TT.............T.....mmmm........*TT",
      "TT..........T.o.........T.T.......TT",
      "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
      "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
    ],
    areas: { m: { estilo: "campina", nome: "Quintal da Vila", tabela: [["minhoca", 40], ["tatu", 30], ["joaninha", 15], ["folhuja", 15]] } },
    pessoas: {
      I: IPE,
      A: { id: "tito", nome: "Tito", ...GAROTO, dir: 3,
           falas: ["Meu pai disse que no fim da trilha tem um rio enorme, com uma enguia que solta choque!", "Eu ainda não posso ir sozinho… mas você pode!"] },
      1: treinador("dudu", "Dudu", GAROTO, [{ especie: "minhoca", bonus: 0.85 }],
           ["Ei, você é novo por aqui? Eu também acabei de ganhar minha primeira carta!", "Vamos batalhar!"],
           "Puxa… sua carta é forte mesmo!", "Vou fotografar mais minhocas no quintal e volto mais forte!", { dir: 1, visao: 3 }),
    },
    placas: { "31,10": "→ Trilha da Campina\nE depois dela, o Rio Grande." },
    saidas: { leste: { mapa: "trilha", d: 0 } },
  },

  // ---------------- Trilha da Campina ----------------
  trilha: {
    nome: "Trilha da Campina",
    linhas: [
      "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
      "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
      "TT...........T.1.mmmmmmmm......T......TT....T.T.*..T.TT.TTTTTTTT",
      "TT.TT.....T......mmmmmmmmm..T.TTT......~~~~*.To..*..T...TTTTTTTT",
      "TTo...........................T......~~~~~~~....T..mmmmmTTTTTTTT",
      "TT.T..T..====================.TT.......~~~~.......mmmmmmTTTTTTTT",
      "TT.....*.=..................=......................mmmmmTTTTTTTT",
      "TT.....T.=......mmm.mm...TT.=.......o..T......*.....m...TTTTTTTT",
      "TT**.....=....mmmmmmmmm.*...=.........TT..T..T..........TTTTTTTT",
      "TTT.*....=...mmmmmmmmmmm....=......mmmmm*.............P.TT.TTTTT",
      "TTP......=...mmmmmmmmmmm..T.=..2mmmmmmmmm.T...============L=====",
      "==========.T.T..mmmmmT......=...mmmmmmmmmm..T.=.........TTTTTTTT",
      "TT........T..TT.........*TT.=.*.mmmmmmmmm.3...=.........TTTTTTTT",
      "TT.o.TT..*....T...T......T..=...TT.mmmm.......=..TmmmmmmTTTTTTTT",
      "TTTmmmmm..........o.........=.................=..*mmmmmmTTTTTTTT",
      "TTmmmmmmm..T..mm..TT........===================.mmmmmmmmTTTTTTTT",
      "TTmmmmmmm...mmmmmmmT....T........................mmmmmmmTTTTTTTT",
      "TTmmmmmm....mmmmmmmm..........*...T.......**.......mmmmmTTTTTTTT",
      "TT.mmmmm*..Tmmmmmmm..T..o........mmmmmmmmmmm....T.......TTTTTTTT",
      "TT..T..........mT.......o.o*.T..mmmmmmmmmmmmmT....T.o...TTTTTTTT",
      "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
      "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
    ],
    areas: { m: { estilo: "campina", nome: "Campina", tabela: [["folhuja", 30], ["arara", 25], ["coelho", 25], ["brotinho", 20]] } },
    pessoas: {
      1: treinador("juca", "Juca", GAROTO, [{ especie: "tatu" }],
           ["Parado aí! Ninguém passa por esta trilha sem batalhar comigo!"],
           "Tá bom, tá bom… pode passar.", "Os tatus daqui são os mais duros do vale!", { dir: 0 }),
      2: treinador("bia", "Bia", ESCOTEIRA, [{ especie: "folhuja" }, { especie: "arara" }],
           ["Sou escoteira e já fotografei metade da campina!", "Mostra o seu baralho!"],
           "Uau! Vou ter que treinar mais.", "Sabia que a corujinha Folhuja gosta das moitas perto das árvores?", { dir: 1 }),
      3: treinador("tonho", "Tonho", MOCHILEIRO, [{ especie: "joaninha" }, { especie: "tatu", bonus: 1.05 }],
           ["Estou subindo a trilha faz três dias. Uma batalha para descansar as pernas?"],
           "Boa! Você batalha melhor do que eu caminho.", "Lá na frente tem uma garota que não deixa ninguém passar sem batalhar…", { dir: 0 }),
      L: { id: "lia", nome: "Lia", folha: "lia", camisa: "#d9643a", cabelo: "#5a2e14", dir: 1,
           cartas: [{ especie: "garoa" }, { especie: "folhuja", bonus: 1.05 }],
           fala: ["Ei! Você também fotografa Bichins?", "Esta trilha leva ao Rio Grande… mas só passa quem me vencer!"],
           venceu: "Uau, suas fotos são ótimas! Toma, pode passar.",
           perdeu: "Hehe, treina mais um pouco e volta aqui!",
           depois: "Boa batalha! Dizem que no rio aparece uma enguia rara…",
           saiDoCaminho: [0, -1] },
    },
    placas: { "2,10": "Trilha da Campina\n← Vila Ipê · Rio Grande →", "54,9": "Rio Grande →\n(Atenção: tem uma treinadora no caminho!)" },
    saidas: { oeste: { mapa: "vila", d: 0 }, leste: { mapa: "rio", d: 0 } },
  },

  // ---------------- Rio Grande (e o lixão no canto) ----------------
  rio: {
    nome: "Rio Grande",
    linhas: [
      "TTTTTTTT=TTTTTTTTTT~~~~~TTTTTTTTTTTTTTTTTTTT",
      "TTTTTTTT=TTTTTTTTTT~~~~~TTTTTTTTTTTTTTTTTTTT",
      "TT......=..o.......T~~~~~......uuuuuuuuuuuTT",
      "TT......=pppp.......~~~~~......uuuuuuuuuuuTT",
      "TT...ppp=ppppp......~~~~~.TT...uuuuuuuuuuuTT",
      "TT...ppp=pppppp....T~~~~~T...o.uuuuuuuuuuuTT",
      "TT...ppp=ppppp......~~~~~......uuuuuuuuuuuTT",
      "TT..o..p=pppp..T....~~~~~.o.T..uuuuuuuuuuuTT",
      "TT......=.......T..~~~~~o.....TuuuuuuuuuuuTT",
      "TT.P....=..........~~~~~.......uuuuuRuuuuuTT",
      "===================bbbbb==============.P..TT",
      "TT................~~~~~T......=...........TT",
      "TT.T...T..........~~~~~.o.....=...........TT",
      "TT......T...T1..B.~~~~~.T.....=.....T.....TT",
      "TT........p.pp....~~~~~.......=...........TT",
      "TT....Tppppppppp.*~~~~~....p*.=..2p.p.....TT",
      "TT..T..pppppppppp.~~~~~....pp.=.Tpppppp...TT",
      "TT....pppppppppp...~~~~~..ppp.=.Tpppppppp.TT",
      "TT.....pppppppppp..~~~~~..ppp.=.ppppppppp.TT",
      "TT.T...pppppppp..T.~~~~~..ppp.=.ppppppppp.TT",
      "TT...T...p.p.p.....T~~~~~.ppp.=.ppppppppp.TT",
      "TT..............oT..~~~~~.ppp.=.opppppppp.TT",
      "TT...............*T.~~~~~.pp..=..ppppppp..TT",
      "TT...............*..~~~~~..p..=...T.......TT",
      "TTo.............o...~~~~~..T..=.T.....3.o.TT",
      "TT..............T...~~~~~...T.=...........TT",
      "TT......*...P......~~~~~......=...........TT",
      "TT......*.=========bbbbb====================",
      "TT.o......=........~~~~~..................TT",
      "TT..nn.nnn=n.o....~~~~~.T.o............T..TT",
      "TT.onnnnnnnnn.T.T.~~~~~...................TT",
      "TTn.nnnnnnnnnn~~~o~~~~~..........T........TT",
      "TT.nnnnnnnnnnn~~~.~~~~~.............T.....TT",
      "TT..o.nnnnn...~~~.~~~~~................T..TT",
      "TTTTTTTTTTTTTTTTTT~~~~~TTTTTTTTTTTTTTTTTTTTT",
      "TTTTTTTTTTTTTTTTTTT~~~~~TTTTTTTTTTTTTTTTTTTT",
    ],
    areas: {
      p: { estilo: "brejo", nome: "Margem do Rio", tabela: [["garoa", 45], ["minhoca", 20], ["brotinho", 20], ["enguinho", 15]] },
      n: { estilo: "lixao", nome: "Lixão do Rio", tabela: [["gosma", 50], ["rolabosta", 30], ["minhoca", 20]] },
    },
    pessoas: {
      B: { id: "bento", nome: "Seu Bento", folha: "bento", camisa: "#4a6fb0", cabelo: "#cfcfcf", dir: 2,
           falas: ["Shhh… os peixes estão quase mordendo.", "A enguia que solta choque? Aparece na beira do rio, mas é rara. Tem que ter paciência de pescador!",
             "E não vá para o lixão lá embaixo… tem uma gosma brilhante que apareceu depois que jogaram uns barris por lá."] },
      1: treinador("rita", "Rita", NADADORA, [{ especie: "garoa" }, { especie: "enguinho" }],
           ["Acabei de sair da água e já quero uma batalha!"], "Você nada bem nas batalhas!", "A Garoa adora as moitas da margem.", { dir: 3, visao: 2 }),
      2: treinador("chico", "Seu Chico", { camisa: "#c0392b", cabelo: "#6b4a2b" }, [{ especie: "enguinho", bonus: 1.05 }, { especie: "garoa", bonus: 1.05 }],
           ["Ei! Você espantou meus peixes!", "Três horas esperando uma mordida… agora vai ter que batalhar comigo!"],
           "Hunf! Pelo menos você luta melhor do que eu pesco.",
           ["Hahaha! Tá bom, tá bom, perdi feio!", "Do outro lado da ponte de baixo fica o caminho para a Mata Fechada.", "E se vir um peixe grande por lá, não espanta, viu?"],
           { dir: 1, visao: 2, folha: "chico" }),
      3: treinador("kaique", "Kaique", GAROTO, [{ especie: "coelho", bonus: 1.05 }, { especie: "garoa", bonus: 1.1 }],
           ["Ninguém entra na Mata Fechada sem passar por mim!"], "Tá, pode ir… mas cuidado com o guarda.", "O guarda da mata só deixa passar quem já tem bastante Bichim no álbum.", { dir: 0, visao: 2 }),
    },
    placas: { "39,10": "Usina Velha\nFechada. Perigo: radiação!\n(dizem que uns papagaios moram lá dentro)", "3,9": "Rio Grande\n↑ Lagoa Azul · ← Trilha da Campina\nMata Fechada → (pela ponte de baixo)", "12,26": "LIXÃO DO RIO\nProibido jogar lixo!\n(alguém não leu esta placa…)" },
    saidas: { oeste: { mapa: "trilha", d: 0 }, leste: { mapa: "mata", d: 0 }, norte: { mapa: "lagoa", d: 0 } },
    // prédio grande desenhado por cima do mapa (pé no quadrado x, y); R é a porta
    objetos: [{ nome: "usina", x: 36, y: 9 }],
    portas: { "36,9": { mapa: "usina", x: 15, y: 13, dir: 3 } },
  },

  // ---------------- Mata Fechada ----------------
  mata: {
    nome: "Mata Fechada", tom: "rgba(10, 45, 25, 0.22)",
    linhas: [
      "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
      "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
      "TTTTTTQTTTTTTTTTTTTTTT..uUu..TTTTTTTTTTTTTTTTTTTTT",
      "TTTTT*.TTTTTTTTTTTTTT.qqq.qqq.TTTTTTTTTTTTTTTTTTTT",
      "TTT.kkkkkTTTTTTTTTTTT.qqqqqqq.TTTTTTTTTT====G=====",
      "TTT*kkkkkkTTTTTTTTTTT..qqqqq..TTTTTTTTTT=TTT.TTTTT",
      "TTo.kkkkk.TTTTTTTTTTTT...q...TTTTTTTTTTT=TTTTTTTTT",
      "TTT*..=...TTTTTTTTTTTTTTT.TTTTTTTTTTTTTT=TTTTTTTTT",
      "TTT....=.*TTTTTTTT=============TTTTTTTTT=TTT...TTT",
      "TTTTT.T.=TTTTTTTTT=TTTTTTTTTTT=TTTTTTTTT=TT...o.TT",
      "TTTTTTTT=TTTTTTTTT=TTTT.TTTTTT=TTTTTTTTT=====k..TT",
      "TTTTTTTT=TTT*..oTT=TT....k*.TT=.2TTTTTTT=TT.kkko.T",
      "TTTTTTTT=T.kkk..TT=T.kkkkkk..T=TTTTTTTTT=TT.kkkkTT",
      "TTTTTTTT=Tkkkkk..T=T.kkkkkkk.T=TTTTTTTTT=TT.kkk.TT",
      "TTTTTTTT=.kkkk=====.1.kkkkkk.T=TTTTTTTTT=TT..k.TTT",
      "TTTTTTTT=Tkkkkkk.T=TT...k..oTT=TTTTTTTTT=TTTTTTTTT",
      "TTTTTTTT=T.kkk*..T=TTTTTTTTTTT===========TTTTTTTTT",
      "TTTTTTTT=TT.*..TTT=TTTTTTTTTTTTTTTT.TTTT=TTTTTTTTT",
      "TTTTTTTT=TTTTTTTTT=TTTTTTTTTTTTTTTT3TTTT=TTTTTTTTT",
      "TTTTTTTT=TTTTTTTTT=TTTTTTTTTTTTTTTTTTTTT=TTTTTTTTT",
      "TTTTTTTT===========TTTTTTTTTTTTTTTTTTTTT=TTTTTTTTT",
      "TTTTTTTT=TTTTTTTTT=TTTTTTTTTTTTTTT......=TTTTTTTTT",
      "TTTTTTTT=TTTTTTTTT=TTT.TTTTTTTTTTT*..====.TTTTTTTT",
      "TTTTTTTT=TTTTTTTTT=TT........TTTTo.kkkkk..TTTTTTTT",
      "TTTTTTTT=TTTTTTTTT=.....k.....TT...kkkkkk..TTTTTTT",
      "TTTTTTTT=TTTTTTTTT====kkkkkkkk.TT.kkkkkkk.TTTTTTTT",
      "TTPTTTTT=TTTTTTTTTT..kkkkkkkkk.TT..kkkkkkTTTTTTTTT",
      "=========TTTTTTTTTTT..kkkkkkTTTTTTT.kkkkTTTTTTTTTT",
      "TTTTTTTTTTTTTTTTTTTTTTTT.TTTTTTTTTTTTTTTTTTTTTTTTT",
      "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
      "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
      "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
    ],
    areas: {
      k: { estilo: "mata", nome: "Mata Fechada", tabela: [["folhuja", 30], ["mariposa", 25], ["brotinho", 25], ["rolabosta", 20]] },
      // clareira escondida: o Itazinho é difícil de achar (aparece pouco)
      q: { estilo: "mata", nome: "Clareira do Totem", tabela: [["folhuja", 48], ["mariposa", 47], ["totem", 5]] },
    },
    pessoas: {
      1: treinador("lu", "Lu", ESCOTEIRA, [{ especie: "folhuja", estagio: 1 }, { especie: "mariposa" }],
           ["Me perdi na mata… mas achei você! Batalha?"], "Ufa, pelo menos a batalha foi divertida!", "Se se perder, siga a trilha de terra.", { dir: 1, visao: 2, saiDoCaminho: [0, -1] }),
      2: treinador("beto", "Beto", MOCHILEIRO, [{ especie: "rolabosta" }, { especie: "tatu", estagio: 1 }],
           ["Acampei aqui para fotografar besouros. Quer ver o meu melhor?"], "Seu baralho é mais duro que casca de besouro!", "O Rola-Bosta vive empurrando bolinhas pela mata.", { dir: 1, visao: 2 }),
      3: treinador("mateus", "Mateus", MOCHILEIRO, [{ especie: "brotinho", estagio: 1 }, { especie: "folhuja" }, { especie: "rolabosta", bonus: 1.05 }],
           ["Três cartas contra as suas. Topa?"], "Você é bom mesmo… o guarda vai deixar você passar.", "Depois do guarda fica a encosta do vulcão. Lá é quente!", { dir: 3, visao: 2 }),
      G: { id: "guarda", nome: "Guarda Severino", ...GUARDA, folha: "severino", dir: 1, saiDoCaminho: [0, 1],
           bloqueio: {
             minimo: 5,
             falaBloqueio: (n) => ["Alto lá! Depois daqui fica a Encosta do Vulcão. É perigoso.",
               `Só deixo passar fotógrafo experiente: volte quando tiver pelo menos 5 Bichins diferentes no álbum. Você tem ${n}.`],
             falaLibera: ["Hum… 5 Bichins diferentes no álbum? Você é experiente mesmo.", "Pode passar. E cuidado com a lava!"],
             depois: ["Boa sorte na encosta. Dizem que o Caio treina lá no alto."] } },
    },
    placas: { "25,2": "Um totem antigo, coberto de musgo.\nDizem que um Bichim de pedra cochila nesta clareira… mas quase ninguém o vê.", "2,26": "Mata Fechada\nNão saia da trilha!\nEncosta do Vulcão → (pelo posto do guarda)" },
    saidas: { oeste: { mapa: "rio", d: 0 }, leste: { mapa: "encosta", d: 30 } },
    portas: { "6,2": { mapa: "gruta", x: 5, y: 25, dir: 2 } },
  },

  // ---------------- Encosta do Vulcão ----------------
  encosta: {
    nome: "Encosta do Vulcão", chao: "chao-vulcao", arvore: "arvore-queimada", pedra: ["pedra-vulc-1", "pedra-vulc-2", "pedra-vulc-3"], tom: "rgba(140, 55, 20, 0.08)",
    linhas: [
      "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
      "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
      "TT.............ooooooooooo......uQu...TT",
      "TT...........ooolllllllllooo..........TT",
      "TT..........ooolllllllllllloo........TTT",
      "TT.lll.o....oollllllllllllloo.........TT",
      "TTlllll...o..oolllllllllllloo.........TT",
      "TT.lll......ooolllllllllloo....o......TT",
      "TTo.o......oTo.ooooooooooo....o.T.....TT",
      "TT.........T........C.....o....o......TT",
      "TT....o.....T.............o...........TT",
      "TT...vvvv.o.........=.P........vvvvv..TT",
      "TT..vvvvv.o.........=.........vvvvvv..TT",
      "TT.vvvvvvvT.=========......o..vvvvvvvTTT",
      "TT.vvvvvvv..=.................vvvvvvv.TT",
      "TT..vvvvvv..=......T....lll...vvvvvvvvTT",
      "TT..vvvvvv..=...o.......llll..vvvvvvv.TT",
      "TT...vvvv...=..3......o.lll....vvvv...TT",
      "TT...o......=.....o............o......TT",
      "TTo.........=........................oTT",
      "TT..........===================......TTT",
      "TT.....T......................=...o.loTT",
      "TT.vvvvv.........o.o..vv......=....lllTT",
      "TTvvvvvvv..o....ovvvvvvvvvvv..=....lllTT",
      "TTvvvvvvv.......vvvvvvvvvvv2..=..o.lllTT",
      "TT.vvvvv........ovvvvvvvvvv...=....lllTT",
      "TT..vvvv.........o....v.......=....lllTT",
      "TT............................=...oo..TT",
      "TT........=====================.......TT",
      "TT........=....................o.o....TT",
      "TT........=.o...1........T.o........o.TT",
      "TTT.......=......vvvvvvv........vvvv..TT",
      "TT...o....=.T..vvvvvvvvvvvv....vvvvvvvTT",
      "TT.P......=...vvvvvvvvvvvvv....vvvvvvvTT",
      "===========....vvvvvvvvvv.v....vvvvvv.TT",
      "TT..............vvvvvvv..oT.llllvvvvv.TT",
      "TTo......o.................llllll.....TT",
      "TT...o......................lll.......TT",
      "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
      "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
    ],
    areas: { v: { estilo: "vulcao", nome: "Encosta Vulcânica", tabela: [["fogueirinha", 40], ["camelo", 25], ["rolabosta", 20], ["tatu", 15]] } },
    pessoas: {
      1: treinador("marta", "Dra. Marta", CIENTISTA, [{ especie: "fogueirinha", estagio: 1 }, { especie: "rolabosta", estagio: 1 }],
           ["Sou vulcanóloga. Estudo o calor… e o calor das batalhas!"], "Fascinante! Preciso anotar isso.", "Os Bichins de fogo daqui ficam mais fortes perto da lava.", { dir: 3, visao: 2 }),
      2: treinador("ruan", "Ruan", MOCHILEIRO, [{ especie: "camelo", estagio: 1 }, { especie: "fogueirinha" }, { especie: "rolabosta", bonus: 1.1 }],
           ["Subi até aqui para desafiar o Caio. Mas antes, você!"], "Se você me venceu, talvez vença o Caio também.", "O Caio fica lá em cima, perto da cratera.", { dir: 2, visao: 3 }),
      3: treinador("katia", "Kátia", ESCOTEIRA, [{ especie: "rolabosta", estagio: 1 }, { especie: "fogueirinha", estagio: 1 }, { especie: "minhoca", estagio: 1 }],
           ["Ninguém chega na cratera sem passar pela Kátia!"], "Tá bom… o Caio é todo seu.", "Boa sorte lá em cima!", { dir: 0, visao: 3 }),
      C: { id: "caio", nome: "Caio", folha: "caio", camisa: "#3b7dd8", cabelo: "#1d1d1d", dir: 0,
           cartas: [{ especie: "fogueirinha", estagio: 1, bonus: 1.2 }, { especie: "rolabosta", estagio: 1, bonus: 1.15 }, { especie: "enguinho", estagio: 1, bonus: 1.15 }],
           fala: ["Você chegou até o alto do vulcão? Então já sabe quem eu sou.", "Sou o Caio, o melhor treinador do vale. Mostra o que você tem!"],
           venceu: "Não acredito… você me venceu! Agora o melhor treinador do vale é você!",
           perdeu: "Ainda não é a sua hora. Fotografe mais, evolua suas cartas e volte!",
           depois: "Quero revanche um dia! Enquanto isso, tente completar o álbum.",
           depoisDaVitoria: ["Foi a melhor batalha que eu já tive.", "Mas um fotógrafo de verdade não para: ainda tem Bichim escondido por esse vale…"] },
    },
    placas: { "3,33": "Encosta do Vulcão\nCuidado com a lava!", "22,11": "Cratera\nAqui treina o melhor treinador do vale." },
    saidas: { oeste: { mapa: "mata", d: -30 } },
    entrada: "entrada-vulcanica",   // imagem da boca de caverna deste mapa (padrão: entrada-caverna)
    portas: { "33,2": { mapa: "magma", x: 16, y: 23, dir: 3 } },
  },
  // ---------------- Lagoa Azul (norte do Rio Grande) ----------------
  lagoa: {
    nome: "Lagoa Azul",
    linhas: [
      "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
      "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
      "TT...................................T.uQu..TT",
      "TTo.......aaaaa..T....T..*...aaaaaa..T..=...TT",
      "TT.......aaaaaaaa...........aaaaaaaaa...=...TT",
      "TT.....aaaaaaaaaaa...*......Taaaaaaa....=...TT",
      "TT......aaaaaaaaa..~o.~T.~~~..T.........=...TT",
      "TTT.TT....aaaa.~~~.~~~~~~~~~~~.~~~T...T.=...TT",
      "TT...T........~~~~~~~~~~~~~~~~~~.~~.....=3..TT",
      "TT.........~.~~~~~~~~~~~~~~~~~~~~~......=...TT",
      "TT.........~.~~~~~~~~.....~~~~~~~~.~~T..=...TT",
      "TT.T.....T~~~~~~~~~.Tii1iiT.~~~~~~~~.T..=..oTT",
      "TT........~~~~~~~~~.iiiiiii.~~~~~~~~~~~.=..oTT",
      "TT......===bbbbbbb=====i=====bbbbbbbb====...TT",
      "TT......=~.~~~~~~~~.iiiiiii..~~~~~~~~~......TT",
      "TT......=~~~~~~~~~~.o.iiii..~~~~~~~~~T......TT",
      "TT..o...=~~~~~~~~~~~~.T..T~~~~~~~~~~~..*....TT",
      "TT.aa...=.~~~~~~~~~~~~~~~~~~~~~~~~~~........TT",
      "TT.aa.T.=.To~~~~~~~~~~~~~~~~~~~~~~~~......T.TT",
      "TTaaaa..=..T.~~~~~~~~~~~~~~~~~~~~~~..*......TT",
      "TTaaaa..=.....~~.~~~~~~~~~~~~~~~~...........TT",
      "TTaaa...=2........~~~~~~~~~~.~.~..T.........TT",
      "TTTaa...=.Taaaa....~~~~~~~~~.T...T.aa..a....TT",
      "TT.aa...=.aaaaaaa..~~~~~........aaaaaaaaa...TT",
      "TT......=.aaaaaaa..~~~~~.T....oaaaaaaaaaaa..TT",
      "TT......=.aaaaaaaT.~~~~~.......aaaaaaaaaaa..TT",
      "TT*.....=.aaaaaaa..~~~~~......Taaaaaaaaaaa..TT",
      "TT..T...=.aaaaaaa..~~~~~....T....aaaaaaaa...TT",
      "TT......=..Taaa....~~~~~.....*....a.aa......TT",
      "TT......=..T..T....~~~~~..............T.....TT",
      "TT...*..=.*........~~~~~.....*.........*..T.TT",
      "TTT....P=..*.......~~~~~....................TT",
      "TTTTTTTT=TTTTTTTTTT~~~~~TTTTTTTTTTTTTTTTTTTTTT",
      "TTTTTTTT=TTTTTTTTTT~~~~~TTTTTTTTTTTTTTTTTTTTTT",
    ],
    areas: {
      a: { estilo: "brejo", nome: "Margem da Lagoa", tabela: [["garoa", 40], ["enguinho", 25], ["brotinho", 20], ["arara", 15]] },
      i: { estilo: "brejo", nome: "Ilha da Lagoa", tabela: [["enguinho", 45], ["garoa", 35], ["folhuja", 20]] },
    },
    pessoas: {
      1: treinador("marina", "Marina", NADADORA, [{ especie: "garoa", estagio: 1 }, { especie: "enguinho" }],
           ["Esta ilha é minha! Quem atravessa a ponte tem que batalhar."], "Tá, a ilha é sua também… por hoje.", "As enguias gostam do mato da ilha.", { dir: 0, visao: 2 }),
      2: treinador("pedrinho", "Pedrinho", GAROTO, [{ especie: "coelho" }, { especie: "garoa", bonus: 1.05 }],
           ["Vim pescar e achei um treinador! Bora?"], "Perdi… mas pelo menos não perdi a vara de pesca.", "Dizem que tem uma gruta lá no alto, do outro lado da lagoa.", { dir: 1, visao: 2 }),
      3: treinador("dani", "Dani", NADADORA, [{ especie: "enguinho", estagio: 1 }, { especie: "arara" }],
           ["Treino na lagoa todo dia. Hoje eu treino com você!"], "Você é rápido! Mais rápido que minha enguia.", "A entrada da gruta fica entre as pedras, lá em cima.", { dir: 1, visao: 2 }),
    },
    placas: { "7,31": "Lagoa Azul\n↓ Rio Grande · ↗ Gruta (no alto, entre as pedras)" },
    saidas: { sul: { mapa: "rio", d: 0 } },
    portas: { "40,2": { mapa: "gruta", x: 34, y: 6, dir: 1 } },
  },

  // ---------------- Gruta da Mata (caverna entre a Mata Fechada e a Lagoa Azul) ----------------
  gruta: {
    nome: "Gruta da Mata", chao: "chao-caverna", chaoCor: "#4d4540", paredeCor: "#1a1614",
    arvore: ["rocha-cinza-1", "rocha-cinza-2", "rocha-cinza-3"], pedra: "pedra-cinza",
    enfeites: ["pedrinhas-cinza-1", "pedrinhas-cinza-2"], tom: "rgba(10, 8, 25, 0.28)",
    linhas: [
      "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
      "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
      "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
      "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
      "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTggTTTTTTT",
      "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTgggggTETTTT",
      "TTTTTTTTTTTTTTTTTTTTTTTTTTTTgggggg...TTT",
      "TTTTTTTTTTogggTTTTTTTTTTTTTTgggggggggTTT",
      "TTTTTTTTgggo2ggggTTTTTTTTTTTgggggggggTTT",
      "TTTTTTTTgggggggggTTTTTTTTTTTTgggggggTTTT",
      "TTTTTTTTggggggggggTTTTTTTTTTTTTggoTTTTTT",
      "TTTTTTTTggggggggggTTTTTTTTTTTTTTggTTTTTT",
      "TTTTTTTTggogoggggTTTTTTTTTTggggTggTTTTTT",
      "TTTTTTTTTgggggggTTTTTTTTTgggggggggTTTTTT",
      "TTTTTTTTTTTTggggggggTTTTTgggggggggTTTTTT",
      "TTTTTTTTTTTTTgggggoggTTTTgggggggggTTTTTT",
      "TTTTTTTTTTTTTTTTTTTgoTTTTgggggggggTTTTTT",
      "TTTTTTTTTTTTTTTTTTTggTTTTTgggggggTTTTTTT",
      "TTTTTTTTTTTTTTTTggg1ggTTTTTgggggTTTTTTTT",
      "TTTTTTTTTTTTTTggggggggggoTTTTggTTTTTTTTT",
      "TTTTTTTTTTTTTTggoggggggggTTTTggTTTTTTTTT",
      "TTTTTToTTTTTTTgogggg~~~ggggggggTTTTTTTTT",
      "TTTTgggggggTTTggggg~~~~~gggggggTTTTTTTTT",
      "TTTgggggggggTTTggggg~~~gTTTTTTTTTTTTTTTT",
      "TTTggggogggggggggggggggTTTTTTTTTTTTTTTTT",
      "TTTg..gggggggggggggggTTTTTTTTTTTTTTTTTTT",
      "TTTTET.ogggTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
      "TTTTTTTggTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
      "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
      "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
    ],
    areas: { g: { estilo: "caverna", nome: "Gruta da Mata", tabela: [["tatu", 35], ["rolabosta", 25], ["minhoca", 25], ["mariposa", 15]] } },
    pessoas: {
      1: treinador("teo", "Téo", MOCHILEIRO, [{ especie: "tatu", estagio: 1 }, { especie: "rolabosta" }, { especie: "mariposa" }],
           ["Sou espeleólogo: estudo cavernas. E batalho no escuro!"], "Você enxerga bem no escuro, hein?", "Esta gruta liga a Mata Fechada à Lagoa Azul.", { dir: 0, visao: 3 }),
      2: treinador("nina", "Nina", ESCOTEIRA, [{ especie: "mariposa", estagio: 1 }, { especie: "minhoca", estagio: 1 }],
           ["Shhh! As mariposas dormem aqui… a não ser que alguém batalhe!"], "Acordou todas elas… valeu a pena.", "As Taturoxas viram casulo no teto da gruta.", { dir: 0, visao: 2 }),
    },
    saidas: {},
    portas: { "4,26": { mapa: "mata", x: 6, y: 3, dir: 0 }, "35,5": { mapa: "lagoa", x: 40, y: 3, dir: 0 } },
  },

  // ---------------- Caverna de Magma (dentro do vulcão) ----------------
  magma: {
    nome: "Caverna de Magma", chao: "chao-vulcao", chaoCor: "#3d2a24", paredeCor: "#120a08",
    arvore: ["rocha-vulc-1", "rocha-vulc-2", "rocha-vulc-3", "rocha-vulc-4", "rocha-vulc-5", "rocha-vulc-6", "rocha-lisa-1", "rocha-lisa-2", "rocha-lisa-3"],
    pedra: ["pedra-vulc-1", "pedra-vulc-2", "pedra-vulc-3", "cristal", "cristal-p"], enfeites: ["pedrinhas-1", "pedrinhas-2"], tom: "rgba(130, 35, 10, 0.18)",
    linhas: [
      "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
      "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
      "TTTTTTTTTTTTTThhhhhhTTTTTTTTTTTTTT",
      "TTTTTTTTTTThhhhh3hhhllTTTTTTTTTTTT",
      "TTTTTTTTTTThhhhhhhhhhhTTTTTTTTTTTT",
      "TTTTTTTTTTThhhhhhhohhhTTTTTTTTTTTT",
      "TTTTTTTTTTTTTThhhhhTTTTTTTTTTTTTTT",
      "TTTTTTTTTTTTTTTTThhhhhhhhhhTTTTTTT",
      "TTTTTTTTThTTTTTTTTTTTThhhhhhhTTTTT",
      "TTTTThhhhhhhTTTTTTTTThhhhhlllhhTTT",
      "TTTThh1hhlhhhTTTTTTThhhhhlllllhTTT",
      "TTTThhhhlllhhhTTTTTThhhhhhlllhoTTT",
      "TTTThhhhlllhhhTTTTTThhhhhhhhhhhTTT",
      "TTTThhhhhhhohTTTTTTTTohhhhoh2hTTTT",
      "TTTThhhhhhhohTTTTTTTThhhhhhhhTTTTT",
      "TTTTThhhhhhhTTTTTTTTTTTTThhTTTTTTT",
      "TTTTTTThhhTTTTTTTTTTTTTTThhTTTTTTT",
      "TTTTTTTThhhhhhhhhhhhhhhhhhhTTTTTTT",
      "TTTTTTTTTTTTTTThhhhTTTTTTTTTTTTTTT",
      "TTTTTTTTTTTThhhhhhhhhTTTTTTTTTTTTT",
      "TTTTTTTTTTThhhhhhhhhhhTTTTTTTTTTTT",
      "TTTTTTTTTTTlllhhohh.hhTTTTTTTTTTTT",
      "TTTTTTTTTTThhhhh.h.ZhhhTTTTTTTTTTT",
      "TTTTTTTTTTTThhh...hhhTTTTTTTTTTTTT",
      "TTTTTTTTTTTTTThTETTTTTTTTTTTTTTTTT",
      "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
    ],
    areas: { h: { estilo: "magma", nome: "Caverna de Magma", tabela: [["fogueirinha", 35], ["camelo", 30], ["rolabosta", 20], ["tatu", 15]] } },
    pessoas: {
      Z: { id: "ze", nome: "Seu Zé", folha: "supervisor", camisa: "#e0a800", cabelo: "#3a2a1a", dir: 1,
           falas: ["Opa! Sou o Seu Zé, supervisor da mina.", "A gente parou a obra porque o vulcão acordou… e os Bichins de fogo tomaram conta.",
             "Lá no fundo tem um tal de Leo que treina perto da lava. Vai com calma!"] },
      1: treinador("rafa", "Rafa", MOCHILEIRO, [{ especie: "camelo", estagio: 1 }, { especie: "fogueirinha", estagio: 1 }],
           ["Calor de 50 graus e você ainda quer batalhar? Eu também!"], "Ufa… vou tomar uma água.", "Os Brasamelos adoram as poças de lava.", { dir: 2, visao: 3 }),
      2: treinador("bruna", "Bruna", ESCOTEIRA, [{ especie: "fogueirinha", estagio: 1 }, { especie: "rolabosta", estagio: 1 }, { especie: "tatu", estagio: 1 }],
           ["Ganhei a insígnia de exploradora de cavernas. Agora quero a de batalha!"], "Essa insígnia vai ter que esperar…", "O Leo fica na sala lá de cima.", { dir: 1, visao: 3 }),
      3: treinador("leo", "Leo", GAROTO, [{ especie: "camelo", estagio: 2, bonus: 1.1 }, { especie: "fogueirinha", estagio: 2 }, { especie: "rolabosta", estagio: 1, bonus: 1.1 }],
           ["Eu sou o Leo, o rei da Caverna de Magma!", "Aqui embaixo, quem manda é o fogo!"], "O fogo… apagou. Você é muito forte!", "Volte quando quiser. A lava não vai a lugar nenhum.", { dir: 0, visao: 2 }),
    },
    saidas: {},
    portas: { "16,24": { mapa: "encosta", x: 33, y: 3, dir: 0 } },
  },
  // ---------------- Usina Velha (prédio abandonado perto do Lixão; só Bichins radioativos) ----------------
  usina: {
    nome: "Usina Velha", chao: "chao-usina", chaoCor: "#4b525a", chaoEstilo: "metal", paredeCor: "#16191d", paredeEstilo: "metal",
    saidaEstilo: "porta", pedra: "barris", tom: "rgba(60, 255, 80, 0.06)",
    linhas: [
      "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
      "TrrrrrrrrTTTTTTTTTTTrorrrrrrrT",
      "TrorrrrrrTTTTTTTTTTTrrrrrrrorT",
      "Trrrrrrrrrrrrrrrrrrrrrrr1rrrrT",
      "Trr%%rrorTTTTTTTTTTTrrrrr%%rrT",
      "TrrrrrrrrTTTTTTTTTTTrrrrrrrrrT",
      "TTTTrrrTTTTTTTTTTTTTTTTTrrrTTT",
      "TTTTrrrTTTTTTTTTTTTTTTTTrrrTTT",
      "Trrrrrrrrrrrrrrrrrrrrr%%rrrrrT",
      "Trrrrr2rr%%rrrrrrrrrrrrrrrrroT",
      "Torrrrrrrrrrrrrrr%%rrrrrrrrrrT",
      "TrrrrrrrrrrrrrrrrrrrrrrrrrrrrT",
      "TTTTTTTTTTrrorrrr%%rTTTTTTTTTT",
      "TTTTTTTTTTrrrrrrrrrrTTTTTTTTTT",
      "TTTTTTTTTTTTTTTETTTTTTTTTTTTTT",
      "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
      "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
    ],
    // TODO: quando houver mais Bichins radioativos, entram aqui também
    areas: { r: { estilo: "usina", nome: "Usina Velha", tabela: [["papagaio", 100]] } },
    pessoas: {
      1: treinador("bia", "Bia", ESCOTEIRA, [{ especie: "papagaio" }, { especie: "gosma", estagio: 1 }],
           ["Entrei escondida para ver os papagaios brilhantes. Você também?"], "Vou sair antes que o vigia me veja…", "Os Lourinhos gostam das poças verdes.", { dir: 1, visao: 3 }),
      2: treinador("otavio", "Otávio", MOCHILEIRO, [{ especie: "papagaio", estagio: 1 }, { especie: "gosma", estagio: 1 }, { especie: "rolabosta", estagio: 1 }],
           ["Fotografo lugares abandonados. E batalho com quem aparece!"], "Essa foto ficou tremida…", "Não encoste nos barris, tá vazando.", { dir: 2, visao: 3 }),
    },
    saidas: {},
    portas: { "15,14": { mapa: "rio", x: 36, y: 10, dir: 0 } },
  },
};

// mato alto do mapa: junta a aparência (estilo) com o nome e os Bichins do lugar
CS.areasDoMapa = (id) => Object.fromEntries(Object.entries(CS.MAPAS[id].areas || {})
  .map(([letra, a]) => [letra, { ...CS.ESTILOS_MATO[a.estilo], ...a }]));
CS.AREAS = CS.areasDoMapa(CS.MAPA_INICIAL);

// todos os treinadores do mundo (para o placar de troféus)
CS.IDS_TREINADORES = Object.values(CS.MAPAS).flatMap((m) => Object.values(m.pessoas || {}))
  .filter((p) => p.cartas || p.cartasContra).map((p) => p.id);
CS.TOTAL_TREINADORES = CS.IDS_TREINADORES.length;
CS.treinadoresVencidos = (e) => e.vencidos.filter((id) => CS.IDS_TREINADORES.includes(id)).length;
})();
