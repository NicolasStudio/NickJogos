// =============================================================
//  Clique Selvagem — batalha de cartas (por turnos)
// -------------------------------------------------------------
//  Dano = ataque × vantagem do tipo do golpe (±10% de sorte) − metade da defesa.
//  Cada tipo do Bichim é um golpe; o efeito conta os 2 tipos de quem apanha.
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

  // efeito de um golpe do tipo "golpe" em quem tem os tipos do alvo
  CS.multiplicadorTipo = function (golpe, alvo) {
    let m = 1;
    for (const t of CS.ESPECIES[alvo.especie].tipos) {
      if (CS.VANTAGEM[golpe].includes(t)) m += CS.BONUS_FRAQUEZA;
      else if (CS.VANTAGEM[t].includes(golpe)) m += CS.BONUS_RESISTENCIA;
    }
    return Math.min(2, Math.max(0.5, Math.round(m * 100) / 100));
  };
  // melhor golpe de um Bichim contra o alvo (usado pelo adversário)
  const melhorGolpe = (atacante, alvo) => atacante.tipos.reduce((a, t) => (CS.multiplicadorTipo(t, alvo) > CS.multiplicadorTipo(a, alvo) ? t : a));
  CS.calcularDano = function (atacante, alvo, golpe = atacante.tipos[0], sorte = Math.random()) {
    const mult = CS.multiplicadorTipo(golpe, alvo);
    let dano = Math.round(atacante.atk * mult * (0.9 + sorte * 0.2) - alvo.def * 0.5);
    dano = Math.max(3, dano);
    if (alvo.defendendo) dano = Math.ceil(dano / 2);
    return { dano, mult };
  };

  // opts.treinador: adversário montado na hora (ex.: Dona Ipê); opts.maxCartas: limita as suas cartas
  CS.iniciarBatalha = function (tid, aoFim, opts = {}) {
    const tr = opts.treinador;   // { nome, cartas, venceu, perdeu }, montado por quem chama
    b = {
      tid, tr, aoFim, travado: false,
      eu: CS.cartasDoBaralho().slice(0, opts.maxCartas || 99).map(copia), iEu: 0,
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
    const eu = ativoEu(), ele = ativoEle(); const dicas = CS.config.dicasTipo;
    $("batEu").innerHTML = CS.htmlCarta(eu, { vidaAtual: eu.vida, semDesc: true, semXp: true }) + (eu.defendendo ? '<div class="escudo">🛡️</div>' : "");
    $("batEle").innerHTML = CS.htmlCarta(ele, { vidaAtual: ele.vida, semDesc: true, semXp: true }) + (ele.defendendo ? '<div class="escudo">🛡️</div>' : "");
    const bolinhas = (lista, i) => lista.map((c, k) => `<span class="${c.vida <= 0 ? "caiu" : k === i ? "ativa" : ""}"></span>`).join("");
    $("batReservaEu").innerHTML = bolinhas(b.eu, b.iEu);
    $("batReservaEle").innerHTML = bolinhas(b.ele, b.iEle);
    // um botão por golpe, com a dica de efeito contra o adversário da vez
    $("batGolpes").innerHTML = eu.tipos.map((tp) => {
      const t = CS.TIPOS[tp], m = CS.multiplicadorTipo(tp, ele);
      const seta = !dicas ? "" : m >= 1.9 ? '<span class="seta forte" title="Muito forte contra ele">▲▲</span>' : m > 1 ? '<span class="seta forte" title="Forte contra ele">▲</span>' : m < 1 ? '<span class="seta fraco" title="Fraco contra ele">▼</span>' : "";
      return `<button class="botao golpe" data-golpe="${tp}" style="--tipo-clara:${t.clara};--tipo-esc:${t.escura}" ${b.travado ? "disabled" : ""}>${t.icone} ${t.golpe}${seta}</button>`;
    }).join("");
    const melhor = Math.max(...eu.tipos.map((tp) => CS.multiplicadorTipo(tp, ele)));
    $("batDica").textContent = !dicas ? "" : melhor > 1 ? "▲ = golpe forte contra ele · ▼ = golpe fraco" : melhor < 1 ? "Seus golpes são fracos contra ele… talvez valha trocar." : "";
    ["batDefender", "batTrocar"].forEach((id) => ($(id).disabled = b.travado));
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

  async function golpe(atacante, alvo, ladoAlvo, tipoGolpe) {
    const { dano, mult } = CS.calcularDano(atacante, alvo, tipoGolpe);
    const defendeu = alvo.defendendo;
    alvo.vida = Math.max(0, alvo.vida - dano); alvo.defendendo = false;
    const g = CS.TIPOS[tipoGolpe];
    log(`${atacante.nome} usou ${g.icone} ${g.golpe}: ${dano} de dano!` + (mult > 1 ? " Golpe forte!" : mult < 1 ? " Pouco efetivo…" : "") + (defendeu ? " (defendido)" : ""));
    render(); numeroDano(ladoAlvo, dano, mult);
    await espera(900);
  }

  async function acao(tipo, novoIndice, tipoGolpe) {
    if (!b || b.travado) return;
    b.travado = true; $("batTroca").classList.add("escondido");
    const eu = ativoEu();
    if (tipo === "atacar") await golpe(eu, ativoEle(), "ele", tipoGolpe);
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
    } else await golpe(ele, eu, "eu", melhorGolpe(ele, eu));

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

  $("batGolpes").addEventListener("click", (ev) => { const x = ev.target.closest("[data-golpe]"); if (x && !x.disabled) acao("atacar", null, x.dataset.golpe); });
  $("batDefender").onclick = () => acao("defender");
  $("batTrocar").onclick = () => {
    if (!b || b.travado) return;
    const p = $("batTroca");
    if (!p.classList.contains("escondido")) return p.classList.add("escondido");
    p.innerHTML = "<b>Trocar por:</b>" + b.eu.map((c, i) => (i === b.iEu || c.vida <= 0) ? "" :
      `<button class="botao mini sec" data-troca="${i}">${c.tipos.map((x) => CS.TIPOS[x].icone).join("")} ${c.nome} (${c.vida}/${c.hp})</button>`).join("");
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
