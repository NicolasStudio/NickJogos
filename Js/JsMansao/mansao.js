// =============================================================
//  Mistério na Mansão — jogo de dedução online (Firebase)
// -------------------------------------------------------------
//  Usa o mesmo projeto Firebase do GeoChute (Js/JsGeoChute/firebase-config.js),
//  na mesma área "rooms" — as salas deste jogo são marcadas com jogo: "mansao".
//
//  rooms/{CÓDIGO}
//    jogo, host, status ("lobby" | "game"), modo ("normal" | "dificil"), createdAt
//    players : { id: { name, at, pub } }    pub = chave pública (ECDH) do jogador
//    chat    : { chave: { id, t } }
//    game    : {
//      id, modo, roster: { id: { name, peao } }, ordem: [ids], vez, fase, dados, passos,
//      hostPub, cofre (sorteio inteiro, cifrado só para o host), maos: { id: cartas cifradas para o dono },
//      pos: { id: { x, y } | { sala } }, trazidos: { id: true },
//      neutros: { "s7": { sala } }   (suspeitos sem jogador que foram citados num palpite)
//      nPal, palpite: { por, s, a, c, fila: [ids], i, mostrou, carta (cifrada para quem palpitou), ninguem },
//      acusacao: { por, s, a, c }, resposta: { por, caixa }, eliminados: { id: true },
//      reveladas: { id: [cartas] }   (cartas de quem saiu, abertas para todos)
//      vencedor, solucao, log: { chave: { t, em } }
//    }
//
//  Segredo das cartas: cada jogador gera um par de chaves no navegador e publica só a
//  pública. O host sorteia e cifra a mão de cada um com a chave de quem vai recebê-la;
//  a carta mostrada num palpite vai cifrada só para quem palpitou. Assim, olhar o banco
//  não revela nada. (O aparelho do host guarda o envelope para conferir as acusações.)
//
//  Fases da vez: "rolar" → "mover" → "palpite" → "refutar" → "visto" → próxima vez.
//  Acusar pode ser feito em qualquer momento da própria vez (antes de um palpite em curso).
// =============================================================
(() => {
  const M = window.MANSAO;
  const SDK = "https://www.gstatic.com/firebasejs/10.12.2/";
  const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const JOGO = "mansao";
  const MAX_JOG = 6;
  const SALAS = Object.keys(M.COMODOS);

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const nomeCarta = (c) => (M.CARTAS[c] ? M.CARTAS[c].nome : "?");
  // carta com a arte; se a imagem não existir, fica só o nome escrito
  const htmlCarta = (c, cls = "") => {
    const k = M.CARTAS[c];
    if (!k) return "";
    return `<div class="carta carta-${k.tipo} tem-img ${cls}" title="${esc(k.nome)}"><picture><source media="(max-width: 900px)" srcset="${k.imgMobile}" type="image/webp"><img src="${k.img}" alt="${esc(k.nome)}" loading="lazy" onerror="this.closest('.carta').classList.remove('tem-img');this.parentNode.remove()"></picture><span>${esc(k.nome)}</span></div>`;
  };
  const lista = (v) => (Array.isArray(v) ? v.filter((x) => x != null) : Object.values(v || {}));

  const pid = sessionStorage.getItem("mansao-pid") || (() => {
    const id = "p" + Math.random().toString(36).slice(2, 10);
    sessionStorage.setItem("mansao-pid", id);
    return id;
  })();

  let db = null, offset = 0;
  let ref = null, code = null, room = null, viewKey = null;
  const feito = new Set();        // ações automáticas já disparadas (evita repetir)
  let minhaMao = null, maoDoJogo = null, cofreHost = null;
  let mostrado = {};              // cartas que me mostraram nesta partida: { carta: quem }

  const agora = () => Date.now() + offset;
  const isHost = () => room && room.host === pid;
  const players = () => (room && room.players) || {};
  const presente = (id) => !!players()[id];
  const nomeDe = (id) => esc((room.game && room.game.roster[id] && room.game.roster[id].name) || (players()[id] && players()[id].name) || "?");
  const daVez = (g) => g.ordem[g.vez];
  const minhaVez = (g) => g && daVez(g) === pid && g.fase !== "fim";
  const suspeitoDe = (id) => M.SUSPEITOS[room.game.roster[id].peao];

  // ---------- Criptografia (WebCrypto: ECDH P-256 + AES-GCM) ----------
  const sub = crypto.subtle;
  const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
  const deb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const CURVA = { name: "ECDH", namedCurve: "P-256" };
  let minhasChaves = null;
  const segredos = new Map();

  async function chaves() {
    if (minhasChaves) return minhasChaves;
    const salvo = sessionStorage.getItem("mansao-chave");
    if (salvo) {
      const { priv, pub } = JSON.parse(salvo);
      minhasChaves = { priv: await sub.importKey("jwk", priv, CURVA, true, ["deriveKey"]), pub: JSON.stringify(pub) };
      return minhasChaves;
    }
    const par = await sub.generateKey(CURVA, true, ["deriveKey"]);
    const priv = await sub.exportKey("jwk", par.privateKey), pub = await sub.exportKey("jwk", par.publicKey);
    sessionStorage.setItem("mansao-chave", JSON.stringify({ priv, pub }));
    minhasChaves = { priv: par.privateKey, pub: JSON.stringify(pub) };
    return minhasChaves;
  }
  async function segredoCom(pubStr) {
    if (segredos.has(pubStr)) return segredos.get(pubStr);
    const { priv } = await chaves();
    const pub = await sub.importKey("jwk", JSON.parse(pubStr), CURVA, false, []);
    const k = await sub.deriveKey({ name: "ECDH", public: pub }, priv, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
    segredos.set(pubStr, k);
    return k;
  }
  async function cifrar(pubStr, obj) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await sub.encrypt({ name: "AES-GCM", iv }, await segredoCom(pubStr), new TextEncoder().encode(JSON.stringify(obj)));
    return { iv: b64(iv), ct: b64(ct) };
  }
  async function decifrar(pubStr, caixa) {
    const pt = await sub.decrypt({ name: "AES-GCM", iv: deb64(caixa.iv) }, await segredoCom(pubStr), deb64(caixa.ct));
    return JSON.parse(new TextDecoder().decode(pt));
  }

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
    if (!window.crypto || !crypto.subtle) throw new Error("Este navegador não tem o recurso de segurança necessário. Abra o jogo pelo site (https).");
    if (!window.firebase) {
      await loadScript(SDK + "firebase-app-compat.js");
      await loadScript(SDK + "firebase-database-compat.js");
    }
    if (!firebase.apps.length) firebase.initializeApp(window.FIREBASE_CONFIG);
    db = firebase.database();
    db.ref(".info/serverTimeOffset").on("value", (s) => (offset = s.val() || 0));
    return db;
  }

  // ---------- Telas, avisos e caixas ----------
  function mostrar(nome) {
    document.querySelectorAll(".tela").forEach((t) => t.classList.toggle("escondido", t.id !== "tela-" + nome));
    document.body.classList.toggle("jogando", nome === "jogo");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function toast(msg) {
    const t = $("toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(t._h);
    t._h = setTimeout(() => t.classList.remove("show"), 4000);
  }
  // caixa genérica: html do conteúdo + botões [{ txt, cls, val }]; resolve com o val clicado
  function caixa(html, botoes, { fechavel = true } = {}) {
    return new Promise((resolve) => {
      $("caixaConteudo").innerHTML = html;
      $("caixaBotoes").innerHTML = botoes.map((b, i) => `<button class="botao ${b.cls || ""}" data-i="${i}">${b.txt}</button>`).join("");
      $("caixa").classList.remove("escondido");
      const fim = (v) => { $("caixa").classList.add("escondido"); $("caixaBotoes").onclick = $("caixa").onclick = null; resolve(v); };
      $("caixaBotoes").onclick = (e) => { const b = e.target.closest("[data-i]"); if (b) fim(botoes[+b.dataset.i].val); };
      $("caixa").onclick = (e) => { if (fechavel && e.target === $("caixa")) fim(null); };
    });
  }
  const caixaAberta = () => !$("caixa").classList.contains("escondido");
  const confirmar = (icone, titulo, texto, ok, cancelar) =>
    caixa(`<div class="caixa-icone">${icone}</div><h2>${titulo}</h2><p>${texto}</p>`, [{ txt: cancelar, cls: "sec", val: false }, { txt: ok, val: true }]);

  // ---------- Entrar / criar / sair ----------
  function genCode() { let c = ""; for (let i = 0; i < 5; i++) c += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]; return c; }
  const meuNome = () => $("mpNome").value.trim().slice(0, 16);
  function exigirNome() { if (meuNome()) return; $("mpNome").focus(); throw new Error("Digite seu nome para jogar."); }

  async function criarSala() {
    exigirNome();
    await initFirebase();
    for (let i = 0; i < 8; i++) {
      const c = genCode();
      const res = await db.ref("rooms/" + c).transaction((cur) => (cur ? undefined : {
        jogo: JOGO, host: pid, status: "lobby", modo: "normal", createdAt: firebase.database.ServerValue.TIMESTAMP,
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
    const { pub } = await chaves();
    const r = (await db.ref("rooms/" + c).once("value")).val();
    if (!r) throw new Error("Sala não encontrada. Confira o código.");
    if (r.jogo !== JOGO) throw new Error("Esse código não é de uma sala do Mistério na Mansão.");
    const voltando = r.game && r.game.roster && r.game.roster[pid];
    if (r.status !== "lobby" && !voltando) throw new Error("Essa partida já começou. Espere ela acabar e tente de novo.");
    if (!voltando && Object.keys(r.players || {}).length >= MAX_JOG) throw new Error(`A sala está cheia (máximo ${MAX_JOG} jogadores).`);
    code = c; ref = db.ref("rooms/" + c); room = r;
    const me = ref.child("players/" + pid);
    await me.set({ name: meuNome(), at: (r.players && r.players[pid] && r.players[pid].at) || firebase.database.ServerValue.TIMESTAMP, pub });
    me.onDisconnect().remove();
    if (r.host === pid) ref.onDisconnect().remove();
    localStorage.setItem("mansao-nome", meuNome());
    history.replaceState(null, "", location.pathname + "?sala=" + c);
    viewKey = null;
    ref.on("value", aoMudar);
  }

  async function sair(msg) {
    const r = ref, eraHost = isHost();
    if (r) {
      r.off("value", aoMudar);
      try {
        if (eraHost) { await r.onDisconnect().cancel(); await r.remove(); }
        else { await r.child("players/" + pid).onDisconnect().cancel(); await r.child("players/" + pid).remove(); }
      } catch (e) { /* sala já não existe */ }
    }
    ref = null; room = null; code = null; viewKey = null;
    minhaMao = maoDoJogo = cofreHost = null; mostrado = {};
    $("caixa").classList.add("escondido");
    history.replaceState(null, "", location.pathname);
    mostrar("inicio");
    if (msg) toast(msg);
  }

  async function confirmarSaida() {
    const sim = await confirmar("🚪", "Sair da sala?",
      isHost() ? "Você é o host: a sala será fechada para todos." : "Suas cartas serão mostradas para todos, para o jogo continuar.", "Sair", "Ficar");
    if (sim && ref) sair();
  }

  function aoMudar(snap) {
    const r = snap.val();
    if (!r) return sair("A sala foi encerrada pelo host.");
    room = r;
    if (!r.players || !r.players[pid]) return sair("Você saiu da sala.");
    if (r.status === "lobby") renderSala();
    else renderPartida();
    if (isHost()) hostConferir();
  }

  // ---------- Sala ----------
  function idsPorChegada() { return Object.keys(players()).sort((a, b) => (players()[a].at || 0) - (players()[b].at || 0)); }

  function renderSala() {
    if (viewKey !== "sala") { viewKey = "sala"; feito.clear(); $("caixa").classList.add("escondido"); mostrar("sala"); }
    const host = isHost(), ids = idsPorChegada();
    $("salaCodigo").textContent = code;
    $("salaQtd").textContent = ids.length;
    $("salaJogadores").innerHTML = ids.map((id, i) => {
      const p = players()[id], s = M.SUSPEITOS[i];
      return `<li class="${id === pid ? "eu" : ""}">
        <span class="peao-mini" style="--c:${s.cor}">${esc(M.letra(s))}</span>
        <span><b>${esc(p.name || "?")}</b><small>joga com ${esc(s.nome)}, ${esc(s.desc)}</small></span>
        ${id === room.host ? '<span class="tag" title="Host da sala">👑</span>' : ""}
        ${id === pid ? '<span class="tag voce">você</span>' : ""}
      </li>`;
    }).join("");
    const modo = M.MODOS[room.modo] ? room.modo : "normal";
    document.querySelectorAll("#modoOpcoes [data-modo]").forEach((b) => {
      b.classList.toggle("on", b.dataset.modo === modo);
      b.disabled = !host;
    });
    $("modoDesc").textContent = M.MODOS[modo].desc + (host ? "" : " (o host escolhe o modo)");
    const pronto = ids.length >= 2 && ids.every((id) => players()[id].pub);
    $("btnIniciar").classList.toggle("escondido", !host);
    $("btnIniciar").disabled = !pronto;
    $("salaStatus").textContent = !host ? "Aguardando o host iniciar a partida…"
      : ids.length < 2 ? "Mande o convite: precisa de pelo menos mais 1 jogador (o ideal é de 3 a 6)."
      : "Tudo pronto! Clique em Iniciar quando quiser.";
  }

  // o host sorteia o envelope e distribui as cartas, cada mão cifrada para o seu dono
  async function iniciarPartida() {
    if (!isHost()) return;
    const ids = idsPorChegada().slice(0, MAX_JOG);
    if (ids.length < 2) return;
    $("btnIniciar").disabled = true;
    const { pub: hostPub } = await chaves();
    const modo = M.MODOS[room.modo] ? room.modo : "normal";
    const suspeitos = shuffle(M.SUSPEITOS.map((_, i) => "s" + i).filter((c) => M.noModo(c, modo)));
    const armas = shuffle(M.ARMAS.map((_, i) => "a" + i).filter((c) => M.noModo(c, modo)));
    const comodos = shuffle(SALAS.map((s) => "c:" + s));
    const sol = { s: suspeitos.pop(), a: armas.pop(), c: comodos.pop() };
    // distribui monte por monte (suspeitos, depois armas, depois cômodos), em rodízio contínuo:
    // cada monte fica dividido por igual (diferença máxima de 1 carta), e quem ficou com uma
    // a menos num monte é o primeiro a receber no monte seguinte, então o total também fica igual
    const maos = {}, comeco = Math.floor(Math.random() * ids.length);
    ids.forEach((id) => (maos[id] = []));
    [...suspeitos, ...armas, ...comodos].forEach((c, i) => maos[ids[(comeco + i) % ids.length]].push(c));
    const roster = {}, pos = {}, maosCifradas = {};
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i];
      roster[id] = { name: players()[id].name || "?", peao: i };
      pos[id] = { x: M.INICIO[i][0], y: M.INICIO[i][1] };
      maosCifradas[id] = await cifrar(players()[id].pub, maos[id]);
    }
    cofreHost = { sol, maos };
    const gameId = Math.random().toString(36).slice(2, 10);
    await ref.update({
      status: "game", chat: null,
      game: {
        id: gameId, modo, roster, ordem: ids, vez: 0, fase: "rolar", pos, hostPub,
        cofre: await cifrar(hostPub, cofreHost), maos: maosCifradas, nPal: 0,
        log: { a: { t: `🔎 Um crime aconteceu na mansão! Descubra quem foi, com qual arma e em qual cômodo. (Modo ${M.MODOS[modo].nome}: ${M.MODOS[modo].desc})`, em: agora() } },
      },
    });
  }

  // ---------- Partida ----------
  async function garantirMao(g) {
    if (maoDoJogo === g.id && minhaMao) return minhaMao;
    if (!g.maos || !g.maos[pid]) return null;
    minhaMao = await decifrar(g.hostPub, g.maos[pid]);
    maoDoJogo = g.id;
    mostrado = JSON.parse(sessionStorage.getItem("mansao-mostrado-" + g.id) || "{}");
    renderMinhasCartas(g);
    renderBloco(g);
    return minhaMao;
  }

  function renderPartida() {
    const g = room.game;
    if (!g) return;
    if (!g.roster[pid]) return sair("A partida começou sem você. Entre de novo quando ela acabar.");
    if (viewKey === "sala" || viewKey === null) { mostrar("jogo"); montarTabuleiro(); }
    viewKey = "jogo-" + g.id;
    garantirMao(g).catch(() => toast("Não foi possível abrir suas cartas."));
    renderTabuleiro(g);
    renderVez(g);
    renderJogadoresPartida(g);
    renderMinhasCartas(g);
    renderBloco(g);
    renderLog(g);
    renderChat();
    acoesAutomaticas(g);
    if (!caixaAberta()) boasVindas(g);
  }

  // ----- Tabuleiro -----
  const pct = (v) => (v * 100) / M.N + "%";
  function montarTabuleiro() {
    $("rotulos").innerHTML = SALAS.map((s) => {
      const [x1, y1, x2, y2] = M.COMODOS[s].rects.reduce((a, r) => ((r[2] - r[0]) * (r[3] - r[1]) > (a[2] - a[0]) * (a[3] - a[1]) ? r : a));
      return `<span class="rotulo" style="left:${pct((x1 + x2 + 1) / 2)};top:${pct(y1 + 0.15)}">${esc(M.COMODOS[s].nome)}</span>`;
    }).join("");
  }

  // peças no tabuleiro: os jogadores e os suspeitos sem jogador que foram citados ("n-s7")
  const pecas = (g) => [...g.ordem, ...Object.keys(g.neutros || {}).map((s) => "n-" + s)];
  const posDe = (g, id) => (id.startsWith("n-") ? (g.neutros || {})[id.slice(2)] : g.pos[id]);
  function casaDoPeao(g, id) {
    const p = posDe(g, id);
    if (!p) return null;
    if (p.sala) {
      const rects = M.COMODOS[p.sala].rects;
      const [x1, y1, x2, y2] = rects.reduce((a, r) => ((r[2] - r[0]) * (r[3] - r[1]) > (a[2] - a[0]) * (a[3] - a[1]) ? r : a));
      const juntos = pecas(g).filter((o) => { const q = posDe(g, o); return q && q.sala === p.sala; }), k = juntos.indexOf(id);
      const cx = (x1 + x2 + 1) / 2, cy = (y1 + y2 + 1) / 2;
      return [cx + ((k % 3) - 1) * 1.3 - 0.5, cy + (Math.floor(k / 3) - 0.5) * 1.3 - 0.5 + 0.6];
    }
    return [p.x, p.y];
  }

  function ocupadas(g) {
    const s = new Set();
    g.ordem.forEach((id) => { const p = g.pos[id]; if (id !== pid && p && !p.sala) s.add(M.k(p.x, p.y)); });
    return s;
  }
  const alcanceAtual = (g) => (minhaVez(g) && g.fase === "mover" ? M.alcance(g.pos[pid], g.passos, ocupadas(g)) : null);

  function renderTabuleiro(g) {
    const al = alcanceAtual(g);
    let alvos = "";
    if (al) {
      al.casas.forEach((d, c) => { const [x, y] = c.split(",").map(Number); alvos += `<span class="alvo" style="left:${pct(x)};top:${pct(y)}" title="${d} passo(s)"></span>`; });
      al.salas.forEach((d, s) => M.COMODOS[s].rects.forEach(([x1, y1, x2, y2]) => {
        alvos += `<span class="alvo-sala" style="left:${pct(x1)};top:${pct(y1)};width:${pct(x2 - x1 + 1)};height:${pct(y2 - y1 + 1)}"></span>`;
      }));
    }
    $("alvos").innerHTML = alvos;
    $("tabuleiro").classList.toggle("movendo", !!al);
    // peões: reaproveita os elementos para a transição animar o movimento
    pecas(g).forEach((id) => {
      let el = $("peao-" + id);
      const neutro = id.startsWith("n-");
      const s = neutro ? M.SUSPEITOS[+id.slice(3)] : suspeitoDe(id);
      if (!el) {
        el = document.createElement("span");
        el.id = "peao-" + id; el.className = "peao" + (neutro ? " neutro" : "");
        el.style.setProperty("--c", s.cor);
        el.textContent = M.letra(s);
        $("peoes").appendChild(el);
      }
      const xy = casaDoPeao(g, id);
      if (neutro) { el.title = `${s.nome} (sem jogador)`; if (xy) { el.style.left = pct(xy[0]); el.style.top = pct(xy[1]); } return; }
      el.title = `${room.game.roster[id].name} (${s.nome})`;
      el.classList.toggle("vez", daVez(g) === id && g.fase !== "fim");
      el.classList.toggle("fora", !presente(id) || !!(g.eliminados && g.eliminados[id]));
      el.classList.toggle("eu", id === pid);
      if (xy) { el.style.left = pct(xy[0]); el.style.top = pct(xy[1]); }
    });
    const ids = pecas(g);
    [...$("peoes").children].forEach((el) => { if (!ids.includes(el.id.slice(5))) el.remove(); });
  }

  $("tabuleiro").addEventListener("click", (e) => {
    const g = room && room.game, al = g && alcanceAtual(g);
    if (!al) return;
    const r = $("tabuleiro").getBoundingClientRect();
    const x = Math.floor(((e.clientX - r.left) / r.width) * M.N), y = Math.floor(((e.clientY - r.top) / r.height) * M.N);
    if (al.casas.has(M.k(x, y))) return mover(g, { x, y });
    const sala = [...al.salas.keys()].find((s) => M.COMODOS[s].rects.some(([x1, y1, x2, y2]) => x >= x1 && x <= x2 && y >= y1 && y <= y2));
    if (sala) mover(g, { sala });
  });

  // ----- Guia de regras (sala de espera e botão "?") -----
  const GUIA = `
    <div class="guia">
      <div class="guia-passo"><span>🎯</span><div><b>O objetivo</b>
        <p>Antes de começar, o jogo esconde 3 cartas num envelope: <b>quem</b> foi, <b>com qual arma</b> e <b>em qual cômodo</b>. Ganha quem descobrir as três primeiro.</p></div></div>
      <div class="guia-passo"><span>🃏</span><div><b>Suas cartas</b>
        <p>O resto das cartas é dividido entre os detetives. As que estão na sua mão <b>não estão no envelope</b>, e por isso já aparecem riscadas no seu <b>Bloco</b>.</p></div></div>
      <div class="guia-passo"><span>🎲</span><div><b>Na sua vez: role e ande</b>
        <p>Role 2 dados e ande até essa quantidade de casas. As casas que brilham são onde você pode parar. Para entrar num cômodo, passe pela <b>porta</b>. Entrar encerra o movimento, mesmo que sobrem pontos.</p>
        <p class="guia-extra">🚪 Atalho: de dentro de um cômodo, dá para ir direto a um cômodo <b>vizinho</b> gastando só 1 ponto.</p></div></div>
      <div class="guia-passo"><span>💬</span><div><b>Dentro de um cômodo: dê um palpite</b>
        <p>Diga quem foi e com qual arma. O cômodo é sempre aquele em que você está. O peão do suspeito é levado para lá.</p>
        <p>Os outros detetives conferem as cartas, em ordem. O primeiro que tiver <b>alguma das 3</b> mostra uma delas <b>só para você</b>. Os outros só ficam sabendo que alguém mostrou, mas não qual carta.</p></div></div>
      <div class="guia-passo"><span>📝</span><div><b>Anote no Bloco</b>
        <p>Toque num item para marcar: ✗ não é, ? desconfio, ✓ certeza. As cartas que te mostrarem são riscadas sozinhas. Se ninguém mostrar nada, essas cartas podem estar no envelope!</p></div></div>
      <div class="guia-passo"><span>⚖️</span><div><b>Acuse quando tiver certeza</b>
        <p>Na sua vez, aperte <b>Acusar</b> (não precisa estar no cômodo). Acertou as 3, venceu! Errou, você vê a resposta e sai da disputa, mas continua mostrando suas cartas para os outros.</p></div></div>
      <p class="guia-dica">💡 <b>Dica de detetive:</b> coloque no palpite uma carta que você já tem. Assim, se alguém mostrar algo, você sabe que é uma das outras duas.</p>
    </div>`;
  $("guiaSala").innerHTML = GUIA;
  const abrirRegras = () => caixa(`<h2>📜 Como jogar</h2>${GUIA}`, [{ txt: "Entendi", val: true }]);
  $("btnRegras").addEventListener("click", abrirRegras);

  // boas-vindas: aparece uma vez por partida, quando ela começa
  function boasVindas(g) {
    const chave = "mansao-boasvindas-" + g.id;
    if (sessionStorage.getItem(chave) || g.fase === "fim") return;
    sessionStorage.setItem(chave, "1");
    const s = suspeitoDe(pid), vez = daVez(g);
    caixa(`<img class="icone-lupa" src="Img/ImagemMansao/icone.png" alt=""><h2>O caso começou!</h2>
      <p>Você é <span class="peao-mini" style="--c:${s.cor}"></span> <b>${esc(s.nome)}</b>. Seu peão é a bolinha dessa cor no tabuleiro.</p>
      <ol class="boas-vindas">
        <li>Modo <b>${M.MODOS[g.modo || "normal"].nome}</b>: ${M.MODOS[g.modo || "normal"].desc}</li>
        <li>Veja suas cartas na aba <b>Cartas</b>. Elas <b>não</b> estão no envelope.</li>
        <li>Na sua vez, <b>role os dados</b> e vá até um cômodo.</li>
        <li>No cômodo, dê um <b>palpite</b> e veja quem te mostra uma carta.</li>
        <li>Quando souber quem, com o quê e onde, <b>acuse</b>!</li>
      </ol>
      <p class="nota">${vez === pid ? "Você começa!" : `Quem começa é ${nomeDe(vez)}.`} Toque em <b>?</b> a qualquer momento para ver as regras.</p>`,
      [{ txt: "Ver regras completas", cls: "sec", val: "regras" }, { txt: "Vamos lá!", val: true }])
      .then((v) => { if (v === "regras") abrirRegras(); });
  }

  // dica curta embaixo do texto da vez, para quem está aprendendo
  function dicaDaVez(g) {
    const eu = minhaVez(g), elim = (g.eliminados || {})[pid], posEu = g.pos[pid] || {};
    if (g.fase === "fim") return "";
    if (elim) return "Você ainda ajuda: quando alguém palpitar uma carta sua, você mostra.";
    if (!eu) {
      if (g.fase === "refutar" && g.palpite && g.palpite.fila[g.palpite.i] === pid) return "Se tiver mais de uma das cartas, escolha qual mostrar. Só quem palpitou vai ver.";
      if (g.fase === "refutar" || g.fase === "visto") return "Preste atenção: se alguém mostrou uma carta, ela é uma das três do palpite.";
      return "Enquanto espera, organize seu Bloco: marque ? no que você desconfia.";
    }
    if (g.fase === "rolar") return posEu.sala ? "Para palpitar de novo, vá para outro cômodo. De um cômodo vizinho dá para passar gastando só 1 ponto."
      : "Só dá para dar palpite dentro de um cômodo. Escolha um que ainda não visitou.";
    if (g.fase === "mover") return "As casas brilhando são onde dá para parar. Toque num cômodo destacado para entrar nele.";
    if (g.fase === "palpite") return "Escolha um suspeito e uma arma que você ainda não riscou. Quem tiver uma das cartas mostra só para você.";
    if (g.fase === "visto") return "A carta vai ser riscada no seu Bloco automaticamente.";
    return "";
  }

  // ----- Painel da vez -----
  const DADO = ["", "⚀", "⚁", "⚂", "⚃", "⚄", "⚅"];
  function renderVez(g) {
    const vez = daVez(g), eu = minhaVez(g), elim = g.eliminados || {};
    const s = suspeitoDe(vez);
    $("vezQuem").innerHTML = g.fase === "fim" ? "Fim de jogo!"
      : `<span class="peao-mini" style="--c:${s.cor}"></span> ${eu ? "Sua vez!" : `Vez de ${nomeDe(vez)}`}`;
    $("dados").innerHTML = g.dados ? g.dados.map((d) => `<span class="dado">${DADO[d]}</span>`).join("") + `<b>${g.passos}</b>` : "";

    let txt = "", botoes = "";
    const posEu = g.pos[pid] || {};
    if (g.fase === "fim") {
      txt = g.vencedor ? `🏆 ${nomeDe(g.vencedor)} resolveu o mistério!` : "Ninguém resolveu o mistério.";
      botoes = isHost() ? '<button class="botao" data-acao="sala"><i class="fas fa-rotate-left"></i> Voltar à sala</button>' : "";
    } else if (elim[pid] && !eu) {
      txt = "Você fez uma acusação errada: agora só mostra cartas para os outros.";
    } else if (!eu) {
      txt = g.fase === "refutar" ? textoRefutar(g) : g.fase === "visto" ? `${nomeDe(g.palpite.por)} está vendo a resposta…` : `${nomeDe(vez)} está jogando…`;
    } else if (g.fase === "rolar") {
      txt = posEu.sala ? `Você está em <b>${esc(M.COMODOS[posEu.sala].nome)}</b>. Role os dados para sair.` : "Role os dados para andar.";
      botoes = '<button class="botao" data-acao="rolar"><i class="fas fa-dice"></i> Rolar dados</button>';
      if (posEu.sala && g.trazidos && g.trazidos[pid]) {
        txt = `Alguém te trouxe para <b>${esc(M.COMODOS[posEu.sala].nome)}</b>. Você pode dar um palpite aqui mesmo, sem rolar.`;
        botoes += '<button class="botao sec" data-acao="palpiteAqui"><i class="fas fa-comment-dots"></i> Palpite aqui</button>';
      }
      botoes += '<button class="botao sec" data-acao="acusar"><i class="fas fa-gavel"></i> Acusar</button>';
    } else if (g.fase === "mover") {
      const al = alcanceAtual(g);
      txt = al.casas.size || al.salas.size ? `Você tirou <b>${g.passos}</b>. Clique numa casa marcada ou num cômodo para andar.` : "Não há para onde andar.";
      botoes = '<button class="botao sec" data-acao="encerrar"><i class="fas fa-forward"></i> Encerrar vez</button><button class="botao sec" data-acao="acusar"><i class="fas fa-gavel"></i> Acusar</button>';
    } else if (g.fase === "palpite") {
      txt = `Você está em <b>${esc(M.COMODOS[posEu.sala].nome)}</b>. Quem foi e com qual arma?`;
      botoes = '<button class="botao" data-acao="palpite"><i class="fas fa-comment-dots"></i> Dar palpite</button><button class="botao sec" data-acao="encerrar"><i class="fas fa-forward"></i> Não palpitar</button><button class="botao sec" data-acao="acusar"><i class="fas fa-gavel"></i> Acusar</button>';
    } else if (g.fase === "refutar") {
      txt = textoRefutar(g);
    } else if (g.fase === "visto") {
      txt = "Veja a resposta do seu palpite.";
      botoes = '<button class="botao" data-acao="verResposta"><i class="fas fa-eye"></i> Ver resposta</button>';
    }
    $("vezTexto").innerHTML = txt;
    $("vezBotoes").innerHTML = botoes;
    const dica = dicaDaVez(g);
    $("vezDica").innerHTML = dica ? "💡 " + dica : "";
    $("vezDica").classList.toggle("escondido", !dica);
  }

  function textoPalpite(p) {
    return `<b>${esc(nomeCarta(p.s))}</b>, com <b>${esc(nomeCarta(p.a))}</b>, em <b>${esc(nomeCarta(p.c))}</b>`;
  }
  function textoRefutar(g) {
    const p = g.palpite, quem = p.fila[p.i];
    return `${nomeDe(p.por)} acha que foi ${textoPalpite(p)}.<br>${quem === pid ? "Confira suas cartas…" : `${nomeDe(quem)} está conferindo as cartas…`}`;
  }

  $("vezBotoes").addEventListener("click", (e) => {
    const b = e.target.closest("[data-acao]");
    if (!b || !room || !room.game) return;
    const g = room.game, a = b.dataset.acao;
    if (a === "rolar") rolar(g);
    else if (a === "palpiteAqui") palpiteAqui(g);
    else if (a === "encerrar") passarVez(g);
    else if (a === "palpite") abrirPalpite(g);
    else if (a === "acusar") abrirAcusacao(g);
    else if (a === "verResposta") verResposta(g);
    else if (a === "sala") voltarSala();
  });

  const log = (txt) => ref.child("game/log").push({ t: txt, em: agora() });
  // entrada de registro dentro de uma atualização maior (chega junto com ela)
  const noLog = (up, txt) => (up["log/" + ref.child("game/log").push().key] = { t: txt, em: agora() });

  function rolar(g) {
    if (!minhaVez(g) || g.fase !== "rolar") return;
    const d = [1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)];
    ref.child("game").update({ dados: d, passos: d[0] + d[1], fase: "mover", ["trazidos/" + pid]: null });
  }

  function palpiteAqui(g) {
    if (!minhaVez(g) || g.fase !== "rolar" || !(g.trazidos && g.trazidos[pid])) return;
    ref.child("game").update({ fase: "palpite", ["trazidos/" + pid]: null });
  }

  function mover(g, dest) {
    if (!minhaVez(g) || g.fase !== "mover") return;
    if (dest.sala) {
      ref.child("game").update({ ["pos/" + pid]: { sala: dest.sala }, fase: "palpite" });
      log(`🚪 ${room.game.roster[pid].name} entrou em ${M.COMODOS[dest.sala].nome}.`);
    } else {
      ref.child("game").update({ ["pos/" + pid]: dest });
      passarVez({ ...g, pos: { ...g.pos, [pid]: dest } });
    }
  }

  // próxima vez: pula quem saiu e quem já acusou errado
  function proximo(g) {
    const elim = g.eliminados || {}, n = g.ordem.length;
    for (let k = 1; k <= n; k++) {
      const i = (g.vez + k) % n, id = g.ordem[i];
      if (presente(id) && !elim[id]) return i;
    }
    return g.vez;
  }
  function passarVez(g) {
    ref.child("game").update({ vez: proximo(g), fase: "rolar", dados: null, passos: null, palpite: null });
  }

  // ----- Palpite -----
  const cartasDoJogo = (tipo) => Object.entries(M.CARTAS).filter(([id, c]) => c.tipo === tipo && M.noModo(id, (room.game && room.game.modo) || "normal"));
  const opcoes = (tipo, sel) => cartasDoJogo(tipo)
    .map(([id, c]) => `<option value="${id}" ${id === sel ? "selected" : ""}>${esc(c.nome)}</option>`).join("");

  async function abrirPalpite(g) {
    const sala = g.pos[pid].sala;
    const v = await caixa(`<div class="caixa-icone">🕵️</div><h2>Seu palpite</h2>
      <p>Foi alguém <b>em ${esc(M.COMODOS[sala].nome)}</b>…</p>
      <label class="campo-rotulo">Quem?<select class="campo" id="palS">${opcoes("s")}</select></label>
      <label class="campo-rotulo">Com o quê?<select class="campo" id="palA">${opcoes("a")}</select></label>`,
    [{ txt: "Cancelar", cls: "sec", val: null }, { txt: "Dar palpite", val: "ok" }], { fechavel: true });
    if (v !== "ok") return;
    const s = $("palS").value, a = $("palA").value;
    const agoraG = room.game;
    if (!minhaVez(agoraG) || agoraG.fase !== "palpite") return;
    fazerPalpite(agoraG, s, a, "c:" + sala);
  }

  function fazerPalpite(g, s, a, c) {
    const n = g.ordem.length, eu = g.ordem.indexOf(pid);
    const fila = [];
    for (let k = 1; k < n; k++) { const id = g.ordem[(eu + k) % n]; if (presente(id)) fila.push(id); }
    const up = { fase: fila.length ? "refutar" : "visto", nPal: (g.nPal || 0) + 1,
      palpite: { por: pid, s, a, c, fila, i: 0, ninguem: fila.length ? null : true } };
    // o suspeito citado, se for o peão de alguém, é levado para o cômodo
    const alvo = g.ordem.find((id) => "s" + g.roster[id].peao === s);
    if (alvo && alvo !== pid) { up["pos/" + alvo] = { sala: c.slice(2) }; up["trazidos/" + alvo] = true; }
    else if (!alvo) up["neutros/" + s] = { sala: c.slice(2) };   // suspeito sem jogador também aparece no cômodo
    ref.child("game").update(up);
    log(`🕵️ ${g.roster[pid].name} acha que foi ${nomeCarta(s)}, com ${nomeCarta(a)}, em ${nomeCarta(c)}.`);
  }

  // ----- Ações automáticas de quem não está na vez (conferir cartas) -----
  async function acoesAutomaticas(g) {
    if (g.fase === "refutar" && g.palpite && g.palpite.fila[g.palpite.i] === pid) {
      const chave = `ref-${g.id}-${g.nPal}-${g.palpite.i}`;
      if (feito.has(chave)) return;
      feito.add(chave);
      const mao = await garantirMao(g);
      if (!mao) return;
      const p = g.palpite, tenho = [p.s, p.a, p.c].filter((c) => mao.includes(c));
      if (!tenho.length) return avancarRefutacao(g, `🙅 ${g.roster[pid].name} não tinha nenhuma dessas cartas.`);
      const escolha = tenho.length === 1 ? tenho[0] : await escolherCarta(p, tenho);
      const atual = room.game;
      if (!atual || atual.fase !== "refutar" || atual.nPal !== g.nPal) return;
      const caixaCarta = await cifrar(players()[p.por].pub, escolha);
      await ref.child("game").update({ fase: "visto", "palpite/mostrou": pid, "palpite/carta": caixaCarta });
      log(`🃏 ${g.roster[pid].name} mostrou uma carta para ${g.roster[p.por].name}.`);
      if (tenho.length === 1) toast(`Você mostrou "${nomeCarta(escolha)}" para ${g.roster[p.por].name}.`);
    }
  }

  function avancarRefutacao(g, msg) {
    const p = g.palpite;
    if (msg) log(msg);
    if (p.i + 1 < p.fila.length) ref.child("game/palpite/i").set(p.i + 1);
    else ref.child("game").update({ fase: "visto", "palpite/ninguem": true });
  }

  function escolherCarta(p, tenho) {
    return new Promise((resolve) => {
      const html = `<div class="caixa-icone">🃏</div><h2>Mostrar uma carta</h2>
        <p>${nomeDe(p.por)} acha que foi ${textoPalpite(p)}. Você tem mais de uma: escolha qual mostrar (só ${nomeDe(p.por)} vai ver).</p>`;
      caixa(html, tenho.map((c) => ({ txt: esc(nomeCarta(c)), val: c })), { fechavel: false }).then(resolve);
    });
  }

  async function verResposta(g) {
    const p = g.palpite;
    if (!p || p.por !== pid) return;
    let html;
    if (p.ninguem) {
      html = `<div class="caixa-icone">😮</div><h2>Ninguém tinha essas cartas!</h2><p>Nenhum jogador pôde desmentir: ${textoPalpite(p)}.</p>`;
    } else {
      const carta = await decifrar(players()[p.mostrou] ? players()[p.mostrou].pub : "", p.carta).catch(() => null);
      if (carta) {
        mostrado[carta] = room.game.roster[p.mostrou].name;
        sessionStorage.setItem("mansao-mostrado-" + g.id, JSON.stringify(mostrado));
        marcarBloco(g, carta, "x");
      }
      html = `<div class="caixa-icone">🃏</div><h2>${nomeDe(p.mostrou)} te mostrou:</h2>
        ${carta ? `${htmlCarta(carta, "grande")}<p>Então essa carta <b>não</b> está no envelope. Já marquei no seu bloco.</p>` : "<p>Não deu para abrir a carta.</p>"}`;
    }
    await caixa(html, [{ txt: "Entendi", val: true }], { fechavel: false });
    const atual = room && room.game;
    if (atual && atual.fase === "visto" && minhaVez(atual)) passarVez(atual);
  }

  // ----- Acusação (o host confere com o envelope) -----
  async function abrirAcusacao(g) {
    const v = await caixa(`<div class="caixa-icone">⚖️</div><h2>Acusação final</h2>
      <p>Se errar, você não joga mais (mas continua mostrando cartas). Tem certeza do que vai dizer?</p>
      <label class="campo-rotulo">Quem?<select class="campo" id="acS">${opcoes("s")}</select></label>
      <label class="campo-rotulo">Com o quê?<select class="campo" id="acA">${opcoes("a")}</select></label>
      <label class="campo-rotulo">Onde?<select class="campo" id="acC">${opcoes("c")}</select></label>`,
    [{ txt: "Cancelar", cls: "sec", val: null }, { txt: "Acusar!", val: "ok" }]);
    if (v !== "ok") return;
    const atual = room.game;
    if (!minhaVez(atual) || !["rolar", "mover", "palpite"].includes(atual.fase)) return;
    ref.child("game/acusacao").set({ por: pid, s: $("acS").value, a: $("acA").value, c: $("acC").value });
  }

  // ---------- Host: confere acusações e cuida de quem saiu ----------
  async function abrirCofre(g) {
    if (cofreHost && cofreHost._id === g.id) return cofreHost;
    cofreHost = await decifrar(g.hostPub, g.cofre);
    cofreHost._id = g.id;
    return cofreHost;
  }

  async function hostConferir() {
    if (!ref || !isHost() || !room || room.status !== "game" || !room.game) return;
    const g = room.game;
    if (g.fase === "fim") return;
    const cofre = await abrirCofre(g).catch(() => null);
    if (!cofre) return;
    const up = {};

    // cartas de quem saiu ficam abertas para todos
    g.ordem.forEach((id) => { if (!presente(id) && !(g.reveladas && g.reveladas[id])) up["reveladas/" + id] = cofre.maos[id]; });

    // acusação
    const ac = g.acusacao;
    if (ac && !feito.has("ac-" + g.id + "-" + ac.por + "-" + ac.s + ac.a + ac.c)) {
      feito.add("ac-" + g.id + "-" + ac.por + "-" + ac.s + ac.a + ac.c);
      const certo = ac.s === cofre.sol.s && ac.a === cofre.sol.a && ac.c === cofre.sol.c;
      const quem = g.roster[ac.por].name;
      up.acusacao = null;
      if (certo) {
        Object.assign(up, { fase: "fim", vencedor: ac.por, solucao: cofre.sol, dados: null, passos: null });
        noLog(up, `🎉 ${quem} acusou ${nomeCarta(ac.s)}, com ${nomeCarta(ac.a)}, em ${nomeCarta(ac.c)}… e ACERTOU!`);
        return ref.child("game").update(up);
      }
      up["eliminados/" + ac.por] = true;
      up["resposta/" + ac.por] = await cifrar(players()[ac.por].pub, cofre.sol);
      const elim = { ...(g.eliminados || {}), [ac.por]: true };
      const restam = g.ordem.filter((id) => presente(id) && !elim[id]);
      noLog(up, `❌ ${quem} acusou ${nomeCarta(ac.s)}, com ${nomeCarta(ac.a)}, em ${nomeCarta(ac.c)}… e ERROU! Agora só mostra cartas.`);
      if (restam.length <= 1) {
        Object.assign(up, { fase: "fim", vencedor: restam[0] || null, solucao: cofre.sol });
        if (restam[0]) noLog(up, `🏆 Só sobrou ${g.roster[restam[0]].name} na investigação: vitória!`);
        return ref.child("game").update(up);
      }
      if (daVez(g) === ac.por) Object.assign(up, { vez: proximo({ ...g, eliminados: elim }), fase: "rolar", dados: null, passos: null, palpite: null });
    }

    // quem está na vez saiu da sala: passa a vez
    const vez = daVez(g);
    if (!presente(vez) && !feito.has("sai-" + g.id + "-" + vez + "-" + g.vez + "-" + g.fase)) {
      feito.add("sai-" + g.id + "-" + vez + "-" + g.vez + "-" + g.fase);
      Object.assign(up, { vez: proximo(g), fase: "rolar", dados: null, passos: null, palpite: null });
    }
    // quem devia conferir as cartas saiu: pula para o próximo
    if (g.fase === "refutar" && g.palpite && !presente(g.palpite.fila[g.palpite.i]) && !("vez" in up)) {
      const p = g.palpite;
      if (p.i + 1 < p.fila.length) up["palpite/i"] = p.i + 1;
      else { up.fase = "visto"; up["palpite/ninguem"] = true; }
    }
    // todo mundo menos um saiu
    const restam = g.ordem.filter((id) => presente(id) && !(g.eliminados && g.eliminados[id]));
    if (restam.length <= 1 && g.ordem.filter(presente).length <= 1) Object.assign(up, { fase: "fim", vencedor: null, solucao: cofre.sol });

    if (Object.keys(up).length) ref.child("game").update(up);
  }
  setInterval(hostConferir, 1500);

  function voltarSala() { if (isHost()) ref.update({ status: "lobby", game: null, chat: null }); }

  // quem errou a acusação vê a resposta (só ele)
  async function verificarResposta(g) {
    const r = g.resposta && g.resposta[pid];
    const chave = "resp-" + g.id;
    if (!r || feito.has(chave)) return;
    feito.add(chave);
    const sol = await decifrar(g.hostPub, r).catch(() => null);
    if (!sol) return;
    caixa(`<div class="caixa-icone">❌</div><h2>Acusação errada!</h2>
      <p>Só você está vendo: a resposta era ${textoPalpite(sol)}.</p>
      <p>Guarde segredo! Você continua mostrando cartas para os outros.</p>`, [{ txt: "Entendi", val: true }]);
  }

  // ----- Jogadores, cartas, bloco, registro e chat -----
  function renderJogadoresPartida(g) {
    const elim = g.eliminados || {};
    $("listaJogadores").innerHTML = g.ordem.map((id) => {
      const s = suspeitoDe(id), p = g.pos[id] || {};
      return `<li class="${id === pid ? "eu" : ""} ${daVez(g) === id && g.fase !== "fim" ? "vez" : ""} ${!presente(id) ? "fora" : ""} ${elim[id] ? "elim" : ""}">
        <span class="peao-mini" style="--c:${s.cor}"></span>
        <span class="quem"><b>${nomeDe(id)}${id === pid ? " <small>(você)</small>" : ""}</b>
          <small>${esc(s.nome)} · ${p.sala ? esc(M.COMODOS[p.sala].nome) : "corredor"}</small></span>
        <span class="icone">${g.vencedor === id ? "🏆" : !presente(id) ? "🚪" : elim[id] ? "❌" : ""}</span>
      </li>`;
    }).join("");
    if (g.fase === "fim" && g.solucao) {
      $("solucao").classList.remove("escondido");
      $("solucao").innerHTML = `<small>Envelope</small>${["s", "a", "c"].map((t) => htmlCarta(g.solucao[t])).join("")}`;
    } else $("solucao").classList.add("escondido");
    verificarResposta(g);
  }

  function renderMinhasCartas(g) {
    if (!minhaMao || maoDoJogo !== g.id) { $("minhasCartas").innerHTML = '<span class="nota">Abrindo suas cartas…</span>'; return; }
    const ordem = { s: 0, a: 1, c: 2 };
    $("minhasCartas").innerHTML = [...minhaMao].sort((a, b) => ordem[M.CARTAS[a].tipo] - ordem[M.CARTAS[b].tipo])
      .map((c) => htmlCarta(c)).join("");
    const rev = Object.entries(g.reveladas || {});
    $("reveladas").innerHTML = rev.length ? `<small>Cartas de quem saiu (todos veem):</small>` + rev.map(([id, cs]) =>
      `<div class="rev-linha"><b>${nomeDe(id)}:</b> ${lista(cs).map((c) => `<span class="carta-mini carta-${M.CARTAS[c].tipo}">${esc(nomeCarta(c))}</span>`).join("")}</div>`).join("") : "";
  }

  // bloco de anotações: guardado no navegador; clique alterna ✗ → ? → ✓ → vazio
  const CICLO = { "": "x", x: "?", "?": "v", v: "" };
  const SIMB = { x: "✗", "?": "?", v: "✓", "": "" };
  const blocoKey = (g) => "mansao-bloco-" + g.id;
  const lerBloco = (g) => JSON.parse(localStorage.getItem(blocoKey(g)) || "{}");
  function marcarBloco(g, carta, v) { const b = lerBloco(g); b[carta] = v; localStorage.setItem(blocoKey(g), JSON.stringify(b)); renderBloco(g); }

  function renderBloco(g) {
    const b = lerBloco(g), minhas = new Set(maoDoJogo === g.id && minhaMao ? minhaMao : []);
    const reveladas = new Set(Object.values(g.reveladas || {}).flatMap(lista));
    const secao = (tipo, titulo) => `<h4>${titulo}</h4>` + cartasDoJogo(tipo).map(([id, c]) => {
      const auto = minhas.has(id) ? "minha" : reveladas.has(id) ? "aberta" : "";
      const v = auto ? "x" : b[id] || "";
      const dica = minhas.has(id) ? "está na sua mão" : reveladas.has(id) ? "carta de quem saiu" : mostrado[id] ? `${esc(mostrado[id])} mostrou` : "";
      return `<button class="linha-bloco m-${v === "?" ? "q" : v} ${auto}" data-carta="${id}" ${auto ? "disabled" : ""}>
        <span class="marca">${SIMB[v]}</span><span>${esc(c.nome)}</span><small>${dica}</small></button>`;
    }).join("");
    $("bloco").innerHTML = secao("s", "Quem?") + secao("a", "Com o quê?") + secao("c", "Onde?");
  }
  $("bloco").addEventListener("click", (e) => {
    const b = e.target.closest("[data-carta]");
    const g = room && room.game;
    if (!b || !g || b.disabled) return;
    marcarBloco(g, b.dataset.carta, CICLO[lerBloco(g)[b.dataset.carta] || ""]);
  });

  function renderLog(g) {
    const itens = Object.values(g.log || {}).sort((a, b) => a.em - b.em).slice(-60);
    const box = $("log"), embaixo = box.scrollHeight - box.scrollTop - box.clientHeight < 40;
    box.innerHTML = itens.map((l) => `<li>${esc(l.t)}</li>`).join("");
    if (embaixo) box.scrollTop = box.scrollHeight;
  }

  function renderChat() {
    const msgs = Object.values(room.chat || {}).slice(-80);
    const box = $("chat"), embaixo = box.scrollHeight - box.scrollTop - box.clientHeight < 40;
    box.innerHTML = msgs.map((m) => `<li class="${m.id === pid ? "eu" : ""}"><b>${nomeDe(m.id)}:</b> ${esc(m.t)}</li>`).join("") || '<li class="vazio">Converse com os outros detetives aqui.</li>';
    if (embaixo) box.scrollTop = box.scrollHeight;
  }
  $("formChat").addEventListener("submit", (e) => {
    e.preventDefault();
    const t = $("chatTexto").value.trim().slice(0, 140);
    if (!t || !ref) return;
    $("chatTexto").value = "";
    ref.child("chat").push({ id: pid, t });
  });

  // ---------- Botões ----------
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
  $("modoOpcoes").addEventListener("click", (e) => {
    const b = e.target.closest("[data-modo]");
    if (b && ref && isHost() && room.status === "lobby") ref.child("modo").set(b.dataset.modo);
  });
  $("btnIniciar").addEventListener("click", () => iniciarPartida().catch((e) => { toast("Não foi possível iniciar: " + e.message); $("btnIniciar").disabled = false; }));
  ["btnSairSala", "btnSairJogo"].forEach((id) => $(id).addEventListener("click", confirmarSaida));
  document.querySelector(".abas").addEventListener("click", (e) => {
    const b = e.target.closest("[data-aba]");
    if (!b) return;
    document.querySelectorAll(".aba").forEach((a) => a.classList.toggle("on", a === b));
    document.querySelectorAll(".aba-conteudo").forEach((c) => c.classList.toggle("escondido", c.id !== "aba-" + b.dataset.aba));
  });

  $("mpNome").value = localStorage.getItem("mansao-nome") || "";
  const convite = new URLSearchParams(location.search).get("sala");
  if (convite) {
    $("mpCodigo").value = convite.toUpperCase().slice(0, 5);
    if (meuNome()) $("btnEntrar").click();
    else { $("mpNome").focus(); toast(`Digite seu nome e clique em Entrar para jogar na sala ${convite.toUpperCase()}.`); }
  }

})();
