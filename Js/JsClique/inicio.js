// =============================================================
//  Clique Selvagem — tela inicial, configurações e história de abertura
// -------------------------------------------------------------
//  Novo jogo → a Dona Ipê apresenta o vale, pergunta o nome, explica o
//  básico (foto, carta, tipos) e o jogador escolhe o primeiro Bichim.
//  O save antigo só é apagado quando a história termina.
// =============================================================
(() => {
  const CS = window.CS;
  const $ = (id) => document.getElementById(id);

  // ---------- configurações (salvas à parte do progresso) ----------
  const BICHIM_APRESENTADO = "folhuja";   // o Bichim que aparece quando a Dona Ipê fala do vale (e o único na tela inicial, para não dar spoiler)
  const CHAVE_CFG = "clique-selvagem-config";
  CS.config = { velTexto: "normal", dicasTipo: true };
  try { Object.assign(CS.config, JSON.parse(localStorage.getItem(CHAVE_CFG)) || {}); } catch (e) { /* usa o padrão */ }
  const salvarConfig = () => localStorage.setItem(CHAVE_CFG, JSON.stringify(CS.config));
  const MS_POR_LETRA = { lenta: 45, normal: 22, rapida: 9, instantanea: 0 };

  // ---------- texto aparecendo letra por letra ----------
  // devolve { ativo(), completar() }: clicar no meio da fala mostra ela inteira
  CS.digitar = function (el, texto, aoFim) {
    if (el._digitando) el._digitando.cancelar();
    const ms = MS_POR_LETRA[CS.config.velTexto] ?? 22;
    let i = 0, ativo = true, timer = null;
    const fim = () => { clearInterval(timer); el.textContent = texto; ativo = false; el._digitando = null; aoFim && aoFim(); };
    const ctrl = { ativo: () => ativo, completar: () => ativo && fim(), cancelar: () => { clearInterval(timer); ativo = false; } };
    if (!ms) { fim(); return ctrl; }
    el.textContent = ""; el._digitando = ctrl;
    timer = setInterval(() => { i++; el.textContent = texto.slice(0, i); if (i >= texto.length) fim(); }, ms);
    return ctrl;
  };

  // ---------- tela de configurações ----------
  let cfgAoFechar = null;
  function grupo(id, lista, atual, escolher) {
    const el = $(id);
    el.innerHTML = lista.map(([v, txt]) => `<button class="config-btn ${v === atual ? "ativo" : ""}" data-v="${v}">${txt}</button>`).join("");
    el.querySelectorAll("button").forEach((b, i) => (b.onclick = () => { escolher(lista[i][0]); montarConfig(); }));
  }
  function montarConfig() {
    grupo("cfgTela", [[false, "Janela"], [true, "Tela cheia"]], CS.emTelaCheia(), (v) => v !== CS.emTelaCheia() && CS.alternarTelaCheia());
    grupo("cfgTexto", [["lenta", "Lenta"], ["normal", "Normal"], ["rapida", "Rápida"], ["instantanea", "Na hora"]], CS.config.velTexto,
      (v) => { CS.config.velTexto = v; salvarConfig(); });
    grupo("cfgDicas", [[true, "Ligadas"], [false, "Desligadas"]], CS.config.dicasTipo, (v) => { CS.config.dicasTipo = v; salvarConfig(); });
    $("cfgApagar").disabled = !temSave();
  }
  // noJogo: aberta pelo menu de opções do mapa (aí não dá para apagar o progresso)
  CS.abrirConfig = function (aoFechar, noJogo = !!aoFechar) {
    cfgAoFechar = aoFechar;
    montarConfig();
    $("cfgApagar").closest(".config-item").classList.toggle("escondido", noJogo);
    $("telaConfig").classList.remove("escondido");
  };
  function fecharConfig() {
    $("telaConfig").classList.add("escondido");
    const f = cfgAoFechar; cfgAoFechar = null;
    f ? f() : CS.montarInicio();
  }
  $("cfgVoltar").onclick = fecharConfig;
  $("cfgApagar").onclick = () => {
    if (!confirm("Apagar todo o progresso? Suas cartas e vitórias serão perdidas.")) return;
    CS.novoJogo(); montarConfig(); CS.aviso("Progresso apagado.");
  };
  ["fullscreenchange", "webkitfullscreenchange"].forEach((n) => document.addEventListener(n, () => {
    if (!$("telaConfig").classList.contains("escondido")) montarConfig();
  }));

  // ---------- tela inicial ----------
  const temSave = () => CS.estado.cartas.length > 0 || !!CS.estado.pos || !!CS.estado.nome;
  CS.montarInicio = function () {
    const e = CS.estado, tem = temSave();
    $("btnContinuar").classList.toggle("escondido", !tem);
    $("continuarInfo").textContent = tem ? `${e.nome ? e.nome + " · " : ""}🃏 ${e.cartas.length}` : "";
    $("btnNovo").classList.toggle("sec", tem);
    $("btnNovo").innerHTML = tem ? '<i class="fas fa-rotate-right"></i> Novo jogo' : '<i class="fas fa-star"></i> Novo jogo';
    $("inicioDesfile").innerHTML = `<img src="${CS.arteCarta(BICHIM_APRESENTADO, 0)}" alt="" style="--i:0;${CS.estiloArte(BICHIM_APRESENTADO, 0)}">`;
  };
  $("btnContinuar").onclick = () => CS.comecarJogo();
  $("btnNovo").onclick = () => {
    if (temSave() && !confirm("Começar uma nova aventura? O progresso atual será apagado.")) return;
    iniciarHistoria();
  };
  $("btnConfig").onclick = () => { $("telaInicio").classList.add("escondido"); CS.abrirConfig(() => $("telaInicio").classList.remove("escondido"), false); };

  // ---------- retrato desenhado (mesmo boneco do mapa, ampliado) ----------
  function retrato(cores, classe = "") {
    const c = document.createElement("canvas"), z = 5;
    c.width = 44 * z; c.height = 52 * z; c.className = "historia-retrato " + classe;
    const g = c.getContext("2d"); g.scale(z, z);
    CS.desenharPessoa(g, 22, 50, 0, 0, cores);
    return c;
  }
  // sprite do personagem parado de frente; se a folha ainda não carregou, o boneco desenhado
  function retratoDe(id, cores) {
    const c = CS.retratoPersonagem(id);
    if (!c) return retrato(cores);
    c.className = "historia-retrato"; return c;
  }
  const IPE = { camisa: "#3f7d4f", cabelo: "#dcdcdc" };
  const VOCE = { camisa: "#e53935", cabelo: "#3a2414", bone: "#c62828" };
  const INICIAIS = ["fogueirinha", "garoa", "brotinho"];

  // ---------- história ----------
  const h = { passo: 0, nome: "", escolha: null, digitando: null };
  const nomeIni = () => CS.ESPECIES[h.escolha].nome;
  const PASSOS = [
    { cena: "camera", fala: "Olá! Seja bem-vindo ao Vale do Clique!" },
    { cena: "desfile", fala: "Este vale é a casa dos Bichins: criaturinhas selvagens que vivem no mato alto, nos brejos e até na encosta do vulcão." },
    { cena: "ipe", fala: "Eu sou a Dona Ipê, fotógrafa de Bichins há mais de trinta anos. Aqui ninguém prende Bichim nenhum: a gente fotografa!" },
    { cena: "voce", fala: "Mas antes de tudo… como você se chama?", nome: true },
    { cena: "ipe", fala: () => `Prazer, ${h.nome}! Vou te mostrar o básico. É rapidinho, prometo.` },
    { cena: "mira", fala: "Ande pelo mato alto até um Bichim aparecer. Leve a mira até ele, espere o foco ficar verde e clique!" },
    { cena: "carta", fala: "Cada foto vira uma carta. Fotografar de novo o mesmo Bichim dá pontos, e com pontos ele evolui." },
    { cena: "tipos", fala: "Com até 3 cartas no baralho você desafia os treinadores. Cada tipo é forte contra outros: um golpe forte tira muito mais vida!" },
    { cena: "escolha", fala: "Pra começar, escolha um Bichim para te acompanhar:", escolha: true },
    { cena: "escolhido", fala: () => `Ótima escolha! ${nomeIni()} já está no seu baralho. Agora dê uns passos por aí, ${h.nome}… tenho uma surpresa pra você!` },
  ];

  function cena(tipo) {
    const el = $("histCena"); el.className = "historia-cena c-" + tipo; el.innerHTML = "";
    el.style.animation = "none"; void el.offsetWidth; el.style.animation = "";   // reinicia a entrada
    if (tipo === "camera") el.innerHTML = '<span class="cena-camera">📸</span>';
    if (tipo === "desfile") el.innerHTML = `<img src="${CS.arteCarta(BICHIM_APRESENTADO, 0)}" alt="" style="--i:0;${CS.estiloArte(BICHIM_APRESENTADO, 0)}">`;
    if (tipo === "ipe") el.append(retratoDe("ipe", IPE));
    if (tipo === "voce") el.append(retratoDe("jogador", VOCE));
    if (tipo === "mira") el.innerHTML = `<div class="cena-visor"><img src="${CS.arteCarta("brotinho", 0)}" alt="" style="${CS.estiloArte("brotinho", 0)}"><span class="cena-mira"></span></div>`;
    if (tipo === "carta") el.innerHTML = CS.htmlCarta({ id: 0, especie: "garoa", pontos: 12, brilhante: false }, { semDesc: true });
    if (tipo === "tipos") {
      const ic = (tp) => `<span class="cena-tipo" style="--clara:${CS.TIPOS[tp].clara};--escura:${CS.TIPOS[tp].escura}">${CS.TIPOS[tp].icone}</span>`;
      el.innerHTML = `<div class="cena-ciclo">${ic("fogo")}<i>▶</i>${ic("planta")}<i>▶</i>${ic("agua")}<i>▶</i>${ic("fogo")}</div><small>cada ▶ é um golpe forte (▲)</small>`;
    }
    if (tipo === "escolha") {
      el.innerHTML = INICIAIS.map((id) => `<button class="cena-inicial" data-especie="${id}">${CS.htmlCarta({ id: 0, especie: id, pontos: 1, brilhante: false }, { semDesc: true, semXp: true })}</button>`).join("");
      el.querySelectorAll(".cena-inicial").forEach((b) => (b.onclick = () => escolher(b.dataset.especie)));
    }
    if (tipo === "escolhido") el.innerHTML = CS.htmlCarta({ id: 0, especie: h.escolha, pontos: 1, brilhante: false }, { semXp: true });
  }

  function mostrarPasso() {
    const p = PASSOS[h.passo];
    cena(p.cena);
    $("histNome").textContent = "Dona Ipê";
    $("histEntrada").classList.add("escondido");
    $("histSeguir").classList.add("escondido");
    const texto = typeof p.fala === "function" ? p.fala() : p.fala;
    h.digitando = CS.digitar($("histTexto"), texto, () => {
      if (p.nome) { $("histEntrada").classList.remove("escondido"); $("histInput").value = h.nome; $("histInput").focus(); }
      else if (!p.escolha) $("histSeguir").classList.remove("escondido");
    });
  }
  function avancar() {
    if (h.digitando && h.digitando.ativo()) return h.digitando.completar();
    const p = PASSOS[h.passo];
    if (p.nome || p.escolha) return;               // esses passos esperam o jogador
    if (h.passo === PASSOS.length - 1) return terminar();
    h.passo++; mostrarPasso();
  }
  function confirmarNome() {
    const nome = $("histInput").value.replace(/[^A-Za-zÀ-ÖØ-öø-ÿ ]/g, "").trim().replace(/\s+/g, " ");
    if (!nome) { $("histInput").classList.add("tremer"); setTimeout(() => $("histInput").classList.remove("tremer"), 400); return; }
    h.nome = nome; h.passo++; mostrarPasso();
  }
  function escolher(especie) {
    h.escolha = especie; h.passo++; mostrarPasso();
  }
  // pular: vai direto para o próximo passo que ainda precisa de resposta
  function pular() {
    const i = PASSOS.findIndex((p) => (p.nome && !h.nome) || (p.escolha && !h.escolha));
    if (i < 0) return terminar();
    if (i === h.passo) return h.digitando && h.digitando.completar();   // já está na pergunta
    h.passo = i; mostrarPasso();
  }
  function iniciarHistoria() {
    Object.assign(h, { passo: 0, nome: "", escolha: null });
    $("telaInicio").classList.add("escondido");
    $("telaHistoria").classList.remove("escondido");
    mostrarPasso();
  }
  function terminar() {
    if (h.digitando) h.digitando.cancelar();
    CS.novoJogo();
    CS.estado.nome = h.nome || "Fotógrafo";
    CS.estado.inicial = h.escolha || INICIAIS[0];
    CS.registrarFoto(CS.estado.inicial, 0.5);   // a 1ª carta já entra no baralho
    CS.salvar();
    CS.comecarJogo();
  }

  $("histCaixa").addEventListener("click", (ev) => { if (!ev.target.closest(".historia-entrada")) avancar(); });
  $("histOk").onclick = confirmarNome;
  $("histPular").onclick = pular;
  $("histInput").addEventListener("input", (ev) => {
    const el = ev.target, limpo = el.value.replace(/[^A-Za-zÀ-ÖØ-öø-ÿ ]/g, "");
    if (limpo !== el.value) el.value = limpo;
  });
  $("histInput").addEventListener("keydown", (ev) => { ev.stopPropagation(); if (ev.key === "Enter") confirmarNome(); });
  window.addEventListener("keydown", (ev) => {
    const k = ev.key.toLowerCase();
    if (!$("telaConfig").classList.contains("escondido") && k === "escape") return fecharConfig();
    if ($("telaHistoria").classList.contains("escondido") || ev.target.closest?.("input")) return;
    if ([" ", "enter", "e"].includes(k)) { ev.preventDefault(); avancar(); }
  });

  CS.montarInicio();
})();
