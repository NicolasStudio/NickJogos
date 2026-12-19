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
    if (img) {
      // cabe no quadrado de lado "tam" sem esticar (há artes retangulares)
      const e = tam * CS.zoomArte(id, est) / Math.max(img.width, img.height), w = img.width * e, h = img.height * e;
      const r = CS.recorteArte(id, est), L = Math.max(w, h);
      if (r) { ctx.beginPath(); ctx.ellipse((r.cx - 0.5) * L, (r.cy - 0.5) * L, r.rx * L, r.ry * L, 0, 0, Math.PI * 2); ctx.clip(); }
      ctx.drawImage(img, -w / 2, -h / 2, w, h); ctx.restore(); return;
    }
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
    // só o corpo vira sombra: o brilho semitransparente em volta de algumas artes some
    const d = g.getImageData(0, 0, 240, 240), px = d.data;
    for (let i = 0; i < px.length; i += 4) { const a = px[i + 3] > 150 ? 255 : 0; px[i] = 0x2b; px[i + 1] = 0x3a; px[i + 2] = 0x4f; px[i + 3] = a; }
    g.putImageData(d, 0, 0);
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
  function padrao(ctx, nome, desloc = 0) {
    const tx = texturas[nome]; if (!tx) return null;
    if (!tx.padrao) { tx.padrao = ctx.createPattern(tx.canvas, "repeat"); tx.desloc = null; }
    if (tx.desloc !== desloc) { tx.padrao.setTransform(new DOMMatrix().translate(desloc, 0).scale(0.5)); tx.desloc = desloc; }
    return tx.padrao;
  }
  function textura(ctx, nome, x, y, desloc = 0) {
    const p = padrao(ctx, nome, desloc); if (!p) return false;
    // 1 px a mais para cobrir a fresta que o arredondamento deixa entre um bloco e outro
    ctx.fillStyle = p; ctx.fillRect(x, y, T + 1, T + 1);
    return true;
  }
  // padrão do chão de cada letra (".", "=", "~" ou área de mato)
  const nomeChao = (ch) => (ch === "=" ? "caminho" : ch === "~" || ch === "b" ? "agua" : ch === "l" ? "lava" : CS.AREAS[ch] ? CS.AREAS[ch].textura : CS.CHAO_BASE);
  const padraoChao = (ctx, ch, t) => padrao(ctx, nomeChao(ch), ch === "~" || ch === "b" ? (t * 5) % (4 * T) : 0);
  CS.padraoChao = padraoChao;

  // ---------- bordas: tira o "quadriculado" entre tipos de chão ----------
  // solo(x, y) devolve a letra do chão de cada quadrado. Três passos:
  //  cantos arredondados e tufinhos do mato/grama invadindo a borda do vizinho
  //  (mato → grama/trilha, grama → trilha)
  const RAIO = 11, K = 0.5523;
  const ehMato = (ch) => !!CS.AREAS[ch];
  const invade = (a, b) => (ehMato(a) && (b === "." || b === "=")) || (a === "." && b === "=");
  CS.desenharBordas = function (ctx, solo, x0, x1, y0, y1, t) {
    const LADOS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    // 2) cantos: se os dois vizinhos do canto são de outro chão (e iguais), o canto vira curva
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const g = solo(x, y);
      for (const dx of [-1, 1]) for (const dy of [-1, 1]) {
        const h = solo(x + dx, y), v = solo(x, y + dy);
        if (h === g || v === g || h !== v) continue;
        const p = padraoChao(ctx, h, t); if (!p) continue;
        const px = x * T + (dx > 0 ? T : 0), py = y * T + (dy > 0 ? T : 0), sx = -dx, sy = -dy;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + sx * RAIO, py);
        ctx.bezierCurveTo(px + sx * RAIO * (1 - K), py, px, py + sy * RAIO * (1 - K), px, py + sy * RAIO);
        ctx.closePath(); ctx.fillStyle = p; ctx.fill();
      }
    }
    // 3) tufinhos na divisa: meias-luas do chão de dentro avançando um pouco no vizinho
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const g = solo(x, y);
      if (!ehMato(g) && g !== ".") continue;
      let p = null;
      for (const [dx, dy] of LADOS) {
        const n = solo(x + dx, y + dy); if (!invade(g, n)) continue;
        p = p || padraoChao(ctx, g, t); if (!p) break;
        // nas pontas da divisa (canto arredondado) não põe tufo
        const pa = dx ? solo(x, y - 1) : solo(x - 1, y), pb = dx ? solo(x, y + 1) : solo(x + 1, y);
        ctx.fillStyle = p; ctx.beginPath();
        for (let i = 0; i < 4; i++) {
          if ((i === 0 && pa !== g) || (i === 3 && pb !== g)) continue;
          const o = 4 + i * 8, r = 3 + hash(x * 4 + i, y * 7 + dx + dy * 3) * 2.5;
          const cx = dx ? x * T + (dx > 0 ? T : 0) : x * T + o, cy = dx ? y * T + o : y * T + (dy > 0 ? T : 0);
          ctx.moveTo(cx + r, cy); ctx.arc(cx, cy, r, 0, Math.PI * 2);
        }
        ctx.fill();
      }
    }
  };
  // objetos com imagem: reduzidos uma vez e desenhados com o pé no chão do quadrado
  const objetos = {};
  for (const [nome, d] of Object.entries(CS.OBJETOS || {})) {
    const img = new Image();
    img.onload = () => {
      const lado = Math.round(d.largura * T * 2), c = document.createElement("canvas");
      c.width = Math.round(lado); c.height = Math.round(lado * img.height / img.width);
      const g = c.getContext("2d"); g.imageSmoothingQuality = "high";
      if (d.filtro) g.filter = d.filtro;   // ajuste só na hora de desenhar (a imagem fica como está)
      g.drawImage(img, 0, 0, c.width, c.height);
      objetos[nome] = c;
    };
    img.src = d.src;
  }
  function objeto(ctx, nome, x, y) {
    const c = objetos[nome]; if (!c) return false;
    const d = CS.OBJETOS[nome], w = d.largura * T, h = w * c.height / c.width;
    if (d.sombra) elipse(ctx, x + T / 2, y + T - 3, T * d.sombra, T * d.sombra * 0.35, "rgba(0,0,0,0.35)");
    ctx.drawImage(c, x + T / 2 - w / 2, y + T - h * d.base, w, h);
    return true;
  }
  function grama(ctx, x, y, tx, ty) {
    if (textura(ctx, CS.CHAO_BASE, x, y)) return;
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
    if (ch === "b") {   // ponte: água embaixo e tábuas por cima
      if (!textura(ctx, "agua", x, y, (t * 5) % (4 * T))) { ctx.fillStyle = "#4aa3df"; ctx.fillRect(x, y, T, T); }
      ctx.fillStyle = "#8a5a2b"; ctx.fillRect(x, y + 3, T + 1, T - 6);
      for (let i = 0; i < 4; i++) { ctx.fillStyle = i % 2 ? "#b07a42" : "#a26e3a"; ctx.fillRect(x + i * 8 + 1, y + 4, 6.5, T - 8); }
      ctx.fillStyle = "#5e3a18"; ctx.fillRect(x, y + 1, T + 1, 3); ctx.fillRect(x, y + T - 4, T + 1, 3);
      return;
    }
    if (ch === "l") {   // lava: textura que escorre bem devagar e brilha pulsando
      if (textura(ctx, "lava", x, y, (t * 2) % (4 * T))) {
        const brilho = 0.08 + 0.08 * Math.sin(t * 2 + hash(tx, ty) * 6.28);
        ctx.fillStyle = "rgba(255,200,80," + brilho + ")"; ctx.fillRect(x, y, T + 1, T + 1);
        return;
      }
      ctx.fillStyle = "#c2360f"; ctx.fillRect(x, y, T + 1, T + 1);
      for (let i = 0; i < 3; i++) {
        const h = hash(tx * 3 + i, ty * 5), fase = (t * 0.6 + h) % 1;
        ctx.fillStyle = i === 0 ? "#ff8a1f" : "#ff5a14";
        ctx.beginPath(); ctx.ellipse(x + 6 + h * 20, y + 6 + hash(ty, tx + i) * 20, 6 + i * 2, 4 + i, 0, 0, Math.PI * 2); ctx.fill();
        if (fase < 0.25) { ctx.fillStyle = "rgba(255,220,120," + (0.25 - fase) * 3 + ")"; ctx.beginPath(); ctx.arc(x + 8 + h * 16, y + 10 + h * 12, 2 + fase * 10, 0, Math.PI * 2); ctx.fill(); }
      }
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
  };
  // placa de madeira (desenhada junto com os objetos)
  CS.desenharPlaca = function (ctx, x, y) {
    elipse(ctx, x + 16, y + 29, 9, 3, "rgba(0,0,0,0.2)");
    ctx.fillStyle = "#6b4420"; ctx.fillRect(x + 14, y + 14, 4, 16);
    ctx.fillStyle = "#c08a4a"; ctx.strokeStyle = "#5e3a18"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(x + 3, y + 3, 26, 15, 3); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#8a5a2b"; ctx.fillRect(x + 7, y + 8, 18, 2); ctx.fillRect(x + 7, y + 12, 12, 2);
  };
  // pedra: desenhada junto com árvores e pessoas (ordem por linha), para não ser cortada pelo chão de baixo
  CS.desenharPedra = function (ctx, x, y) {
    if (objeto(ctx, "pedra", x, y)) return;
    {
      elipse(ctx, x + 16, y + 24, 13, 5, "rgba(0,0,0,0.18)");
      ctx.beginPath(); ctx.moveTo(x + 4, y + 24); ctx.quadraticCurveTo(x + 6, y + 6, x + 17, y + 6); ctx.quadraticCurveTo(x + 29, y + 8, x + 28, y + 24); ctx.closePath();
      ctx.fillStyle = "#9aa1ab"; ctx.fill(); ctx.strokeStyle = "#5f6670"; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = "#c3c8cf"; ctx.fillRect(x + 11, y + 10, 6, 3);
    }
  };
  // árvores e casa são desenhadas depois (passam por cima do vizinho de cima)
  CS.desenharArvore = function (ctx, x, y, tx, ty) {
    if (objeto(ctx, CS.ARVORE_BASE || "arvore", x, y)) return;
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
  // ---------- personagens: folhas de sprites (3 colunas × 4 linhas) ----------
  // linhas: baixo, esquerda, direita, cima (mesma ordem de dir no jogo)
  // colunas: parado, passo com a perna esquerda, passo com a perna direita
  // Os bonecos não estão no mesmo ponto de cada célula: ao carregar, acha o contorno
  // de cada um e alinha pelos pés (base) e pelo meio do tronco. O arquivo não é alterado.
  const ALTURA_PERSONAGEM = 46;
  const folhas = {};   // id → { img, quadros: [lin][col] = { sx, sy, sw, sh, ax, c (canvas reduzido, 2x), esc } }
  function prepararFolha(f) {
    const im = f.img, W = im.width, H = im.height, cw = W / 3, ch = H / 4;
    let dados = null;
    try {
      const c = document.createElement("canvas"); c.width = W; c.height = H;
      const g = c.getContext("2d"); g.drawImage(im, 0, 0); dados = g.getImageData(0, 0, W, H).data;
    } catch (e) { /* aberto via file://: usa a célula inteira */ }
    const cheio = (x, y) => dados[(y * W + x) * 4 + 3] > 128;
    const q = [];
    for (let l = 0; l < 4; l++) { q.push([]); for (let k = 0; k < 3; k++) {
      const x0 = Math.round(k * cw), y0 = Math.round(l * ch), x1 = Math.round((k + 1) * cw), y1 = Math.round((l + 1) * ch);
      let sx = x0, sy = y0, ex = x1 - 1, ey = y1 - 1, ax = (x1 - x0) / 2;
      if (dados) {
        // faixas verticais separadas por linhas vazias: fica a maior (pedaços da linha vizinha da folha ficam de fora)
        let melhor = null, cur = null, vazias = 0;
        for (let y = y0; y < y1; y++) {
          let n = 0; for (let x = x0; x < x1; x++) if (cheio(x, y)) n++;
          if (n) { if (!cur) cur = { a: y, b: y, px: 0 }; cur.b = y; cur.px += n; vazias = 0; }
          else if (cur && ++vazias > 2) { if (!melhor || cur.px > melhor.px) melhor = cur; cur = null; vazias = 0; }
        }
        if (cur && (!melhor || cur.px > melhor.px)) melhor = cur;
        if (!melhor) melhor = { a: y0, b: y1 - 1 };
        sx = 1e9; ex = -1; sy = melhor.a; ey = melhor.b;
        for (let y = sy; y <= ey; y++) for (let x = x0; x < x1; x++) if (cheio(x, y)) { if (x < sx) sx = x; if (x > ex) ex = x; }
        if (ex < 0) { sx = x0; ex = x1 - 1; }
        // meio do tronco (faixa de 30% a 55% da altura): não balança com as pernas
        let mn = 1e9, mx = -1;
        for (let y = Math.round(sy + (ey - sy) * 0.3); y < sy + (ey - sy) * 0.55; y++) for (let x = sx; x <= ex; x++) if (cheio(x, y)) { if (x < mn) mn = x; if (x > mx) mx = x; }
        ax = (mn + mx) / 2 - sx;
      }
      q[l].push({ sx, sy, sw: ex - sx + 1, sh: ey - sy + 1, ax });
    } }
    // mesma escala para todos os quadros (o maior fica com a altura do jogo); guarda em 2x
    const maior = Math.max(...q.flat().map((o) => o.sh)), esc = (ALTURA_PERSONAGEM * 2) / maior;
    q.flat().forEach((o) => {
      const c = document.createElement("canvas"); c.width = Math.ceil(o.sw * esc); c.height = Math.ceil(o.sh * esc);
      const g = c.getContext("2d"); g.imageSmoothingQuality = "high";
      g.drawImage(im, o.sx, o.sy, o.sw, o.sh, 0, 0, c.width, c.height);
      o.c = c; o.esc = esc;
    });
    f.quadros = q;
  }
  Object.entries(CS.PERSONAGENS).forEach(([id, src]) => {
    const f = folhas[id] = { img: new Image(), quadros: null };
    f.img.onload = () => prepararFolha(f);
    f.img.src = src;
  });
  // quadro da animação: parado → passo esq. → parado → passo dir. (anim null = parado)
  const quadro = (id, dir, anim) => folhas[id] && folhas[id].quadros &&
    folhas[id].quadros[dir][anim == null ? 0 : [1, 0, 2, 0][Math.floor((anim % 1) * 4)]];
  // devolve false se a folha ainda não carregou (aí quem chamou usa o boneco desenhado)
  CS.desenharPersonagem = function (id, ctx, x, y, dir, anim) {
    const o = quadro(id, dir, anim); if (!o) return false;
    elipse(ctx, x, y - 2, 10, 4, "rgba(0,0,0,0.22)");
    ctx.drawImage(o.c, x - (o.ax * o.esc) / 2, y - o.c.height / 2 + 1, o.c.width / 2, o.c.height / 2);
    return true;
  };
  // retrato grande (quadro parado de frente, no tamanho original) para a história; null se não carregou
  CS.retratoPersonagem = function (id) {
    const o = quadro(id, 0, null); if (!o) return null;
    const c = document.createElement("canvas"); c.width = o.sw; c.height = o.sh;
    c.getContext("2d").drawImage(folhas[id].img, o.sx, o.sy, o.sw, o.sh, 0, 0, o.sw, o.sh);
    return c;
  };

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
