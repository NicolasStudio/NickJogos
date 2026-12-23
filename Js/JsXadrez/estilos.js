// =============================================================
//  Xadrez — estilos da loja: tabuleiros e conjuntos de peças
// -------------------------------------------------------------
//  As peças são desenhadas em SVG e pintadas com as cores de cada conjunto.
//  O desenho das peças é o conjunto "Celtic", de Maurizio Monge (licença MIT, abaixo). Degradês ficam num <svg> escondido da página (DEGRADES).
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
      branca: { corpo: "url(#xd-classica-clara)", linha: "#111", detalhe: "#111" },
      preta: { corpo: "url(#xd-classica-escura)", linha: "#000", detalhe: "#000" } },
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
    ${deg("xd-classica-clara", [[0, "#ffffff"], [1, "#bfd3d7"]], false)}
    ${deg("xd-classica-escura", [[0, "#7f899b"], [1, "#1c1c2f"]], false)}
    ${deg("xd-madeira-clara", [[0, "#f4d7a1"], [0.5, "#dcae6c"], [1, "#c08a48"]], false)}
    ${deg("xd-madeira-escura", [[0, "#9a5d2e"], [0.5, "#6e3d1a"], [1, "#4a250d"]], false)}
    ${deg("xd-prata", [[0, "#ffffff"], [0.45, "#d4d9df"], [1, "#9aa3ad"]])}
    ${deg("xd-ouro", [[0, "#fff1a8"], [0.45, "#f0c23a"], [1, "#b47d0a"]])}
    ${deg("xd-cristal-claro", [[0, "rgba(255,255,255,0.95)"], [0.5, "rgba(200,235,255,0.75)"], [1, "rgba(140,200,255,0.65)"]])}
    ${deg("xd-cristal-roxo", [[0, "rgba(235,215,255,0.9)"], [0.5, "rgba(170,120,240,0.75)"], [1, "rgba(110,60,200,0.7)"]])}
    ${deg("xd-gelo", [[0, "#ffffff"], [0.4, "#bfe9ff"], [1, "#4fb3ea"]])}
    ${deg("xd-fogo", [[0, "#ffe066"], [0.45, "#ff8a2a"], [1, "#c8260f"]])}
  </defs></svg>`;

  // ---------------- desenho das peças (viewBox 0 0 933 933) ----------------
  // Conjunto "Celtic" — Copyright (c) Maurizio Monge — licença MIT:
  //   Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
  //   associated documentation files (the "Software"), to deal in the Software without restriction, including
  //   without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
  //   copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the
  //   following conditions: The above copyright notice and this permission notice shall be included in all
  //   copies or substantial portions of the Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF
  //   ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR
  //   A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR
  //   ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
  //   OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
  // Cada peça: corpo (preenchido com a cor do conjunto) e detalhes [traço, opacidade, espessura].
  const FORMAS = {
    p: {
      corpo: "M464 200c-72 1-130 58-135 124-2 33 46 89 74 106-138 31-3 71-3 128 0 40-53 66-24 91-16 64-63 88-119 114-28 35-13 95 39 98 37 3 307 3 345-1 59-6 68-67 41-101-57-17-119-42-131-108 30-26-32-53-32-93 0-57 150-90 7-128 27-17 72-73 73-106 1-65-66-125-135-124",
      detalhes: [
        ["M618 864c58-7 67-58 40-92-57-18-118-52-131-118 30-25-31-52-31-93 0-57 150-90 6-127 28-18 72-74 73-107 2-65-58-120-127-119", 0.5, 20],
        ["M417 466h94zm-9 162h112zm-99 153h320z", 0.5, 20],
      ] },
    n: {
      corpo: "m394 44-24 83-59-68-4 89c-91 91-38 111-172 316-9 13-25 24-29 42-15 80 88 60 106 69 71-57 100-58 137-98 42 15 108-3 147-45-26 77-136 132-169 267 39 37 0 74-47 71-52 12-34 109 19 109l452-3c63 0 72-92 30-108-40 0-58-41-26-69 4-74 3-143-12-214-2-7 2-22 10-24-6-23-30-45-40-69-5-11-18-17 19-18-11-22-61-58-76-78-6-7 25-13 19-19-35-37-85-50-109-68-8-6 23-15 14-21-33-21-102-48-145-65z",
      detalhes: [
        ["M336 282c-28 2-50 16-65 41", 1, 20],
        ["M310 316c12 8 25 5 22-12", 1, 20],
        ["M155 501c-13-5-23 17-15 17", 1, 20],
        ["M508 405c10-13 9-19 11-27", 1, 20],
        ["M644 699H370zm64 64H360z", 0.5, 20],
        ["M723 876c63 0 78-76 36-92-39 0-58-60-25-88 3-74 3-143-13-213-2-7 2-23 11-24-7-24-31-36-41-60-5-12-18-17 20-19-12-21-61-57-77-77-5-7 25-13 19-20-34-36-84-49-109-68-8-6 23-14 15-20-33-22-81-55-124-72", 0.5, 20],
      ] },
    b: {
      corpo: "M468 50c-34 0-62 23-62 52 0 8 2 16 6 23-71 20-122 79-122 164 3 78 42 150 105 194-63 25-3 53-3 118-46 83-62 91-140 149-6 4-52 9-57 14-32 42-15 110 46 114 42 3 417 4 460-1 67-7 78-78 47-116-5-6-52-12-59-16-61-33-139-82-160-144 0-65 71-93 8-118 65-45 102-110 109-194 4-46-21-92-60-125l-65 146c-6 15-23 21-38 15-15-7-22-24-15-39l67-153a197 197 0 0 0-13-5c5-8 8-17 8-26 0-29-28-52-62-52",
      detalhes: [
        ["M413 510h105zm-20 200h145zm-100 80h355z", 0.5, 20],
        ["M350 410c40 48 237 35 287-129", 0.5, 20],
        ["M685 867c67-7 77-49 46-88-5-6-52-11-58-15-62-34-139-92-160-153 0-66 70-113 7-137 65-45 102-110 110-195 4-46-5-52-44-85", 0.5, 20],
      ] },
    r: {
      corpo: "M775 112H649v81l-114 9v-80l-131 1v81l-109-11v-81l-117 3c-12 98 48 121 7 191l101 53c5 107 28 247 19 315-35 27 32 53-55 71-10 2-58 9-62 14-32 41-15 110 45 114 43 3 432 3 476-2 67-7 77-77 46-116-4-6-42-12-59-15-78-13-19-43-54-62-11-74 9-210 20-320l104-51c-32-77 20-88 9-195",
      detalhes: [
        ["m239 277 389 2zm100 81h215zm0 331h243Zm-80 86h429Z", 0.5, 20],
        ["M670 871c67-7 100-61 69-99-5-6-43-16-60-19-78-13-21-56-56-75-11-74 11-223 23-333l99-51c-28-59 21-100 9-182", 0.5, 20],
      ] },
    q: {
      corpo: "M593 82c-29 0-53 22-53 48 0 17 10 32 25 41-43 105-76 239-108 240-44 0-70-137-99-236 15-8 26-24 26-41 0-27-24-48-53-48s-52 21-52 48c0 23 18 42 42 46 10 109 28 237-10 259-39 23-84-108-150-212 8-9 13-20 13-32 0-26-23-48-52-48s-52 22-53 48c-2 41 44 48 53 48 50 127 52 174 80 292 10 39 46 39 63 81 8 19 11 93-28 117-6 4-65 19-69 24-32 41-15 110 45 114 43 3 450 4 493-1 67-8 78-78 47-116-5-6-56-14-71-25-27-20-40-88-34-113 10-39 47-35 56-68 38-140 36-179 97-305h4c29 0 53-21 53-48 0-26-24-48-53-48s-53 22-53 48c0 13 6 24 14 32-76 95-128 230-165 209-44-25-10-144 5-260 23-5 39-24 39-46 0-26-23-48-52-48",
      detalhes: [
        ["M284 578h317zm12 140h243zm-55 74h428z", 0.5, 20],
        ["M590 440c-53-47-15-146-2-264 22-6 39-24 39-46 0-27-24-39-53-39m111 780c67-7 78-68 47-107-5-6-56-13-71-24-27-20-40-107-34-132 10-39 44-35 54-68 42-140 38-170 99-296h4c29 0 55-21 55-47 0-27-24-39-53-39", 0.5, 20],
      ] },
    k: {
      corpo: "M422 56c-7 24 3 53 2 83l-94-4v93l92-4-5 105-43-3C189 247 38 189 177 445c13 23 75 75 39 110 14 37 45 29 63 72 7 19 11 92-29 117-6 3-66 18-70 24-33 41-15 110 45 114 42 2 453 3 497-2 67-7 77-77 46-116-4-6-57-14-72-25-27-20-41-87-34-112 9-39 45-36 55-68-57-41 31-83 45-110 133-252 2-202-189-122l-48 1-5-104 91 4v-93l-93 4c-3-28 10-63 2-83z",
      detalhes: [
        ["M696 880c67-7 81-68 50-107-4-6-52-9-67-20-27-20-42-101-36-126 10-39 36-36 46-68-47-45 31-74 45-100 133-253 41-194-171-119l-52-1-5-130 87 4 2-67-90 2c-6-29 11-58 3-82m-91 146-75-1", 0.5, 20],
        ["M258 560c152 17 275 15 382 0M311 728h242zm-56 65h429z", 0.5, 20],
        ["M376 335c-55-13-170-60-216-59-13 0-21 4-22 13m72 176c58 71 494 59 555-95", 0.5, 20],
      ] },
  };

  const peca = (id) => PECAS.find((p) => p.id === id) || PECAS[0];
  const tabuleiro = (id) => TABULEIROS.find((t) => t.id === id) || TABULEIROS[0];

  // SVG de uma peça: tipo "p n b r q k", branca true/false, conjunto (id)
  function svgPeca(tipo, branca, conjunto) {
    const c = peca(conjunto)[branca ? "branca" : "preta"], f = FORMAS[tipo];
    const base = `stroke-linecap="round" stroke-linejoin="round" fill-rule="evenodd"`;
    const partes = `<path d="${f.corpo}" fill="none" stroke="${c.linha}" stroke-width="35" ${base}/>` +
      `<path d="${f.corpo}" fill="${c.corpo}" stroke="${c.linha}" stroke-width="20" ${base}/>` +
      f.detalhes.map(([d, op, w]) => `<path d="${d}" fill="none" stroke="${c.detalhe}" stroke-width="${w}"${op < 1 ? ` opacity="${op}"` : ""} ${base}/>`).join("");
    const filtro = c.brilho ? ` style="filter:${c.brilho}"` : "";
    return `<svg viewBox="0 0 933 933" class="peca-svg"${filtro} aria-hidden="true">${partes}</svg>`;
  }

  return { TABULEIROS, PECAS, DEGRADES, svgPeca, peca, tabuleiro };
})();
