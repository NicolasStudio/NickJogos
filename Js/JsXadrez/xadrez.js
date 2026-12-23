// =============================================================
//  Rei de Ouro — partida contra o computador, ouro, loja de estilos e o tabuleiro
//  das partidas online (a sala e o Firebase ficam em online.js)
// -------------------------------------------------------------
//  Save no navegador (localStorage "xadrez-v1"):
//    ouro, ouroTotal, tabuleiros/pecas (comprados), tabuleiro/conjunto (em uso),
//    stats { nivel: { v, e, d } }, statsOnline { v, e, d } e partida em andamento { fen0, lances, sans, nivel, cor }.
//  Estilo comprado vale só para as SUAS peças: o computador usa as clássicas e,
//  no online, o adversário aparece com o conjunto que ele usa.
//  O computador pensa num Web Worker (ia-worker.js); se o navegador não deixar
//  (ex.: página aberta direto do arquivo), ele pensa na própria página.
// =============================================================
(() => {
  const X = window.Xadrez, E = window.XadrezEstilos, $ = (id) => document.getElementById(id);
  const CHAVE = "xadrez-v1";

  // o computador é sempre forte: o nível só muda o tempo para pensar (e o prêmio)
  const NIVEIS = {
    dificil: { nome: "Difícil", icone: "🔥", tempo: 1500, vitoria: 60, empate: 20, texto: "1,5 s por lance" },
    mestre: { nome: "Mestre", icone: "👑", tempo: 4000, vitoria: 150, empate: 50, texto: "4 s por lance" },
  };
  const OURO_PECA = [0, 1, 3, 3, 5, 9, 0];   // ouro por peça capturada (índice = tipo)
  const LETRA = [null, "p", "n", "b", "r", "q", "k"];
  const TEMPOS = [1, 3, 5, 10, 0];   // minutos de relógio para cada jogador (0 = sem relógio)
  const nomeTempo = (t) => (t ? `${t} min` : "Livre");

  // ---------------- save ----------------
  const padrao = () => ({ ouro: 0, ouroTotal: 0, tabuleiros: ["classico"], pecas: ["classicas"], tabuleiro: "classico", conjunto: "classicas",
    stats: { dificil: { v: 0, e: 0, d: 0 }, mestre: { v: 0, e: 0, d: 0 } }, statsOnline: { v: 0, e: 0, d: 0 }, ultimaOnline: null,
    partida: null, nivel: "dificil", cor: "w", tempo: 10 });
  function carregar() {
    try {
      const s = JSON.parse(localStorage.getItem(CHAVE));
      if (s) { const p = padrao(); return { ...p, ...s, stats: { ...p.stats, ...(s.stats || {}) } }; }
    } catch (e) { /* save corrompido: começa do zero */ }
    return padrao();
  }
  const est = carregar();
  if (!TEMPOS.includes(est.tempo)) est.tempo = 10;   // opção de tempo que não existe mais
  const salvar = () => localStorage.setItem(CHAVE, JSON.stringify(est));

  document.body.insertAdjacentHTML("afterbegin", E.DEGRADES);

  // ---------------- telas ----------------
  function mostrarAba(aba) {
    document.querySelectorAll("#fichas .ficha").forEach((b) => b.classList.toggle("on", b.dataset.aba === aba));
    $("folha-pve").classList.toggle("escondido", aba !== "pve");
    $("folha-online").classList.toggle("escondido", aba !== "online");
  }
  function mostrarTela(id) {
    if (id === "tela-multi") { id = "tela-menu"; mostrarAba("online"); }   // o multiplayer é a aba Online do menu
    document.querySelectorAll("main > .tela").forEach((t) => t.classList.toggle("escondido", t.id !== id));
    document.body.classList.toggle("jogando", id === "tela-jogo" || id === "tela-mjogo");
    if (id === "tela-menu") montarMenu();
    if (id === "tela-loja") montarLoja();
  }
  function atualizarOuro(animar) {
    $("ouro").textContent = est.ouro;
    if (animar) { const b = $("ouro").parentElement; b.classList.remove("ganhou"); void b.offsetWidth; b.classList.add("ganhou"); }
  }

  // ---------------- modal ----------------
  function modal(titulo, html, ok, cancelar) {
    $("modalTitulo").innerHTML = titulo; $("modalTexto").innerHTML = html;
    const bOk = $("modalOk"), bC = $("modalCancelar");
    bOk.innerHTML = ok.texto; bOk.onclick = () => { $("modal").classList.add("escondido"); ok.acao && ok.acao(); };
    bC.classList.toggle("escondido", !cancelar);
    if (cancelar) { bC.innerHTML = cancelar.texto; bC.onclick = () => { $("modal").classList.add("escondido"); cancelar.acao && cancelar.acao(); }; }
    $("modal").classList.remove("escondido");
  }

  // ---------------- prévias (mini tabuleiros) ----------------
  const INICIO_MINI = ["rnbqkbnr", "pppppppp", "........", "........", "........", "........", "PPPPPPPP", "RNBQKBNR"];
  // o tabuleiro comprado pinta só a SUA metade (e a sua metade da moldura); a outra é do adversário
  const corMoldura = (t) => (t.extra === "real" ? "#c9a03a" : t.moldura);
  function aplicarTabuleiro(el, idEu, idEle = "classico", euEmbaixo = true) {
    const a = E.tabuleiro(idEu), b = E.tabuleiro(idEle);
    el.style.setProperty("--eu-clara", a.clara); el.style.setProperty("--eu-escura", a.escura);
    el.style.setProperty("--ele-clara", b.clara); el.style.setProperty("--ele-escura", b.escura);
    el.style.setProperty("--moldura-baixo", corMoldura(euEmbaixo ? a : b));
    el.style.setProperty("--moldura-cima", corMoldura(euEmbaixo ? b : a));
    el.classList.toggle("neon", a.extra === "neon");   // brilho em volta: só se o SEU tabuleiro for o neon
    el.dataset.fxEu = a.extra || ""; el.dataset.fxEle = b.extra || "";
  }
  const classeMetade = (el, eu) => { const fx = el.dataset[eu ? "fxEu" : "fxEle"]; return (eu ? "eu" : "ele") + (fx ? " fx-" + fx : ""); };
  function miniTabuleiro(el, tabId, conjId, linhas = INICIO_MINI, conjPretas = "classicas") {
    aplicarTabuleiro(el, tabId);   // embaixo o seu tabuleiro, em cima o clássico (adversário)
    el.innerHTML = `<div class="grade" style="grid-template-columns:repeat(${linhas[0].length},1fr)">` + linhas.map((l, r) => [...l].map((ch, c) =>
      `<div class="casa ${classeMetade(el, r >= linhas.length / 2)} ${(r + c) % 2 === 0 ? "clara" : ""}">${ch === "." ? "" : `<div class="peca">${E.svgPeca(ch.toLowerCase(), ch !== ch.toLowerCase(), ch !== ch.toLowerCase() ? conjId : conjPretas)}</div>`}</div>`).join("")).join("") + "</div>";
  }

  // ---------------- menu ----------------
  function montarMenu() {
    atualizarOuro();
    $("niveis").innerHTML = Object.entries(NIVEIS).map(([id, n]) =>
      `<button class="nivel ${est.nivel === id ? "on" : ""}" data-nivel="${id}"><b>${n.icone} ${n.nome}</b><small>${n.texto}</small>` +
      `<span class="premio" title="Vitória / empate">🪙 ${n.vitoria} <i>/ ${n.empate}</i></span></button>`).join("");
    document.querySelectorAll("#cores .opcao").forEach((b) => b.classList.toggle("on", b.dataset.cor === est.cor));
    $("tempos").innerHTML = TEMPOS.map((t) => `<button class="opcao ${est.tempo === t ? "on" : ""}" data-tempo="${t}">${nomeTempo(t)}</button>`).join("");
    const p = est.partida;
    $("btnContinuar").classList.toggle("escondido", !p);
    if (p) $("btnContinuar").innerHTML = `<i class="fas fa-play"></i> Continuar <small>(lance ${Math.floor(p.lances.length / 2) + 1})</small>`;
    miniTabuleiro($("previaMenu"), est.tabuleiro, est.conjunto);
    $("placar").innerHTML = `<tr><th></th><th title="Vitórias">V</th><th title="Empates">E</th><th title="Derrotas">D</th></tr>` +
      Object.entries(NIVEIS).map(([id, n]) => { const s = est.stats[id]; return `<tr><td>${n.icone} ${n.nome}</td><td>${s.v}</td><td>${s.e}</td><td>${s.d}</td></tr>`; }).join("") +
      `<tr><td>👥 Online</td><td>${est.statsOnline.v}</td><td>${est.statsOnline.e}</td><td>${est.statsOnline.d}</td></tr>` +
      `<tr><td colspan="4" class="total">Ouro ganho até hoje: <b>🪙 ${est.ouroTotal}</b></td></tr>`;
  }
  $("niveis").addEventListener("click", (ev) => { const b = ev.target.closest(".nivel"); if (!b) return; est.nivel = b.dataset.nivel; salvar(); montarMenu(); });
  $("cores").addEventListener("click", (ev) => { const b = ev.target.closest(".opcao"); if (!b) return; est.cor = b.dataset.cor; salvar(); montarMenu(); });
  $("tempos").addEventListener("click", (ev) => { const b = ev.target.closest(".opcao"); if (!b) return; est.tempo = +b.dataset.tempo; salvar(); montarMenu(); });
  $("btnJogar").onclick = () => {
    const comecar = () => novaPartida(est.nivel, est.cor === "?" ? (Math.random() < 0.5 ? "w" : "b") : est.cor);
    if (est.partida) modal("Começar outra?", "A partida que está em andamento conta como derrota.", { texto: "Começar", acao: () => { registrarAbandono(); comecar(); } }, { texto: "Voltar" });
    else comecar();
  };
  $("btnContinuar").onclick = () => continuarPartida();
  $("btnLoja").onclick = () => mostrarTela("tela-loja");
  $("fichas").addEventListener("click", (ev) => { const b = ev.target.closest(".ficha"); if (b) mostrarAba(b.dataset.aba); });

  // ---------------- loja ----------------
  // raridade pelo preço: dá destaque aos itens mais caros
  const RARIDADES = [[0, "Grátis", "gratis"], [1, "Comum", "comum"], [200, "Raro", "raro"], [400, "Épico", "epico"], [800, "Lendário", "lendario"]];
  const raridade = (preco) => RARIDADES.filter(([min]) => preco >= min).pop();
  let abaLoja = "tabuleiros", zoomId = null;
  const listaLoja = () => (abaLoja === "tabuleiros"
    ? { lista: E.TABULEIROS, meus: est.tabuleiros, atual: est.tabuleiro, campo: "tabuleiro" }
    : { lista: E.PECAS, meus: est.pecas, atual: est.conjunto, campo: "conjunto" });
  function botaoItem(it, L, grande) {
    if (L.atual === it.id) return `<button class="botao sec" disabled><i class="fas fa-check"></i> Em uso</button>`;
    if (L.meus.includes(it.id)) return `<button class="botao sec" data-usar="${it.id}">Usar</button>`;
    const falta = it.preco - est.ouro;
    return `<button class="botao" data-comprar="${it.id}" ${falta > 0 ? "disabled" : ""}>🪙 ${it.preco}${grande && falta > 0 ? ` <small>(faltam ${falta})</small>` : ""}</button>`;
  }
  // prévia: o tabuleiro com as suas peças; as peças no seu tabuleiro (em cima, o adversário)
  function previa(el, it, linhas) {
    if (abaLoja === "tabuleiros") miniTabuleiro(el, it.id, est.conjunto, linhas);
    else miniTabuleiro(el, est.tabuleiro, it.id, linhas);
  }
  function montarLoja() {
    atualizarOuro();
    document.querySelectorAll("#abas .opcao").forEach((b) => b.classList.toggle("on", b.dataset.aba === abaLoja));
    const L = listaLoja();
    $("lojaItens").innerHTML = L.lista.map((it) => {
      const [, rNome, rClasse] = raridade(it.preco);
      return `<div class="item r-${rClasse} ${L.atual === it.id ? "usando" : ""}" data-item="${it.id}" title="Ver de perto">` +
        `<span class="raridade">${rNome}</span><div class="mini-tabuleiro" data-previa="${it.id}"></div>` +
        `<h4>${it.nome}</h4>${botaoItem(it, L, false)}</div>`;
    }).join("");
    document.querySelectorAll("#lojaItens [data-previa]").forEach((el) =>
      previa(el, L.lista.find((x) => x.id === el.dataset.previa), ["rnbq", "pppp", "PPPP", "RNBQ"]));
    if (zoomId) abrirZoom(zoomId);
  }
  // item de perto: o tabuleiro inteiro, ou as peças grandes
  function abrirZoom(id) {
    const L = listaLoja(), it = L.lista.find((x) => x.id === id);
    if (!it) return;
    zoomId = id;
    const [, rNome, rClasse] = raridade(it.preco);
    $("zoomTitulo").innerHTML = `${it.nome} <span class="raridade r-${rClasse}">${rNome}</span>`;
    if (abaLoja === "tabuleiros") {
      $("zoomPrevia").innerHTML = `<div class="mini-tabuleiro zoom-tab"></div><p class="dica">Embaixo, a sua metade. Em cima, a do adversário.</p>`;
      previa($("zoomPrevia").firstElementChild, it);
    } else {
      const fila = (branca) => `<div class="zoom-fila">${["k", "q", "r", "b", "n", "p"].map((t) => `<div>${E.svgPeca(t, branca, it.id)}</div>`).join("")}</div>`;
      $("zoomPrevia").innerHTML = `<div class="zoom-pecas">${fila(true)}${fila(false)}</div>`;
    }
    $("zoomBotoes").innerHTML = botaoItem(it, L, true);
    $("zoom").classList.remove("escondido");
  }
  function fecharZoom() { zoomId = null; $("zoom").classList.add("escondido"); }
  $("zoomFechar").onclick = fecharZoom;
  $("zoom").addEventListener("click", (ev) => { if (ev.target.id === "zoom") fecharZoom(); else acaoLoja(ev); });
  document.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && zoomId) fecharZoom(); });
  $("abas").addEventListener("click", (ev) => { const b = ev.target.closest(".opcao"); if (!b) return; abaLoja = b.dataset.aba; montarLoja(); });
  function acaoLoja(ev) {
    const L = listaLoja(), usar = ev.target.closest("[data-usar]"), comprar = ev.target.closest("[data-comprar]");
    if (usar) { est[L.campo] = usar.dataset.usar; salvar(); montarLoja(); return true; }
    if (comprar) {
      const it = L.lista.find((x) => x.id === comprar.dataset.comprar);
      if (!it || est.ouro < it.preco) return true;
      const voltar = zoomId; fecharZoom();
      modal(`Comprar ${it.nome}?`, `Custa <b style="color:var(--ouro)">🪙 ${it.preco}</b>. Você fica com 🪙 ${est.ouro - it.preco}.`, {
        texto: "Comprar", acao: () => {
          est.ouro -= it.preco; L.meus.push(it.id); est[L.campo] = it.id;
          salvar(); montarLoja(); atualizarOuro(true);
        } }, { texto: "Cancelar", acao: () => voltar && abrirZoom(voltar) });
      return true;
    }
    return false;
  }
  $("lojaItens").addEventListener("click", (ev) => {
    if (acaoLoja(ev)) return;
    const card = ev.target.closest("[data-item]");
    if (card) abrirZoom(card.dataset.item);
  });
  $("btnVoltarLoja").onclick = () => { fecharZoom(); mostrarTela("tela-menu"); };

  // ---------------- computador ----------------
  let worker = null, pedido = 0, aoResponder = null, iaLocal = false;
  try {
    worker = new Worker("Js/JsXadrez/ia-worker.js");
    worker.onmessage = (ev) => { if (ev.data.id === pedido && aoResponder) { const f = aoResponder; aoResponder = null; f(ev.data); } };
    worker.onerror = () => { worker = null; if (aoResponder) pedirLance(aoResponder); };
  } catch (e) { worker = null; }
  function carregarIaLocal(pronto) {
    if (window.XadrezIA) return pronto();
    const s = document.createElement("script"); s.src = "Js/JsXadrez/ia.js"; s.onload = pronto; document.head.appendChild(s);
  }
  function pedirLance(cb) {
    const id = ++pedido, p = partida;
    let tempo = NIVEIS[p.nivel].tempo;
    if (p.relogio) tempo = Math.round(Math.max(100, Math.min(tempo, restante(corLado()) / 30)));   // com pouco tempo, pensa menos
    const msg = { id, fen: p.fen0, lances: p.lances.slice(), tempo };
    aoResponder = cb;
    if (worker) { worker.postMessage(msg); return; }
    iaLocal = true;
    carregarIaLocal(() => setTimeout(() => {
      const r = window.XadrezIA.pensar(msg.fen, msg.lances, msg.tempo);
      if (id === pedido && aoResponder) { const f = aoResponder; aoResponder = null; f({ id, ...r }); }
    }, 80));
  }
  const cancelarPedido = () => { pedido++; aoResponder = null; };

  // ---------------- partida ----------------
  let jogo = null, partida = null, virado = false, sel = 0, legais = [], pensando = false, terminou = false;
  const euBranco = () => partida.cor === "w";
  const online = () => !!partida && partida.tipo === "online";
  // conjunto de peças de cada lado: o seu estilo nas suas peças, o do adversário nas dele
  const conjuntoDe = (branca) => branca === euBranco() ? est.conjunto : (partida.conjuntoOponente || "classicas");
  const minhaVez = () => jogo && !terminou && !pensando && (jogo.lado === X.BRANCO) === euBranco();

  function novaPartida(nivel, cor, tempo = est.tempo) {
    est.partida = { fen0: X.INICIAL, lances: [], sans: [], nivel, cor, tempo,
      relogio: tempo ? { w: tempo * 60000, b: tempo * 60000 } : null, comecou: false, vezDesde: null };
    salvar();
    iniciar();
  }
  function continuarPartida() { iniciar(); }
  function iniciar() {
    partida = est.partida;
    jogo = new X.Jogo(partida.fen0);
    for (const u of partida.lances) { const m = jogo.deUci(u); if (!m) break; jogo.jogar(m); }
    virado = !euBranco(); sel = 0; terminou = false; pensando = false;
    if (partida.relogio) partida.vezDesde = partida.comecou ? Date.now() : null;   // o relógio fica parado enquanto você está fora
    $("nomeCima").textContent = `Computador · ${NIVEIS[partida.nivel].icone} ${NIVEIS[partida.nivel].nome}`;
    $("avatarCima").innerHTML = '<i class="fas fa-robot"></i>';
    $("btnEmpate").classList.add("escondido");
    mostrarTela("tela-jogo");
    proximo();
  }

  function proximo() {
    const s = jogo.situacao();
    legais = s.legais;
    desenhar();
    if (s.fim) return fimDePartida(s);
    if (!minhaVez() && !online()) {
      pensando = true; desenhar();
      pedirLance((r) => {
        pensando = false;
        const m = r.lance && jogo.deUci(r.lance);
        if (!m) return proximo();
        aplicar(m);
      });
    }
  }

  function aplicar(m, animar = true, remoto = false) {
    const de = X.mDe(m);
    partida.sans.push(jogo.san(m, legais));
    partida.lances.push(jogo.uci(m));
    marcarRelogio();
    jogo.jogar(m);
    sel = 0;
    if (online()) { if (!remoto) partida.aoJogar(partida.lances.slice()); }
    else salvar();
    animarDe = animar ? de : 0;
    proximo();
  }

  // ---------------- desenho do tabuleiro ----------------
  let animarDe = 0;
  const casaNaTela = (i) => { const r = (i / 8) | 0, c = i % 8; return virado ? X.casa(7 - c, r) : X.casa(c, 7 - r); };
  function desenhar() {
    // sua metade com o seu tabuleiro; a do adversário com o dele (computador: clássico)
    aplicarTabuleiro($("moldura"), est.tabuleiro, partida.tabuleiroOponente || "classico", euBranco() !== virado);
    const tab = $("tabuleiro"), ult = jogo.pilha.length ? jogo.pilha[jogo.pilha.length - 1].m : 0;
    const alvos = sel ? legais.filter((m) => X.mDe(m) === sel) : [];
    const reiXeque = jogo.emXeque() ? jogo.rei[jogo.lado >> 3] : 0;
    let html = "";
    for (let i = 0; i < 64; i++) {
      const s = casaNaTela(i), p = jogo.b[s], col = X.colDe(s), lin = X.linDe(s);
      const alvo = alvos.find((m) => X.mPara(m) === s);
      const cls = ["casa", classeMetade($("moldura"), (lin < 4) === euBranco()), (col + lin) % 2 ? "clara" : "",
        ult && (X.mDe(ult) === s || X.mPara(ult) === s) ? "ultimo" : "", sel === s ? "sel" : "",
        alvo ? "alvo" + (p || (X.mFlags(alvo) & X.F_EP) ? " captura" : "") : "", reiXeque === s ? "xeque" : ""].filter(Boolean).join(" ");
      const peca = p ? `<div class="peca">${E.svgPeca(LETRA[p & 7], !(p & X.PRETO), conjuntoDe(!(p & X.PRETO)))}</div>` : "";
      const r = (i / 8) | 0, c = i % 8;
      const coords = (r === 7 ? `<span class="coord col">${"abcdefgh"[col]}</span>` : "") + (c === 0 ? `<span class="coord lin">${lin + 1}</span>` : "");
      html += `<div class="${cls}" data-sq="${s}">${coords}${peca}</div>`;
    }
    tab.innerHTML = html;
    // animação: a peça que acabou de andar sai da casa de origem
    if (animarDe && ult) {
      const para = X.mPara(ult), elPara = tab.querySelector(`[data-sq="${para}"] .peca`), elDe = tab.querySelector(`[data-sq="${animarDe}"]`);
      if (elPara && elDe) {
        const a = elDe.getBoundingClientRect(), b = elPara.parentElement.getBoundingClientRect();
        elPara.style.transition = "none"; elPara.style.transform = `translate(${a.left - b.left}px, ${a.top - b.top}px)`; elPara.style.zIndex = 5;
        requestAnimationFrame(() => requestAnimationFrame(() => { elPara.style.transition = ""; elPara.style.transform = ""; }));
      }
      animarDe = 0;
    }
    desenharPainel();
  }

  function capturadas(cor) {   // peças da cor "cor" que já saíram do tabuleiro
    const ini = new X.Jogo(partida.fen0), cont = (j) => { const n = [0, 0, 0, 0, 0, 0, 0]; for (let s = 21; s <= 98; s++) { const p = j.b[s]; if (p && p !== X.FORA && (p & X.PRETO) === cor) n[p & 7]++; } return n; };
    const a = cont(ini), b = cont(jogo), fora = [];
    for (let t = 1; t <= 5; t++) for (let k = 0; k < Math.max(0, a[t] - b[t]); k++) fora.push(t);
    return fora;
  }
  function desenharPainel() {
    const corEu = euBranco() ? X.BRANCO : X.PRETO, corEle = corEu ^ X.PRETO;
    const minhasCapt = capturadas(corEle), deleCapt = capturadas(corEu);
    const valor = (l) => l.reduce((s, t) => s + OURO_PECA[t], 0), dif = valor(minhasCapt) - valor(deleCapt);
    const icones = (l, branca) => l.slice().sort((a, b) => a - b).map((t) => E.svgPeca(LETRA[t], branca, conjuntoDe(branca))).join("");
    $("capturasBaixo").innerHTML = icones(minhasCapt, !euBranco()) + (dif > 0 ? `<span class="vantagem">+${dif}</span>` : "");
    $("capturasCima").innerHTML = icones(deleCapt, euBranco()) + (dif < 0 ? `<span class="vantagem">+${-dif}</span>` : "");
    $("jogadorBaixo").classList.toggle("vez", !terminou && minhaVez());
    $("jogadorCima").classList.toggle("vez", !terminou && (pensando || (online() && !minhaVez())));
    const st = $("status");
    st.className = "status";
    if (terminou) st.textContent = partida.aviso || "Partida encerrada";
    else if (online() && partida.oponenteFora) { st.textContent = `${partida.nomeOponente} saiu da sala. Esperando voltar…`; st.classList.add("pensando"); }
    else if (pensando) { st.textContent = "Computador pensando"; st.classList.add("pensando"); }
    else if (online() && !minhaVez()) { st.textContent = `Vez de ${partida.nomeOponente}`; st.classList.add("pensando"); }
    else if (jogo.emXeque()) { st.textContent = "Xeque! Proteja o rei"; st.classList.add("xeque"); }
    else st.textContent = "Sua vez";
    const sans = partida.sans;
    let html = "";
    for (let i = 0; i < sans.length; i += 2) {
      html += `<span class="n">${i / 2 + 1}.</span><span class="l ${i === sans.length - 1 ? "atual" : ""}">${sans[i]}</span>` +
        `<span class="l ${i + 1 === sans.length - 1 ? "atual" : ""}">${sans[i + 1] || ""}</span>`;
    }
    $("lances").innerHTML = html; $("lances").scrollTop = 99999;
    desenharRelogios();
  }

  // ---------------- clique e arraste ----------------
  let arraste = null;   // { de, fantasma, el, moveu }
  const casaDoPonto = (x, y) => { const el = document.elementFromPoint(x, y); const c = el && el.closest("#tabuleiro .casa"); return c ? +c.dataset.sq : 0; };
  const minhaPeca = (s) => { const p = jogo.b[s]; return p && p !== X.FORA && ((p & X.PRETO) === X.PRETO) !== euBranco(); };

  $("tabuleiro").addEventListener("pointerdown", (ev) => {
    if (!minhaVez()) return;
    const s = casaDoPonto(ev.clientX, ev.clientY); if (!s) return;
    if (sel && s !== sel && tentarMover(sel, s)) return;
    if (minhaPeca(s)) {
      const jaEstava = sel === s;
      sel = s; desenhar();
      const el = $("tabuleiro").querySelector(`[data-sq="${s}"] .peca`), r = el.getBoundingClientRect();
      const f = document.createElement("div"); f.className = "fantasma"; f.innerHTML = el.innerHTML;
      f.style.width = r.width + "px"; f.style.height = r.height + "px"; f.style.left = ev.clientX + "px"; f.style.top = ev.clientY + "px";
      f.style.display = "none"; document.body.appendChild(f);
      arraste = { de: s, fantasma: f, el, moveu: false, x: ev.clientX, y: ev.clientY, jaEstava };
      ev.preventDefault();
    } else if (sel) { sel = 0; desenhar(); }
  });
  window.addEventListener("pointermove", (ev) => {
    if (!arraste) return;
    if (!arraste.moveu && Math.hypot(ev.clientX - arraste.x, ev.clientY - arraste.y) < 5) return;
    arraste.moveu = true; arraste.fantasma.style.display = ""; arraste.el.classList.add("arrastando");
    arraste.fantasma.style.left = ev.clientX + "px"; arraste.fantasma.style.top = ev.clientY + "px";
  });
  window.addEventListener("pointerup", (ev) => {
    if (!arraste) return;
    const a = arraste; arraste = null; a.fantasma.remove(); a.el.classList.remove("arrastando");
    const s = casaDoPonto(ev.clientX, ev.clientY);
    if (a.moveu) { if (s && s !== a.de && tentarMover(a.de, s, true)) return; desenhar(); return; }
    if (s === a.de && a.jaEstava) { sel = 0; desenhar(); }   // clicou de novo na mesma peça: solta
  });

  function tentarMover(de, para, semAnimar) {
    const op = legais.filter((m) => X.mDe(m) === de && X.mPara(m) === para);
    if (!op.length) return false;
    if (op.length > 1) {   // promoção: escolhe a peça
      const branca = euBranco();
      $("promoOpcoes").innerHTML = [X.Q, X.R, X.B, X.N].map((t) => `<button data-promo="${t}">${E.svgPeca(LETRA[t], branca, conjuntoDe(branca))}</button>`).join("");
      $("promocao").classList.remove("escondido");
      $("promoOpcoes").onclick = (ev) => {
        const b = ev.target.closest("[data-promo]"); if (!b) return;
        $("promocao").classList.add("escondido");
        const m = op.find((x) => X.mPromo(x) === +b.dataset.promo);
        if (m) aplicar(m);
      };
      return true;
    }
    aplicar(op[0], !semAnimar);
    return true;
  }

  // ---------------- fim de partida e ouro ----------------
  function premio(resultado) {
    const n = NIVEIS[partida.nivel], corEle = euBranco() ? X.PRETO : X.BRANCO;
    const pecas = capturadas(corEle).reduce((s, t) => s + OURO_PECA[t], 0);
    const base = resultado === "v" ? n.vitoria : resultado === "e" ? n.empate : 0;
    return { pecas, base, total: pecas + base };
  }
  function encerrar(resultado, titulo, motivo) {
    congelarRelogio();
    terminou = true; pensando = false; cancelarPedido();
    const g = premio(resultado);
    est.ouro += g.total; est.ouroTotal += g.total;
    est.stats[partida.nivel][resultado]++;
    est.partida = null; salvar();
    desenhar(); atualizarOuro(g.total > 0);
    const nomeRes = { v: `Vitória (${NIVEIS[partida.nivel].nome})`, e: "Empate", d: "Derrota" }[resultado];
    modal(titulo, `${motivo}<div class="ganhos"><div><span>${nomeRes}</span><b>🪙 ${g.base}</b></div>` +
      `<div><span>Peças capturadas</span><b>🪙 ${g.pecas}</b></div><div class="total"><span>Total</span><span>🪙 ${g.total}</span></div></div>`,
      { texto: "<i class='fas fa-rotate-right'></i> Jogar de novo", acao: () => novaPartida(partida.nivel, partida.cor, partida.tempo || 0) },
      { texto: "Menu", acao: () => mostrarTela("tela-menu") });
  }
  function fimDePartida(s) {
    if (online()) {
      if (s.vencedor === null) return encerrarOnline("e", "Empate", `Por ${s.motivo}.`);
      const ganhou = (s.vencedor === X.BRANCO) === euBranco();
      return encerrarOnline(ganhou ? "v" : "d", ganhou ? "Você venceu! 🏆" : "Xeque-mate", ganhou ? `Xeque-mate em ${partida.nomeOponente}!` : `${partida.nomeOponente} deu xeque-mate.`);
    }
    if (s.vencedor === null) return encerrar("e", "Empate", `Por ${s.motivo}.`);
    const ganhei = (s.vencedor === X.BRANCO) === euBranco();
    encerrar(ganhei ? "v" : "d", ganhei ? "Você venceu! 🏆" : "Xeque-mate", ganhei ? "Xeque-mate no computador. Que partida!" : "O computador deu xeque-mate.");
  }
  function registrarAbandono() {   // partida salva que foi trocada por outra: conta como derrota (o ouro das capturas vale)
    const p = est.partida; if (!p) return;
    const j = new X.Jogo(p.fen0); for (const u of p.lances) { const m = j.deUci(u); if (!m) break; j.jogar(m); }
    jogo = j; partida = p;
    const g = premio("d"); est.ouro += g.total; est.ouroTotal += g.total; est.stats[p.nivel].d++; est.partida = null; salvar(); atualizarOuro();
  }

  // ---------------- partida online (a sala e o Firebase ficam em online.js) ----------------
  //  p: { id, cor, lances, nomeOponente, conjuntoOponente, aoJogar(lances), aoDesistir(), aoEmpate(), aoRevanche(), aoSair() }
  function iniciarOnline(p) {
    const mesma = online() && partida.id === p.id;
    partida = { ...p, tipo: "online", fen0: X.INICIAL, lances: [], sans: [], aviso: "", oponenteFora: false,
      relogio: p.relogio ? { ...p.relogio } : null, vezDesde: p.vezDesde || null };
    jogo = new X.Jogo(X.INICIAL);
    for (const u of p.lances || []) { const m = jogo.deUci(u); if (!m) break; partida.sans.push(jogo.san(m)); partida.lances.push(u); jogo.jogar(m); }
    virado = !euBranco(); sel = 0; terminou = false; pensando = false; cancelarPedido();
    $("nomeCima").textContent = p.nomeOponente;
    $("avatarCima").innerHTML = '<i class="fas fa-user"></i>';
    $("btnEmpate").classList.remove("escondido");
    if (!mesma) { $("modal").classList.add("escondido"); $("promocao").classList.add("escondido"); }
    mostrarTela("tela-jogo");
    proximo();
  }
  // lances que chegaram do servidor: aplica os novos; se divergirem, refaz a partida pela lista do servidor
  function sincronizar(lances, forcar) {
    if (!online()) return;
    const loc = partida.lances, n = Math.min(loc.length, lances.length);
    for (let i = 0; i < n; i++) if (loc[i] !== lances[i]) forcar = true;
    if (forcar || (loc.length > lances.length + 1)) {
      const t = terminou; iniciarOnline({ ...partida, lances }); if (t) { terminou = true; desenharPainel(); } return;
    }
    for (let i = loc.length; i < lances.length; i++) {
      const m = jogo.deUci(lances[i]); if (!m) return;
      legais = jogo.legais(); aplicar(m, true, true);
    }
  }
  function encerrarOnline(resultado, titulo, motivo) {
    if (!online() || terminou) return;
    congelarRelogio();
    terminou = true; sel = 0;
    if (est.ultimaOnline !== partida.id) { est.ultimaOnline = partida.id; est.statsOnline[resultado]++; salvar(); }
    partida.aviso = "Partida encerrada";
    desenhar();
    modal(titulo, `${motivo}<p class="dica">Partidas online não valem ouro: o ouro vem das vitórias contra o computador.</p>`,
      { texto: "<i class='fas fa-rotate-right'></i> Revanche", acao: () => partida.aoRevanche() }, { texto: "Fechar" });
  }
  function avisoOnline(texto) { if (online()) { partida.aviso = texto; desenharPainel(); } }
  function oponenteFora(fora) { if (online() && partida.oponenteFora !== fora) { partida.oponenteFora = fora; desenharPainel(); } }

  $("btnEmpate").onclick = () => { if (online() && !terminou) partida.aoEmpate(); };
  $("btnVirar").onclick = () => { virado = !virado; desenhar(); };
  $("btnDesistir").onclick = () => {
    if (terminou) return;
    if (online()) return modal("Desistir?", `A vitória fica com ${partida.nomeOponente}.`,
      { texto: "<i class='fas fa-flag'></i> Desistir", acao: () => partida.aoDesistir() }, { texto: "Continuar jogando" });
    modal("Desistir?", "A partida conta como derrota. O ouro das peças que você capturou continua valendo.",
      { texto: "<i class='fas fa-flag'></i> Desistir", acao: () => encerrar("d", "Você desistiu", "O computador fica com a vitória desta vez.") }, { texto: "Continuar jogando" });
  };
  $("btnMenu").onclick = () => {
    if (online()) return partida.aoSair();
    cancelarPedido(); pensando = false; pausarRelogio(); mostrarTela("tela-menu");
  };   // a partida fica salva para continuar

  // ---------------- relógio ----------------
  //  relogio { w, b } = ms que sobravam para cada lado quando a vez atual começou;
  //  vezDesde = quando a vez atual começou (null = parado). O relógio só anda depois do 1º lance.
  //  No online, os dois valores vêm do servidor (online.js) e o horário é o do servidor.
  const agora = () => (partida && partida.agora ? partida.agora() : Date.now());
  const corLado = () => (jogo.lado === X.BRANCO ? "w" : "b");
  function restante(cor) {
    const r = partida && partida.relogio; if (!r) return Infinity;
    let ms = r[cor];
    if (!terminou && partida.vezDesde && cor === corLado()) ms -= agora() - partida.vezDesde;
    return Math.max(0, ms);
  }
  function marcarRelogio() {   // antes do lance: desconta de quem jogou e começa a contar para o outro
    if (!partida.relogio) return;
    const cor = corLado(), t = agora();
    if (partida.vezDesde) partida.relogio[cor] = Math.max(0, partida.relogio[cor] - (t - partida.vezDesde));
    partida.vezDesde = t; partida.comecou = true;
  }
  function congelarRelogio() { if (partida && partida.relogio && partida.vezDesde && !terminou) { partida.relogio[corLado()] = restante(corLado()); partida.vezDesde = null; } }
  function pausarRelogio() { if (partida && !online() && !terminou && partida.relogio && partida.vezDesde) { congelarRelogio(); salvar(); } }
  function relogioOnline(rel, desde) {   // valores oficiais do servidor
    if (!online() || terminou || !rel) return;
    if ((desde || null) !== partida.vezDesde) partida.tempoPedidoEm = 0;
    partida.relogio = { ...rel }; partida.vezDesde = desde || null;
    desenharRelogios();
  }
  const fmtTempo = (ms) => {
    if (ms < 10000) return "0:0" + (Math.floor(ms / 100) / 10).toFixed(1);
    const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  };
  function desenharRelogios() {
    const r = partida && partida.relogio;
    $("relogioCima").classList.toggle("escondido", !r); $("relogioBaixo").classList.toggle("escondido", !r);
    if (!r || !jogo) return;
    const eu = partida.cor, ele = eu === "w" ? "b" : "w";
    [["relogioBaixo", eu], ["relogioCima", ele]].forEach(([id, cor]) => {
      const ms = restante(cor), el = $(id);
      el.textContent = fmtTempo(ms);
      el.classList.toggle("ativo", !terminou && !!partida.vezDesde && cor === corLado());
      el.classList.toggle("baixo", ms < 20000);
    });
  }
  function tempoEsgotado(cor) {   // cor = lado que ficou sem tempo
    if (terminou) return;
    partida.relogio[cor] = 0; partida.vezDesde = null;
    // se quem ganharia só tem o rei, não tem como dar mate: empate
    const outro = cor === "w" ? X.PRETO : X.BRANCO;
    let soRei = true;
    for (let s = 21; s <= 98; s++) { const p = jogo.b[s]; if (p && p !== X.FORA && (p & X.PRETO) === outro && (p & 7) !== X.K) soRei = false; }
    const meu = cor === partida.cor, nomeEle = online() ? partida.nomeOponente : "o computador";
    let r;
    if (soRei) r = ["e", "Empate", "O tempo acabou, mas o outro lado só tinha o rei."];
    else if (meu) r = ["d", "Seu tempo acabou ⏱️", `O seu relógio chegou a zero. A vitória fica com ${nomeEle}.`];
    else r = ["v", "Você venceu! 🏆", online() ? `O tempo de ${partida.nomeOponente} acabou.` : "O relógio do computador chegou a zero."];
    if (online()) return encerrarOnline(...r);
    cancelarPedido(); pensando = false; encerrar(...r);
  }
  setInterval(() => {
    if (!partida || !jogo) return;
    desenharRelogios();
    if (!partida.relogio || terminou || !partida.vezDesde) return;
    const cor = corLado();
    if (restante(cor) > 0) return;
    if (!online()) return tempoEsgotado(cor);
    // online: quem vê o relógio zerar avisa o servidor (que confere); tenta de novo a cada segundo
    if (Date.now() - (partida.tempoPedidoEm || 0) > 1000) { partida.tempoPedidoEm = Date.now(); partida.aoTempo(cor); }
  }, 200);
  window.addEventListener("pagehide", pausarRelogio);

  // teste: XadrezJogo.darOuro(5000) no console do navegador
  function darOuro(qtd = 1000) {
    est.ouro = Math.max(0, est.ouro + Math.round(qtd)); salvar(); atualizarOuro(true);
    if (!$("tela-loja").classList.contains("escondido")) montarLoja();
    return est.ouro;
  }

  // ---------------- começo ----------------
  mostrarTela("tela-menu");
  window.XadrezJogo = {
    est, salvar, mostrarTela, modal, iniciarOnline, sincronizar, encerrarOnline, avisoOnline, oponenteFora,
    relogioOnline, tempoEsgotado, darOuro, TEMPOS, nomeTempo,
    get jogo() { return jogo; }, get partida() { return partida; }, get iaLocal() { return iaLocal; }, get terminou() { return terminou; },
  };
})();
