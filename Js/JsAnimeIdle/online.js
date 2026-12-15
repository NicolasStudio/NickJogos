// =============================================================
//  Anime Idle — Multijogador (todos contra todos) com Firebase
// -------------------------------------------------------------
//  Usa o mesmo projeto Firebase do GeoChute (Js/JsGeoChute/firebase-config.js),
//  na mesma área "rooms" — as salas do Anime Idle são marcadas com jogo: "animeIdle".
//
//  rooms/{CÓDIGO}
//    jogo      : "animeIdle"
//    host      : id do jogador que criou a sala
//    status    : "lobby" | "game"
//    settings  : { rodadas }
//    players   : { id: { name, at } }        (some sozinho quando o jogador cai)
//    game      : { roster, alvos, total, rodada, fase, inicios, fins }
//    progresso : { rodada: { id: { n, ok, t, desistiu } } }
//
//  Todos recebem o mesmo personagem e o cronômetro larga junto para todos.
//  Ranking da rodada = ordem de quem acertou (menor tempo). Placar final = soma
//  dos tempos; quem não acerta leva o tempo da rodada + 1 minuto de penalidade.
//  O host é quem "apita": encerra a rodada (todos acertaram/desistiram ou ele
//  mandou encerrar) e passa para a próxima.
// =============================================================

const SDK = "https://www.gstatic.com/firebasejs/10.12.2/";
const CONFIG = "Js/JsGeoChute/firebase-config.js";
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sem O/0, I/1
const JOGO = "animeIdle";
const LARGADA_MS = 3500;      // contagem "3, 2, 1" antes de cada rodada
const PENALIDADE_MS = 60000;  // quem não acerta: tempo da rodada + 1 minuto
const MEDALHAS = ["🥇", "🥈", "🥉"];

