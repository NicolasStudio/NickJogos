// =============================================================
//  Rei de Ouro — tela da partida de 4 jogadores
// -------------------------------------------------------------
//  Desenha o tabuleiro (SVG), cuida dos cliques, do relógio e do painel de jogadores.
//  As regras ficam em multi.js; a sala online e o Firebase em online.js.
//  Também tem o modo "testar sozinho" (local): você joga por todos, na mesma tela.
//
//  iniciar(cfg)  cfg: { n, assento, local, nomes[], conjuntos[], tabuleiros[], agora(),
//                       aoJogar(txt, P), aoDesistir(), aoSair(), aoRevanche(), aoTempo(assento) }
//  sincronizar({ lances, fora, relogio, ultimoEm })   (online: estado que veio do servidor)
// =============================================================
(() => {
  const M = window.XadrezMulti, E = window.XadrezEstilos, J = window.XadrezJogo, $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  // cor de cada assento: as peças usam o estilo do dono, com um tom e um brilho da cor do assento
  const ASSENTOS = [
    { nome: "Branco", cor: "#f4efe2", branca: true, filtro: "" },
    { nome: "Preto", cor: "#4a4440", branca: false, filtro: "" },
    { nome: "Vermelho", cor: "#e8483d", branca: true, filtro: "sepia(1) saturate(4.5) hue-rotate(-38deg) brightness(0.95)" },
    { nome: "Azul", cor: "#3d8ef0", branca: true, filtro: "sepia(1) saturate(4) hue-rotate(175deg) brightness(0.95)" },
  ];
  const NOME_PECA = { p: "peão", n: "cavalo", b: "bispo", r: "torre", q: "dama", k: "rei" };
  const MOTIVO = { rei: "teve o rei capturado", mate: "levou xeque-mate", desistiu: "desistiu", tempo: "ficou sem tempo", saiu: "saiu da partida" };

  let S = null;   // sessão da partida

  // ---------------- começo ----------------
  function iniciar(cfg) {
    const mesma = S && !cfg.local && S.id === cfg.id;
    S = { ...cfg, P: new M.Partida(cfg.n), lances: [], fora: {}, vista: cfg.local ? 0 : cfg.assento, sel: -1, terminou: false,
      presentes: Array(cfg.n).fill(true), relogio: cfg.relogio || null, ultimoEm: null, tempoPedidoEm: 0, passouEm: -1 };
    if (!mesma) $("modal").classList.add("escondido");
    $("mDesistir").classList.toggle("escondido", !!cfg.local);
    J.mostrarTela("tela-mjogo");
    atualizar();
  }
  const T = () => S.P.T;
  const nome = (p) => (S.local ? ASSENTOS[p].nome : S.nomes[p]) || "Jogador";
  const minhaVez = () => S && !S.terminou && S.P.vez >= 0 && (S.local || S.P.vez === S.assento);
  const agora = () => (S && S.agora ? S.agora() : Date.now());

  // estado que chegou do servidor: aplica só os lances novos; se algo mudou atrás, refaz tudo
  function sincronizar(g) {
    if (!S) return;
    const lances = g.lances || [], fora = g.fora || {};
    const foraIgual = JSON.stringify(fora) === JSON.stringify(S.fora);
    const prefixo = lances.length >= S.lances.length && S.lances.every((l, i) => l === lances[i]);
    if (foraIgual && prefixo) {
      for (let i = S.lances.length; i < lances.length; i++) S.P.jogar(lances[i], i, false);
    } else S.P = M.refazer(S.n, lances, fora);
    if (!prefixo || lances.length !== S.lances.length) S.sel = -1;
    S.lances = lances.slice(); S.fora = { ...fora };
    if (g.relogio) { S.relogio = g.relogio.slice ? g.relogio.slice() : Object.values(g.relogio); S.ultimoEm = g.ultimoEm || null; }
    atualizar();
  }
  function presentes(lista) { if (S) { S.presentes = lista; desenharPainel(); } }

  // ---------------- jogar ----------------
  function jogar(l) {
    const txt = l.de + "-" + l.para;
    S.sel = -1;
    if (S.local) {
      S.P.jogar(txt, S.lances.length); S.lances.push(txt);
      atualizar(); return;   // o tabuleiro fica parado (não gira para quem joga)
    }
    // online: aplica na hora (o servidor confere a vez e a ordem)
    const ultimoLocal = agora();
    S.P.jogar(txt, S.lances.length); S.lances.push(txt);
    if (S.relogio && S.ultimoEm) S.relogio[S.assento] = Math.max(0, S.relogio[S.assento] - (ultimoLocal - S.ultimoEm));
    if (S.relogio) S.ultimoEm = ultimoLocal;
    atualizar();
    S.aoJogar(txt, S.P);
  }

  function clicar(id) {
    if (!minhaVez()) return;
    const p = S.P.vez, pc = S.P.pecas.get(id);
    if (S.sel >= 0) {
      const l = S.P.legais(p).find((x) => x.de === S.sel && x.para === id);
      if (l) return jogar(l);
    }
    S.sel = pc && pc.d === p && S.sel !== id ? id : -1;
    desenharTabuleiro();
  }

  // ---------------- desenho ----------------
  let geo = null;   // { n, vista, pontos }: cache das posições na tela
  function geometria() {
    if (geo && geo.n === S.n && geo.vista === S.vista) return geo;
    const t = T(), ang = (t.giro(S.vista) * Math.PI) / 180, cos = Math.cos(ang), sin = Math.sin(ang);
    const c0 = t.centro, esc = 46;
    const tr = ([x, y]) => { const dx = x - c0[0], dy = y - c0[1]; return [(dx * cos - dy * sin) * esc, (dx * sin + dy * cos) * esc]; };
    const casas = t.casas.map((c) => {
      const poly = c.poly.map(tr), cx = poly.reduce((s, q) => s + q[0], 0) / 4, cy = poly.reduce((s, q) => s + q[1], 0) / 4;
      let r = Infinity;   // distância do centro até cada lado: tamanho da peça
      for (let i = 0; i < 4; i++) {
        const [ax, ay] = poly[i], [bx, by] = poly[(i + 1) % 4], L = Math.hypot(bx - ax, by - ay);
        r = Math.min(r, Math.abs((bx - ax) * (ay - cy) - (ax - cx) * (by - ay)) / L);
      }
      return { ...c, pts: poly, cx, cy, tam: r * 1.9 };
    });
    // faixa colorida de cada assento junto à fileira de trás
    const faixas = [];
    for (let p = 0; p < S.n; p++) faixas.push(t.faixa(p).map(tr));
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const c of casas) for (const [x, y] of c.pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    const m = 50;   // espaço para os nomes nas bordas
    geo = { n: S.n, vista: S.vista, casas, faixas, centro: [0, 0], vb: [x0 - m, y0 - m, x1 - x0 + 2 * m, y1 - y0 + 2 * m], porId: new Map(casas.map((c) => [c.id, c])) };
    return geo;
  }

  function corCasa(c) {
    const tab = E.tabuleiro(c.dono >= 0 ? (S.tabuleiros[c.dono] || "classico") : "classico");
    return c.clara ? tab.clara : tab.escura;
  }

  function desenharTabuleiro() {
    const g = geometria(), P = S.P, ult = P.ultimo && !P.ultimo.passou ? P.ultimo : null;
    const alvos = S.sel >= 0 ? P.legais(P.vez).filter((l) => l.de === S.sel).map((l) => l.para) : [];
    const xeques = new Set(); for (let p = 0; p < S.n; p++) if (P.vivos[p] && P.emXeque(p)) xeques.add(P.rei(p));
    let svg = `<svg viewBox="${g.vb.join(" ")}" class="m-svg" xmlns="http://www.w3.org/2000/svg"><defs>` +
      ASSENTOS.map((a, i) => `<marker id="m-ponta-${i}" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${a.cor === "#4a4440" ? "#d0c8c0" : a.cor}"/></marker>`).join("") + `</defs>`;
    // moldura
    for (const c of g.casas) svg += `<polygon points="${c.pts.map((q) => q.join(",")).join(" ")}" class="m-moldura" stroke-width="22"/>`;
    g.faixas.forEach(([a, b], p) => {
      if (p >= S.n) return;
      svg += `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${ASSENTOS[p].cor}" stroke-width="8" stroke-linecap="round" opacity="${P.vivos[p] ? 1 : 0.25}"/>`;
      // nome do jogador do lado de fora da faixa: em cima/embaixo na horizontal, nas laterais na vertical
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, d = Math.hypot(mx, my) || 1, fora = 30;
      const cx = (g.centro ? mx - g.centro[0] : mx), cy = (g.centro ? my - g.centro[1] : my), dd = Math.hypot(cx, cy) || d;
      const tx = mx + (cx / dd) * fora, ty = my + (cy / dd) * fora;
      let ang = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
      if (ang > 90.5) ang -= 180; if (ang <= -89.5) ang += 180;
      if (Math.abs(Math.abs(ang) - 90) < 1) ang = cx < 0 ? -90 : 90;   // lateral esquerda lê de baixo para cima; direita, de cima para baixo
      const vez = !S.terminou && P.vez === p, cor = ASSENTOS[p].cor === "#4a4440" ? "#c9c1b8" : ASSENTOS[p].cor;
      const rotulo = esc(nome(p)) + (!S.local && p === S.assento ? " (você)" : "") + (!P.vivos[p] ? " ☠" : "");
      svg += `<text x="${tx}" y="${ty}" transform="rotate(${ang} ${tx} ${ty})" class="m-nome-borda ${vez ? "vez" : ""} ${P.vivos[p] ? "" : "morto"}" fill="${cor}">${vez ? "▶ " : ""}${rotulo}</text>`;
    });
    // casas
    for (const c of g.casas) {
      const cls = ["m-casa", ult && (ult.de === c.id || ult.para === c.id) ? "ultimo" : "", S.sel === c.id ? "sel" : "", xeques.has(c.id) ? "xeque" : ""].join(" ");
      svg += `<polygon points="${c.pts.map((q) => q.join(",")).join(" ")}" fill="${corCasa(c)}" class="${cls}" data-id="${c.id}"/>`;
    }
    // peças
    for (const [id, pc] of P.pecas) {
      const c = g.porId.get(id), a = ASSENTOS[pc.d], s = c.tam;
      const peca = E.svgPeca(pc.t, a.branca, S.conjuntos[pc.d] || "classicas").replace("<svg ", `<svg x="${-s / 2}" y="${-s / 2}" width="${s}" height="${s}" `);
      const filtro = `${a.filtro} drop-shadow(0 0 ${s * 0.05}px ${a.cor}) drop-shadow(0 ${s * 0.04}px ${s * 0.03}px rgba(0,0,0,.45))`;
      svg += `<g transform="translate(${c.cx} ${c.cy})" class="m-peca" style="filter:${filtro}">${peca}</g>`;
    }
    // xeque: marca quem está atacando o rei e puxa uma seta até ele
    for (let p = 0; p < S.n; p++) {
      if (!P.vivos[p]) continue;
      const rei = P.rei(p); if (rei < 0) continue;
      const k = g.porId.get(rei);
      for (const at of P.atacantes(rei, p)) {
        const c = g.porId.get(at.de), cor = ASSENTOS[at.d].cor === "#4a4440" ? "#d0c8c0" : ASSENTOS[at.d].cor;
        const dx = k.cx - c.cx, dy = k.cy - c.cy, L = Math.hypot(dx, dy) || 1, enc = k.tam * 0.42;
        svg += `<polygon points="${c.pts.map((q) => q.join(",")).join(" ")}" class="m-atacante" style="stroke:${cor}"/>`;
        svg += `<line x1="${c.cx}" y1="${c.cy}" x2="${k.cx - (dx / L) * enc}" y2="${k.cy - (dy / L) * enc}" class="m-seta" style="stroke:${cor}" marker-end="url(#m-ponta-${at.d})"/>`;
      }
    }
    // alvos do lance
    for (const id of alvos) {
      const c = g.porId.get(id), cap = P.pecas.has(id);
      svg += cap ? `<circle cx="${c.cx}" cy="${c.cy}" r="${c.tam * 0.48}" class="m-alvo cap"/>` : `<circle cx="${c.cx}" cy="${c.cy}" r="${c.tam * 0.16}" class="m-alvo"/>`;
    }
    svg += "</svg>";
    $("mTabuleiro").innerHTML = svg;
  }

  const fmtTempo = (ms) => {
    if (ms === Infinity) return "";
    if (ms < 10000) return "0:0" + (Math.floor(ms / 100) / 10).toFixed(1);
    const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  };
  function restante(p) {
    if (!S.relogio) return Infinity;
    let ms = S.relogio[p] ?? 0;
    if (!S.terminou && S.ultimoEm && p === S.P.vez && S.P.vivos[p]) ms -= agora() - S.ultimoEm;
    return Math.max(0, ms);
  }

  function desenharPainel() {
    const P = S.P;
    $("mJogadores").innerHTML = [...Array(S.n).keys()].map((p) => {
      const vivo = P.vivos[p], vez = !S.terminou && P.vez === p, ms = restante(p);
      const saida = P.eventos.find((e) => e.tipo === "fora" && e.quem === p);
      const estado = !vivo ? `<small class="fora">☠ ${saida ? MOTIVO[saida.motivo] : "fora"}</small>`
        : !S.local && !S.presentes[p] ? `<small class="fora">desconectado…</small>`
        : P.emXeque(p) ? `<small class="xeq">em xeque!</small>` : `<small>${P.material(p)} pts de material</small>`;
      return `<div class="m-jog ${vez ? "vez" : ""} ${vivo ? "" : "morto"}">` +
        `<span class="m-cor" style="background:${ASSENTOS[p].cor}"></span>` +
        `<div class="m-nome"><b>${esc(nome(p))}${!S.local && p === S.assento ? " (você)" : ""}</b>${estado}</div>` +
        (S.relogio ? `<span class="m-relogio ${vez ? "ativo" : ""} ${ms < 20000 ? "baixo" : ""}" data-relogio="${p}">${fmtTempo(ms)}</span>` : "") + `</div>`;
    }).join("");
    const st = $("mStatus"), f = P.fim();
    st.className = "status";
    if (f.fim) st.textContent = "Fim de jogo";
    else if (minhaVez()) { st.textContent = S.local ? `Vez de ${nome(P.vez)}` : "Sua vez"; if (P.emXeque(P.vez)) { st.textContent += " — você está em xeque!"; st.classList.add("xeque"); } }
    else { st.textContent = `Vez de ${nome(P.vez)}`; st.classList.add("pensando"); }
    // acontecimentos (mais novos em cima)
    const itens = P.eventos.slice(-14).reverse().map((e) => {
      const c = (p) => `<b style="color:${ASSENTOS[p].cor === "#4a4440" ? "#b9b2ab" : ASSENTOS[p].cor}">${esc(nome(p))}</b>`;
      if (e.tipo === "cap") return e.t === "k" ? null : `<div>${c(e.por)} capturou ${e.t === "q" ? "a" : e.t === "r" ? "a" : "o"} ${NOME_PECA[e.t]} de ${c(e.vitima)}</div>`;
      const por = e.por !== null && e.por !== undefined ? ` (${e.motivo === "rei" ? "capturado por" : "dado por"} ${c(e.por)})` : "";
      return `<div class="forte">☠ ${c(e.quem)} ${MOTIVO[e.motivo]}${e.motivo === "rei" || e.motivo === "mate" ? por : ""}</div>`;
    }).filter(Boolean);
    $("mFeed").innerHTML = itens.length ? itens.join("") : `<div class="vazio">Cada um por si. Valem as regras do xeque: ninguém pode deixar o próprio rei atacado. Se um adversário deu xeque e o próximo também alcança o rei, ele pode capturá-lo! Quem sai perde todas as peças.</div>`;
  }

  function atualizar() {
    if (!S) return;
    geo = geo && geo.vista === S.vista && geo.n === S.n ? geo : null;
    desenharTabuleiro(); desenharPainel();
    const f = S.P.fim();
    if (f.fim && !S.terminou) return encerrar(f);
    // você saiu, mas a partida segue: avisa uma vez (dá para continuar assistindo)
    if (!S.local && S.assento >= 0 && !S.P.vivos[S.assento] && !S.avisadoFora) {
      S.avisadoFora = true;
      const e = S.P.eventos.find((x) => x.tipo === "fora" && x.quem === S.assento);
      J.modal("Você está fora ☠", `Você ${e ? MOTIVO[e.motivo] : "saiu"}. Pode continuar assistindo até o fim.`, { texto: "Assistir" });
    }
  }

  function encerrar(f) {
    S.terminou = true; S.sel = -1;
    desenharTabuleiro(); desenharPainel();
    let titulo, texto;
    if (f.vencedor === null) { titulo = "Empate"; texto = (f.empate || []).length > 1 ? `Só sobraram reis (ou ninguém tinha lance): ${f.empate.map((p) => esc(nome(p))).join(", ")} empatam.` : "Ninguém sobrou."; }
    else if (!S.local && f.vencedor === S.assento) { titulo = "Você venceu! 🏆"; texto = "Último de pé no tabuleiro!"; }
    else { titulo = `${esc(nome(f.vencedor))} venceu! 🏆`; texto = S.local ? "Último de pé no tabuleiro." : "Não foi desta vez."; }
    J.modal(titulo, `${texto}<p class="dica">${S.local ? "Partida de teste." : "Partidas online não valem ouro."}</p>`,
      { texto: S.local ? "<i class='fas fa-rotate-right'></i> Jogar de novo" : "<i class='fas fa-rotate-right'></i> Revanche",
        acao: () => (S.local ? iniciar({ ...S }) : S.aoRevanche()) },
      { texto: "Fechar" });
  }

  // relógio + passar a vez automaticamente quando não há lance (o motor já trata; isto é só o desenho)
  setInterval(() => {
    if (!S || S.terminou || $("tela-mjogo").classList.contains("escondido")) return;
    if (S.relogio) {
      document.querySelectorAll("[data-relogio]").forEach((el) => {
        const p = +el.dataset.relogio, ms = restante(p);
        el.textContent = fmtTempo(ms); el.classList.toggle("baixo", ms < 20000);
      });
      const v = S.P.vez;
      if (!S.local && v >= 0 && S.ultimoEm && restante(v) <= 0 && Date.now() - S.tempoPedidoEm > 1000) { S.tempoPedidoEm = Date.now(); S.aoTempo(v); }
    }
  }, 200);

  // ---------------- botões ----------------
  $("mTabuleiro").addEventListener("click", (ev) => {
    const alvo = ev.target.closest("[data-id]");
    if (alvo) return clicar(+alvo.dataset.id);
    // clique na peça: acha a casa pelo ponto
    const pt = document.elementsFromPoint(ev.clientX, ev.clientY).find((el) => el.dataset && el.dataset.id);
    if (pt) clicar(+pt.dataset.id);
  });
  $("mDesistir").onclick = () => {
    if (!S || S.terminou || S.local) return;
    if (!S.P.vivos[S.assento]) return;
    J.modal("Desistir?", "Você sai da partida e todas as suas peças somem do tabuleiro.",
      { texto: "<i class='fas fa-flag'></i> Desistir", acao: () => S.aoDesistir() }, { texto: "Continuar jogando" });
  };
  $("mSair").onclick = () => {
    if (!S) return;
    if (S.local) return J.mostrarTela("tela-multi");
    S.aoSair();
  };

  window.XadrezMultiJogo = { iniciar, sincronizar, presentes, atualizar, ASSENTOS, get S() { return S; } };
})();
