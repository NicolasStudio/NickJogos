// =============================================================
//  Pintando o 7 — desenhe e adivinhe, multijogador online (Firebase)
// -------------------------------------------------------------
//  Usa o mesmo projeto Firebase do GeoChute (Js/JsGeoChute/firebase-config.js),
//  na mesma área "rooms" — as salas deste jogo são marcadas com jogo: "pintando7".
//
//  rooms/{CÓDIGO}
//    jogo      : "pintando7"
//    host      : id do jogador que criou a sala
//    status    : "lobby" | "game"
//    settings  : { rodadas, tempo, temas: [...] }
//    players   : { id: { name, at } }             (some sozinho quando o jogador cai)
//    game      : { roster, ordem: [ids], total, turno, fase, desenhista, fimEscolha, inicio, fimEm, fimRevela,
//                  dica: { forma, h, sal, rev: { i: letra } }, acertos: { turno: { id: ts } },
//                  palavras: { turno: "palavra" }, pontos: { id: n }, ganhos: { turno: { id: n } } }
//    tracos    : { turno: { chave: { c: cor, w: espessura, p: { 0: "x,y,x,y", 1: "..." } } } }
//    palpites  : { turno: { chave: { id, t, q?, ok? } } }
//
//  Fases do turno: "escolhendo" → "desenhando" → "revelando" (→ "final").
//  A palavra NÃO vai para o banco enquanto o turno corre: o desenhista publica só a
//  "forma" (tracinhos) e um hash com sal. Cada palpite é conferido no aparelho de quem
//  chuta. O desenhista revela a palavra quando o turno acaba.
//  O host apita: encerra o turno (tempo, todos acertaram ou desenhista saiu), soma os
//  pontos e passa a vez.
// =============================================================
(() => {
  const SDK = "https://www.gstatic.com/firebasejs/10.12.2/";
  const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sem O/0, I/1
  const JOGO = "pintando7";
  const TEMAS = window.P7_TEMAS || {};
  const ESCOLHA_MS = 15000;   // tempo para o desenhista escolher a palavra
  const REVELA_MS = 6000;    // tela "a palavra era…"
  const TOLERANCIA_MS = 1200;
  const W = 800, H = 600;    // resolução lógica do quadro (igual para todos)
  const CORES = ["#1b1f3b", "#ffffff", "#8d93ab", "#e63946", "#f4a261", "#ffd166", "#2e9d57", "#0b6e4f",
    "#4cc9f0", "#1d4ed8", "#7b2cbf", "#ff70a6", "#8b5a2b", "#f6c9a0"];
  const TAMANHOS = [3, 7, 14, 28];
  const MEDALHAS = ["🥇", "🥈", "🥉"];

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const posTxt = (i) => MEDALHAS[i] || `${i + 1}º`;
  // minúsculas, sem acento e sem pontuação; a chave ignora espaços e hífens
  const norm = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  const chave = (s) => norm(s).replace(/ /g, "");
  const fmtSeg = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
  const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  // hash curto (cyrb53): só para comparar palpites sem publicar a palavra
  function hash(str) {
    let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (let i = 0; i < str.length; i++) {
      const ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
  }

  // distância de edição (para o aviso de "quase lá")
  function distancia(a, b) {
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++)
      for (let j = 1; j <= b.length; j++)
        d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
  }

  // Identidade do jogador nesta aba (sessionStorage: dá para testar com duas abas)
  const pid = sessionStorage.getItem("p7-pid") || (() => {
    const id = "p" + Math.random().toString(36).slice(2, 10);
    sessionStorage.setItem("p7-pid", id);
    return id;
  })();

  let db = null, offset = 0;
  let ref = null, code = null, room = null, viewKey = null, apitado = null;
  let ouvintes = [], turnoOuvido = null, renderAgendado = false, carregados = new Set();
  let opcoes = null, palavraSecreta = null, quaseVistos = new Set(), revelando = null;

  const agora = () => Date.now() + offset;
  const isHost = () => room && room.host === pid;
  const players = () => (room && room.players) || {};
  const ativos = (g) => g.ordem.filter((id) => players()[id]);
  const nomeDe = (id) => esc((room.game && room.game.roster[id] && room.game.roster[id].name) || (players()[id] && players()[id].name) || "?");
  const souDesenhista = () => room && room.game && room.game.desenhista === pid;
  const acertosDo = (g, t = g.turno) => (g.acertos && g.acertos[t]) || {};
  // o Firebase devolve como array um objeto de chaves 0, 1, 2…: lê os dois jeitos, sem buracos
  const entradas = (o) => Object.entries(o || {}).filter(([, v]) => v != null);
  const chaveSegredo = (g, t = g.turno) => `p7-palavra-${g.id}-${t}`;

  // ---------- Firebase ----------
  const loadScript = (src) => new Promise((ok, fail) => {
    const s = document.createElement("script");
    s.src = src; s.onload = ok;
    s.onerror = () => fail(new Error("Não foi possível conectar. Verifique sua internet."));
    document.head.appendChild(s);
  });

  async function initFirebase() {
    if (db) return db;
    if (!window.FIREBASE_CONFIG) throw new Error("O multijogador não está configurado (firebase-config.js).");
    if (!window.firebase) {
      await loadScript(SDK + "firebase-app-compat.js");
      await loadScript(SDK + "firebase-database-compat.js");
    }
    if (!firebase.apps.length) firebase.initializeApp(window.FIREBASE_CONFIG);
    db = firebase.database();
    db.ref(".info/serverTimeOffset").on("value", (s) => (offset = s.val() || 0));
    return db;
  }

  // ---------- Telas, avisos e confirmação ----------
  function mostrar(nome) {
    document.querySelectorAll(".tela").forEach((t) => t.classList.toggle("escondido", t.id !== "tela-" + nome));
    document.body.classList.toggle("jogando", nome === "jogo"); // título compacto: o quadro cabe na tela
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function toast(msg) {
    const t = $("toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(t._h);
    t._h = setTimeout(() => t.classList.remove("show"), 4000);
  }

  function confirmar({ icone, titulo, texto, ok, cancelar }) {
    return new Promise((resolve) => {
      $("modalIcone").textContent = icone;
      $("modalTitulo").textContent = titulo;
      $("modalTexto").textContent = texto;
      $("modalOk").textContent = ok;
      $("modalCancelar").textContent = cancelar;
      $("modal").classList.remove("escondido");
      const fim = (v) => {
        $("modal").classList.add("escondido");
        $("modalOk").onclick = $("modalCancelar").onclick = $("modal").onclick = null;
        resolve(v);
      };
      $("modalOk").onclick = () => fim(true);
      $("modalCancelar").onclick = () => fim(false);
      $("modal").onclick = (e) => { if (e.target === $("modal")) fim(false); };
      $("modalOk").focus();
    });
  }

  // ---------- Entrar / criar / sair ----------
  function genCode() { let c = ""; for (let i = 0; i < 5; i++) c += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]; return c; }
  function meuNome() { return $("mpNome").value.trim().slice(0, 16); }
  function exigirNome() {
    if (meuNome()) return;
    $("mpNome").focus();
    throw new Error("Digite seu nome para jogar.");
  }

  async function criarSala() {
    exigirNome();
    await initFirebase();
    for (let i = 0; i < 8; i++) {
      const c = genCode();
      const res = await db.ref("rooms/" + c).transaction((cur) => (cur ? undefined : {
        jogo: JOGO, host: pid, status: "lobby", createdAt: firebase.database.ServerValue.TIMESTAMP,
        settings: { rodadas: 2, tempo: 80, temas: Object.keys(TEMAS) },
      }));
      if (res.committed) return entrar(c);
    }
    throw new Error("Não foi possível criar a sala. Tente de novo.");
  }

  async function entrar(c) {
    exigirNome();
    c = String(c || "").trim().toUpperCase();
    if (!/^[A-Z0-9]{5}$/.test(c)) throw new Error("Digite o código de 5 letras da sala.");
    await initFirebase();
    const r = (await db.ref("rooms/" + c).once("value")).val();
    if (!r) throw new Error("Sala não encontrada. Confira o código.");
    if (r.jogo !== JOGO) throw new Error("Esse código não é de uma sala do Pintando o 7.");
    if (r.status !== "lobby" && !(r.game && r.game.roster && r.game.roster[pid])) throw new Error("Essa partida já começou. Espere ela acabar e tente de novo.");
    code = c; ref = db.ref("rooms/" + c);
    room = { host: r.host, status: r.status, settings: r.settings, players: r.players, game: r.game };
    const me = ref.child("players/" + pid);
    await me.set({ name: meuNome(), at: (r.players && r.players[pid] && r.players[pid].at) || firebase.database.ServerValue.TIMESTAMP });
    me.onDisconnect().remove();
    if (r.host === pid) ref.onDisconnect().remove(); // host caiu = sala encerrada
    localStorage.setItem("p7-nome", meuNome());
    history.replaceState(null, "", location.pathname + "?sala=" + c);
    viewKey = null; carregados = new Set();
    // ouve cada parte da sala separada: o desenho e o chat não fazem a sala toda ser relida
    ["host", "status", "settings", "players", "game"].forEach((k) => {
      const cb = (s) => {
        room[k] = s.val();
        carregados.add(k);
        if (k === "host" && !room.host) return sair("A sala foi encerrada pelo host.");
        agendarRender();
      };
      ref.child(k).on("value", cb);
      ouvintes.push(() => ref.child(k).off("value", cb));
    });
  }

  function largarTurno() {
    if (turnoOuvido == null || !ref) return;
    ref.child("tracos/" + turnoOuvido).off();
    ref.child("palpites/" + turnoOuvido).off();
    turnoOuvido = null;
  }

  async function sair(msg) {
    const r = ref, eraHost = isHost();
    largarTurno();
    ouvintes.forEach((f) => f());
    ouvintes = [];
    ref = null;
    if (r) {
      try {
        if (eraHost) { await r.onDisconnect().cancel(); await r.remove(); }
        else {
          await r.child("players/" + pid).onDisconnect().cancel();
          await r.child("players/" + pid).remove();
        }
      } catch (e) { /* sala já não existe */ }
    }
    room = null; code = null; viewKey = null; apitado = null; opcoes = null; palavraSecreta = null;
    history.replaceState(null, "", location.pathname);
    mostrar("inicio");
    if (msg) toast(msg);
  }

  async function confirmarSaida() {
    const sim = await confirmar({
      icone: "🚪", titulo: "Sair da sala?",
      texto: isHost() ? "Você é o host: a sala será fechada para todos." : "Você pode voltar depois pelo código ou link de convite, quando a partida acabar.",
      ok: "Sair", cancelar: "Ficar",
    });
    if (sim && ref) sair();
  }

  // ---------- Reação a qualquer mudança na sala ----------
  function agendarRender() {
    if (renderAgendado) return;
    renderAgendado = true;
    setTimeout(() => {
      renderAgendado = false;
      if (!ref || !room || !room.host || carregados.size < 5) return; // espera todas as partes chegarem
      if (!room.players || !room.players[pid]) return sair("Você saiu da sala.");
      if (room.status === "lobby") renderSala();
      else renderPartida();
      if (isHost()) hostConferir();
    }, 0);
  }

  // ---------- Sala ----------
  function renderSala() {
    if (viewKey !== "sala") { viewKey = "sala"; apitado = null; largarTurno(); fecharOverlays(); mostrar("sala"); }
    const st = room.settings || {}, host = isHost();
    $("salaCodigo").textContent = code;

    const ids = Object.keys(players()).sort((a, b) => (players()[a].at || 0) - (players()[b].at || 0));
    $("salaQtd").textContent = ids.length;
    $("salaJogadores").innerHTML = ids.map((id) => {
      const p = players()[id];
      return `<li class="${id === pid ? "eu" : ""}">
        <span class="avatar">${esc((p.name || "?").charAt(0).toUpperCase())}</span>
        <b>${esc(p.name || "?")}</b>
        ${id === room.host ? '<span class="tag" title="Host da sala">👑</span>' : ""}
        ${id === pid ? '<span class="tag voce">você</span>' : ""}
      </li>`;
    }).join("");

    const temas = st.temas || [];
    $("salaTemas").classList.toggle("readonly", !host);
    $("salaTemas").innerHTML = Object.keys(TEMAS).map((t) =>
      `<button class="chip ${temas.includes(t) ? "on" : ""}" data-tema="${esc(t)}" ${host ? "" : "disabled"}>${esc(t)}</button>`).join("");

    [["salaRodadas", st.rodadas], ["salaTempo", st.tempo]].forEach(([id, val]) => {
      $(id).classList.toggle("readonly", !host);
      $(id).querySelectorAll("button").forEach((b) => { b.classList.toggle("on", +b.dataset.val === val); b.disabled = !host; });
    });

    const pronto = ids.length >= 2 && temas.length > 0;
    $("btnIniciar").classList.toggle("escondido", !host);
    $("btnIniciar").disabled = !pronto;
    $("salaStatus").textContent = !host ? "Aguardando o host iniciar a partida…"
      : ids.length < 2 ? "Mande o convite: precisa de pelo menos mais 1 jogador."
      : !temas.length ? "Escolha pelo menos 1 tema."
      : `Tudo pronto! Cada um vai desenhar ${st.rodadas}x. Clique em Iniciar quando quiser.`;
  }

  function alternarTema(t) {
    if (!isHost() || room.status !== "lobby") return;
    const atual = room.settings.temas || [];
    ref.child("settings/temas").set(atual.includes(t) ? atual.filter((x) => x !== t) : [...atual, t]);
  }

  function iniciarPartida() {
    if (!isHost()) return;
    const st = room.settings, temas = st.temas || [];
    const ids = Object.keys(players()).sort((a, b) => (players()[a].at || 0) - (players()[b].at || 0));
    if (ids.length < 2 || !temas.length) return;
    const roster = {}, pontos = {};
    ids.forEach((id) => { roster[id] = { name: players()[id].name || "?" }; pontos[id] = 0; });
    ref.update({
      status: "game", tracos: null, palpites: null,
      game: {
        id: Math.random().toString(36).slice(2, 10), roster, pontos, ordem: ids, total: st.rodadas * ids.length, tempo: st.tempo, temas,
        turno: 0, fase: "escolhendo", desenhista: ids[0], fimEscolha: agora() + ESCOLHA_MS,
      },
    });
  }

  // ---------- Partida ----------
  function renderPartida() {
    const g = room.game;
    if (!g) return;
    if (!g.roster[pid]) return sair("A partida começou sem você. Entre de novo quando ela acabar.");
    if (viewKey === "sala" || viewKey === null) { mostrar("jogo"); limparQuadro(); }
    if (g.fase === "final") {
      if (viewKey !== "final") { largarTurno(); fecharOverlays(); mostrar("final"); }
      viewKey = "final";
      return renderFinal(g);
    }
    if (viewKey === "final") mostrar("jogo");
    if (turnoOuvido !== g.turno) ouvirTurno(g.turno);
    viewKey = `${g.fase}-${g.turno}`;
    if (souDesenhista() && !palavraSecreta) palavraSecreta = sessionStorage.getItem(chaveSegredo(g));

    $("rodadaTxt").textContent = `${Math.floor(g.turno / g.ordem.length) + 1}/${g.total / g.ordem.length}`;
    renderJogadores(g);
    renderDica(g);
    renderOverlay(g);
    renderFerramentas(g);
    renderChatInput(g);
    if (souDesenhista()) desenhistaConferir(g);
    tick();
  }

  function renderJogadores(g) {
    const ac = acertosDo(g), ganhos = g.fase === "revelando" ? ((g.ganhos && g.ganhos[g.turno]) || {}) : ganhosDoTurno(g);
    const ids = [...g.ordem].sort((a, b) => (g.pontos[b] || 0) - (g.pontos[a] || 0));
    $("listaJogadores").innerHTML = ids.map((id, i) => {
      const fora = !players()[id], des = id === g.desenhista, ok = !!ac[id];
      const ganho = ganhos[id] || 0;
      return `<li class="${id === pid ? "eu" : ""} ${fora ? "fora" : ""} ${des ? "desenhando" : ""} ${ok ? "acertou" : ""}">
        <span class="pos">${posTxt(i)}</span>
        <span class="quem"><b>${nomeDe(id)}${id === pid ? " <small>(você)</small>" : ""}</b>
          <small>${g.pontos[id] || 0} pts${ganho ? ` <em>+${ganho}</em>` : ""}</small></span>
        <span class="icone">${fora ? "🚪" : des ? "✏️" : ok ? "✅" : ""}</span>
      </li>`;
    }).join("");
  }

  // pontos do turno: quem acerta ganha mais quanto mais cedo; o desenhista, a média do que os outros ganharam
  function ganhosDoTurno(g) {
    const ac = acertosDo(g), out = {};
    if (!g.inicio) return out;
    const dur = Math.max(1, g.fimEm - g.inicio);
    const ordemAc = Object.keys(ac).sort((a, b) => ac[a] - ac[b]);
    let soma = 0;
    ordemAc.forEach((id, k) => {
      const resto = Math.min(1, Math.max(0, (g.fimEm - ac[id]) / dur));
      const pts = 20 + Math.round(70 * resto) + Math.max(0, 10 - 3 * k); // bônus para os primeiros
      out[id] = pts; soma += pts;
    });
    const adivinhadores = g.ordem.filter((id) => id !== g.desenhista).length;
    if (ordemAc.length && adivinhadores) out[g.desenhista] = Math.round(soma / adivinhadores);
    return out;
  }

  function renderDica(g) {
    const d = g.dica;
    $("dicaPalavra").classList.toggle("minha", souDesenhista() && !!palavraSecreta);
    if (g.fase === "escolhendo" || !d) { $("dicaPalavra").innerHTML = '<span class="espera">…</span>'; $("dicaInfo").textContent = ""; return; }
    if (g.fase === "revelando" && g.palavras && g.palavras[g.turno]) {
      $("dicaPalavra").innerHTML = esc(g.palavras[g.turno]);
      $("dicaInfo").textContent = "";
      return;
    }
    if (souDesenhista() && palavraSecreta) {
      $("dicaPalavra").innerHTML = esc(palavraSecreta);
      $("dicaInfo").textContent = "desenhe isso!";
      return;
    }
    const rev = d.rev || {};
    $("dicaPalavra").innerHTML = [...d.forma].map((ch, i) =>
      ch === "_" ? `<span class="letra ${rev[i] ? "rev" : ""}">${rev[i] ? esc(rev[i]) : ""}</span>` : ch === " " ? '<span class="gap"></span>' : `<span class="sep">${esc(ch)}</span>`).join("");
    const letras = [...d.forma].filter((c) => c === "_").length;
    $("dicaInfo").textContent = `${letras} letras`;
  }

  function fecharOverlays() { $("overlay").classList.add("escondido"); }

  function renderOverlay(g) {
    const ov = $("overlay");
    if (g.fase === "escolhendo") {
      ov.classList.remove("escondido");
      if (souDesenhista()) {
        if (!opcoes || opcoes.turno !== g.turno) opcoes = { turno: g.turno, lista: sortearOpcoes(g) };
        $("overlayConteudo").innerHTML = `<h2>Sua vez de desenhar!</h2><p>Escolha uma palavra:</p>
          <div class="opcoes">${opcoes.lista.map((p, i) => `<button class="botao opcao" data-op="${i}">${esc(p)}</button>`).join("")}</div>
          <small class="contagem" id="contagemEscolha"></small>`;
      } else {
        $("overlayConteudo").innerHTML = `<h2>${nomeDe(g.desenhista)} está escolhendo uma palavra…</h2>
          <div class="lapis">✏️</div><small class="contagem" id="contagemEscolha"></small>`;
      }
    } else if (g.fase === "revelando") {
      ov.classList.remove("escondido");
      const ganhos = (g.ganhos && g.ganhos[g.turno]) || {}, palavra = g.palavras && g.palavras[g.turno];
      const ids = g.ordem.filter((id) => ganhos[id]).sort((a, b) => ganhos[b] - ganhos[a]);
      const k = `rev-${g.turno}-${palavra || ""}-${ids.length}`;
      if (revelando === k) return;
      revelando = k;
      $("overlayConteudo").innerHTML = `<small>A palavra era</small>
        <h2 class="revelada">${palavra ? esc(palavra) : "?"}</h2>
        ${!palavra && !players()[g.desenhista] ? "<p>(o desenhista saiu da sala)</p>" : ""}
        ${ids.length ? `<ul class="ganhos">${ids.map((id) => `<li><b>${nomeDe(id)}</b>${id === g.desenhista ? " ✏️" : ""}<span>+${ganhos[id]}</span></li>`).join("")}</ul>`
          : "<p>Ninguém acertou dessa vez! 😅</p>"}`;
    } else {
      ov.classList.add("escondido");
      revelando = null;
    }
  }

  function sortearOpcoes(g) {
    const usadas = new Set(entradas(g.palavras).map(([, p]) => chave(p)));
    const vistas = new Set(JSON.parse(localStorage.getItem("p7-vistas") || "[]"));
    const todas = [...new Set((g.temas || Object.keys(TEMAS)).flatMap((t) => TEMAS[t] || []))].filter((p) => p && p.trim() && !usadas.has(chave(p)));
    const novas = todas.filter((p) => !vistas.has(chave(p)));
    const base = novas.length >= 3 ? novas : todas;
    return shuffle(base).slice(0, 3);
  }

  async function escolherPalavra(p) {
    const g = room && room.game;
    if (!g || g.fase !== "escolhendo" || !souDesenhista()) return;
    palavraSecreta = p;
    sessionStorage.setItem(chaveSegredo(g), p);
    const vistas = JSON.parse(localStorage.getItem("p7-vistas") || "[]");
    vistas.push(chave(p));
    localStorage.setItem("p7-vistas", JSON.stringify(vistas.slice(-300)));
    const sal = Math.random().toString(36).slice(2, 10);
    const forma = [...p].map((ch) => (/[a-zà-ÿ0-9]/i.test(ch) ? "_" : ch === " " ? " " : ch)).join("");
    const inicio = agora();
    await ref.child("game").update({
      fase: "desenhando", inicio, fimEm: inicio + g.tempo * 1000,
      dica: { forma, sal, h: hash(sal + "|" + chave(p)) },
    });
  }

  // o desenhista: escolhe sozinho se o tempo de escolha acabar, revela letras com o tempo,
  // avisa quem está "quase lá" e publica a palavra quando o turno acaba
  function desenhistaConferir(g) {
    const t = agora();
    if (!palavraSecreta) palavraSecreta = sessionStorage.getItem(chaveSegredo(g));
    if (g.fase === "escolhendo" && opcoes && opcoes.turno === g.turno && t >= g.fimEscolha && !palavraSecreta) {
      escolherPalavra(opcoes.lista[0]);
    } else if (g.fase === "desenhando" && palavraSecreta && g.dica) {
      const letras = [...g.dica.forma].map((c, i) => (c === "_" ? i : -1)).filter((i) => i >= 0);
      const rev = g.dica.rev || {}, ja = entradas(rev).length;
      const frac = (t - g.inicio) / (g.fimEm - g.inicio);
      const querer = letras.length < 4 ? 0 : frac >= 0.75 ? 2 : frac >= 0.5 ? 1 : 0;
      if (ja < Math.min(querer, letras.length - 2)) {
        const livres = letras.filter((i) => !rev[i]);
        const i = livres[Math.floor(Math.random() * livres.length)];
        ref.child(`game/dica/rev/${i}`).set([...palavraSecreta][i].toUpperCase());
      }
    } else if (g.fase === "revelando" && palavraSecreta && !(g.palavras && g.palavras[g.turno])) {
      ref.child(`game/palavras/${g.turno}`).set(palavraSecreta);
    }
  }

  // ---------- Relógio ----------
  function tick() {
    const g = room && room.game;
    if (!g || room.status !== "game" || g.fase === "final") return;
    const t = agora();
    if (g.fase === "escolhendo") {
      $("cronometro").textContent = fmtSeg(g.tempo * 1000);
      $("cronometro").classList.remove("alerta");
      const c = $("contagemEscolha");
      if (c) c.textContent = `${Math.max(0, Math.ceil((g.fimEscolha - t) / 1000))}s`;
      if (souDesenhista()) desenhistaConferir(g);
    } else if (g.fase === "desenhando") {
      const falta = g.fimEm - t;
      $("cronometro").textContent = fmtSeg(falta);
      $("cronometro").classList.toggle("alerta", falta <= 10000);
      if (souDesenhista()) desenhistaConferir(g);
    } else {
      $("cronometro").textContent = "0:00";
      $("cronometro").classList.remove("alerta");
    }
  }
  setInterval(tick, 250);

  // ---------- Host: encerra o turno e passa a vez ----------
  function hostConferir() {
    if (!ref || !isHost() || !room || room.status !== "game") return;
    const g = room.game;
    if (!g || g.fase === "final") return;
    const t = agora(), k = `${g.fase}-${g.turno}`;
    if (apitado === k) return;
    const desenhistaSaiu = !players()[g.desenhista];
    if (g.fase === "escolhendo") {
      if (desenhistaSaiu || t >= g.fimEscolha + 5000) { apitado = k; passarVez(g); }
    } else if (g.fase === "desenhando") {
      const ac = acertosDo(g), outros = ativos(g).filter((id) => id !== g.desenhista);
      const todos = outros.length > 0 && outros.every((id) => ac[id]);
      if (desenhistaSaiu || todos || t >= g.fimEm + TOLERANCIA_MS) {
        apitado = k;
        const ganhos = ganhosDoTurno(g), pontos = {};
        g.ordem.forEach((id) => (pontos[id] = (g.pontos[id] || 0) + (ganhos[id] || 0)));
        ref.child("game").update({ fase: "revelando", fimRevela: t + REVELA_MS, pontos, ["ganhos/" + g.turno]: ganhos });
      }
    } else if (g.fase === "revelando") {
      if (t >= g.fimRevela) { apitado = k; passarVez(g); }
    }
  }
  setInterval(hostConferir, 400);

  function passarVez(g) {
    const prox = g.turno + 1;
    const limpar = { [`tracos/${g.turno}`]: null, [`palpites/${g.turno}`]: null };
    if (prox >= g.total) return ref.update({ ...limpar, "game/fase": "final" });
    // pula quem saiu da sala
    let turno = prox;
    while (turno < g.total && !players()[g.ordem[turno % g.ordem.length]]) turno++;
    if (turno >= g.total) return ref.update({ ...limpar, "game/fase": "final" });
    ref.update({
      ...limpar,
      "game/turno": turno, "game/fase": "escolhendo", "game/desenhista": g.ordem[turno % g.ordem.length],
      "game/fimEscolha": agora() + ESCOLHA_MS, "game/dica": null, "game/inicio": null, "game/fimEm": null, "game/fimRevela": null,
    });
  }

  function voltarSala() {
    if (isHost()) ref.update({ status: "lobby", game: null, tracos: null, palpites: null });
  }

  // ---------- Placar final ----------
  function renderFinal(g) {
    const linhas = g.ordem.map((id) => {
      let acertos = 0;
      entradas(g.ganhos).forEach(([t, gg]) => { if (gg[id] && g.ordem[t % g.ordem.length] !== id) acertos++; });
      return { id, pts: g.pontos[id] || 0, acertos };
    }).sort((a, b) => b.pts - a.pts || b.acertos - a.acertos);
    const top = linhas[0], empatados = linhas.filter((l) => l.pts === top.pts);
    $("finalCampeao").innerHTML = empatados.length > 1
      ? `🤝 Empate entre <b>${empatados.map((l) => nomeDe(l.id)).join("</b> e <b>")}</b> com <b>${top.pts}</b> pontos!`
      : `🏆 <b>${nomeDe(top.id)}</b> venceu com <b>${top.pts}</b> pontos!`;
    $("finalLinhas").innerHTML = linhas.map((l, i) => `
      <tr class="${l.id === pid ? "eu" : ""}">
        <td>${l.pts === top.pts ? MEDALHAS[0] : posTxt(i)}</td>
        <td>${nomeDe(l.id)}${l.id === pid ? " (você)" : ""}${players()[l.id] ? "" : " <small>(saiu)</small>"}</td>
        <td>${l.acertos}</td>
        <td><b>${l.pts}</b></td>
      </tr>`).join("");
    const palavras = entradas(g.palavras).sort((a, b) => a[0] - b[0]);
    $("finalPalavras").innerHTML = palavras.map(([t, p]) =>
      `<li><b>${esc(p)}</b> <small>por ${nomeDe(g.ordem[t % g.ordem.length])}</small></li>`).join("");
    $("btnVoltarSala").classList.toggle("escondido", !isHost());
    $("finalStatus").textContent = isHost() ? "" : "O host pode voltar todos para a sala para jogar de novo.";
  }

  // =============================================================
  //  Quadro: desenho ao vivo
  // =============================================================
  const canvas = $("quadro"), ctx = canvas.getContext("2d");
  canvas.width = W; canvas.height = H;
  let tracos = {};          // chave -> { c, w, pts: [x,y,...], feitos }
  let meus = new Set();     // traços que este aparelho desenhou (já estão na tela)
  let caneta = { c: CORES[0], w: TAMANHOS[1], borracha: false };
  let atual = null;         // traço sendo desenhado agora: { k, buf, n, ult }
  let redesenhoAgendado = false;

  function limparQuadro() {
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, W, H);
  }

  function segmento(t, de) {
    const p = t.pts;
    ctx.strokeStyle = ctx.fillStyle = t.c;
    ctx.lineWidth = t.w;
    ctx.lineCap = ctx.lineJoin = "round";
    if (p.length === 2 && de === 0) { // um clique: bolinha
      ctx.beginPath(); ctx.arc(p[0], p[1], t.w / 2, 0, Math.PI * 2); ctx.fill();
      return;
    }
    const ini = Math.max(0, de - 2);
    ctx.beginPath();
    ctx.moveTo(p[ini], p[ini + 1]);
    for (let i = ini + 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]);
    ctx.stroke();
  }

  function redesenharTudo() {
    if (redesenhoAgendado) return;
    redesenhoAgendado = true;
    requestAnimationFrame(() => {
      redesenhoAgendado = false;
      limparQuadro();
      Object.keys(tracos).sort().forEach((k) => { segmento(tracos[k], 0); tracos[k].feitos = tracos[k].pts.length; });
    });
  }

  const pontosDe = (v) => entradas(v && v.p).sort((a, b) => a[0] - b[0])
    .flatMap(([, pedaco]) => String(pedaco).split(",").filter(Boolean).map(Number));

  function aoTraco(s) {
    const v = s.val(), k = s.key;
    if (!v) return;
    const t = tracos[k] || (tracos[k] = { c: v.c, w: v.w, pts: [], feitos: 0 });
    t.pts = pontosDe(v);
    if (meus.has(k)) { t.feitos = t.pts.length; return; } // já está na tela de quem desenhou
    if (t.pts.length > t.feitos) { segmento(t, t.feitos); t.feitos = t.pts.length; }
  }

  function ouvirTurno(turno) {
    largarTurno();
    turnoOuvido = turno;
    tracos = {}; meus = new Set(); atual = null; quaseVistos = new Set();
    palavraSecreta = null; opcoes = null;
    limparQuadro();
    const rt = ref.child("tracos/" + turno);
    rt.on("child_added", aoTraco);
    rt.on("child_changed", aoTraco);
    rt.on("child_removed", (s) => { delete tracos[s.key]; meus.delete(s.key); redesenharTudo(); });
    $("chat").innerHTML = "";
    ref.child("palpites/" + turno).on("value", (s) => renderChat(s.val() || {}));
  }

  // --- desenhando (só o desenhista) ---
  const podeDesenhar = () => room && room.game && room.game.fase === "desenhando" && souDesenhista() && agora() < room.game.fimEm;

  function posicao(e) {
    const r = canvas.getBoundingClientRect();
    return [Math.round(((e.clientX - r.left) / r.width) * W), Math.round(((e.clientY - r.top) / r.height) * H)]
      .map((v, i) => Math.max(0, Math.min(i ? H : W, v)));
  }

  function enviarPedaco() {
    if (!atual || !atual.buf.length) return;
    const pedaco = atual.buf.join(",");
    atual.buf = [];
    ref.child(`tracos/${turnoOuvido}/${atual.k}/p/${atual.n++}`).set(pedaco);
  }

  canvas.addEventListener("pointerdown", (e) => {
    if (!podeDesenhar()) return;
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    const [x, y] = posicao(e);
    const k = ref.child("tracos/" + turnoOuvido).push().key;
    const cor = caneta.borracha ? "#ffffff" : caneta.c;
    const w = caneta.borracha ? Math.max(caneta.w, 14) : caneta.w;
    meus.add(k);
    tracos[k] = { c: cor, w, pts: [x, y], feitos: 2 };
    segmento(tracos[k], 0);
    atual = { k, buf: [], n: 1, ult: [x, y], timer: setInterval(enviarPedaco, 70) };
    ref.child(`tracos/${turnoOuvido}/${k}`).set({ c: cor, w, p: { 0: `${x},${y}` } });
  });

  canvas.addEventListener("pointermove", (e) => {
    if (!atual) return;
    const [x, y] = posicao(e);
    if (Math.abs(x - atual.ult[0]) + Math.abs(y - atual.ult[1]) < 3) return;
    atual.ult = [x, y];
    atual.buf.push(x, y);
    const t = tracos[atual.k];
    t.pts.push(x, y);
    segmento(t, t.pts.length - 2);
    t.feitos = t.pts.length;
  });

  function soltar() {
    if (!atual) return;
    clearInterval(atual.timer);
    enviarPedaco();
    atual = null;
  }
  canvas.addEventListener("pointerup", soltar);
  canvas.addEventListener("pointercancel", soltar);

  function desfazer() {
    if (!podeDesenhar()) return;
    const ks = Object.keys(tracos).sort();
    const k = ks[ks.length - 1];
    if (k) ref.child(`tracos/${turnoOuvido}/${k}`).remove();
  }

  async function limparTudo() {
    if (!podeDesenhar() || !Object.keys(tracos).length) return;
    const sim = await confirmar({ icone: "🧽", titulo: "Apagar o desenho?", texto: "O quadro fica em branco para todo mundo.", ok: "Apagar", cancelar: "Voltar" });
    if (sim && podeDesenhar()) ref.child("tracos/" + turnoOuvido).remove();
  }

  // --- ferramentas ---
  function montarFerramentas() {
    $("cores").innerHTML = CORES.map((c) => `<button class="cor" data-cor="${c}" style="--c:${c}" title="${c}" aria-label="Cor ${c}"></button>`).join("");
    $("tamanhos").innerHTML = TAMANHOS.map((w) => `<button class="tam" data-tam="${w}" aria-label="Espessura ${w}"><span style="--w:${Math.min(w, 24)}px"></span></button>`).join("");
    marcarFerramentas();
  }
  function marcarFerramentas() {
    document.querySelectorAll(".cor").forEach((b) => b.classList.toggle("on", !caneta.borracha && b.dataset.cor === caneta.c));
    document.querySelectorAll(".tam").forEach((b) => b.classList.toggle("on", +b.dataset.tam === caneta.w));
    $("btnBorracha").classList.toggle("on", caneta.borracha);
  }
  function renderFerramentas(g) {
    const vez = g.fase === "desenhando" && souDesenhista();
    $("ferramentas").classList.toggle("escondido", !vez);
    $("quadroBox").classList.toggle("pode", vez);
  }

  $("cores").addEventListener("click", (e) => { const b = e.target.closest("[data-cor]"); if (b) { caneta.c = b.dataset.cor; caneta.borracha = false; marcarFerramentas(); } });
  $("tamanhos").addEventListener("click", (e) => { const b = e.target.closest("[data-tam]"); if (b) { caneta.w = +b.dataset.tam; marcarFerramentas(); } });
  $("btnBorracha").addEventListener("click", () => { caneta.borracha = !caneta.borracha; marcarFerramentas(); });
  $("btnDesfazer").addEventListener("click", desfazer);
  $("btnLimpar").addEventListener("click", limparTudo);
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && podeDesenhar()) { e.preventDefault(); desfazer(); }
  });
  montarFerramentas();

  // =============================================================
  //  Palpites (chat)
  // =============================================================
  let ultimaMsgs = {};

  function renderChat(msgs) {
    ultimaMsgs = msgs;
    const g = room && room.game;
    if (!g) return;
    const lista = Object.keys(msgs).sort().map((k) => ({ k, ...msgs[k] }));
    const box = $("chat"), embaixo = box.scrollHeight - box.scrollTop - box.clientHeight < 40;
    box.innerHTML = lista.map((m) => {
      if (m.ok) return `<li class="ok">✅ <b>${nomeDe(m.id)}</b> acertou!</li>`;
      const quase = m.q && m.id === pid;
      return `<li class="${m.id === pid ? "eu" : ""}"><b>${nomeDe(m.id)}:</b> ${esc(m.t)}${quase ? ' <span class="quase">🔥 quase lá!</span>' : ""}</li>`;
    }).join("") || '<li class="vazio">Os palpites aparecem aqui.</li>';
    if (embaixo) box.scrollTop = box.scrollHeight;
    // o desenhista avisa quem chegou perto (só a pessoa vê o aviso)
    if (souDesenhista() && palavraSecreta && g.fase === "desenhando") {
      const alvo = chave(palavraSecreta);
      lista.forEach((m) => {
        if (m.ok || m.q || quaseVistos.has(m.k)) return;
        quaseVistos.add(m.k);
        const d = distancia(chave(m.t), alvo);
        if (alvo.length >= 4 && d > 0 && d <= (alvo.length >= 8 ? 2 : 1)) ref.child(`palpites/${g.turno}/${m.k}/q`).set(true);
      });
    }
  }

  function renderChatInput(g) {
    const ac = acertosDo(g), inp = $("palpite");
    const motivo = g.fase !== "desenhando" ? "Aguarde o próximo desenho…"
      : souDesenhista() ? "Você está desenhando!"
      : ac[pid] ? "Você acertou! Aguarde os outros."
      : "";
    inp.disabled = !!motivo;
    $("btnPalpite").disabled = !!motivo;
    inp.placeholder = motivo || "Digite seu palpite…";
    if (!motivo && document.activeElement !== inp && !("ontouchstart" in window)) inp.focus();
  }

  async function enviarPalpite() {
    const g = room && room.game, inp = $("palpite");
    const txt = inp.value.trim().replace(/\s+/g, " ").slice(0, 40);
    if (!txt || !g || g.fase !== "desenhando" || souDesenhista() || acertosDo(g)[pid]) return;
    inp.value = "";
    const d = g.dica;
    const certo = d && hash(d.sal + "|" + chave(txt)) === d.h;
    if (certo) {
      await ref.child(`game/acertos/${g.turno}/${pid}`).set(firebase.database.ServerValue.TIMESTAMP);
      await ref.child(`palpites/${g.turno}`).push({ id: pid, ok: true });
      return;
    }
    ref.child(`palpites/${g.turno}`).push({ id: pid, t: txt });
  }

  // ---------- Botões e teclado ----------
  async function ocupado(btn, fn) {
    if (btn.disabled) return;
    const html = btn.innerHTML;
    btn.disabled = true;
    btn.textContent = "Conectando…";
    try { await fn(); }
    catch (e) { toast(e.message || "Algo deu errado. Tente de novo."); }
    finally { btn.disabled = false; btn.innerHTML = html; }
  }

  $("btnCriar").addEventListener("click", () => ocupado($("btnCriar"), criarSala));
  $("btnEntrar").addEventListener("click", () => ocupado($("btnEntrar"), () => entrar($("mpCodigo").value)));
  $("mpCodigo").addEventListener("keydown", (e) => { if (e.key === "Enter") $("btnEntrar").click(); });
  $("mpCodigo").addEventListener("input", (e) => (e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "")));
  $("btnConvite").addEventListener("click", async () => {
    const link = location.origin + location.pathname + "?sala=" + code;
    try { await navigator.clipboard.writeText(link); toast("Convite copiado! Mande o link para seus amigos."); }
    catch { prompt("Copie o link do convite:", link); }
  });

  $("salaTemas").addEventListener("click", (e) => { const b = e.target.closest("[data-tema]"); if (b) alternarTema(b.dataset.tema); });
  $("salaRodadas").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b && isHost()) ref.child("settings/rodadas").set(+b.dataset.val); });
  $("salaTempo").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b && isHost()) ref.child("settings/tempo").set(+b.dataset.val); });
  $("btnIniciar").addEventListener("click", iniciarPartida);

  $("overlayConteudo").addEventListener("click", (e) => {
    const b = e.target.closest("[data-op]");
    if (b && opcoes) { b.disabled = true; escolherPalavra(opcoes.lista[+b.dataset.op]); }
  });
  $("formPalpite").addEventListener("submit", (e) => { e.preventDefault(); enviarPalpite(); });

  $("btnVoltarSala").addEventListener("click", voltarSala);
  ["btnSairSala", "btnSairJogo", "btnSairFinal"].forEach((id) => $(id).addEventListener("click", confirmarSaida));

  // Link de convite (?sala=CÓDIGO): já entra se o nome estiver salvo
  $("mpNome").value = localStorage.getItem("p7-nome") || "";
  const convite = new URLSearchParams(location.search).get("sala");
  if (convite) {
    $("mpCodigo").value = convite.toUpperCase().slice(0, 5);
    if (meuNome()) $("btnEntrar").click();
    else { $("mpNome").focus(); toast(`Digite seu nome e clique em Entrar para jogar na sala ${convite.toUpperCase()}.`); }
  }
})();
