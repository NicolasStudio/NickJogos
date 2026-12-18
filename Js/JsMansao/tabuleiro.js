// =============================================================
//  Mistério na Mansão — mapa do tabuleiro e cartas
// -------------------------------------------------------------
//  A imagem (Img/ImagemMansao/tabuleiro.png) tem uma grade de 30 x 30 casas.
//  Coordenadas: x = coluna (0 à esquerda), y = linha (0 em cima).
//  - corredores : casas por onde os peões andam (1 casa por ponto do dado)
//  - comodos    : retângulos que formam cada cômodo (o peão fica "dentro", sem casa)
//  - portas     : ligam um cômodo a uma casa de corredor (entrar/sair custa 1 passo)
//  - passagens  : portas diretas entre dois cômodos vizinhos (custa 1 passo)
// =============================================================
(() => {
  const N = 30;

  const COMODOS = {
    jardim:     { nome: "Jardim",             rects: [[0, 0, 19, 5], [10, 6, 19, 7]] },
    piscina:    { nome: "Piscina",            rects: [[20, 0, 29, 5]] },
    cozinha:    { nome: "Cozinha",            rects: [[1, 6, 9, 11]] },
    jantar:     { nome: "Sala de Jantar",     rects: [[21, 7, 29, 11]] },
    principal:  { nome: "Sala Principal",     rects: [[11, 11, 18, 12], [10, 13, 19, 19], [11, 20, 18, 20]] },
    recepcao:   { nome: "Sala de Recepção",   rects: [[1, 12, 7, 17]] },
    biblioteca: { nome: "Biblioteca",         rects: [[22, 13, 29, 17]] },
    escritorio: { nome: "Escritório",         rects: [[1, 19, 7, 24]] },
    quarto:     { nome: "Quarto de Hóspedes", rects: [[22, 19, 28, 24]] },
  };

  // retângulos de casas andáveis [x1, y1, x2, y2] (inclusive)
  const CORREDORES = [
    [10, 9, 19, 9],    // faixa de cima (entre o jardim e a sala principal)
    [10, 10, 10, 12],  // descida à esquerda da sala principal
    [9, 12, 9, 12],
    [19, 10, 19, 12],  // descida à direita, ao lado da sala de jantar
    [8, 13, 9, 22],    // corredor da esquerda
    [20, 12, 21, 22],  // corredor da direita
    [8, 21, 21, 22],   // faixa de baixo (passa pelo hall)
    [11, 23, 18, 25],  // hall de entrada
  ];

  // [cômodo, x, y da casa de corredor ao lado da porta]
  const PORTAS = [
    ["cozinha", 10, 10],
    ["jardim", 12, 9], ["jardim", 17, 9],
    ["jantar", 19, 10],
    ["principal", 13, 21], ["principal", 16, 21],
    ["recepcao", 8, 15],
    ["escritorio", 8, 21],
    ["biblioteca", 21, 15],
    ["quarto", 21, 21],
  ];

  // portas diretas entre cômodos vizinhos
  const PASSAGENS = [["cozinha", "jardim"], ["cozinha", "recepcao"], ["recepcao", "escritorio"], ["jardim", "piscina"],
    ["piscina", "jantar"], ["jantar", "biblioteca"], ["biblioteca", "quarto"]];

  // casas de saída no hall (uma por jogador)
  const INICIO = [[14, 24], [15, 24], [13, 24], [16, 24], [12, 24], [17, 24]];

  const SUSPEITOS = [
    { nome: "Dona Glória", desc: "a viúva", cor: "#e63946" },
    { nome: "Seu Arlindo", desc: "o mordomo", cor: "#ffd166" },
    { nome: "Dr. Otávio", desc: "o médico da família", cor: "#2e9d57" },
    { nome: "Marieta", desc: "a cozinheira", cor: "#4cc9f0" },
    { nome: "Rafael", desc: "o sobrinho herdeiro", cor: "#9b5de5" },
    { nome: "Lúcia", desc: "a jardineira", cor: "#f4a261" },
    // a partir daqui, só no modo difícil
    { nome: "Madame Celeste", desc: "a cartomante", cor: "#ff70a6" },
    { nome: "Marcos Pablo", desc: "o motorista", cor: "#a0522d" },
    { nome: "Helena", desc: "a advogada da família", cor: "#e9ecef" },
  ];
  const ARMAS = ["Veneno", "Faca de cozinha", "Tesoura de poda", "Estatueta de bronze", "Taco de golfe", "Gravata de seda",
    // só no modo difícil
    "Atiçador da lareira", "Bola de cristal", "Chave de roda"];

  // modos: quantos suspeitos e armas entram (os primeiros da lista); os cômodos são sempre os 9
  const MODOS = {
    normal:  { nome: "Normal",  qtd: 6, desc: "6 suspeitos, 6 armas e 9 cômodos." },
    dificil: { nome: "Difícil", qtd: 9, desc: "9 suspeitos, 9 armas e 9 cômodos. Mais pistas para cruzar!" },
  };
  // a carta entra no jogo desse modo?
  const noModo = (carta, modo) => carta.startsWith("c:") || +carta.slice(1) < (MODOS[modo] || MODOS.normal).qtd;
  // letra que aparece no peão
  const letra = (s) => s.nome.replace(/^(Dona|Seu|Dr\.|Madame) /, "").charAt(0);

  // cartas: "s0".."s8" (suspeitos), "a0".."a8" (armas), "c:<id>" (cômodos)
  // arte de cada carta: Img/ImagemMansao/cartas/<arquivo>.png (se não existir, o jogo mostra só o nome)
  //   cômodos  : o id do cômodo (cozinha.png, jantar.png…)
  //   suspeitos e armas: o nome sem acento, em minúsculas, com hífens (dona-gloria.png, faca-de-cozinha.png…)
  const PASTA = "Img/ImagemMansao/cartas/";
  const arquivo = (nome) => nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const CARTAS = {};
  // PC usa a arte original; celular usa a cópia leve da pasta mobile/
  const imagens = (nome) => ({ img: PASTA + nome + ".png", imgMobile: PASTA + "mobile/" + nome + ".webp" });
  SUSPEITOS.forEach((s, i) => (CARTAS["s" + i] = { tipo: "s", nome: s.nome, ...imagens(arquivo(s.nome)) }));
  ARMAS.forEach((a, i) => (CARTAS["a" + i] = { tipo: "a", nome: a, ...imagens(arquivo(a)) }));
  Object.entries(COMODOS).forEach(([id, c]) => (CARTAS["c:" + id] = { tipo: "c", nome: c.nome, ...imagens(id) }));

  // ---------- grafo ----------
  const k = (x, y) => x + "," + y;
  const andaveis = new Set();
  CORREDORES.forEach(([x1, y1, x2, y2]) => { for (let x = x1; x <= x2; x++) for (let y = y1; y <= y2; y++) andaveis.add(k(x, y)); });
  const portasDe = {};
  PORTAS.forEach(([c, x, y]) => (portasDe[c] = portasDe[c] || []).push(k(x, y)));
  const vizinhosSala = {};
  PASSAGENS.forEach(([a, b]) => { (vizinhosSala[a] = vizinhosSala[a] || []).push(b); (vizinhosSala[b] = vizinhosSala[b] || []).push(a); });
  const salaDaPorta = {};
  PORTAS.forEach(([c, x, y]) => (salaDaPorta[k(x, y)] = salaDaPorta[k(x, y)] || []).push(c));

  // Para onde dá para ir com "passos" pontos, partindo de pos ({x,y} ou {sala}).
  // ocupadas: casas de corredor com outros peões (não dá para passar nem parar).
  // Entrar num cômodo encerra o movimento; não dá para voltar ao cômodo de onde saiu.
  function alcance(pos, passos, ocupadas) {
    const casas = new Map(), salas = new Map(), fila = [];
    const origemSala = pos.sala || null;
    const visitar = (c, d) => {
      if (d > passos || ocupadas.has(c) || casas.has(c)) return;
      casas.set(c, d); fila.push(c);
    };
    if (origemSala) {
      (portasDe[origemSala] || []).forEach((c) => visitar(c, 1));
      (vizinhosSala[origemSala] || []).forEach((s) => { if (passos >= 1) salas.set(s, 1); });
    } else {
      casas.set(k(pos.x, pos.y), 0); fila.push(k(pos.x, pos.y));
    }
    while (fila.length) {
      const c = fila.shift(), d = casas.get(c);
      (salaDaPorta[c] || []).forEach((s) => { if (s !== origemSala && d + 1 <= passos && !(salas.get(s) <= d + 1)) salas.set(s, d + 1); });
      const [x, y] = c.split(",").map(Number);
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { const v = k(x + dx, y + dy); if (andaveis.has(v)) visitar(v, d + 1); });
    }
    if (!origemSala) casas.delete(k(pos.x, pos.y));
    return { casas, salas };
  }

  window.MANSAO = { N, COMODOS, CORREDORES, PORTAS, PASSAGENS, INICIO, SUSPEITOS, ARMAS, MODOS, noModo, letra, CARTAS, andaveis, alcance, k };
})();
