// =============================================================
//  Xadrez — o computador (sempre forte: só muda o tempo que ele pensa)
// -------------------------------------------------------------
//  Busca: aprofundamento iterativo + alfa-beta (PVS), tabela de transposição,
//  lance nulo, redução de lances tardios, killers/histórico e quiescência.
//  Avaliação: material e posição (meio-jogo → final), par de bispos, torre em
//  coluna aberta, peões passados/dobrados/isolados, escudo do rei e mobilidade.
//  Usa Xadrez (motor.js). Roda no Web Worker (ia-worker.js) ou direto na página.
// =============================================================
(function (raiz) {
"use strict";
const X = raiz.Xadrez || (typeof require !== "undefined" ? require("./motor.js") : null);
const { VAZIO, P, N, B, R, Q, K, FORA, PRETO, BRANCO, F_CAP, F_PROMO, mDe, mPara, mPromo, mFlags, colDe, linDe } = X;

const MATE = 30000, INF = 32000, QUASE_MATE = MATE - 500;

// ---------------- avaliação ----------------
const VAL_MEIO = [0, 82, 337, 365, 477, 1025, 0];
const VAL_FIM = [0, 94, 281, 297, 512, 936, 0];
const VAL_ORDEM = [0, 100, 320, 330, 500, 900, 2000];   // para ordenar capturas
const FASE = [0, 0, 1, 1, 2, 4, 0];                     // 24 = todas as peças em jogo

// tabelas do ponto de vista das brancas; 1ª linha = 8ª fileira
const T = {
  peaoMeio: [
      0,  0,  0,  0,  0,  0,  0,  0,
     50, 50, 50, 50, 50, 50, 50, 50,
     10, 10, 20, 30, 30, 20, 10, 10,
      5,  5, 10, 25, 25, 10,  5,  5,
      0,  0,  0, 20, 20,  0,  0,  0,
      5, -5,-10,  0,  0,-10, -5,  5,
      5, 10, 10,-20,-20, 10, 10,  5,
      0,  0,  0,  0,  0,  0,  0,  0],
  peaoFim: [
      0,  0,  0,  0,  0,  0,  0,  0,
     80, 80, 80, 80, 80, 80, 80, 80,
     50, 50, 50, 50, 50, 50, 50, 50,
     30, 30, 30, 30, 30, 30, 30, 30,
     15, 15, 15, 15, 15, 15, 15, 15,
      5,  5,  5,  5,  5,  5,  5,  5,
      0,  0,  0,  0,  0,  0,  0,  0,
      0,  0,  0,  0,  0,  0,  0,  0],
  cavalo: [
    -50,-40,-30,-30,-30,-30,-40,-50,
    -40,-20,  0,  0,  0,  0,-20,-40,
    -30,  0, 10, 15, 15, 10,  0,-30,
    -30,  5, 15, 20, 20, 15,  5,-30,
    -30,  0, 15, 20, 20, 15,  0,-30,
    -30,  5, 10, 15, 15, 10,  5,-30,
    -40,-20,  0,  5,  5,  0,-20,-40,
    -50,-40,-30,-30,-30,-30,-40,-50],
  bispo: [
    -20,-10,-10,-10,-10,-10,-10,-20,
    -10,  0,  0,  0,  0,  0,  0,-10,
    -10,  0,  5, 10, 10,  5,  0,-10,
    -10,  5,  5, 10, 10,  5,  5,-10,
    -10,  0, 10, 10, 10, 10,  0,-10,
    -10, 10, 10, 10, 10, 10, 10,-10,
    -10,  5,  0,  0,  0,  0,  5,-10,
    -20,-10,-10,-10,-10,-10,-10,-20],
  torre: [
      0,  0,  0,  0,  0,  0,  0,  0,
      5, 10, 10, 10, 10, 10, 10,  5,
     -5,  0,  0,  0,  0,  0,  0, -5,
     -5,  0,  0,  0,  0,  0,  0, -5,
     -5,  0,  0,  0,  0,  0,  0, -5,
     -5,  0,  0,  0,  0,  0,  0, -5,
     -5,  0,  0,  0,  0,  0,  0, -5,
      0,  0,  0,  5,  5,  0,  0,  0],
  dama: [
    -20,-10,-10, -5, -5,-10,-10,-20,
    -10,  0,  0,  0,  0,  0,  0,-10,
    -10,  0,  5,  5,  5,  5,  0,-10,
     -5,  0,  5,  5,  5,  5,  0, -5,
      0,  0,  5,  5,  5,  5,  0, -5,
    -10,  5,  5,  5,  5,  5,  0,-10,
    -10,  0,  5,  0,  0,  0,  0,-10,
    -20,-10,-10, -5, -5,-10,-10,-20],
  reiMeio: [
    -30,-40,-40,-50,-50,-40,-40,-30,
    -30,-40,-40,-50,-50,-40,-40,-30,
    -30,-40,-40,-50,-50,-40,-40,-30,
    -30,-40,-40,-50,-50,-40,-40,-30,
    -20,-30,-30,-40,-40,-30,-30,-20,
    -10,-20,-20,-20,-20,-20,-20,-10,
     20, 20,  0,  0,  0,  0, 20, 20,
     20, 30, 10,  0,  0, 10, 30, 20],
  reiFim: [
    -50,-40,-30,-20,-20,-30,-40,-50,
    -30,-20,-10,  0,  0,-10,-20,-30,
    -30,-10, 20, 30, 30, 20,-10,-30,
    -30,-10, 30, 40, 40, 30,-10,-30,
    -30,-10, 30, 40, 40, 30,-10,-30,
    -30,-10, 20, 30, 30, 20,-10,-30,
    -30,-30,  0,  0,  0,  0,-30,-30,
    -50,-30,-30,-30,-30,-30,-30,-50],
};
// PST_MEIO[peça com cor][casa 10x12] e PST_FIM: já com o valor da peça
const PST_MEIO = [], PST_FIM = [];
(() => {
  const tabMeio = [null, T.peaoMeio, T.cavalo, T.bispo, T.torre, T.dama, T.reiMeio];
  const tabFim = [null, T.peaoFim, T.cavalo, T.bispo, T.torre, T.dama, T.reiFim];
  for (let p = 0; p < 16; p++) { PST_MEIO[p] = new Int16Array(120); PST_FIM[p] = new Int16Array(120); }
  for (let t = 1; t <= 6; t++) for (let l = 0; l < 8; l++) for (let c = 0; c < 8; c++) {
    const s = X.casa(c, l), iB = (7 - l) * 8 + c, iP = l * 8 + c;
    PST_MEIO[t][s] = VAL_MEIO[t] + tabMeio[t][iB]; PST_FIM[t][s] = VAL_FIM[t] + tabFim[t][iB];
    PST_MEIO[t | PRETO][s] = VAL_MEIO[t] + tabMeio[t][iP]; PST_FIM[t | PRETO][s] = VAL_FIM[t] + tabFim[t][iP];
  }
})();
const PASSADO_MEIO = [0, 5, 10, 15, 25, 45, 70, 0], PASSADO_FIM = [0, 10, 20, 35, 60, 100, 150, 0];
const MOB_MEIO = [0, 0, 4, 5, 2, 1, 0], MOB_FIM = [0, 0, 4, 5, 4, 2, 0], MOB_BASE = [0, 0, 4, 6, 7, 13, 0];
const distCentro = (s) => { const c = colDe(s), l = linDe(s); return Math.max(3 - c, c - 4) + Math.max(3 - l, l - 4); };
const distancia = (a, b) => Math.max(Math.abs(colDe(a) - colDe(b)), Math.abs(linDe(a) - linDe(b)));

const minPeaoB = new Int8Array(10), maxPeaoB = new Int8Array(10), minPeaoP = new Int8Array(10), maxPeaoP = new Int8Array(10);
const contaB = new Int8Array(10), contaP = new Int8Array(10);

// nota da posição em centipeões, do ponto de vista de quem joga
function avaliar(j) {
  const b = j.b;
  let meio = 0, fim = 0, fase = 0, bisposB = 0, bisposP = 0, pecasB = 0, pecasP = 0;
  minPeaoB.fill(9); maxPeaoB.fill(-1); minPeaoP.fill(9); maxPeaoP.fill(-1); contaB.fill(0); contaP.fill(0);
  for (let s = 21; s <= 98; s++) {
    const p = b[s]; if (p === VAZIO || p === FORA) continue;
    const t = p & 7, preta = p & PRETO;
    const sinal = preta ? -1 : 1;
    meio += sinal * PST_MEIO[p][s]; fim += sinal * PST_FIM[p][s]; fase += FASE[t];
    if (t === P) {
      const c = colDe(s) + 1, l = linDe(s);
      if (preta) { contaP[c]++; if (l < minPeaoP[c]) minPeaoP[c] = l; if (l > maxPeaoP[c]) maxPeaoP[c] = l; }
      else { contaB[c]++; if (l < minPeaoB[c]) minPeaoB[c] = l; if (l > maxPeaoB[c]) maxPeaoB[c] = l; }
    } else if (t !== K) {
      if (preta) pecasP += VAL_ORDEM[t]; else pecasB += VAL_ORDEM[t];
      if (t === B) { if (preta) bisposP++; else bisposB++; }
      // mobilidade
      let mob = 0;
      const dirs = t === N ? X.DIR_N : t === B ? X.DIR_B : t === R ? X.DIR_R : X.DIR_K;
      if (t === N) { for (let i = 0; i < 8; i++) { const q = b[s + dirs[i]]; if (q === VAZIO || (q !== FORA && (q & PRETO) !== preta)) mob++; } }
      else for (let i = 0; i < dirs.length; i++) {
        const d = dirs[i]; let a = s + d;
        while (b[a] === VAZIO) { mob++; a += d; }
        if (b[a] !== FORA && (b[a] & PRETO) !== preta) mob++;
      }
      meio += sinal * (mob - MOB_BASE[t]) * MOB_MEIO[t]; fim += sinal * (mob - MOB_BASE[t]) * MOB_FIM[t];
      // torre em coluna aberta / semiaberta (conta os peões depois, abaixo)
    }
  }
  // peões e torres (precisam das colunas de peões)
  for (let s = 21; s <= 98; s++) {
    const p = b[s]; if (p === VAZIO || p === FORA) continue;
    const t = p & 7, preta = p & PRETO, c = colDe(s) + 1, l = linDe(s), sinal = preta ? -1 : 1;
    if (t === P) {
      const meus = preta ? contaP : contaB;
      if (meus[c - 1] === 0 && meus[c + 1] === 0) { meio -= sinal * 12; fim -= sinal * 18; }   // isolado
      if (preta) {
        if (minPeaoB[c - 1] >= l && minPeaoB[c] >= l && minPeaoB[c + 1] >= l && minPeaoP[c] === l) { const r = 7 - l; meio -= PASSADO_MEIO[r]; fim -= PASSADO_FIM[r]; }
      } else if (maxPeaoP[c - 1] <= l && maxPeaoP[c] <= l && maxPeaoP[c + 1] <= l && maxPeaoB[c] === l) { meio += PASSADO_MEIO[l]; fim += PASSADO_FIM[l]; }
    } else if (t === R) {
      const meus = preta ? contaP : contaB, deles = preta ? contaB : contaP;
      if (!meus[c]) { const bonus = deles[c] ? 10 : 22; meio += sinal * bonus; fim += sinal * (bonus >> 1); }
    }
  }
  for (let c = 1; c <= 8; c++) {   // dobrados
    if (contaB[c] > 1) { meio -= 10 * (contaB[c] - 1); fim -= 20 * (contaB[c] - 1); }
    if (contaP[c] > 1) { meio += 10 * (contaP[c] - 1); fim += 20 * (contaP[c] - 1); }
  }
  if (bisposB >= 2) { meio += 30; fim += 45; }
  if (bisposP >= 2) { meio -= 30; fim -= 45; }
  // escudo de peões na frente do rei que já rocou
  const escudo = (rei, cor) => {
    const c = colDe(rei); if (c > 2 && c < 5) return 0;
    const fr = cor === BRANCO ? -10 : 10, peao = P | cor; let n = 0;
    for (const d of [-1, 0, 1]) { if (b[rei + fr + d] === peao) n += 2; else if (b[rei + 2 * fr + d] === peao) n += 1; }
    return n * 8;
  };
  meio += escudo(j.rei[0], BRANCO) - escudo(j.rei[1], PRETO);

  if (fase > 24) fase = 24;
  let nota = ((meio * fase) + (fim * (24 - fase))) / 24;
  // final ganho sem peões: empurra o rei perdedor para a borda e aproxima o rei vencedor
  const vantagem = (pecasB - pecasP) + (sumPeoes(contaB) - sumPeoes(contaP)) * 100;
  if (fase <= 8 && Math.abs(vantagem) >= 300) {
    const ganha = vantagem > 0 ? 0 : 1, perde = 1 - ganha;
    const mop = distCentro(j.rei[perde]) * 12 + (14 - distancia(j.rei[0], j.rei[1])) * 5;
    nota += ganha === 0 ? mop : -mop;
  }
  // sem peões e com pouca vantagem (ex.: só um cavalo a mais) não dá para ganhar
  if (nota > 0 && sumPeoes(contaB) === 0 && pecasB - pecasP <= 330) nota /= 8;
  if (nota < 0 && sumPeoes(contaP) === 0 && pecasP - pecasB <= 330) nota /= 8;
  nota = nota | 0;
  return (j.lado === BRANCO ? nota : -nota) + 10;   // +10: vantagem de ter a vez
}
function sumPeoes(a) { let n = 0; for (let i = 1; i <= 8; i++) n += a[i]; return n; }

// ---------------- livro de aberturas (variedade nos primeiros lances) ----------------
const LIVRO = {
  "": ["e2e4", "d2d4", "c2c4", "g1f3"],
  "e2e4": ["e7e5", "c7c5", "e7e6", "c7c6"],
  "d2d4": ["d7d5", "g8f6"],
  "c2c4": ["e7e5", "g8f6", "c7c5"],
  "g1f3": ["d7d5", "g8f6"],
  "e2e4 e7e5": ["g1f3"], "e2e4 e7e5 g1f3": ["b8c6"], "e2e4 e7e5 g1f3 b8c6": ["f1b5", "f1c4", "d2d4"],
  "e2e4 e7e5 g1f3 b8c6 f1c4": ["f8c5", "g8f6"], "e2e4 e7e5 g1f3 b8c6 f1b5": ["a7a6", "g8f6"],
  "e2e4 e7e5 g1f3 b8c6 d2d4": ["e5d4"],
  "e2e4 c7c5": ["g1f3", "b1c3"], "e2e4 c7c5 g1f3": ["d7d6", "b8c6", "e7e6"],
  "e2e4 e7e6": ["d2d4"], "e2e4 e7e6 d2d4": ["d7d5"],
  "e2e4 c7c6": ["d2d4"], "e2e4 c7c6 d2d4": ["d7d5"],
  "d2d4 d7d5": ["c2c4", "g1f3"], "d2d4 d7d5 c2c4": ["e7e6", "c7c6"],
  "d2d4 g8f6": ["c2c4", "g1f3"], "d2d4 g8f6 c2c4": ["e7e6", "g7g6"],
  "c2c4 e7e5": ["b1c3"], "c2c4 g8f6": ["b1c3", "g1f3"],
  "g1f3 d7d5": ["d2d4", "g2g3"], "g1f3 g8f6": ["c2c4", "d2d4"],
  "d2d4 d7d5 g1f3": ["g8f6"], "d2d4 g8f6 g1f3": ["d7d5", "e7e6"],
  "e2e4 c7c5 b1c3": ["b8c6"],
};

// ---------------- busca ----------------
const TT_BITS = 20, TT_TAM = 1 << TT_BITS, TT_MASCARA = TT_TAM - 1;
const ttChave = new Float64Array(TT_TAM), ttNota = new Int32Array(TT_TAM), ttLance = new Int32Array(TT_TAM);
const ttProf = new Int8Array(TT_TAM), ttTipo = new Int8Array(TT_TAM);   // tipo: 1 exato, 2 mínimo (corte), 3 máximo
const historia = new Int32Array(16 * 120);
const killers = new Int32Array(256);
const agora = () => (typeof performance !== "undefined" ? performance.now() : Date.now());

function pensar(fenInicial, lancesUci, tempoMs) {
  const j = new X.Jogo(fenInicial);
  for (const u of lancesUci) { const m = j.deUci(u); if (!m) break; j.jogar(m); }
  const legais = j.legais();
  if (!legais.length) return { lance: null };
  if (legais.length === 1) return { lance: j.uci(legais[0]), prof: 0, nota: 0, nos: 0 };
  // livro
  if (fenInicial === X.INICIAL) {
    const op = LIVRO[lancesUci.join(" ")];
    if (op) { const escolha = op[(Math.random() * op.length) | 0]; if (j.deUci(escolha)) return { lance: escolha, prof: 0, nota: 0, nos: 0, livro: true }; }
  }

  const inicio = agora();
  let nos = 0, parar = false, liberarParada = false;
  let melhorRaiz = 0, notaRaiz = 0;
  historia.fill(0); killers.fill(0);

  const tempoAcabou = () => {
    if ((++nos & 1023) === 0 && liberarParada && agora() - inicio > tempoMs) parar = true;
    return parar;
  };
  const repetiu = () => {
    const pl = j.pilha, n = pl.length, lim = Math.max(0, n - j.meio);
    for (let i = n - 2; i >= lim; i -= 2) if (pl[i].h === j.h && pl[i].l === j.l) return true;
    return false;
  };
  const temPecas = () => { for (let s = 21; s <= 98; s++) { const p = j.b[s]; if (p !== VAZIO && p !== FORA && (p & PRETO) === j.lado && (p & 7) !== P && (p & 7) !== K) return true; } return false; };

  function notaLance(m, ttM, ply) {
    if (m === ttM) return 2000000;
    const fl = mFlags(m);
    if (fl & F_CAP) { const vit = j.b[mPara(m)] & 7 || P; return 1000000 + VAL_ORDEM[vit] * 10 - VAL_ORDEM[j.b[mDe(m)] & 7]; }
    if (fl & F_PROMO) return 900000 + mPromo(m);
    if (killers[ply * 2] === m) return 800000;
    if (killers[ply * 2 + 1] === m) return 790000;
    return historia[(j.b[mDe(m)] & 15) * 120 + mPara(m)];
  }

  function quies(alfa, beta, ply) {
    if (tempoAcabou()) return 0;
    const xeque = j.emXeque();
    let melhor = -INF;
    if (!xeque) {
      melhor = avaliar(j);
      if (melhor >= beta) return melhor;
      if (melhor > alfa) alfa = melhor;
      if (ply > 60) return melhor;
    }
    const lista = j.gerar(!xeque), notas = lista.map((m) => notaLance(m, 0, 0));
    let legaisN = 0;
    for (let i = 0; i < lista.length; i++) {
      let k = i; for (let x = i + 1; x < lista.length; x++) if (notas[x] > notas[k]) k = x;
      const m = lista[k]; lista[k] = lista[i]; lista[i] = m; const t = notas[k]; notas[k] = notas[i]; notas[i] = t;
      if (!xeque && !(mFlags(m) & F_PROMO) && melhor + VAL_ORDEM[j.b[mPara(m)] & 7] + 200 < alfa) continue;   // nem capturando chega lá
      j.fazer(m);
      if (j.ilegal()) { j.desfazer(); continue; }
      legaisN++;
      const s = -quies(-beta, -alfa, ply + 1);
      j.desfazer();
      if (parar) return 0;
      if (s > melhor) melhor = s;
      if (s >= beta) return s;
      if (s > alfa) alfa = s;
    }
    if (xeque && !legaisN) return -MATE + ply;
    return melhor;
  }

  function busca(prof, alfa, beta, ply, nuloOk) {
    if (ply && (j.meio >= 100 || repetiu())) return 0;
    if (ply) {   // não adianta procurar um mate mais longo que um já achado
      alfa = Math.max(alfa, -MATE + ply); beta = Math.min(beta, MATE - ply - 1);
      if (alfa >= beta) return alfa;
    }
    const xeque = j.emXeque();
    if (xeque) prof++;
    if (prof <= 0) return quies(alfa, beta, ply);
    if (tempoAcabou()) return 0;
    const pv = beta - alfa > 1;

    const chave = j.chave(), idx = j.l & TT_MASCARA;
    let ttM = 0;
    if (ttChave[idx] === chave) {
      ttM = ttLance[idx];
      if (!pv && ply && ttProf[idx] >= prof) {
        let v = ttNota[idx]; if (v > QUASE_MATE) v -= ply; else if (v < -QUASE_MATE) v += ply;
        const tipo = ttTipo[idx];
        if (tipo === 1 || (tipo === 2 && v >= beta) || (tipo === 3 && v <= alfa)) return v;
      }
    }

    let estatica = 0;
    if (!xeque) {
      estatica = avaliar(j);
      if (!pv) {
        if (prof <= 3 && estatica - 110 * prof >= beta) return estatica;   // está tão bem que nem precisa olhar
        if (nuloOk && prof >= 3 && estatica >= beta && temPecas()) {     // passa a vez: se ainda assim estiver bem, corta
          const red = prof > 6 ? 3 : 2;
          j.fazerNulo();
          const s = -busca(prof - 1 - red, -beta, -beta + 1, ply + 1, false);
          j.desfazerNulo();
          if (parar) return 0;
          if (s >= beta) return s > QUASE_MATE ? beta : s;
        }
      }
    }

    const lista = j.gerar(), notas = new Int32Array(lista.length);
    for (let i = 0; i < lista.length; i++) notas[i] = notaLance(lista[i], ttM, ply);
    let melhor = -INF, melhorM = 0, legaisN = 0;
    const alfa0 = alfa;
    for (let i = 0; i < lista.length; i++) {
      let k = i; for (let x = i + 1; x < lista.length; x++) if (notas[x] > notas[k]) k = x;
      const m = lista[k]; lista[k] = lista[i]; lista[i] = m; const t = notas[k]; notas[k] = notas[i]; notas[i] = t;
      const fl = mFlags(m), quieto = !(fl & (F_CAP | F_PROMO));
      j.fazer(m);
      if (j.ilegal()) { j.desfazer(); continue; }
      legaisN++;
      const deuXeque = j.emXeque();
      // poda de futilidade: lance quieto perto das folhas, quando a posição está muito ruim
      if (!pv && !xeque && quieto && !deuXeque && legaisN > 1 && prof <= 2 && estatica + 140 * prof <= alfa) { j.desfazer(); continue; }
      let s;
      if (legaisN === 1) s = -busca(prof - 1, -beta, -alfa, ply + 1, true);
      else {
        let red = 0;
        if (prof >= 3 && quieto && !xeque && !deuXeque && legaisN > 3 && m !== killers[ply * 2] && m !== killers[ply * 2 + 1]) {
          red = legaisN > 10 ? 2 : 1; if (prof > 7) red++; if (red > prof - 2) red = prof - 2;
        }
        s = -busca(prof - 1 - red, -alfa - 1, -alfa, ply + 1, true);
        if (s > alfa && red) s = -busca(prof - 1, -alfa - 1, -alfa, ply + 1, true);
        if (s > alfa && s < beta) s = -busca(prof - 1, -beta, -alfa, ply + 1, true);
      }
      j.desfazer();
      if (parar) return 0;
      if (s > melhor) {
        melhor = s; melhorM = m;
        if (ply === 0) { melhorRaiz = m; notaRaiz = s; }
      }
      if (s > alfa) alfa = s;
      if (alfa >= beta) {
        if (quieto) {
          if (killers[ply * 2] !== m) { killers[ply * 2 + 1] = killers[ply * 2]; killers[ply * 2] = m; }
          const hi = (j.b[mDe(m)] & 15) * 120 + mPara(m); historia[hi] += prof * prof; if (historia[hi] > 700000) historia.fill(0);
        }
        break;
      }
    }
    if (!legaisN) return xeque ? -MATE + ply : 0;
    let guardar = melhor; if (guardar > QUASE_MATE) guardar += ply; else if (guardar < -QUASE_MATE) guardar -= ply;
    ttChave[idx] = chave; ttNota[idx] = guardar; ttLance[idx] = melhorM; ttProf[idx] = prof;
    ttTipo[idx] = melhor <= alfa0 ? 3 : melhor >= beta ? 2 : 1;
    return melhor;
  }

  let final = legais[0], notaFinal = 0, profFinal = 0;
  for (let prof = 1; prof <= 64; prof++) {
    liberarParada = prof > 1;
    melhorRaiz = 0;
    let nota;
    if (prof >= 5) {   // janela de aspiração: busca estreita em volta da nota anterior
      let d = 40, alfa = notaFinal - d, beta = notaFinal + d;
      for (;;) {
        nota = busca(prof, alfa, beta, 0, true);
        if (parar) break;
        if (nota <= alfa) { alfa -= d; d *= 2; } else if (nota >= beta) { beta += d; d *= 2; } else break;
        if (d > 600) { alfa = -INF; beta = INF; }
      }
    } else nota = busca(prof, -INF, INF, 0, true);
    if (melhorRaiz) { final = melhorRaiz; if (!parar) { notaFinal = nota; profFinal = prof; } }
    if (parar) break;
    if (Math.abs(notaFinal) > QUASE_MATE) break;               // achou mate
    if (agora() - inicio > tempoMs * 0.55) break;              // a próxima volta não daria tempo
  }
  return { lance: j.uci(final), prof: profFinal, nota: notaFinal, nos };
}

const XadrezIA = { pensar, avaliar };
raiz.XadrezIA = XadrezIA;
if (typeof module !== "undefined") module.exports = XadrezIA;
})(typeof self !== "undefined" ? self : typeof window !== "undefined" ? window : globalThis);
