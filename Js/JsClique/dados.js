// =============================================================
//  Bichingrafia — dados do jogo (tipos, criaturas, evolução, texturas). O mundo fica em mapas.js
// -------------------------------------------------------------
//  Para trocar o desenho de uma criatura por uma arte de verdade:
//  coloque o PNG (1024x1024, fundo transparente, sem texto) em
//  Img/ImagemClique/criaturas/<forma>.png e preencha "imagens" abaixo
//  (uma por forma: [1ª, 2ª, 3ª]).
// =============================================================
window.CS = window.CS || {};

// golpe: nome do ataque daquele tipo (um Bichim com 2 tipos tem 2 golpes)
CS.TIPOS = {
  fogo:   { nome: "Fogo",   icone: "🔥", golpe: "Labareda",        cor: "#e8553a", escura: "#9c2f17", clara: "#ffe1d2" },
  agua:   { nome: "Água",   icone: "💧", golpe: "Jato d'água",     cor: "#2f8fd8", escura: "#1b5a8c", clara: "#d6edff" },
  planta: { nome: "Planta", icone: "🌿", golpe: "Chicote de cipó", cor: "#3aa655", escura: "#1f6b33", clara: "#dcf5d3" },
  inseto: { nome: "Inseto", icone: "🐛", golpe: "Ferroada",        cor: "#93b52a", escura: "#5a7212", clara: "#eef6d0" },
  pedra:  { nome: "Pedra",  icone: "🪨", golpe: "Pedrada",         cor: "#8a7f72", escura: "#4f4740", clara: "#ece7df" },
  raio:   { nome: "Raio",   icone: "⚡", golpe: "Choque",          cor: "#e0ad12", escura: "#8a6a00", clara: "#fff6cf" },
  vento:  { nome: "Vento",  icone: "🌪️", golpe: "Ventania",        cor: "#5fb0c4", escura: "#2f6f80", clara: "#def4f8" },
  terra:  { nome: "Terra",  icone: "🟫", golpe: "Soterrar",        cor: "#b0703c", escura: "#6b3e1a", clara: "#f6e3d0" },
  veneno: { nome: "Veneno", icone: "☣️", golpe: "Gosma tóxica",    cor: "#8e44ad", escura: "#5b2470", clara: "#efdcf7" },
};
// cada tipo de golpe é forte contra estes tipos. Se o tipo do alvo é forte contra o golpe, ele resiste.
// Os efeitos dos 2 tipos do alvo se SOMAM: cada fraqueza +50%, cada resistência −30%
// (fraco nos dois = ×2; fraco num e resiste no outro = ×1,2; mínimo ×0,5).
CS.VANTAGEM = {
  fogo:   ["planta", "inseto", "veneno"],   // incinera o lixo tóxico
  agua:   ["fogo", "pedra", "terra"],
  planta: ["agua", "raio", "pedra", "terra"],
  inseto: ["terra"],
  pedra:  ["fogo", "vento", "veneno"],    // pedra por cima do veneno
  raio:   ["agua", "vento"],
  vento:  ["planta", "inseto"],
  terra:  ["fogo", "raio", "pedra", "veneno"],   // aterro: soterra a gosma
  veneno: ["agua", "vento"],   // contamina rios e o ar
};
CS.BONUS_FRAQUEZA = 0.5;
CS.BONUS_RESISTENCIA = -0.3;

