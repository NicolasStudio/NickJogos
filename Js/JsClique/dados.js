// =============================================================
//  Clique Selvagem — dados do jogo (criaturas, áreas, treinadores, mapa)
// -------------------------------------------------------------
//  Para trocar o desenho de uma criatura por uma arte de verdade:
//  coloque o PNG (1024x1024, fundo transparente, sem texto) em
//  Img/ImagemClique/criaturas/<forma>.png e preencha "imagens" abaixo
//  (uma por forma: [1ª, 2ª, 3ª]).
// =============================================================
window.CS = window.CS || {};

CS.TIPOS = {
  fogo:   { nome: "Fogo",   icone: "🔥", cor: "#e8553a", escura: "#9c2f17", clara: "#ffe1d2" },
  agua:   { nome: "Água",   icone: "💧", cor: "#2f8fd8", escura: "#1b5a8c", clara: "#d6edff" },
  planta: { nome: "Planta", icone: "🌿", cor: "#3aa655", escura: "#1f6b33", clara: "#dcf5d3" },
};
// quem vence quem: fogo queima planta, planta bebe água, água apaga fogo
CS.VANTAGEM = { fogo: "planta", planta: "agua", agua: "fogo" };
CS.MULT_VANTAGEM = 1.5;
CS.MULT_DESVANTAGEM = 0.7;

// vel: quão rápido a criatura se mexe no visor da câmera (px/s)
// formas: os 3 estágios (nome e descrição). Na natureza só aparece a 1ª forma;
// a carta evolui juntando pontos de foto (ver CS.EVOLUCAO).
// imagens: arte de cada forma (PNG 1024x1024, fundo transparente) — null usa o desenho provisório
CS.ESPECIES = {
  // ---- as três oncinhas (arte de verdade) — nomes do folclore e da cultura brasileira ----
  fogueirinha: { tipo: "fogo", hp: 64, atk: 21, def: 10, raridade: "comum", vel: 150,
               imagens: ["Img/ImagemClique/criaturas/fogueirinha.png", "Img/ImagemClique/criaturas/fogareu.png", "Img/ImagemClique/criaturas/oncata.png"],
               formas: [{ nome: "Fogueirinha", desc: "Oncinha que nasceu numa fogueira de São João. Vive pulando por cima das brasas do arraial." },
                        { nome: "Fogaréu",     desc: "A juba arde como fogaréu de festa junina. Dá para sentir o calor de longe." },
                        { nome: "Onçatá",      desc: "Parente do Boitatá: de olhos em brasa, protege a mata de quem tenta queimá-la." }] },
  garoa:     { tipo: "agua", hp: 68, atk: 18, def: 12, raridade: "comum", vel: 140,
               imagens: ["Img/ImagemClique/criaturas/garoa.png", "Img/ImagemClique/criaturas/pororoca.png", "Img/ImagemClique/criaturas/iaracu.png"],
               formas: [{ nome: "Garoa",    desc: "Oncinha que anda sempre debaixo de um chuvisco fininho, como a garoa paulistana." },
                        { nome: "Pororoca", desc: "Seu rugido é forte como o encontro do rio com o mar na Amazônia." },
                        { nome: "Iaraçu",   desc: "Rainha das águas, como a Iara. Com sua coroa, comanda todos os rios." }] },
  brotinho:  { tipo: "planta", hp: 70, atk: 17, def: 13, raridade: "comum", vel: 130,
               imagens: ["Img/ImagemClique/criaturas/brotinho.png", "Img/ImagemClique/criaturas/cipozao.png", "Img/ImagemClique/criaturas/caipora.png"],
               formas: [{ nome: "Brotinho", desc: "Brota no meio da mata depois da chuva. O botão nas costas abre quando está feliz." },
                        { nome: "Cipozão",  desc: "Anda enrolado em cipós e pula de galho em galho pela floresta." },
                        { nome: "Caiporã",  desc: "Guardiã da mata, como a Caipora: quem entra na floresta para caçar sai perdido." }] },
  // ---- desenhos provisórios (até chegar a arte) ----
  magmeta:   { tipo: "fogo",   hp: 78, atk: 19, def: 15, raridade: "rara",  vel: 190, imagens: [null, null, null],
               formas: [{ nome: "Magmeta",  desc: "Besouro de casca vulcânica. Por dentro corre lava." },
                        { nome: "Magmetor", desc: "A casca endurece como rocha e solta vapor quente." },
                        { nome: "Vulcanóptero", desc: "Abre a casca e voa soltando faíscas de lava." }] },
  enguinho:  { tipo: "agua",   hp: 55, atk: 25, def: 6,  raridade: "rara",  vel: 210, imagens: [null, null, null],
               formas: [{ nome: "Enguinho", desc: "Enguia do brejo. A listra amarela dá choquinho." },
                        { nome: "Enguião",  desc: "Nada tão rápido que deixa um rastro de faíscas na água." },
                        { nome: "Tempestuíra", desc: "Quando sai da água, o céu escurece e começam os raios." }] },
  folhuja:   { tipo: "planta", hp: 58, atk: 21, def: 10, raridade: "comum", vel: 140, imagens: [null, null, null],
               formas: [{ nome: "Folhuja",  desc: "Coruja de penas-folha. Enxerga tudo no escuro da mata." },
                        { nome: "Folhujão", desc: "Bate as asas e faz chover folhas afiadas." },
                        { nome: "Copujeira", desc: "Pousa tão parada que os viajantes acham que é uma árvore." }] },
};
// nome de cada espécie = nome da 1ª forma
for (const e of Object.values(CS.ESPECIES)) { e.nome = e.formas[0].nome; e.desc = e.formas[0].desc; }

