// =============================================================
//  Clique Selvagem — batalha de cartas (por turnos)
// -------------------------------------------------------------
//  Dano = ataque × vantagem de tipo (±10% de sorte) − metade da defesa.
//  Defender: o próximo golpe recebido cai pela metade.
//  Trocar de carta gasta o turno. Ganha quem derrubar todas as cartas do outro.
// =============================================================
(() => {
  const CS = window.CS;
  const $ = (id) => document.getElementById(id);
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  let b = null;

  // cópia para a batalha: atributos da forma atual + vida cheia ("orig" aponta para a carta salva)
  const copia = (c) => { const x = CS.completa(c); return { ...x, orig: c, vida: x.hp, defendendo: false }; };
  const ativoEu = () => b.eu[b.iEu], ativoEle = () => b.ele[b.iEle];
  const vivos = (lista) => lista.filter((c) => c.vida > 0);

  CS.multiplicadorTipo = function (atacante, alvo) {
    const ta = CS.ESPECIES[atacante.especie].tipo, tb = CS.ESPECIES[alvo.especie].tipo;
    if (CS.VANTAGEM[ta] === tb) return CS.MULT_VANTAGEM;
    if (CS.VANTAGEM[tb] === ta) return CS.MULT_DESVANTAGEM;
    return 1;
  };
  CS.calcularDano = function (atacante, alvo, sorte = Math.random()) {
    const mult = CS.multiplicadorTipo(atacante, alvo);
    let dano = Math.round(atacante.atk * mult * (0.9 + sorte * 0.2) - alvo.def * 0.5);
    dano = Math.max(3, dano);
    if (alvo.defendendo) dano = Math.ceil(dano / 2);
    return { dano, mult };
  };

  CS.iniciarBatalha = function (tid, aoFim) {
    const tr = CS.TREINADORES[tid];
    b = {
      tid, tr, aoFim, travado: false,
      eu: CS.cartasDoBaralho().map(copia), iEu: 0,
      ele: tr.cartas.map(CS.cartaInimiga).map(copia), iEle: 0,
    };
    b.lutaram = new Set([b.iEu]);
    $("batTitulo").textContent = `Batalha contra ${tr.nome}`;
    $("batResultado").classList.add("escondido");
    $("batTroca").classList.add("escondido");
    $("telaBatalha").classList.remove("escondido");
    log(`${tr.nome} jogou ${ativoEle().nome}! Sua vez.`);
    render();
  };

  function render() {
    const eu = ativoEu(), ele = ativoEle();
    $("batEu").innerHTML = CS.htmlCarta(eu, { vidaAtual: eu.vida, semDesc: true, semXp: true }) + (eu.defendendo ? '<div class="escudo">🛡️</div>' : "");
    $("batEle").innerHTML = CS.htmlCarta(ele, { vidaAtual: ele.vida, semDesc: true, semXp: true }) + (ele.defendendo ? '<div class="escudo">🛡️</div>' : "");
    const bolinhas = (lista, i) => lista.map((c, k) => `<span class="${c.vida <= 0 ? "caiu" : k === i ? "ativa" : ""}"></span>`).join("");
    $("batReservaEu").innerHTML = bolinhas(b.eu, b.iEu);
    $("batReservaEle").innerHTML = bolinhas(b.ele, b.iEle);
    // dica de tipo
    const m = CS.multiplicadorTipo(eu, ele);
    $("batDica").textContent = m > 1 ? "Você tem vantagem de tipo! 💪" : m < 1 ? "Desvantagem de tipo… talvez valha trocar." : "";
    ["batAtacar", "batDefender", "batTrocar"].forEach((id) => ($(id).disabled = b.travado));
    $("batTrocar").disabled = b.travado || vivos(b.eu).length < 2;
  }
  function log(txt) { $("batLog").textContent = txt; }

  function numeroDano(lado, dano, mult) {
    const alvo = $(lado === "eu" ? "batEu" : "batEle");
    const n = document.createElement("div");
    n.className = "dano" + (mult > 1 ? " forte" : mult < 1 ? " fraco" : "");
    n.textContent = "-" + dano;
    alvo.appendChild(n);
    alvo.classList.remove("tremer"); void alvo.offsetWidth; alvo.classList.add("tremer");
    setTimeout(() => n.remove(), 900);
  }

  async function golpe(atacante, alvo, ladoAlvo) {
    const { dano, mult } = CS.calcularDano(atacante, alvo);
    const defendeu = alvo.defendendo;
    alvo.vida = Math.max(0, alvo.vida - dano); alvo.defendendo = false;
    const nomeA = atacante.nome;
    log(`${nomeA} atacou e causou ${dano} de dano!` + (mult > 1 ? " Vantagem de tipo!" : mult < 1 ? " Pouco efetivo…" : "") + (defendeu ? " (defendido)" : ""));
    render(); numeroDano(ladoAlvo, dano, mult);
    await espera(900);
  }

  async function acao(tipo, novoIndice) {
    if (!b || b.travado) return;
    b.travado = true; $("batTroca").classList.add("escondido");
    const eu = ativoEu();
    if (tipo === "atacar") await golpe(eu, ativoEle(), "ele");
    else if (tipo === "defender") { eu.defendendo = true; log(`${eu.nome} se prepara para defender.`); render(); await espera(700); }
    else if (tipo === "trocar") { b.iEu = novoIndice; b.lutaram.add(novoIndice); log(`Você jogou ${ativoEu().nome}!`); render(); await espera(800); }

    if (ativoEle().vida <= 0) {
      log(`${ativoEle().nome} de ${b.tr.nome} caiu!`); render(); await espera(900);
      const prox = b.ele.findIndex((c) => c.vida > 0);
      if (prox < 0) return fim(true);
      b.iEle = prox; log(`${b.tr.nome} jogou ${ativoEle().nome}!`); render(); await espera(900);
    }
    await turnoDele();
  }

  async function turnoDele() {
    const ele = ativoEle(), eu = ativoEu();
    // IA simples: com pouca vida às vezes defende; senão ataca
    if (ele.vida < ele.hp * 0.35 && !ele.defendendo && Math.random() < 0.35) {
      ele.defendendo = true; log(`${ele.nome} se prepara para defender.`); render(); await espera(800);
    } else await golpe(ele, eu, "eu");

    if (eu.vida <= 0) {
      log(`Sua carta ${eu.nome} caiu!`); render(); await espera(900);
      const prox = b.eu.findIndex((c) => c.vida > 0);
      if (prox < 0) return fim(false);
      b.iEu = prox; b.lutaram.add(prox); log(`Você jogou ${ativoEu().nome}!`);
    } else log("Sua vez!");
    b.travado = false; render();
  }

  function fim(venceu) {
    b.travado = true; render();
    $("batResTitulo").textContent = venceu ? "Você venceu! 🏆" : "Você perdeu…";
    // vitória: cada carta que entrou na batalha ganha pontos (e pode evoluir)
    b.evolucoes = [];
    let premio = "";
    if (venceu) {
      const nomes = [];
      for (const i of b.lutaram) { const orig = b.eu[i].orig; b.evolucoes.push(CS.ganharPontos(orig, CS.PONTOS.vitoria)); nomes.push(b.eu[i].nome); }
      CS.salvar();
      premio = ` (+${CS.PONTOS.vitoria} pontos para ${nomes.join(", ")})`;
    }
    $("batResTexto").textContent = (venceu ? b.tr.venceu : b.tr.perdeu) + premio;
    $("batResultado").classList.remove("escondido");
    b.venceu = venceu;
  }

  $("batAtacar").onclick = () => acao("atacar");
  $("batDefender").onclick = () => acao("defender");
  $("batTrocar").onclick = () => {
    if (!b || b.travado) return;
    const p = $("batTroca");
    if (!p.classList.contains("escondido")) return p.classList.add("escondido");
    p.innerHTML = "<b>Trocar por:</b>" + b.eu.map((c, i) => (i === b.iEu || c.vida <= 0) ? "" :
      `<button class="botao mini sec" data-troca="${i}">${CS.TIPOS[c.tipo].icone} ${c.nome} (${c.vida}/${c.hp})</button>`).join("");
    p.classList.remove("escondido");
  };
  $("batTroca").addEventListener("click", (ev) => { const x = ev.target.closest("[data-troca]"); if (x) acao("trocar", +x.dataset.troca); });
  $("batContinuar").onclick = () => {
    const fimCb = b.aoFim, venceu = b.venceu, evolucoes = (b.evolucoes || []).filter(Boolean); b = null;
    $("telaBatalha").classList.add("escondido");
    fimCb && fimCb(venceu, evolucoes);
  };
  CS.batalhaAtiva = () => !!b;
})();