// vel: quão rápido a criatura se mexe no visor da câmera (px/s)
// formas: os 3 estágios (nome e descrição). Na natureza só aparece a 1ª forma;
// a carta evolui juntando pontos de foto (ver CS.EVOLUCAO).
// imagens: arte de cada forma (PNG 1024x1024, fundo transparente) — null usa o desenho provisório
CS.ESPECIES = {
  // ---- oncinhas ----
  fogueirinha: { tipos: ["fogo"], hp: 64, atk: 21, def: 10, raridade: "comum", vel: 150,
               imagens: ["Img/ImagemClique/criaturas/fogueirinha.png", "Img/ImagemClique/criaturas/fogareu.png", "Img/ImagemClique/criaturas/oncata.png"],
               formas: [{ nome: "Fogueirinha", desc: "Oncinha que nasceu numa fogueira de São João. Vive pulando por cima das brasas do arraial." },
                        { nome: "Fogaréu",     desc: "A juba arde como fogaréu de festa junina. Dá para sentir o calor de longe." },
                        { nome: "Onçatá",      desc: "Parente do Boitatá: de olhos em brasa, protege a mata de quem tenta queimá-la." }] },
  garoa:     { tipos: ["agua"], hp: 68, atk: 18, def: 12, raridade: "comum", vel: 140,
               imagens: ["Img/ImagemClique/criaturas/garoa.png", "Img/ImagemClique/criaturas/pororoca.png", "Img/ImagemClique/criaturas/iaracu.png"],
               formas: [{ nome: "Garoa",    desc: "Oncinha que anda sempre debaixo de um chuvisco fininho, como a garoa paulistana." },
                        { nome: "Pororoca", desc: "Seu rugido é forte como o encontro do rio com o mar na Amazônia." },
                        { nome: "Iaraçu",   desc: "Rainha das águas, como a Iara. Com sua coroa, comanda todos os rios." }] },
  brotinho:  { tipos: ["planta"], hp: 70, atk: 17, def: 13, raridade: "comum", vel: 130,
               imagens: ["Img/ImagemClique/criaturas/brotinho.png", "Img/ImagemClique/criaturas/cipozao.png", "Img/ImagemClique/criaturas/caipora.png"],
               formas: [{ nome: "Brotinho", desc: "Brota no meio da mata depois da chuva. O botão nas costas abre quando está feliz." },
                        { nome: "Cipozão",  desc: "Anda enrolado em cipós e pula de galho em galho pela floresta." },
                        { nome: "Caiporã",  desc: "Guardiã da mata, como a Caipora: quem entra na floresta para caçar sai perdido." }] },
  // ---- tipos duplos ----
  folhuja:   { tipos: ["planta", "vento"], hp: 60, atk: 20, def: 11, raridade: "comum", vel: 150,
               imagens: ["Img/ImagemClique/criaturas/folhuja.png", "Img/ImagemClique/criaturas/folhujao.png", "Img/ImagemClique/criaturas/copujeira.png"],
               formas: [{ nome: "Folhuja",  desc: "Coruja de penas-folha. Enxerga tudo no escuro da mata." },
                        { nome: "Folhujão", desc: "Bate as asas e levanta um redemoinho de folhas afiadas." },
                        { nome: "Copujeira", desc: "Quando abre as asas, a ventania derruba até galho de árvore." }] },
  enguinho:  { tipos: ["agua", "raio"], hp: 56, atk: 24, def: 7, raridade: "rara", vel: 210,
               imagens: ["Img/ImagemClique/criaturas/enguinho.png", "Img/ImagemClique/criaturas/enguiao.png", "Img/ImagemClique/criaturas/tempestuira.png"],
               formas: [{ nome: "Enguinho", desc: "Enguia do brejo. As barbatanas amarelas dão choquinho." },
                        { nome: "Enguião",  desc: "Nada tão rápido que deixa um rastro de faíscas na água." },
                        { nome: "Tempestuíra", desc: "Quando sai da água, o céu escurece e começam os raios." }] },
  rolabosta: { tipos: ["inseto", "pedra"], hp: 82, atk: 18, def: 18, raridade: "rara", vel: 100,
               imagens: ["Img/ImagemClique/criaturas/rolabosta-1.png", "Img/ImagemClique/criaturas/rolabosta-2.png", "Img/ImagemClique/criaturas/rolabosta-3.png"],
               formas: [{ nome: "Rola-Bosta", desc: "Besourinho teimoso: passa o dia empurrando uma bola de terra maior que ele." },
                        { nome: "Rolapedra",  desc: "Trocou a bola de terra por uma pedra. Ninguém sabe para onde ele leva." },
                        { nome: "Rochedão",   desc: "Carrega um pedregulho nas costas como casco. Não há o que o faça recuar." }] },
  minhoca:   { tipos: ["terra", "inseto"], hp: 74, atk: 20, def: 12, raridade: "comum", vel: 90,
               // TODO: a 3ª forma usa a imagem da 2ª até chegar a minhoca-3 com fundo transparente
               imagens: ["Img/ImagemClique/criaturas/minhoca-1.png", "Img/ImagemClique/criaturas/minhoca-2.png", "Img/ImagemClique/criaturas/minhoca-2.png"],
               formas: [{ nome: "Minhoquinha", desc: "Vive cavando túneis depois da chuva. Tem uma boca cheia de dentinhos." },
                        { nome: "Minhocão",    desc: "Ganhou placas duras nas costas e atravessa o chão como se fosse água." },
                        { nome: "Minhocuçu",   desc: "Gigante como o minhocuçu do cerrado: quando passa, a terra treme." }] },
  tatu:      { tipos: ["terra"], hp: 78, atk: 18, def: 15, raridade: "comum", vel: 85,
               imagens: ["Img/ImagemClique/criaturas/tatu-1.png", "Img/ImagemClique/criaturas/tatu-2.png", "Img/ImagemClique/criaturas/tatu-3.png"],
               formas: [{ nome: "Tatuzinho", desc: "Fuça a terra atrás de raízes e se assusta com qualquer barulho." },
                        { nome: "Tatubola",  desc: "Quando se sente ameaçado, vira uma bola blindada e sai rolando." },
                        { nome: "Canastrão", desc: "Grande como o tatu-canastra: cava uma toca inteira em poucos segundos." }] },
  gosma:     { tipos: ["veneno"], hp: 66, atk: 22, def: 10, raridade: "rara", vel: 95,
               imagens: ["Img/ImagemClique/criaturas/toxico-1.png", "Img/ImagemClique/criaturas/toxico-2.png", "Img/ImagemClique/criaturas/toxico-3.png"],
               formas: [{ nome: "Atomeleca",  desc: "Uma meleca brilhante que escorreu de um barril esquecido. Brilha no escuro e deixa um rastro verde." },
                        { nome: "Radiotonel", desc: "Entrou num tonel velho e virou parte dele. Quando fica bravo, vaza gosma radioativa pela boca." },
                        { nome: "Plutonel",   desc: "Um tonel gigante que não para de vazar. O ar em volta zumbe e nenhuma planta cresce por perto." }] },
  camelo:    { tipos: ["fogo", "pedra"], hp: 80, atk: 20, def: 16, raridade: "rara", vel: 90,
               imagens: ["Img/ImagemClique/criaturas/camelo-1.png", "Img/ImagemClique/criaturas/camelo-2.png", "Img/ImagemClique/criaturas/camelo-3.png"],
               formas: [{ nome: "Brasamelo", desc: "Camelinho de pedra quente. A corcova é um vulcãozinho que solta brasa quando ele espirra." },
                        { nome: "Magmelo",   desc: "A lava escorre pelas rachaduras do corpo. Atravessa a encosta sem nunca sentir sede." },
                        { nome: "Vulcamelo", desc: "Um vulcão que anda. Quando bufa, sai fumaça pelo nariz e a terra fica quente em volta." }] },
  mariposa:  { tipos: ["veneno", "inseto"], hp: 58, atk: 22, def: 9, raridade: "rara", vel: 170,
               imagens: ["Img/ImagemClique/criaturas/mariposa-1.png", "Img/ImagemClique/criaturas/mariposa-2.png", "Img/ImagemClique/criaturas/mariposa-3.png"],
               formas: [{ nome: "Taturoxa",  desc: "Taturana roxa que deixa um rastro de gosma por onde passa. Não encoste nos pelos!" },
                        { nome: "Casulumbra", desc: "Pendurada num galho, só os olhos brilham de dentro do casulo. Solta fumaça roxa quando alguém chega perto." },
                        { nome: "Bruxária",  desc: "Como as mariposas-bruxa que entram em casa à noite. Bate as asas e espalha um pó que dá tontura." }] },
  arara:     { tipos: ["vento"], hp: 62, atk: 21, def: 10, raridade: "comum", vel: 200,
               imagens: ["Img/ImagemClique/criaturas/arara-1.png", "Img/ImagemClique/criaturas/arara-2.png", "Img/ImagemClique/criaturas/arara-3.png"],
               formas: [{ nome: "Ararinha", desc: "Filhote barulhento de arara-azul. Grita quando está feliz, e está sempre feliz." },
                        { nome: "Araventa", desc: "Mergulha do céu tão rápido que o vento assobia atrás dela." },
                        { nome: "Tufarara", desc: "Quando abre as asas enormes, levanta um tufão que derruba quem estiver na frente." }] },
  papagaio:  { tipos: ["vento", "veneno"], hp: 60, atk: 22, def: 10, raridade: "rara", vel: 185,
               // TODO: a 2ª forma usa a imagem da 1ª até chegar a papagaio-2 com fundo transparente
               imagens: ["Img/ImagemClique/criaturas/papagaio-1.png", "Img/ImagemClique/criaturas/papagaio-1.png", "Img/ImagemClique/criaturas/papagaio-3.png"],
               formas: [{ nome: "Lourinho",   desc: "Papagaio que cresceu comendo frutinhas perto do lixão. Repete tudo o que ouve, inclusive o zumbido do Geiger." },
                        { nome: "Lourânio",   desc: "Ganhou placas de metal no peito e as penas brilham no escuro. Onde ele pousa, a grama amarela." },
                        { nome: "Papatômico", desc: "Quando abre as asas, levanta uma ventania tóxica. As penas das pontas brilham verde-limão." }] },
  // ---- um tipo só ----
  // agitada: quase não para quieta no visor da câmera (mais difícil de fotografar)
  joaninha:  { tipos: ["inseto"], hp: 60, atk: 21, def: 12, raridade: "comum", vel: 235, agitada: true,
               imagens: ["Img/ImagemClique/criaturas/joaninha-1.png", "Img/ImagemClique/criaturas/joaninha-2.png", "Img/ImagemClique/criaturas/joaninha-3.png"],
               formas: [{ nome: "Pintinha",   desc: "Joaninha sapeca que não para quieta. Conta as próprias pintas e sempre erra a conta." },
                        { nome: "Joaninja",   desc: "Usa uma máscara no rosto e some no meio das folhas. Só se vê o vulto vermelho." },
                        { nome: "Joanarmada", desc: "A carapaça virou armadura e as garras douradas cortam até casca de árvore." }] },
  totem:     { tipos: ["pedra"], hp: 90, atk: 19, def: 22, raridade: "comum", vel: 55,
               imagens: ["Img/ImagemClique/criaturas/totem-1.png", "Img/ImagemClique/criaturas/totem-2.png", "Img/ImagemClique/criaturas/totem-3.png"],
               formas: [{ nome: "Itazinho", desc: "Pedrinha viva que cochila do lado do velho totem da mata. Itá quer dizer pedra em tupi." },
                        { nome: "Itaruna",  desc: "As runas no peito brilham quando alguém chega perto da clareira que ele protege." },
                        { nome: "Totemitá", desc: "O próprio guardião do totem. Dizem que a estátua da clareira foi esculpida à sua imagem." }] },
  coelho:    { tipos: ["raio"], hp: 62, atk: 23, def: 9, raridade: "comum", vel: 190,
               imagens: ["Img/ImagemClique/criaturas/coelho-1.png", "Img/ImagemClique/criaturas/coelho-2.png", "Img/ImagemClique/criaturas/coelho-3.png"],
               formas: [{ nome: "Faisquinho", desc: "Coelhinho que solta faísca pelas orelhas quando fica animado. Ou seja: sempre." },
                        { nome: "Relampejo",  desc: "Pula tão rápido de uma moita para outra que deixa um risco de luz no ar." },
                        { nome: "Trovoelho",  desc: "Quando bate as patas no chão, o estrondo parece trovão e o pelo fica todo arrepiado." }] },
  // ---- difíceis de fotografar (raros; os dois felinos/macacos quase não param quietos) ----
  mico:      { tipos: ["planta"], hp: 64, atk: 22, def: 11, raridade: "rara", vel: 215, agitada: true,
               imagens: ["Img/ImagemClique/criaturas/mico-1.png", "Img/ImagemClique/criaturas/mico-2.png", "Img/ImagemClique/criaturas/mico-3.png"],
               formas: [{ nome: "Miquito",  desc: "Mico-leão de juba dourada com folhinhas brotando no pelo. Vive pulando de galho em galho na copa da mata." },
                        { nome: "Micipó",   desc: "O rabo virou um cipó comprido. Se pendura nele e some entre as folhas num piscar de olhos." },
                        { nome: "Copaleão", desc: "Rei da copa das árvores. Quando ruge, a mata inteira floresce em volta dele." }] },
  capivara:  { tipos: ["agua"], hp: 76, atk: 19, def: 15, raridade: "rara", vel: 120,
               imagens: ["Img/ImagemClique/criaturas/capivara-1.png", "Img/ImagemClique/criaturas/capivara-2.png", "Img/ImagemClique/criaturas/capivara-3.png"],
               // capivara-1 veio com fundo preto: ele é apagado só na tela (brilho máx. 12 = preto puro)
               fundoEscuro: [12, null, null],
               formas: [{ nome: "Capivarinha",   desc: "Tranquila como toda capivara: passa o dia boiando no brejo, envolta numa marolinha." },
                        { nome: "Ondivara",      desc: "O pelo virou onda. Quando mergulha, levanta água para todo lado." },
                        { nome: "Maremotivara",  desc: "Calma… até alguém incomodar. Aí ela vira um maremoto de pelo e água." }] },
  jaguatirica: { tipos: ["fogo"], hp: 60, atk: 25, def: 9, raridade: "rara", vel: 230, agitada: true,
               imagens: ["Img/ImagemClique/criaturas/jaguatirica-1.png", "Img/ImagemClique/criaturas/jaguatirica-2.png", "Img/ImagemClique/criaturas/jaguatirica-3.png"],
               formas: [{ nome: "Brasirica",   desc: "Filhote de jaguatirica com pintas de brasa. Corre pelo cerrado deixando faísca no capim seco." },
                        { nome: "Chamatirica", desc: "O rabo pega fogo quando ela caça. Rápida demais para qualquer câmera comum." },
                        { nome: "Jaguabrasa",  desc: "Senhora do cerrado em chamas. Onde ela pisa, o chão fica quente por horas." }] },
  hipopotamo: { tipos: ["terra", "agua"], hp: 92, atk: 20, def: 19, raridade: "rara", vel: 80,
               imagens: ["Img/ImagemClique/criaturas/hipopotamo-1.png", "Img/ImagemClique/criaturas/hipopotamo-2.png", "Img/ImagemClique/criaturas/hipopotamo-3.png"],
               formas: [{ nome: "Lamapotinho", desc: "Filhote coberto de lama. Só aparece quando o brejo está bem atolado." },
                        { nome: "Lamapótamo",  desc: "Afunda na lama até sumir. Só se vêem os olhos e as orelhas." },
                        { nome: "Atolapótamo", desc: "Quando abre a boca, o lamaçal inteiro estremece. Quem chega perto fica atolado." }] },
};
// nome de cada espécie = nome da 1ª forma
// zoom: aumenta na tela as artes que vêm com muita margem vazia (o arquivo não é alterado), uma por forma
CS.ESPECIES.folhuja.zoom = [1.75, 1.3, 1.1];
CS.ESPECIES.enguinho.zoom = [1.6, 1.4, 1.15];
CS.ESPECIES.rolabosta.zoom = [1.45, 1, 1];
CS.ESPECIES.minhoca.zoom = [1.6, 1.2, 1.2];
CS.ESPECIES.tatu.zoom = [1.5, 1.15, 1];
CS.ESPECIES.gosma.zoom = [1.35, 1.45, 1.15];
CS.ESPECIES.camelo.zoom = [1.3, 1.4, 1.25];
CS.ESPECIES.mariposa.zoom = [1.5, 1.25, 1.05];
CS.ESPECIES.arara.zoom = [1.35, 1, 1];
CS.ESPECIES.joaninha.zoom = [1.35, 1.25, 1];
CS.ESPECIES.totem.zoom = [1.25, 1.25, 1.15];
CS.ESPECIES.coelho.zoom = [1.05, 1.2, 1.15];
CS.ESPECIES.papagaio.zoom = [1.3, 1.3, 1];
CS.ESPECIES.mico.zoom = [1.25, 1.2, 1.1];
CS.ESPECIES.capivara.zoom = [1.25, 1.25, 1.1];
CS.ESPECIES.jaguatirica.zoom = [1.45, 1.25, 1.1];
CS.ESPECIES.hipopotamo.zoom = [1.45, 1.25, 1.1];
CS.zoomArte = (id, est = 0) => (CS.ESPECIES[id].zoom || [])[est] || 1;
// recorte: esconde sobras em volta do desenho (o arquivo não é alterado). Elipse em frações de um
// quadrado com o lado maior da imagem: centro (cx, cy) e raios (rx, ry)
CS.ESPECIES.folhuja.recorte = [{ cx: 0.49, cy: 0.5, rx: 0.27, ry: 0.27 }, null, null];   // anel escuro na 1ª forma
CS.recorteArte = (id, est = 0) => (CS.ESPECIES[id].recorte || [])[est] || null;
// estilo de um <img> da arte (caixa quadrada com object-fit: contain): zoom + recorte
CS.estiloArte = (id, est = 0) => {
  const r = CS.recorteArte(id, est);
  return `scale:${CS.zoomArte(id, est)}` + (r ? `;clip-path:ellipse(${r.rx * 100}% ${r.ry * 100}% at ${r.cx * 100}% ${r.cy * 100}%)` : "");
};
for (const e of Object.values(CS.ESPECIES)) { e.nome = e.formas[0].nome; e.desc = e.formas[0].desc; e.tipo = e.tipos[0]; }