// ---------- evolução ----------
// pontos de foto acumulados (não zeram ao evoluir): 20 → 2ª forma, 50 → 3ª forma
CS.EVOLUCAO = [20, 50];
// TESTE (protótipo): no álbum, com uma criatura aberta, o botão "+ Foto" (ou a tecla +) soma
// uma foto nela sem precisar caçar de novo. Mude para false para tirar do jogo.
CS.MODO_TESTE = true;
CS.PONTOS = { foto: 1, fotoPerfeita: 3, vitoria: 2 };   // vitória: para cada carta que entrou na batalha
CS.MULT_ESTAGIO = [1, 1.35, 1.75];                      // atributos de cada forma
CS.MULT_BRILHANTE = 1.1;
CS.ORDEM = ["fogueirinha", "garoa", "brotinho", "magmeta", "enguinho", "folhuja"];

// mato alto: cada letra do mapa é uma área com sua tabela de criaturas (peso)
CS.AREAS = {
  m: { nome: "Campina", textura: "mato-campina", ceu: ["#9fdcff", "#e8f8ff"], chao: "#7cc063", mato: "#4f9a3c",
       tabela: [["brotinho", 45], ["folhuja", 35], ["fogueirinha", 20]] },
  p: { nome: "Brejo", textura: "mato-brejo", ceu: ["#a8d8d0", "#e6f5ef"], chao: "#5f9e8a", mato: "#3d7a66",
       tabela: [["garoa", 55], ["brotinho", 27], ["enguinho", 18]] },
  v: { nome: "Encosta Vulcânica", textura: "mato-vulcao", ceu: ["#ffc59e", "#ffe9d6"], chao: "#a8643d", mato: "#7d3f22",
       tabela: [["fogueirinha", 62], ["magmeta", 18], ["folhuja", 20]] },
};
CS.CHANCE_ENCONTRO = 0.14;   // a cada passo no mato alto

