// =============================================================
//  Bichingrafia — cartas, evolução, coleção salva e álbum
// -------------------------------------------------------------
//  Uma carta por criatura. Cada foto (e cada vitória) soma pontos na
//  carta daquela criatura; com 20 pontos ela vira a 2ª forma e com 50 a 3ª.
//  Os pontos não zeram ao evoluir.
// =============================================================
(() => {
  const CS = window.CS;
  const $ = (id) => document.getElementById(id);
  const CHAVE = "clique-selvagem-v1";
  const MAX_BARALHO = 3;
  const PERFEITA = 0.88;   // qualidade mínima para "foto perfeita"

  // ---------- salvar / carregar ----------
  // camera: índice em CS.CAMERAS; perfeitas: fotos perfeitas da missão atual (zera a cada câmera)
  const vazio = () => ({ cartas: [], baralho: [], vencidos: [], pos: null, prox: 1, camera: 0, perfeitas: 0 });
  CS.estado = vazio();
  CS.carregar = function () {
    try {
      const s = JSON.parse(localStorage.getItem(CHAVE));
      if (s && Array.isArray(s.cartas)) {
        CS.estado = { ...vazio(), ...s }; migrar();
        CS.estado.cartas.forEach((c) => { if (c.pontos > CS.PONTOS_MAX) c.pontos = CS.PONTOS_MAX; });   // limite de pontos
      }
    } catch (e) { /* save corrompido: começa do zero */ }
    return CS.estado.cartas.length > 0 || CS.estado.pos;
  };
  CS.salvar = function () { localStorage.setItem(CHAVE, JSON.stringify(CS.estado)); };
  CS.novoJogo = function () { CS.estado = vazio(); CS.salvar(); };

  // saves da versão sem evolução tinham uma carta por foto: junta tudo em uma carta por criatura
  function migrar() {
    const est = CS.estado, porEspecie = {};
    // mundo antigo (um mapa só): treinadores tinham a letra do mapa como id e a posição não vale mais
    const IDS = { I: "ipe", 1: "lia", 2: "caio" };
    if (est.vencidos.some((id) => IDS[id])) est.vencidos = [...new Set(est.vencidos.map((id) => IDS[id] || id))];
    if (!est.mapa) est.pos = null;
    // criaturas que saíram do jogo: some com as cartas delas
    const antes = est.cartas.length;
    est.cartas = est.cartas.filter((c) => CS.ESPECIES[c.especie]);
    if (est.cartas.length !== antes) {
      const ids = new Set(est.cartas.map((c) => c.id));
      est.baralho = est.baralho.filter((id) => ids.has(id)); CS.salvar();
    }
    if (est.cartas.every((c) => c.pontos != null) && new Set(est.cartas.map((c) => c.especie)).size === est.cartas.length) return;
    for (const c of est.cartas) {
      const j = porEspecie[c.especie];
      if (!j) porEspecie[c.especie] = { id: c.id, especie: c.especie, pontos: c.pontos ?? 1, brilhante: !!c.brilhante };
      else { j.pontos += c.pontos ?? 1; j.brilhante = j.brilhante || !!c.brilhante; if (est.baralho.includes(c.id) && !est.baralho.includes(j.id)) est.baralho.push(j.id); }
    }
    est.cartas = Object.values(porEspecie);
    const ids = new Set(est.cartas.map((c) => c.id));
    est.baralho = [...new Set(est.baralho)].filter((id) => ids.has(id)).slice(0, MAX_BARALHO);
    CS.salvar();
  }

  // ---------- regras da carta ----------
  CS.estagioDe = (pontos) => (pontos >= CS.EVOLUCAO[1] ? 2 : pontos >= CS.EVOLUCAO[0] ? 1 : 0);
  // carta com tudo calculado: forma atual, nome, descrição e atributos
  CS.completa = function (c) {
    const e = CS.ESPECIES[c.especie];
    const estagio = c.estagio != null ? c.estagio : CS.estagioDe(c.pontos || 0);
    const m = CS.MULT_ESTAGIO[estagio] * (c.brilhante ? CS.MULT_BRILHANTE : 1) * (c.bonus || 1);
    return { ...c, estagio, nome: e.formas[estagio].nome, desc: e.formas[estagio].desc, tipo: e.tipo, tipos: e.tipos,
             hp: Math.round(e.hp * m), atk: Math.round(e.atk * m), def: Math.round(e.def * m) };
  };
  CS.cartaPorId = (id) => CS.estado.cartas.find((c) => c.id === id);
  CS.cartaDaEspecie = (especie) => CS.estado.cartas.find((c) => c.especie === especie);
  CS.cartasDoBaralho = () => CS.estado.baralho.map(CS.cartaPorId).filter(Boolean);

  // soma pontos numa carta; devolve a evolução, se houve
  CS.ganharPontos = function (carta, n) {
    const antes = CS.estagioDe(carta.pontos);
    carta.pontos = Math.min(CS.PONTOS_MAX, carta.pontos + n);
    const depois = CS.estagioDe(carta.pontos);
    return depois > antes ? { carta, de: antes, para: depois } : null;
  };

  // foto tirada: cria a carta (1ª foto) ou soma pontos na carta da criatura
  CS.registrarFoto = function (especie, qualidade) {
    const perfeita = qualidade >= PERFEITA, ganhou = perfeita ? CS.PONTOS.fotoPerfeita : CS.PONTOS.foto;
    let carta = CS.cartaDaEspecie(especie), nova = false, evoluiu = null;
    if (!carta) {
      carta = { id: CS.estado.prox++, especie, pontos: ganhou, brilhante: perfeita };
      CS.estado.cartas.push(carta); nova = true;
      if (CS.estado.baralho.length < MAX_BARALHO) CS.estado.baralho.push(carta.id);
    } else {
      evoluiu = CS.ganharPontos(carta, ganhou);
      if (perfeita && !carta.brilhante) carta.brilhante = true;
    }
    // missão da câmera: conta as fotos perfeitas até a meta
    let missaoCompleta = false;
    const cam = CS.cameraAtual();
    if (perfeita && cam.meta && CS.estado.perfeitas < cam.meta) {
      CS.estado.perfeitas++;
      missaoCompleta = CS.estado.perfeitas >= cam.meta;
    }
    CS.salvar();
    return { carta, ganhou, nova, perfeita, evoluiu, missaoCompleta };
  };

  // carta de adversário (não vai para a coleção)
  CS.cartaInimiga = function ({ especie, estagio = 0, bonus = 1 }) {
    return CS.completa({ id: "ini-" + especie, especie, estagio, bonus, brilhante: false });
  };

  // ---------- HTML da carta ----------
  CS.htmlCarta = function (c0, opts = {}) {
    const c = CS.completa(c0), t = CS.TIPOS[c.tipo];
    const vida = opts.vidaAtual != null ? opts.vidaAtual : c.hp;
    const estrelas = "★".repeat(c.estagio + 1) + "☆".repeat(2 - c.estagio);
    let xp = "";
    if (c0.pontos != null && !opts.semXp) {
      const meta = CS.EVOLUCAO[c.estagio];
      xp = meta
        ? `<div class="carta-xp" title="Pontos de foto"><i style="width:${Math.min(100, (c0.pontos / meta) * 100)}%"></i><small>📸 ${c0.pontos}/${meta}</small></div>`
        : `<div class="carta-xp final${c0.pontos >= CS.PONTOS_MAX ? " maximo" : ""}"><i style="width:100%"></i><small>📸 forma final</small></div>`;
    }
    return `
      <div class="carta ${c.brilhante ? "brilhante" : ""} estagio-${c.estagio} ${opts.classe || ""}" style="--tipo:${t.cor};--tipo-esc:${t.escura};--tipo-clara:${t.clara}" data-carta="${c.id}">
        <div class="carta-topo"><b>${c.nome}</b><span title="${c.tipos.map((x) => CS.TIPOS[x].nome).join(" / ")}">${c.tipos.map((x) => CS.TIPOS[x].icone).join("")}</span></div>
        <div class="carta-forma" title="Forma ${c.estagio + 1} de 3">${estrelas}</div>
        <div class="carta-arte"><img src="${CS.arteCarta(c.especie, c.estagio)}" style="${CS.estiloArte(c.especie, c.estagio)}" alt="${c.nome}">${c.brilhante ? '<span class="carta-brilho">✨</span>' : ""}</div>
        ${opts.vidaAtual != null ? `<div class="carta-vida"><i style="width:${Math.max(0, (vida / c.hp) * 100)}%"></i><small>${Math.max(0, vida)}/${c.hp}</small></div>` : ""}
        <div class="carta-stats">
          <span title="Vida">❤️ ${c.hp}</span><span title="Ataque">⚔️ ${c.atk}</span><span title="Defesa">🛡️ ${c.def}</span>
        </div>
        ${xp}
        ${opts.semDesc ? "" : `<div class="carta-desc">${c.desc}</div>`}
      </div>`;
  };

  // ---------- tela de evolução (uma ou várias seguidas) ----------
  CS.mostrarEvolucoes = function (lista, aoFim) {
    lista = lista.filter(Boolean);
    if (!lista.length) return aoFim && aoFim();
    const ev = lista.shift(), e = CS.ESPECIES[ev.carta.especie];
    const de = e.formas[ev.de].nome, para = e.formas[ev.para].nome;
    const tela = $("telaEvolucao"), img = $("evoArte");
    $("evoTitulo").textContent = `${de} está evoluindo!`;
    $("evoCarta").innerHTML = ""; $("evoTexto").textContent = ""; $("evoOk").classList.add("escondido");
    img.src = CS.arteCarta(ev.carta.especie, ev.de); img.setAttribute("style", CS.estiloArte(ev.carta.especie, ev.de));
    img.classList.remove("escondido"); tela.classList.remove("escondido");
    img.classList.remove("evoluindo"); void img.offsetWidth; img.classList.add("evoluindo");
    setTimeout(() => { img.src = CS.arteCarta(ev.carta.especie, ev.para); img.setAttribute("style", CS.estiloArte(ev.carta.especie, ev.para)); }, 1700);
    setTimeout(() => {
      img.classList.add("escondido");
      $("evoTitulo").textContent = `${de} evoluiu para ${para}! 🎉`;
      $("evoCarta").innerHTML = CS.htmlCarta(ev.carta);
      $("evoTexto").textContent = ev.para === 2 ? "Esta é a forma final!" : `Com ${CS.EVOLUCAO[1]} pontos de foto ela evolui de novo.`;
      $("evoOk").classList.remove("escondido");
    }, 2600);
    $("evoOk").onclick = () => { tela.classList.add("escondido"); CS.mostrarEvolucoes(lista, aoFim); };
  };

  // ---------- álbum ----------
  // em cima: o baralho de batalha (dá para tirar cartas); embaixo: as criaturas
  // a descobrir. Clicar numa criatura já fotografada abre a carta dela.
  CS.abrirAlbum = function (aoFechar) {
    if (aoFechar) CS._fecharAlbum = aoFechar;
    const est = CS.estado;
    $("albumBaralhoInfo").textContent = `(${est.baralho.length}/${MAX_BARALHO})`;
    $("albumEspeciesInfo").textContent = `(${est.cartas.length}/${CS.ORDEM.length} descobertas)`;
    const noBaralho = CS.cartasDoBaralho();
    let html = noBaralho.map((c) => `<div class="album-item">${CS.htmlCarta(c, { semDesc: true, classe: "pequena" })}
      <button class="botao mini sec" data-tirar="${c.id}"><i class="fas fa-xmark"></i> Tirar</button></div>`).join("");
    for (let i = noBaralho.length; i < MAX_BARALHO; i++)
      html += `<div class="baralho-vazio">${est.cartas.length ? "Vazio: escolha um Bichim abaixo" : "Fotografe Bichins no mato alto!"}</div>`;
    $("albumBaralho").innerHTML = html;
    $("albumEspecies").innerHTML = CS.ORDEM.map((id, i) => {
      const c = CS.cartaDaEspecie(id), cc = c && CS.completa(c), no = c && est.baralho.includes(c.id);
      return `<div class="slot ${c ? "descoberta" : "vazio"} ${no ? "no-baralho" : ""}" ${c ? `data-especie="${id}"` : ""} title="${c ? cc.nome : "Ainda não fotografado"}">
        ${no ? '<span class="selo" title="No baralho">🃏</span>' : ""}
        <img src="${c ? CS.arteCarta(id, cc.estagio) : CS.silhueta(id)}" style="${c ? CS.estiloArte(id, cc.estagio) : ""}" alt=""><small>#${String(i + 1).padStart(2, "0")} ${c ? cc.nome : "???"}</small></div>`;
    }).join("");
    $("telaAlbum").classList.remove("escondido");
    $("telaAlbum").dataset.aberto = "1";
  };
  function alternarBaralho(id) {
    const est = CS.estado, i = est.baralho.indexOf(id);
    if (i >= 0) est.baralho.splice(i, 1);
    else if (est.baralho.length >= MAX_BARALHO) { CS.aviso(`O baralho tem no máximo ${MAX_BARALHO} cartas. Tire uma antes.`); return false; }
    else est.baralho.push(id);
    CS.salvar(); return true;
  }
  $("albumBaralho").addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-tirar]"); if (!b) return;
    alternarBaralho(+b.dataset.tirar); CS.abrirAlbum();
  });
  // detalhe da criatura: carta completa + adicionar/tirar do baralho
  function abrirDetalhe(especie) {
    const c = CS.cartaDaEspecie(especie); if (!c) return;
    const no = CS.estado.baralho.includes(c.id), b = $("detBaralho");
    $("detCarta").innerHTML = CS.htmlCarta(c); $("detCarta").dataset.especie = especie;
    b.innerHTML = no ? '<i class="fas fa-xmark"></i> Tirar do baralho' : '<i class="fas fa-plus"></i> Adicionar ao baralho';
    b.className = no ? "botao sec" : "botao";
    b.onclick = () => { if (alternarBaralho(c.id)) { fecharDetalhe(); CS.abrirAlbum(); } };
    $("detFoto").classList.toggle("escondido", !CS.MODO_TESTE);
    $("detFoto").onclick = () => fotoDeTeste(especie);
    $("telaDetalhe").classList.remove("escondido");
  }
  // TESTE (protótipo): soma uma foto na criatura aberta; se evoluir, mostra a evolução e volta para ela
  function fotoDeTeste(especie) {
    const c = CS.cartaDaEspecie(especie); if (!c || !CS.MODO_TESTE) return;
    const ev = CS.ganharPontos(c, CS.PONTOS.foto); CS.salvar();
    if (!ev) { abrirDetalhe(especie); CS.abrirAlbum(); CS.aviso(`📸 +${CS.PONTOS.foto} ponto de foto (${c.pontos})`); return; }
    $("telaDetalhe").classList.add("escondido"); $("telaAlbum").classList.add("escondido");
    CS.mostrarEvolucoes([ev], () => { CS.abrirAlbum(); abrirDetalhe(especie); });
  }
  document.addEventListener("keydown", (e) => {
    if ((e.key === "+" || e.key === "=") && !$("telaDetalhe").classList.contains("escondido")) {
      e.preventDefault(); const s = $("detCarta").dataset.especie; if (s) fotoDeTeste(s);
    }
  });
  function fecharDetalhe() { $("telaDetalhe").classList.add("escondido"); }
  $("detVoltar").onclick = fecharDetalhe;
  $("albumEspecies").addEventListener("click", (ev) => {
    const s = ev.target.closest("[data-especie]"); if (s) abrirDetalhe(s.dataset.especie);
  });
  CS.fecharAlbum = function () {
    if (!$("telaDetalhe").classList.contains("escondido")) { fecharDetalhe(); return; }   // Esc fecha primeiro o detalhe
    $("telaAlbum").classList.add("escondido"); delete $("telaAlbum").dataset.aberto;
    const f = CS._fecharAlbum; CS._fecharAlbum = null; if (f) f();
  };
  $("albumFechar").onclick = () => CS.fecharAlbum();

  // ---------- aviso rápido ----------
  let avisoT = null;
  CS.aviso = function (txt) {
    const a = $("aviso"); a.textContent = txt; a.classList.add("visivel");
    clearTimeout(avisoT); avisoT = setTimeout(() => a.classList.remove("visivel"), 2600);
  };
})();