// ---------- evolução ----------
// pontos de foto acumulados (não zeram ao evoluir): 20 → 2ª forma, 50 → 3ª forma
CS.EVOLUCAO = [20, 50];
// depois da forma final os pontos seguem contando (sem mostrar o número) até este limite;
// no limite a barra fica vermelha. Base para futuras missões de "200 de cada Bichim".
CS.PONTOS_MAX = 200;
// TESTE (protótipo): no álbum, com uma criatura aberta, o botão "+ Foto" (ou a tecla +) soma
// uma foto nela sem precisar caçar de novo. Desligado no jogo; mude para true só para testar.
CS.MODO_TESTE = false;
CS.PONTOS = { foto: 1, fotoPerfeita: 3, vitoria: 2 };   // vitória: para cada carta que entrou na batalha
CS.MULT_ESTAGIO = [1, 1.35, 1.75];                      // atributos de cada forma
CS.MULT_BRILHANTE = 1.1;
// câmeras: a Dona Ipê troca por uma melhor quando a missão (fotos perfeitas) é cumprida.
// mira = raio da mira no visor; foco = segundos para o foco encher; filme = fotos por encontro;
// lentidao = multiplica a velocidade do Bichim no visor (só as duas últimas: ele parece mais lento);
// meta = fotos perfeitas para ganhar a próxima (o contador zera a cada câmera nova)
CS.CAMERAS = [
  { nome: "Câmera velha",        icone: "📷", mira: 38, foco: 1.6,  filme: 3, meta: 20 },
  { nome: "Câmera compacta",     icone: "📷", mira: 43, foco: 1.35, filme: 3, meta: 50 },
  { nome: "Câmera digital",      icone: "📸", mira: 48, foco: 1.1,  filme: 3, meta: 100 },
  { nome: "Câmera profissional", icone: "📸", mira: 53, foco: 0.9,  filme: 4, meta: 200, lentidao: 0.85 },
  { nome: "Teleobjetiva",        icone: "🔭", mira: 58, foco: 0.75, filme: 4, meta: null, lentidao: 0.7 },
];
CS.cameraAtual = () => CS.CAMERAS[Math.min((CS.estado && CS.estado.camera) || 0, CS.CAMERAS.length - 1)];

