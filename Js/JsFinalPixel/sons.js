// Final Pixel — efeitos sonoros gerados na hora (Web Audio); só o "K.O." é um arquivo gravado.
// Volume de 0 a 100: o 80 é o volume original dos sons; o 100 deixa 25% mais alto.
(function () {
  const PADRAO = 80;
  let ac = null, ruido = null, mestre = null;

  // volume salvo; quem tinha desligado o som na versão antiga começa no 0
  let volume = +localStorage.getItem("fp-volume");
  if (localStorage.getItem("fp-volume") === null || isNaN(volume)) volume = localStorage.getItem("fp-som") === "0" ? 0 : PADRAO;
  volume = Math.max(0, Math.min(100, Math.round(volume)));
  let antesDoMudo = volume || PADRAO;                      // para onde volta ao tirar o mudo
  const ganho = () => volume / PADRAO;

  // voz do nocaute (Music/MusicFinalPixel/K.O.m4a); passa pelo mesmo volume geral quando o Web Audio existe
  const vozKO = new Audio("Music/MusicFinalPixel/K.O.m4a");
  vozKO.preload = "auto";
  let vozNoMestre = false;
  const VOZ = .9;
  vozKO.volume = Math.min(1, VOZ * ganho());

  function contexto() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ac = new AC();
      mestre = ac.createGain();
      mestre.gain.value = ganho();
      mestre.connect(ac.destination);
      ruido = ac.createBuffer(1, ac.sampleRate * .5, ac.sampleRate);
      const d = ruido.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      // assim a voz também pode passar de 100%; aberto direto do disco (file://) o navegador a deixaria muda
      if (location.protocol !== "file:") try {
        ac.createMediaElementSource(vozKO).connect(mestre);
        vozKO.volume = VOZ; vozNoMestre = true;
      } catch (e) { /* segue com o volume do próprio elemento */ }
    }
    if (ac.state === "suspended") ac.resume();
    return ac;
  }

  function tom(tipo, f1, f2, dur, vol, atraso = 0) {
    const a = contexto(); if (!a || !volume) return;
    const t = a.currentTime + atraso, o = a.createOscillator(), g = a.createGain();
    o.type = tipo; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    o.connect(g).connect(mestre); o.start(t); o.stop(t + dur + .02);
  }

  function chiado(dur, vol, filtro, f1, f2) {
    const a = contexto(); if (!a || !volume) return;
    const t = a.currentTime, s = a.createBufferSource(), fl = a.createBiquadFilter(), g = a.createGain();
    s.buffer = ruido; fl.type = filtro; fl.frequency.setValueAtTime(f1, t); fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    s.connect(fl).connect(g).connect(mestre); s.start(t); s.stop(t + dur + .02);
  }

  function definirVolume(v) {
    volume = Math.max(0, Math.min(100, Math.round(v)));
    if (volume) antesDoMudo = volume;
    localStorage.setItem("fp-volume", volume);
    if (mestre) mestre.gain.setTargetAtTime(ganho(), ac.currentTime, .02);
    if (!vozNoMestre) vozKO.volume = Math.min(1, VOZ * ganho());
    if (volume) contexto();
    return volume;
  }

  window.FP_SOM = {
    PADRAO,
    get volume() { return volume; },
    get ligado() { return volume > 0; },
    definirVolume,
    // mudo: vai para 0 e, ao desfazer, volta ao volume de antes
    alternar() { definirVolume(volume ? 0 : antesDoMudo); return volume > 0; },
    destravar() { contexto(); },
    golpe(forte) { chiado(forte ? .22 : .14, forte ? .35 : .25, "bandpass", forte ? 900 : 1600, forte ? 3500 : 5000); },
    acerto(forte) { tom("sine", forte ? 160 : 210, 45, forte ? .28 : .18, .8); chiado(.12, .5, "lowpass", 2500, 300); },
    parry() { tom("triangle", 1500, 1500, .08, .25); tom("triangle", 2250, 2250, .25, .2, .06); chiado(.1, .2, "highpass", 3000, 6000); },
    defesa() { tom("square", 1250, 900, .09, .18); tom("triangle", 2400, 1800, .12, .12, .01); },
    especial() { tom("sawtooth", 220, 880, .25, .15); chiado(.3, .3, "highpass", 800, 4000); },
    lanca() { chiado(.35, .25, "bandpass", 2500, 600); },
    ko() {
      tom("sine", 120, 30, .6, .5);                       // impacto grave por baixo da voz
      if (!volume) return;
      vozKO.currentTime = 0;
      vozKO.play().catch(() => chiado(.6, .4, "lowpass", 1200, 100));
    },
    sino() { tom("triangle", 660, 660, .18, .25); tom("triangle", 990, 990, .35, .2, .12); },
    menu() { tom("square", 520, 700, .06, .1); },
    confirma() { tom("square", 600, 600, .07, .12); tom("square", 900, 900, .12, .12, .07); }
  };
})();