export function iniciarOnline(api) {
  const { $, esc, fmtTempo, toast, porId, protagonistas } = api;

  // Identidade do jogador neste navegador
  const pid = localStorage.getItem("ai-pid") || (() => {
    const id = "p" + Math.random().toString(36).slice(2, 10);
    localStorage.setItem("ai-pid", id);
    return id;
  })();

  let db = null, offset = 0;
  let ref = null, code = null, room = null, viewKey = null, encerrando = null;
  const O = { ativo: false, sair: (msg) => sair(msg), confirmarSaida: () => confirmarSaida(), aoCarregar };

  const agora = () => Date.now() + offset;
  const isHost = () => room && room.host === pid;
  const players = () => (room && room.players) || {};
  const prog = (r) => (room && room.progresso && room.progresso[r]) || {};
  const nomeDe = (id) => esc((room.game && room.game.roster[id] && room.game.roster[id].name) || (players()[id] && players()[id].name) || "?");
  const plural = (n, s) => `${n} ${s}${n === 1 ? "" : "s"}`;
  const posTxt = (i) => MEDALHAS[i] || `${i + 1}º`;

  // ---------- Firebase ----------
  const loadScript = (src) => new Promise((ok, fail) => {
    const s = document.createElement("script");
    s.src = src; s.onload = ok;
    s.onerror = () => fail(new Error("Não foi possível conectar. Verifique sua internet."));
    document.head.appendChild(s);
  });

  async function initFirebase() {
    if (db) return db;
    if (!window.FIREBASE_CONFIG) await loadScript(CONFIG);
    if (!window.firebase) {
      await loadScript(SDK + "firebase-app-compat.js");
      await loadScript(SDK + "firebase-database-compat.js");
    }
    if (!firebase.apps.length) firebase.initializeApp(window.FIREBASE_CONFIG);
    db = firebase.database();
    db.ref(".info/serverTimeOffset").on("value", (s) => (offset = s.val() || 0));
    return db;
  }

  // ---------- Entrar / criar / sair ----------
  function genCode() { let c = ""; for (let i = 0; i < 5; i++) c += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]; return c; }
  function meuNome() { return $("mpNome").value.trim().slice(0, 16); }
  function exigirNome() {
    if (meuNome()) return;
    $("mpNome").focus();
    throw new Error("Digite seu nome para jogar online.");
  }

  async function criarSala() {
    exigirNome();
    await initFirebase();
    for (let i = 0; i < 8; i++) {
      const c = genCode();
      const res = await db.ref("rooms/" + c).transaction((cur) => (cur ? undefined : {
        jogo: JOGO, host: pid, status: "lobby", createdAt: firebase.database.ServerValue.TIMESTAMP,
        settings: { rodadas: 5 }, // animes: null = todos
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
    if (r.jogo !== JOGO) throw new Error("Esse código não é de uma sala do Quem sou eu? Anime.");
    if (r.status !== "lobby") throw new Error("Essa partida já começou. Espere ela acabar e tente de novo.");
    code = c; ref = db.ref("rooms/" + c); room = r;
    const me = ref.child("players/" + pid);
    await me.set({ name: meuNome(), at: firebase.database.ServerValue.TIMESTAMP });
    me.onDisconnect().remove();
    if (r.host === pid) ref.onDisconnect().remove(); // host caiu = sala encerrada
    localStorage.setItem("ai-nome", meuNome());
    history.replaceState(null, "", location.pathname + "?sala=" + c);
    O.ativo = true;
    viewKey = null;
    ref.on("value", aoMudar);
  }

  async function sair(msg) {
    const r = ref, eraHost = isHost();
    O.ativo = false;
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
    ref = null; room = null; code = null; viewKey = null; encerrando = null;
    history.replaceState(null, "", location.pathname);
    api.voltarAoInicio();
    if (msg) toast(msg);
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
  function renderSala() {
    if (viewKey !== "sala") {
      viewKey = "sala";
      encerrando = null;
      api.pararRodada();
      api.mostrar("sala");
    }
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

    api.montarChips($("salaAnimes"), room.settings.animes, {
      somenteLeitura: !isHost(),
      aoMudar: (novo) => ref.child("settings/animes").set(novo),
    });
    const disponiveis = api.daPool(room.settings.animes).length;

    const seg = $("salaRodadas");
    seg.classList.toggle("readonly", !isHost());
    seg.querySelectorAll("button").forEach((b) => {
      b.classList.toggle("on", +b.dataset.val === room.settings.rodadas);
      b.disabled = !isHost();
    });

    const pronto = ids.length >= 2;
    $("btnIniciar").classList.toggle("escondido", !isHost());
    $("btnIniciar").disabled = !pronto;
    $("salaStatus").textContent = isHost()
      ? (pronto ? "Tudo pronto! Clique em Iniciar quando quiser." : "Mande o convite: precisa de pelo menos mais 1 jogador.")
      : "Aguardando o host iniciar a partida…";
    if (disponiveis < room.settings.rodadas) {
      $("salaStatus").textContent += ` Os animes escolhidos têm ${disponiveis} personagens, então a partida terá ${disponiveis} rodadas.`;
    }
  }

  function iniciarPartida() {
    if (!isHost()) return;
    const roster = {};
    Object.keys(players()).forEach((id) => (roster[id] = { name: players()[id].name || "?" }));
    // personagens sorteados sem repetir
    const animes = room.settings.animes || null;
    const ids = api.daPool(animes).map((p) => p.id);
    for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
    const alvos = ids.slice(0, room.settings.rodadas);
    ref.update({
      status: "game", progresso: null,
      game: { roster, alvos, animes, total: alvos.length, rodada: 1, fase: "jogando", inicios: { 1: agora() + LARGADA_MS } },
    });
  }

  // ---------- Partida ----------
  function renderPartida() {
    const g = room.game;
    if (!g) return;
    const key = `${g.fase}-${g.rodada}`;
    if (g.fase === "jogando") {
      if (viewKey !== key) montarRodada(g);
      atualizarCorrida(g);
    } else if (g.fase === "resultado") {
      if (viewKey !== key) { api.pararRodada(); api.mostrar("resultado"); }
      renderResultado(g);
    } else if (g.fase === "final") {
      if (viewKey !== key) { api.pararRodada(); api.mostrar("final"); }
      renderFinal(g);
    }
    viewKey = key;
  }

  function montarRodada(g) {
    const r = g.rodada;
    api.mostrar("jogo");
    api.prepararTelaJogo({ solo: false, rodada: r, total: g.total });
    api.iniciarRodada({
      alvo: porId.get(g.alvos[r - 1]),
      pool: api.daPool(g.animes),
      inicio: g.inicios[r],
      agora,
      aoChutar: (p, n, acertou, tempo) => {
        const upd = { n };
        if (acertou) { upd.ok = true; upd.t = Math.round(tempo); }
        ref.child(`progresso/${r}/${pid}`).update(upd);
      },
      aoAcertar: (n, tempo) => {
        // posição = quantos acertaram antes de mim + 1
        const p = prog(r);
        const antes = Object.keys(p).filter((id) => id !== pid && p[id].ok && p[id].t < tempo).length;
        api.mostrarVitoria({
          imagem: porId.get(g.alvos[r - 1]).imagem,
          html: `Você acertou em <strong>${fmtTempo(tempo)}</strong> (${plural(n, "tentativa")}) e ficou em <strong>${antes + 1}º lugar</strong>! Aguardando os outros…`,
          botoes: false,
        });
      },
    });
  }

  // Ordem da rodada: quem acertou (menor tempo; empate = menos tentativas),
  // depois quem ainda está tentando, quem desistiu e quem saiu
  function classificar(g, r) {
    const p = prog(r);
    const peso = (j) => (j.ok ? 0 : j.saiu ? 3 : j.desistiu ? 2 : 1);
    return Object.keys(g.roster).map((id) => ({
      id, n: (p[id] && p[id].n) || 0, ok: !!(p[id] && p[id].ok), t: p[id] && p[id].t,
      desistiu: !!(p[id] && p[id].desistiu), saiu: !players()[id],
    })).sort((a, b) => peso(a) - peso(b) || (a.ok ? a.t - b.t || a.n - b.n : b.n - a.n));
  }

  function atualizarCorrida(g) {
    const lista = classificar(g, g.rodada);
    $("corrida").innerHTML = lista.map((j, i) => {
      const estado = j.ok ? `✔ ${fmtTempo(j.t)} · ${plural(j.n, "tentativa")}`
        : j.saiu ? "saiu" : j.desistiu ? "🏳️ desistiu" : `pensando… ${plural(j.n, "tentativa")}`;
      return `<li class="${j.ok ? "ok" : j.saiu || j.desistiu ? "fora" : ""} ${j.id === pid ? "eu" : ""}">
        <span class="pos">${j.ok ? posTxt(i) : "…"}</span>
        <b>${nomeDe(j.id)}${j.id === pid ? " (você)" : ""}</b>
        <span class="estado">${estado}</span>
      </li>`;
    }).join("");

    const meu = prog(g.rodada)[pid] || {};
    $("btnDesistir").classList.toggle("escondido", !!(meu.ok || meu.desistiu));
    $("btnEncerrar").classList.toggle("escondido", !isHost());
    if (meu.desistiu) api.travarBusca();
  }

  async function desistir() {
    let g = room && room.game;
    if (!g || g.fase !== "jogando") return;
    const sim = await api.confirmar({
      icone: "🏳️", titulo: "Desistir da rodada?",
      texto: "Você leva o tempo da rodada + 1 minuto de penalidade.",
      ok: "Desistir", cancelar: "Continuar",
    });
    g = room && room.game; // a rodada pode ter acabado enquanto o modal estava aberto
    if (!sim || !g || g.fase !== "jogando") return;
    ref.child(`progresso/${g.rodada}/${pid}`).update({ desistiu: true });
    api.travarBusca();
    api.mostrarVitoria({ titulo: "Desistiu", html: "Você desistiu desta rodada. Aguardando os outros…", botoes: false });
  }

  // ---------- Host: encerra a rodada e avança ----------
  function hostConferir() {
    const g = room.game;
    if (room.status !== "game" || !g || g.fase !== "jogando") return;
    const p = prog(g.rodada);
    const ativos = Object.keys(g.roster).filter((id) => players()[id]);
    if (ativos.length && ativos.every((id) => p[id] && (p[id].ok || p[id].desistiu))) encerrarRodada(g);
  }

  function encerrarRodada(g) {
    if (encerrando === g.rodada) return;
    encerrando = g.rodada;
    ref.child("game").update({ fase: "resultado", ["fins/" + g.rodada]: agora() });
  }

  function proxima() {
    const g = room && room.game;
    if (!isHost() || !g || g.fase !== "resultado") return;
    if (g.rodada >= g.total) return ref.child("game").update({ fase: "final" });
    ref.child("game").update({ fase: "jogando", rodada: g.rodada + 1, ["inicios/" + (g.rodada + 1)]: agora() + LARGADA_MS });
  }

  // ---------- Resultado da rodada ----------
  function renderResultado(g) {
    const r = g.rodada, alvo = porId.get(g.alvos[r - 1]);
    $("resTitulo").textContent = `Rodada ${r}/${g.total}`;
    $("resImagem").src = alvo.imagem;
    $("resNome").textContent = alvo.nome;
    $("resRanking").innerHTML = classificar(g, r).map((j, i) => `
      <li class="${j.ok ? "ok" : "fora"} ${j.id === pid ? "eu" : ""}">
        <span class="pos">${j.ok ? posTxt(i) : "—"}</span>
        <b>${nomeDe(j.id)}${j.id === pid ? " (você)" : ""}</b>
        <span class="tempo">${j.ok ? fmtTempo(j.t) : j.saiu ? "saiu" : j.desistiu ? "desistiu" : "não acertou"}</span>
        <span class="tent">${plural(j.n, "tentativa")}</span>
      </li>`).join("");
    const ultima = r >= g.total;
    $("btnProxima").classList.toggle("escondido", !isHost());
    $("btnProxima").innerHTML = ultima ? '<i class="fas fa-flag-checkered"></i> Ver placar final' : '<i class="fas fa-forward"></i> Próxima rodada';
    $("resStatus").textContent = isHost() ? "" : "Aguardando o host continuar…";
  }

  // ---------- Placar final ----------
  function renderFinal(g) {
    const linhas = Object.keys(g.roster).map((id) => {
      let tempo = 0, acertos = 0, vitorias = 0;
      for (let r = 1; r <= g.total; r++) {
        const p = prog(r)[id];
        if (p && p.ok) {
          tempo += p.t; acertos++;
          if (classificar(g, r)[0].id === id) vitorias++;
        } else {
          const ini = g.inicios && g.inicios[r], fim = g.fins && g.fins[r];
          tempo += (ini && fim ? Math.max(0, fim - ini) : 0) + PENALIDADE_MS;
        }
      }
      return { id, tempo, acertos, vitorias };
    }).sort((a, b) => a.tempo - b.tempo || b.acertos - a.acertos);

    const campeao = linhas[0];
    $("finalCampeao").innerHTML = campeao ? `🏆 <b>${nomeDe(campeao.id)}</b> venceu com <b>${fmtTempo(campeao.tempo)}</b>!` : "";
    $("finalLinhas").innerHTML = linhas.map((l, i) => `
      <tr class="${l.id === pid ? "eu" : ""}">
        <td>${posTxt(i)}</td>
        <td>${nomeDe(l.id)}${l.id === pid ? " (você)" : ""}${players()[l.id] ? "" : " <small>(saiu)</small>"}</td>
        <td>${l.acertos}/${g.total}</td>
        <td>${l.vitorias}</td>
        <td>${fmtTempo(l.tempo)}</td>
      </tr>`).join("");
    $("btnVoltarSala").classList.toggle("escondido", !isHost());
    $("finalStatus").textContent = isHost() ? "" : "O host pode voltar todos para a sala para jogar de novo.";
  }

  function voltarSala() {
    if (isHost()) ref.update({ status: "lobby", game: null, progresso: null });
  }

  // ---------- Botões ----------
  // mostra "Conectando…" enquanto espera o Firebase e avisa o erro, se houver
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
  $("mpCodigo").addEventListener("input", (e) => (e.target.value = e.target.value.toUpperCase()));
  $("btnConvite").addEventListener("click", async () => {
    const link = location.origin + location.pathname + "?sala=" + code;
    try { await navigator.clipboard.writeText(link); toast("Convite copiado! Mande o link para seus amigos."); }
    catch { prompt("Copie o link do convite:", link); }
  });
  $("salaRodadas").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (b && isHost()) ref.child("settings/rodadas").set(+b.dataset.val);
  });
  $("btnIniciar").addEventListener("click", iniciarPartida);
  $("btnDesistir").addEventListener("click", desistir);
  $("btnEncerrar").addEventListener("click", async () => {
    const sim = await api.confirmar({
      icone: "⏹️", titulo: "Encerrar a rodada?",
      texto: "Quem ainda não acertou leva penalidade.",
      ok: "Encerrar", cancelar: "Voltar",
    });
    if (sim && room && room.game && room.game.fase === "jogando") encerrarRodada(room.game);
  });
  $("btnProxima").addEventListener("click", proxima);
  $("btnVoltarSala").addEventListener("click", voltarSala);
  async function confirmarSaida() {
    const sim = await api.confirmar({
      icone: "🚪", titulo: "Sair da sala?",
      texto: isHost() ? "Você é o host: a sala será fechada para todos." : "Você pode voltar depois pelo código ou link de convite.",
      ok: "Sair", cancelar: "Ficar",
    });
    if (sim && O.ativo) sair();
  }
  ["btnSairSala", "btnSairResultado", "btnSairFinal"].forEach((id) => $(id).addEventListener("click", confirmarSaida));

  // Abriu um link de convite (?sala=CÓDIGO): já entra se o nome estiver salvo
  function aoCarregar() {
    $("mpNome").value = localStorage.getItem("ai-nome") || "";
    const c = new URLSearchParams(location.search).get("sala");
    if (!c) return;
    $("mpCodigo").value = c.toUpperCase();
    if (meuNome()) $("btnEntrar").click();
    else { $("mpNome").focus(); toast(`Digite seu nome e clique em Entrar para jogar na sala ${c.toUpperCase()}.`); }
  }

  return O;
}