CS.ORDEM = ["fogueirinha", "garoa", "brotinho", "folhuja", "enguinho", "rolabosta", "minhoca", "tatu", "gosma", "camelo", "mariposa", "arara", "joaninha", "totem", "coelho", "papagaio", "mico", "capivara", "jaguatirica", "hipopotamo"];

// folhas de sprites dos personagens (3 colunas × 4 linhas, ver arte.js)
CS.PERSONAGENS = {
  jogador: "Img/ImagemClique/personagem/jogador.png",
  ipe:     "Img/ImagemClique/personagem/dona-ipe.png",
  lia:     "Img/ImagemClique/personagem/lia.png",
  caio:    "Img/ImagemClique/personagem/caio.png",
  bento:   "Img/ImagemClique/personagem/bento.png",
  chico:   "Img/ImagemClique/personagem/chico.png",
  severino: "Img/ImagemClique/personagem/severino.png",
  garoto:  "Img/ImagemClique/personagem/garoto.png",
  escoteira: "Img/ImagemClique/personagem/escoteira.png",
  mochileiro: "Img/ImagemClique/personagem/mochileiro.png",
  nadadora: "Img/ImagemClique/personagem/nadadora.png",
  marta:   "Img/ImagemClique/personagem/marta.png",
  supervisor: "Img/ImagemClique/personagem/supervisor.png",
};

