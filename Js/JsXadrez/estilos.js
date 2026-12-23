// =============================================================
//  Xadrez — estilos da loja: tabuleiros e conjuntos de peças
// -------------------------------------------------------------
//  As peças são desenhadas em SVG (viewBox 100×100) e pintadas com as cores de
//  cada conjunto. Degradês ficam num <svg> escondido da página (DEGRADES).
//  Para criar um estilo novo é só acrescentar um item nas listas abaixo.
// =============================================================
window.XadrezEstilos = (() => {
  // ---------------- tabuleiros ----------------
  // clara/escura: cores das casas; moldura: borda; extra: classe CSS com efeitos (ver style.css)
  const TABULEIROS = [
    { id: "classico", nome: "Clássico", preco: 0, clara: "#efd9b4", escura: "#b58863", moldura: "#5c3a1e" },
    { id: "torneio", nome: "Torneio", preco: 80, clara: "#eeeed2", escura: "#769656", moldura: "#2f3d22" },
    { id: "oceano", nome: "Oceano", preco: 150, clara: "#dff1f7", escura: "#4a8fb5", moldura: "#16374d", extra: "ondas" },
    { id: "marmore", nome: "Mármore", preco: 250, clara: "#ece9e4", escura: "#8a8580", moldura: "#3a3633", extra: "marmore" },
    { id: "doce", nome: "Doce de Morango", preco: 250, clara: "#ffe3ec", escura: "#f08aa8", moldura: "#8c2f4f" },
    { id: "neon", nome: "Noite Neon", preco: 450, clara: "#262a4a", escura: "#14162b", moldura: "#0a0b18", extra: "neon" },
    { id: "real", nome: "Real Dourado", preco: 900, clara: "#f3d57a", escura: "#2a2118", moldura: "#1a140c", extra: "real" },
  ];

  // ---------------- peças ----------------
  // corpo: preenchimento; linha: contorno; detalhe: olho do cavalo, fenda do bispo; brilho: aura (filtro CSS)
  const PECAS = [
    { id: "classicas", nome: "Clássicas", preco: 0,
      branca: { corpo: "#f7f2e6", linha: "#2b2622", detalhe: "#2b2622" },
      preta: { corpo: "#33302d", linha: "#0f0d0b", detalhe: "#d9d2c5" } },
    { id: "madeira", nome: "Madeira", preco: 100,
      branca: { corpo: "url(#xd-madeira-clara)", linha: "#6b4420", detalhe: "#6b4420" },
      preta: { corpo: "url(#xd-madeira-escura)", linha: "#2a160a", detalhe: "#e8c48c" } },
    { id: "ouro-prata", nome: "Ouro e Prata", preco: 300,
      branca: { corpo: "url(#xd-prata)", linha: "#4a5058", detalhe: "#4a5058" },
      preta: { corpo: "url(#xd-ouro)", linha: "#5a3d06", detalhe: "#5a3d06" } },
    { id: "neon", nome: "Neon", preco: 450,
      branca: { corpo: "#0d1424", linha: "#3ff2ff", detalhe: "#3ff2ff", brilho: "drop-shadow(0 0 4px #3ff2ff)" },
      preta: { corpo: "#1c0d22", linha: "#ff4fe0", detalhe: "#ff4fe0", brilho: "drop-shadow(0 0 4px #ff4fe0)" } },
    { id: "cristal", nome: "Cristal", preco: 600,
      branca: { corpo: "url(#xd-cristal-claro)", linha: "#9fd8ff", detalhe: "#ffffff", brilho: "drop-shadow(0 0 3px rgba(160,220,255,0.9))" },
      preta: { corpo: "url(#xd-cristal-roxo)", linha: "#c79bff", detalhe: "#ffffff", brilho: "drop-shadow(0 0 3px rgba(190,140,255,0.9))" } },
    { id: "fogo-gelo", nome: "Fogo e Gelo", preco: 900,
      branca: { corpo: "url(#xd-gelo)", linha: "#1d5f8c", detalhe: "#ffffff", brilho: "drop-shadow(0 0 4px rgba(120,210,255,0.85))" },
      preta: { corpo: "url(#xd-fogo)", linha: "#6e1405", detalhe: "#ffe066", brilho: "drop-shadow(0 0 4px rgba(255,120,40,0.85))" } },
  ];

  const deg = (id, cores, vertical = true) =>
    `<linearGradient id="${id}" x1="0" y1="0" x2="${vertical ? 0 : 1}" y2="${vertical ? 1 : 0}">` +
    cores.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join("") + "</linearGradient>";
  const DEGRADES = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
    ${deg("xd-madeira-clara", [[0, "#f4d7a1"], [0.5, "#dcae6c"], [1, "#c08a48"]], false)}
    ${deg("xd-madeira-escura", [[0, "#9a5d2e"], [0.5, "#6e3d1a"], [1, "#4a250d"]], false)}
    ${deg("xd-prata", [[0, "#ffffff"], [0.45, "#d4d9df"], [1, "#9aa3ad"]])}
    ${deg("xd-ouro", [[0, "#fff1a8"], [0.45, "#f0c23a"], [1, "#b47d0a"]])}
    ${deg("xd-cristal-claro", [[0, "rgba(255,255,255,0.95)"], [0.5, "rgba(200,235,255,0.75)"], [1, "rgba(140,200,255,0.65)"]])}
    ${deg("xd-cristal-roxo", [[0, "rgba(235,215,255,0.9)"], [0.5, "rgba(170,120,240,0.75)"], [1, "rgba(110,60,200,0.7)"]])}
    ${deg("xd-gelo", [[0, "#ffffff"], [0.4, "#bfe9ff"], [1, "#4fb3ea"]])}
    ${deg("xd-fogo", [[0, "#ffe066"], [0.45, "#ff8a2a"], [1, "#c8260f"]])}
  </defs></svg>`;

  // ---------------- desenho das peças (viewBox 0 0 100 100) ----------------
  // cada peça: lista de partes [tipo, atributos]; "c" = parte cheia (corpo), "d" = traço de detalhe
  const BASE = ["c", { d: "M24 92 H76 Q80 92 80 88 V85 Q80 81 76 81 H24 Q20 81 20 85 V88 Q20 92 24 92 Z" }];
  const CORPO_ALTO = ["c", { d: "M34 81 Q40 64 42 52 H58 Q60 64 66 81 Z" }];
  const FORMAS = {
    p: [
      ["c", { d: "M37 81 Q40 64 44 54 H56 Q60 64 63 81 Z" }],
      ["c", { el: "ellipse", cx: 50, cy: 53, rx: 13, ry: 4 }],
      ["c", { el: "circle", cx: 50, cy: 38, r: 12 }],
      BASE],
    r: [
      ["c", { d: "M33 81 L36 46 H64 L67 81 Z" }],
      ["c", { d: "M29 47 V24 H38 V31 H45 V24 H55 V31 H62 V24 H71 V47 Z" }],
      ["d", { d: "M36 56 H64" }],
      BASE],
    b: [
      ["c", { d: "M36 81 Q42 70 44 60 H56 Q58 70 64 81 Z" }],
      ["c", { el: "ellipse", cx: 50, cy: 59, rx: 14, ry: 4.5 }],
      ["c", { d: "M50 18 C63 28 66 44 58 55 H42 C34 44 37 28 50 18 Z" }],
      ["c", { el: "circle", cx: 50, cy: 14, r: 5 }],
      ["d", { d: "M54 30 L46 42" }],
      BASE],
    n: [
      ["c", { d: "M30 81 C31 68 38 60 42 54 C35 53 27 52 23 46 C20 41 24 35 30 35 C34 28 40 22 48 18 L50 9 L56 19 C68 23 76 38 74 56 C73 66 70 74 70 81 Z" }],
      ["d", { d: "M57 23 C65 29 69 41 67 55" }],
      ["o", { el: "circle", cx: 40, cy: 30, r: 3 }],
      BASE],
    q: [
      CORPO_ALTO,
      ["c", { el: "ellipse", cx: 50, cy: 51, rx: 16, ry: 4.5 }],
      ["c", { d: "M27 24 L36 47 H64 L73 24 L62 34 L61 17 L55 31 L50 13 L45 31 L39 17 L38 34 Z" }],
      ...[[27, 22], [39, 15], [50, 10], [61, 15], [73, 22]].map(([cx, cy]) => ["c", { el: "circle", cx, cy, r: 3.6 }]),
      BASE],
    k: [
      CORPO_ALTO,
      ["c", { el: "ellipse", cx: 50, cy: 51, rx: 16, ry: 4.5 }],
      ["c", { d: "M35 48 C33 36 40 29 50 29 C60 29 67 36 65 48 Z" }],
      ["c", { d: "M46 6 H54 V13 H61 V20 H54 V29 H46 V20 H39 V13 H46 Z" }],
      BASE],
  };

  const peca = (id) => PECAS.find((p) => p.id === id) || PECAS[0];
  const tabuleiro = (id) => TABULEIROS.find((t) => t.id === id) || TABULEIROS[0];

  // SVG de uma peça: tipo "p n b r q k", branca true/false, conjunto (id)
  function svgPeca(tipo, branca, conjunto) {
    const c = peca(conjunto)[branca ? "branca" : "preta"];
    const partes = FORMAS[tipo].map(([modo, a]) => {
      const el = a.el || "path";
      const attrs = Object.entries(a).filter(([k]) => k !== "el").map(([k, v]) => `${k}="${v}"`).join(" ");
      if (modo === "c") return `<${el} ${attrs} fill="${c.corpo}" stroke="${c.linha}" stroke-width="3" stroke-linejoin="round"/>`;
      if (modo === "o") return `<${el} ${attrs} fill="${c.detalhe}"/>`;
      return `<${el} ${attrs} fill="none" stroke="${c.detalhe}" stroke-width="3" stroke-linecap="round"/>`;
    }).join("");
    const filtro = c.brilho ? ` style="filter:${c.brilho}"` : "";
    return `<svg viewBox="0 0 100 100" class="peca-svg"${filtro} aria-hidden="true">${partes}</svg>`;
  }

  return { TABULEIROS, PECAS, DEGRADES, svgPeca, peca, tabuleiro };
})();
