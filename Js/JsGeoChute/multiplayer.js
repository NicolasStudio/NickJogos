// =============================================================
//  GeoChute — Multijogador (times 1x1 até 4x4) com Firebase
// -------------------------------------------------------------
//  Estrutura no Realtime Database:
//  rooms/{CÓDIGO}
//    host      : id do jogador que criou a sala
//    status    : "lobby" | "game"
//    settings  : { mode, rounds, time, size }
//    players   : { id: { name } }            (some sozinho quando o jogador cai)
//    seats     : { A0: id, B1: id, ... }     (A = time da esquerda, B = da direita)
//    game      : { locs, roster, round, phase, endsAt, scores, results }
//    guesses   : { rodada: { id: { lat, lng, done } } }
//
//  O host é quem "apita" o jogo: encerra a rodada (todos chutaram ou o tempo
//  acabou), calcula os pontos e passa para a próxima.
// =============================================================
(() => {
  const W = window.WA;
  const $ = W.$, esc = W.esc;
  const SDK = "https://www.gstatic.com/firebasejs/10.12.2/";
  const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sem O/0, I/1
  const LOAD_MS = 3000; // folga para todos carregarem o Street View antes do tempo começar
  const RUSH_MS = 20000; // tempo que sobra para o adversário quando um time inteiro já chutou
  const TEAMS = ["A", "B"];

  const MP = (W.mp = { active: false, click, leave, key });

  // Identidade do jogador neste navegador
  const pid = localStorage.getItem("wa-pid") || (() => {
    const id = "p" + Math.random().toString(36).slice(2, 10);
    localStorage.setItem("wa-pid", id);
    return id;
  })();

  let db = null, offset = 0;
  let roomRef = null, code = null, room = null;
  let view = { key: null };          // o que está na tela (evita redesenhar à toa)
  let timerId = null, hostTimer = null;
  let myGuess = null, locked = false, finishing = null, seating = false, rushAvisado = null, ultimoSeg = null;
  let teamLayer = null, myMarker = null, resultMap = null, finalMap = null;

  const now = () => Date.now() + offset;
  const modeById = (id) => W.MODES.find((m) => m.id === id) || W.MODES[0];
  const isHost = () => room && room.host === pid;
  const players = () => (room && room.players) || {};
  const seats = () => (room && room.seats) || {};
  const size = () => (room && room.settings && room.settings.size) || 1;

  // ---------- Firebase ----------
  const loadScript = (src) => new Promise((ok, fail) => {
    const s = document.createElement("script");
    s.src = src; s.onload = ok;
    s.onerror = () => fail(new Error("Não foi possível carregar o Firebase. Verifique sua internet."));
    document.head.appendChild(s);
  });

  async function initFirebase() {
    if (db) return db;
    const cfg = window.FIREBASE_CONFIG;
    if (!cfg || !cfg.databaseURL || /COLE_AQUI/.test(cfg.databaseURL)) {
      throw new Error("O multijogador ainda não foi configurado: preencha o arquivo firebase-config.js.");
    }
    await loadScript(SDK + "firebase-app-compat.js");
    await loadScript(SDK + "firebase-database-compat.js");
    firebase.initializeApp(cfg);
    db = firebase.database();
    db.ref(".info/serverTimeOffset").on("value", (s) => (offset = s.val() || 0));
    return db;
  }

  // ---------- Times e lugares ----------
  // Lugar válido = ocupado por alguém que ainda está na sala
  function seatOf(id) {
    const s = seats(), p = players();
    for (const k in s) if (s[k] === id && p[id] && +k.slice(1) < size()) return k;
    return null;
  }
  function teamOf(id) {
    if (room && room.status === "game" && room.game && room.game.roster && room.game.roster[id]) return room.game.roster[id].team;
    const k = seatOf(id);
    return k ? k[0] : null;
  }
  function teamMembers(team) {
    const out = [];
    for (let i = 0; i < size(); i++) {
      const id = seats()[team + i];
      if (id && players()[id]) out.push(id);
    }
    return out;
  }
  // Cores sempre do ponto de vista de quem olha: meu time é azul, o outro é vermelho.
  // Quem ainda não sentou vê o time do host em azul.
  function refTeam() { return teamOf(pid) || (room && teamOf(room.host)) || "A"; }
  const colorOf = (team) => (team === refTeam() ? "blue" : "red");
  const teamName = (team) => (colorOf(team) === "blue" ? "Time Azul" : "Time Vermelho");
  const initial = (name) => (name || "?").trim().charAt(0).toUpperCase();

  async function claimSeat(key) {
    if (!roomRef || seating) return;
    seating = true;
    try {
      const p = players();
      const res = await roomRef.child("seats/" + key).transaction((cur) => (cur && cur !== pid && p[cur] ? undefined : pid));
      if (res.committed) {
        const updates = {};
        Object.keys(seats()).forEach((k) => { if (k !== key && seats()[k] === pid) updates[k] = null; });
        if (Object.keys(updates).length) await roomRef.child("seats").update(updates);
      }
    } finally { seating = false; }
  }

  // Senta no primeiro lugar livre do time com menos gente
  async function autoSeat() {
    const order = teamMembers("A").length <= teamMembers("B").length ? ["A", "B"] : ["B", "A"];
    for (const t of order) for (let i = 0; i < size(); i++) {
      const id = seats()[t + i];
      if (!id || !players()[id]) return claimSeat(t + i);
    }
  }

  // ---------- Entrar / criar / sair ----------
  function genCode() { let c = ""; for (let i = 0; i < 5; i++) c += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]; return c; }
  function myName() { return $("mp-name").value.trim().slice(0, 16); }

  async function createRoom() {
    await initFirebase();
    const m = W.MODES.find((x) => x.padrao) || W.MODES[0];
    for (let i = 0; i < 8; i++) {
      const c = genCode();
      const res = await db.ref("rooms/" + c).transaction((cur) => (cur ? undefined : {
        host: pid, status: "lobby", createdAt: firebase.database.ServerValue.TIMESTAMP,
        settings: { mode: m.id, rounds: 5, time: 60, size: 2 },
      }));
      if (res.committed) return enterRoom(c);
    }
    throw new Error("Não foi possível criar a sala. Tente de novo.");
  }

  async function enterRoom(c) {
    await initFirebase();
    const ref = db.ref("rooms/" + c);
    const snap = await ref.once("value");
    const r = snap.val();
    if (!r) throw new Error("Sala não encontrada. Confira o código.");
    if (r.jogo && r.jogo !== "geochute") throw new Error("Esse código não é de uma sala do GeoChute."); // salas do Anime Idle usam a mesma área
    if (r.status !== "lobby") throw new Error("Essa partida já começou. Espere ela acabar e tente de novo.");
    code = c; roomRef = ref; room = r;
    const me = ref.child("players/" + pid);
    await me.set({ name: myName(), at: firebase.database.ServerValue.TIMESTAMP });
    me.onDisconnect().remove();
    if (r.host === pid) ref.onDisconnect().remove(); // host caiu = sala encerrada
    localStorage.setItem("wa-name", myName());
    history.replaceState(null, "", location.pathname + "?sala=" + c);
    MP.active = true;
    view = { key: null };
    ref.on("value", onRoom);
  }

  async function leave(msg) {
    const ref = roomRef, wasHost = isHost();
    MP.active = false;
    if (ref) {
      ref.off("value", onRoom);
      try {
        if (wasHost) { await ref.onDisconnect().cancel(); await ref.remove(); }
        else {
          await ref.child("players/" + pid).onDisconnect().cancel();
          const k = Object.keys(seats()).find((x) => seats()[x] === pid);
          const upd = { ["players/" + pid]: null };
          if (k) upd["seats/" + k] = null;
          await ref.update(upd);
        }
      } catch (e) { /* sala já não existe */ }
    }
    roomRef = null; room = null; code = null; view = { key: null };
    clearInterval(timerId); clearInterval(hostTimer);
    if (teamLayer) teamLayer.clearLayers();
    if (myMarker) { W.ensureGuessMap().removeLayer(myMarker); myMarker = null; }
    W.clearPano();
    history.replaceState(null, "", location.pathname);
    W.show("home");
    if (msg) toast(msg);
  }

  // ---------- Reação a qualquer mudança na sala ----------
  function onRoom(snap) {
    const r = snap.val();
    if (!r) return leave("A sala foi encerrada pelo host.");
    room = r;
    if (!r.players || !r.players[pid]) return leave("Você saiu da sala.");

    if (r.status === "lobby") {
      renderLobby();
      if (!seatOf(pid) && !seating) autoSeat();
      if (isHost()) cleanSeats();
    } else {
      renderGame();
    }
    if (isHost()) hostCheck();
  }

  // Host remove lugares de quem saiu ou ficou fora do formato atual
  function cleanSeats() {
    const upd = {};
    Object.keys(seats()).forEach((k) => {
      const id = seats()[k];
      if (!players()[id] || +k.slice(1) >= size()) upd[k] = null;
    });
    if (Object.keys(upd).length) roomRef.child("seats").update(upd);
  }

  // ---------- Lobby ----------
  function renderLobby() {
    if (view.key !== "lobby") {
      view = { key: "lobby" };
      clearInterval(timerId);
      W.clearPano();
      W.show("lobby");
    }
    const st = room.settings;
    $("lobby-code").textContent = code;

    TEAMS.forEach((t) => {
      const box = $("team-" + t);
      box.className = "team " + colorOf(t);
      box.querySelector(".team-title").textContent = teamName(t);
      let html = "";
      for (let i = 0; i < st.size; i++) {
        const id = seats()[t + i];
        const p = id && players()[id];
        if (p) {
          html += `<div class="slot filled ${id === pid ? "me" : ""}">
            <span class="avatar">${esc(initial(p.name))}</span>
            <span class="pname">${esc(p.name)}</span>
            ${id === room.host ? '<span class="tag" title="Host">👑</span>' : ""}
            ${id === pid ? '<span class="tag you">você</span>' : ""}
          </div>`;
        } else {
          html += `<button class="slot empty" data-seat="${t + i}" title="Sentar aqui"><span class="plus">+</span><span>Vaga livre</span></button>`;
        }
      }
      box.querySelector(".slots").innerHTML = html;
    });

    const seated = new Set(Object.values(seats()));
    const bench = Object.keys(players()).filter((id) => !seated.has(id) || !seatOf(id));
    $("lobby-bench").innerHTML = bench.length
      ? `<b>Aguardando vaga:</b> ${bench.map((id) => esc(players()[id].name)).join(", ")}` : "";

    // Configurações (só o host mexe)
    $("lobby-settings").classList.toggle("readonly", !isHost());
    const modeSeg = document.querySelector('.seg[data-mp="mode"]');
    if (!modeSeg.children.length) modeSeg.innerHTML = W.MODES.map((m) => `<button data-val="${m.id}"${W.dicaAttr(m)}>${m.imagem ? `<img class="seg-ico" src="${m.imagem}" alt="">` : m.icone} ${esc(m.nome)}</button>`).join("");
    document.querySelectorAll(".seg[data-mp]").forEach((seg) => {
      const v = String(st[seg.dataset.mp]);
      seg.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.val === v));
    });

    const a = teamMembers("A").length, b = teamMembers("B").length;
    const ready = a > 0 && b > 0;
    $("btn-start").classList.toggle("hidden", !isHost());
    $("btn-start").disabled = !ready;
    $("lobby-status").textContent = isHost()
      ? (ready ? (a !== b ? "Os times estão com tamanhos diferentes, mas já dá para começar." : "Tudo pronto! Clique em Iniciar quando quiser.") : "Precisa de pelo menos 1 jogador em cada time.")
      : "Aguardando o host iniciar a partida…";
  }

  // Clique nas vagas ("+") e nas configurações
  document.querySelector(".teams").addEventListener("click", (e) => {
    const b = e.target.closest("[data-seat]");
    if (b && room && room.status === "lobby") claimSeat(b.dataset.seat);
  });
  document.querySelectorAll(".seg[data-mp]").forEach((seg) => seg.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b || !isHost() || room.status !== "lobby") return;
    const k = seg.dataset.mp;
    roomRef.child("settings/" + k).set(k === "mode" ? b.dataset.val : +b.dataset.val);
  }));

  async function startMatch() {
    if (!isHost()) return;
    const st = room.settings;
    const locs = W.sortearLocais(modeById(st.mode), st.rounds); // evita repetir locais de partidas anteriores
    const roster = {};
    TEAMS.forEach((t) => teamMembers(t).forEach((id) => (roster[id] = { name: players()[id].name, team: t })));
    finishing = null;
    await roomRef.update({
      status: "game", guesses: null,
      game: { locs, roster, total: locs.length, round: 1, phase: "playing", endsAt: now() + LOAD_MS + st.time * 1000, scores: { A: 0, B: 0 }, results: null },
    });
  }

  // ---------- Partida ----------
  function renderGame() {
    const g = room.game;
    if (!g) return;
    if (!g.roster[pid]) return leave("A partida começou sem você. Entre de novo quando ela acabar.");
    const key = g.phase + ":" + g.round;
    if (g.phase === "playing") {
      if (view.key !== key) setupRound(g);
      updatePlaying(g);
    } else if (g.phase === "result") {
      if (view.key !== key) showRoundResult(g);
      updateResultButton(g);
    } else if (g.phase === "final") {
      if (view.key !== key) showFinal(g);
      updateFinalButtons();
    }
    view.key = key;
  }

  function setupRound(g) {
    const st = room.settings, m = modeById(st.mode);
    myGuess = null; locked = false;
    W.show("game");
    $("hud-mode").textContent = m.nome;
    $("hud-round").textContent = `${g.round}/${g.total}`;
    $("hud-score-box").classList.add("hidden");
    $("hud-teams-box").classList.remove("hidden");
    $("hud-timer-box").classList.remove("hidden");
    renderScores(g);
    W.loadPano(g.locs[g.round - 1]);

    const gm = W.ensureGuessMap();
    if (!teamLayer) teamLayer = L.layerGroup().addTo(gm);
    teamLayer.clearLayers();
    if (myMarker) { gm.removeLayer(myMarker); myMarker = null; }
    setTimeout(() => { gm.invalidateSize(); gm.setView(m.mapa.centro, m.mapa.zoom); W.verRodadaNaJanela(); }, 50);

    $("btn-guess").disabled = true;
    $("btn-guess").textContent = "Clique no mapa para chutar";
    clearInterval(timerId);
    ultimoSeg = null;
    timerId = setInterval(tick, 250);
    tick();
    W.som?.apito(); // apito de início de cada rodada
  }

  function tick() {
    const g = room && room.game;
    if (!g || g.phase !== "playing") return;
    const st = room.settings;
    const left = Math.max(0, Math.ceil((g.endsAt - now()) / 1000));
    const el = $("hud-timer");
    el.textContent = W.fmtTime(Math.min(left, st.time));
    el.classList.toggle("warn", left <= 10);
    // som: um bipe por segundo nos 10 finais e a buzina no zero
    if (left !== ultimoSeg) {
      if (ultimoSeg !== null && left > 0 && left <= 10) W.som?.tique(left);
      ultimoSeg = left;
    }
    if (left <= 0 && !locked) { locked = true; W.som?.fim(); setGuessButton(g); }
  }

  function renderScores(g) {
    const my = refTeam(), other = my === "A" ? "B" : "A";
    $("hud-blue").textContent = W.fmtNum((g.scores && g.scores[my]) || 0);
    $("hud-red").textContent = W.fmtNum((g.scores && g.scores[other]) || 0);
  }

  // Durante a rodada: mostra só os palpites dos meus parceiros
  function updatePlaying(g) {
    const gs = (room.guesses && room.guesses[g.round]) || {};
    const myTeam = teamOf(pid);
    if (teamLayer) {
      teamLayer.clearLayers();
      Object.keys(gs).forEach((id) => {
        if (id === pid || !g.roster[id] || g.roster[id].team !== myTeam) return;
        L.marker([gs[id].lat, gs[id].lng], { icon: W.playerIcon(initial(g.roster[id].name), "blue"), opacity: gs[id].done ? 1 : 0.6 })
          .bindTooltip(esc(g.roster[id].name) + (gs[id].done ? " ✔" : " (pensando…)"))
          .addTo(teamLayer);
      });
    }
    // Avisa (uma vez por rodada) quando um time inteiro já chutou
    if (g.rush && rushAvisado !== g.round) {
      rushAvisado = g.round;
      if (myTeam && g.rush !== myTeam) toast("⏱️ O time adversário já chutou! Vocês têm até 20 segundos.");
      else if (myTeam) toast("Seu time chutou! O adversário agora tem até 20 segundos.");
    }
    setGuessButton(g);
  }

  function setGuessButton(g) {
    const gs = (room.guesses && room.guesses[g.round]) || {};
    const online = Object.keys(g.roster).filter((id) => players()[id]);
    const done = online.filter((id) => gs[id] && gs[id].done).length;
    const btn = $("btn-guess");
    if (gs[pid] && gs[pid].done) { btn.disabled = true; btn.textContent = `✔ Palpite enviado — aguardando (${done}/${online.length})`; }
    else if (locked) { btn.disabled = true; btn.textContent = "⏰ Tempo esgotado"; }
    else if (myGuess) { btn.disabled = false; btn.textContent = "✔ Chutar!"; }
    else { btn.disabled = true; btn.textContent = "Clique no mapa para chutar"; }
  }

  function click(latlng) {
    const g = room && room.game;
    if (!g || g.phase !== "playing" || locked) return;
    const gs = (room.guesses && room.guesses[g.round]) || {};
    if (gs[pid] && gs[pid].done) return;
    myGuess = latlng;
    const gm = W.ensureGuessMap();
    if (myMarker) myMarker.setLatLng(latlng);
    else myMarker = L.marker(latlng, { icon: W.playerIcon(initial(g.roster[pid].name), "blue"), zIndexOffset: 1000 }).addTo(gm);
    // Salva o clique (os parceiros veem em tempo real)
    roomRef.child(`guesses/${g.round}/${pid}`).set({ lat: latlng.lat, lng: latlng.lng, done: false });
    setGuessButton(g);
  }

  function submit() {
    const g = room && room.game;
    if (!g || g.phase !== "playing" || locked || !myGuess) return;
    roomRef.child(`guesses/${g.round}/${pid}/done`).set(true);
  }
  $("btn-guess").addEventListener("click", () => MP.active && submit());

  // ---------- Host: encerra rodada, pontua, avança ----------
  function hostCheck() {
    clearInterval(hostTimer);
    if (!isHost() || !room || room.status !== "game") return;
    const g = room.game;
    if (!g || g.phase !== "playing") return;
    const gs = (room.guesses && room.guesses[g.round]) || {};
    const online = Object.keys(g.roster).filter((id) => players()[id]);
    const allDone = online.length > 0 && online.every((id) => gs[id] && gs[id].done);
    if (allDone || now() >= g.endsAt + 500) return finishRound(g, gs);
    if (!g.rush) apressar(g, gs, online);
    hostTimer = setInterval(() => { if (room && room.game && now() >= room.game.endsAt + 500) hostCheck(); }, 500);
  }

  // Quando todo um time já chutou, o tempo do adversário cai para 20s
  // (se já faltar menos que isso, não mexe)
  function apressar(g, gs, online) {
    const team = TEAMS.find((t) => {
      const membros = online.filter((id) => g.roster[id].team === t);
      return membros.length && membros.every((id) => gs[id] && gs[id].done);
    });
    if (!team) return;
    const novoFim = now() + RUSH_MS;
    if (novoFim < g.endsAt) roomRef.child("game").update({ endsAt: novoFim, rush: team });
    else roomRef.child("game").update({ rush: team });
  }

  function finishRound(g, gs) {
    if (finishing === g.round) return;
    finishing = g.round;
    const [lat, lng] = g.locs[g.round - 1];
    const modo = modeById(room.settings.mode);
    const res = { players: {}, A: 0, B: 0 };
    Object.keys(g.roster).forEach((id) => {
      const guess = gs[id]; // vale o último clique, mesmo sem confirmar
      if (!guess) { res.players[id] = { km: -1, pts: 0 }; return; }
      const km = W.haversine(lat, lng, guess.lat, guess.lng);
      const pts = W.scoreFor(km, modo);
      res.players[id] = { lat: guess.lat, lng: guess.lng, km, pts };
      res[g.roster[id].team] += pts;
    });
    const scores = { A: ((g.scores && g.scores.A) || 0) + res.A, B: ((g.scores && g.scores.B) || 0) + res.B };
    roomRef.child("game").update({ phase: "result", scores, ["results/" + g.round]: res });
  }

  function hostNext() {
    if (!isHost()) return;
    const g = room.game;
    if (g.phase !== "result") return;
    if (g.round >= g.total) return roomRef.child("game").update({ phase: "final" });
    roomRef.child("game").update({ phase: "playing", round: g.round + 1, endsAt: now() + LOAD_MS + room.settings.time * 1000, rush: null });
  }

  function backToLobby() {
    if (!isHost()) return;
    finishing = null;
    roomRef.update({ status: "lobby", game: null, guesses: null });
  }

  // ---------- Resultado da rodada: todos os palpites ----------
  const sideCardPad = () => (window.innerWidth > 900 ? document.querySelector("#screen-mp-result .side-card").offsetWidth + 48 : 40);

  function showRoundResult(g) {
    clearInterval(timerId);
    W.show("mp-result");
    const res = (g.results && g.results[g.round]) || { players: {}, A: 0, B: 0 };
    const [lat, lng, name] = g.locs[g.round - 1];
    if (!resultMap) resultMap = W.makeMap("mp-result-map");
    resultMap.invalidateSize();
    resultMap.eachLayer((l) => { if (!(l instanceof L.TileLayer)) resultMap.removeLayer(l); });

    const pts = [[lat, lng]];
    L.marker([lat, lng], { icon: W.realIcon(), zIndexOffset: 2000 }).addTo(resultMap).bindTooltip("📍 " + esc(name));
    Object.keys(res.players).forEach((id) => {
      const r = res.players[id], who = g.roster[id];
      if (!who || r.km < 0) return;
      const color = colorOf(who.team);
      L.polyline([[lat, lng], [r.lat, r.lng]], { color: color === "blue" ? "#3498db" : "#e74c3c", weight: 3, dashArray: "6 8", opacity: 0.9 }).addTo(resultMap);
      L.marker([r.lat, r.lng], { icon: W.playerIcon(initial(who.name), color) })
        .addTo(resultMap).bindTooltip(esc(who.name), { permanent: true, direction: "top", className: "name-tip " + color });
      pts.push([r.lat, r.lng]);
    });
    if (pts.length > 1) resultMap.fitBounds(L.latLngBounds(pts), { paddingTopLeft: [60, 60], paddingBottomRight: [sideCardPad(), 60], maxZoom: 13 });
    else resultMap.setView([lat, lng], 5);

    const my = refTeam(), other = my === "A" ? "B" : "A";
    $("mpr-round").textContent = `Rodada ${g.round} de ${g.total}`;
    $("mpr-title").textContent = res[my] > res[other] ? "🎉 Rodada do seu time!" : res[my] < res[other] ? "😬 Rodada do adversário" : "🤝 Rodada empatada";
    $("mpr-place").innerHTML = `O local era <b>${esc(name)}</b>`;
    $("mpr-duel").innerHTML = duelHtml(my, other, res, g.scores);
    $("mpr-rows").innerHTML = Object.keys(res.players)
      .sort((a, b) => res.players[b].pts - res.players[a].pts)
      .map((id) => {
        const r = res.players[id], who = g.roster[id];
        return `<tr><td><span class="dot ${colorOf(who.team)}"></span></td><td>${esc(who.name)}${id === pid ? " <small>(você)</small>" : ""}</td><td>${r.km < 0 ? "não chutou" : W.fmtDist(r.km)}</td><td>${W.fmtNum(r.pts)}</td></tr>`;
      }).join("");
  }

  function duelHtml(my, other, round, total) {
    const side = (t, cls) => `<div class="duel-side ${cls}">
      <small>${teamName(t)}</small>
      <b>${W.fmtNum((total && total[t]) || 0)}</b>
      ${round ? `<em>+${W.fmtNum(round[t] || 0)} nesta rodada</em>` : ""}
    </div>`;
    return side(my, "blue") + '<div class="duel-x">×</div>' + side(other, "red");
  }

  function updateResultButton(g) {
    const b = $("btn-mp-next");
    b.disabled = !isHost();
    b.textContent = !isHost() ? "Aguardando o host…" : g.round >= g.total ? "Ver resultado final 🏁" : "Próxima rodada ➜";
  }
  $("btn-mp-next").onclick = hostNext;

  // ---------- Fim de jogo ----------
  function showFinal(g) {
    clearInterval(timerId);
    W.clearPano();
    W.show("mp-final");
    if (!finalMap) finalMap = W.makeMap("mp-final-map");
    finalMap.invalidateSize();
    finalMap.eachLayer((l) => { if (!(l instanceof L.TileLayer)) finalMap.removeLayer(l); });
    const pts = g.locs.map(([lat, lng, name], i) => {
      L.marker([lat, lng], { icon: W.realIcon(i + 1) }).addTo(finalMap).bindTooltip(esc(name));
      return [lat, lng];
    });
    const pad = window.innerWidth > 900 ? document.querySelector("#screen-mp-final .side-card").offsetWidth + 48 : 40;
    finalMap.fitBounds(L.latLngBounds(pts), { paddingTopLeft: [60, 60], paddingBottomRight: [pad, 60], maxZoom: 6 });

    const my = refTeam(), other = my === "A" ? "B" : "A";
    const s = g.scores || { A: 0, B: 0 };
    $("mpf-title").textContent = s[my] > s[other] ? "🏆 Seu time venceu!" : s[my] < s[other] ? "Seu time perdeu… revanche?" : "🤝 Empate!";
    $("mpf-duel").innerHTML = duelHtml(my, other, null, s);

    // Total e melhor rodada de cada jogador
    const tot = {};
    Object.keys(g.roster).forEach((id) => (tot[id] = { total: 0, best: 0 }));
    Object.values(g.results || {}).forEach((r) => {
      if (!r || !r.players) return;
      Object.keys(r.players).forEach((id) => {
        if (!tot[id]) return;
        tot[id].total += r.players[id].pts;
        tot[id].best = Math.max(tot[id].best, r.players[id].pts);
      });
    });
    $("mpf-rows").innerHTML = Object.keys(tot)
      .sort((a, b) => tot[b].total - tot[a].total)
      .map((id, i) => `<tr><td><span class="dot ${colorOf(g.roster[id].team)}"></span></td><td>${i === 0 ? "🥇 " : ""}${esc(g.roster[id].name)}${id === pid ? " <small>(você)</small>" : ""}</td><td>${W.fmtNum(tot[id].best)}</td><td>${W.fmtNum(tot[id].total)}</td></tr>`)
      .join("");
  }

  function updateFinalButtons() {
    $("btn-mp-lobby").classList.toggle("hidden", !isHost());
  }
  $("btn-mp-lobby").onclick = backToLobby;
  $("btn-mp-exit").onclick = () => leave();

  // ---------- Teclado (Espaço/Enter) ----------
  function key(e) {
    const active = document.querySelector(".screen.active").id;
    if (active === "screen-game" && myGuess && !locked) { e.preventDefault(); submit(); }
    else if (active === "screen-mp-result" && isHost()) { e.preventDefault(); hostNext(); }
  }

  // ---------- Tela de entrar/criar ----------
  function toast(msg) {
    const t = $("toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(t._h);
    t._h = setTimeout(() => t.classList.remove("show"), 4000);
  }
  function showError(msg) { $("mp-error").textContent = msg || ""; }

  async function withBusy(btn, fn) {
    if (!myName()) { showError("Digite seu nome primeiro."); $("mp-name").focus(); return; }
    showError("");
    const txt = btn.innerHTML; // guarda o ícone junto com o texto
    btn.disabled = true; btn.textContent = "Conectando…";
    try { await fn(); } catch (e) { showError(e.message || String(e)); }
    finally { btn.disabled = false; btn.innerHTML = txt; }
  }

  $("mp-name").value = localStorage.getItem("wa-name") || "";
  $("mp-code").addEventListener("input", (e) => (e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "")));
  $("btn-mp").onclick = () => { showError(""); W.show("mp"); setTimeout(() => $(myName() ? "mp-code" : "mp-name").focus(), 50); };
  $("btn-mp-back").onclick = () => W.show("home");
  $("btn-create").onclick = (e) => withBusy(e.currentTarget, createRoom);
  $("btn-join").onclick = (e) => withBusy(e.currentTarget, () => {
    const c = $("mp-code").value.trim();
    if (c.length !== 5) throw new Error("O código da sala tem 5 letras/números.");
    return enterRoom(c);
  });
  $("mp-code").addEventListener("keydown", (e) => { if (e.key === "Enter") $("btn-join").click(); });
  $("btn-start").onclick = startMatch;
  $("btn-leave").onclick = () => leave();
  $("btn-invite").onclick = async () => {
    const link = location.href.split("?")[0] + "?sala=" + code;
    try { await navigator.clipboard.writeText(link); toast("Convite copiado! Mande o link para seus amigos."); }
    catch { prompt("Copie o convite:", link); }
  };

  // Link de convite (?sala=CÓDIGO): já abre a tela de entrar com o código preenchido
  const invited = new URLSearchParams(location.search).get("sala");
  if (invited) {
    W.show("mp");
    $("mp-code").value = invited.toUpperCase().slice(0, 5);
    setTimeout(() => $(myName() ? "btn-join" : "mp-name").focus(), 50);
  }
})();
