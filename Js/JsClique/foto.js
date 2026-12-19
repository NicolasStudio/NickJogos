// =============================================================
//  Bichingrafia — escanear (fotografar) a criatura
// -------------------------------------------------------------
//  A criatura passeia pelo visor. O jogador leva a mira até ela; enquanto
//  ela está dentro da mira o foco enche. Fotografar com foco cheio e bem no
//  centro dá a melhor carta. Acabou o filme ou a paciência, ela foge.
//  A mira, o tempo de foco e o filme vêm da câmera atual (CS.CAMERAS).
// =============================================================
(() => {
  const CS = window.CS;
  const $ = (id) => document.getElementById(id);
  const W = 640, H = 400;                  // tamanho do visor
  let R = 58, FILME = 3, TEMPO_FOCO = 0.7, LENTIDAO = 1;  // mira, filme e foco: vêm da câmera em cada encontro
  const FOCO_MIN = 0.5;                     // abaixo disso a foto sai tremida
  const tela = $("fotoTela"), ctx = tela.getContext("2d");

  let f = null;   // estado do encontro

  function ajustar() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2), larg = tela.clientWidth || W;
    tela.width = Math.round(larg * dpr); tela.height = Math.round(larg * dpr * H / W);
    f && (f.escala = tela.width / W);
  }
  window.addEventListener("resize", ajustar);

  CS.iniciarFoto = function (areaId, especie, aoFim) {
    const e = CS.ESPECIES[especie], area = CS.AREAS[areaId], cam = CS.cameraAtual();
    R = cam.mira; FILME = cam.filme; TEMPO_FOCO = cam.foco; LENTIDAO = cam.lentidao || 1;
    const paciencia = e.raridade === "rara" ? 12 : 16;   // segundos até ele cansar e ir embora
    f = {
      area, especie, e, aoFim, filme: FILME, t: 0, foco: 0, acabou: false, paciencia, pacMax: paciencia,
      cri: { x: 200 + Math.random() * 240, y: 210, alvo: null, pausa: 0.6, susto: 0, virar: false },
      mira: { x: W / 2, y: H / 2 }, teclas: {}, flash: 0, msg: null, msgT: 0, escala: 1,
    };
    $("fotoTitulo").innerHTML = `<b>${e.nome}</b> selvagem apareceu! <small>${e.tipos.map((x) => CS.TIPOS[x].icone).join("")} ${area.nome}${e.raridade === "rara" ? " · ⭐ rara" : ""} · ${cam.icone} ${cam.nome}</small>`;
    atualizarFilme();
    $("telaFoto").classList.remove("escondido");
    ajustar();
    requestAnimationFrame(loop);
  };

  function atualizarFilme() {
    $("fotoFilme").innerHTML = Array.from({ length: FILME }, (_, i) => `<span class="${i < f.filme ? "" : "usado"}">🎞️</span>`).join("");
  }

  // ---------- entrada ----------
  function pontoDoEvento(ev) {
    const r = tela.getBoundingClientRect();
    return { x: ((ev.clientX - r.left) / r.width) * W, y: ((ev.clientY - r.top) / r.height) * H };
  }
  tela.addEventListener("pointermove", (ev) => { if (f && !f.acabou) f.mira = pontoDoEvento(ev); });
  tela.addEventListener("pointerdown", (ev) => {
    if (!f || f.acabou) return;
    f.mira = pontoDoEvento(ev);
    if (ev.pointerType === "mouse") fotografar();   // no toque, tocar só mira; o botão fotografa
  });
  $("fotoBtn").onclick = () => fotografar();
  $("fotoFugir").onclick = () => terminar(null, "Você saiu de fininho.");
  window.addEventListener("keydown", (ev) => {
    if (!f || f.acabou) return;
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "w", "a", "s", "d", "W", "A", "S", "D"].includes(ev.key)) { f.teclas[ev.key.toLowerCase()] = true; ev.preventDefault(); }
    if (ev.key === " " || ev.key === "Enter") { ev.preventDefault(); fotografar(); }
  });
  window.addEventListener("keyup", (ev) => { if (f) f.teclas[ev.key.toLowerCase()] = false; });

  // ---------- regras ----------
  function distancia() { return Math.hypot(f.cri.x - f.mira.x, f.cri.y - f.mira.y); }

  function fotografar() {
    if (!f || f.acabou || f.flash > 0.5) return;
    f.flash = 1;
    const d = distancia();
    const q = d < R ? f.foco * (1 - 0.5 * d / R) : 0;
    if (d >= R) return falhou("Errou! A foto saiu sem o Bichim.");
    if (q < FOCO_MIN) return falhou("Ficou tremida… espere o foco ficar verde.");
    f.acabou = true;
    f.msg = q >= 0.88 ? "✨ Foto perfeita!" : "📸 Boa foto!"; f.msgT = 9;
    const resultado = CS.registrarFoto(f.especie, q);
    setTimeout(() => terminar(resultado), 900);
  }
  function falhou(msg) {
    f.filme--; atualizarFilme();
    f.msg = msg; f.msgT = 1.6;
    f.cri.susto = 1.2; f.cri.alvo = null; f.cri.pausa = 0; f.foco = 0;
    if (f.filme <= 0) { f.acabou = true; f.fugiu = true; f.msg = `${f.e.nome} fugiu!`; f.msgT = 9; setTimeout(() => terminar(null, `${f.e.nome} fugiu… acabou o filme.`), 1100); }
  }
  function cansou() {   // a paciência acabou: ele vai embora mesmo com filme sobrando
    f.acabou = true; f.fugiu = true; f.msg = `${f.e.nome} cansou e foi embora!`; f.msgT = 9;
    setTimeout(() => terminar(null, `${f.e.nome} cansou de esperar e foi embora.`), 1100);
  }
  function terminar(carta, msg) {
    if (!f) return;
    const fim = f.aoFim; f = null;
    $("telaFoto").classList.add("escondido");
    fim && fim(carta, msg);
  }

  // ---------- movimento da criatura ----------
  function passo(dt) {
    f.t += dt;
    const c = f.cri;
    // mira pelo teclado
    const k = f.teclas, vm = 380 * dt;
    if (k.arrowleft || k.a) f.mira.x -= vm; if (k.arrowright || k.d) f.mira.x += vm;
    if (k.arrowup || k.w) f.mira.y -= vm; if (k.arrowdown || k.s) f.mira.y += vm;
    f.mira.x = Math.max(0, Math.min(W, f.mira.x)); f.mira.y = Math.max(0, Math.min(H, f.mira.y));

    if (!f.acabou || f.fugiu) {
      if (f.fugiu) { c.x += (c.virar ? -1 : 1) * 500 * dt; }
      else if (c.pausa > 0) c.pausa -= dt;
      else {
        if (!c.alvo) c.alvo = { x: 80 + Math.random() * (W - 160), y: 140 + Math.random() * (H - 230) };
        const dx = c.alvo.x - c.x, dy = c.alvo.y - c.y, d = Math.hypot(dx, dy);
        const v = f.e.vel * 1.2 * LENTIDAO * (c.susto > 0 ? 1.8 : 1) * dt;
        if (d <= v) { c.x = c.alvo.x; c.y = c.alvo.y; c.alvo = null; c.pausa = f.e.agitada ? 0.05 + Math.random() * 0.15 : 0.2 + Math.random() * (f.e.raridade === "rara" ? 0.35 : 0.75); }
        else { c.x += (dx / d) * v; c.y += (dy / d) * v; c.virar = dx < 0; }
      }
      c.susto = Math.max(0, c.susto - dt);
    }
    // paciência
    if (!f.acabou) { f.paciencia -= dt; if (f.paciencia <= 0) cansou(); }
    // foco
    if (!f.acabou) {
      if (distancia() < R) f.foco = Math.min(1, f.foco + dt / TEMPO_FOCO);
      else f.foco = Math.max(0, f.foco - dt / (TEMPO_FOCO * 1.5));   // desfoca devagar, mais lento que focar
    }
    f.flash = Math.max(0, f.flash - dt * 3);
    f.msgT -= dt;
  }

  // ---------- desenho ----------
  function desenhar() {
    const a = f.area;
    ctx.setTransform(f.escala, 0, 0, f.escala, 0, 0);
    const ceu = ctx.createLinearGradient(0, 0, 0, H); ceu.addColorStop(0, a.ceu[0]); ceu.addColorStop(0.6, a.ceu[1]);
    ctx.fillStyle = ceu; ctx.fillRect(0, 0, W, H);
    // morros e chão
    ctx.fillStyle = a.chao; ctx.globalAlpha = 0.55;
    ctx.beginPath(); ctx.moveTo(0, 230); for (let x = 0; x <= W; x += 20) ctx.lineTo(x, 200 - Math.sin(x / 90) * 24); ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.fill();
    ctx.globalAlpha = 1; ctx.fillStyle = a.chao; ctx.fillRect(0, 250, W, H - 250);
    // tufos
    for (let i = 0; i < 26; i++) {
      const x = (i * 97) % W, y = 262 + ((i * 53) % 130), bal = Math.sin(f.t * 2 + i) * 2;
      ctx.fillStyle = a.mato; ctx.beginPath(); ctx.moveTo(x - 8, y); ctx.lineTo(x - 3 + bal, y - 16); ctx.lineTo(x, y - 2); ctx.lineTo(x + 4 + bal, y - 14); ctx.lineTo(x + 8, y); ctx.fill();
    }
    // sombra + criatura (desfocada conforme o foco)
    const c = f.cri;
    ctx.fillStyle = "rgba(0,0,0,0.18)"; ctx.beginPath(); ctx.ellipse(c.x, c.y + 58, 40, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.filter = `blur(${((1 - f.foco) * 4).toFixed(1)}px)`;
    CS.desenharCriatura(ctx, f.especie, c.x, c.y, 130, f.t, { virar: c.virar });
    ctx.filter = "none";
    if (c.susto > 0 && !f.acabou) { ctx.font = "bold 30px Nunito, sans-serif"; ctx.fillStyle = "#d94a3a"; ctx.textAlign = "center"; ctx.fillText("!", c.x + 40, c.y - 60); }

    // visor: cantos, REC e mira
    ctx.strokeStyle = "rgba(255,255,255,0.85)"; ctx.lineWidth = 4;
    [[16, 16, 1, 1], [W - 16, 16, -1, 1], [16, H - 16, 1, -1], [W - 16, H - 16, -1, -1]].forEach(([x, y, sx, sy]) => {
      ctx.beginPath(); ctx.moveTo(x, y + sy * 30); ctx.lineTo(x, y); ctx.lineTo(x + sx * 30, y); ctx.stroke();
    });
    if (Math.floor(f.t * 2) % 2 === 0) { ctx.fillStyle = "#e53935"; ctx.beginPath(); ctx.arc(40, 40, 6, 0, Math.PI * 2); ctx.fill(); }
    ctx.font = "800 14px Nunito, sans-serif"; ctx.fillStyle = "#fff"; ctx.textAlign = "left"; ctx.fillText("REC", 52, 45);
    // paciência do Bichim (quando acaba, ele vai embora)
    const pac = Math.max(0, f.paciencia / f.pacMax);
    ctx.textAlign = "right"; ctx.fillText("paciência", W - 168, 45);
    ctx.fillStyle = "rgba(0,0,0,0.45)"; ctx.fillRect(W - 160, 34, 120, 12);
    ctx.fillStyle = pac > 0.5 ? "#4cff7a" : pac > 0.25 ? "#ffc83d" : "#ff5a4a"; ctx.fillRect(W - 160, 34, 120 * pac, 12);
    ctx.strokeStyle = "rgba(255,255,255,0.85)"; ctx.lineWidth = 2; ctx.strokeRect(W - 160, 34, 120, 12);

    const m = f.mira, focado = f.foco >= 1;
    ctx.strokeStyle = focado ? "#4cff7a" : "#fff"; ctx.lineWidth = 3;
    const L = 16;
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy]) => {
      ctx.beginPath(); ctx.moveTo(m.x + sx * R, m.y + sy * (R - L)); ctx.lineTo(m.x + sx * R, m.y + sy * R); ctx.lineTo(m.x + sx * (R - L), m.y + sy * R); ctx.stroke();
    });
    ctx.beginPath(); ctx.moveTo(m.x - 8, m.y); ctx.lineTo(m.x + 8, m.y); ctx.moveTo(m.x, m.y - 8); ctx.lineTo(m.x, m.y + 8); ctx.stroke();
    // anel de foco
    ctx.lineWidth = 6; ctx.strokeStyle = "rgba(0,0,0,0.35)"; ctx.beginPath(); ctx.arc(m.x, m.y, R + 12, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = focado ? "#4cff7a" : "#ffc83d";
    ctx.beginPath(); ctx.arc(m.x, m.y, R + 12, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * f.foco); ctx.stroke();
    ctx.font = "900 13px Nunito, sans-serif"; ctx.textAlign = "center"; ctx.fillStyle = focado ? "#4cff7a" : "#fff";
    ctx.fillText(focado ? "FOCO OK" : f.foco > 0 ? "focando…" : "", m.x, m.y + R + 34);

    // mensagem
    if (f.msg && f.msgT > 0) {
      ctx.font = "30px Lilita One, sans-serif"; ctx.textAlign = "center";
      ctx.lineWidth = 6; ctx.strokeStyle = "#1d1410"; ctx.strokeText(f.msg, W / 2, 80);
      ctx.fillStyle = "#fff"; ctx.fillText(f.msg, W / 2, 80);
    }
    // flash
    if (f.flash > 0) { ctx.fillStyle = `rgba(255,255,255,${f.flash})`; ctx.fillRect(0, 0, W, H); }
  }

  let ultimo = null;
  function loop(t) {
    if (!f) { ultimo = null; return; }
    const dt = ultimo == null ? 0 : Math.min(0.05, (t - ultimo) / 1000); ultimo = t;
    passo(dt); if (!f) return; desenhar();
    requestAnimationFrame(loop);
  }
})();
