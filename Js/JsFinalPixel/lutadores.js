// Final Pixel — elenco de lutadores.
// Sprites de LuizMelo (licença CC0): Martial Hero, Martial Hero 2, Martial Hero 3 e Huntress.
// Mais: Fantasy Warrior, Medieval King Pack 2, Medieval Warrior Pack, Medieval Warrior Pack 2, Hero Knight 2 e Evil Wizard 2, também de LuizMelo (CC0).
// Cada folha de animação é uma linha de quadros de "quadro" px de largura (e "quadroAltura", se não forem quadrados).
//
// Medidas tiradas dos próprios sprites (em px do sprite, a partir do centro do quadro):
//   pe      → linha onde os pés tocam o chão
//   figura  → altura do boneco parado (usada para deixar todos do mesmo tamanho na tela)
//   tamanho → ajuste fino da altura na tela (o Takeshi luta agachado e ficava grande demais)
// Golpes:
//   fps      → velocidade da animação
//   ativos   → quadros em que o golpe acerta
//   alcance  → até onde a arma/rastro chega (reserva: o jogo mede o alcance real em cada quadro)
//   dash     → quadros em que o lutador avança e a velocidade do avanço
//   projetil → quadro em que a lança é arremessada
(function () {
  const BASE = "Img/ImagemFinalPixel/";

  window.FP_LUTADORES = [
    {
      id: "ronin", nome: "Ronin", cor: "#ff6b6b", titulo: "Samurai errante",
      quadro: 200, pe: 121, figura: 49,
      velocidade: 235, forca: 1.1,
      stats: { velocidade: 2, forca: 5, alcance: 5 },
      golpesDesc: { rapido: "corte horizontal", forte: "corte de cima para baixo", especial: "investida com a espada brilhando" },
      anims: {
        idle: [8, 8], run: [8, 12], jump: [2, 8], fall: [2, 8],
        attack1: [6], attack2: [6], "take-hit": [4, 10], death: [6, 8]
      },
      golpes: {
        rapido:   { anim: "attack1", fps: 14, ativos: [4, 5], alcance: 88, dano: 60,  stun: .32, kb: 260 },
        forte:    { anim: "attack2", fps: 11, ativos: [4, 5], alcance: 93, dano: 100, stun: .45, kb: 420 },
        especial: { anim: "attack2", fps: 10, ativos: [4, 5], alcance: 93, dano: 150, stun: .6,  kb: 620,
                    dash: { de: 1, ate: 3, vel: 950 } }
      }
    },
    {
      id: "kage", nome: "Kage", cor: "#4ecdc4", titulo: "Ninja da máscara rubra",
      quadro: 200, pe: 127, figura: 54,
      velocidade: 270, forca: 1,
      stats: { velocidade: 4, forca: 4, alcance: 4 },
      golpesDesc: { rapido: "corte em meia-lua", forte: "corte giratório largo", especial: "avanço relâmpago com corte giratório" },
      anims: {
        idle: [4, 5], run: [8, 12], jump: [2, 8], fall: [2, 8],
        attack1: [4], attack2: [4], "take-hit": [3, 10], death: [7, 8]
      },
      golpes: {
        rapido:   { anim: "attack1", fps: 11, ativos: [2],    alcance: 82, dano: 60,  stun: .32, kb: 260 },
        forte:    { anim: "attack2", fps: 8,  ativos: [2, 3], alcance: 85, dano: 100, stun: .45, kb: 420 },
        especial: { anim: "attack2", fps: 8,  ativos: [2, 3], alcance: 85, dano: 150, stun: .6,  kb: 620,
                    dash: { de: 0, ate: 1, vel: 1000 } }
      }
    },
    {
      id: "takeshi", nome: "Takeshi", cor: "#ffd34d", titulo: "Espadachim veloz",
      quadro: 126, pe: 81, figura: 40, tamanho: .78,
      velocidade: 300, forca: .9,
      stats: { velocidade: 5, forca: 3, alcance: 4 },
      golpesDesc: { rapido: "estocada rápida", forte: "corte em arco", especial: "avanço com corte rasteiro" },
      anims: {
        idle: [10, 10], run: [8, 12], jump: [3, 8], fall: [3, 8],
        attack1: [7], attack2: [6], attack3: [9], "take-hit": [3, 10], death: [11, 10]
      },
      golpes: {
        rapido:   { anim: "attack1", fps: 16, ativos: [4, 5], alcance: 61, dano: 60,  stun: .32, kb: 260 },
        forte:    { anim: "attack2", fps: 11, ativos: [3],    alcance: 61, dano: 100, stun: .45, kb: 420 },
        especial: { anim: "attack3", fps: 14, ativos: [6],    alcance: 61, dano: 150, stun: .6,  kb: 620,
                    dash: { de: 4, ate: 5, vel: 820 } }
      }
    },
    {
      id: "yuna", nome: "Yuna", cor: "#b07cff", titulo: "Caçadora da lança",
      quadro: 150, pe: 96, figura: 39,
      velocidade: 280, forca: .9,
      stats: { velocidade: 4, forca: 3, alcance: 3 },
      golpesDesc: { rapido: "estocada de lança", forte: "golpe de lança por cima", especial: "arremessa a lança de longe" },
      anims: {
        idle: [8, 6], run: [8, 12], jump: [2, 8], fall: [2, 8],
        attack1: [5], attack2: [5], attack3: [7], "take-hit": [3, 10], death: [8, 8]
      },
      golpes: {
        rapido:   { anim: "attack1", fps: 13, ativos: [3], alcance: 50, dano: 60,  stun: .32, kb: 260 },
        forte:    { anim: "attack2", fps: 10, ativos: [3], alcance: 50, dano: 100, stun: .45, kb: 420 },
        especial: { anim: "attack3", fps: 12, ativos: [],  alcance: 0,  dano: 120, stun: .55, kb: 560,
                    projetil: { quadro: 6, vel: 950 } }
      },
      // a lança voando é desenhada na mesma escala da Yuna, então fica do tamanho da que ela segura;
      // "ponta" = distância (px do sprite) do centro do quadro até a ponta da lança
      projetil: { img: "lanca-voando", quadros: 4, largura: 60, altura: 20, ponta: 22 }
    },
    {
      id: "guerreiro", nome: "Kael", cor: "#5dc8ff", titulo: "Guerreiro da lâmina gélida",
      quadro: 162, pe: 100, figura: 44, fatorAlcance: .85,
      velocidade: 260, forca: .9,
      stats: { velocidade: 3, forca: 3, alcance: 4 },
      golpesDesc: { rapido: "corte com rastro de gelo", forte: "meia-lua gélida dos dois lados", especial: "avanço com explosão de gelo" },
      anims: {
        idle: [10, 8], run: [8, 12], jump: [3, 8], fall: [3, 8],
        attack1: [7], attack2: [7], attack3: [8], "take-hit": [3, 10], death: [7, 8]
      },
      golpes: {
        rapido:   { anim: "attack1", fps: 14, ativos: [4],       alcance: 51, dano: 60,  stun: .32, kb: 260 },
        forte:    { anim: "attack2", fps: 11, ativos: [2],       alcance: 54, dano: 100, stun: .45, kb: 420 },
        especial: { anim: "attack3", fps: 12, ativos: [4, 5],    alcance: 69, dano: 150, stun: .6,  kb: 620,
                    dash: { de: 2, ate: 3, vel: 750 } }
      }
    },
    {
      id: "rei", nome: "Arthur", cor: "#ff9f43", titulo: "Rei de Camelot",
      quadro: 160, quadroAltura: 111, pe: 104, figura: 53,
      velocidade: 225, forca: 1.15,
      stats: { velocidade: 2, forca: 5, alcance: 5 },
      golpesDesc: { rapido: "corte horizontal largo", forte: "meia-lua real", especial: "investida com estocada" },
      anims: {
        idle: [8, 7], run: [8, 12], jump: [2, 8], fall: [2, 8],
        attack1: [4], attack2: [4], attack3: [4], "take-hit": [4, 10], death: [6, 8]
      },
      golpes: {
        rapido:   { anim: "attack1", fps: 10, ativos: [2],    alcance: 70, dano: 60,  stun: .32, kb: 260 },
        forte:    { anim: "attack2", fps: 8,  ativos: [2],    alcance: 78, dano: 100, stun: .45, kb: 420 },
        especial: { anim: "attack3", fps: 8,  ativos: [2, 3], alcance: 73, dano: 150, stun: .6,  kb: 620,
                    dash: { de: 1, ate: 2, vel: 900 } }
      }
    },
    {
      // o pacote tem um ataque só: o forte usa a animação de investida (dash) como golpe de ombro
      id: "cavaleiro", nome: "Ragnar", cor: "#7ea6ff", titulo: "Guerreiro de armadura",
      quadro: 140, pe: 82, figura: 38, tamanho: .9,
      velocidade: 270, forca: 1,
      stats: { velocidade: 4, forca: 4, alcance: 3 },
      golpesDesc: { rapido: "corte em meia-lua", forte: "investida de ombro", especial: "avanço com corte brilhante" },
      anims: {
        idle: [11, 9], run: [8, 12], jump: [4, 10], fall: [4, 10],
        attack1: [6], dash: [4], "take-hit": [4, 10], death: [9, 8]
      },
      golpes: {
        rapido:   { anim: "attack1", fps: 16, ativos: [4],       alcance: 48, dano: 60,  stun: .32, kb: 260 },
        forte:    { anim: "dash",    fps: 9,  ativos: [1, 2, 3], alcance: 11, alcanceMin: 30, dano: 100, stun: .45, kb: 480,
                    dash: { de: 0, ate: 3, vel: 310 } },
        especial: { anim: "attack1", fps: 11, ativos: [4],       alcance: 48, dano: 150, stun: .6,  kb: 620,
                    dash: { de: 1, ate: 3, vel: 450 } }
      }
    },
    {
      id: "mercenario", nome: "Bastian", cor: "#e74c3c", titulo: "Mercenário de vermelho",
      quadro: 150, pe: 94, figura: 40, tamanho: .92,
      velocidade: 255, forca: 1,
      stats: { velocidade: 4, forca: 3, alcance: 4 },
      golpesDesc: { rapido: "corte diagonal", forte: "golpe em meia-lua", especial: "estocada com avanço" },
      anims: {
        idle: [8, 8], run: [8, 12], jump: [2, 8], fall: [2, 8],
        attack1: [4], attack2: [4], attack3: [4], "take-hit": [4, 10], death: [6, 8]
      },
      golpes: {
        rapido:   { anim: "attack1", fps: 13, ativos: [2],    alcance: 54, dano: 60,  stun: .32, kb: 260 },
        forte:    { anim: "attack2", fps: 9,  ativos: [2],    alcance: 72, dano: 100, stun: .45, kb: 450 },
        especial: { anim: "attack3", fps: 10, ativos: [2, 3], alcance: 65, dano: 150, stun: .6,  kb: 620,
                    dash: { de: 1, ate: 3, vel: 500 } }
      }
    },
    {
      // quadros de 184x137; a corrida é a "Run2" (postura melhorada) e o attack3 vem do download "Version 1.2"
      id: "veterano", nome: "Edric", cor: "#e67e22", titulo: "Veterano de guerra",
      quadro: 184, quadroAltura: 137, pe: 124, figura: 80, tamanho: 1.1,
      velocidade: 245, forca: 1.1,
      stats: { velocidade: 3, forca: 5, alcance: 3 },
      golpesDesc: { rapido: "corte diagonal", forte: "varrida pesada", especial: "golpe por cima com avanço" },
      anims: {
        idle: [6, 7], run: [8, 12], jump: [2, 8], fall: [2, 8],
        attack1: [4], attack2: [4], attack3: [4], "take-hit": [3, 10], death: [9, 8]
      },
      golpes: {
        rapido:   { anim: "attack1", fps: 13, ativos: [2], alcance: 90, dano: 60,  stun: .32, kb: 260 },
        // a varrida pega dos dois lados; o desenho para a frente é curto, então ganha um alcance mínimo
        forte:    { anim: "attack2", fps: 10, ativos: [2], alcance: 70, alcanceMin: 78, dano: 100, stun: .45, kb: 450 },
        especial: { anim: "attack3", fps: 9,  ativos: [2], alcance: 61, dano: 150, stun: .6,  kb: 620,
                    dash: { de: 0, ate: 2, vel: 420 } }
      }
    },
    {
      // "figura" menor que o desenho parado: o cajado passa da cabeça e deixaria o mago pequeno demais
      id: "mago", nome: "Sauromar", cor: "#e056fd", titulo: "Feiticeiro da torre negra",
      quadro: 250, pe: 166, figura: 80, tamanho: 1.3,
      velocidade: 220, forca: 1,
      stats: { velocidade: 2, forca: 4, alcance: 5 },
      golpesDesc: { rapido: "espírito sombrio", forte: "espírito sombrio gigante", especial: "espírito sombrio que lança um orbe" },
      anims: {
        idle: [8, 7], run: [8, 12], jump: [2, 8], fall: [2, 8],
        attack1: [8], attack2: [8], "take-hit": [3, 10], death: [7, 8]
      },
      golpes: {
        rapido:   { anim: "attack1", fps: 13, ativos: [3, 4, 5], alcance: 110, dano: 55,  stun: .32, kb: 260 },
        forte:    { anim: "attack2", fps: 10, ativos: [4, 5, 6], alcance: 117, dano: 100, stun: .45, kb: 420 },
        // o orbe sai no quadro em que o espírito surge; se o espírito acertar de perto, o orbe some
        especial: { anim: "attack1", fps: 11, ativos: [3, 4, 5], alcance: 110, dano: 120, stun: .55, kb: 560,
                    projetil: { quadro: 3, vel: 900, saida: 30 } }
      },
      projetil: { raio: 52 }                   // orbe desenhado no código
    }
  ];

  for (const l of window.FP_LUTADORES) l.pasta = BASE + l.id + "/";
})();
