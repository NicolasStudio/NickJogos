// Final Pixel — luta 1x1 no mesmo teclado.
// Telas: carregando → início → seleção → cenário → luta → fim.
// O cenário escolhido é desenhado na altura do palco e a câmera acompanha os dois lutadores.
(function () {
  "use strict";

  // ---------- medidas ----------
  const W = 1280, H = 720;
  const CENARIOS = window.FP_CENARIOS;
  // dependem do cenário em uso (usarCenario): largura do mundo e linha dos pés, em px do palco
  let cen = null, cenAtual = 0, fundoEsc = 1, fundoY = 0, MUNDO = W, CHAO = 655;
  function usarCenario(i) {
    cenAtual = i; cen = CENARIOS[i];
    fundoEsc = Math.max(H / cen.altura, W / cen.largura);    // altura do palco (ou largura, se a imagem for estreita)
    fundoY = H - cen.altura * fundoEsc;                       // imagem alinhada por baixo
    MUNDO = cen.largura * fundoEsc;
    CHAO = Math.round(fundoY + cen.chao * fundoEsc);
  }
  usarCenario(Math.random() * CENARIOS.length | 0);         // o menu abre num cenário qualquer
  const ALTURA = 265;                            // altura de um lutador parado (cada um ainda tem o seu "tamanho")
  const GRAVIDADE = 2700, PULO = 1050;
  const ENERGIA = { inicio: 25, acertoRapido: 7, acertoForte: 10, apanhar: 6, defender: 3, parry: 10 };
  const VIDA = 1000, CUSTO_ESPECIAL = 50, TEMPO_ROUND = 60, ROUNDS_VITORIA = 2;
  const DEFESA = { normal: .2, especial: .6 };   // parte do dano que passa pela defesa
  // parry = começar a segurar para trás pouco antes do golpe chegar.
  // Golpe corpo a corpo é rápido e difícil de ler: janela maior. A lança vem de longe e dá para ver: janela menor.
  const JANELA_PARRY = { golpe: .3, projetil: .15 };
  const SOLTO_PARRY = .5;                        // para valer parry, a tecla para trás precisa estar solta há 0,5 s
  const L = window.FP_LUTADORES;

  const canvas = document.getElementById("fpCanvas");
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  const $ = id => document.getElementById(id);
  const som = window.FP_SOM;

  // ---------- textos desenhados no canvas (o tradutor não alcança o canvas) ----------
  const TXT = {
    pt: { round: "ROUND", final: "ROUND FINAL", lute: "LUTE!", ko: "K.O.", tempo: "TEMPO!", empate: "EMPATE", vence: "VENCE", defesa: "DEFESA!", parry: "PARRY!" },
    en: { round: "ROUND", final: "FINAL ROUND", lute: "FIGHT!", ko: "K.O.", tempo: "TIME!", empate: "DRAW", vence: "WINS", defesa: "BLOCK!", parry: "PARRY!" },
    es: { round: "RONDA", final: "RONDA FINAL", lute: "¡PELEA!", ko: "K.O.", tempo: "¡TIEMPO!", empate: "EMPATE", vence: "GANA", defesa: "¡BLOQUEO!", parry: "¡PARRY!" }
  };
  const tx = k => (TXT[(window.NickIdioma && window.NickIdioma.atual()) || "pt"] || TXT.pt)[k];

  // ---------- imagens ----------
  const imgs = {}, fundos = {};
  const carregar = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });

  async function carregarTudo() {
    const tarefas = CENARIOS.map(c => carregar(c.img).then(i => fundos[c.id] = i));
    for (const l of L) {
      imgs[l.id] = {};
      for (const a of Object.keys(l.anims)) tarefas.push(carregar(l.pasta + a + ".png").then(i => imgs[l.id][a] = i));
      if (l.projetil && l.projetil.img) tarefas.push(carregar(l.pasta + l.projetil.img + ".png").then(i => imgs[l.id].projetil = i));
    }
    await Promise.all(tarefas);
    for (const l of L) medirCaixas(l);
    try { await document.fonts.load("20px 'Press Start 2P'"); } catch (e) { /* segue com a fonte reserva */ }
  }

  // Mede, em cada quadro de cada animação, onde o desenho realmente está (pixels não transparentes).
  // Assim o golpe acerta onde a espada/lança aparece e o corpo apanha onde ele é desenhado.
  // Valores em px do sprite: l/r a partir do centro do quadro, t/b a partir do topo.
  function medirCaixas(l) {
    l.caixas = {};
    try {
      const cv = document.createElement("canvas"), c = cv.getContext("2d", { willReadFrequently: true });
      for (const a of Object.keys(l.anims)) {
        const img = imgs[l.id][a]; if (!img) continue;
        const q = l.quadro, qa = l.quadroAltura || q, n = Math.round(img.width / q);
        cv.width = img.width; cv.height = qa; c.clearRect(0, 0, cv.width, qa); c.drawImage(img, 0, 0);
        const d = c.getImageData(0, 0, cv.width, qa).data;
        l.caixas[a] = [];
        for (let f = 0; f < n; f++) {
          let t = qa, b = -1, e = q, di = -1;
          for (let y = 0; y < qa; y++) for (let x = 0; x < q; x++)
            if (d[(y * cv.width + f * q + x) * 4 + 3] > 20) { if (y < t) t = y; if (y > b) b = y; if (x < e) e = x; if (x > di) di = x; }
          l.caixas[a].push(b < 0 ? null : { l: e - q / 2, r: di - q / 2, t, b });
        }
      }
    } catch (e) { l.caixas = {}; }                 // sem acesso aos pixels: usa as medidas fixas
    const parado = l.caixas.idle && l.caixas.idle[0];
    l.corpo = parado || { l: -l.figura * .35, r: l.figura * .35, t: l.pe - l.figura, b: l.pe };
  }

  // área do corpo (onde apanha), em coordenadas do mundo; y = altura acima do chão
  function caixaCorpo(f) {
    // o desenho parado inclui a arma solta: tira 18% de cada lado para ficar no tronco
    const c = f.def.corpo, a = f.x + f.lado * c.l * f.esc, b = f.x + f.lado * c.r * f.esc;
    const x1 = Math.min(a, b), x2 = Math.max(a, b), m = (x2 - x1) * .18;
    return { x1: x1 + m, x2: x2 - m, y1: f.y, y2: f.y + (f.def.pe - c.t) * f.esc };
  }
  // área do golpe no quadro q: do centro do lutador até a ponta da arma
  function caixaGolpe(f, q) {
    const c = f.def.caixas[f.golpe.anim] && f.def.caixas[f.golpe.anim][q];
    const frente = Math.max(c ? c.r * f.esc * .95 * (f.def.fatorAlcance || 1) : f.golpe.alcance * f.esc * .8, (f.golpe.alcanceMin || 0) * f.esc);
    const topo = c ? (f.def.pe - c.t) * f.esc : ALTURA, base = c ? Math.max(0, (f.def.pe - c.b) * f.esc) : 0;
    const a = f.x, b = f.x + f.lado * frente;
    return { x1: Math.min(a, b), x2: Math.max(a, b), y1: f.y + base, y2: f.y + topo };
  }
  const cruza = (a, b) => a.x1 < b.x2 && b.x1 < a.x2 && a.y1 < b.y2 && b.y1 < a.y2;
  const meiaLargura = f => (f.def.corpo.r - f.def.corpo.l) / 2 * f.esc;

  // ---------- teclado ----------
  const CONTROLES = [
    { esq: ["KeyA"], dir: ["KeyD"], cima: ["KeyW"], rapido: ["KeyF"], forte: ["KeyG"], especial: ["KeyH"] },
    { esq: ["ArrowLeft"], dir: ["ArrowRight"], cima: ["ArrowUp"],
      rapido: ["Numpad1", "Comma"], forte: ["Numpad2", "Period"], especial: ["Numpad3", "Slash"] }
  ];
  const TODAS = new Set(CONTROLES.flatMap(c => Object.values(c).flat()));
  const segurando = new Set();
  const apertos = [[], []];
  let relogio = 0;

  const seg = (j, acao) => CONTROLES[j][acao].some(c => segurando.has(c));
  function pegar(j) {
    const b = apertos[j];
    while (b.length && relogio - b[0].t > .18) b.shift();     // aperto vale por 0,18 s
    for (const acao of ["especial", "forte", "rapido"]) {
      const i = b.findIndex(a => a.acao === acao);
      if (i >= 0) { b.splice(i, 1); return acao; }
    }
    return null;
  }

  document.addEventListener("keydown", e => {
    if (e.target.closest && e.target.closest("input, select, textarea")) return;
    if (tela !== "carregando" && (TODAS.has(e.code) || e.code === "Space" || e.code === "ArrowDown")) e.preventDefault();
    som.destravar();
    segurando.add(e.code);
    if (e.repeat) return;
    CONTROLES.forEach((c, j) => {
      for (const acao of ["rapido", "forte", "especial", "cima"]) if (c[acao].includes(e.code)) apertos[j].push({ acao, t: relogio });
    });
    teclaTela(e);
  });
  document.addEventListener("keyup", e => segurando.delete(e.code));
  window.addEventListener("blur", () => { segurando.clear(); if (tela === "luta" && !pausado) pausar(true); });

  // ---------- telas ----------
  let tela = "carregando";
  let pausado = false;
  const TELAS = ["fpCarregando", "fpInicio", "fpSelecao", "fpCenario", "fpPausa", "fpControles", "fpFim"];
  function mostrar(id) { TELAS.forEach(t => $(t).classList.toggle("visivel", t === id)); }

  function irInicio() {
    tela = "inicio"; pausado = false; partida = null;
    mostrar("fpInicio");
  }

  // seleção
  const COLUNAS = 4;                                  // cartões por linha na grade de lutadores
  // ordem = quem confirmou primeiro; com o mesmo lutador dos dois lados, quem confirmou depois fica com a cor alternativa
  const sel = { cursor: [0, 1], pronto: [false, false], ordem: [], inicio: 0 };
  function irSelecao() {
    tela = "selecao"; pausado = false; partida = null;
    sel.pronto = [false, false]; sel.ordem = []; sel.inicio = 0;
    mostrar("fpSelecao");
    atualizarSelecao();
  }

  function montarSelecao() {
    const caixa = $("fpCards");
    caixa.innerHTML = "";
    L.forEach((l, i) => {
      const c = document.createElement("div");
      c.className = "fp-card";
      c.innerHTML = `<span class="fp-marca m1">P1</span><span class="fp-marca m2">P2</span>
        <canvas width="160" height="160"></canvas><strong translate="no">${l.nome}</strong>`;
      c.addEventListener("click", () => {
        som.destravar();
        const j = !sel.pronto[0] ? 0 : !sel.pronto[1] ? 1 : -1;
        if (j < 0) return;
        sel.cursor[j] = i; som.menu(); atualizarSelecao();
      });
      caixa.appendChild(c);
    });
  }

  function atualizarSelecao() {
    document.querySelectorAll(".fp-card").forEach((c, i) => {
      c.classList.toggle("c1", sel.cursor[0] === i);
      c.classList.toggle("c2", sel.cursor[1] === i);
    });
    [0, 1].forEach(j => {
      const l = L[sel.cursor[j]], lado = $("fpLado" + j);
      lado.classList.toggle("pronto", sel.pronto[j]);
      lado.querySelector(".fp-nome").textContent = l.nome;
      lado.querySelector(".fp-desc").textContent = l.titulo;
      lado.querySelector(".fp-stats").innerHTML = [["Velocidade", "velocidade"], ["Força", "forca"], ["Alcance", "alcance"]]
        .map(([n, k]) => `<div class="fp-stat"><span>${n}</span><i>${[1, 2, 3, 4, 5].map(v => `<b class="${v <= l.stats[k] ? "on" : ""}"></b>`).join("")}</i></div>`).join("");
      lado.querySelector(".fp-estado").textContent = sel.pronto[j] ? "Pronto!" : "Escolhendo...";
      lado.querySelector(".fp-confirmar").innerHTML = sel.pronto[j]
        ? '<i class="fas fa-rotate-left"></i> Trocar' : '<i class="fas fa-check"></i> Confirmar';
    });
  }

  function moverCursor(j, d) {
    if (sel.pronto[j]) return;
    sel.cursor[j] = (sel.cursor[j] + d + L.length) % L.length;
    som.menu(); atualizarSelecao();
  }
  function confirmar(j) {
    if (sel.pronto[j]) return;
    sel.pronto[j] = true; sel.ordem.push(j); som.confirma(); atualizarSelecao();
    if (sel.pronto[0] && sel.pronto[1]) sel.inicio = relogio + .8;   // vai para o cenário logo depois
  }
  function cancelar(j) {
    if (sel.pronto[j]) {
      sel.pronto[j] = false; sel.ordem = sel.ordem.filter(x => x !== j); sel.inicio = 0;
      som.menu(); atualizarSelecao();
    } else if (!sel.pronto[0] && !sel.pronto[1]) irInicio();
  }
  // quem fica com a cor alternativa se os dois pegarem o mesmo lutador:
  // quem confirmou por segundo; se só um confirmou, o outro; se ninguém confirmou ainda, o P2
  function quemEspelha() {
    const o = sel.ordem;
    return o.length >= 2 ? o[1] : o.length === 1 ? 1 - o[0] : 1;
  }

  // ---------- escolha de cenário: cada um vota, o jogo sorteia entre os dois votos ----------
  const ALEATORIO = CENARIOS.length;                  // o último cartão é "Aleatório"
  const COLUNAS_CEN = 4;
  const voto = { cursor: [0, 0], pronto: [false, false], sorteio: null };
  const nomeVoto = i => i === ALEATORIO ? "Aleatório" : CENARIOS[i].nome;

  function irCenario() {
    tela = "cenario"; pausado = false; partida = null;
    voto.pronto = [false, false]; voto.sorteio = null;
    mostrar("fpCenario");
    atualizarCenarios();
  }

  function montarCenarios() {
    const caixa = $("fpCens");
    caixa.innerHTML = "";
    for (let i = 0; i <= ALEATORIO; i++) {
      const c = document.createElement("div");
      c.className = "fp-cen" + (i === ALEATORIO ? " alea" : "");
      c.innerHTML = `<span class="fp-marca m1">P1</span><span class="fp-marca m2">P2</span>
        <canvas width="256" height="144"></canvas><strong translate="no">${nomeVoto(i)}</strong>`;
      if (i < ALEATORIO) miniatura(c.querySelector("canvas"), i);
      c.addEventListener("click", () => {
        som.destravar();
        if (voto.sorteio) return;
        const j = !voto.pronto[0] ? 0 : !voto.pronto[1] ? 1 : -1;
        if (j < 0) return;
        voto.cursor[j] = i; previaCenario(i); som.menu(); atualizarCenarios();
      });
      caixa.appendChild(c);
    }
  }
  // miniatura: um pedaço do meio da imagem, só escalado no canvas do cartão
  function miniatura(cv, i, alfa = 1) {
    const c = cv.getContext("2d"), img = fundos[CENARIOS[i].id], k = CENARIOS[i];
    c.imageSmoothingEnabled = false;
    c.fillStyle = "#140f1e"; c.fillRect(0, 0, cv.width, cv.height);
    if (!img) return;
    const sh = k.altura, sw = sh * cv.width / cv.height;
    c.globalAlpha = alfa;
    c.drawImage(img, (k.largura - sw) / 2, 0, sw, sh, 0, 0, cv.width, cv.height);
    c.globalAlpha = 1;
  }
  // cartão "Aleatório": passa pelos cenários, escurecido, com um "?" por cima
  function desenharAleatorio(t) {
    const cv = document.querySelector(".fp-cen.alea canvas");
    if (!cv) return;
    miniatura(cv, Math.floor(t * 2.5) % CENARIOS.length, .35);
    const c = cv.getContext("2d");
    c.font = "64px 'Press Start 2P', monospace"; c.textAlign = "center"; c.textBaseline = "middle";
    c.fillStyle = "#8a2b1d"; c.fillText("?", cv.width / 2 + 5, cv.height / 2 + 9);
    c.fillStyle = "#ffd34d"; c.fillText("?", cv.width / 2, cv.height / 2 + 4);
  }
  // o fundo do palco mostra o cenário que está sendo escolhido
  function previaCenario(i) { if (i !== ALEATORIO && i !== cenAtual) usarCenario(i); }

  function atualizarCenarios() {
    const s = voto.sorteio;
    document.querySelectorAll(".fp-cen").forEach((c, i) => {
      c.classList.toggle("c1", voto.cursor[0] === i);
      c.classList.toggle("c2", voto.cursor[1] === i);
      c.classList.toggle("sorteando", !!s && s.atual === i);
      c.classList.toggle("escolhido", !!s && !!s.fim && s.final === i);
    });
    [0, 1].forEach(j => {
      const v = voto.cursor[j], caixa = $("fpVoto" + j);
      caixa.classList.toggle("pronto", voto.pronto[j]);
      caixa.querySelector(".fp-voto-nome").textContent =
        s && v === ALEATORIO ? `Aleatório: ${CENARIOS[s.opcoes[j]].nome}` : nomeVoto(v);
      caixa.querySelector(".fp-estado").textContent = voto.pronto[j] ? "Votou!" : "Escolhendo...";
      const b = caixa.querySelector(".fp-votar");
      b.disabled = !!s;
      b.innerHTML = voto.pronto[j] ? '<i class="fas fa-rotate-left"></i> Trocar' : '<i class="fas fa-check"></i> Votar';
    });
    $("fpSorteio").innerHTML = !s ? "" : s.fim
      ? `<span>Cenário</span><strong translate="no">${CENARIOS[s.final].nome}</strong>`
      : `<span>Sorteando...</span>`;
  }

  function moverVoto(j, d) {
    if (voto.pronto[j] || voto.sorteio) return;
    const n = ALEATORIO + 1;
    voto.cursor[j] = (voto.cursor[j] + d + n) % n;
    previaCenario(voto.cursor[j]); som.menu(); atualizarCenarios();
  }
  function votar(j) {
    if (voto.pronto[j] || voto.sorteio) return;
    voto.pronto[j] = true; som.confirma(); atualizarCenarios();
    if (voto.pronto[0] && voto.pronto[1]) comecarSorteio();
  }
  function desvotar(j) {
    if (voto.sorteio) return;
    if (voto.pronto[j]) { voto.pronto[j] = false; som.menu(); atualizarCenarios(); }
    else if (!voto.pronto[0] && !voto.pronto[1]) irSelecao();
  }

  // "Aleatório" vira um cenário qualquer; depois sorteia entre os dois votos.
  // A roleta passa pelos candidatos, cada vez mais devagar, e para no sorteado.
  function comecarSorteio() {
    const resolver = v => v === ALEATORIO ? Math.random() * ALEATORIO | 0 : v;
    const opcoes = [resolver(voto.cursor[0]), resolver(voto.cursor[1])];
    const final = opcoes[Math.random() * 2 | 0];
    const outro = opcoes[0] === final ? opcoes[1] : opcoes[0];
    const passos = [];
    if (outro !== final) for (let k = 9; k >= 0; k--) passos.push(k % 2 ? outro : final);   // termina no final
    else passos.push(final);
    voto.sorteio = { opcoes, final, passos, i: 0, atual: -1, prox: relogio + .3, fim: 0 };
    atualizarCenarios();
  }
  function atualizarSorteio() {
    const s = voto.sorteio;
    if (!s) return;
    if (s.fim) {
      if (relogio >= s.fim) {
        voto.sorteio = null;
        comecarPartida([...sel.cursor], { cenario: s.final, espelho: quemEspelha() });
      }
      return;
    }
    if (relogio < s.prox) return;
    s.atual = s.passos[s.i++];
    previaCenario(s.atual);
    if (s.i >= s.passos.length) { s.fim = relogio + 1.2; som.confirma(); }
    else { s.prox = relogio + .06 * Math.pow(1.18, s.i); som.menu(); }
    atualizarCenarios();
  }

  function teclaTela(e) {
    const c = e.code;
    if ($("fpControles").classList.contains("visivel")) { if (c === "Escape") fecharControles(); return; }
    if (tela === "inicio") {
      if (c === "Enter" || c === "NumpadEnter" || c === "Space") { som.confirma(); irSelecao(); }
    } else if (tela === "selecao") {
      if (c === "KeyA") moverCursor(0, -1);
      else if (c === "KeyD") moverCursor(0, 1);
      else if (c === "KeyW" || c === "KeyS") moverCursor(0, COLUNAS);
      else if (c === "KeyF") confirmar(0);
      else if (c === "KeyG") cancelar(0);
      else if (c === "ArrowLeft") moverCursor(1, -1);
      else if (c === "ArrowRight") moverCursor(1, 1);
      else if (c === "ArrowUp" || c === "ArrowDown") moverCursor(1, COLUNAS);
      else if (CONTROLES[1].rapido.includes(c) || c === "Enter" || c === "NumpadEnter") confirmar(1);
      else if (CONTROLES[1].forte.includes(c)) cancelar(1);
      else if (c === "Escape") irInicio();
    } else if (tela === "cenario") {
      if (c === "KeyA") moverVoto(0, -1);
      else if (c === "KeyD") moverVoto(0, 1);
      else if (c === "KeyW" || c === "KeyS") moverVoto(0, COLUNAS_CEN);
      else if (c === "KeyF") votar(0);
      else if (c === "KeyG") desvotar(0);
      else if (c === "ArrowLeft") moverVoto(1, -1);
      else if (c === "ArrowRight") moverVoto(1, 1);
      else if (c === "ArrowUp" || c === "ArrowDown") moverVoto(1, COLUNAS_CEN);
      else if (CONTROLES[1].rapido.includes(c) || c === "Enter" || c === "NumpadEnter") votar(1);
      else if (CONTROLES[1].forte.includes(c)) desvotar(1);
      else if (c === "Escape" && !voto.sorteio) irSelecao();
    } else if (tela === "luta") {
      if (c === "Escape" || c === "KeyP") pausar(!pausado);
    } else if (tela === "fim") {
      if (c === "Enter" || c === "NumpadEnter") { som.confirma(); revanche(); }
    }
  }

  function pausar(v) {
    if (tela !== "luta") return;
    pausado = v;
    mostrar(v ? "fpPausa" : null);
  }

  // ---------- partida ----------
  let partida = null;

  function criarLutador(def, j) {
    return {
      def, j, esc: ALTURA * (def.tamanho || 1) / def.figura, vitorias: 0, energia: ENERGIA.inicio,
      trasAntes: false, trasDesde: -9, trasSolto: -9, ameacado: false,
      espelho: false, x: 0, y: 0, vx: 0, vy: 0, lado: 1, hp: VIDA, hpRastro: VIDA, rastroEspera: 0,
      estado: "parado", anim: "idle", animT: 0, golpe: null, golpeT: 0, acertou: false, lancou: false,
      noAr: false, stun: 0, flash: 0, defesaFlash: 0
    };
  }

  // op.cenario: índice do cenário (padrão: o atual); op.espelho: quem fica com a cor alternativa num espelho (padrão: P2)
  function comecarPartida(escolha, op = {}) {
    const [a, b] = escolha;
    const cenario = op.cenario != null ? op.cenario : cenAtual, espelho = op.espelho != null ? op.espelho : 1;
    usarCenario(cenario);
    partida = {
      escolha, cenario, espelho, round: 0, tempo: TEMPO_ROUND, fase: "intro", faseT: 0, vencedorRound: null, fimTipo: null,
      lutadores: [criarLutador(L[a], 0), criarLutador(L[b], 1)],
      hitstop: 0, tremor: 0, faiscas: [], projeteis: [], flutuantes: [], camX: (MUNDO - W) / 2
    };
    if (a === b) partida.lutadores[espelho].espelho = true;   // mesmo lutador dos dois lados: um ganha outra cor
    tela = "luta"; pausado = false;
    mostrar(null);
    novoRound();
    const r = $("fpPalco").getBoundingClientRect();               // só rola se o palco não couber na tela
    if (r.top < 0 || r.bottom > innerHeight) $("fpPalco").scrollIntoView({ block: "center", behavior: "smooth" });
  }

  // mesma luta de novo: mesmos lutadores, mesmo cenário, mesmas cores
  const revanche = () => comecarPartida(partida.escolha, { cenario: partida.cenario, espelho: partida.espelho });

  function novoRound() {
    const p = partida;
    p.round++; p.tempo = TEMPO_ROUND; p.fase = "intro"; p.faseT = 0; p.vencedorRound = null;
    p.projeteis = []; p.faiscas = []; p.flutuantes = [];
    const meio = MUNDO / 2;
    p.lutadores.forEach((f, j) => {
      Object.assign(f, { x: meio + (j ? 240 : -240), y: 0, vx: 0, vy: 0, lado: j ? -1 : 1, hp: VIDA, hpRastro: VIDA,
        estado: "parado", golpe: null, stun: 0, flash: 0, defesaFlash: 0, noAr: false });
      trocarAnim(f, "idle");
    });
    p.camX = meio - W / 2;
    apertos[0].length = apertos[1].length = 0;
  }

  function fimRound(tipo) {
    const p = partida;
    if (p.fase !== "luta") return;
    const [a, b] = p.lutadores;
    let v = null;
    if (tipo === "ko") v = a.hp <= 0 && b.hp <= 0 ? null : a.hp <= 0 ? b : a;
    else v = a.hp === b.hp ? null : a.hp > b.hp ? a : b;
    p.fase = tipo; p.faseT = 0; p.vencedorRound = v; p.fimTipo = tipo;
    if (v) v.vitorias++;
    if (tipo === "ko") som.ko(); else som.sino();
  }

  function depoisDoRound() {
    const p = partida;
    const campeao = p.lutadores.find(f => f.vitorias >= ROUNDS_VITORIA);
    if (!campeao) return novoRound();
    tela = "fim";
    $("fpVencedor").textContent = campeao.def.nome.toUpperCase();
    $("fpVencedor").style.color = campeao.j === 0 ? "#4ecdc4" : "#ff6b6b";
    const [a, b] = p.lutadores;
    $("fpPlacar").textContent = `${a.def.nome} ${a.vitorias} x ${b.vitorias} ${b.def.nome} (P${campeao.j + 1})`;
    mostrar("fpFim");
  }

  // ---------- animação ----------
  function trocarAnim(f, a) { if (f.anim !== a) { f.anim = a; f.animT = 0; } }

  function quadroDe(f) {
    const [n, fps] = f.def.anims[f.anim];
    if (f.estado === "ataque") return Math.min(n - 1, Math.floor(f.golpeT * f.golpe.fps));
    const i = Math.floor(f.animT * (fps || 10));
    if (f.anim === "death" || f.anim === "take-hit") return Math.min(n - 1, i);
    if (f.estado === "recuando") return n - 1 - (i % n);        // corrida de trás para frente
    return i % n;
  }

  // ---------- lutador ----------
  function iniciarGolpe(f, tipo) {
    const g = f.def.golpes[tipo];
    f.estado = "ataque"; f.golpe = g; f.golpeT = 0; f.acertou = false; f.lancou = false;
    f.tipoGolpe = tipo; f.noAr = f.y > 0;
    trocarAnim(f, g.anim);
    if (tipo === "especial") som.especial();
    else som.golpe(tipo === "forte");
  }

  function atualizarLutador(f, o, dt, controla) {
    const p = partida;
    const noChao = f.y <= 0;
    f.animT += dt;
    f.flash = Math.max(0, f.flash - dt);
    f.defesaFlash = Math.max(0, f.defesaFlash - dt);
    if (f.rastroEspera > 0) f.rastroEspera -= dt;
    else if (f.hpRastro > f.hp) f.hpRastro = Math.max(f.hp, f.hpRastro - 600 * dt);

    const viraPara = () => { if (Math.abs(o.x - f.x) > 8) f.lado = o.x > f.x ? 1 : -1; };

    if (f.estado === "morto") {
      trocarAnim(f, "death");
    } else if (f.estado === "vitoria") {
      if (noChao) { f.vx = 0; trocarAnim(f, "idle"); }
    } else if (f.estado === "atingido") {
      f.stun -= dt;
      trocarAnim(f, "take-hit");
      if (f.stun <= 0 && noChao) f.estado = "parado";
    } else if (f.estado === "ataque") {
      const g = f.golpe;
      f.golpeT += dt;
      const q = Math.floor(f.golpeT * g.fps);
      if (g.dash && q >= g.dash.de && q <= g.dash.ate) f.vx = f.lado * g.dash.vel;
      else if (noChao) f.vx *= Math.exp(-14 * dt);
      if (g.ativos.includes(q) && !f.acertou) tentarAcerto(f, o, q);
      if (g.projetil && q >= g.projetil.quadro && !f.lancou && !f.acertou) lancar(f);
      if (q >= f.def.anims[g.anim][0]) { f.estado = noChao ? "parado" : "pulo"; f.golpe = null; }
    }

    // segurar para trás: guarda quando começou (para o parry).
    // Quem fica batendo na tecla não ganha parry: precisa ter soltado há pelo menos SOLTO_PARRY.
    const trasAgora = controla && seg(f.j, f.lado > 0 ? "esq" : "dir");
    if (trasAgora && !f.trasAntes) f.trasDesde = relogio - f.trasSolto >= SOLTO_PARRY ? relogio : -9;
    if (!trasAgora && f.trasAntes) f.trasSolto = relogio;
    f.trasAntes = trasAgora;
    f.ameacado = o.estado === "ataque" || partida.projeteis.some(pr => pr.dono === o);

    if (["parado", "andando", "recuando", "pulo"].includes(f.estado)) {
      if (noChao) viraPara();
      const acao = controla ? pegar(f.j) : null;
      const frente = controla && seg(f.j, f.lado > 0 ? "dir" : "esq");
      const tras = controla && seg(f.j, f.lado > 0 ? "esq" : "dir");
      if (acao === "especial" && noChao && f.energia >= CUSTO_ESPECIAL) {
        f.energia -= CUSTO_ESPECIAL; iniciarGolpe(f, "especial");
      } else if (acao === "forte" || acao === "rapido") {
        iniciarGolpe(f, acao);
      } else if (noChao) {
        if (controla && seg(f.j, "cima")) {
          f.vy = PULO; f.y = .01; f.estado = "pulo";
          f.vx = frente && !tras ? f.lado * f.def.velocidade : tras && !frente ? -f.lado * f.def.velocidade * .85 : 0;
        } else if (tras && !frente) { f.estado = "recuando"; f.vx = -f.lado * f.def.velocidade * .7; }
        else if (frente && !tras) { f.estado = "andando"; f.vx = f.lado * f.def.velocidade; }
        else { f.estado = "parado"; f.vx = 0; }
      }
    }

    // física
    f.x += f.vx * dt;
    if (f.y > 0 || f.vy > 0) {
      f.vy -= GRAVIDADE * dt; f.y += f.vy * dt;
      if (f.y <= 0) {
        f.y = 0; f.vy = 0;
        if (f.estado === "pulo") f.estado = "parado";
        if (f.estado === "ataque" && f.noAr) { f.estado = "parado"; f.golpe = null; }
        if (f.estado !== "ataque" && f.estado !== "atingido" && f.estado !== "morto") f.vx = 0;
      }
    } else if (f.estado === "atingido" || f.estado === "morto") {
      f.vx *= Math.exp(-6 * dt);
    }

    // animação conforme o estado
    if (f.estado === "parado") trocarAnim(f, "idle");
    else if (f.estado === "andando" || f.estado === "recuando") trocarAnim(f, "run");
    else if (f.estado === "pulo") trocarAnim(f, f.vy > 0 ? "jump" : "fall");
  }

  function tentarAcerto(f, o, q) {
    if (o.estado === "morto") return;
    const g = caixaGolpe(f, q), c = caixaCorpo(o);
    if (!cruza(g, c)) return;
    f.acertou = true;
    partida.projeteis.forEach(pr => { if (pr.dono === f && pr.golpe === f.golpe) pr.fim = true; });
    const px = (Math.max(g.x1, c.x1) + Math.min(g.x2, c.x2)) / 2;   // ponto de contato
    const py = CHAO - (Math.max(g.y1, c.y1) + Math.min(g.y2, c.y2)) / 2;
    aplicarGolpe(f, o, f.golpe, f.tipoGolpe, px, py);
  }

  function lancar(f) {
    f.lancou = true;
    const pr = f.def.projetil;
    const saida = f.golpe.projetil.saida ? f.golpe.projetil.saida * f.esc : 60;   // de onde ele sai, à frente
    partida.projeteis.push({ dono: f, x: f.x + f.lado * saida, y: f.y + ALTURA * .52, vx: f.lado * f.golpe.projetil.vel,
      lado: f.lado, golpe: f.golpe, t: 0, pr });
    som.lanca();
  }

  function aplicarGolpe(a, o, g, tipo, px, py, projetil = false) {
    const p = partida;
    if (p.fase !== "luta") return;                             // o round já acabou
    const dir = a.x <= o.x ? 1 : -1;                         // para onde o alvo é empurrado
    const defendendo = o.estado === "recuando" && o.y <= 0 && o.lado === -dir;
    const topoTexto = CHAO - o.y - ALTURA * (o.def.tamanho || 1) - 30;
    let dano = g.dano * a.def.forca;
    if (defendendo && relogio - o.trasDesde <= (projetil ? JANELA_PARRY.projetil : JANELA_PARRY.golpe)) {
      // parry: defendeu no instante do golpe → nenhum dano, e quem atacou de perto fica atordoado
      o.defesaFlash = .35; o.vx = 0; o.trasDesde = -9;
      o.energia = Math.min(100, o.energia + ENERGIA.parry);
      if (a.estado === "ataque" && Math.abs(a.x - o.x) < 600) {
        a.estado = "atingido"; a.golpe = null; a.stun = .45; a.anim = "take-hit"; a.animT = 0; a.vx = -dir * 260;
      }
      p.hitstop = .16; p.tremor = 6;
      som.parry();
      faisca(px, py, "#ffd34d", 18);
      p.flutuantes.push(flutuante(tx("parry"), o.x, topoTexto, "#ffd34d", 30));
      return;
    }
    if (defendendo) {
      // defesa: passa parte do dano (o especial quebra boa parte da guarda)
      dano *= tipo === "especial" ? DEFESA.especial : DEFESA.normal;
      o.hp = Math.max(tipo === "especial" ? 0 : 1, o.hp - dano); o.rastroEspera = .45;
      o.vx = dir * (tipo === "especial" ? 520 : 320); o.defesaFlash = .3;
      o.energia = Math.min(100, o.energia + ENERGIA.defender);
      p.hitstop = .06;
      som.defesa();
      faisca(px, py, "#9fe8ff", 10);
      p.flutuantes.push(flutuante(tx("defesa"), o.x, topoTexto, "#9fe8ff", 24));
      if (o.hp > 0) return;
    }
    o.hp = Math.max(0, o.hp - (defendendo ? 0 : dano)); o.rastroEspera = .45;
    o.estado = "atingido"; o.golpe = null; o.stun = g.stun; o.flash = .12; o.anim = "take-hit"; o.animT = 0;
    o.vx = dir * g.kb; if (o.y > 0 || g.kb > 500) o.vy = 380;
    a.energia = Math.min(100, a.energia + (tipo === "forte" ? ENERGIA.acertoForte : ENERGIA.acertoRapido));
    o.energia = Math.min(100, o.energia + ENERGIA.apanhar);
    p.hitstop = tipo === "rapido" ? .07 : .12;
    p.tremor = tipo === "rapido" ? 5 : tipo === "forte" ? 10 : 16;
    som.acerto(tipo !== "rapido");
    faisca(px, py, tipo === "especial" ? a.def.cor : "#fff3b0", tipo === "rapido" ? 12 : 20);
    if (o.hp <= 0) {
      o.estado = "morto"; o.vy = 420; o.vx = dir * 520;
      p.hitstop = .25; p.tremor = 22;
      fimRound("ko");
    }
  }

  // ---------- efeitos ----------
  function faisca(x, y, cor, n) {
    const p = partida;
    p.faiscas.push({ tipo: "anel", x, y, t: 0, dur: .25, cor });
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2, v = 250 + Math.random() * 550;
      p.faiscas.push({ tipo: "ponto", x, y, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, t: 0, dur: .25 + Math.random() * .25, cor });
    }
  }
  function flutuante(txt, x, y, cor, tam) { return { txt, x, y, cor, tam, t: 0 }; }

  // ---------- atualização ----------
  function atualizarPartida(dt) {
    const p = partida;
    p.tremor = Math.max(0, p.tremor - dt * 60);
    if (p.hitstop > 0) { p.hitstop -= dt; return; }
    if (p.fase === "ko" && p.faseT < 1.2) dt *= .4;          // câmera lenta no nocaute
    p.faseT += dt;

    if (p.fase === "intro" && p.faseT >= 2) { p.fase = "luta"; p.faseT = 0; apertos[0].length = apertos[1].length = 0; }
    if (p.fase === "luta") { p.tempo -= dt; if (p.tempo <= 0) { p.tempo = 0; fimRound("tempo"); } }
    if ((p.fase === "ko" || p.fase === "tempo") && p.faseT > 1.4 && p.vencedorRound && p.vencedorRound.estado !== "morto" && p.vencedorRound.y <= 0)
      { p.vencedorRound.estado = "vitoria"; p.vencedorRound.golpe = null; }
    if ((p.fase === "ko" || p.fase === "tempo") && p.faseT > 3.0) return depoisDoRound();

    const controla = p.fase === "luta";
    const [a, b] = p.lutadores;
    atualizarLutador(a, b, dt, controla);
    atualizarLutador(b, a, dt, controla);

    // projéteis
    for (const pr of p.projeteis) {
      pr.t += dt; pr.x += pr.vx * dt;
      const o = pr.dono === a ? b : a;
      const cc = caixaCorpo(o), ponta = pr.x + pr.lado * (pr.pr.img ? pr.pr.ponta * pr.dono.esc : pr.pr.raio);
      if (!pr.fim && o.estado !== "morto" && ponta > cc.x1 && ponta < cc.x2 && pr.y > cc.y1 && pr.y < cc.y2) {
        pr.fim = true; if (pr.dono.golpe === pr.golpe) pr.dono.acertou = true;
        aplicarGolpe(pr.dono, o, pr.golpe, "especial", pr.x, CHAO - pr.y, true);
      }
      if (pr.x < p.camX - 300 || pr.x > p.camX + W + 300) pr.fim = true;
    }
    p.projeteis = p.projeteis.filter(pr => !pr.fim);

    // um não atravessa o outro no chão
    const dx = b.x - a.x, min = (meiaLargura(a) + meiaLargura(b)) * .75;
    if (Math.abs(dx) < min && a.y < 120 && b.y < 120 && a.estado !== "morto" && b.estado !== "morto") {
      const s = dx === 0 ? (a.lado > 0 ? 1 : -1) : Math.sign(dx), emp = (min - Math.abs(dx)) / 2;
      a.x -= s * emp; b.x += s * emp;
    }

    // câmera no meio dos dois; ninguém sai do quadro
    const alvo = Math.max(0, Math.min(MUNDO - W, (a.x + b.x) / 2 - W / 2));
    p.camX += (alvo - p.camX) * Math.min(1, dt * 8);
    for (const f of p.lutadores) f.x = Math.max(Math.max(50, p.camX + 50), Math.min(Math.min(MUNDO - 50, p.camX + W - 50), f.x));

    for (const fx of p.faiscas) { fx.t += dt; if (fx.tipo === "ponto") { fx.x += fx.vx * dt; fx.y += fx.vy * dt; fx.vy += 900 * dt; } }
    p.faiscas = p.faiscas.filter(fx => fx.t < fx.dur);
    for (const fl of p.flutuantes) fl.t += dt;
    p.flutuantes = p.flutuantes.filter(fl => fl.t < .9);
  }

  // ---------- cenário vivo (imagem + animações de cenarios.js) ----------
  function desenharCenario(camX, t, dt) {
    const img = fundos[cen.id];
    if (img) ctx.drawImage(img, -camX, fundoY, MUNDO, cen.altura * fundoEsc);
    if (cen.fundo) {                                  // animações em px da imagem
      ctx.save(); ctx.translate(-camX, fundoY); ctx.scale(fundoEsc, fundoEsc);
      cen.fundo(ctx, t, dt);
      ctx.restore();
    }
  }
  function desenharFrente(dt) { if (cen.frente) cen.frente(ctx, dt); }

  // ---------- desenho de lutadores ----------
  function desenharSprite(c, def, anim, q, cx, pesY, esc, lado, op = {}) {
    const img = imgs[def.id][anim];
    if (!img) return;
    const tw = def.quadro, th = def.quadroAltura || tw, dw = tw * esc, dh = th * esc;
    c.save();
    c.translate(cx, pesY - def.pe * esc);
    c.scale(lado, 1);
    if (op.brilho) { c.shadowColor = op.brilho; c.shadowBlur = 24; }
    const filtros = [];
    if (op.espelho) filtros.push("hue-rotate(150deg) saturate(1.3)");
    if (op.flash) filtros.push("brightness(0) invert(1)");
    if (filtros.length) c.filter = filtros.join(" ");
    c.drawImage(img, q * tw, 0, tw, th, -dw / 2, 0, dw, dh);
    c.restore();
  }

  function desenharLutador(f, camX) {
    const sx = f.x - camX;
    ctx.fillStyle = `rgba(0,0,0,${.35 - Math.min(.2, f.y / 1500)})`;                    // sombra
    ctx.beginPath(); ctx.ellipse(sx, CHAO + 4, Math.max(40, meiaLargura(f) * .9) - Math.min(30, f.y / 8), 12, 0, 0, Math.PI * 2); ctx.fill();
    const especial = f.estado === "ataque" && f.tipoGolpe === "especial";
    desenharSprite(ctx, f.def, f.anim, quadroDe(f), sx, CHAO - f.y, f.esc, f.lado,
      { flash: f.flash > 0, brilho: especial ? f.def.cor : null, espelho: f.espelho });
    if (window.FP_DEBUG) {                     // FP_DEBUG = true no console mostra as caixas de acerto
      const c = caixaCorpo(f);
      ctx.strokeStyle = "#0f0"; ctx.lineWidth = 2;
      ctx.strokeRect(c.x1 - camX, CHAO - c.y2, c.x2 - c.x1, c.y2 - c.y1);
      if (f.estado === "ataque") {
        const g = caixaGolpe(f, quadroDe(f));
        ctx.strokeStyle = f.golpe.ativos.includes(quadroDe(f)) ? "#f00" : "rgba(255,0,0,.35)";
        ctx.strokeRect(g.x1 - camX, CHAO - g.y2, g.x2 - g.x1, g.y2 - g.y1);
      }
    }
    if ((f.estado === "recuando" && f.ameacado) || f.defesaFlash > 0) {              // escudo
      const forte = f.defesaFlash > 0, cx = sx + f.lado * 20, cy = CHAO - f.y - 135 * (f.def.tamanho || 1);
      ctx.save(); ctx.globalCompositeOperation = "lighter";
      const a0 = f.lado > 0 ? -Math.PI * .28 : Math.PI * .72, a1 = a0 + Math.PI * .56;
      ctx.strokeStyle = `rgba(120,220,255,${forte ? .9 : .35})`; ctx.lineWidth = forte ? 7 : 4;
      const raio = 125 * (f.def.tamanho || 1);
      ctx.beginPath(); ctx.arc(cx, cy, raio, a0, a1); ctx.stroke();
      ctx.strokeStyle = `rgba(200,245,255,${forte ? .6 : .2})`; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy, raio - 13, a0 + .05, a1 - .05); ctx.stroke();
      ctx.restore();
    }
  }

  function desenharProjetil(pr, camX) {
    if (!pr.pr.img) return desenharOrbe(pr, camX);
    const img = imgs[pr.dono.def.id].projetil;
    if (!img) return;
    const { largura, altura, quadros } = pr.pr, escala = pr.dono.esc, q = Math.floor(pr.t * 14) % quadros;
    ctx.save();
    ctx.translate(pr.x - camX, CHAO - pr.y); ctx.scale(pr.lado, 1);
    ctx.shadowColor = pr.dono.def.cor; ctx.shadowBlur = 16;
    ctx.drawImage(img, q * largura, 0, largura, altura, -largura * escala / 2, -altura * escala / 2, largura * escala, altura * escala);
    ctx.restore();
  }

  // orbe sombrio do mago: desenhado no código (o pacote não traz projétil)
  function desenharOrbe(pr, camX) {
    const x = pr.x - camX, y = CHAO - pr.y, r = pr.pr.raio, t = pr.t;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let k = 4; k >= 1; k--) {                                   // rastro
      const rx = x - pr.lado * k * r * .55, rr = r * (1 - k * .16);
      const g = ctx.createRadialGradient(rx, y, 0, rx, y, rr);
      g.addColorStop(0, `rgba(170,60,255,${.35 - k * .06})`); g.addColorStop(1, "rgba(80,0,140,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(rx, y + Math.sin(t * 20 + k) * 4, rr, 0, Math.PI * 2); ctx.fill();
    }
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 1.5);
    g.addColorStop(0, "rgba(255,170,255,.95)"); g.addColorStop(.35, "rgba(170,60,255,.8)"); g.addColorStop(1, "rgba(60,0,110,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.fillStyle = "#2a0838"; ctx.beginPath(); ctx.arc(x, y, r * .62, 0, Math.PI * 2); ctx.fill();    // núcleo escuro
    ctx.fillStyle = "#ff3355";                                                                      // olhos
    const pisca = Math.sin(t * 9) > -.8 ? r * .14 : 2, olho = r * .2;           // olhos proporcionais ao orbe
    ctx.fillRect(x + pr.lado * r * .08, y - r * .2, olho * pr.lado, pisca);
    ctx.fillRect(x + pr.lado * r * .38, y - r * .2, olho * pr.lado, pisca);
  }

  // ---------- HUD ----------
  function texto(t, x, y, tam, cor, al = "left", contorno = 6) {
    ctx.font = `${tam}px 'Press Start 2P', monospace`;
    ctx.textAlign = al; ctx.textBaseline = "alphabetic"; ctx.lineJoin = "round";
    ctx.lineWidth = contorno; ctx.strokeStyle = "#000"; ctx.strokeText(t, x, y);
    ctx.fillStyle = cor; ctx.fillText(t, x, y);
  }

  function barraVida(f, x0, larg, dir) {
    ctx.fillStyle = "rgba(0,0,0,.6)"; ctx.fillRect(x0 - 4, 24, larg + 8, 34);
    ctx.fillStyle = "#3a1218"; ctx.fillRect(x0, 28, larg, 26);
    const r = larg * f.hpRastro / VIDA, v = larg * f.hp / VIDA;
    ctx.fillStyle = "#e8402f"; ctx.fillRect(dir > 0 ? x0 : x0 + larg - r, 28, r, 26);
    const g = ctx.createLinearGradient(0, 28, 0, 54);
    const baixa = f.hp < VIDA * .25;
    g.addColorStop(0, baixa ? "#ffb070" : "#ffe27a"); g.addColorStop(1, baixa ? "#e05a20" : "#f0a020");
    ctx.fillStyle = g; ctx.fillRect(dir > 0 ? x0 : x0 + larg - v, 28, v, 26);
    ctx.fillStyle = "rgba(255,255,255,.35)"; ctx.fillRect(dir > 0 ? x0 : x0 + larg - v, 28, v, 5);
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.strokeRect(x0, 28, larg, 26);
  }

  function barraEnergia(f, x0, dir, t) {
    const larg = 220, cheio = f.energia >= CUSTO_ESPECIAL;
    const xi = dir > 0 ? x0 : x0 - larg;
    ctx.fillStyle = "rgba(0,0,0,.6)"; ctx.fillRect(xi - 3, 99, larg + 6, 16);
    const w = larg * f.energia / 100;
    ctx.fillStyle = cheio ? `hsl(${190 + Math.sin(t * 8) * 15},90%,60%)` : "#3d7fa8";
    ctx.fillRect(dir > 0 ? xi : xi + larg - w, 102, w, 10);
    ctx.fillStyle = "#000"; ctx.fillRect(xi + larg / 2 - 1, 100, 2, 14);              // marca de meia barra
    ctx.strokeStyle = "rgba(255,255,255,.7)"; ctx.lineWidth = 1.5; ctx.strokeRect(xi, 102, larg, 10);
  }

  function desenharHud(t) {
    const p = partida, [a, b] = p.lutadores;
    barraVida(a, 60, 500, 1); barraVida(b, 720, 500, -1);
    texto(a.def.nome.toUpperCase(), 62, 88, 18, "#4ecdc4", "left", 5);
    texto(b.def.nome.toUpperCase(), 1218, 88, 18, "#ff6b6b", "right", 5);
    barraEnergia(a, 62, 1, t); barraEnergia(b, 1218, -1, t);
    ctx.fillStyle = "rgba(0,0,0,.65)"; ctx.fillRect(594, 16, 92, 60);
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.strokeRect(594, 16, 92, 60);
    const seg = Math.ceil(p.tempo);
    texto(String(seg).padStart(2, "0"), 640, 62, 30, seg <= 10 && p.fase === "luta" && Math.floor(t * 4) % 2 ? "#ff6b6b" : "#fff", "center");
    for (let k = 0; k < ROUNDS_VITORIA; k++) {
      bolinha(548 - k * 24, 76, a.vitorias > k);
      bolinha(732 + k * 24, 76, b.vitorias > k);
    }
  }
  function bolinha(x, y, cheia) {
    ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI * 2);
    ctx.fillStyle = cheia ? "#ffd34d" : "rgba(0,0,0,.6)"; ctx.fill();
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.stroke();
  }

  function anuncio(t, cor, k) {                                                        // texto grande no centro
    const e = Math.min(1, k * 6), tam = 64 * (1.6 - .6 * e);
    ctx.save(); ctx.globalAlpha = Math.min(1, k * 8);
    texto(t, W / 2, H / 2 - 20, tam, cor, "center", 10);
    ctx.restore();
  }

  function desenharAnuncios() {
    const p = partida;
    if (p.fase === "intro") {
      const ultimo = p.lutadores.every(f => f.vitorias === ROUNDS_VITORIA - 1);
      if (p.faseT < 1.2) anuncio(ultimo ? tx("final") : `${tx("round")} ${p.round}`, "#fff", p.faseT);
      else anuncio(tx("lute"), "#ffd34d", p.faseT - 1.2);
    } else if (p.fase === "ko" || p.fase === "tempo") {
      if (p.faseT < 1.6) anuncio(p.fase === "ko" ? tx("ko") : tx("tempo"), p.fase === "ko" ? "#ff4d4d" : "#ffd34d", p.faseT);
      else {
        const v = p.vencedorRound;
        anuncio(v ? `${v.def.nome.toUpperCase()} ${tx("vence")}` : tx("empate"), v ? (v.j ? "#ff6b6b" : "#4ecdc4") : "#fff", p.faseT - 1.6);
      }
    }
  }

  function desenharEfeitos(camX) {
    const p = partida;
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    for (const fx of p.faiscas) {
      const k = fx.t / fx.dur;
      if (fx.tipo === "anel") {
        ctx.strokeStyle = fx.cor; ctx.globalAlpha = 1 - k; ctx.lineWidth = 6 * (1 - k) + 1;
        ctx.beginPath(); ctx.arc(fx.x - camX, fx.y, 20 + 70 * k, 0, Math.PI * 2); ctx.stroke();
      } else {
        ctx.fillStyle = fx.cor; ctx.globalAlpha = 1 - k;
        ctx.fillRect(fx.x - camX - 3, fx.y - 3, 6, 6);
      }
    }
    ctx.restore();
    for (const fl of p.flutuantes) {
      ctx.save(); ctx.globalAlpha = 1 - fl.t / .9;
      texto(fl.txt, fl.x - camX, fl.y - fl.t * 40, fl.tam, fl.cor, "center", 5);
      ctx.restore();
    }
  }

  // ---------- quadro a quadro ----------
  let tempo = 0, antes = 0;
  function quadro(agora) {
    const dt = Math.min(.05, (agora - antes) / 1000 || 0);
    antes = agora; relogio += dt; tempo += dt;

    if (tela === "luta" && !pausado) atualizarPartida(dt);
    if (tela === "selecao" && sel.inicio && relogio >= sel.inicio) { sel.inicio = 0; irCenario(); }
    if (tela === "cenario") atualizarSorteio();

    const p = partida;
    const camX = p ? p.camX : (MUNDO - W) / 2 + Math.sin(tempo * .12) * (MUNDO - W) / 2 * .85;
    const tremor = p && p.tremor > 0 && !pausado ? p.tremor : 0;
    ctx.save();
    if (tremor) ctx.translate((Math.random() - .5) * tremor, (Math.random() - .5) * tremor);
    desenharCenario(camX, tempo, pausado ? 0 : dt);
    if (p) {
      const ordem = [...p.lutadores].sort((f, g) => (f.estado === "ataque") - (g.estado === "ataque"));
      ordem.forEach(f => desenharLutador(f, camX));
      p.projeteis.forEach(pr => desenharProjetil(pr, camX));
      desenharEfeitos(camX);
    }
    desenharFrente(pausado ? 0 : dt);
    ctx.restore();
    if (p) { desenharHud(tempo); if (tela === "luta") desenharAnuncios(); }

    if (tela === "selecao") desenharSelecao(tempo);
    if (tela === "cenario") desenharAleatorio(tempo);
    requestAnimationFrame(quadro);
  }

  // retratos animados da seleção
  function retrato(cv, l, t, lado, espelho) {
    const c = cv.getContext("2d");
    c.imageSmoothingEnabled = false;
    c.clearRect(0, 0, cv.width, cv.height);
    const [n, fps] = l.anims.idle, esc = cv.height * .62 * (l.tamanho || 1) / l.figura;
    desenharSprite(c, l, "idle", Math.floor(t * fps) % n, cv.width / 2, cv.height * .9, esc, lado, { espelho });
  }
  function desenharSelecao(t) {
    document.querySelectorAll(".fp-card canvas").forEach((cv, i) => retrato(cv, L[i], t, 1, false));
    const espelho = sel.cursor[0] === sel.cursor[1] ? quemEspelha() : -1;
    [0, 1].forEach(j => retrato($("fpLado" + j).querySelector("canvas"), L[sel.cursor[j]], t, j ? -1 : 1, j === espelho));
  }

  // painel "Controles": teclas e regras; durante a partida mostra também os golpes dos dois lutadores
  let voltarDosControles = null;
  function abrirControles() {
    if (tela === "carregando") return;
    if (tela === "luta" && !pausado) pausar(true);
    voltarDosControles = TELAS.find(t => $(t).classList.contains("visivel")) || null;
    [0, 1].forEach(j => {
      const f = tela === "luta" && partida ? partida.lutadores[j] : null;
      $("fpCtrlNome" + j).textContent = f ? f.def.nome : "";
      $("fpCtrlGolpes" + j).innerHTML = f ? `
        <span><b>Rápido:</b> ${f.def.golpesDesc.rapido}</span>
        <span><b>Forte:</b> ${f.def.golpesDesc.forte}</span>
        <span><b>Especial:</b> ${f.def.golpesDesc.especial}</span>` : "";
    });
    mostrar("fpControles");
  }
  function fecharControles() { mostrar(voltarDosControles); }

  // ---------- botões ----------
  $("fpJogar").addEventListener("click", () => { som.confirma(); irSelecao(); });
  $("fpSelVoltar").addEventListener("click", irInicio);
  document.querySelectorAll(".fp-confirmar").forEach(b => b.addEventListener("click", () => {
    const j = +b.dataset.j;
    sel.pronto[j] ? cancelar(j) : confirmar(j);
    b.blur();
  }));
  $("fpContinuar").addEventListener("click", () => pausar(false));
  $("fpVerControles").addEventListener("click", abrirControles);
  $("fpBarraControles").addEventListener("click", e => { abrirControles(); e.currentTarget.blur(); });
  $("fpControlesVoltar").addEventListener("click", fecharControles);
  $("fpPausaSair").addEventListener("click", irInicio);
  $("fpCenVoltar").addEventListener("click", () => { if (!voto.sorteio) irSelecao(); });
  document.querySelectorAll(".fp-votar").forEach(b => b.addEventListener("click", () => {
    const j = +b.dataset.j;
    voto.pronto[j] ? desvotar(j) : votar(j);
    b.blur();
  }));
  $("fpRevanche").addEventListener("click", revanche);
  $("fpTrocar").addEventListener("click", irSelecao);
  $("fpMenu").addEventListener("click", irInicio);
  // ---------- volume: o alto-falante abre uma barra vertical de 0 a 100 ----------
  const botaoSom = $("fpSom"), painelVol = $("fpVolume"), trilho = $("fpVolumeTrilho");
  function mostrarVolume() {
    const v = som.volume;
    botaoSom.innerHTML = `<i class="fas fa-volume-${v === 0 ? "xmark" : v < 40 ? "low" : "high"}"></i>`;
    $("fpVolumeNum").textContent = v;
    $("fpVolumeCheio").style.height = v + "%";
    $("fpVolumePino").style.bottom = v + "%";
    $("fpVolumeMudo").classList.toggle("ativo", v === 0);
    $("fpVolumeMudo").title = v === 0 ? "Ligar o som" : "Silenciar";
  }
  function abrirVolume(v) {
    painelVol.classList.toggle("visivel", v);
    botaoSom.classList.toggle("aberto", v);
  }
  botaoSom.addEventListener("click", () => { som.destravar(); abrirVolume(!painelVol.classList.contains("visivel")); botaoSom.blur(); });
  // arrastar na barra
  let arrastando = false;
  function volumeDoPonteiro(e) {
    const r = trilho.getBoundingClientRect();
    som.definirVolume((r.bottom - e.clientY) / r.height * 100);
    mostrarVolume();
  }
  painelVol.addEventListener("pointerdown", e => {
    if (e.target.closest(".fp-volume-mudo")) return;
    arrastando = true; painelVol.setPointerCapture(e.pointerId);
    volumeDoPonteiro(e); e.preventDefault();
  });
  painelVol.addEventListener("pointermove", e => { if (arrastando) volumeDoPonteiro(e); });
  const soltar = () => { if (arrastando) { arrastando = false; som.menu(); } };   // um bipe para ouvir o volume novo
  painelVol.addEventListener("pointerup", soltar);
  painelVol.addEventListener("pointercancel", soltar);
  // rodinha do mouse: de 5 em 5
  painelVol.addEventListener("wheel", e => {
    e.preventDefault();
    som.definirVolume(Math.round((som.volume + (e.deltaY < 0 ? 5 : -5)) / 5) * 5);
    mostrarVolume(); som.menu();
  }, { passive: false });
  $("fpVolumeMudo").addEventListener("click", e => { som.alternar(); mostrarVolume(); som.menu(); e.currentTarget.blur(); });
  // clicar fora fecha
  document.addEventListener("pointerdown", e => {
    if (painelVol.classList.contains("visivel") && !e.target.closest("#fpVolume, #fpSom")) abrirVolume(false);
  });
  mostrarVolume();
  // botões não ficam com foco, senão Espaço/Enter os acionaria no meio da luta
  document.querySelectorAll(".fp-palco button").forEach(b => b.addEventListener("mouseup", () => b.blur()));

  if (matchMedia("(hover: none) and (pointer: coarse)").matches) $("fpAvisoToque").classList.add("visivel");

  montarSelecao();
  carregarTudo().then(() => { montarCenarios(); irInicio(); requestAnimationFrame(t => { antes = t; quadro(t); }); });

  // para testes
  window.FinalPixel = {
    get estado() { return { tela, pausado, partida, sel, voto, cenario: cen.id, chao: CHAO, mundo: MUNDO }; },
    comecarPartida, irSelecao, irCenario, irInicio, quemEspelha
  };
})();
