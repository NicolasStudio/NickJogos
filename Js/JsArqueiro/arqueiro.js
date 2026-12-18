// =============================================================
//  Flecha Certeira — protótipo
// -------------------------------------------------------------
//  O arco fica fixo no canto. O jogador clica, arrasta para trás e solta:
//  a direção do arrasto é a mira e a distância é a força. A flecha voa com
//  gravidade; se cruzar uma corda, a corda é cortada e o aventureiro cai no feno.
//
//  Coordenadas "lógicas" de 960 x 540 (o canvas é escalado para a tela).
//  Física com passo fixo de 1/120 s.
// =============================================================
(() => {
  const W = 960, H = 540, CHAO = 470;
  const G = 900;                       // gravidade (px/s²)
  const ARCO_PADRAO = { x: 82, y: 402, lado: 1 };   // centro do arco; lado 1 = atira para a direita, -1 = para a esquerda
  let ARCO = ARCO_PADRAO;
  const FLECHA_LEN = 46;
  const PUXAO_MAX = 170;               // arrasto que dá força máxima
  const VEL_MIN = 380, VEL_MAX = 1250; // velocidade da flecha (fraca → forte)
  const PASSO = 1 / 120;
  const TOPO = -600;
  const VENTO_FORCA = 300;             // vento 1.0 empurra a flecha com 300 px/s²                   // paredes "até o céu" começam aqui (a flecha não passa por cima)

  // ---------- Fases ----------
  // poste: x do poste; viga: altura da viga;
  // refens: aventureiros pendurados — x da corda na viga e comprimento da corda;
  // paredes: retângulos de pedra (x, y, w, h) — com madeira: true viram tábuas;
  // enfeites: tábuas só de desenho (x1, y1 → x2, y2), sem colisão; tempo: segundos até falhar;
  // flechas: quantas tem; guia: quantos segundos da trajetória a linha pontilhada mostra;
  // vento (opcional): [mínimo, máximo] da força, de 0.1 a 1.0 — sorteada a cada tentativa, lado também sorteado;
  // rajadas (opcional): a cada quantos segundos o vento muda;
  // arco (opcional): { x, y, lado } — no alto ganha uma torre; lado -1 atira para a esquerda;
  // forcas (opcional, no lugar de poste/viga/refens): várias forcas, cada uma com poste, viga e refens;
  // ponta (opcional): quanto a viga passa do último refém (padrão 60);
  // balanco (opcional, para fases futuras): amplitude (rad) e velocidade do balanço.
  const ATE_O_CHAO = (y) => CHAO - y;
  const FASES = [
    { nome: "O primeiro resgate", poste: 820, viga: 112, tempo: 25, flechas: 5, guia: 0.32,
      refens: [{ x: 700, corda: 130 }], paredes: [] },
    { nome: "Muro baixo", poste: 840, viga: 120, tempo: 25, flechas: 5, guia: 0.28,
      refens: [{ x: 720, corda: 120 }],
      paredes: [{ x: 430, y: 330, w: 44, h: ATE_O_CHAO(330) }] },
    { nome: "Dois de uma vez", poste: 880, viga: 110, tempo: 25, flechas: 6, guia: 0.26,
      refens: [{ x: 620, corda: 110 }, { x: 770, corda: 150 }], paredes: [] },
    { nome: "Debaixo do telhado", poste: 860, viga: 150, tempo: 25, flechas: 5, guia: 0.24,
      refens: [{ x: 730, corda: 110 }],
      paredes: [{ x: -10, y: 240, w: 300, h: 18, madeira: true }, { x: 20, y: 258, w: 16, h: ATE_O_CHAO(258), madeira: true },
        { x: 470, y: 360, w: 40, h: ATE_O_CHAO(360) }],
      enfeites: [{ x1: 28, y1: 318, x2: 88, y2: 258 }] },
    { nome: "Dois muros", poste: 880, viga: 110, tempo: 25, flechas: 5, guia: 0.22,
      refens: [{ x: 760, corda: 130 }],
      paredes: [{ x: 330, y: 300, w: 40, h: ATE_O_CHAO(300) }, { x: 590, y: 220, w: 44, h: ATE_O_CHAO(220) }] },
    { nome: "Três amigos", poste: 900, viga: 100, tempo: 30, flechas: 7, guia: 0.2,
      refens: [{ x: 560, corda: 110 }, { x: 690, corda: 140 }, { x: 820, corda: 120 }],
      paredes: [{ x: 400, y: 300, w: 40, h: ATE_O_CHAO(300) }] },
    { nome: "Muro alto", poste: 860, viga: 100, tempo: 25, flechas: 5, guia: 0.24,
      refens: [{ x: 740, corda: 140 }],
      paredes: [{ x: 500, y: 190, w: 48, h: ATE_O_CHAO(190) }] },
    { nome: "A janela", poste: 860, viga: 110, tempo: 25, flechas: 5, guia: 0.2,
      refens: [{ x: 740, corda: 130 }],
      paredes: [{ x: 480, y: TOPO, w: 46, h: 190 - TOPO }, { x: 480, y: 285, w: 46, h: ATE_O_CHAO(285) }] },
    { nome: "Dupla escondida", poste: 900, viga: 100, tempo: 25, flechas: 6, guia: 0.22,
      refens: [{ x: 660, corda: 120 }, { x: 800, corda: 150 }],
      paredes: [{ x: 510, y: 170, w: 46, h: ATE_O_CHAO(170) }] },
    { nome: "A fresta", poste: 900, viga: 110, tempo: 30, flechas: 6, guia: 0.18,
      refens: [{ x: 700, corda: 120 }, { x: 830, corda: 150 }],
      paredes: [{ x: 470, y: TOPO, w: 40, h: 210 - TOPO }, { x: 470, y: 268, w: 40, h: ATE_O_CHAO(268) }] },
    // ----- 11 a 20: com vento -----
    { nome: "Primeira brisa", poste: 820, viga: 112, tempo: 25, flechas: 5, guia: 0.3, vento: [0.1, 0.3],
      refens: [{ x: 700, corda: 130 }], paredes: [] },
    { nome: "Brisa no muro", poste: 840, viga: 120, tempo: 25, flechas: 5, guia: 0.26, vento: [0.2, 0.4],
      refens: [{ x: 720, corda: 120 }],
      paredes: [{ x: 430, y: 330, w: 44, h: ATE_O_CHAO(330) }] },
    { nome: "Dupla ao vento", poste: 880, viga: 110, tempo: 25, flechas: 6, guia: 0.24, vento: [0.2, 0.5],
      refens: [{ x: 620, corda: 110 }, { x: 770, corda: 150 }], paredes: [] },
    { nome: "Vento no alpendre", poste: 860, viga: 150, tempo: 25, flechas: 5, guia: 0.22, vento: [0.3, 0.5],
      refens: [{ x: 730, corda: 110 }],
      paredes: [{ x: -10, y: 240, w: 300, h: 18, madeira: true }, { x: 20, y: 258, w: 16, h: ATE_O_CHAO(258), madeira: true },
        { x: 470, y: 360, w: 40, h: ATE_O_CHAO(360) }],
      enfeites: [{ x1: 28, y1: 318, x2: 88, y2: 258 }] },
    { nome: "Muro na ventania", poste: 860, viga: 100, tempo: 25, flechas: 5, guia: 0.22, vento: [0.3, 0.6],
      refens: [{ x: 740, corda: 140 }],
      paredes: [{ x: 500, y: 210, w: 48, h: ATE_O_CHAO(210) }] },
    { nome: "Rajadas", poste: 880, viga: 110, tempo: 30, flechas: 6, guia: 0.2, vento: [0.3, 0.7], rajadas: 10,
      refens: [{ x: 760, corda: 130 }],
      paredes: [{ x: 330, y: 300, w: 40, h: ATE_O_CHAO(300) }, { x: 590, y: 230, w: 44, h: ATE_O_CHAO(230) }] },
    { nome: "Três no vendaval", poste: 900, viga: 100, tempo: 30, flechas: 7, guia: 0.2, vento: [0.4, 0.8], rajadas: 10,
      refens: [{ x: 560, corda: 110 }, { x: 690, corda: 140 }, { x: 820, corda: 120 }],
      paredes: [{ x: 400, y: 300, w: 40, h: ATE_O_CHAO(300) }] },
    { nome: "Janela ventosa", poste: 860, viga: 110, tempo: 30, flechas: 6, guia: 0.2, vento: [0.4, 0.8], rajadas: 10,
      refens: [{ x: 740, corda: 130 }],
      paredes: [{ x: 480, y: TOPO, w: 46, h: 180 - TOPO }, { x: 480, y: 290, w: 46, h: ATE_O_CHAO(290) }] },
    { nome: "Tempestade", poste: 900, viga: 100, tempo: 30, flechas: 7, guia: 0.18, vento: [0.5, 1.0], rajadas: 10,
      refens: [{ x: 660, corda: 120 }, { x: 800, corda: 150 }],
      paredes: [{ x: 510, y: 190, w: 46, h: ATE_O_CHAO(190) }] },
    { nome: "A fresta no vendaval", poste: 900, viga: 110, tempo: 30, flechas: 7, guia: 0.18, vento: [0.5, 1.0], rajadas: 10,
      refens: [{ x: 700, corda: 120 }, { x: 830, corda: 150 }],
      paredes: [{ x: 470, y: TOPO, w: 40, h: 200 - TOPO }, { x: 470, y: 270, w: 40, h: ATE_O_CHAO(270) }] },
    // ----- 21 a 30: arco em outras posições e gente em várias alturas (com vento) -----
    { nome: "Do alto da torre", arco: { x: 110, y: 190 }, tempo: 25, flechas: 5, guia: 0.24, vento: [0.2, 0.5], ponta: 25,
      forcas: [{ poste: 860, viga: 230, refens: [{ x: 740, corda: 80 }] }],
      paredes: [{ x: 460, y: 330, w: 44, h: ATE_O_CHAO(330) }] },
    { nome: "Alto e baixo", tempo: 25, flechas: 6, guia: 0.24, vento: [0.2, 0.5], ponta: 25,
      forcas: [{ poste: 620, viga: 250, refens: [{ x: 530, corda: 70 }] }, { poste: 900, viga: 90, refens: [{ x: 800, corda: 100 }] }],
      paredes: [] },
    { nome: "Do outro lado", arco: { x: 878, y: 402, lado: -1 }, tempo: 25, flechas: 6, guia: 0.22, vento: [0.3, 0.6], ponta: 25,
      forcas: [{ poste: 100, viga: 110, refens: [{ x: 220, corda: 140 }, { x: 350, corda: 100 }] }],
      paredes: [{ x: 560, y: 300, w: 44, h: ATE_O_CHAO(300) }] },
    { nome: "Três alturas", tempo: 30, flechas: 7, guia: 0.22, vento: [0.3, 0.6], ponta: 25,
      forcas: [{ poste: 500, viga: 250, refens: [{ x: 430, corda: 70 }] }, { poste: 700, viga: 170, refens: [{ x: 630, corda: 80 }] },
        { poste: 910, viga: 85, refens: [{ x: 840, corda: 100 }] }],
      paredes: [] },
    { nome: "Torre no meio", arco: { x: 400, y: 230 }, tempo: 30, flechas: 6, guia: 0.2, vento: [0.3, 0.7], rajadas: 10, ponta: 25,
      forcas: [{ poste: 900, viga: 90, refens: [{ x: 720, corda: 90 }, { x: 830, corda: 150 }] }],
      paredes: [{ x: 560, y: 200, w: 40, h: ATE_O_CHAO(200) }] },
    { nome: "Torre da direita", arco: { x: 870, y: 230, lado: -1 }, tempo: 30, flechas: 6, guia: 0.2, vento: [0.3, 0.7], rajadas: 10, ponta: 25,
      forcas: [{ poste: 520, viga: 250, refens: [{ x: 620, corda: 70 }] }, { poste: 90, viga: 90, refens: [{ x: 200, corda: 110 }] }],
      paredes: [{ x: 370, y: 270, w: 44, h: ATE_O_CHAO(270) }] },
    { nome: "Escadaria", arco: { x: 110, y: 200 }, tempo: 35, flechas: 7, guia: 0.2, vento: [0.4, 0.8], rajadas: 10, ponta: 25,
      forcas: [{ poste: 420, viga: 250, refens: [{ x: 360, corda: 70 }] }, { poste: 640, viga: 170, refens: [{ x: 580, corda: 80 }] },
        { poste: 900, viga: 85, refens: [{ x: 830, corda: 100 }] }],
      paredes: [] },
    { nome: "Janela no alto", arco: { x: 110, y: 200 }, tempo: 30, flechas: 6, guia: 0.2, vento: [0.4, 0.8], rajadas: 10, ponta: 25,
      forcas: [{ poste: 400, viga: 250, refens: [{ x: 330, corda: 70 }] }, { poste: 900, viga: 110, refens: [{ x: 760, corda: 120 }] }],
      paredes: [{ x: 500, y: TOPO, w: 44, h: 150 - TOPO }, { x: 500, y: 250, w: 44, h: ATE_O_CHAO(250) }] },
    { nome: "Quatro amigos", arco: { x: 878, y: 300, lado: -1 }, tempo: 35, flechas: 8, guia: 0.18, vento: [0.5, 1.0], rajadas: 10, ponta: 25,
      forcas: [{ poste: 600, viga: 250, refens: [{ x: 660, corda: 70 }] }, { poste: 380, viga: 170, refens: [{ x: 440, corda: 80 }] },
        { poste: 60, viga: 85, refens: [{ x: 130, corda: 100 }, { x: 250, corda: 60 }] }],
      paredes: [] },
    { nome: "O grande resgate", arco: { x: 880, y: 250, lado: -1 }, tempo: 40, flechas: 8, guia: 0.18, vento: [0.5, 1.0], rajadas: 10, ponta: 25,
      forcas: [{ poste: 742, viga: 250, refens: [{ x: 775, corda: 70 }] }, { poste: 500, viga: 170, refens: [{ x: 570, corda: 70 }] },
        { poste: 60, viga: 90, refens: [{ x: 170, corda: 120 }, { x: 310, corda: 80 }] }],
      paredes: [{ x: 690, y: TOPO, w: 40, h: 130 - TOPO }, { x: 690, y: 225, w: 40, h: ATE_O_CHAO(225) }] },
  ];
  const CAMISAS = ["#3f9b57", "#d9643a", "#3b7dd8"];

  // ---------- Canvas ----------
  const tela = document.getElementById("tela");
  const ctx = tela.getContext("2d");
  let escala = 1;
  function ajustarTela() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const larg = tela.clientWidth || W;
    tela.width = Math.round(larg * dpr);
    tela.height = Math.round(larg * dpr * H / W);
    escala = (larg * dpr) / W;
    ctx.setTransform(escala, 0, 0, escala, 0, 0);
  }
  window.addEventListener("resize", ajustarTela);
  ajustarTela();

  const $ = (id) => document.getElementById(id);
  const melhorKey = (i) => "arqueiro-estrelas-" + i;

  // ---------- Estado ----------
  let tela_ = "menu";   // menu | jogando | fim
  let fase = null, faseIdx = 0;
  let flechas = [], mira = null;
  const nuvens = [[120, 70, 1, 8], [480, 55, 0.8, 12], [800, 85, 1.1, 16]].map(([x, y, s, v]) => ({ x, y, s, v }));
  const riscos = Array.from({ length: 14 }, () => ({ x: Math.random() * W, y: 20 + Math.random() * 330, l: 18 + Math.random() * 26, f: 0.7 + Math.random() * 0.6 }));
  const ventoAgora = () => (fase && tela_ !== "menu" ? fase.vento : 0);

  // sorteia força (múltiplo de 0.1 dentro da faixa) e lado; com "diferente de", nunca repete o anterior
  function sortearVento(faixa, diferenteDe) {
    const min = Math.round(faixa[0] * 10), max = Math.round(faixa[1] * 10);
    for (let i = 0; i < 20; i++) {
      const v = (min + Math.floor(Math.random() * (max - min + 1))) / 10 * (Math.random() < 0.5 ? -1 : 1);
      if (v !== diferenteDe) return v;
    }
    return -diferenteDe;
  }

  function iniciarFase(i) {
    faseIdx = i;
    const f = FASES[i];
    ARCO = { ...ARCO_PADRAO, ...(f.arco || {}) };
    // forcas: cada uma com sua altura; a viga vai do poste até passar do último refém
    const forcas = (f.forcas || [{ poste: f.poste, viga: f.viga, refens: f.refens }]).map((fc) => {
      const xs = fc.refens.map((r) => r.x), posteDireita = fc.poste > Math.max(...xs), ponta = f.ponta || 60;
      return { ...fc, posteDireita, ini: posteDireita ? Math.min(...xs) - ponta : fc.poste - 9, fim: posteDireita ? fc.poste + 9 : Math.max(...xs) + ponta };
    });
    fase = {
      ...f,
      balanco: f.balanco || [0, 0],
      restante: f.flechas, usadas: 0, energia: 1,
      forcas,
      refens: forcas.flatMap((fc) => fc.refens.map((r) => ({ ...r, viga: fc.viga }))).map((r, k) => ({
        ...r, k,
        cortada: false, corte: null,   // ponto (distância ao longo da corda) onde foi cortada
        queda: null,                   // { x, y, vx, vy, ang } depois de cortada
        salvo: false,
      })),
      vento: f.vento ? sortearVento(f.vento) : 0,
      proxRajada: f.rajadas || null, mudouEm: -9,
      salvo: false, falhou: null, fimEm: null, t: 0,
    };
    flechas = []; mira = null;
    tela_ = "jogando";
    $("telaInicio").classList.add("escondido");
    $("telaFim").classList.add("escondido");
    $("hud").classList.remove("escondido");
    atualizarHud();
  }

  const pendurados = () => fase.refens.filter((r) => !r.cortada);

  function atualizarHud() {
    if (!fase) return;
    const n = fase.refens.length;
    const salvos = fase.refens.filter((r) => r.salvo).length;
    $("hudFase").textContent = `Fase ${faseIdx + 1} · ${fase.nome}` + (n > 1 ? ` · 🙋 ${salvos}/${n}` : "");
    $("hudFlechas").textContent = "🏹".repeat(fase.restante) + (fase.restante ? "" : "sem flechas");
  }

  // ângulo atual do balanço (cada refém com uma fase diferente)
  const anguloCorda = (r) => fase.balanco[0] * Math.sin(fase.t * fase.balanco[1] + r.k * 1.3);
  const ancora = (r) => ({ x: r.x, y: r.viga + 8 });
  // ponto das mãos (fim da corda) com o balanço
  function maos(r) {
    const a = ancora(r), th = anguloCorda(r);
    return { x: a.x + Math.sin(th) * r.corda, y: a.y + Math.cos(th) * r.corda, th };
  }
  // partes do corpo para colisão (cabeça + tronco + pernas), já giradas pelo balanço
  function corpo(px, py, th) {
    const rot = (dx, dy) => ({ x: px + dx * Math.cos(th) + dy * Math.sin(th), y: py - dx * Math.sin(th) + dy * Math.cos(th) });
    return {
      cabeca: { c: rot(0, 18), r: 13 },
      tronco: { a: rot(0, 30), b: rot(0, 64), r: 13 },
      pernas: { a: rot(0, 64), b: rot(0, 96), r: 9 },
    };
  }

  // ---------- Geometria ----------
  function distPontoSeg(p, a, b) {
    const abx = b.x - a.x, aby = b.y - a.y, t = Math.max(0, Math.min(1, ((p.x - a.x) * abx + (p.y - a.y) * aby) / (abx * abx + aby * aby || 1)));
    return Math.hypot(p.x - (a.x + abx * t), p.y - (a.y + aby * t));
  }
  // cruzamento de dois segmentos: devolve t no segundo (0..1) ou null
  function cruza(p1, p2, q1, q2) {
    const r = { x: p2.x - p1.x, y: p2.y - p1.y }, s = { x: q2.x - q1.x, y: q2.y - q1.y };
    const den = r.x * s.y - r.y * s.x;
    if (Math.abs(den) < 1e-9) return null;
    const qp = { x: q1.x - p1.x, y: q1.y - p1.y };
    const t = (qp.x * s.y - qp.y * s.x) / den, u = (qp.x * r.y - qp.y * r.x) / den;
    return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? u : null;
  }
  const distSegSeg = (a, b, c, d) => cruza(a, b, c, d) != null ? 0
    : Math.min(distPontoSeg(a, c, d), distPontoSeg(b, c, d), distPontoSeg(c, a, b), distPontoSeg(d, a, b));

  // ---------- Mira (arrastar para trás) ----------
  function pontoDoEvento(e) {
    const r = tela.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  }
  const angRepouso = () => (ARCO.lado > 0 ? -0.35 : Math.PI + 0.35);
  function dadosMira() {
    if (!mira) return null;
    const dx = mira.ini.x - mira.atual.x, dy = mira.ini.y - mira.atual.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 12) return { forca: 0, ang: angRepouso() };
    let ang = Math.atan2(dy, dx * ARCO.lado);
    ang = Math.max(-1.45, Math.min(0.9, ang));   // não deixa mirar para trás
    return { forca: Math.min(1, dist / PUXAO_MAX), ang: ARCO.lado > 0 ? ang : Math.PI - ang };
  }
  const podeAtirar = () => tela_ === "jogando" && fase.restante > 0 && pendurados().length > 0 && !fase.falhou;
  tela.addEventListener("pointerdown", (e) => {
    if (!podeAtirar()) return;
    tela.setPointerCapture(e.pointerId);
    const p = pontoDoEvento(e);
    mira = { ini: p, atual: p };
  });
  tela.addEventListener("pointermove", (e) => { if (mira) mira.atual = pontoDoEvento(e); });
  const soltar = () => {
    if (!mira) return;
    const d = dadosMira();
    mira = null;
    if (!d || d.forca < 0.08 || !podeAtirar()) return;
    const v = VEL_MIN + (VEL_MAX - VEL_MIN) * d.forca;
    const ponta = pontaNoArco(d.ang, d.forca);
    flechas.push({ x: ponta.x, y: ponta.y, vx: Math.cos(d.ang) * v, vy: Math.sin(d.ang) * v, ang: d.ang, voando: true, presa: null });
    fase.restante--; fase.usadas++;
    atualizarHud();
  };
  tela.addEventListener("pointerup", soltar);
  tela.addEventListener("pointercancel", () => (mira = null));

  // posição da ponta da flecha encaixada no arco (recua conforme a força)
  function pontaNoArco(ang, forca) {
    const recuo = forca * 26;
    return { x: ARCO.x + Math.cos(ang) * (FLECHA_LEN - 12 - recuo), y: ARCO.y + Math.sin(ang) * (FLECHA_LEN - 12 - recuo) };
  }

  // ---------- Física ----------
  function passo(dt) {
    // nuvens e risquinhos andam com o vento
    const vento = ventoAgora();
    nuvens.forEach((n) => { n.x += dt * n.v * (1 + vento * 7); n.x = ((n.x + 100) % (W + 200) + W + 200) % (W + 200) - 100; });
    riscos.forEach((r) => { r.x += dt * vento * 520 * r.f; if (r.x > W + 40) r.x -= W + 80; if (r.x < -40) r.x += W + 80; });
    if (tela_ !== "jogando") return;
    fase.t += dt;

    // rajadas: o vento muda de tempos em tempos
    if (fase.proxRajada != null && fase.t >= fase.proxRajada && pendurados().length && !fase.falhou) {
      fase.vento = sortearVento(FASES[faseIdx].vento, fase.vento);
      fase.proxRajada += fase.rajadas;
      fase.mudouEm = fase.t;
    }

    // tempo dos aventureiros
    if (pendurados().length && !fase.falhou) {
      fase.energia = Math.max(0, fase.energia - dt / fase.tempo);
      if (fase.energia <= 0) falhar(fase.refens.length > 1
        ? "O tempo acabou! Os bandidos voltaram e levaram os aventureiros."
        : "O tempo acabou! Os bandidos voltaram e levaram o aventureiro.");
    }

    // flechas
    for (const f of flechas) {
      if (!f.voando) continue;
      f.vy += G * dt;
      f.vx += VENTO_FORCA * fase.vento * dt;
      const antes = { x: f.x, y: f.y };
      f.x += f.vx * dt; f.y += f.vy * dt;
      f.ang = Math.atan2(f.vy, f.vx);
      const depois = { x: f.x, y: f.y };

      if (!fase.falhou) {
        // cordas (a flecha corta e segue voando — dá para cortar duas de uma vez!)
        for (const r of pendurados()) {
          const a = ancora(r), m = maos(r);
          if (distSegSeg(antes, depois, a, m) < 3.5) {
            const u = cruza(antes, depois, a, m);
            const dCorte = (u == null ? 0.5 : u) * r.corda;
            cortarCorda(r, Math.max(14, Math.min(r.corda - 6, dCorte)));
          }
        }
        // aventureiros ainda pendurados
        for (const r of pendurados()) {
          const m = maos(r), c = corpo(m.x, m.y, m.th);
          const acertou = distPontoSeg(c.cabeca.c, antes, depois) < c.cabeca.r ||
            distSegSeg(antes, depois, c.tronco.a, c.tronco.b) < c.tronco.r ||
            distSegSeg(antes, depois, c.pernas.a, c.pernas.b) < c.pernas.r;
          if (acertou) {
            f.voando = false; f.presa = "pessoa"; f.ref = r; f.dx = f.x - m.x; f.dy = f.y - m.y;
            falhar("Ai! Você acertou o aventureiro. Mire na corda!");
            break;
          }
        }
        if (!f.voando) continue;
      }
      // paredes
      for (const p of fase.paredes) {
        if (f.voando && f.x > p.x && f.x < p.x + p.w && f.y > p.y && f.y < p.y + p.h) {
          f.voando = false; f.presa = "parede";
          // fica cravada na face por onde entrou
          if (antes.x <= p.x) f.x = p.x + 6;
          else if (antes.y <= p.y) f.y = p.y + 6;
          else if (antes.y >= p.y + p.h) f.y = p.y + p.h - 6;
        }
      }
      // poste e viga
      for (const fc of fase.forcas) {
        if (f.voando && ((f.x > fc.poste - 9 && f.x < fc.poste + 9 && f.y > fc.viga) ||
            (f.y > fc.viga - 8 && f.y < fc.viga + 8 && f.x > fc.ini - 10 && f.x < fc.fim + 10))) {
          f.voando = false; f.presa = "madeira";
        }
      }
      // chão e fora da tela
      if (f.voando && f.y >= CHAO) { f.y = CHAO + 4; f.voando = false; f.presa = "chao"; }
      if (f.x > W + 80 || f.x < -80 || f.y > H + 80) { f.voando = false; f.sumiu = true; }
    }
    flechas = flechas.filter((f) => !f.sumiu);

    // quedas depois do corte
    for (const r of fase.refens) {
      if (!r.queda || r.salvo) continue;
      const q = r.queda;
      q.vy += G * dt; q.x += q.vx * dt; q.y += q.vy * dt;
      q.vx *= 0.99;
      q.ang *= 0.97;
      if (q.y + 96 >= CHAO - 34) {
        q.y = CHAO - 34 - 96; q.vx = 0; q.vy = 0; r.salvo = true;
        atualizarHud();
        if (fase.refens.every((x) => x.salvo) && !fase.falhou) { fase.salvo = true; fase.fimEm = fase.t + 0.9; }
      }
    }

    // fim: sem flechas, nada voando e ainda tem gente pendurada
    if (pendurados().length && !fase.falhou && fase.restante <= 0 && !flechas.some((f) => f.voando)) {
      falhar("Acabaram as flechas! Tente de novo.");
    }
    if (fase.fimEm != null && fase.t >= fase.fimEm) mostrarFim();
  }

  function cortarCorda(r, dCorte) {
    const m = maos(r);
    r.cortada = true;
    r.corte = dCorte;
    // a velocidade do balanço vira velocidade da queda
    const w = fase.balanco[0] * fase.balanco[1] * Math.cos(fase.t * fase.balanco[1] + r.k * 1.3);
    r.queda = { x: m.x, y: m.y, vx: w * r.corda * Math.cos(m.th), vy: -w * r.corda * Math.sin(m.th), ang: m.th, sobra: r.corda - dCorte, thCorte: m.th, tCorte: fase.t };
  }

  function falhar(msg) {
    if (fase.falhou || fase.salvo) return;
    fase.falhou = msg;
    fase.fimEm = fase.t + 1.1;
  }

  function mostrarFim() {
    tela_ = "fim";
    const ok = fase.salvo, n = fase.refens.length;
    // 3 estrelas: uma flecha por pessoa; 2: uma a mais; 1: o resto
    const estrelas = ok ? (fase.usadas <= n ? 3 : fase.usadas === n + 1 ? 2 : 1) : 0;
    if (ok && estrelas > (+localStorage.getItem(melhorKey(faseIdx)) || 0)) localStorage.setItem(melhorKey(faseIdx), estrelas);
    $("fimTitulo").textContent = ok ? (n > 1 ? "Todos salvos! 🎉" : "Salvo! 🎉") : "Não foi dessa vez…";
    $("fimEstrelas").innerHTML = ok ? [1, 2, 3].map((k) => `<span class="${k <= estrelas ? "" : "apagada"}">⭐</span>`).join("") : "";
    const dica = n > 1 ? "Use só uma flecha por pessoa para ganhar 3 estrelas!" : "Acerte de primeira para ganhar 3 estrelas!";
    $("fimTexto").textContent = ok
      ? `Você usou ${fase.usadas} flecha${fase.usadas > 1 ? "s" : ""}. ${estrelas < 3 ? dica : "Tiro perfeito!"}`
      : fase.falhou;
    $("fimProxima").classList.toggle("escondido", !ok || faseIdx >= FASES.length - 1);
    $("fimDeNovo").innerHTML = ok ? '<i class="fas fa-rotate-right"></i> Jogar de novo' : '<i class="fas fa-rotate-right"></i> Tentar de novo';
    $("telaFim").classList.remove("escondido");
  }

  function irMenu() {
    tela_ = "menu"; fase = null; flechas = []; mira = null;
    $("hud").classList.add("escondido");
    $("telaFim").classList.add("escondido");
    $("telaInicio").classList.remove("escondido");
    montarMenu();
  }
  function montarMenu() {
    $("listaFases").innerHTML = FASES.map((f, i) => {
      const e = +localStorage.getItem(melhorKey(i)) || 0;
      return `<button class="fase-btn${i >= 20 ? " desafio" : f.vento ? " com-vento" : ""}" data-fase="${i}" title="${f.nome}${f.vento ? " (com vento)" : ""}"><b>${i + 1}</b><span>${"★".repeat(e)}${"☆".repeat(3 - e)}</span></button>`;
    }).join("");
  }
  $("listaFases").addEventListener("click", (e) => { const b = e.target.closest("[data-fase]"); if (b) iniciarFase(+b.dataset.fase); });
  $("btnReiniciar").onclick = () => fase && iniciarFase(faseIdx);
  $("btnMenu").onclick = irMenu;
  $("fimMenu").onclick = irMenu;
  $("fimDeNovo").onclick = () => iniciarFase(faseIdx);
  $("fimProxima").onclick = () => iniciarFase(faseIdx + 1);

  // ---------- Desenho ----------
  function desenharCenario() {
    // céu
    const ceu = ctx.createLinearGradient(0, 0, 0, CHAO);
    ceu.addColorStop(0, "#7ec8f0"); ceu.addColorStop(1, "#d8f1ff");
    ctx.fillStyle = ceu; ctx.fillRect(0, 0, W, H);
    // sol
    ctx.fillStyle = "rgba(255, 236, 150, 0.45)"; ctx.beginPath(); ctx.arc(150, 90, 58, 0, 7); ctx.fill();
    ctx.fillStyle = "#ffe27a"; ctx.beginPath(); ctx.arc(150, 90, 40, 0, 7); ctx.fill();
    // nuvens
    nuvens.forEach(({ x, y, s }) => {
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      [[0, 0, 26], [24, -10, 22], [48, 0, 24], [22, 8, 22]].forEach(([dx, dy, r]) => { ctx.beginPath(); ctx.arc(x + dx * s, y + dy * s, r * s, 0, 7); ctx.fill(); });
    });
    // risquinhos de vento (mais fortes = mais visíveis e mais compridos)
    const vento = ventoAgora();
    if (vento) {
      ctx.strokeStyle = `rgba(255,255,255,${0.25 + Math.abs(vento) * 0.45})`; ctx.lineWidth = 2; ctx.lineCap = "round";
      riscos.forEach((r) => { const l = r.l * (0.6 + Math.abs(vento)); ctx.beginPath(); ctx.moveTo(r.x, r.y); ctx.lineTo(r.x - Math.sign(vento) * l, r.y); ctx.stroke(); });
    }
    // morros
    ctx.fillStyle = "#9fd486";
    ctx.beginPath(); ctx.moveTo(0, CHAO);
    for (let x = 0; x <= W; x += 20) ctx.lineTo(x, CHAO - 70 - Math.sin(x / 140) * 30 - Math.sin(x / 57) * 10);
    ctx.lineTo(W, CHAO); ctx.fill();
    ctx.fillStyle = "#7cc063";
    ctx.beginPath(); ctx.moveTo(0, CHAO);
    for (let x = 0; x <= W; x += 20) ctx.lineTo(x, CHAO - 30 - Math.sin(x / 90 + 2) * 16);
    ctx.lineTo(W, CHAO); ctx.fill();
    // chão
    ctx.fillStyle = "#5aa845"; ctx.fillRect(0, CHAO, W, H - CHAO);
    ctx.fillStyle = "#4a9138"; ctx.fillRect(0, CHAO, W, 6);
    ctx.fillStyle = "#8b5a2b"; ctx.fillRect(0, CHAO + 22, W, H - CHAO - 22);
    ctx.fillStyle = "#7a4d24"; for (let x = 0; x < W; x += 36) ctx.fillRect(x + ((x / 36) % 2) * 12, CHAO + 34, 14, 4);
  }

  function desenharParede(p) {
    if (p.madeira) return madeira(p.x, p.y, p.w, p.h);
    const y0 = Math.max(p.y, -20), y1 = p.y + p.h;
    ctx.fillStyle = "#8d8f99"; ctx.fillRect(p.x, y0, p.w, y1 - y0);
    ctx.strokeStyle = "#6b6d76"; ctx.lineWidth = 2;
    // tijolos alinhados pela base, para a parede que desce do céu ficar igual à que sobe do chão
    for (let y = y1 - 18, linha = 0; y > y0 - 18; y -= 18, linha++) {
      ctx.beginPath(); ctx.moveTo(p.x, y + 18); ctx.lineTo(p.x + p.w, y + 18); ctx.stroke();
      const off = linha % 2 ? p.w / 2 : 0;
      ctx.beginPath(); ctx.moveTo(p.x + off + p.w / 4, Math.max(y, y0)); ctx.lineTo(p.x + off + p.w / 4, y + 18); ctx.stroke();
    }
    // acabamento: em cima (se começa na tela) e embaixo (se não chega ao chão)
    ctx.fillStyle = "#a3a5ae";
    if (p.y > 0) ctx.fillRect(p.x - 4, p.y - 8, p.w + 8, 10);
    if (y1 < CHAO - 1) ctx.fillRect(p.x - 4, y1 - 2, p.w + 8, 10);
  }

  function madeira(x, y, w, h) {
    ctx.fillStyle = "#7b4a26"; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = "rgba(0,0,0,0.18)";
    if (w > h) for (let i = x + 10; i < x + w; i += 26) ctx.fillRect(i, y + 3, 12, 2);
    else for (let i = y + 10; i < y + h; i += 30) ctx.fillRect(x + 3, i, 2, 14);
    ctx.strokeStyle = "#4a2a14"; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
  }

  function desenharFeno(fx) {
    ctx.fillStyle = "#e9b949";
    ctx.beginPath(); ctx.ellipse(fx, CHAO - 14, 60, 26, 0, Math.PI, 0); ctx.fill();
    ctx.fillRect(fx - 60, CHAO - 14, 120, 16);
    ctx.strokeStyle = "#c48f22"; ctx.lineWidth = 2;
    for (let i = -48; i <= 48; i += 12) { ctx.beginPath(); ctx.moveTo(fx + i, CHAO - 4); ctx.lineTo(fx + i * 0.8 + 4, CHAO - 30 + Math.abs(i) * 0.25); ctx.stroke(); }
  }

  function desenharEstrutura() {
    fase.refens.forEach((r) => desenharFeno(r.x));
    // poste, viga e mão-francesa
    for (const fc of fase.forcas) {
      madeira(fc.poste - 9, fc.viga - 8, 18, CHAO - fc.viga + 8);
      madeira(fc.ini, fc.viga - 9, fc.fim - fc.ini, 18);
      const l = fc.posteDireita ? -1 : 1;
      ctx.save(); ctx.translate(fc.poste + l * 34, fc.viga + 34); ctx.rotate(-l * Math.PI / 4); madeira(-34, -5, 68, 10); ctx.restore();
    }
  }

  function desenharAventureiro(px, py, th, assustado, camisa) {
    ctx.save(); ctx.translate(px, py); ctx.rotate(-th);
    ctx.lineCap = "round";
    // braços para cima segurando a corda
    ctx.strokeStyle = "#f2c08f"; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(-9, 34); ctx.lineTo(-4, 2); ctx.moveTo(9, 34); ctx.lineTo(4, 2); ctx.stroke();
    // pernas
    const mexe = assustado ? Math.sin(fase.t * 6 + px) * 3 : 0;
    ctx.strokeStyle = "#3d4f8a"; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(-5, 62); ctx.lineTo(-7 + mexe, 94); ctx.moveTo(5, 62); ctx.lineTo(7 - mexe, 94); ctx.stroke();
    ctx.fillStyle = "#4a2c18"; ctx.fillRect(-13, 92, 11, 6); ctx.fillRect(2, 92, 11, 6);
    // tronco (camisa) e cinto
    ctx.fillStyle = camisa; ctx.beginPath(); ctx.roundRect(-13, 30, 26, 36, 6); ctx.fill();
    ctx.fillStyle = "#5a3a1a"; ctx.fillRect(-13, 54, 26, 5);
    // cabeça
    ctx.fillStyle = "#f2c08f"; ctx.beginPath(); ctx.arc(0, 18, 13, 0, 7); ctx.fill();
    // chapéu de aventureiro
    ctx.fillStyle = "#8a5a2b"; ctx.beginPath(); ctx.ellipse(0, 8, 17, 4, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.roundRect(-9, -2, 18, 10, 4); ctx.fill();
    // rosto
    ctx.fillStyle = "#2b1a10";
    if (assustado) { ctx.beginPath(); ctx.arc(-4, 17, 2.2, 0, 7); ctx.arc(4, 17, 2.2, 0, 7); ctx.fill(); ctx.beginPath(); ctx.ellipse(0, 24, 3, 4, 0, 0, 7); ctx.fill(); }
    else { ctx.lineWidth = 2; ctx.strokeStyle = "#2b1a10"; ctx.beginPath(); ctx.arc(-4, 18, 2, Math.PI, 0); ctx.arc(4, 18, 2, Math.PI, 0); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 22, 4, 0.1, Math.PI - 0.1); ctx.stroke(); }
    ctx.restore();
  }

  function desenharRefem(r) {
    const a = ancora(r), camisa = CAMISAS[r.k % CAMISAS.length];
    ctx.strokeStyle = "#c9a66b"; ctx.lineWidth = 3.5; ctx.lineCap = "round";
    if (!r.cortada) {
      const m = maos(r);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(m.x, m.y); ctx.stroke();
      desenharAventureiro(m.x, m.y, m.th, true, camisa);
      // barra de tempo em cima da viga
      const bw = 80, bx = a.x - bw / 2, by = r.viga - 34;
      ctx.fillStyle = "rgba(43,26,16,0.75)"; ctx.beginPath(); ctx.roundRect(bx - 3, by - 3, bw + 6, 14, 7); ctx.fill();
      ctx.fillStyle = fase.energia > 0.5 ? "#3aa655" : fase.energia > 0.25 ? "#ffc83d" : "#d94a3a";
      ctx.beginPath(); ctx.roundRect(bx, by, bw * fase.energia, 8, 4); ctx.fill();
    } else {
      // pedaço de corda que ficou na viga (balança até parar, apontando para baixo)
      const q = r.queda;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(a.x + Math.sin(q.thCorte * Math.exp(-(fase.t - q.tCorte) * 0.3)) * r.corte * 0.2, a.y + r.corte); ctx.stroke();
      // pedaço que caiu junto, nas mãos
      ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(q.x + Math.sin(q.ang) * -Math.min(q.sobra, 40), q.y - Math.cos(q.ang) * Math.min(q.sobra, 40)); ctx.stroke();
      desenharAventureiro(q.x, q.y, q.ang, !r.salvo, camisa);
      if (r.salvo) {
        ctx.font = "28px Lilita One, sans-serif"; ctx.textAlign = "center"; ctx.fillStyle = "#fff";
        ctx.strokeStyle = "#2b1a10"; ctx.lineWidth = 5; ctx.strokeText("Valeu!", q.x, q.y - 14); ctx.fillText("Valeu!", q.x, q.y - 14);
      }
    }
  }

  function desenharFlecha(f) {
    ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.ang);
    ctx.strokeStyle = "#6b4226"; ctx.lineWidth = 3; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(-FLECHA_LEN, 0); ctx.lineTo(-4, 0); ctx.stroke();
    ctx.fillStyle = "#9aa3ad"; ctx.beginPath(); ctx.moveTo(2, 0); ctx.lineTo(-8, -5); ctx.lineTo(-8, 5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#d94a3a";
    ctx.beginPath(); ctx.moveTo(-FLECHA_LEN + 2, 0); ctx.lineTo(-FLECHA_LEN - 6, -6); ctx.lineTo(-FLECHA_LEN + 10, 0); ctx.lineTo(-FLECHA_LEN - 6, 6); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function desenharArco() {
    const d = dadosMira();
    const ang = d ? d.ang : angRepouso(), forca = d ? d.forca : 0;
    // suporte de madeira (o arco é fixo); no alto vira uma torre com plataforma
    if (ARCO.y < 370) {
      const topo = ARCO.y + 18, alt = CHAO - topo;
      madeira(ARCO.x - 30, topo + 10, 12, alt - 10); madeira(ARCO.x + 18, topo + 10, 12, alt - 10);
      // andares: travessa + uma diagonal (alternando o lado), sempre entre as duas pernas
      const andares = Math.max(1, Math.round((alt - 12) / 75)), h = (alt - 12) / andares;
      for (let k = 0; k < andares; k++) {
        const y0 = topo + 12 + k * h, y1 = y0 + h, l = k % 2 ? 1 : -1;
        const x0 = ARCO.x + l * 18, x1 = ARCO.x - l * 18;
        ctx.save(); ctx.translate(x0, y0 + 4); ctx.rotate(Math.atan2(y1 - y0 - 8, x1 - x0));
        madeira(0, -4, Math.hypot(x1 - x0, y1 - y0 - 8), 8); ctx.restore();
        if (k > 0) madeira(ARCO.x - 18, y0 - 4, 36, 8);
      }
      madeira(ARCO.x - 40, topo, 80, 12);
      madeira(ARCO.x - 6, ARCO.y + 8, 12, topo - ARCO.y - 8);
    } else madeira(ARCO.x - 8, ARCO.y + 10, 16, CHAO - ARCO.y - 10);
    ctx.fillStyle = "#5a3a1a"; ctx.beginPath(); ctx.arc(ARCO.x, ARCO.y, 9, 0, 7); ctx.fill();
    // linha de mira (pontilhada, mostra o começo da trajetória)
    if (d && forca > 0.08) {
      const v = VEL_MIN + (VEL_MAX - VEL_MIN) * forca;
      const p0 = pontaNoArco(ang, forca);
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      for (let t = 0.03; t < fase.guia; t += 0.03) {
        const x = p0.x + Math.cos(ang) * v * t, y = p0.y + Math.sin(ang) * v * t + 0.5 * G * t * t;
        ctx.globalAlpha = 1 - t / fase.guia; ctx.beginPath(); ctx.arc(x, y, 3, 0, 7); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    ctx.save(); ctx.translate(ARCO.x, ARCO.y); ctx.rotate(ang);
    // arco (curva) e corda puxada
    const puxa = 6 + forca * 26;
    ctx.strokeStyle = "#8a4f1f"; ctx.lineWidth = 6; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(-6, -44); ctx.quadraticCurveTo(26, 0, -6, 44); ctx.stroke();
    ctx.strokeStyle = "#f3e2b8"; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-6, -44); ctx.lineTo(-puxa, 0); ctx.lineTo(-6, 44); ctx.stroke();
    ctx.restore();
    // flecha encaixada
    if (podeAtirar()) {
      const p = pontaNoArco(ang, forca);
      desenharFlecha({ x: p.x, y: p.y, ang });
    }
    // medidor de força (embaixo do arco; na torre, em cima)
    if (d && forca > 0.08) {
      const medY = ARCO.y < 370 ? ARCO.y - 62 : ARCO.y + 58;
      ctx.fillStyle = "rgba(43,26,16,0.75)"; ctx.beginPath(); ctx.roundRect(ARCO.x - 40, medY, 80, 10, 5); ctx.fill();
      ctx.fillStyle = forca > 0.85 ? "#d94a3a" : "#ffc83d"; ctx.beginPath(); ctx.roundRect(ARCO.x - 40, medY, 80 * forca, 10, 5); ctx.fill();
    }
  }

  // indicador de vento: no topo, no meio da tela
  function desenharVento() {
    if (!fase.vento && !fase.rajadas) return;
    const v = fase.vento, cx = W / 2, cy = 34, lado = Math.sign(v) || 1;
    const pisca = fase.t - fase.mudouEm < 1.2 && Math.floor((fase.t - fase.mudouEm) * 6) % 2 === 0;
    ctx.fillStyle = pisca ? "rgba(217,74,58,0.9)" : "rgba(43,26,16,0.78)";
    ctx.beginPath(); ctx.roundRect(cx - 96, cy - 24, 192, 48, 24); ctx.fill();
    ctx.strokeStyle = "#c48f22"; ctx.lineWidth = 2; ctx.stroke();
    // seta: cresce com a força
    const comp = 22 + Math.abs(v) * 46, x0 = cx - 40 - lado * comp / 2, x1 = cx - 40 + lado * comp / 2;
    ctx.strokeStyle = "#fff"; ctx.fillStyle = "#fff"; ctx.lineWidth = 5; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(x0, cy); ctx.lineTo(x1 - lado * 8, cy); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x1 + lado * 4, cy); ctx.lineTo(x1 - lado * 12, cy - 10); ctx.lineTo(x1 - lado * 12, cy + 10); ctx.closePath(); ctx.fill();
    // valor
    ctx.font = "26px Lilita One, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(Math.abs(v).toFixed(1), cx + 52, cy + 1);
    ctx.font = "800 10px Nunito, sans-serif"; ctx.fillStyle = "#ffc83d"; ctx.fillText("VENTO", cx + 52, cy - 17);
    ctx.textBaseline = "alphabetic";
    // rajadas: barrinha do tempo até a próxima mudança
    if (fase.rajadas && pendurados().length && !fase.falhou) {
      const falta = Math.max(0, (fase.proxRajada - fase.t) / fase.rajadas);
      ctx.fillStyle = "rgba(43,26,16,0.78)"; ctx.beginPath(); ctx.roundRect(cx - 60, cy + 28, 120, 8, 4); ctx.fill();
      ctx.fillStyle = falta < 0.3 ? "#d94a3a" : "#8fd3ff"; ctx.beginPath(); ctx.roundRect(cx - 60, cy + 28, 120 * falta, 8, 4); ctx.fill();
    }
  }

  function desenhar() {
    desenharCenario();
    if (!fase) return;
    desenharEstrutura();
    (fase.enfeites || []).forEach((e) => {
      ctx.save(); ctx.translate(e.x1, e.y1); ctx.rotate(Math.atan2(e.y2 - e.y1, e.x2 - e.x1));
      madeira(0, -5, Math.hypot(e.x2 - e.x1, e.y2 - e.y1), 10); ctx.restore();
    });
    fase.paredes.forEach(desenharParede);
    // flechas presas nos aventureiros são desenhadas por cima deles
    flechas.filter((f) => f.presa !== "pessoa").forEach(desenharFlecha);
    fase.refens.forEach(desenharRefem);
    flechas.filter((f) => f.presa === "pessoa").forEach((f) => { const m = maos(f.ref); desenharFlecha({ ...f, x: m.x + f.dx, y: m.y + f.dy }); });
    desenharArco();
    desenharVento();
  }

  // ---------- Loop ----------
  let ultimo = null, acumulado = 0;
  function loop(t) {
    if (ultimo == null) ultimo = t;
    acumulado += Math.min(0.25, (t - ultimo) / 1000);
    ultimo = t;
    while (acumulado >= PASSO) { passo(PASSO); acumulado -= PASSO; }
    ctx.setTransform(escala, 0, 0, escala, 0, 0);
    desenhar();
    requestAnimationFrame(loop);
  }
  montarMenu();
  requestAnimationFrame(loop);
})();
