// =============================================================
//  Rei de Ouro — Multiplayer (Firebase)
// -------------------------------------------------------------
//  Usa o mesmo projeto Firebase do GeoChute (Js/JsGeoChute/firebase-config.js),
//  na mesma área "rooms" — as salas deste jogo são marcadas com jogo: "xadrez".
//
//  rooms/{CÓDIGO}
//    jogo, modo ("2x2"), host, status ("lobby" | "jogo"), cor (cor do host: "w" | "b" | "?"), tempo (min; 0 = livre), createdAt
//    players : { id: { name, at, conjunto, tabuleiro } }   estilos que o jogador usa (peças e a metade dele do tabuleiro)
//    game    : { id, brancas, pretas, nomes: { id }, conjuntos: { id }, tabuleiros: { id },
//                lances: [uci], oferta ("w" | "b" — quem propôs empate),
//                tempo, relogio: { w, b } (ms que sobravam quando a vez atual começou), ultimoEm (hora do último lance),
//                fim: { tipo: "desistencia" | "acordo" | "tempo", por }, revanche: { id: true } }
//
//  Relógio: cada lance desconta o tempo gasto de quem jogou (pelo horário do servidor).
//  Ele só começa a correr depois do primeiro lance. Quando um relógio zera, quem
//  perceber primeiro grava o fim "tempo" — a transação confere antes de aceitar.
//
//  Cada lance é gravado com uma transação que só aceita se a lista do servidor tiver
//  exatamente um lance a menos: assim os dois aparelhos nunca discordam da partida.
//  O tabuleiro, as regras e o fim por xeque-mate/empate ficam em xadrez.js.
//  Partidas online não dão ouro (o ouro vem só das vitórias contra o computador).
//
//  Tipos de jogo (modo): "2j" (2 jogadores), "4j" (cada um por si; regras em multi.js).
//  Partida de 4:  game: { id, n, assentos: [pid por assento], nomes/conjuntos/tabuleiros: { pid },
//    lances: ["de-para"], vez (assento), tempo, relogio: [ms por assento], ultimoEm,
//    fora: { "s<assento>": { em: nº de lances, motivo: desistiu | tempo | saiu } }, revanche: { pid: true } }
//    O xeque-mate e a captura do rei saem dos próprios lances (multi.js refaz a partida).
// =============================================================
(() => {
  const J = window.XadrezJogo, $ = (id) => document.getElementById(id);
  const SDK = "https://www.gstatic.com/firebasejs/10.12.2/";
  const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const JOGO = "xadrez";
  const MODOS = [
    { id: "2j", n: 2, texto: "Você contra um amigo" },
    { id: "4j", n: 4, texto: "Cada um por si, em cruz" },
  ];
  const nDe = (modo) => ({ "4j": 4 }[modo] || 2);
  const MJ = () => window.XadrezMultiJogo;
  const embaralhar = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const foraDe = (g) => { const f = {}; for (const [k, v] of Object.entries((g && g.fora) || {})) f[+k.slice(1)] = v; return f; };
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pid = sessionStorage.getItem("xadrez-pid") || (() => {
    const id = "p" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
    sessionStorage.setItem("xadrez-pid", id);
    return id;
  })();

  let offset = 0;
  const agora = () => Date.now() + offset;   // horário do servidor
  let db = null, ref = null, code = null, room = null, modoSel = "2j", jogoId = null, ofertaVista = null, revancheVista = null, revancheIniciada = null, ocupado = false;

  // ---------- Firebase ----------
  const loadScript = (src) => new Promise((ok, fail) => {
    const s = document.createElement("script");
    s.src = src; s.onload = ok;
    s.onerror = () => fail(new Error("Não foi possível conectar. Verifique sua internet."));
    document.head.appendChild(s);
  });
  async function initFirebase() {
    if (db) return db;
    if (!window.FIREBASE_CONFIG) throw new Error("O multiplayer não está configurado (firebase-config.js).");
    if (!window.firebase) {
      await loadScript(SDK + "firebase-app-compat.js");
      await loadScript(SDK + "firebase-database-compat.js");
    }
    if (!firebase.apps.length) firebase.initializeApp(window.FIREBASE_CONFIG);
    db = firebase.database();
    db.ref(".info/serverTimeOffset").on("value", (s) => (offset = s.val() || 0));
    return db;
  }

  function toast(msg) {
    const t = $("toast");
    t.textContent = msg; t.classList.add("show");
    clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("show"), 3500);
  }
  // roda uma ação com aviso de erro e sem cliques repetidos
  async function acao(fn) {
    if (ocupado) return;
    ocupado = true;
    try { await fn(); } catch (e) { toast(e.message || "Algo deu errado. Tente de novo."); } finally { ocupado = false; }
  }

  // ---------- tela Multiplayer ----------
  function montarMulti() {
    $("modos").innerHTML = MODOS.map((m) =>
      `<button class="modo ${modoSel === m.id ? "on" : ""}" data-modo="${m.id}">${m.n > 2 ? '<span class="tag">Novo</span>' : ""}` +
      `<b>${m.n} jogadores</b><small>${m.texto}</small></button>`).join("");
    const m = MODOS.find((x) => x.id === modoSel);
    $("modoPainel").innerHTML = `
      <div class="linha-codigo">
        <button class="botao" id="btnCriarSala"><i class="fas fa-plus"></i> Criar sala</button>
        <span class="ou">ou</span>
        <input class="campo codigo" id="mpCodigo" maxlength="5" placeholder="CÓDIGO" autocomplete="off">
        <button class="botao sec" id="btnEntrarSala"><i class="fas fa-right-to-bracket"></i> Entrar</button>
      </div>
      <p class="dica">${m.n > 2 ? "Levou xeque-mate, suas peças somem. Ganha quem sobrar. " : ""}Partidas online não valem ouro.</p>`;
    {
      $("btnCriarSala").onclick = () => acao(criarSala);
      $("btnEntrarSala").onclick = () => acao(() => entrar($("mpCodigo").value));
      $("mpCodigo").onkeydown = (ev) => { if (ev.key === "Enter") acao(() => entrar($("mpCodigo").value)); };
      const convite = new URLSearchParams(location.search).get("sala");
      if (convite && !code) $("mpCodigo").value = convite.toUpperCase();
    }
  }
  $("modos").addEventListener("click", (ev) => { const b = ev.target.closest(".modo"); if (!b) return; modoSel = b.dataset.modo; montarMulti(); });
  $("abaOnline").addEventListener("click", montarMulti);
  montarMulti();
  $("mpNome").value = localStorage.getItem("xadrez-nome") || "";

  const meuNome = () => $("mpNome").value.trim().slice(0, 16);
  function exigirNome() { if (meuNome()) return; $("mpNome").focus(); throw new Error("Digite seu nome para jogar."); }
  function genCode() { let c = ""; for (let i = 0; i < 5; i++) c += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]; return c; }

  // ---------- entrar / criar / sair ----------
  async function criarSala() {
    exigirNome();
    await initFirebase();
    for (let i = 0; i < 8; i++) {
      const c = genCode();
      const res = await db.ref("rooms/" + c).transaction((cur) => (cur ? undefined : {
        jogo: JOGO, modo: modoSel, host: pid, status: "lobby", cor: "w", tempo: 10, createdAt: firebase.database.ServerValue.TIMESTAMP,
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
    if (r.jogo !== JOGO) throw new Error("Esse código não é de uma sala do Rei de Ouro.");
    const g = r.game, voltando = g && (g.brancas === pid || g.pretas === pid || (g.assentos || []).includes(pid));
    if (r.status !== "lobby" && !voltando) throw new Error("Essa partida já começou.");
    if (!voltando && Object.keys(r.players || {}).length >= nDe(r.modo)) throw new Error("A sala está cheia.");
    code = c; ref = db.ref("rooms/" + c); room = r;
    const me = ref.child("players/" + pid);
    await me.set({ name: meuNome(), conjunto: J.est.conjunto, tabuleiro: J.est.tabuleiro, at: (r.players && r.players[pid] && r.players[pid].at) || firebase.database.ServerValue.TIMESTAMP });
    me.onDisconnect().remove();
    if (r.host === pid && r.status === "lobby") ref.onDisconnect().remove();   // host fechou a aba na espera: a sala some
    localStorage.setItem("xadrez-nome", meuNome());
    history.replaceState(null, "", location.pathname + "?sala=" + c);
    jogoId = null;
    ref.on("value", aoMudar);
  }

  async function sair(msg) {
    const r = ref, rm = room;
    if (r) {
      r.off("value", aoMudar);
      try {
        const sozinho = !rm || Object.keys(rm.players || {}).filter((id) => id !== pid).length === 0;
        await r.onDisconnect().cancel();
        if (sozinho || (rm.host === pid && rm.status === "lobby")) await r.remove();
        else await r.child("players/" + pid).remove();
      } catch (e) { /* a sala já não existe */ }
    }
    ref = null; room = null; code = null; jogoId = null;
    $("modal").classList.add("escondido");
    history.replaceState(null, "", location.pathname);
    J.mostrarTela("tela-multi"); montarMulti();
    if (msg) toast(msg);
  }

  // ---------- atualizações da sala ----------
  const isHost = () => room && room.host === pid;
  const outroId = (r = room) => Object.keys((r.game && r.game.nomes) || r.players || {}).find((id) => id !== pid);

  function aoMudar(snap) {
    const r = snap.val();
    if (!r) return sair("A sala foi fechada.");
    room = r;
    if (!r.players || !r.players[pid]) return sair("Você saiu da sala.");
    if (r.status === "lobby") renderSala();
    else if (r.game && r.game.n > 2) renderMulti();
    else renderJogo();
  }

  function renderSala() {
    const r = room, host = isHost();
    if ($("tela-sala").classList.contains("escondido")) J.mostrarTela("tela-sala");
    $("salaCodigo").textContent = code;
    const n = nDe(r.modo);
    $("salaModo").textContent = `${n} jogadores`;
    $("salaCorBox").classList.toggle("escondido", n > 2);
    const ids = Object.keys(r.players || {}).sort((a, b) => (r.players[a].at || 0) - (r.players[b].at || 0));
    $("salaJogadores").innerHTML = [...Array(n).keys()].map((i) => {
      const id = ids[i];
      if (!id) return `<div class="vaga vazia"><i class="fas fa-hourglass-half"></i> Esperando alguém entrar…</div>`;
      return `<div class="vaga"><i class="fas fa-user" style="color:${id === pid ? "var(--ouro)" : "var(--suave)"}"></i>` +
        `<span class="nome">${esc(r.players[id].name)}${id === pid ? " (você)" : ""}</span>${id === r.host ? '<span class="coroa"><i class="fas fa-crown"></i> host</span>' : ""}</div>`;
    }).join("");
    document.querySelectorAll("#salaCores .opcao").forEach((b) => b.classList.toggle("on", b.dataset.cor === (r.cor || "w")));
    $("salaCores").classList.toggle("travado", !host);
    const tempo = r.tempo ?? 10;
    $("salaTempos").innerHTML = J.TEMPOS.map((t) => `<button class="opcao ${tempo === t ? "on" : ""}" data-tempo="${t}"><i class="fas fa-stopwatch"></i> ${J.nomeTempo(t)}</button>`).join("");
    $("salaTempos").classList.toggle("travado", !host);
    $("btnComecar").classList.toggle("escondido", !host);
    $("btnComecar").disabled = ids.length < n;
    const faltam = n - ids.length;
    $("salaAviso").textContent = host
      ? (faltam > 0 ? (n > 2 ? `Mande o código para os outros jogadores. Falta${faltam > 1 ? "m" : ""} ${faltam}.` : "Mande o código para o seu adversário. Quando ele entrar, é só começar.") : `Tudo pronto! Pode começar.${n > 2 ? " Os lugares são sorteados." : ""}`)
      : (faltam > 0 ? `Esperando mais ${faltam} jogador${faltam > 1 ? "es" : ""}…` : "Esperando o host começar a partida.");
  }

  $("salaCores").addEventListener("click", (ev) => {
    const b = ev.target.closest(".opcao"); if (!b || !isHost() || !ref) return;
    ref.child("cor").set(b.dataset.cor);
  });
  $("salaTempos").addEventListener("click", (ev) => {
    const b = ev.target.closest(".opcao"); if (!b || !isHost() || !ref) return;
    ref.child("tempo").set(+b.dataset.tempo);
  });
  $("btnConvite").onclick = async () => {
    const link = location.origin + location.pathname + "?sala=" + code;
    try { await navigator.clipboard.writeText(link); toast("Convite copiado! Mande o link para o seu adversário."); }
    catch (e) { toast("Código da sala: " + code); }
  };
  $("btnSairSala").onclick = () => acao(() => sair());
  $("btnComecar").onclick = () => acao(comecar);

  // host cria a partida (também usado na revanche, trocando as cores)
  async function comecar(trocarDe) {
    if (nDe(room.modo) > 2) return comecarMulti(trocarDe);
    const r = room, outro = outroId(r);
    if (!isHost() || !outro || !r.players[outro]) throw new Error("Espere o adversário entrar na sala.");
    let brancas;
    if (trocarDe) brancas = trocarDe.pretas;
    else { const cor = r.cor === "?" ? (Math.random() < 0.5 ? "w" : "b") : (r.cor || "w"); brancas = cor === "w" ? pid : outro; }
    const pretas = brancas === pid ? outro : pid;
    const tempo = trocarDe ? (trocarDe.tempo || 0) : (r.tempo ?? 10);
    const game = {
      tempo, relogio: tempo ? { w: tempo * 60000, b: tempo * 60000 } : null,
      id: Date.now().toString(36), brancas, pretas,
      nomes: { [pid]: r.players[pid].name, [outro]: r.players[outro].name },
      conjuntos: { [pid]: r.players[pid].conjunto || "classicas", [outro]: r.players[outro].conjunto || "classicas" },
      tabuleiros: { [pid]: r.players[pid].tabuleiro || "classico", [outro]: r.players[outro].tabuleiro || "classico" },
      lances: [],
    };
    await ref.onDisconnect().cancel();                       // em jogo, a sala não some se o host recarregar
    await ref.child("players/" + pid).onDisconnect().remove();
    await ref.update({ status: "jogo", game });
  }

  // ---------- partida ----------
  const minhaCor = (g) => (g.brancas === pid ? "w" : "b");

  function renderJogo() {
    const r = room, g = r.game; if (!g) return;
    const outro = outroId(r), cor = minhaCor(g), nomeOutro = (g.nomes && g.nomes[outro]) || "Adversário";
    if (g.id !== jogoId) {
      jogoId = g.id; ofertaVista = null; revancheVista = null;
      J.iniciarOnline({
        id: g.id, cor, lances: g.lances || [], nomeOponente: nomeOutro,
        relogio: g.relogio || null, vezDesde: g.ultimoEm || null, agora,
        aoTempo: (corSemTempo) => finalizar({ tipo: "tempo", por: corSemTempo }, true).catch(() => {}),
        conjuntoOponente: (g.conjuntos && g.conjuntos[outro]) || "classicas",
        tabuleiroOponente: (g.tabuleiros && g.tabuleiros[outro]) || "classico",
        aoJogar: (lances) => enviarLance(lances),
        aoDesistir: () => acao(() => finalizar({ tipo: "desistencia", por: cor })),
        aoEmpate: () => acao(proporEmpate),
        aoRevanche: () => acao(pedirRevanche),
        aoSair: confirmarSaida,
      });
    } else J.sincronizar(g.lances || []);
    if (g.relogio) J.relogioOnline(g.relogio, g.ultimoEm || null);
    J.oponenteFora(!r.players[outro]);

    // fim por desistência ou empate combinado (xeque-mate e empates das regras o tabuleiro já detecta)
    if (g.fim) {
      if (g.fim.tipo === "tempo") J.tempoEsgotado(g.fim.por);
      else if (g.fim.tipo === "acordo") J.encerrarOnline("e", "Empate", "Empate combinado entre os dois.");
      else if (g.fim.tipo === "desistencia") {
        const eu = g.fim.por === cor;
        J.encerrarOnline(eu ? "d" : "v", eu ? "Você desistiu" : "Você venceu! 🏆", eu ? `A vitória ficou com ${esc(nomeOutro)}.` : `${esc(nomeOutro)} desistiu da partida.`);
      }
    }
    // proposta de empate do adversário
    const chaveOferta = g.oferta && !g.fim && g.oferta !== cor ? g.id + ":" + (g.lances || []).length : null;
    if (chaveOferta && chaveOferta !== ofertaVista && !J.terminou) {
      ofertaVista = chaveOferta;
      J.modal("Proposta de empate", `${esc(nomeOutro)} propôs empate.`,
        { texto: "<i class='fas fa-handshake'></i> Aceitar", acao: () => acao(() => finalizar({ tipo: "acordo" })) },
        { texto: "Recusar", acao: () => ref && ref.child("game/oferta").remove() });
    }
    // revanche
    const rv = g.revanche || {};
    if (rv[pid] && rv[outro] && isHost()) {
      if (revancheIniciada !== g.id) { revancheIniciada = g.id; comecar(g).catch((e) => toast(e.message)); }
    }
    else if (rv[pid] && !rv[outro]) J.avisoOnline(`Revanche pedida. Esperando ${nomeOutro}…`);
    else if (rv[outro] && !rv[pid] && revancheVista !== g.id) {
      revancheVista = g.id;
      J.modal("Revanche?", `${esc(nomeOutro)} quer jogar de novo. As cores se invertem.`,
        { texto: "<i class='fas fa-rotate-right'></i> Jogar de novo", acao: () => acao(pedirRevanche) },
        { texto: "Agora não" });
    }
  }

  function enviarLance(lances) {
    if (!ref) return;
    const id = jogoId;
    ref.child("game").transaction((cur) => {
      if (!cur || cur.id !== id || cur.fim) return;   // aborta
      const l = cur.lances || [];
      if (l.length !== lances.length - 1) return;
      if (cur.relogio) {
        const cor = l.length % 2 === 0 ? "w" : "b", t = agora();
        if (cur.ultimoEm) {
          const sobra = cur.relogio[cor] - (t - cur.ultimoEm);
          if (sobra <= 0) { cur.relogio[cor] = 0; cur.fim = { tipo: "tempo", por: cor }; cur.oferta = null; return cur; }   // o lance chegou tarde
          cur.relogio[cor] = sobra;
        }
        cur.ultimoEm = t;
      }
      cur.lances = lances; cur.oferta = null;
      return cur;
    }, (err, ok, snap) => {
      const g = snap && snap.val();
      if (g && g.id === id && (g.lances || []).length !== lances.length) J.sincronizar(g.lances || [], true);
    }, false);
  }
  async function finalizar(fim, conferirTempo) {
    if (!ref) return;
    const id = jogoId;
    await ref.child("game").transaction((cur) => {
      if (!cur || cur.id !== id || cur.fim) return;
      if (conferirTempo) {   // só aceita se o relógio de fato zerou
        const l = cur.lances || [], cor = l.length % 2 === 0 ? "w" : "b";
        if (!cur.relogio || !cur.ultimoEm || cor !== fim.por || agora() - cur.ultimoEm < cur.relogio[cor]) return;
        cur.relogio[cor] = 0;
      }
      cur.fim = fim; cur.oferta = null; return cur;
    });
  }
  async function proporEmpate() {
    const g = room && room.game; if (!g || g.fim) return;
    if (g.oferta === minhaCor(g)) return toast("Você já propôs empate. Esperando a resposta.");
    await ref.child("game/oferta").set(minhaCor(g));
    toast("Proposta de empate enviada.");
  }
  async function pedirRevanche() {
    const g = room && room.game; if (!g) return;
    if (g.n > 2 ? Object.keys(room.players).length < g.n : !room.players[outroId()]) throw new Error(g.n > 2 ? `A revanche precisa de ${g.n} jogadores na sala.` : "O adversário saiu da sala.");
    await ref.child("game/revanche/" + pid).set(true);
  }
  function confirmarSaida() {
    const g = room && room.game, emJogo = g && !g.fim && !J.terminou;
    J.modal("Sair da sala?", emJogo ? "A partida está em andamento: sair conta como desistência." : "Você vai voltar para a tela do multiplayer.",
      { texto: "<i class='fas fa-right-from-bracket'></i> Sair", acao: () => acao(async () => { if (emJogo) await finalizar({ tipo: "desistencia", por: minhaCor(g) }); await sair(); }) },
      { texto: "Ficar" });
  }

  // ---------- partida de 4 jogadores ----------
  async function comecarMulti(anterior) {
    const r = room, n = nDe(r.modo), ids = Object.keys(r.players || {}).sort((a, b) => (r.players[a].at || 0) - (r.players[b].at || 0));
    if (!isHost() || ids.length < n) throw new Error(`Precisa de ${n} jogadores na sala.`);
    const assentos = embaralhar(ids.slice(0, n));
    const tempo = anterior ? (anterior.tempo || 0) : (r.tempo ?? 10);
    const de = (campo, padrao) => Object.fromEntries(assentos.map((id) => [id, r.players[id][campo] || padrao]));
    const game = {
      id: Date.now().toString(36), n, assentos, nomes: de("name", "Jogador"), conjuntos: de("conjunto", "classicas"), tabuleiros: de("tabuleiro", "classico"),
      tempo, relogio: tempo ? Array(n).fill(tempo * 60000) : null, lances: [], vez: 0,
    };
    await ref.onDisconnect().cancel();
    await ref.child("players/" + pid).onDisconnect().remove();
    await ref.update({ status: "jogo", game });
  }

  const ausentes = {};   // host: desde quando cada jogador sumiu da sala
  function renderMulti() {
    const r = room, g = r.game; if (!g) return;
    const meu = g.assentos.indexOf(pid);
    if (g.id !== jogoId) {
      jogoId = g.id; revancheVista = null;
      MJ().iniciar({
        id: g.id, n: g.n, assento: meu, local: false, agora,
        nomes: g.assentos.map((id) => g.nomes[id]),
        conjuntos: g.assentos.map((id) => (g.conjuntos || {})[id] || "classicas"),
        tabuleiros: g.assentos.map((id) => (g.tabuleiros || {})[id] || "classico"),
        relogio: g.relogio || null,
        aoJogar: (txt, P) => enviarMulti(txt, P),
        aoDesistir: () => acao(() => eliminarMulti(meu, "desistiu")),
        aoSair: confirmarSaidaMulti,
        aoRevanche: () => acao(pedirRevanche),
        aoTempo: (s) => eliminarMulti(s, "tempo").catch(() => {}),
      });
    }
    MJ().sincronizar({ lances: g.lances || [], fora: foraDe(g), relogio: g.relogio, ultimoEm: g.ultimoEm });
    MJ().presentes(g.assentos.map((id) => !!r.players[id]));
    // revanche: quando todos que estão na sala pedirem
    const rv = g.revanche || {}, naSala = Object.keys(r.players);
    const todos = naSala.length >= g.n && naSala.every((id) => rv[id]);
    if (todos && isHost() && revancheIniciada !== g.id) { revancheIniciada = g.id; comecarMulti(g).catch((e) => toast(e.message)); }
    else if (!rv[pid] && Object.keys(rv).length && revancheVista !== g.id && MJ().S && MJ().S.terminou) {
      revancheVista = g.id;
      const quem = Object.keys(rv).map((id) => esc(g.nomes[id] || "Alguém")).join(", ");
      J.modal("Revanche?", `${quem} quer${Object.keys(rv).length > 1 ? "em" : ""} jogar de novo. Os lugares são sorteados de novo.`,
        { texto: "<i class='fas fa-rotate-right'></i> Jogar de novo", acao: () => acao(pedirRevanche) }, { texto: "Agora não" });
    } else if (rv[pid] && !todos) toast(`Revanche pedida. Esperando os outros (${Object.keys(rv).length}/${g.n})…`);
  }

  // host: quem sumiu da sala por mais de 20 s sai da partida (as peças somem)
  setInterval(() => {
    const r = room, g = r && r.game, S = MJ() && MJ().S;
    if (!g || g.n <= 2 || !isHost() || !S || S.terminou || S.local) return;
    g.assentos.forEach((id, s) => {
      if (r.players[id] || !S.P.vivos[s]) { delete ausentes[id]; return; }
      ausentes[id] = ausentes[id] || Date.now();
      if (Date.now() - ausentes[id] > 20000) { delete ausentes[id]; eliminarMulti(s, "saiu").catch(() => {}); }
    });
  }, 3000);

  function enviarMulti(txt, P) {
    if (!ref) return;
    const id = jogoId, meu = room.game.assentos.indexOf(pid), len = MJ().S.lances.length, novaVez = P.fim().fim ? -1 : P.vez;
    ref.child("game").transaction((cur) => {
      if (!cur || cur.id !== id) return;
      const l = cur.lances || [];
      if (l.length !== len - 1 || cur.vez !== meu) return;   // fora da vez ou fora de ordem
      const t = agora();
      if (cur.relogio) {
        if (cur.ultimoEm) {
          const sobra = cur.relogio[meu] - (t - cur.ultimoEm);
          if (sobra <= 0) return;   // o tempo acabou antes: o aviso de tempo tira o jogador
          cur.relogio[meu] = sobra;
        }
        cur.ultimoEm = t;
      }
      cur.lances = l.concat([txt]); cur.vez = novaVez;
      return cur;
    }, (err, ok, snap) => {
      const g = snap && snap.val();
      if (!ok && g && g.id === id) MJ().sincronizar({ lances: g.lances || [], fora: foraDe(g), relogio: g.relogio, ultimoEm: g.ultimoEm });
    }, false);
  }

  // tira um jogador da partida (desistência, tempo ou abandono); as peças dele somem
  async function eliminarMulti(s, motivo) {
    if (!ref) return;
    const id = jogoId;
    await ref.child("game").transaction((cur) => {
      if (!cur || cur.id !== id) return;
      const fora = foraDe(cur); if (fora[s]) return;
      const l = cur.lances || [], P = window.XadrezMulti.refazer(cur.n, l, fora);
      if (!P.vivos[s] || P.fim().fim) return;
      const t = agora();
      if (motivo === "tempo") {   // só se o relógio de fato zerou
        if (!cur.relogio || !cur.ultimoEm || cur.vez !== s || t - cur.ultimoEm < cur.relogio[s]) return;
        cur.relogio[s] = 0;
      }
      const eraVez = P.vez === s;
      P.eliminar(s, motivo, null, l.length);
      cur.fora = cur.fora || {}; cur.fora["s" + s] = { em: l.length, motivo };
      cur.vez = P.fim().fim ? -1 : P.vez;
      if (eraVez && cur.relogio && cur.ultimoEm) cur.ultimoEm = t;   // a vez do próximo começa agora
      return cur;
    });
  }

  function confirmarSaidaMulti() {
    const S = MJ().S, meu = room && room.game ? room.game.assentos.indexOf(pid) : -1;
    const emJogo = S && !S.terminou && meu >= 0 && S.P.vivos[meu];
    J.modal("Sair da sala?", emJogo ? "A partida está em andamento: você sai e todas as suas peças somem do tabuleiro." : "Você vai voltar para a tela do multiplayer.",
      { texto: "<i class='fas fa-right-from-bracket'></i> Sair", acao: () => acao(async () => { if (emJogo) await eliminarMulti(meu, "saiu"); await sair(); }) },
      { texto: "Ficar" });
  }

  // ---------- convite pelo link (?sala=CÓDIGO) ----------
  const convite = new URLSearchParams(location.search).get("sala");
  if (convite) {
    J.mostrarTela("tela-multi"); montarMulti();
    if (meuNome()) acao(() => entrar(convite));
    else toast("Digite seu nome e clique em Entrar.");
  }
  window.XadrezOnline = { get room() { return room; }, pid };
})();