CS.TREINADORES = {
  1: { nome: "Lia", camisa: "#d9643a", cabelo: "#5a2e14",
       fala: ["Ei! Você também fotografa Bichins?", "Vamos ver se as suas cartas são boas!"],
       venceu: "Uau, suas fotos são ótimas! Toma, pode passar.",
       perdeu: "Hehe, treina mais um pouco e volta aqui!",
       depois: "Boa batalha! Dizem que no brejo aparece uma enguia rara…",
       cartas: [{ especie: "garoa" }, { especie: "folhuja" }] },
  2: { nome: "Caio", camisa: "#3b7dd8", cabelo: "#1d1d1d",
       fala: ["Você chegou até aqui? Então mostra o que sabe!", "Meu baralho tem os três tipos. Boa sorte!"],
       venceu: "Não acredito… você é muito bom! Por enquanto, este é o fim do protótipo!",
       perdeu: "Lembra: fogo queima planta, planta bebe água e água apaga fogo.",
       depois: "Quando o mundo crescer, quero revanche!",
       cartas: [{ especie: "fogueirinha", estagio: 1 }, { especie: "brotinho", bonus: 1.1 }, { especie: "enguinho", bonus: 1.1 }] },
};

// ---------- Mapa (cada letra é um quadrado de 32 px) ----------
//  T árvore · o pedra · ~ água · H casa · D porta · . grama · = caminho · * flores
//  m / p / v mato alto (campina, brejo, vulcão) · S início · 1 2 treinadores
CS.TILE = 32;
// texturas do chão (PNG quadrado, sem emenda). "blocos": quantos quadrados do mapa
// uma imagem cobre de lado — a textura se repete pelo mapa todo.
CS.TEXTURAS = {
  grama: { src: "Img/ImagemClique/mapa/grama.png", blocos: 4 },
  "mato-campina": { src: "Img/ImagemClique/mapa/mato-campina.png", blocos: 4 },
  "mato-brejo":   { src: "Img/ImagemClique/mapa/mato-brejo.png", blocos: 4 },
  "mato-vulcao":  { src: "Img/ImagemClique/mapa/mato-vulcao.png", blocos: 4 },
  caminho:        { src: "Img/ImagemClique/mapa/caminho.png", blocos: 4 },
  agua:           { src: "Img/ImagemClique/mapa/agua.png", blocos: 4 },
};
// objetos do mapa (PNG com fundo transparente). largura: em quadrados do mapa;
// base: altura (0 a 1) da imagem onde fica o pé do objeto, que encosta no chão do quadrado
CS.OBJETOS = {
  arvore: { src: "Img/ImagemClique/mapa/arvore.png", largura: 1.3, base: 0.93 },
  pedra:  { src: "Img/ImagemClique/mapa/pedra.png", largura: 1.4, base: 0.97 },
  flores: { src: "Img/ImagemClique/mapa/flores.png", largura: 1.6, base: 1.17 },
  casa:   { src: "Img/ImagemClique/mapa/casa.png", largura: 3.3, base: 0.97 },   // ocupa 3x3 quadrados
};
CS.MAPA = [
  "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
  "T......mmmmmm.........~~~~~~~~~~~~~~~~~T",
  "T.HHH..mmmmmm..*......~~~~~~~~~~~~~~~~~T",
  "T.HHH..mmmmmm.........pppppp~~~~~~~~~~~T",
  "T.HDH........=========pppppp~~~~~~~~~~~T",
  "T..=.S.......=........pppppp..~~~~~~~~~T",
  "T..==========.....o...pppppp......~~~~~T",
  "T.....=..*...........................TTT",
  "T..o..=...........1.........*........TTT",
  "T.....=..................=============.T",
  "T.mmmm=mmmm.....TTTT.....=...........T.T",
  "T.mmmm=mmmm.....TTTT.....=..vvvvvvv..T.T",
  "T.mmmm=mmmm..............=..vvvvvvv....T",
  "T.mmmm=mmmm....*.........=..vvvvvvv..o.T",
  "T.....=..................=..vvvvvvv....T",
  "T.....=============.2=====..vvvvvvv....T",
  "T...o..........*..........oo...........T",
  "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
];
