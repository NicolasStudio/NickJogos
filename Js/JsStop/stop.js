// =============================================================
//  Stop! (Adedonha) — Multijogador online com Firebase
// -------------------------------------------------------------
//  Usa o mesmo projeto Firebase do GeoChute (Js/JsGeoChute/firebase-config.js),
//  na mesma área "rooms" — as salas do Stop são marcadas com jogo: "stop".
//
//  rooms/{CÓDIGO}
//    jogo      : "stop"
//    host      : id do jogador que criou a sala
//    status    : "lobby" | "game"
//    settings  : { rodadas, tempo, categorias: [...], custom: [...] }
//    players   : { id: { name, at } }             (some sozinho quando o jogador cai)
//    game      : { roster, categorias, letras, total, rodada, fase, inicio, fimEm, catVoto,
//                  stop: { por, em }, pontos: { id: n }, resultados: { rodada: {...} } }
//    respostas : { rodada: { id: { c0: "...", c1: "..." } } }
//    votos     : { rodada: { idAutor: { c0: { idVotante: true } } } }   (true = inválida)
//    prontos   : { rodada: { c0: { id: true } } }  (terminou de votar naquela categoria)
//
//  Votação sincronizada: a sala inteira vota UMA categoria por vez (game.catVoto).
//  Quando todos ficam prontos (ou o host avança), o host passa para a próxima;
//  depois da última, fecha a votação e calcula os pontos.
//
//  Fases da rodada: "escrevendo" → "votando" → "resultado" (→ "final").
//  O host é quem "apita": fecha a escrita (STOP ou tempo), fecha a votação,
//  calcula os pontos e passa para a próxima rodada.
// =============================================================
(() => {
  const SDK = "https://www.gstatic.com/firebasejs/10.12.2/";
  const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sem O/0, I/1
  const JOGO = "stop";
  const LETRAS = "ABCDEFGHIJLMNOPRSTUVZ";              // sem K, Q, W, X, Y
  const CATS_PADRAO = ["Nome", "Animal", "Cor", "Fruta", "CEP", "Objeto", "Marca", "Comida"];
  const CATS_EXTRA = ["Profissão", "Filme/Série", "Parte do corpo", "Personagem de anime", "Esporte",
    "Cantor/Banda", "Time de futebol", "Carro", "Verbo", "Minha sogra é…"];
  const MIN_CATS = 3, MAX_CATS = 12;
  const LARGADA_MS = 3500;    // sorteio da letra antes de cada rodada
  const TOLERANCIA_MS = 2000; // depois do STOP/tempo, espera as últimas respostas chegarem
  const MEDALHAS = ["🥇", "🥈", "🥉"];

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const posTxt = (i) => MEDALHAS[i] || `${i + 1}º`;
  // minúsculas, sem acento e sem pontuação: "Maçã!" e "maca" contam como a mesma resposta
  const norm = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  const fmtSeg = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

  // Identidade do jogador nesta aba (sessionStorage: dá para testar com duas abas)
  const pid = sessionStorage.getItem("stop-pid") || (() => {
    const id = "p" + Math.random().toString(36).slice(2, 10);
    sessionStorage.setItem("stop-pid", id);
    return id;
  })();

  let db = null, offset = 0;
  let ref = null, code = null, room = null, viewKey = null, apitado = null;
  let travado = false, liberado = false, flashRodada = null, catVoto = 0, salvarTimer = null;

  const agora = () => Date.now() + offset;
  const isHost = () => room && room.host === pid;
  const players = () => (room && room.players) || {};
  const ativos = (g) => Object.keys(g.roster).filter((id) => players()[id]);
  const nomeDe = (id) => esc((room.game && room.game.roster[id] && room.game.roster[id].name) || (players()[id] && players()[id].name) || "?");
  const letraDe = (g) => g.letras[g.rodada - 1];
  const resp = (r, id, i) => ((room.respostas && room.respostas[r] && room.respostas[r][id]) || {})["c" + i] || "";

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
        settings: { rodadas: 5, tempo: 120, categorias: CATS_PADRAO },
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
    if (r.jogo !== JOGO) throw new Error("Esse código não é de uma sala do Stop.");
    if (r.status !== "lobby") throw new Error("Essa partida já começou. Espere ela acabar e tente de novo.");
    code = c; ref = db.ref("rooms/" + c); room = r;
    const me = ref.child("players/" + pid);
    await me.set({ name: meuNome(), at: firebase.database.ServerValue.TIMESTAMP });
    me.onDisconnect().remove();
    if (r.host === pid) ref.onDisconnect().remove(); // host caiu = sala encerrada
    localStorage.setItem("stop-nome", meuNome());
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
        else {
          await r.child("players/" + pid).onDisconnect().cancel();
          await r.child("players/" + pid).remove();
        }
      } catch (e) { /* sala já não existe */ }
    }
    ref = null; room = null; code = null; viewKey = null; apitado = null;
    $("sorteio").classList.add("escondido");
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
  function categoriasDisponiveis() {
    const st = room.settings, todas = [...CATS_PADRAO, ...CATS_EXTRA, ...(st.custom || [])];
    (st.categorias || []).forEach((c) => { if (!todas.includes(c)) todas.push(c); });
    return todas;
  }

  function renderSala() {
    if (viewKey !== "sala") { viewKey = "sala"; apitado = null; mostrar("sala"); }
    const st = room.settings, host = isHost();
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

    const escolhidas = st.categorias || [];
    $("catQtd").textContent = `(${escolhidas.length} de no máx. ${MAX_CATS})`;
    $("salaCategorias").classList.toggle("readonly", !host);
    $("salaCategorias").innerHTML = categoriasDisponiveis().map((c) =>
      `<button class="chip ${escolhidas.includes(c) ? "on" : ""}" data-cat="${esc(c)}" ${host ? "" : "disabled"}>${esc(c)}</button>`).join("");
    $("novaCatLinha").classList.toggle("escondido", !host);

    [["salaRodadas", st.rodadas], ["salaTempo", st.tempo]].forEach(([id, val]) => {
      $(id).classList.toggle("readonly", !host);
      $(id).querySelectorAll("button").forEach((b) => { b.classList.toggle("on", +b.dataset.val === val); b.disabled = !host; });
    });

    const pocasCats = escolhidas.length < MIN_CATS;
    const pronto = ids.length >= 2 && !pocasCats;
    $("btnIniciar").classList.toggle("escondido", !host);
    $("btnIniciar").disabled = !pronto;
    $("salaStatus").textContent = !host ? "Aguardando o host iniciar a partida…"
      : ids.length < 2 ? "Mande o convite: precisa de pelo menos mais 1 jogador."
      : pocasCats ? `Escolha pelo menos ${MIN_CATS} categorias.`
      : "Tudo pronto! Clique em Iniciar quando quiser.";
  }

  function alternarCategoria(c) {
    if (!isHost() || room.status !== "lobby") return;
    const atual = room.settings.categorias || [];
    if (atual.includes(c)) return ref.child("settings/categorias").set(atual.filter((x) => x !== c));
    if (atual.length >= MAX_CATS) return toast(`No máximo ${MAX_CATS} categorias por partida.`);
    ref.child("settings/categorias").set([...atual, c]);
  }

  function criarCategoria() {
    if (!isHost() || room.status !== "lobby") return;
    const nome = $("novaCat").value.trim().replace(/\s+/g, " ").slice(0, 20);
    if (!nome) return;
    const existe = categoriasDisponiveis().find((c) => norm(c) === norm(nome));
    $("novaCat").value = "";
    if (existe) {
      if (!(room.settings.categorias || []).includes(existe)) alternarCategoria(existe);
      return;
    }
    const atual = room.settings.categorias || [];
    if (atual.length >= MAX_CATS) return toast(`No máximo ${MAX_CATS} categorias por partida.`);
    ref.child("settings").update({ custom: [...(room.settings.custom || []), nome], categorias: [...atual, nome] });
  }

  function iniciarPartida() {
    if (!isHost()) return;
    const st = room.settings, cats = st.categorias || [];
    if (Object.keys(players()).length < 2 || cats.length < MIN_CATS) return;
    const roster = {}, pontos = {};
    Object.keys(players()).forEach((id) => { roster[id] = { name: players()[id].name || "?" }; pontos[id] = 0; });
    const letras = LETRAS.split("");
    for (let i = letras.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [letras[i], letras[j]] = [letras[j], letras[i]]; }
    const inicio = agora() + LARGADA_MS;
    ref.update({
      status: "game", respostas: null, votos: null, prontos: null,
      game: {
        roster, pontos, categorias: cats, letras: letras.slice(0, st.rodadas), total: st.rodadas,
        tempo: st.tempo, rodada: 1, fase: "escrevendo", inicio, fimEm: inicio + st.tempo * 1000,
      },
    });
  }

  // ---------- Partida ----------
  function renderPartida() {
    const g = room.game;
    if (!g) return;
    if (!g.roster[pid]) return sair("A partida começou sem você. Entre de novo quando ela acabar.");
    const key = `${g.fase}-${g.rodada}`;
    if (g.fase === "escrevendo") {
      if (viewKey !== key) montarFolha(g);
      atualizarEscrita(g);
    } else if (g.fase === "votando") {
      if (viewKey !== key) { travar(); catVoto = -1; mostrar("votacao"); }
      renderVotacao(g);
    } else if (g.fase === "resultado") {
      if (viewKey !== key) mostrar("resultado");
      renderResultado(g);
    } else if (g.fase === "final") {
      if (viewKey !== key) mostrar("final");
      renderFinal(g);
    }
    viewKey = key;
  }

  // ----- Escrevendo -----
  function montarFolha(g) {
    const r = g.rodada, letra = letraDe(g);
    travado = false; liberado = false;
    clearTimeout(salvarTimer);
    mostrar("jogo");
    $("rodadaTxt").textContent = `${r}/${g.total}`;
    $("letra").textContent = "?";
    $("folha").innerHTML = g.categorias.map((c, i) => `
      <label class="linha">
        <span class="cat">${esc(c)}</span>
        <input type="text" data-i="${i}" maxlength="30" autocomplete="off" spellcheck="false" disabled
               placeholder="${esc(letra)}…" value="${esc(resp(r, pid, i))}">
      </label>`).join("");
    validarTudo();
    tick();
  }

  const inputs = () => [...$("folha").querySelectorAll("input")];

  function respostaValida(txt, letra) {
    const n = norm(txt);
    return !!n && n[0] === letra.toLowerCase();
  }

  function validarTudo() {
    const g = room && room.game;
    if (!g || g.fase !== "escrevendo") return;
    const letra = letraDe(g);
    let completas = 0;
    inputs().forEach((inp) => {
      const v = inp.value.trim(), ok = respostaValida(v, letra);
      inp.classList.toggle("erro", !!v && !ok);
      inp.closest(".linha").classList.toggle("ok", ok);
      if (ok) completas++;
    });
    const tudo = completas === g.categorias.length;
    $("btnStop").disabled = !tudo || travado || !liberado;
    $("dicaStop").textContent = travado ? "Lápis para baixo!"
      : tudo ? "Tudo preenchido! Aperte STOP para encerrar a rodada de todo mundo."
      : `Preencha todas as categorias com a letra ${letra} para poder apertar STOP (${completas}/${g.categorias.length}).`;
  }

  function salvar() {
    clearTimeout(salvarTimer);
    const g = room && room.game;
    if (!ref || !g || g.fase !== "escrevendo") return Promise.resolve();
    const obj = {};
    inputs().forEach((inp) => (obj["c" + inp.dataset.i] = inp.value.trim().slice(0, 30)));
    return ref.child(`respostas/${g.rodada}/${pid}`).set(obj);
  }

  function travar() {
    if (travado) return;
    travado = true;
    clearTimeout(salvarTimer);
    if (room && room.game && room.game.fase === "escrevendo") salvar();
    inputs().forEach((inp) => (inp.disabled = true));
    validarTudo();
  }

  // relógio da rodada: sorteio da letra, cronômetro e trava no STOP/tempo esgotado
  function tick() {
    const g = room && room.game;
    if (!room || room.status !== "game" || !g || g.fase !== "escrevendo") { $("sorteio").classList.add("escondido"); return; }
    const t = agora(), letra = letraDe(g);
    if (t < g.inicio) {
      const falta = g.inicio - t;
      $("sorteio").classList.remove("escondido");
      $("sorteioLetra").textContent = falta < 900 ? letra : LETRAS[Math.floor(Math.random() * LETRAS.length)];
      $("sorteioLetra").classList.toggle("revelada", falta < 900);
      $("cronometro").textContent = fmtSeg(g.tempo * 1000);
      return;
    }
    $("sorteio").classList.add("escondido");
    $("letra").textContent = letra;

    if (!liberado && !travado && !g.stop && t < g.fimEm) {
      liberado = true;
      inputs().forEach((inp) => (inp.disabled = false));
      const vazio = inputs().find((i) => !i.value) || inputs()[0];
      if (vazio) vazio.focus();
      validarTudo();
    }
    const falta = g.fimEm - t;
    $("cronometro").textContent = fmtSeg(falta);
    $("cronometro").classList.toggle("alerta", falta <= 10000);

    if ((g.stop || t >= g.fimEm) && !travado) {
      travar();
      if (flashRodada !== g.rodada) {
        flashRodada = g.rodada;
        $("stopQuem").textContent = g.stop
          ? (g.stop.por === pid ? "Você gritou STOP!" : `${g.roster[g.stop.por] ? g.roster[g.stop.por].name : "Alguém"} gritou STOP!`)
          : "Tempo esgotado!";
        $("stopFlash").classList.remove("escondido");
        setTimeout(() => $("stopFlash").classList.add("escondido"), 1800);
      }
    }
  }
  setInterval(tick, 150);

  function atualizarEscrita(g) {
    const r = g.rodada, letra = letraDe(g), n = g.categorias.length;
    $("progresso").innerHTML = Object.keys(g.roster).map((id) => {
      let feitas = 0;
      for (let i = 0; i < n; i++) if (respostaValida(resp(r, id, i), letra)) feitas++;
      const fora = !players()[id];
      return `<li class="${id === pid ? "eu" : ""} ${fora ? "fora" : ""} ${g.stop && g.stop.por === id ? "stop" : ""}">
        <b>${nomeDe(id)}</b><span>${fora ? "saiu" : `✏️ ${feitas}/${n}`}</span>
      </li>`;
    }).join("");
    tick();
  }

  async function apertarStop() {
    const g = room && room.game;
    if (!g || g.fase !== "escrevendo" || travado || $("btnStop").disabled) return;
    $("btnStop").disabled = true;
    await salvar();
    await ref.child("game/stop").transaction((cur) => (cur ? undefined : { por: pid, em: agora() }));
  }

  // ----- Pontuação (a mesma conta na votação ao vivo e no resultado) -----
  function votosContra(g, r, autor, i) {
    const v = (room.votos && room.votos[r] && room.votos[r][autor] && room.votos[r][autor]["c" + i]) || {};
    const eleitores = ativos(g).filter((id) => id !== autor);
    const contra = eleitores.filter((id) => v[id]).length;
    return { contra, eleitores: eleitores.length, meu: !!v[pid], anulada: eleitores.length > 0 && contra * 2 > eleitores.length };
  }

  // status: unica (10) | repetida (5) | vazia | letra (não começa com a letra) | anulada (votada)
  function calcularRodada(g, r) {
    const letra = g.letras[r - 1], ids = Object.keys(g.roster), out = {};
    ids.forEach((id) => (out[id] = { p: [], s: [], t: 0 }));
    g.categorias.forEach((_, i) => {
      const chaves = {}, cont = {};
      ids.forEach((id) => {
        const txt = resp(r, id, i);
        let s = "ok";
        if (!norm(txt)) s = "vazia";
        else if (!respostaValida(txt, letra)) s = "letra";
        else if (votosContra(g, r, id, i).anulada) s = "anulada";
        else { chaves[id] = norm(txt); cont[chaves[id]] = (cont[chaves[id]] || 0) + 1; }
        out[id].s[i] = s;
      });
      ids.forEach((id) => {
        if (out[id].s[i] === "ok") out[id].s[i] = cont[chaves[id]] > 1 ? "repetida" : "unica";
        const pts = out[id].s[i] === "unica" ? 10 : out[id].s[i] === "repetida" ? 5 : 0;
        out[id].p[i] = pts;
        out[id].t += pts;
      });
    });
    return out;
  }

  const ROTULO = { unica: "+10", repetida: "+5", vazia: "0", letra: "0", anulada: "0" };
  const DICA = { unica: "Resposta única", repetida: "Resposta repetida", vazia: "Em branco", letra: "Não começa com a letra", anulada: "Anulada na votação" };

  function faixaRodada(g, r) {
    const st = (g.resultados && g.resultados[r]) || {};
    const por = r === g.rodada && g.fase === "votando" ? (g.stop && g.stop.por) : st.stop;
    return `Letra <b class="letra-mini">${esc(g.letras[r - 1])}</b> · ${por ? `${nomeDe(por)} gritou STOP!` : "tempo esgotado"}`;
  }

  // ----- Votação -----
  function renderVotacao(g) {
    const r = g.rodada, n = g.categorias.length;
    const i = Math.min(Math.max(g.catVoto || 0, 0), n - 1), calc = calcularRodada(g, r);
    if (i !== catVoto) { // a sala passou para outra categoria: anima o título
      catVoto = i;
      const h = $("votoCatNome");
      h.classList.remove("trocou"); void h.offsetWidth; h.classList.add("trocou");
    }
    $("votoFaixa").innerHTML = faixaRodada(g, r);
    $("votoCatNum").textContent = `Categoria ${i + 1}/${n}`;
    $("votoCatNome").textContent = g.categorias[i];
    // bolinhas só mostram o andamento: feitas, a atual e as que faltam
    $("votoPontos").innerHTML = g.categorias.map((c, k) =>
      `<span class="ponto ${k === i ? "on" : k < i ? "feito" : ""}" title="${esc(c)}">${k < i ? '<i class="fas fa-check"></i>' : k + 1}</span>`).join("");

    const prontos = prontosDaCategoria(r, i), ultima = i === n - 1, at = ativos(g);
    // selo ao lado do nome: quem já confirmou a categoria e quem ainda está votando
    const selo = (id) => !at.includes(id) ? ""
      : prontos[id] ? '<span class="selo pronto" title="Já confirmou esta categoria"><i class="fas fa-check"></i> pronto</span>'
      : '<span class="selo votando" title="Ainda está votando"><i class="fas fa-hourglass-half"></i> votando</span>';
    $("votoLista").innerHTML = Object.keys(g.roster).map((id) => {
      const txt = resp(r, id, i), s = calc[id].s[i], v = votosContra(g, r, id, i);
      const podeVotar = id !== pid && (s === "unica" || s === "repetida" || s === "anulada");
      return `<li class="st-${s} ${id === pid ? "eu" : ""}">
        <span class="quem"><span class="nome">${nomeDe(id)}${id === pid ? " <small>(você)</small>" : ""}</span>${selo(id)}</span>
        <span class="resp">${txt ? esc(txt) : "<em>em branco</em>"}</span>
        <span class="info" title="${DICA[s]}">${s === "letra" ? `não começa com ${esc(letraDe(g))}` : s === "anulada" ? "anulada" : ""}</span>
        ${podeVotar || (s !== "vazia" && s !== "letra") ? `<span class="contra" title="Votos contra">${v.contra ? `❌ ${v.contra}/${v.eleitores}` : ""}</span>` : '<span class="contra"></span>'}
        ${podeVotar ? `<button class="btn-voto ${v.meu ? "on" : ""}" data-autor="${id}" title="${v.meu ? "Tirar meu voto" : "Votar que essa resposta não vale"}">❌</button>` : '<span class="btn-voto vazio"></span>'}
        <span class="pts pts-${s}" title="${DICA[s]}">${ROTULO[s]}</span>
      </li>`;
    }).join("");

    const faltam = at.filter((id) => !prontos[id]), eu = !!prontos[pid];
    $("btnPronto").innerHTML = eu ? '<i class="fas fa-rotate-left"></i> Voltar a votar'
      : `<i class="fas fa-check"></i> ${ultima ? "Pronto, ver resultado" : "Pronto, próxima categoria"}`;
    $("btnPronto").classList.toggle("sec", eu);
    $("btnEncerrarVoto").classList.toggle("escondido", !isHost());
    $("btnEncerrarVoto").innerHTML = ultima ? '<i class="fas fa-forward"></i> Encerrar votação' : '<i class="fas fa-forward"></i> Avançar categoria';
    $("votoStatus").textContent = `Prontos: ${at.length - faltam.length}/${at.length}` +
      (faltam.length ? ` · Faltam: ${faltam.map((id) => nomeDe(id)).join(", ")}` : "");
  }

  function votar(autor) {
    const g = room && room.game;
    if (!g || g.fase !== "votando" || autor === pid) return;
    const i = g.catVoto || 0;
    const caminho = `votos/${g.rodada}/${autor}/c${i}/${pid}`;
    ref.child(caminho).set(votosContra(g, g.rodada, autor, i).meu ? null : true);
  }

  function prontosDaCategoria(r, i) {
    return (room.prontos && room.prontos[r] && room.prontos[r]["c" + i]) || {};
  }

  function alternarPronto() {
    const g = room && room.game;
    if (!g || g.fase !== "votando") return;
    const i = g.catVoto || 0, eu = !!prontosDaCategoria(g.rodada, i)[pid];
    ref.child(`prontos/${g.rodada}/c${i}/${pid}`).set(eu ? null : true);
  }

  // ---------- Host: fecha escrita, fecha votação, avança ----------
  function hostConferir() {
    if (!ref || !isHost() || !room || room.status !== "game") return;
    const g = room.game;
    if (!g) return;
    const chave = `${g.fase}-${g.rodada}`;
    if (apitado === chave) return;
    if (g.fase === "escrevendo") {
      const fim = g.stop ? Math.min(g.stop.em, g.fimEm) + TOLERANCIA_MS : g.fimEm + TOLERANCIA_MS;
      if (agora() >= fim) { apitado = chave; ref.child("game").update({ fase: "votando", catVoto: 0 }); }
    } else if (g.fase === "votando") {
      const prontos = prontosDaCategoria(g.rodada, g.catVoto || 0);
      const at = ativos(g);
      if (at.length && at.every((id) => prontos[id])) avancarCategoria(g);
    }
  }
  setInterval(hostConferir, 500);

  // Próxima categoria para a sala toda; depois da última, fecha a votação
  function avancarCategoria(g) {
    const i = g.catVoto || 0, chave = `votando-${g.rodada}-c${i}`;
    if (apitado === chave) return;
    apitado = chave;
    if (i >= g.categorias.length - 1) return fecharVotacao(g);
    ref.child("game").update({ catVoto: i + 1 });
  }

  function fecharVotacao(g) {
    const chave = `votando-${g.rodada}`;
    if (apitado === chave) return;
    apitado = chave;
    const calc = calcularRodada(g, g.rodada), pontos = {};
    Object.keys(g.roster).forEach((id) => (pontos[id] = ((g.pontos && g.pontos[id]) || 0) + calc[id].t));
    ref.child("game").update({
      fase: "resultado", pontos,
      ["resultados/" + g.rodada]: { stop: (g.stop && g.stop.por) || null, jog: calc },
    });
  }

  function proxima() {
    const g = room && room.game;
    if (!isHost() || !g || g.fase !== "resultado") return;
    if (g.rodada >= g.total) return ref.child("game").update({ fase: "final" });
    const inicio = agora() + LARGADA_MS;
    ref.child("game").update({ fase: "escrevendo", rodada: g.rodada + 1, inicio, fimEm: inicio + g.tempo * 1000, stop: null });
  }

  function voltarSala() {
    if (isHost()) ref.update({ status: "lobby", game: null, respostas: null, votos: null, prontos: null });
  }

  // ---------- Resultado da rodada ----------
  function renderResultado(g) {
    const r = g.rodada, res = (g.resultados && g.resultados[r] && g.resultados[r].jog) || {};
    const ids = Object.keys(g.roster).sort((a, b) => ((g.pontos[b] || 0) - (g.pontos[a] || 0)) || ((res[b] ? res[b].t : 0) - (res[a] ? res[a].t : 0)));
    $("resTitulo").textContent = `Rodada ${r}/${g.total}`;
    $("resFaixa").innerHTML = faixaRodada(g, r);
    $("resTabela").innerHTML = `
      <thead><tr><th>Jogador</th><th>Total</th><th>Rodada</th>${g.categorias.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead>
      <tbody>${ids.map((id) => {
        const j = res[id] || { p: [], s: [], t: 0 };
        return `<tr class="${id === pid ? "eu" : ""}">
          <td class="quem">${nomeDe(id)}${players()[id] ? "" : " <small>(saiu)</small>"}</td>
          <td class="num total">${g.pontos[id] || 0}</td>
          <td class="num">+${j.t}</td>
          ${g.categorias.map((_, i) => {
            const s = j.s[i] || "vazia", txt = resp(r, id, i);
            return `<td class="cel st-${s}" title="${DICA[s]}"><span class="resp">${txt ? esc(txt) : "—"}</span><span class="pts pts-${s}">${ROTULO[s]}</span></td>`;
          }).join("")}
        </tr>`;
      }).join("")}</tbody>`;
    const ultima = r >= g.total;
    $("btnProxima").classList.toggle("escondido", !isHost());
    $("btnProxima").innerHTML = ultima ? '<i class="fas fa-flag-checkered"></i> Ver placar final' : '<i class="fas fa-forward"></i> Próxima rodada';
    $("resStatus").textContent = isHost() ? "" : "Aguardando o host continuar…";
  }

  // ---------- Placar final ----------
  function renderFinal(g) {
    const linhas = Object.keys(g.roster).map((id) => {
      let unicas = 0, stops = 0;
      Object.values(g.resultados || {}).forEach((rr) => {
        if (!rr) return;
        if (rr.stop === id) stops++;
        const j = rr.jog && rr.jog[id];
        if (j && j.s) unicas += j.s.filter((s) => s === "unica").length;
      });
      return { id, pts: g.pontos[id] || 0, unicas, stops };
    }).sort((a, b) => b.pts - a.pts || b.unicas - a.unicas);

    const top = linhas[0], empatados = linhas.filter((l) => l.pts === top.pts);
    $("finalCampeao").innerHTML = empatados.length > 1
      ? `🤝 Empate entre <b>${empatados.map((l) => nomeDe(l.id)).join("</b> e <b>")}</b> com <b>${top.pts}</b> pontos!`
      : `🏆 <b>${nomeDe(top.id)}</b> venceu com <b>${top.pts}</b> pontos!`;
    $("finalLinhas").innerHTML = linhas.map((l, i) => `
      <tr class="${l.id === pid ? "eu" : ""}">
        <td>${l.pts === top.pts ? MEDALHAS[0] : posTxt(i)}</td>
        <td>${nomeDe(l.id)}${l.id === pid ? " (você)" : ""}${players()[l.id] ? "" : " <small>(saiu)</small>"}</td>
        <td>${l.unicas}</td>
        <td>${l.stops}</td>
        <td><b>${l.pts}</b></td>
      </tr>`).join("");
    $("btnVoltarSala").classList.toggle("escondido", !isHost());
    $("finalStatus").textContent = isHost() ? "" : "O host pode voltar todos para a sala para jogar de novo.";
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

  $("salaCategorias").addEventListener("click", (e) => { const b = e.target.closest("[data-cat]"); if (b) alternarCategoria(b.dataset.cat); });
  $("btnNovaCat").addEventListener("click", criarCategoria);
  $("novaCat").addEventListener("keydown", (e) => { if (e.key === "Enter") criarCategoria(); });
  $("salaRodadas").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b && isHost()) ref.child("settings/rodadas").set(+b.dataset.val); });
  $("salaTempo").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b && isHost()) ref.child("settings/tempo").set(+b.dataset.val); });
  $("btnIniciar").addEventListener("click", iniciarPartida);

  // folha de respostas: salva enquanto digita, Enter pula para a próxima linha
  $("folha").addEventListener("input", () => {
    validarTudo();
    clearTimeout(salvarTimer);
    salvarTimer = setTimeout(salvar, 400);
  });
  $("folha").addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || !e.target.matches("input")) return;
    e.preventDefault();
    const lista = inputs(), k = lista.indexOf(e.target);
    if (k < lista.length - 1) lista[k + 1].focus();
    else if (!$("btnStop").disabled) $("btnStop").focus();
  });
  $("btnStop").addEventListener("click", apertarStop);

  $("votoLista").addEventListener("click", (e) => { const b = e.target.closest("[data-autor]"); if (b) votar(b.dataset.autor); });
  $("btnPronto").addEventListener("click", alternarPronto);
  $("btnEncerrarVoto").addEventListener("click", async () => {
    const g = room && room.game;
    if (!g || g.fase !== "votando") return;
    const i = g.catVoto || 0, ultima = i >= g.categorias.length - 1;
    const sim = await confirmar(ultima
      ? { icone: "⏹️", titulo: "Encerrar a votação?", texto: "Os pontos serão calculados com os votos dados até agora.", ok: "Encerrar", cancelar: "Voltar" }
      : { icone: "⏭️", titulo: `Avançar para "${g.categorias[i + 1]}"?`, texto: "A sala inteira vai para a próxima categoria, mesmo sem todos estarem prontos.", ok: "Avançar", cancelar: "Voltar" });
    const agoraG = room && room.game;
    if (sim && agoraG && agoraG.fase === "votando" && (agoraG.catVoto || 0) === i) avancarCategoria(agoraG);
  });

  $("btnProxima").addEventListener("click", proxima);
  $("btnVoltarSala").addEventListener("click", voltarSala);
  ["btnSairSala", "btnSairJogo", "btnSairVoto", "btnSairResultado", "btnSairFinal"].forEach((id) => $(id).addEventListener("click", confirmarSaida));

  // Link de convite (?sala=CÓDIGO): já entra se o nome estiver salvo
  $("mpNome").value = localStorage.getItem("stop-nome") || "";
  const convite = new URLSearchParams(location.search).get("sala");
  if (convite) {
    $("mpCodigo").value = convite.toUpperCase().slice(0, 5);
    if (meuNome()) $("btnEntrar").click();
    else { $("mpNome").focus(); toast(`Digite seu nome e clique em Entrar para jogar na sala ${convite.toUpperCase()}.`); }
  }
})();
