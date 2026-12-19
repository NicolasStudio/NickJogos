// =============================================================
//  Clique Selvagem — mapa, movimento, encontros e treinadores
// =============================================================
(() => {
  const CS = window.CS;
  const $ = (id) => document.getElementById(id);
  const W = 960, H = 540, T = CS.TILE, PASSO_S = 0.17;
  const MAPA = CS.MAPA, LIN = MAPA.length, COL = MAPA[0].length;
  const ANDAVEL = new Set([".", "=", "*", "S", "m", "p", "v"]);
  const tela = $("tela"), ctx = tela.getContext("2d");
  let escala = 1;
  function ajustarTela() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2), larg = tela.clientWidth || W;
    tela.width = Math.round(larg * dpr); tela.height = Math.round(larg * dpr * H / W);
    escala = tela.width / W;
  }
  window.addEventListener("resize", ajustarTela); ajustarTela();

  // ---------- mapa ----------
  const tile = (x, y) => (y < 0 || y >= LIN || x < 0 || x >= COL ? "T" : MAPA[y][x]);
  let inicio = { x: 5, y: 5 };
  const npcs = [], arvores = [], casas = [];
  MAPA.forEach((linha, y) => [...linha].forEach((ch, x) => {
    if (ch === "S") inicio = { x, y };
    if (CS.TREINADORES[ch]) npcs.push({ id: ch, x, y, dir: 0, ...CS.TREINADORES[ch] });
    if (ch === "T") arvores.push({ x, y });
    if (ch === "H" && tile(x - 1, y) !== "H" && tile(x, y - 1) !== "H") casas.push({ x, y });
  }));
  const npcEm = (x, y) => npcs.find((n) => n.x === x && n.y === y);
  const andavel = (x, y) => ANDAVEL.has(tile(x, y)) && !npcEm(x, y);

  // ---------- estado ----------
  let modo = "inicio";        // inicio | mapa | ocupado
  const jog = { x: inicio.x, y: inicio.y, dir: 0, mov: null, anim: 0, semEncontro: 0 };
  const teclas = {};
  let t = 0;
  const DIRS = { baixo: [0, 1, 0], esquerda: [-1, 0, 1], direita: [1, 0, 2], cima: [0, -1, 3] };
  const TECLA_DIR = { arrowdown: "baixo", s: "baixo", arrowup: "cima", w: "cima", arrowleft: "esquerda", a: "esquerda", arrowright: "direita", d: "direita" };

  // ---------- entrada ----------
  window.addEventListener("keydown", (ev) => {
    const k = ev.key.toLowerCase();
    if ($("telaAlbum").dataset.aberto && (k === "escape" || k === "m")) { CS.fecharAlbum(); return; }
    if (!$("dialogo").classList.contains("escondido") && [" ", "enter", "e"].includes(k)) { ev.preventDefault(); avancarDialogo(); return; }
    if (modo !== "mapa") return;
    if (TECLA_DIR[k]) { teclas[TECLA_DIR[k]] = true; ev.preventDefault(); }
    if ([" ", "enter", "e"].includes(k)) { ev.preventDefault(); interagir(); }
    if (k === "m") abrirAlbum();
  });
  window.addEventListener("keyup", (ev) => { const d = TECLA_DIR[ev.key.toLowerCase()]; if (d) teclas[d] = false; });
  window.addEventListener("blur", () => Object.keys(teclas).forEach((k) => (teclas[k] = false)));
  // controles de toque
  document.querySelectorAll("[data-dir]").forEach((bt) => {
    const d = bt.dataset.dir;
    bt.addEventListener("pointerdown", (ev) => { ev.preventDefault(); teclas[d] = true; try { bt.setPointerCapture(ev.pointerId); } catch (e) { /* sem captura: solta no pointerup */ } });
    ["pointerup", "pointercancel", "lostpointercapture"].forEach((n) => bt.addEventListener(n, () => (teclas[d] = false)));
  });
  $("btnA").addEventListener("click", () => {
    if (!$("dialogo").classList.contains("escondido")) return avancarDialogo();
    if (modo === "mapa") interagir();
  });
  $("btnAlbum").onclick = () => modo === "mapa" && abrirAlbum();
  $("btnMenu").onclick = () => { fecharOpcoes(); if (modo === "mapa") irInicio(); };

  // ---------- opções (tela cheia) ----------
  const wrap = $("palcoWrap");
  const emTelaCheia = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  function alternarTelaCheia() {
    if (emTelaCheia()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else {
      const pedir = wrap.requestFullscreen || wrap.webkitRequestFullscreen;
      if (!pedir) return CS.aviso("Este navegador não deixa maximizar a tela.");
      const r = pedir.call(wrap); if (r && r.catch) r.catch(() => CS.aviso("Não deu para maximizar a tela."));
    }
  }
  function atualizarOpcoes() {
    const cheia = emTelaCheia();
    $("optTelaCheia").innerHTML = `<i class="fas fa-${cheia ? "compress" : "expand"}"></i> <span>${cheia ? "Minimizar tela" : "Maximizar tela"}</span> <small>F</small>`;
  }
  ["fullscreenchange", "webkitfullscreenchange"].forEach((n) => document.addEventListener(n, () => { atualizarOpcoes(); setTimeout(ajustarTela, 50); }));
  function fecharOpcoes() { $("menuOpcoes").classList.add("escondido"); }
  $("btnOpcoes").onclick = (ev) => { ev.stopPropagation(); atualizarOpcoes(); $("menuOpcoes").classList.toggle("escondido"); };
  $("optTelaCheia").onclick = () => { alternarTelaCheia(); fecharOpcoes(); };
  document.addEventListener("click", (ev) => { if (!ev.target.closest("#menuOpcoes")) fecharOpcoes(); });
  window.addEventListener("keydown", (ev) => {
    if (ev.key.toLowerCase() === "f" && !ev.repeat && !ev.ctrlKey && !ev.metaKey && !ev.altKey) alternarTelaCheia();
  });

  // ---------- movimento ----------
  function passo(dt) {
    t += dt;
    if (modo !== "mapa") return;
    if (jog.mov) {
      jog.mov.p += dt / PASSO_S; jog.anim += dt / (PASSO_S * 2);
      if (jog.mov.p >= 1) { jog.x = jog.mov.x; jog.y = jog.mov.y; jog.mov = null; chegou(); }
      return;
    }
    const d = ["baixo", "cima", "esquerda", "direita"].find((k) => teclas[k]);
    if (!d) { jog.anim = 0; return; }
    const [dx, dy, dir] = DIRS[d];
    jog.dir = dir;
    if (andavel(jog.x + dx, jog.y + dy)) jog.mov = { x: jog.x + dx, y: jog.y + dy, p: 0 };
  }

  function chegou() {
    CS.estado.pos = { x: jog.x, y: jog.y }; CS.salvar();
    atualizarDica();
    const ch = tile(jog.x, jog.y);
    jog.semEncontro++;
    if (CS.AREAS[ch] && jog.semEncontro >= 3 && Math.random() < CS.CHANCE_ENCONTRO) encontro(ch);
  }

  function sortear(tabela) {
    const total = tabela.reduce((s, [, p]) => s + p, 0);
    let r = Math.random() * total;
    for (const [id, p] of tabela) { if ((r -= p) < 0) return id; }
    return tabela[0][0];
  }

  // ---------- encontro ----------
  function encontro(areaId) {
    modo = "ocupado"; jog.semEncontro = 0;
    Object.keys(teclas).forEach((k) => (teclas[k] = false));
    const especie = sortear(CS.AREAS[areaId].tabela);
    $("transicao").classList.add("ativa");
    setTimeout(() => {
      $("transicao").classList.remove("ativa");
      CS.iniciarFoto(areaId, especie, (carta, msg) => {
        if (carta) mostrarResultadoFoto(carta);
        else { if (msg) CS.aviso(msg); modo = "mapa"; atualizarHud(); }
      });
    }, 650);
  }

  // depois da foto: carta nova, ou pontos somados na carta que já existe (e talvez evolução)
  let evolucaoPendente = null;
  function mostrarResultadoFoto(r) {
    const nome = CS.completa(r.carta).nome, pts = `+${r.ganhou} ponto${r.ganhou > 1 ? "s" : ""} de foto`;
    if (r.nova) {
      const noBaralho = CS.estado.baralho.includes(r.carta.id);
      $("novaTitulo").textContent = r.carta.brilhante ? "✨ Carta brilhante!" : "Nova carta!";
      $("novaTexto").textContent = noBaralho ? "Ela já entrou no seu baralho de batalha." : "Seu baralho está cheio: ela foi para o álbum (aperte M para trocar).";
    } else {
      $("novaTitulo").textContent = r.perfeita ? `✨ Foto perfeita! ${pts}` : `📸 ${pts}`;
      $("novaTexto").textContent = r.evoluiu ? "Opa… tem alguma coisa acontecendo!" : `Mais fotos de ${CS.ESPECIES[r.carta.especie].nome} fazem ${nome} evoluir.`;
    }
    $("novaCarta").innerHTML = CS.htmlCarta(r.carta);
    evolucaoPendente = r.evoluiu;
    $("telaCarta").classList.remove("escondido");
    atualizarHud();
  }
  $("novaOk").onclick = () => {
    $("telaCarta").classList.add("escondido");
    const ev = evolucaoPendente; evolucaoPendente = null;
    CS.mostrarEvolucoes([ev], () => { modo = "mapa"; atualizarHud(); });
  };

  // ---------- treinadores ----------
  function vizinho() { return npcs.find((n) => Math.abs(n.x - jog.x) + Math.abs(n.y - jog.y) === 1); }
  function atualizarDica() {
    const n = vizinho();
    $("dica").textContent = n ? `Espaço / A: falar com ${n.nome}` : "";
    $("dica").classList.toggle("escondido", !n);
  }

  function interagir() {
    const n = vizinho(); if (!n) return;
    // o treinador vira para o jogador
    n.dir = n.y < jog.y ? 0 : n.y > jog.y ? 3 : n.x < jog.x ? 2 : 1;
    jog.dir = n.y > jog.y ? 0 : n.y < jog.y ? 3 : n.x > jog.x ? 2 : 1;
    if (CS.estado.vencidos.includes(n.id)) return dialogo(n.nome, [n.depois]);
    if (!CS.estado.baralho.length) return dialogo(n.nome, [n.fala[0], "Mas… você nem tem cartas! Ande pelo mato alto e fotografe uns Bichins primeiro."]);
    dialogo(n.nome, n.fala, () => {
      modo = "ocupado";
      CS.iniciarBatalha(n.id, (venceu, evolucoes) => {
        if (venceu && !CS.estado.vencidos.includes(n.id)) { CS.estado.vencidos.push(n.id); CS.salvar(); }
        CS.mostrarEvolucoes(evolucoes || [], () => { modo = "mapa"; atualizarHud(); });
      });
    });
  }

  // ---------- diálogo ----------
  let dlg = null;
  function dialogo(nome, falas, aoFim) {
    modo = "ocupado"; Object.keys(teclas).forEach((k) => (teclas[k] = false));
    dlg = { nome, falas, i: 0, aoFim };
    mostrarFala();
    $("dialogo").classList.remove("escondido");
  }
  function mostrarFala() { $("dlgNome").textContent = dlg.nome; $("dlgTexto").textContent = dlg.falas[dlg.i]; }
  function avancarDialogo() {
    if (!dlg) return;
    dlg.i++;
    if (dlg.i < dlg.falas.length) return mostrarFala();
    const fim = dlg.aoFim; dlg = null;
    $("dialogo").classList.add("escondido");
    modo = "mapa";
    fim && fim();
  }
  $("dialogo").addEventListener("click", avancarDialogo);

  // ---------- HUD, álbum, início ----------
  function atualizarHud() {
    const e = CS.estado, especies = new Set(e.cartas.map((c) => c.especie)).size;
    $("hudInfo").textContent = `🃏 ${e.cartas.length} carta${e.cartas.length === 1 ? "" : "s"} · 📖 ${especies}/${CS.ORDEM.length} · 🏆 ${e.vencidos.length}/${npcs.length}`;
  }
  function abrirAlbum() { modo = "ocupado"; CS.abrirAlbum(() => { modo = "mapa"; atualizarHud(); }); }

  function comecar() {
    const p = CS.estado.pos;
    if (p && andavel(p.x, p.y)) { jog.x = p.x; jog.y = p.y; } else { jog.x = inicio.x; jog.y = inicio.y; }
    jog.mov = null; jog.dir = 0;
    $("telaInicio").classList.add("escondido");
    ["hud", "controles"].forEach((id) => $(id).classList.remove("escondido"));
    modo = "mapa"; atualizarHud(); atualizarDica();
    if (!CS.estado.cartas.length) dialogo("Dica", ["Bem-vindo! Ande com as setas (ou WASD).", "No mato alto aparecem Bichins: mire, espere o foco e fotografe!", "Cada foto vira uma carta. Com cartas, desafie os treinadores do mapa."]);
  }
  function irInicio() {
    modo = "inicio";
    ["hud", "controles", "dica"].forEach((id) => $(id).classList.add("escondido"));
    montarInicio(); $("telaInicio").classList.remove("escondido");
  }
  function montarInicio() {
    const tem = CS.estado.cartas.length > 0 || CS.estado.pos;
    $("btnContinuar").classList.toggle("escondido", !tem);
    $("btnNovo").innerHTML = tem ? '<i class="fas fa-rotate-right"></i> Novo jogo' : '<i class="fas fa-play"></i> Jogar';
  }
  $("btnContinuar").onclick = comecar;
  $("btnNovo").onclick = () => {
    if ((CS.estado.cartas.length || CS.estado.pos) && !confirm("Começar do zero? Suas cartas serão apagadas.")) return;
    CS.novoJogo(); comecar();
  };

  // ---------- desenho ----------
  function desenhar() {
    ctx.setTransform(escala, 0, 0, escala, 0, 0);
    // posição do jogador em pixels (interpolada)
    const px = (jog.mov ? jog.x + (jog.mov.x - jog.x) * jog.mov.p : jog.x) * T + T / 2;
    const py = (jog.mov ? jog.y + (jog.mov.y - jog.y) * jog.mov.p : jog.y) * T + T;
    const camX = Math.max(0, Math.min(COL * T - W, px - W / 2)), camY = Math.max(0, Math.min(LIN * T - H, py - H / 2));
    const larguraMundo = COL * T, alturaMundo = LIN * T;
    // se o mundo for menor que a tela, centraliza
    const offX = larguraMundo < W ? (W - larguraMundo) / 2 : -camX, offY = alturaMundo < H ? (H - alturaMundo) / 2 : -camY;
    ctx.fillStyle = "#1f5a2a"; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.translate(Math.round(offX), Math.round(offY));
    const x0 = Math.max(0, Math.floor(-offX / T)), x1 = Math.min(COL - 1, Math.ceil((W - offX) / T));
    const y0 = Math.max(0, Math.floor(-offY / T)), y1 = Math.min(LIN - 1, Math.ceil((H - offY) / T));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const ch = tile(x, y);
      CS.desenharTile(ctx, "HDT12S".includes(ch) ? "." : ch, x * T, y * T, x, y, t);
    }
    // objetos ordenados pela linha (quem está mais embaixo passa na frente)
    const objs = [];
    arvores.forEach((a) => a.y >= y0 - 1 && a.y <= y1 + 1 && objs.push({ y: a.y + 0.9, f: () => CS.desenharArvore(ctx, a.x * T, a.y * T, a.x, a.y) }));
    casas.forEach((c) => objs.push({ y: c.y + 2.9, f: () => CS.desenharCasa(ctx, c.x * T, c.y * T) }));
    npcs.forEach((n) => objs.push({ y: n.y + 0.95, f: () => {
      CS.desenharPessoa(ctx, n.x * T + T / 2, n.y * T + T, n.dir, 0, { camisa: n.camisa, cabelo: n.cabelo });
      const perto = Math.abs(n.x - jog.x) + Math.abs(n.y - jog.y) <= 3;
      if (!CS.estado.vencidos.includes(n.id) && perto) {
        const by = n.y * T - 18 + Math.sin(t * 6) * 2;
        ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.roundRect(n.x * T + 8, by - 16, 16, 20, 6); ctx.fill();
        ctx.strokeStyle = "#1d1410"; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = "#d94a3a"; ctx.font = "900 15px Nunito, sans-serif"; ctx.textAlign = "center"; ctx.fillText("!", n.x * T + 16, by);
      } else if (CS.estado.vencidos.includes(n.id) && perto) {
        ctx.font = "14px sans-serif"; ctx.textAlign = "center"; ctx.fillText("🏆", n.x * T + 16, n.y * T - 18);
      }
    } }));
    objs.push({ y: py / T - 0.02, f: () => {
      const noMato = CS.AREAS[tile(Math.round(px / T - 0.5), Math.round(py / T - 1))];
      CS.desenharPessoa(ctx, px, py, jog.dir, jog.mov ? jog.anim : 0, { camisa: "#e53935", cabelo: "#3a2414", bone: "#c62828" });
      // mato alto cobre as pernas
      if (noMato && !jog.mov) {
        const a = CS.AREAS[tile(jog.x, jog.y)];
        if (a) { ctx.fillStyle = a.mato; for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(px + i * 8 - 6, py); ctx.lineTo(px + i * 8 - 1, py - 12 + Math.sin(t * 3 + i)); ctx.lineTo(px + i * 8 + 5, py); ctx.fill(); } }
      }
    } });
    objs.sort((a, b) => a.y - b.y).forEach((o) => o.f());
    ctx.restore();
  }

  // ---------- loop ----------
  let ultimo = null;
  function loop(ts) {
    const dt = ultimo == null ? 0 : Math.min(0.05, (ts - ultimo) / 1000); ultimo = ts;
    passo(dt); desenhar();
    requestAnimationFrame(loop);
  }
  CS.carregar(); montarInicio();
  requestAnimationFrame(loop);
})();
