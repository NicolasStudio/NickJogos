// =============================================================
//  GeoChute — Sons (gerados na hora com Web Audio, sem arquivos)
//  WA.som.apito()  -> apito de juiz no início de cada rodada
//  WA.som.tique(s) -> bipe de cada segundo final (s = segundos restantes)
//  WA.som.fim()    -> buzina quando o tempo acaba
// =============================================================
(() => {
  const W = window.WA;
  const CHAVE = "geochute-som";
  let ctx = null;
  let ligado = localStorage.getItem(CHAVE) !== "0";

  // O navegador só libera áudio depois de um clique/toque do jogador
  function audio() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }
  document.addEventListener("pointerdown", audio, { capture: true });
  document.addEventListener("keydown", audio, { capture: true });

  const pronto = () => ligado && audio() && ctx.state === "running";

  // envelope: sobe rápido, segura e solta
  function envelope(g, t, ataque, dura, vol) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + ataque);
    g.gain.setValueAtTime(vol, t + Math.max(ataque, dura - 0.05));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dura);
  }

  // Um "priiii" de apito: tom agudo com a bolinha vibrando (trinado) + sopro
  function sopro(t, dura) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    const lfo = ctx.createOscillator(), lfoG = ctx.createGain();
    o.type = "sine"; o.frequency.value = 2750;
    lfo.type = "sine"; lfo.frequency.value = 32; lfoG.gain.value = 170;
    lfo.connect(lfoG).connect(o.frequency);
    envelope(g, t, 0.015, dura, 0.18);
    o.connect(g).connect(ctx.destination);

    // ar passando pelo apito
    const n = ctx.createBufferSource(), nb = ctx.createBuffer(1, ctx.sampleRate * dura, ctx.sampleRate);
    const d = nb.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    n.buffer = nb;
    const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 2900; bp.Q.value = 3;
    const ng = ctx.createGain(); envelope(ng, t, 0.015, dura, 0.05);
    n.connect(bp).connect(ng).connect(ctx.destination);

    [o, lfo, n].forEach((x) => { x.start(t); x.stop(t + dura + 0.02); });
  }

  function apito() {
    if (!pronto()) return;
    const t = ctx.currentTime + 0.02;
    sopro(t, 0.16);         // fi-
    sopro(t + 0.24, 0.62);  // fiiiiii
  }

  function bipe(freq, dura, vol, tipo = "triangle") {
    const t = ctx.currentTime + 0.005;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = tipo; o.frequency.value = freq;
    envelope(g, t, 0.005, dura, vol);
    o.connect(g).connect(ctx.destination);
    o.start(t); o.stop(t + dura + 0.02);
  }

  // Últimos segundos: tique-taque, mais agudo e forte nos 3 finais
  function tique(seg) {
    if (!pronto()) return;
    if (seg <= 3) bipe(1320, 0.12, 0.28);
    else bipe(seg % 2 ? 880 : 760, 0.07, 0.16);
  }

  // Tempo esgotado: buzina grave
  function fim() {
    if (!pronto()) return;
    const t = ctx.currentTime + 0.01;
    [196, 247].forEach((f) => {
      const o = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
      o.type = "sawtooth"; o.frequency.value = f;
      lp.type = "lowpass"; lp.frequency.value = 1400;
      envelope(g, t, 0.01, 0.7, 0.12);
      o.connect(lp).connect(g).connect(ctx.destination);
      o.start(t); o.stop(t + 0.72);
    });
  }

  // Botão de ligar/desligar
  const btn = W.$("btn-sound");
  const pintar = () => {
    btn.querySelector("i").className = ligado ? "fas fa-volume-high" : "fas fa-volume-xmark";
    btn.title = ligado ? "Desligar sons" : "Ligar sons";
  };
  btn.onclick = () => {
    ligado = !ligado;
    localStorage.setItem(CHAVE, ligado ? "1" : "0");
    pintar();
    if (pronto()) bipe(880, 0.08, 0.16);
  };
  pintar();

  W.som = { apito, tique, fim };
})();
