// =============================================================
//  Clique Selvagem — arte desenhada por código (provisória)
//  Criaturas, blocos do mapa e personagens. Quando chegarem as artes
//  de verdade, CS.desenharCriatura usa a imagem no lugar do desenho.
// =============================================================
(() => {
  const CS = window.CS;
  const TAU = Math.PI * 2;

  // ---------- utilidades ----------
  function circ(ctx, x, y, r, cor) { ctx.fillStyle = cor; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
  function elipse(ctx, x, y, rx, ry, cor, rot = 0) { ctx.fillStyle = cor; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, TAU); ctx.fill(); }
  function contorno(ctx, larg = 4) { ctx.lineWidth = larg; ctx.strokeStyle = "#1d1410"; ctx.lineJoin = "round"; ctx.lineCap = "round"; ctx.stroke(); }
  function olho(ctx, x, y, r, piscar) {
    if (piscar) { ctx.beginPath(); ctx.moveTo(x - r, y); ctx.quadraticCurveTo(x, y + r * 0.6, x + r, y); contorno(ctx, 3); return; }
    circ(ctx, x, y, r, "#1d1410"); circ(ctx, x - r * 0.3, y - r * 0.35, r * 0.38, "#fff");
  }
  // número estável por posição (variação de grama, flores…)
  const hash = (x, y) => { let h = x * 374761393 + y * 668265263; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };

  // ---------- criaturas (caixa de 100 x 100 centrada em 0,0) ----------
  const DESENHOS = {
    magmeta(ctx, t, pisca) {
      const brilho = 0.6 + Math.sin(t * 4) * 0.4;
      // perninhas
      ctx.strokeStyle = "#1d1410"; ctx.lineWidth = 5; ctx.lineCap = "round";
      [-1, 1].forEach((l) => [-14, 4, 22].forEach((y, i) => {
        ctx.beginPath(); ctx.moveTo(l * 26, y); ctx.lineTo(l * 42, y + 8 + Math.sin(t * 10 + i) * 2); ctx.stroke();
      }));
      // casco
      ctx.beginPath(); ctx.ellipse(0, 8, 36, 34, 0, 0, TAU); ctx.fillStyle = "#3b2a26"; ctx.fill(); contorno(ctx);
      ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(0, 40); ctx.strokeStyle = "#1d1410"; ctx.lineWidth = 3; ctx.stroke();
      // rachaduras de lava
      ctx.strokeStyle = `rgba(255,${120 + brilho * 80},40,${0.6 + brilho * 0.4})`; ctx.lineWidth = 4;
      [[-8, -8, -26, 4, -18, 24], [8, -6, 24, 8, 16, 28], [-6, 20, -20, 30, -10, 38]].forEach(([a, b, c, d, e, f]) => {
        ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.lineTo(e, f); ctx.stroke();
      });
      // cabeça com chifre
      ctx.beginPath(); ctx.moveTo(-6, -36); ctx.quadraticCurveTo(0, -64, 10, -52); ctx.quadraticCurveTo(4, -46, 6, -34); ctx.closePath();
      ctx.fillStyle = "#ff8a2a"; ctx.fill(); contorno(ctx, 3);
      ctx.beginPath(); ctx.ellipse(0, -30, 20, 14, 0, 0, TAU); ctx.fillStyle = "#4d3630"; ctx.fill(); contorno(ctx);
      circ(ctx, -8, -31, 5, `rgb(255,${170 + brilho * 60},60)`); circ(ctx, 8, -31, 5, `rgb(255,${170 + brilho * 60},60)`);
      if (!pisca) { circ(ctx, -8, -31, 2, "#1d1410"); circ(ctx, 8, -31, 2, "#1d1410"); }
    },
    enguinho(ctx, t, pisca) {
      const onda = Math.sin(t * 5) * 6;
      // corpo em S (traço grosso com contorno)
      const corpo = () => { ctx.beginPath(); ctx.moveTo(-34, 40); ctx.bezierCurveTo(-60, 10 + onda, 30, 20 - onda, 10, -10); ctx.bezierCurveTo(0, -24, -6, -30, 0, -34); };
      corpo(); ctx.lineCap = "round"; ctx.lineWidth = 30; ctx.strokeStyle = "#1d1410"; ctx.stroke();
      corpo(); ctx.lineWidth = 23; ctx.strokeStyle = "#2c6fd1"; ctx.stroke();
      corpo(); ctx.lineWidth = 6; ctx.strokeStyle = "#ffd23f"; ctx.setLineDash([10, 8]); ctx.stroke(); ctx.setLineDash([]);
      // barbatana da cabeça
      ctx.beginPath(); ctx.moveTo(-4, -46); ctx.lineTo(10, -64); ctx.lineTo(16, -42); ctx.closePath(); ctx.fillStyle = "#ffd23f"; ctx.fill(); contorno(ctx, 3);
      // cabeça
      ctx.beginPath(); ctx.ellipse(2, -38, 20, 16, -0.2, 0, TAU); ctx.fillStyle = "#2c6fd1"; ctx.fill(); contorno(ctx);
      olho(ctx, -5, -40, 4, pisca); olho(ctx, 10, -42, 4, pisca);
      ctx.beginPath(); ctx.moveTo(-6, -30); ctx.quadraticCurveTo(4, -26, 14, -32); contorno(ctx, 2.5);
      // faísca
      if (Math.sin(t * 9) > 0.6) {
        ctx.beginPath(); ctx.moveTo(30, -30); ctx.lineTo(40, -38); ctx.lineTo(36, -28); ctx.lineTo(46, -34);
        ctx.strokeStyle = "#ffe14d"; ctx.lineWidth = 3; ctx.stroke();
      }
    },
    folhuja(ctx, t, pisca) {
      const bate = Math.sin(t * 3) * 0.12;
      // asas-folha
      [-1, 1].forEach((l) => {
        ctx.save(); ctx.translate(l * 26, 6); ctx.rotate(l * (0.5 + bate));
        ctx.beginPath(); ctx.moveTo(0, -24); ctx.quadraticCurveTo(l * 24, 0, 0, 30); ctx.quadraticCurveTo(-l * 8, 0, 0, -24);
        ctx.fillStyle = "#4caf50"; ctx.fill(); contorno(ctx, 3);
        ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(l * 2, 24); ctx.strokeStyle = "#2e7d32"; ctx.lineWidth = 2; ctx.stroke();
        ctx.restore();
      });
      // corpo
      ctx.beginPath(); ctx.ellipse(0, 10, 30, 38, 0, 0, TAU); ctx.fillStyle = "#8d6e4a"; ctx.fill(); contorno(ctx);
      ctx.beginPath(); ctx.ellipse(0, 22, 18, 22, 0, 0, TAU); ctx.fillStyle = "#e9d5b0"; ctx.fill();
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-8 + i * 8, 16 + (i % 2) * 6); ctx.lineTo(-4 + i * 8, 20 + (i % 2) * 6); ctx.strokeStyle = "#b59468"; ctx.lineWidth = 2; ctx.stroke(); }
      // tufos de folha
      [-1, 1].forEach((l) => {
        ctx.beginPath(); ctx.moveTo(l * 10, -24); ctx.quadraticCurveTo(l * 30, -48, l * 22, -26); ctx.closePath(); ctx.fillStyle = "#4caf50"; ctx.fill(); contorno(ctx, 3);
      });
      // olhos grandes
      [-1, 1].forEach((l) => {
        ctx.beginPath(); ctx.arc(l * 12, -12, 11, 0, TAU); ctx.fillStyle = "#fff"; ctx.fill(); contorno(ctx, 3);
        if (pisca) { ctx.beginPath(); ctx.moveTo(l * 12 - 8, -12); ctx.lineTo(l * 12 + 8, -12); contorno(ctx, 3); }
        else { circ(ctx, l * 12, -12, 7, "#f39c12"); circ(ctx, l * 12, -12, 4, "#1d1410"); circ(ctx, l * 12 - 2, -14, 1.5, "#fff"); }
      });
      // bico
      ctx.beginPath(); ctx.moveTo(-5, -2); ctx.lineTo(5, -2); ctx.lineTo(0, 7); ctx.closePath(); ctx.fillStyle = "#ffb52e"; ctx.fill(); contorno(ctx, 2.5);
      // pés
      [-10, 10].forEach((x) => { ctx.beginPath(); ctx.moveTo(x - 6, 48); ctx.lineTo(x, 42); ctx.lineTo(x + 6, 48); ctx.strokeStyle = "#ffb52e"; ctx.lineWidth = 4; ctx.stroke(); });
    },
  };

  // imagens de verdade (quando houver), uma por forma
  const imagens = {};
  const imgDe = (id, est) => imagens[id + ":" + est];
  for (const [id, e] of Object.entries(CS.ESPECIES)) {
    (e.imagens || []).forEach((src, est) => {
      if (!src) return;
      const img = new Image(); img.src = src; img.onload = () => (imagens[id + ":" + est] = img);
    });
  }

  // enfeites provisórios das formas evoluídas: aura do tipo + elementos girando em volta
  function enfeiteEvolucao(ctx, id, est, t, frente) {
    const tipo = CS.ESPECIES[id].tipo, cor = CS.TIPOS[tipo].cor;
    if (!frente) {
      const g = ctx.createRadialGradient(0, 4, 10, 0, 4, 72);
      g.addColorStop(0, cor + (est === 2 ? "88" : "55")); g.addColorStop(1, cor + "00");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 4, 72, 0, TAU); ctx.fill();
      return;
    }
    const n = est === 2 ? 6 : 3;
    for (let i = 0; i < n; i++) {
      const a = t * 1.2 + (i / n) * TAU, x = Math.cos(a) * 60, y = 6 + Math.sin(a) * 22;
      ctx.save(); ctx.translate(x, y);
      if (tipo === "fogo") {
        ctx.beginPath(); ctx.moveTo(0, -11); ctx.quadraticCurveTo(8, 0, 0, 7); ctx.quadraticCurveTo(-8, 0, 0, -11);
        ctx.fillStyle = "#ff8a2a"; ctx.fill(); contorno(ctx, 2); circ(ctx, 0, 1, 3, "#ffd23f");
      } else if (tipo === "agua") {
        ctx.beginPath(); ctx.arc(0, 0, 6, 0, TAU); ctx.fillStyle = "rgba(127,208,255,0.6)"; ctx.fill(); ctx.strokeStyle = "#2f8fd8"; ctx.lineWidth = 2; ctx.stroke();
        circ(ctx, -2, -2, 1.6, "#fff");
      } else {
        ctx.rotate(a); ctx.beginPath(); ctx.moveTo(-8, 0); ctx.quadraticCurveTo(0, -7, 8, 0); ctx.quadraticCurveTo(0, 7, -8, 0);
        ctx.fillStyle = "#4caf50"; ctx.fill(); contorno(ctx, 2);
      }
      ctx.restore();
    }
    // 3ª forma: estrelinhas de poder
    if (est === 2) for (let i = 0; i < 3; i++) {
      const fase = (t * 0.8 + i / 3) % 1, x = -36 + i * 36, y = -58 - fase * 14;
      ctx.globalAlpha = 1 - fase; ctx.fillStyle = "#ffe14d"; ctx.font = "bold 14px sans-serif"; ctx.textAlign = "center"; ctx.fillText("✦", x, y); ctx.globalAlpha = 1;
    }
  }

  // desenha a criatura com o centro em (x, y), ocupando "tam" px de altura
  // opts: virar, estagio (0, 1 ou 2)
  CS.desenharCriatura = function (ctx, id, x, y, tam, t = 0, opts = {}) {
    const est = opts.estagio || 0;
    ctx.save(); ctx.translate(x, y);
    if (opts.virar) ctx.scale(-1, 1);
    const img = imgDe(id, est);
    if (img) { ctx.drawImage(img, -tam / 2, -tam / 2, tam, tam); ctx.restore(); return; }
    if (!DESENHOS[id]) { ctx.restore(); return; }   // só tem imagem e ela ainda está carregando
    const s = tam / 120;
    ctx.scale(s, s);
    const pisca = (t % 3.2) > 3.05;
    if (est > 0) enfeiteEvolucao(ctx, id, est, t, null);
    ctx.save();
    ctx.translate(0, Math.sin(t * 2.4) * 2);
    if (est === 2) ctx.filter = "saturate(1.35) contrast(1.08)";
    DESENHOS[id](ctx, t, pisca);
    ctx.restore();
    if (est > 0) enfeiteEvolucao(ctx, id, est, t, "frente");
    ctx.restore();
  };

  // arte da carta (fica em cache como imagem para usar no HTML)
  const cacheArte = {};
  CS.arteCarta = function (id, est = 0) {
    const img = imgDe(id, est);
    if (img) return img.src;
    const src = (CS.ESPECIES[id].imagens || [])[est];
    if (src) return src;                               // imagem ainda carregando: o <img> carrega sozinho
    const chave = id + ":" + est;
    if (cacheArte[chave]) return cacheArte[chave];
    const c = document.createElement("canvas"); c.width = c.height = 240;
    CS.desenharCriatura(c.getContext("2d"), id, 120, 128, 190, 0.5, { estagio: est });
    return (cacheArte[chave] = c.toDataURL());
  };
  const cacheSilhueta = {};
  CS.silhueta = function (id) {
    if (cacheSilhueta[id]) return cacheSilhueta[id];
    const c = document.createElement("canvas"); c.width = c.height = 240;
    const g = c.getContext("2d");
    const temImagem = (CS.ESPECIES[id].imagens || [])[0];
    if (temImagem && !imgDe(id, 0)) return "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";   // ainda carregando (raro): sem silhueta
    CS.desenharCriatura(g, id, 120, 128, 190, 0.5);
    g.globalCompositeOperation = "source-in"; g.fillStyle = "#2b3a4f"; g.fillRect(0, 0, 240, 240);
    return (cacheSilhueta[id] = c.toDataURL());
  };

  // ---------- blocos do mapa ----------
  const T = CS.TILE;
  // texturas de chão: cada imagem é reduzida uma vez (boa qualidade) e vira um padrão repetido
  const texturas = {};
  for (const [nome, d] of Object.entries(CS.TEXTURAS || {})) {
    const img = new Image();
    img.onload = () => {
      const lado = d.blocos * T * 2;   // 2x para ficar nítido em tela grande
      const c = document.createElement("canvas"); c.width = c.height = lado;
      const g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(img, 0, 0, lado, lado);
      texturas[nome] = { canvas: c, padrao: null };
    };
    img.src = d.src;
  }
  // preenche o bloco com a textura (presa ao mapa, então anda junto com a câmera)
  // desloc: anda a textura (a água corre devagar)
  function textura(ctx, nome, x, y, desloc = 0) {
    const tx = texturas[nome]; if (!tx) return false;
    if (!tx.padrao) { tx.padrao = ctx.createPattern(tx.canvas, "repeat"); tx.desloc = null; }
    if (tx.desloc !== desloc) { tx.padrao.setTransform(new DOMMatrix().translate(desloc, 0).scale(0.5)); tx.desloc = desloc; }
    ctx.fillStyle = tx.padrao; ctx.fillRect(x, y, T, T);
    return true;
  }
  // objetos com imagem: reduzidos uma vez e desenhados com o pé no chão do quadrado
  const objetos = {};
  for (const [nome, d] of Object.entries(CS.OBJETOS || {})) {
    const img = new Image();
    img.onload = () => {
      const lado = Math.round(d.largura * T * 2), c = document.createElement("canvas");
      c.width = Math.round(lado); c.height = Math.round(lado * img.height / img.width);
      const g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(img, 0, 0, c.width, c.height);
      objetos[nome] = c;
    };
    img.src = d.src;
  }
  function objeto(ctx, nome, x, y) {
    const c = objetos[nome]; if (!c) return false;
    const d = CS.OBJETOS[nome], w = d.largura * T, h = w * c.height / c.width;
    ctx.drawImage(c, x + T / 2 - w / 2, y + T - h * d.base, w, h);
    return true;
  }
  function grama(ctx, x, y, tx, ty) {
    if (textura(ctx, "grama", x, y)) return;
    ctx.fillStyle = (tx + ty) % 2 ? "#86c96a" : "#82c566"; ctx.fillRect(x, y, T, T);
    const h = hash(tx, ty);
    if (h > 0.55) { ctx.fillStyle = "#6fb357"; ctx.fillRect(x + 6 + h * 14, y + 8 + h * 10, 2, 5); ctx.fillRect(x + 10 + h * 12, y + 7 + h * 10, 2, 6); }
  }
  CS.desenharTile = function (ctx, ch, x, y, tx, ty, t) {
    const area = CS.AREAS[ch];
    if (ch === "=" ) {
      if (textura(ctx, "caminho", x, y)) return;
      ctx.fillStyle = "#e3c88f"; ctx.fillRect(x, y, T, T);
      const h = hash(tx, ty); ctx.fillStyle = "#d1b277"; ctx.fillRect(x + h * 22, y + (1 - h) * 22, 4, 3); ctx.fillRect(x + (1 - h) * 20, y + h * 18 + 6, 3, 3);
      return;
    }
    if (ch === "~") {
      if (textura(ctx, "agua", x, y, (t * 5) % (4 * T))) return;
      ctx.fillStyle = "#4aa3df"; ctx.fillRect(x, y, T, T);
      ctx.strokeStyle = "rgba(255,255,255,0.55)"; ctx.lineWidth = 2;
      const o = Math.sin(t * 2 + tx * 0.8 + ty * 0.5) * 3;
      ctx.beginPath(); ctx.moveTo(x + 4 + o, y + 12); ctx.quadraticCurveTo(x + 10 + o, y + 8, x + 16 + o, y + 12); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + 14 - o, y + 24); ctx.quadraticCurveTo(x + 20 - o, y + 20, x + 26 - o, y + 24); ctx.stroke();
      return;
    }
    if (area && area.textura && textura(ctx, area.textura, x, y)) return;
    grama(ctx, x, y, tx, ty);
    if (area) {
      // mato alto: tufos que balançam
      ctx.fillStyle = area.chao; ctx.globalAlpha = 0.35; ctx.fillRect(x, y, T, T); ctx.globalAlpha = 1;
      for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
        const bx = x + 5 + i * 10, by = y + 14 + j * 14, bal = Math.sin(t * 3 + tx + i) * 1.5;
        ctx.fillStyle = area.mato;
        ctx.beginPath(); ctx.moveTo(bx - 5, by + 4); ctx.lineTo(bx - 2 + bal, by - 9); ctx.lineTo(bx + 1, by + 2); ctx.lineTo(bx + 4 + bal, by - 7); ctx.lineTo(bx + 6, by + 4); ctx.fill();
      }
      return;
    }
    if (ch === "*") {
      if (objeto(ctx, "flores", x, y)) return;
      const cores = ["#ff6b8a", "#ffd23f", "#ffffff", "#b388ff"];
      for (let i = 0; i < 4; i++) {
        const h = hash(tx * 7 + i, ty * 3), fx = x + 5 + h * 22, fy = y + 5 + hash(tx, ty * 5 + i) * 22;
        circ(ctx, fx, fy, 3, cores[i]); circ(ctx, fx, fy, 1.3, "#f39c12");
      }
      return;
    }
    if (ch === "o") {
      if (objeto(ctx, "pedra", x, y)) return;
      elipse(ctx, x + 16, y + 24, 13, 5, "rgba(0,0,0,0.18)");
      ctx.beginPath(); ctx.moveTo(x + 4, y + 24); ctx.quadraticCurveTo(x + 6, y + 6, x + 17, y + 6); ctx.quadraticCurveTo(x + 29, y + 8, x + 28, y + 24); ctx.closePath();
      ctx.fillStyle = "#9aa1ab"; ctx.fill(); ctx.strokeStyle = "#5f6670"; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = "#c3c8cf"; ctx.fillRect(x + 11, y + 10, 6, 3);
    }
  };
  // árvores e casa são desenhadas depois (passam por cima do vizinho de cima)
  CS.desenharArvore = function (ctx, x, y, tx, ty) {
    if (objeto(ctx, "arvore", x, y)) return;
    elipse(ctx, x + 16, y + 28, 14, 5, "rgba(0,0,0,0.2)");
    ctx.fillStyle = "#7a4d24"; ctx.fillRect(x + 12, y + 16, 8, 14);
    const h = hash(tx, ty), tom = h > 0.5 ? "#2f8a3a" : "#348f3f";
    circ(ctx, x + 16, y + 8, 17, "#1f6b2a"); circ(ctx, x + 16, y + 6, 15, tom);
    circ(ctx, x + 10, y + 2, 5, "rgba(255,255,255,0.15)");
  };
  CS.desenharCasa = function (ctx, x, y) {
    // x, y = canto do bloco 3x3 da casa; a imagem fica com o pé na última fileira, centrada
    if (objeto(ctx, "casa", x + T, y + 2 * T)) return;
    elipse(ctx, x + 48, y + 94, 50, 8, "rgba(0,0,0,0.18)");
    ctx.fillStyle = "#f3e2c3"; ctx.fillRect(x + 6, y + 40, 84, 54); ctx.strokeStyle = "#7a5a3a"; ctx.lineWidth = 3; ctx.strokeRect(x + 6, y + 40, 84, 54);
    ctx.beginPath(); ctx.moveTo(x - 4, y + 44); ctx.lineTo(x + 48, y + 2); ctx.lineTo(x + 100, y + 44); ctx.closePath();
    ctx.fillStyle = "#d9534f"; ctx.fill(); ctx.strokeStyle = "#8e2b27"; ctx.stroke();
    ctx.fillStyle = "#8a5a2b"; ctx.fillRect(x + 38, y + 64, 20, 30);
    ctx.fillStyle = "#9fd6ff"; ctx.fillRect(x + 14, y + 54, 16, 14); ctx.fillRect(x + 66, y + 54, 16, 14);
    ctx.strokeStyle = "#7a5a3a"; ctx.lineWidth = 2; ctx.strokeRect(x + 14, y + 54, 16, 14); ctx.strokeRect(x + 66, y + 54, 16, 14);
  };

  // ---------- personagens (visão de cima, estilo portátil) ----------
  // x, y = centro da base do quadrado; dir: 0 baixo, 1 esquerda, 2 direita, 3 cima
  CS.desenharPessoa = function (ctx, x, y, dir, passo, cores) {
    const pern = passo ? Math.sin(passo * Math.PI * 2) * 3 : 0;
    elipse(ctx, x, y - 2, 10, 4, "rgba(0,0,0,0.22)");
    // pernas
    ctx.fillStyle = "#2d3a66";
    ctx.fillRect(x - 6, y - 12 + Math.max(0, pern), 5, 9 - Math.max(0, pern)); ctx.fillRect(x + 1, y - 12 + Math.max(0, -pern), 5, 9 - Math.max(0, -pern));
    // corpo
    ctx.fillStyle = cores.camisa; ctx.beginPath(); ctx.roundRect(x - 9, y - 24, 18, 14, 4); ctx.fill();
    ctx.strokeStyle = "#1d1410"; ctx.lineWidth = 1.5; ctx.stroke();
    // braços
    ctx.fillStyle = "#f2c08f";
    if (dir === 1 || dir === 2) ctx.fillRect(x - 2 + (dir === 2 ? 2 : -2) + pern * 0.6, y - 21, 4, 9);
    else { ctx.fillRect(x - 12, y - 22 - pern * 0.5, 4, 9); ctx.fillRect(x + 8, y - 22 + pern * 0.5, 4, 9); }
    // cabeça
    circ(ctx, x, y - 32, 10, "#f2c08f"); ctx.beginPath(); ctx.arc(x, y - 32, 10, 0, TAU); ctx.strokeStyle = "#1d1410"; ctx.stroke();
    // cabelo / boné
    ctx.fillStyle = cores.cabelo;
    if (dir === 3) { ctx.beginPath(); ctx.arc(x, y - 33, 10, 0, TAU); ctx.fill(); }
    else { ctx.beginPath(); ctx.arc(x, y - 35, 10, Math.PI, 0); ctx.fill(); }
    if (cores.bone) {
      ctx.fillStyle = cores.bone; ctx.beginPath(); ctx.arc(x, y - 36, 10.5, Math.PI, 0); ctx.fill();
      if (dir === 0) ctx.fillRect(x - 8, y - 37, 16, 3);
      if (dir === 1) ctx.fillRect(x - 15, y - 37, 10, 3);
      if (dir === 2) ctx.fillRect(x + 5, y - 37, 10, 3);
    }
    // olhos
    ctx.fillStyle = "#1d1410";
    if (dir === 0) { ctx.fillRect(x - 5, y - 32, 2.5, 3); ctx.fillRect(x + 3, y - 32, 2.5, 3); }
    if (dir === 1) ctx.fillRect(x - 6, y - 32, 2.5, 3);
    if (dir === 2) ctx.fillRect(x + 4, y - 32, 2.5, 3);
  };
})();
