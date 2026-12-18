(() => {
  const $ = (id) => document.getElementById(id);
  // Satélite + nomes (híbrido) do Google, com rótulos em português
  const TILE_URL = "https://mt{s}.google.com/vt/lyrs=y&hl=pt-BR&x={x}&y={y}&z={z}";
  const TILE_ATTR = "Mapa &copy; Google";
  const WORLD_BOUNDS = [[-85.0511, -180], [85.0511, 180]]; // limite real do mapa (Mercator)
  const MAX_POINTS = 5000;

  // Modos vêm dos arquivos da pasta modos/ (cada um faz MODOS.push({...}))
  const MODES = window.MODOS || [];
  const settings = { mode: (MODES.find((m) => m.padrao) || MODES[0]).id, rounds: 5, time: 0 };
  const mode = () => MODES.find((m) => m.id === settings.mode);
  let state = null;
  let guessMap, resultMap, finalMap, guessMarker, timerId;

  // ---------- Utilidades ----------
  const shuffle = (arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  // ---------- Locais já vistos (para não repetir entre partidas) ----------
  // Guarda, por modo, os nomes dos locais que já apareceram neste navegador.
  // Os não vistos saem primeiro; quando todos já foram vistos, começa um ciclo novo.
  const chaveVistos = (id) => "geochute.vistos." + id;
  function lerVistos(id) {
    try { return new Set(JSON.parse(localStorage.getItem(chaveVistos(id))) || []); } catch { return new Set(); }
  }
  function marcarVisto(m, loc) {
    const vistos = lerVistos(m.id);
    if (vistos.size >= m.locais.length) vistos.clear(); // viu todos: recomeça o ciclo
    vistos.add(loc[2]);
    try { localStorage.setItem(chaveVistos(m.id), JSON.stringify([...vistos])); } catch {}
  }
  // Lista embaralhada com os NÃO vistos no fim (o jogo tira do fim com pop())
  function ordenarPorVistos(m, locais = m.locais) {
    const vistos = lerVistos(m.id);
    const novos = locais.filter((l) => !vistos.has(l[2]));
    if (!novos.length) return shuffle(locais);
    return [...shuffle(locais.filter((l) => vistos.has(l[2]))), ...shuffle(novos)];
  }
  // Para o multijogador: os n próximos locais, priorizando os não vistos, já marcados como vistos
  function sortearLocais(m, n) {
    const escolhidos = ordenarPorVistos(m).reverse().slice(0, n);
    escolhidos.forEach((l) => marcarVisto(m, l));
    return escolhidos;
  }

  function haversine(lat1, lon1, lat2, lon2) {
    const R = 6371, toRad = (d) => (d * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1), dLon = toRad(lon2 - lon1);
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(a));
  }

  const pointsFor = (km, escala) => (km < 0.05 ? MAX_POINTS : Math.round(MAX_POINTS * Math.exp(-km / escala)));
  // Modos com "raioAcerto" (Capitais): clicar dentro da cidade vale o máximo;
  // fora dela, no máximo 60% e caindo com a distância. Os outros exigem o ponto exato.
  const scoreFor = (km, m) => {
    if (!m.raioAcerto) return pointsFor(km, m.escala);
    if (km <= m.raioAcerto) return MAX_POINTS;
    return Math.round(MAX_POINTS * 0.6 * Math.exp(-(km - m.raioAcerto) / m.escala));
  };
  const calcPoints = (km) => scoreFor(km, mode());
  const fmtDist = (km) => (km == null ? "—" : km < 1 ? `${Math.round(km * 1000)} m` : `${Math.round(km).toLocaleString("pt-BR")} km`);
  const fmtNum = (n) => n.toLocaleString("pt-BR");
  const fmtTime = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // Local real: pin "pirulito" (cabeça redonda num palitinho; a ponta do palito marca o local)
  const realIcon = (n) => L.divIcon({
    className: "", html: `<div class="pin-lolli"><div class="head">${n || ""}</div><div class="stick"></div></div>`,
    iconSize: [28, 46], iconAnchor: [14, 46], tooltipAnchor: [0, -40],
  });
  // Palpite: "boneco" redondo. color = "blue" (meu time) ou "red" (adversário)
  const playerIcon = (text, color = "blue") => L.divIcon({
    className: "", html: `<div class="pin-guess ${color}">${text ? esc(text) : "👤"}</div>`,
    iconSize: [28, 28], iconAnchor: [14, 14], tooltipAnchor: [0, -14],
  });
  const guessIcon = (n) => playerIcon(n, "blue");

  function makeMap(el, opts = {}) {
    // Sem repetição lateral: um único mundo, preso às bordas
    const m = L.map(el, {
      zoomControl: true, attributionControl: true, minZoom: 1,
      zoomSnap: 0.25, zoomDelta: 0.5, wheelPxPerZoomLevel: 120,
      maxBounds: WORLD_BOUNDS, maxBoundsViscosity: 1.0, ...opts,
    });
    L.tileLayer(TILE_URL, { attribution: TILE_ATTR, subdomains: "0123", maxZoom: 20, noWrap: true, bounds: WORLD_BOUNDS }).addTo(m);
    fitMinZoom(m);
    m.on("resize", () => fitMinZoom(m));
    return m;
  }

  // Zoom mínimo = o mundo preenche o painel inteiro (sem sobras nas laterais)
  function fitMinZoom(m) {
    const { x, y } = m.getSize();
    if (!x || !y) return;
    const z = Math.ceil(Math.log2(Math.max(x, y) / 256) * 4) / 4;
    m.setMinZoom(Math.max(0, z));
    if (m._loaded && m.getZoom() < z) m.setZoom(z, { animate: false });
  }

  function show(screen) {
    document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
    $(`screen-${screen}`).classList.add("active");
  }

  function animateNumber(el, to, ms = 900) {
    const start = performance.now();
    const step = (t) => {
      const p = Math.max(0, Math.min(1, (t - start) / ms)); // t pode vir antes de start
      el.textContent = fmtNum(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  const bestKey = () => `wa-best-${settings.mode}-${settings.rounds}`;
  function renderBest() {
    const best = +localStorage.getItem(bestKey()) || 0;
    $("best-score").textContent = best ? `🏆 Recorde (${mode().nome}, ${settings.rounds} rodadas): ${fmtNum(best)}` : "";
  }

  // ---------- Balão de explicação (tooltip) ----------
  // Qualquer elemento com data-dica mostra o balão: ao passar o mouse, ao focar
  // pelo teclado ou, no celular, ao tocar (some sozinho depois de alguns segundos).
  const dicaAttr = (m) => (m.regra ? ` data-dica="${esc(m.regra)}" data-dica-titulo="${esc(m.nome)}"` : "");
  const balao = document.createElement("div");
  balao.className = "dica";
  balao.setAttribute("role", "tooltip");
  document.body.appendChild(balao);
  let dicaAlvo = null, dicaTimer = null;
  function mostrarDica(el) {
    clearTimeout(dicaTimer);
    dicaAlvo = el;
    const titulo = el.dataset.dicaTitulo;
    balao.innerHTML = (titulo ? `<b>${esc(titulo)}</b>` : "") + esc(el.dataset.dica);
    balao.classList.add("show");
    const r = el.getBoundingClientRect(), b = balao.getBoundingClientRect();
    let top = r.top - b.height - 10, embaixo = false;
    if (top < 8) { top = r.bottom + 10; embaixo = true; }
    const left = Math.min(Math.max(8, r.left + r.width / 2 - b.width / 2), window.innerWidth - b.width - 8);
    balao.style.top = top + "px";
    balao.style.left = left + "px";
    balao.classList.toggle("embaixo", embaixo);
    balao.style.setProperty("--seta", `${r.left + r.width / 2 - left}px`);
  }
  function esconderDica() {
    clearTimeout(dicaTimer);
    dicaAlvo = null;
    balao.classList.remove("show");
  }
  document.addEventListener("pointerover", (e) => {
    if (e.pointerType !== "mouse") return;
    const el = e.target.closest("[data-dica]");
    if (el && el !== dicaAlvo) mostrarDica(el);
    else if (!el && dicaAlvo) esconderDica();
  });
  document.addEventListener("pointerup", (e) => {
    if (e.pointerType === "mouse") return;
    const el = e.target.closest("[data-dica]");
    if (!el) return esconderDica();
    mostrarDica(el);
    dicaTimer = setTimeout(esconderDica, 4500);
  });
  document.addEventListener("focusin", (e) => {
    const el = e.target.closest("[data-dica]");
    if (el && e.target.matches(":focus-visible")) mostrarDica(el);
  });
  document.addEventListener("focusout", esconderDica);
  document.addEventListener("scroll", esconderDica, true);

  // ---------- Botões de modo (gerados a partir da pasta modos/) ----------
  document.querySelector('.seg[data-opt="mode"]').innerHTML = MODES
    .map((m) => `<button data-val="${m.id}" class="mode-card ${m.id === settings.mode ? "on" : ""}"${dicaAttr(m)}>
      <span class="mode-ico">${m.imagem ? `<img src="${m.imagem}" alt="">` : m.icone}</span>
      <span class="mode-txt"><b>${m.nome}</b><small>${m.descricao || `${m.locais.length} locais`}</small></span>
    </button>`)
    .join("");

  // ---------- Menu ----------
  document.querySelectorAll(".seg[data-opt]").forEach((seg) => {
    seg.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      seg.querySelectorAll("button").forEach((x) => x.classList.remove("on"));
      b.classList.add("on");
      const key = seg.dataset.opt;
      settings[key] = key === "mode" ? b.dataset.val : +b.dataset.val;
      renderBest();
    });
  });

  // ---------- Fluxo do jogo ----------
  function startGame() {
    const pool = ordenarPorVistos(mode());
    state = { pool, round: 0, score: 0, history: [], current: null, guess: null };
    $("hud-timer-box").classList.toggle("hidden", !settings.time);
    $("hud-mode").textContent = mode().nome;
    $("hud-score-box").classList.remove("hidden");
    $("hud-teams-box").classList.add("hidden");
    show("game");
    ensureGuessMap();
    nextRound();
  }

  // O mapa de palpite é compartilhado com o multijogador: o clique vai para quem estiver jogando
  function ensureGuessMap() {
    if (!guessMap) {
      guessMap = makeMap("guess-map");
      guessMap.on("click", (e) => (WA.mp && WA.mp.active ? WA.mp.click(e.latlng.wrap()) : placeGuess(e.latlng)));
      // Clicar em cima de um pin (o seu ou o de um parceiro) também vale como clique no mapa,
      // no ponto exato do mouse: antes o pin "engolia" o clique e não dava para chutar ali.
      // A dica com o nome continua aparecendo ao passar o mouse.
      guessMap.on("layeradd", ({ layer }) => {
        if (!(layer instanceof L.Marker)) return;
        layer.on("click", (ev) => guessMap.fire("click", { latlng: guessMap.mouseEventToLatLng(ev.originalEvent) }));
      });
    }
    return guessMap;
  }

  function nextLocation() {
    if (!state.pool.length) {
      const used = new Set(state.history.map((r) => r.name));
      if (state.current) used.add(state.current[2]);
      const fresh = mode().locais.filter((l) => !used.has(l[2]));
      state.pool = ordenarPorVistos(mode(), fresh.length ? fresh : mode().locais);
    }
    const loc = state.pool.pop();
    marcarVisto(mode(), loc);
    return loc;
  }

  let lastPano = null;
  function loadPano(loc) {
    lastPano = loc;
    const [lat, lng] = loc;
    const heading = Math.floor(Math.random() * 360);
    $("pano-loading").classList.remove("done");
    $("pano").src = `https://maps.google.com/maps?q=&layer=c&cbll=${lat},${lng}&cbp=11,${heading},0,0,0&output=svembed`;
  }
  $("pano").addEventListener("load", () => {
    setTimeout(() => $("pano-loading").classList.add("done"), 300);
    if (state && state.timerPending && !state.locked) startTimer();
  });

  // Prepara o cronômetro para iniciar quando o local terminar de carregar
  function armTimer() {
    clearInterval(timerId);
    clearTimeout(state.timerFallback);
    if (!settings.time) return;
    state.timerPending = true;
    $("hud-timer").textContent = fmtTime(settings.time);
    $("hud-timer").classList.remove("warn");
    // Garantia caso o evento load não dispare
    state.timerFallback = setTimeout(() => { if (state && state.timerPending && !state.locked) startTimer(); }, 10000);
  }

  function nextRound() {
    state.round++;
    state.current = nextLocation();
    state.guess = null;
    if (guessMarker) { guessMap.removeLayer(guessMarker); guessMarker = null; }
    $("btn-guess").disabled = true;
    $("btn-guess").textContent = "Clique no mapa para chutar";
    $("hud-round").textContent = `${state.round}/${settings.rounds}`;
    $("hud-score").textContent = fmtNum(state.score);
    show("game");
    armTimer();
    loadPano(state.current);
    WA.som?.apito(); // apito de início de cada rodada
    setTimeout(() => {
      guessMap.invalidateSize();
      const v = mode().mapa;
      guessMap.setView(v.centro, v.zoom);
      WA.verRodadaNaJanela();
    }, 50);
  }

  function placeGuess(latlng) {
    if (!state || state.locked) return;
    latlng = latlng.wrap();
    state.guess = latlng;
    if (guessMarker) guessMarker.setLatLng(latlng);
    else guessMarker = L.marker(latlng, { icon: guessIcon(), zIndexOffset: 1000 }).addTo(guessMap);
    $("btn-guess").disabled = false;
    $("btn-guess").textContent = "✔ Chutar!";
  }

  function startTimer() {
    clearInterval(timerId);
    if (!state) return;
    state.timerPending = false;
    clearTimeout(state.timerFallback);
    if (!settings.time) return;
    let left = settings.time;
    const el = $("hud-timer");
    const render = () => { el.textContent = fmtTime(left); el.classList.toggle("warn", left <= 10); };
    render();
    timerId = setInterval(() => {
      left--;
      render();
      if (left > 0 && left <= 10) WA.som?.tique(left);
      if (left <= 0) { clearInterval(timerId); WA.som?.fim(); submitGuess(); }
    }, 1000);
  }

  function submitGuess() {
    if (!state || state.locked) return;
    state.locked = true;
    state.timerPending = false;
    clearTimeout(state.timerFallback);
    clearInterval(timerId);
    const [lat, lng, name] = state.current;
    const g = state.guess;
    const km = g ? haversine(lat, lng, g.lat, g.lng) : null;
    const pts = g ? calcPoints(km) : 0;
    state.score += pts;
    state.history.push({ lat, lng, name, guess: g, km, pts });
    showResult();
  }

  function showResult() {
    const r = state.history[state.history.length - 1];
    show("result");
    if (!resultMap) resultMap = makeMap("result-map");
    resultMap.invalidateSize();
    resultMap.eachLayer((l) => { if (!(l instanceof L.TileLayer)) resultMap.removeLayer(l); });
    drawRound(resultMap, r);
    if (r.guess) resultMap.fitBounds(L.latLngBounds([[r.lat, r.lng], r.guess]), { padding: [80, 80], paddingBottomRight: [80, 260], maxZoom: 14 });
    else resultMap.setView([r.lat, r.lng], 5);

    const raio = mode().raioAcerto;
    $("res-title").textContent = !r.guess ? "⏰ Tempo esgotado!" : raio ? (r.km <= raio ? mode().tituloAcerto || "🎯 Acertou!" : mode().tituloErro || "😅 Errou a cidade...") : r.pts >= 4500 ? "🎯 Incrível!" : r.pts >= 3000 ? "👏 Muito bom!" : r.pts >= 1000 ? "🙂 Nada mal" : "😅 Passou longe...";
    $("res-distance").textContent = fmtDist(r.km);
    animateNumber($("res-points"), r.pts);
    $("res-bar").style.width = "0";
    requestAnimationFrame(() => requestAnimationFrame(() => ($("res-bar").style.width = `${(r.pts / MAX_POINTS) * 100}%`)));
    $("res-place").innerHTML = `O local era <b>${r.name}</b>`;
    $("btn-next").textContent = state.round >= settings.rounds ? "Ver resultado final 🏁" : "Próxima rodada ➜";
    setTimeout(() => $("btn-next").focus(), 100);
  }

  function drawRound(map, r, label) {
    L.marker([r.lat, r.lng], { icon: realIcon(label), zIndexOffset: 1000 })
      .addTo(map).bindTooltip(`📍 ${esc(r.name)}`);
    if (r.guess) {
      L.marker(r.guess, { icon: guessIcon(label) }).addTo(map).bindTooltip(label ? `Seu palpite #${label}` : "Seu palpite");
      L.polyline([[r.lat, r.lng], r.guess], { color: "#fff", weight: 3, dashArray: "8 8", opacity: 0.9 }).addTo(map);
    }
  }

  function next() {
    if (!state || !state.locked) return;
    state.locked = false;
    if (state.round >= settings.rounds) showFinal();
    else nextRound();
  }

  function showFinal() {
    show("final");
    $("pano").src = "about:blank";
    if (!finalMap) finalMap = makeMap("final-map");
    finalMap.invalidateSize();
    finalMap.eachLayer((l) => { if (!(l instanceof L.TileLayer)) finalMap.removeLayer(l); });
    const pts = [];
    state.history.forEach((r, i) => {
      drawRound(finalMap, r, i + 1);
      pts.push([r.lat, r.lng]);
      if (r.guess) pts.push(r.guess);
    });
    // No computador o resumo fica à direita: reserva esse espaço para os pins não ficarem atrás dele
    const side = window.innerWidth > 900 ? document.querySelector(".final-card").offsetWidth + 48 : 40;
    finalMap.fitBounds(L.latLngBounds(pts), { paddingTopLeft: [40, 40], paddingBottomRight: [side, 40] });

    const max = settings.rounds * MAX_POINTS;
    $("final-max").textContent = fmtNum(max);
    animateNumber($("final-total"), state.score, 1400);
    const pct = state.score / max;
    let msg = pct >= 0.9 ? "Você é um GPS humano! 🛰️" : pct >= 0.7 ? "Excelente senso de direção! 🧭" : pct >= 0.4 ? "Bom trabalho, viajante! ✈️" : "Continue explorando o mundo! 🗺️";
    const prevBest = +localStorage.getItem(bestKey()) || 0;
    if (state.score > prevBest) {
      localStorage.setItem(bestKey(), state.score);
      msg += " 🏆 Novo recorde!";
    }
    $("final-msg").textContent = msg;
    $("final-rows").innerHTML = state.history
      .map((r, i) => `<tr><td>${i + 1}</td><td>${r.name}</td><td>${fmtDist(r.km)}</td><td>${fmtNum(r.pts)}</td></tr>`)
      .join("");
  }

  function quit() {
    clearInterval(timerId);
    if (state) clearTimeout(state.timerFallback);
    $("pano").src = "about:blank";
    if (guessMarker) { guessMap.removeLayer(guessMarker); guessMarker = null; }
    state = null;
    renderBest();
    show("home");
  }

  // ---------- Eventos ----------
  $("btn-play").onclick = startGame;
  $("btn-guess").onclick = submitGuess;
  $("btn-next").onclick = next;
  $("btn-again").onclick = startGame;
  $("btn-home").onclick = quit;
  $("btn-quit").onclick = () => {
    if (WA.mp && WA.mp.active) { if (confirm("Sair da sala?")) WA.mp.leave(); }
    else if (confirm("Sair da partida atual?")) quit();
  };
  $("btn-reload").onclick = () => lastPano && loadPano(lastPano);

  // Tela cheia do jogo inteiro (Street View + HUD + mapa). Some onde não há suporte (iPhone).
  const raiz = document.documentElement;
  const telaCheia = () => document.fullscreenElement || document.webkitFullscreenElement;
  if (!(raiz.requestFullscreen || raiz.webkitRequestFullscreen)) $("btn-full").classList.add("hidden");
  $("btn-full").onclick = () => {
    if (telaCheia()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else (raiz.requestFullscreen || raiz.webkitRequestFullscreen).call(raiz);
  };
  const pintarTelaCheia = () => {
    const on = !!telaCheia();
    $("btn-full").querySelector("i").className = on ? "fas fa-compress" : "fas fa-expand";
    $("btn-full").querySelector("em").textContent = on ? "Sair da tela cheia" : "Tela cheia";
  };
  document.addEventListener("fullscreenchange", pintarTelaCheia);
  document.addEventListener("webkitfullscreenchange", pintarTelaCheia);

  // O iframe do Street View "rouba" o teclado; ao sair dele, trazemos o foco de volta
  const reclaimFocus = () => {
    if (document.activeElement === $("pano")) { $("pano").blur(); window.focus(); }
  };
  $("pano-wrap").addEventListener("mouseleave", reclaimFocus);
  document.querySelectorAll(".hud, .top-actions, .guess-panel").forEach((el) => el.addEventListener("mouseenter", reclaimFocus));

  const panel = $("guess-panel");
  // O mapa acompanha o painel enquanto ele cresce/encolhe (antes só se ajustava no fim
  // da animação, e no meio dela aparecia cinza ou deslocado)
  let ajustePendente = false;
  new ResizeObserver(() => {
    if (ajustePendente || !guessMap) return;
    ajustePendente = true;
    requestAnimationFrame(() => { ajustePendente = false; guessMap.invalidateSize({ pan: false }); });
  }).observe($("guess-map"));
  const resize = () => {}; // o ResizeObserver já cuida do tamanho
  $("btn-size").onclick = () => {
    const grande = panel.classList.toggle("large");
    $("btn-size").querySelector("i").className = grande ? "fas fa-compress" : "fas fa-expand";
    $("btn-size").title = grande ? "Diminuir mapa" : "Aumentar mapa";
    $("btn-size").classList.toggle("on", grande);
    resize();
  };
  $("btn-pin").onclick = () => { panel.classList.toggle("pinned"); $("btn-pin").classList.toggle("on"); resize(); };

  // ---------- Mapa em outra janela (para usar num segundo monitor) ----------
  // A janela (jogoGeoChuteMapa.html) tem o próprio mapa. Este lado continua sendo o "dono":
  // a cada instante manda para lá os pins, a posição inicial da rodada e o botão de chutar;
  // e o clique feito lá volta para cá como se fosse no mapa daqui (vale também no multijogador).
  const janela = { win: null, api: null, assinatura: "", timer: null };
  function estadoParaJanela() {
    const pins = [];
    if (guessMap) guessMap.eachLayer((l) => {
      if (!(l instanceof L.Marker)) return;
      const o = l.options.icon.options, t = l.getTooltip();
      pins.push({ lat: l.getLatLng().lat, lng: l.getLatLng().lng, html: o.html, size: o.iconSize, anchor: o.iconAnchor,
        opacity: l.options.opacity, z: l.options.zIndexOffset || 0, dica: t ? t.getContent() : "" });
    });
    const btn = $("btn-guess");
    return { pins, botao: { texto: btn.textContent, desligado: btn.disabled }, jogando: $("screen-game").classList.contains("active") };
  }
  function enviarParaJanela(forcar) {
    if (!janela.api) return;
    const e = estadoParaJanela(), assinatura = JSON.stringify(e);
    if (!forcar && assinatura === janela.assinatura) return;
    janela.assinatura = assinatura;
    try { janela.api.atualizar(e); } catch {}
  }
  function mapaVoltou() {
    clearInterval(janela.timer);
    janela.win = janela.api = null; janela.assinatura = "";
    panel.classList.remove("na-janela");
    $("btn-janela").classList.remove("on");
    if (guessMap) setTimeout(() => guessMap.invalidateSize(), 50);
  }
  function abrirJanela() {
    if (janela.win && !janela.win.closed) { janela.win.close(); return mapaVoltou(); }
    const w = Math.min(1000, screen.availWidth - 80), h = Math.min(760, screen.availHeight - 80);
    janela.win = window.open("jogoGeoChuteMapa.html", "geochute-mapa", `popup,width=${w},height=${h}`);
    if (!janela.win) return alert("O navegador bloqueou a janela do mapa. Permita pop-ups para este site e tente de novo.");
    panel.classList.add("na-janela");
    $("btn-janela").classList.add("on");
    janela.timer = setInterval(() => {
      if (!janela.win || janela.win.closed) return mapaVoltou();
      enviarParaJanela(false);
    }, 150);
  }
  $("btn-janela").onclick = abrirJanela;
  $("btn-janela-voltar").onclick = abrirJanela;
  window.addEventListener("beforeunload", () => { if (janela.win && !janela.win.closed) janela.win.close(); });
  // chamado pela janela do mapa
  const ladoJanela = {
    TILE_URL, TILE_ATTR, WORLD_BOUNDS,
    conectar(api) { janela.api = api; janela.assinatura = ""; enviarParaJanela(true); if (guessMap) api.verRodada(guessMap.getCenter(), guessMap.getZoom()); },
    clique(lat, lng) { if (guessMap && $("screen-game").classList.contains("active")) guessMap.fire("click", { latlng: L.latLng(lat, lng) }); },
    chutar() { if (!$("btn-guess").disabled) $("btn-guess").click(); },
    fechou() { mapaVoltou(); },
  };
  // toda vez que o jogo posiciona o mapa no início da rodada, a janela vai junto
  const verRodadaNaJanela = () => { if (janela.api && guessMap) try { janela.api.verRodada(guessMap.getCenter(), guessMap.getZoom()); } catch {} };

  document.addEventListener("keydown", (e) => {
    if (e.code !== "Space" && e.code !== "Enter") return;
    if (e.target.closest("button, input")) return;
    if (WA.mp && WA.mp.active) return WA.mp.key(e);
    const active = document.querySelector(".screen.active").id;
    if (active === "screen-game" && state && state.guess) { e.preventDefault(); submitGuess(); }
    else if (active === "screen-result") { e.preventDefault(); next(); }
  });

  renderBest();

  // ---------- Ferramentas compartilhadas com o multiplayer.js ----------
  const WA = (window.WA = {
    $, esc, dicaAttr, MODES, MAX_POINTS, shuffle, sortearLocais, haversine, pointsFor, scoreFor, fmtDist, fmtNum, fmtTime,
    makeMap, show, animateNumber, realIcon, playerIcon, loadPano, ensureGuessMap, janela: ladoJanela, verRodadaNaJanela,
    clearPano: () => { $("pano").src = "about:blank"; },
    mp: null, // preenchido pelo multiplayer.js
  });
})();