// ---------- Mapa: os mapas do mundo ficam em mapas.js ----------
CS.TILE = 32;
// texturas do chão (PNG quadrado, sem emenda). "blocos": quantos quadrados do mapa
// uma imagem cobre de lado — a textura se repete pelo mapa todo.
// chão comum do mapa atual (cada mapa pode trocar, ver "chao" em mapas.js)
CS.CHAO_BASE = "grama";
CS.TEXTURAS = {
  grama: { src: "Img/ImagemClique/mapa/grama.png", blocos: 4 },
  "mato-campina": { src: "Img/ImagemClique/mapa/mato-campina.png", blocos: 4 },
  "mato-brejo":   { src: "Img/ImagemClique/mapa/mato-brejo.png", blocos: 4 },
  // lamaçal: o mesmo mato do brejo, pintado de marrom-lama só na tela
  "mato-lama":    { src: "Img/ImagemClique/mapa/mato-brejo.png", blocos: 4, filtro: "sepia(1) saturate(1.6) hue-rotate(-12deg) brightness(0.78)" },
  "mato-vulcao":  { src: "Img/ImagemClique/mapa/mato-vulcao.png", blocos: 4 },
  caminho:        { src: "Img/ImagemClique/mapa/caminho.png", blocos: 4 },
  agua:           { src: "Img/ImagemClique/mapa/agua.png", blocos: 4 },
  lava:           { src: "Img/ImagemClique/mapa/lava.png", blocos: 4 },
  "chao-vulcao":  { src: "Img/ImagemClique/mapa/chao-vulcao.png", blocos: 4 },
};
// objetos do mapa (PNG com fundo transparente). largura: em quadrados do mapa;
// base: altura (0 a 1) da imagem onde fica o pé do objeto, que encosta no chão do quadrado
CS.OBJETOS = {
  arvore: { src: "Img/ImagemClique/mapa/arvore.png", largura: 1.3, base: 0.93 },
  // estátua do totem (clareira escondida da Mata Fechada)
  totem: { src: "Img/ImagemClique/mapa/totem.png", largura: 4.2, base: 0.97, sombra: 0.8 },
  "entrada-caverna": { src: "Img/ImagemClique/mapa/entrada-caverna.png", largura: 2.6, base: 0.9 },
  // Usina Velha: prédio no Rio Grande, barris (obstáculo) e poças verdes (enfeite do chão)
  usina: { src: "Img/ImagemClique/mapa/usina.png", largura: 11, base: 0.97 },
  barris: { src: "Img/ImagemClique/mapa/barris.png", largura: 1.8, base: 0.92 },
  placa:  { src: "Img/ImagemClique/mapa/placa.png", largura: 2.1, base: 0.95, fundoEscuro: 75,
    filtro: "saturate(1.2) brightness(1.06) drop-shadow(0 0 1.5px #2b1607) drop-shadow(0 0 1px #2b1607) drop-shadow(0 4px 3px rgba(0, 0, 0, 0.45))" },   // fundo escuro apagado só na tela
  "poca-toxica": { src: "Img/ImagemClique/mapa/poca-toxica.png", largura: 2.4, base: 0.74, filtro: "drop-shadow(0 0 4px rgba(120, 255, 60, 0.6))" },
  "entrada-vulcanica": { src: "Img/ImagemClique/mapa/entrada-vulcanica.png", largura: 2.6, base: 0.9 },
  "arvore-queimada": { src: "Img/ImagemClique/mapa/arvore-queimada.png", largura: 1.7, base: 0.93,
    sombra: 0.45, filtro: "brightness(1.45) drop-shadow(0 0 3px rgba(255, 150, 70, 0.75))" },
  pedra:  { src: "Img/ImagemClique/mapa/pedra.png", largura: 1.4, base: 0.97 },
  flores: { src: "Img/ImagemClique/mapa/flores.png", largura: 1.6, base: 1.17 },
  casa:   { src: "Img/ImagemClique/mapa/casa.png", largura: 3.5, base: 0.97 },   // ocupa 3x3 quadrados
  // a mesma casa com outra cor de telhado (trocada só na tela; ver "casas" no mapa)
  "casa-azul":    { src: "Img/ImagemClique/mapa/casa.png", largura: 3.5, base: 0.97, telhado: 212 },
  "casa-amarela": { src: "Img/ImagemClique/mapa/casa.png", largura: 3.5, base: 0.97, telhado: 44 },
  "casa-verde":   { src: "Img/ImagemClique/mapa/casa.png", largura: 3.5, base: 0.97, telhado: 128 },
  "casa-roxa":    { src: "Img/ImagemClique/mapa/casa.png", largura: 3.5, base: 0.97, telhado: 280 },
};

