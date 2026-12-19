// =============================================================
//  Bichingrafia — mapa, movimento, encontros e treinadores
// =============================================================
(() => {
  const CS = window.CS;
  const $ = (id) => document.getElementById(id);
  const W = 960, H = 540, T = CS.TILE, PASSO_S = 0.17;
  const CHAO_ANDAVEL = new Set([".", "=", "*", "S", "b", "Q", "E", "R"]);   // R porta de prédio   // Q entrada de caverna, E saída (ver "portas")   // além do mato alto de cada mapa
  const tela = $("tela"), ctx = tela.getContext("2d");
  let escala = 1;
  function ajustarTela() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2), larg = tela.clientWidth || W;
    tela.width = Math.round(larg * dpr); tela.height = Math.round(larg * dpr * H / W);
    escala = tela.width / W;
  }
  window.addEventListener("resize", ajustarTela); ajustarTela();

  // ---------- mapa atual (os mapas ficam em mapas.js) ----------
  let mapaId = null, mapaDef = null, MAPA = [], LIN = 0, COL = 0;
  let inicio = { x: 1, y: 1 };
  let npcs = [], arvores = [], casas = [], pedras = [], placas = [], entradas = [];
  const tile = (x, y) => (y < 0 || y >= LIN || x < 0 || x >= COL ? "T" : MAPA[y][x]);
  CS.tileEm = tile;   // a arte usa para saber se a parede de rocha encosta no chão
  const vencido = (id) => CS.estado.vencidos.includes(id);
  const liberado = (id) => (CS.estado.liberados || []).includes(id);
  const ehPessoa = (ch) => !!(mapaDef.pessoas && mapaDef.pessoas[ch]);
  function carregarMapa(id) {
    mapaId = id; mapaDef = CS.MAPAS[id]; MAPA = mapaDef.linhas; LIN = MAPA.length; COL = MAPA[0].length;
    CS.AREAS = CS.areasDoMapa(id);
    CS.CHAO_BASE = mapaDef.chao || "grama";
    CS.ARVORE_BASE = mapaDef.arvore || "arvore";
    CS.ENTRADA = mapaDef.entrada || "entrada-caverna";
    CS.CASAS = [].concat(mapaDef.casas || "casa");         // modelos das casas, na ordem em que aparecem no mapa
    CS.PEDRA_BASE = mapaDef.pedra || "pedra";            // nome ou lista (escolhe pela posição)
    CS.CHAO_ENFEITES = mapaDef.enfeites || null;          // pedrinhas soltas no chão liso
    CS.PAREDE_COR = mapaDef.paredeCor || null;            // fundo escuro atrás das paredes de rocha
    CS.PAREDE_ESTILO = mapaDef.paredeEstilo || null;      // "metal": paredes de prédio (usina)
    CS.CHAO_ESTILO = mapaDef.chaoEstilo || null;          // "metal": piso de chapas
    CS.SAIDA_ESTILO = mapaDef.saidaEstilo || null;        // "porta": saída E é uma porta, não fenda
    CS.CHAO_COR = mapaDef.chaoCor || null;   // cor do chão enquanto a textura do mapa não existe
    npcs = []; arvores = []; casas = []; pedras = []; placas = []; entradas = [];
    MAPA.forEach((linha, y) => [...linha].forEach((ch, x) => {
      if (ch === "S") inicio = { x, y };
      if (ehPessoa(ch)) {
        const n = { ...mapaDef.pessoas[ch], x, y, casa: { x, y } };
        n.dir = n.dir || 0;
        // quem já saiu da frente (foi vencido ou liberou a passagem) fica no cantinho
        if (n.saiDoCaminho && (vencido(n.id) || liberado(n.id))) { n.x += n.saiDoCaminho[0]; n.y += n.saiDoCaminho[1]; }
        npcs.push(n);
      }
      if (ch === "T") arvores.push({ x, y });
      if (ch === "o") pedras.push({ x, y });
      // %: poça tóxica (bloqueia). "%%" vira uma poça grande desenhada no meio das duas
      if (ch === "%" && MAPA[y][x - 1] !== "%") pedras.push({ x: x + (MAPA[y][x + 1] === "%" ? 0.5 : 0), y, nome: "poca-toxica" });
      if (ch === "Q" || ch === "E") {
        // saída E: fenda na parede; "lado" aponta para a rocha (lado de fora), com chão do lado oposto
        const lado = [[0, 1], [1, 0], [-1, 0], [0, -1]].find(([dx, dy]) => tile(x + dx, y + dy) === "T" && tile(x - dx, y - dy) !== "T") || [0, 1];
        entradas.push({ x, y, saida: ch === "E", lado });
      }
      if (ch === "P") placas.push({ x, y, texto: (mapaDef.placas || {})[x + "," + y] || "…" });
      // totem: estátua grande que também se lê como placa ("u" são as asas: só bloqueiam a passagem)
      if (ch === "U") placas.push({ x, y, totem: true, texto: (mapaDef.placas || {})[x + "," + y] || "…" });
      if (ch === "H" && tile(x - 1, y) !== "H" && tile(x, y - 1) !== "H") casas.push({ x, y });
    }));
  }
  carregarMapa(CS.MAPA_INICIAL);
  const npcEm = (x, y) => npcs.find((n) => n.x === x && n.y === y);
  // o quadrado de uma pessoa é chão (grama ou trilha) quando ela não está nele
  const andavelCh = (ch) => CHAO_ANDAVEL.has(ch) || !!CS.AREAS[ch] || ehPessoa(ch);
  const andavel = (x, y) => andavelCh(tile(x, y)) && !npcEm(x, y);

  // ---------- estado ----------
  let modo = "inicio";        // inicio | mapa | ocupado
  const jog = { x: inicio.x, y: inicio.y, dir: 0, mov: null, anim: 0, semEncontro: 0 };
  const teclas = {};
  let t = 0;
  const DIRS = { baixo: [0, 1, 0], esquerda: [-1, 0, 1], direita: [1, 0, 2], cima: [0, -1, 3] };
  const TECLA_DIR = { arrowdown: "baixo", s: "baixo", arrowup: "cima", w: "cima", arrowleft: "esquerda", a: "esquerda", arrowright: "direita", d: "direita" };

  // ---------- entrada ----------
  // setas, espaço e PageUp/Down nunca rolam a página (só em campos de texto)
  const TECLAS_ROLAGEM = [" ", "arrowup", "arrowdown", "arrowleft", "arrowright", "pageup", "pagedown", "home", "end"];
  window.addEventListener("keydown", (ev) => {
    const alvo = ev.target, tag = alvo && alvo.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || (alvo && alvo.isContentEditable)) return;
    if (TECLAS_ROLAGEM.includes(ev.key.toLowerCase())) ev.preventDefault();
  }, true);
  window.addEventListener("keydown", (ev) => {
    const k = ev.key.toLowerCase();
    if ($("telaAlbum").dataset.aberto && (k === "escape" || k === "m")) { CS.fecharAlbum(); return; }
    if (!$("telaBichins").classList.contains("escondido") && k === "escape") { fecharBichins(); return; }
    if (!$("dialogo").classList.contains("escondido") && [" ", "enter", "e"].includes(k)) { ev.preventDefault(); avancarDialogo(); return; }
    if (modo !== "mapa") return;
    if (TECLA_DIR[k]) { teclas[TECLA_DIR[k]] = true; ev.preventDefault(); }
    if ([" ", "enter", "e"].includes(k)) { ev.preventDefault(); interagir(); }
    if (k === "m") abrirAlbum();
  });
  window.addEventListener("keyup", (ev) => { const d = TECLA_DIR[ev.key.toLowerCase()]; if (d) teclas[d] = false; });
  window.addEventListener("blur", () => Object.keys(teclas).forEach((k) => (teclas[k] = false)));
  // controles de toque
  document.querySelectorAll("[data-dir]").forEach((bt) => {
    const d = bt.dataset.dir;
    bt.addEventListener("pointerdown", (ev) => { ev.preventDefault(); teclas[d] = true; try { bt.setPointerCapture(ev.pointerId); } catch (e) { /* sem captura: solta no pointerup */ } });
    ["pointerup", "pointercancel", "lostpointercapture"].forEach((n) => bt.addEventListener(n, () => (teclas[d] = false)));
  });
  $("btnA").addEventListener("click", () => {
    if (!$("dialogo").classList.contains("escondido")) return avancarDialogo();
    if (modo === "mapa") interagir();
  });
  $("btnAlbum").onclick = () => modo === "mapa" && abrirAlbum();
  $("btnMenu").onclick = () => { fecharOpcoes(); if (modo === "mapa") irInicio(); };

  // ---------- opções (tela cheia) ----------
  const wrap = $("palcoWrap");
  const emTelaCheia = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  function alternarTelaCheia() {
    if (emTelaCheia()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else {
      const pedir = wrap.requestFullscreen || wrap.webkitRequestFullscreen;
      if (!pedir) return CS.aviso("Este navegador não deixa maximizar a tela.");
      const r = pedir.call(wrap); if (r && r.catch) r.catch(() => CS.aviso("Não deu para maximizar a tela."));
    }
  }
  function atualizarOpcoes() {
    const cheia = emTelaCheia();
    $("optTelaCheia").innerHTML = `<i class="fas fa-${cheia ? "compress" : "expand"}"></i> <span>${cheia ? "Minimizar tela" : "Maximizar tela"}</span> <small>F</small>`;
  }
  ["fullscreenchange", "webkitfullscreenchange"].forEach((n) => document.addEventListener(n, () => { atualizarOpcoes(); setTimeout(ajustarTela, 50); }));
  function fecharOpcoes() { $("menuOpcoes").classList.add("escondido"); }
  $("btnOpcoes").onclick = (ev) => { ev.stopPropagation(); atualizarOpcoes(); $("menuOpcoes").classList.toggle("escondido"); };
  $("optTelaCheia").onclick = () => { alternarTelaCheia(); fecharOpcoes(); };
  $("optConfig").onclick = () => {
    if (modo !== "mapa") return;
    modo = "ocupado"; fecharOpcoes();
    CS.abrirConfig(() => { modo = "mapa"; });
  };
  CS.alternarTelaCheia = alternarTelaCheia;
  CS.emTelaCheia = emTelaCheia;

  // ---------- tabela de Bichins (referência de tipos) ----------
  const chip = (tp) => { const t = CS.TIPOS[tp]; return `<span class="chip-tipo" style="--clara:${t.clara};--escura:${t.escura}">${t.icone} ${t.nome}</span>`; };
  function abrirBichins() {
    if (modo !== "mapa") return;
    modo = "ocupado"; fecharOpcoes();
    const tipos = Object.keys(CS.TIPOS);
    // quantos Bichins têm cada tipo
    $("bichinsResumo").innerHTML = tipos.map((tp) => {
      const n = CS.ORDEM.filter((id) => CS.ESPECIES[id].tipos.includes(tp)).length, t = CS.TIPOS[tp];
      return `<span class="chip-tipo ${n ? "" : "zero"}" style="--clara:${t.clara};--escura:${t.escura}">${t.icone} ${t.nome}: ${n}</span>`;
    }).join("");
    $("bichinsTabela").innerHTML = CS.ORDEM.map((id, i) => {
      const e = CS.ESPECIES[id], alvo = { especie: id };
      const forte = tipos.filter((tp) => e.tipos.some((g) => CS.VANTAGEM[g].includes(tp)));
      const fraco = tipos.filter((tp) => CS.multiplicadorTipo(tp, alvo) > 1);
      return `<tr><td><img src="${CS.arteCarta(id, 0)}" style="${CS.estiloArte(id, 0)}" alt=""></td>
        <td><b>#${String(i + 1).padStart(2, "0")} ${e.nome}</b><small>${e.formas.map((f) => f.nome).join(" → ")}</small></td>
        <td>${e.tipos.map(chip).join("")}</td><td>${forte.map(chip).join("")}</td><td>${fraco.map(chip).join("")}</td></tr>`;
    }).join("");
    $("telaBichins").classList.remove("escondido");
  }
  function fecharBichins() { $("telaBichins").classList.add("escondido"); modo = "mapa"; }
  $("optBichins").onclick = abrirBichins;
  $("bichinsFechar").onclick = fecharBichins;
  document.addEventListener("click", (ev) => { if (!ev.target.closest("#menuOpcoes")) fecharOpcoes(); });
  window.addEventListener("keydown", (ev) => {
    if (ev.target.closest && ev.target.closest("input")) return;
    if (ev.key.toLowerCase() === "f" && !ev.repeat && !ev.ctrlKey && !ev.metaKey && !ev.altKey) alternarTelaCheia();
  });

  // ---------- movimento ----------
  function passo(dt) {
    t += dt;
    npcs.forEach((n) => andarNpc(n, dt));
    if (fade) { fade.p += dt / fade.dur; if (fade.p >= 1) { const f = fade; fade = null; f.fim && f.fim(); } }
    if (modo !== "mapa") return;
    if (jog.mov) {
      jog.mov.p += dt / PASSO_S; jog.anim += dt / (PASSO_S * 2);
      if (jog.mov.p >= 1) { jog.x = jog.mov.x; jog.y = jog.mov.y; jog.mov = null; chegou(); }
      return;
    }
    const d = ["baixo", "cima", "esquerda", "direita"].find((k) => teclas[k]);
    if (!d) { jog.anim = 0; return; }
    const [dx, dy, dir] = DIRS[d];
    jog.dir = dir;
    const nx = jog.x + dx, ny = jog.y + dy;
    if (nx < 0 || ny < 0 || nx >= COL || ny >= LIN) {   // saiu pela borda: vai para o mapa vizinho
      const lado = nx < 0 ? "oeste" : nx >= COL ? "leste" : ny < 0 ? "norte" : "sul";
      const s = mapaDef.saidas && mapaDef.saidas[lado];
      if (s) trocarMapa(s, lado);
      return;
    }
    if (andavel(nx, ny)) jog.mov = { x: nx, y: ny, p: 0 };
  }

  // ---------- troca de mapa (a tela escurece e clareia) ----------
  let fade = null;   // { p: 0→1, dur, escurecendo, fim }
  function trocarMapa(s, lado) {
    const d = s.d || 0;
    irPara(s.mapa, () => {
      if (lado === "leste") { jog.x = 0; jog.y += d; } else if (lado === "oeste") { jog.x = COL - 1; jog.y += d; }
      else if (lado === "sul") { jog.y = 0; jog.x += d; } else { jog.y = LIN - 1; jog.x += d; }
    });
  }
  // entrada de caverna (ou qualquer passagem no meio do mapa): leva a um ponto exato de outro mapa
  function entrarPorta(pt) {
    irPara(pt.mapa, () => { jog.x = pt.x; jog.y = pt.y; if (pt.dir != null) jog.dir = pt.dir; });
  }
  function irPara(mapa, posicionar) {
    modo = "ocupado"; Object.keys(teclas).forEach((k) => (teclas[k] = false));
    $("dica").classList.add("escondido");
    fade = { p: 0, dur: 0.3, escurecendo: true, fim: () => {
      carregarMapa(mapa); posicionar();
      jog.mov = null; jog.semEncontro = 0;
      CS.estado.mapa = mapaId; CS.estado.pos = { x: jog.x, y: jog.y }; CS.salvar();
      fade = { p: 0, dur: 0.3, escurecendo: false, fim: () => { modo = "mapa"; atualizarDica(); } };
      CS.aviso("📍 " + mapaDef.nome);
    } };
  }

  function chegou() {
    const porta = (mapaDef.portas || {})[jog.x + "," + jog.y];
    if (porta) return entrarPorta(porta);
    CS.estado.pos = { x: jog.x, y: jog.y }; CS.estado.mapa = mapaId; CS.estado.dicaMapa = true; CS.salvar();
    atualizarDica();
    if (CS.estado.baralho.length) {
      // a Dona Ipê vem no primeiro passo; os outros treinadores vêm quando veem o jogador
      const vem = npcs.find((n) => !n.jaVeio && !vencido(n.id) && (n.vemNoInicio || (n.visao && n.cartas && vendo(n))));
      if (vem) return chamarDesafio(vem);
    }
    const ch = tile(jog.x, jog.y);
    jog.semEncontro++;
    const area = CS.AREAS[ch];
    if (area && jog.semEncontro >= (area.passosMin || 3) && Math.random() < (area.chance || CS.CHANCE_ENCONTRO)) encontro(ch);
  }

  function sortear(tabela) {
    const total = tabela.reduce((s, [, p]) => s + p, 0);
    let r = Math.random() * total;
    for (const [id, p] of tabela) { if ((r -= p) < 0) return id; }
    return tabela[0][0];
  }

  // ---------- encontro ----------
  function encontro(areaId) {
    modo = "ocupado"; jog.semEncontro = 0;
    Object.keys(teclas).forEach((k) => (teclas[k] = false));
    const especie = sortear(CS.AREAS[areaId].tabela);
    $("transicao").classList.add("ativa");
    setTimeout(() => {
      $("transicao").classList.remove("ativa");
      CS.iniciarFoto(areaId, especie, (carta, msg) => {
        if (carta) mostrarResultadoFoto(carta);
        else { if (msg) CS.aviso(msg); modo = "mapa"; atualizarHud(); }
      });
    }, 650);
  }

  // depois da foto: carta nova, ou pontos somados na carta que já existe (e talvez evolução)
  let evolucaoPendente = null;
  function mostrarResultadoFoto(r) {
    if (r.missaoCompleta) setTimeout(() => CS.aviso("📋 Missão completa! Volte e fale com a Dona Ipê."), 1200);
    const nome = CS.completa(r.carta).nome, pts = `+${r.ganhou} ponto${r.ganhou > 1 ? "s" : ""} de foto`;
    if (r.nova) {
      const noBaralho = CS.estado.baralho.includes(r.carta.id);
      $("novaTitulo").textContent = r.carta.brilhante ? "✨ Carta brilhante!" : "Nova carta!";
      $("novaTexto").textContent = noBaralho ? "Ela já entrou no seu baralho de batalha." : "Seu baralho está cheio: ela foi para o álbum (aperte M para trocar).";
    } else {
      $("novaTitulo").textContent = r.perfeita ? `✨ Foto perfeita! ${pts}` : `📸 ${pts}`;
      $("novaTexto").textContent = r.evoluiu ? "Opa… tem alguma coisa acontecendo!" : `Mais fotos de ${CS.ESPECIES[r.carta.especie].nome} fazem ${nome} evoluir.`;
    }
    $("novaCarta").innerHTML = CS.htmlCarta(r.carta);
    evolucaoPendente = r.evoluiu;
    $("telaCarta").classList.remove("escondido");
    atualizarHud();
  }
  $("novaOk").onclick = () => {
    $("telaCarta").classList.add("escondido");
    const ev = evolucaoPendente; evolucaoPendente = null;
    CS.mostrarEvolucoes([ev], () => { modo = "mapa"; atualizarHud(); });
  };

  // ---------- treinadores ----------
  const perto = (o) => Math.abs(o.x - jog.x) + Math.abs(o.y - jog.y) === 1;
  function vizinho() { return npcs.find((n) => !n.mov && perto(n)); }
  function atualizarDica() {
    const n = vizinho(), pl = !n && placas.find(perto);
    $("dica").textContent = n ? `Espaço / A: falar com ${n.nome}` : pl ? (pl.totem ? "Espaço / A: examinar o totem" : "Espaço / A: ler a placa") : "";
    $("dica").classList.toggle("escondido", !n && !pl);
  }

  // ---------- NPC andando (caminho em passos de 1 tile) ----------
  function andarNpc(n, dt) {
    if (!n.mov && n.caminho && n.caminho.length) {
      const [x, y] = n.caminho.shift();
      n.dir = y > n.y ? 0 : y < n.y ? 3 : x < n.x ? 1 : 2;
      n.mov = { x, y, p: 0 };
    }
    if (!n.mov) return;
    n.mov.p += dt / (PASSO_S * 1.4); n.anim = (n.anim || 0) + dt / (PASSO_S * 2.8);
    if (n.mov.p < 1) return;
    n.x = n.mov.x; n.y = n.mov.y; n.mov = null;
    if (!n.caminho.length) { n.anim = null; const f = n.aoChegar; n.aoChegar = null; f && f(); }
  }
  // menor caminho até um tile vizinho do jogador (busca em largura)
  function caminhoAte(n) {
    const chave = (x, y) => x + "," + y, veio = new Map([[chave(n.x, n.y), null]]), fila = [[n.x, n.y]];
    const livre = (x, y) => andavel(x, y) && !(x === jog.x && y === jog.y);
    while (fila.length) {
      const [x, y] = fila.shift();
      if (Math.abs(x - jog.x) + Math.abs(y - jog.y) === 1) {
        const cam = []; let k = chave(x, y);
        while (veio.get(k)) { cam.unshift(k.split(",").map(Number)); k = veio.get(k); }
        return cam;
      }
      for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
        const nx = x + dx, ny = y + dy;
        if (!veio.has(chave(nx, ny)) && livre(nx, ny)) { veio.set(chave(nx, ny), chave(x, y)); fila.push([nx, ny]); }
      }
    }
    return null;
  }
  // o treinador enxerga em linha reta para onde está virado (árvore, pedra ou pessoa tapam a visão)
  function vendo(n) {
    const [dx, dy] = [[0, 1], [-1, 0], [1, 0], [0, -1]][n.dir];
    for (let k = 1; k <= n.visao; k++) {
      const x = n.x + dx * k, y = n.y + dy * k;
      if (x === jog.x && y === jog.y) return true;
      if (!andavelCh(tile(x, y)) || npcEm(x, y)) return false;
    }
    return false;
  }
  // a pessoa sai da frente (Lia depois de perder, guarda depois de liberar)
  function sairDoCaminho(n, fim) {
    modo = "ocupado";
    // se veio até o jogador, volta pelo mesmo caminho até o seu lugar e só então dá o passo para o lado
    const volta = n.volta || [], casa = volta.length ? volta[volta.length - 1] : [n.x, n.y];
    n.caminho = [...volta, [casa[0] + n.saiDoCaminho[0], casa[1] + n.saiDoCaminho[1]]]; n.volta = null;
    n.aoChegar = () => {
      n.dir = n.y < jog.y ? 0 : n.y > jog.y ? 3 : n.x < jog.x ? 2 : 1;
      modo = "mapa"; atualizarDica(); fim && fim();
    };
  }
  // o treinador vê o jogador: "!", vem andando, fala e desafia
  function chamarDesafio(n) {
    n.jaVeio = true; modo = "ocupado";
    Object.keys(teclas).forEach((k) => (teclas[k] = false));
    $("dica").classList.add("escondido");
    n.alerta = t;
    setTimeout(() => {
      n.alerta = null;
      n.caminho = caminhoAte(n) || [];
      n.volta = n.caminho.length ? [...n.caminho].reverse().slice(1).concat([[n.x, n.y]]) : null;
      n.aoChegar = () => desafiar(n);
      if (!n.caminho.length) { n.aoChegar = null; desafiar(n); }
    }, 800);
  }
  // inicial que perde para o Bichim do jogador (o 1º do baralho)
  function rivalDe(minha) {
    const alvo = CS.completa(minha);
    const fracos = (lista) => lista.find((id) => id !== alvo.especie && alvo.tipos.some((g) => CS.multiplicadorTipo(g, { especie: id }) > 1));
    return fracos(["fogueirinha", "garoa", "brotinho"]) || fracos(CS.ORDEM) || "brotinho";
  }
  function desafiar(n) {
    n.dir = n.y < jog.y ? 0 : n.y > jog.y ? 3 : n.x < jog.x ? 2 : 1;
    jog.dir = n.y > jog.y ? 0 : n.y < jog.y ? 3 : n.x > jog.x ? 2 : 1;
    const minha = CS.cartasDoBaralho()[0];
    if (!minha) return dialogo(n.nome, [n.fala ? n.fala[0] : "Ei!", "Mas… você nem tem cartas no baralho! Abra o álbum (M) e escolha suas cartas."]);
    let cartas = n.cartas, falas = n.fala;
    if (n.cartasContra) {   // Dona Ipê: usa o inicial que perde para o seu
      const rival = rivalDe(minha);
      cartas = [{ especie: rival, bonus: 0.9 }];
      falas = n.falaDesafio(CS.estado.nome || "fotógrafo", CS.ESPECIES[rival].nome);
    }
    dialogo(n.nome, falas, () => {
      modo = "ocupado";
      const tr = { nome: n.nome, venceu: n.venceu, perdeu: n.perdeu, cartas };
      CS.iniciarBatalha(n.id, (venceu, evolucoes) => {
        if (venceu && !vencido(n.id)) { CS.estado.vencidos.push(n.id); CS.salvar(); }
        CS.mostrarEvolucoes(evolucoes || [], () => {
          modo = "mapa"; atualizarHud(); atualizarDica();
          if (!venceu) return;
          const fim = () => n.depoisDaVitoria && dialogo(n.nome, n.depoisDaVitoria);
          if (n.saiDoCaminho) sairDoCaminho(n, fim); else fim();
        });
      }, { treinador: tr, maxCartas: n.maxCartas });
    });
  }
  // guarda: só sai da frente quando o jogador tem Bichins diferentes suficientes
  function falarComGuarda(n) {
    const b = n.bloqueio;
    if (liberado(n.id)) return dialogo(n.nome, b.depois);
    const especies = new Set(CS.estado.cartas.map((c) => c.especie)).size;
    if (especies < b.minimo) return dialogo(n.nome, b.falaBloqueio(especies));
    (CS.estado.liberados = CS.estado.liberados || []).push(n.id); CS.salvar();
    dialogo(n.nome, b.falaLibera, () => sairDoCaminho(n));
  }

  function interagir() {
    const n = vizinho();
    if (!n) { const pl = placas.find(perto); if (pl) dialogo(pl.totem ? "Totem" : "Placa", [pl.texto]); return; }
    // o treinador vira para o jogador
    n.dir = n.y < jog.y ? 0 : n.y > jog.y ? 3 : n.x < jog.x ? 2 : 1;
    jog.dir = n.y > jog.y ? 0 : n.y < jog.y ? 3 : n.x > jog.x ? 2 : 1;
    if (n.bloqueio) return falarComGuarda(n);
    if (n.cartas || n.cartasContra) {
      if (!vencido(n.id)) return desafiar(n);
      return dialogo(n.nome, n.conversa ? n.conversa(CS.estado) : [].concat(n.depois));
    }
    if (n.conversa) return dialogo(n.nome, n.conversa(CS.estado));
    if (n.falas) dialogo(n.nome, n.falas);
  }

  // ---------- diálogo ----------
  let dlg = null;
  function dialogo(nome, falas, aoFim) {
    modo = "ocupado"; Object.keys(teclas).forEach((k) => (teclas[k] = false));
    dlg = { nome, falas, i: 0, aoFim };
    mostrarFala();
    $("dialogo").classList.remove("escondido");
  }
  function mostrarFala() { $("dlgNome").textContent = dlg.nome; dlg.digitando = CS.digitar($("dlgTexto"), dlg.falas[dlg.i]); }
  function avancarDialogo() {
    if (!dlg) return;
    if (dlg.digitando && dlg.digitando.ativo()) return dlg.digitando.completar();
    dlg.i++;
    if (dlg.i < dlg.falas.length) return mostrarFala();
    const fim = dlg.aoFim; dlg = null;
    $("dialogo").classList.add("escondido");
    modo = "mapa"; atualizarHud();   // a conversa pode ter mudado a missão (câmera nova)
    fim && fim();
  }
  $("dialogo").addEventListener("click", avancarDialogo);

  // ---------- HUD, álbum, início ----------
  // painel da missão da câmera: aparece depois da primeira batalha com a Dona Ipê
  function atualizarMissao() {
    const e = CS.estado, cam = CS.cameraAtual(), el = $("missao");
    // sem missão (antes da Dona Ipê ou já com a melhor câmera): o painel some
    if (!vencido("ipe") || !cam.meta) return el.classList.add("escondido");
    let html;
    const completa = !!cam.meta && e.perfeitas >= cam.meta;
    if (e.missaoRecolhida) {   // recolhida: só uma abinha com o progresso
      const resumo = completa ? "✅" : `${e.perfeitas}/${cam.meta}`;
      html = `<button class="missao-btn" title="Mostrar missão">◀</button>📋 ${resumo}`;
    } else if (e.perfeitas >= cam.meta) html = `<b>✅ Missão completa!</b>${cam.meta} fotos perfeitas<div class="barra"><i style="width:100%"></i></div><small>Volte e fale com a Dona Ipê.</small>`;
    else html = `<b>📋 Missão da Dona Ipê</b>Tire ${cam.meta} fotos perfeitas<div class="barra"><i style="width:${(100 * e.perfeitas / cam.meta).toFixed(1)}%"></i></div><small>${e.perfeitas}/${cam.meta} · ${cam.icone} ${cam.nome}</small>`;
    if (!e.missaoRecolhida) html = `<button class="missao-btn" title="Recolher">▶</button>` + html;
    if (el.innerHTML !== html) el.innerHTML = html;
    el.classList.toggle("completa", completa);
    el.classList.toggle("recolhida", !!e.missaoRecolhida);
    el.classList.remove("escondido");
  }
  $("missao").addEventListener("click", (ev) => {
    if (!ev.target.closest(".missao-btn")) return;
    CS.estado.missaoRecolhida = !CS.estado.missaoRecolhida; CS.salvar(); atualizarMissao();
  });
  function atualizarHud() {
    atualizarMissao();
    const e = CS.estado, especies = new Set(e.cartas.map((c) => c.especie)).size;
    $("hudInfo").textContent = `${e.nome ? "📷 " + e.nome + " · " : ""}🃏 ${e.cartas.length} carta${e.cartas.length === 1 ? "" : "s"} · 📖 ${especies}/${CS.ORDEM.length} · 🏆 ${CS.treinadoresVencidos(e)}/${CS.TOTAL_TREINADORES}`;
  }
  function abrirAlbum() { modo = "ocupado"; CS.abrirAlbum(() => { modo = "mapa"; atualizarHud(); }); }

  function comecar() {
    const salvo = CS.MAPAS[CS.estado.mapa] ? CS.estado.mapa : CS.MAPA_INICIAL;
    carregarMapa(salvo);
    const p = CS.estado.pos;
    if (p && CS.estado.mapa === salvo && andavel(p.x, p.y)) { jog.x = p.x; jog.y = p.y; }
    else { carregarMapa(CS.MAPA_INICIAL); jog.x = inicio.x; jog.y = inicio.y; }
    jog.mov = null; jog.dir = 0;
    ["telaInicio", "telaHistoria"].forEach((id) => $(id).classList.add("escondido"));
    ["hud", "controles"].forEach((id) => $(id).classList.remove("escondido"));
    modo = "mapa"; atualizarHud(); atualizarDica();
    // 1ª vez no mapa: só uma plaquinha com os controles, que some no primeiro passo
    if (!CS.estado.dicaMapa) {
      $("dica").textContent = "Setas / WASD para andar · Espaço para falar · M para o álbum";
      $("dica").classList.remove("escondido");
    }
  }
  function irInicio() {
    modo = "inicio";
    ["hud", "controles", "dica"].forEach((id) => $(id).classList.add("escondido"));
    CS.montarInicio(); $("telaInicio").classList.remove("escondido");
  }
  CS.comecarJogo = comecar;

  // chão embaixo do que não é chão (treinador, início, casa, árvore): trilha se estiver no meio de uma
  function chaoDe(ch, x, y) {
    if (!"HDTSoPUuQER%".includes(ch) && !ehPessoa(ch)) return ch;
    const trilha = (a, b) => "=Db".includes(tile(a, b));
    if (!"HDToUuQER%".includes(ch) && ((trilha(x - 1, y) && trilha(x + 1, y)) || (trilha(x, y - 1) && trilha(x, y + 1)))) return "=";
    return ".";
  }

  // ---------- desenho ----------
  // na ponte (1 tile de altura) o pé fica no meio das tábuas, não na beirada de baixo;
  // gx, gy em tiles (com fração durante o passo), para subir e descer suave
  function subirNaPonte(gx, gy) {
    const x0 = Math.floor(gx), y0 = Math.floor(gy), fx = gx - x0, fy = gy - y0;
    const b = (x, y) => (tile(x, y) === "b" ? 1 : 0);
    const v = (b(x0, y0) * (1 - fx) + b(x0 + 1, y0) * fx) * (1 - fy) + (b(x0, y0 + 1) * (1 - fx) + b(x0 + 1, y0 + 1) * fx) * fy;
    return v * 9;
  }

  function desenhar() {
    ctx.setTransform(escala, 0, 0, escala, 0, 0);
    // posição do jogador em pixels (interpolada)
    const px = (jog.mov ? jog.x + (jog.mov.x - jog.x) * jog.mov.p : jog.x) * T + T / 2;
    const py = (jog.mov ? jog.y + (jog.mov.y - jog.y) * jog.mov.p : jog.y) * T + T;
    let camX = Math.max(0, Math.min(COL * T - W, px - W / 2)), camY = Math.max(0, Math.min(LIN * T - H, py - H / 2));
    if (modo === "inicio") {   // passeio lento de um lado a outro do mapa
      const vaiVem = (v) => 0.5 - 0.5 * Math.cos(v);
      camX = Math.max(0, COL * T - W) * vaiVem(t * 0.045);
      camY = Math.max(0, LIN * T - H) * vaiVem(t * 0.07 + 1);
    }
    const larguraMundo = COL * T, alturaMundo = LIN * T;
    // se o mundo for menor que a tela, centraliza
    const offX = larguraMundo < W ? (W - larguraMundo) / 2 : -camX, offY = alturaMundo < H ? (H - alturaMundo) / 2 : -camY;
    ctx.fillStyle = "#1f5a2a"; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.translate(Math.round(offX), Math.round(offY));
    const x0 = Math.max(0, Math.floor(-offX / T)), x1 = Math.min(COL - 1, Math.ceil((W - offX) / T));
    const y0 = Math.max(0, Math.floor(-offY / T)), y1 = Math.min(LIN - 1, Math.ceil((H - offY) / T));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const ch = tile(x, y);
      CS.desenharTile(ctx, chaoDe(ch, x, y), x * T, y * T, x, y, t);
    }
    CS.desenharBordas(ctx, (x, y) => { const c = chaoDe(tile(x, y), x, y); return c === "*" || (CS.AREAS[c] && CS.AREAS[c].semMato) ? "." : c === "b" ? "~" : c; }, x0 - 1, x1 + 1, y0 - 1, y1 + 1, t);
    // objetos ordenados pela linha (quem está mais embaixo passa na frente)
    const objs = [];
    arvores.forEach((a) => a.y >= y0 - 1 && a.y <= y1 + 1 && objs.push({ y: a.y + 0.9, f: () => CS.desenharArvore(ctx, a.x * T, a.y * T, a.x, a.y) }));
    (mapaDef.objetos || []).forEach((o) => o.y >= y0 - 1 && o.y <= y1 + 6 && objs.push({ y: o.y + 0.95, f: () => CS.desenharObjeto(ctx, o.nome, o.x * T, o.y * T) }));
    entradas.forEach((e) => e.y >= y0 - 1 && e.y <= y1 + 1 && objs.push({ y: e.y + (e.saida ? -0.5 : 0.92), f: () => CS.desenharEntrada(ctx, e.x * T, e.y * T, e.saida, t, e.lado) }));
    pedras.forEach((p) => p.y >= y0 - 1 && p.y <= y1 + 1 && objs.push({ y: p.y + 0.5, f: () => CS.desenharPedra(ctx, p.x * T, p.y * T, p.x, p.y, p.nome) }));
    casas.forEach((c, i) => objs.push({ y: c.y + 2.9, f: () => CS.desenharCasa(ctx, c.x * T, c.y * T, i) }));
    placas.forEach((p) => p.y >= y0 - 1 && p.y <= y1 + 1 && objs.push({ y: p.y + 0.5, f: () => (p.totem ? CS.desenharTotem : CS.desenharPlaca)(ctx, p.x * T, p.y * T) }));
    npcs.forEach((n) => {
      const nx = n.mov ? n.x + (n.mov.x - n.x) * n.mov.p : n.x, ny = n.mov ? n.y + (n.mov.y - n.y) * n.mov.p : n.y;
      objs.push({ y: ny + 0.95, f: () => {
        const andando = n.mov ? n.anim : null;
        const pe = ny * T + T - subirNaPonte(nx, ny);
        if (!(n.folha && CS.desenharPersonagem(n.folha, ctx, nx * T + T / 2, pe, n.dir, andando)))
          CS.desenharPessoa(ctx, nx * T + T / 2, pe, n.dir, andando || 0, { camisa: n.camisa, cabelo: n.cabelo });
        const perto = Math.abs(n.x - jog.x) + Math.abs(n.y - jog.y) <= 3;
        if (!n.cartas && !n.cartasContra) return;   // quem só conversa não tem "!" nem troféu
        const vencido = CS.estado.vencidos.includes(n.id);
        if (n.alerta != null || (!vencido && perto && !n.mov)) {
          // "!" (quando ela vê o jogador, dá um pulinho)
          const pulo = n.alerta != null ? -Math.max(0, 8 - (t - n.alerta) * 40) : Math.sin(t * 6) * 2;
          const by = ny * T - 18 + pulo;
          ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.roundRect(nx * T + 8, by - 16, 16, 20, 6); ctx.fill();
          ctx.strokeStyle = "#1d1410"; ctx.lineWidth = 2; ctx.stroke();
          ctx.fillStyle = "#d94a3a"; ctx.font = "900 15px Nunito, sans-serif"; ctx.textAlign = "center"; ctx.fillText("!", nx * T + 16, by);
        } else if (vencido && perto) {
          ctx.font = "14px sans-serif"; ctx.textAlign = "center"; ctx.fillText("🏆", nx * T + 16, ny * T - 18);
        }
      } });
    });
    objs.push({ y: py / T - 0.02, f: () => {
      const areaJog = CS.AREAS[tile(Math.round(px / T - 0.5), Math.round(py / T - 1))];
      const noMato = areaJog && !areaJog.semMato;   // só o mato alto cobre as pernas (caverna não)
      const pe = py - subirNaPonte(px / T - 0.5, py / T - 1);
      if (!CS.desenharPersonagem("jogador", ctx, px, pe, jog.dir, jog.mov ? jog.anim : null))
        CS.desenharPessoa(ctx, px, pe, jog.dir, jog.mov ? jog.anim : 0, { camisa: "#e53935", cabelo: "#3a2414", bone: "#c62828" });
      // mato alto cobre as pernas: um pedaço do próprio mato por cima, com a borda em tufinhos
      // que balançam um pouco enquanto anda
      const areaPe = noMato && tile(Math.round(px / T - 0.5), Math.round(py / T - 1));
      if (areaPe) {
        const p = CS.padraoChao(ctx, areaPe, t);
        const mexe = jog.mov ? Math.sin(jog.anim * Math.PI * 2) * 1.5 : 0;
        ctx.beginPath(); ctx.moveTo(px - 13, py + 1); ctx.lineTo(px - 13, py - 7);
        for (let i = 0; i < 5; i++) {
          const cx = px - 10.4 + i * 5.2, alto = (i % 2 ? 9.5 : 8) + (i % 2 ? mexe : -mexe);
          ctx.quadraticCurveTo(cx - 2.6, py - alto - 3, cx, py - alto); ctx.quadraticCurveTo(cx + 2.6, py - alto - 3, cx + 2.6, py - 7);
        }
        ctx.lineTo(px + 13, py + 1); ctx.closePath();
        if (p) { ctx.fillStyle = p; ctx.fill(); }
        else { ctx.fillStyle = CS.AREAS[areaPe].mato; ctx.fill(); }
      }
    } });
    objs.sort((a, b) => a.y - b.y).forEach((o) => o.f());
    ctx.restore();
    // clima do lugar (mata mais escura, vulcão mais quente) e escurecer ao trocar de mapa
    if (mapaDef.tom) { ctx.fillStyle = mapaDef.tom; ctx.fillRect(0, 0, W, H); }
    if (fade) { ctx.fillStyle = `rgba(8,12,18,${fade.escurecendo ? fade.p : 1 - fade.p})`; ctx.fillRect(0, 0, W, H); }
  }

  // ---------- loop ----------
  let ultimo = null;
  function loop(ts) {
    const dt = ultimo == null ? 0 : Math.min(0.05, (ts - ultimo) / 1000); ultimo = ts;
    passo(dt); desenhar();
    requestAnimationFrame(loop);
  }
  CS.carregar();
  requestAnimationFrame(loop);
})();
