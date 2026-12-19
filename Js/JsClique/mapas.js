// =============================================================
//  Clique Selvagem — o mundo: mapas, mato alto, pessoas e placas
// -------------------------------------------------------------
//  Cada mapa é uma lista de linhas; cada letra é um quadrado de 32 px:
//   . grama   = trilha   ~ água   b ponte   T árvore   o pedra   * flores
//   H casa (3×3, D = porta)   l lava   P placa   S início do jogo
//   letras de "areas": mato alto (com os Bichins daquele lugar)
//   letras de "pessoas": quem está no mapa (o chão embaixo é grama ou trilha)
//  Os mapas se ligam pelas bordas: "saidas.leste" leva para outro mapa quando o
//  jogador sai pela direita (d = quantas linhas descer/subir na chegada).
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
    "Se esquecer de alguma coisa, é só vir falar comigo."],
  conversa(e) {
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
    areas: { m: { estilo: "campina", nome: "Quintal da Vila", tabela: [["minhoca", 45], ["tatu", 35], ["folhuja", 20]] } },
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
    areas: { m: { estilo: "campina", nome: "Campina", tabela: [["folhuja", 35], ["arara", 25], ["tatu", 20], ["brotinho", 20]] } },
    pessoas: {
      1: treinador("juca", "Juca", GAROTO, [{ especie: "tatu" }],
           ["Parado aí! Ninguém passa por esta trilha sem batalhar comigo!"],
           "Tá bom, tá bom… pode passar.", "Os tatus daqui são os mais duros do vale!", { dir: 0 }),
      2: treinador("bia", "Bia", ESCOTEIRA, [{ especie: "folhuja" }, { especie: "arara" }],
           ["Sou escoteira e já fotografei metade da campina!", "Mostra o seu baralho!"],
           "Uau! Vou ter que treinar mais.", "Sabia que a corujinha Folhuja gosta das moitas perto das árvores?", { dir: 1 }),
      3: treinador("tonho", "Tonho", MOCHILEIRO, [{ especie: "brotinho" }, { especie: "tatu", bonus: 1.05 }],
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
      "TTTTTTTTTTTTTTTTTTT~~~~~TTTTTTTTTTTTTTTTTTTT",
      "TTTTTTTTTTTTTTTTTTT~~~~~TTTTTTTTTTTTTTTTTTTT",
      "TT.........o.......T~~~~~......T.........TTT",
      "TT......ppppp.......~~~~~.................TT",
      "TT...ppppppppp......~~~~~.TT......pppppp..TT",
      "TT...pppppppppp....T~~~~~T...o.Tppppppppp.TT",
      "TT...ppppppppp......~~~~~......*ppppppppp.TT",
      "TT..o..pppppp..T....~~~~~.o.T...ppppppppp.TT",
      "TT..............T..~~~~~o.....T..pppppp...TT",
      "TT.P...............~~~~~.................*TT",
      "===================bbbbb=======...........TT",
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
      n: { estilo: "lixao", nome: "Lixão do Rio", tabela: [["gosma", 55], ["rolabosta", 25], ["minhoca", 20]] },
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
      3: treinador("kaique", "Kaique", GAROTO, [{ especie: "tatu", bonus: 1.05 }, { especie: "garoa", bonus: 1.1 }],
           ["Ninguém entra na Mata Fechada sem passar por mim!"], "Tá, pode ir… mas cuidado com o guarda.", "O guarda da mata só deixa passar quem já tem bastante Bichim no álbum.", { dir: 0, visao: 2 }),
    },
    placas: { "3,9": "Rio Grande\n← Trilha da Campina · Mata Fechada → (pela ponte de baixo)", "12,26": "LIXÃO DO RIO\nProibido jogar lixo!\n(alguém não leu esta placa…)" },
    saidas: { oeste: { mapa: "trilha", d: 0 }, leste: { mapa: "mata", d: 0 } },
  },

  // ---------------- Mata Fechada ----------------
  mata: {
    nome: "Mata Fechada", tom: "rgba(10, 45, 25, 0.22)",
    linhas: [
      "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
      "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
      "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
      "TTTTT*.TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
      "TTT.kkkkkTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT====G=====",
      "TTT*kkkkkkTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT=TTT.TTTTT",
      "TTo.kkkkk.TTTTTTTTTTTTTTTTTTTTTTTTTTTTTT=TTTTTTTTT",
      "TTT*..=...TTTTTTTTTTTTTTTTTTTTTTTTTTTTTT=TTTTTTTTT",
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
    areas: { k: { estilo: "mata", nome: "Mata Fechada", tabela: [["folhuja", 30], ["mariposa", 25], ["brotinho", 25], ["rolabosta", 20]] } },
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
    placas: { "2,26": "Mata Fechada\nNão saia da trilha!\nEncosta do Vulcão → (pelo posto do guarda)" },
    saidas: { oeste: { mapa: "rio", d: 0 }, leste: { mapa: "encosta", d: 30 } },
  },

  // ---------------- Encosta do Vulcão ----------------
  encosta: {
    nome: "Encosta do Vulcão", chao: "chao-vulcao", arvore: "arvore-queimada", tom: "rgba(140, 55, 20, 0.08)",
    linhas: [
      "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
      "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
      "TT.............ooooooooooo............TT",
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