// peças da folha de pedras vulcânicas: "recorte" [x, y, largura, altura] desenha só aquele pedaço
// da folha na hora de mostrar (o arquivo fica inteiro). "cinza" tira o tom de fogo, para a Gruta.
(function () {
  const src = "Img/ImagemClique/mapa/pedras-vulcanicas.png", cinza = "saturate(0.25) brightness(1.25)";
  const p = (recorte, largura, extra) => ({ src, recorte, largura, base: 0.95, ...extra });
  Object.assign(CS.OBJETOS, {
    // paredes de caverna (uma por quadrado, escolhida pela posição)
    "rocha-vulc-1": p([11, 92, 329, 383], 1.35),   // pico com lava
    "rocha-vulc-2": p([332, 200, 308, 248], 1.35),
    "rocha-vulc-3": p([638, 200, 329, 275], 1.35),
    "rocha-vulc-4": p([968, 224, 317, 221], 1.35),
    "rocha-vulc-5": p([1283, 110, 242, 363], 1.15),  // pico alto
    "rocha-vulc-6": p([20, 540, 248, 193], 1.3),
    "rocha-lisa-1": p([284, 556, 232, 184], 1.3),
    "rocha-lisa-2": p([532, 556, 280, 176], 1.35),
    "rocha-lisa-3": p([828, 540, 208, 192], 1.2),
    "rocha-cinza-1": p([284, 556, 232, 184], 1.3, { filtro: cinza }),
    "rocha-cinza-2": p([532, 556, 280, 176], 1.35, { filtro: cinza }),
    "rocha-cinza-3": p([828, 540, 208, 192], 1.2, { filtro: cinza }),
    // pedras soltas no caminho (o)
    "pedra-vulc-1": p([1316, 580, 200, 160], 1.05),
    "pedra-vulc-2": p([36, 804, 232, 144], 1.1),
    "pedra-vulc-3": p([1188, 828, 152, 104], 0.85),
    cristal:         p([1060, 516, 240, 224], 1.2, { filtro: "drop-shadow(0 0 6px rgba(255, 110, 40, 0.8))" }),
    "cristal-p":     p([980, 804, 160, 144], 0.9, { filtro: "drop-shadow(0 0 5px rgba(255, 110, 40, 0.8))" }),
    "pedra-cinza":   p([828, 540, 208, 192], 1.0, { filtro: cinza }),
    // enfeites do chão (não bloqueiam)
    "pedrinhas-1": p([324, 828, 224, 96], 0.8),
    "pedrinhas-2": p([604, 844, 184, 96], 0.7),
    "pedrinhas-cinza-1": p([324, 828, 224, 96], 0.8, { filtro: cinza }),
    "pedrinhas-cinza-2": p([604, 844, 184, 96], 0.7, { filtro: cinza }),
  });
})();
