// =============================================================
//  Xadrez — motor de regras (lances legais, xeque, mate, empates)
// -------------------------------------------------------------
//  Tabuleiro 10x12 ("mailbox"): as bordas são casas FORA, assim um lance que
//  sai do tabuleiro cai numa casa FORA sem precisar testar limites.
//  a8 = 21 … h8 = 28, a1 = 91 … h1 = 98.
//  Peças: 1 peão, 2 cavalo, 3 bispo, 4 torre, 5 dama, 6 rei; + 8 se for preta.
//  Lance = número: de | para<<7 | promoção<<14 | flags<<18.
//  Roda no navegador (window.Xadrez), no Web Worker (self.Xadrez) e no Node (testes).
// =============================================================
(function (raiz) {
"use strict";

const VAZIO = 0, P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6, FORA = 7, PRETO = 8, BRANCO = 0;
const INICIAL = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

const casa = (col, lin) => 21 + col + (7 - lin) * 10;          // col 0..7 = a..h, lin 0..7 = 1..8
const colDe = (s) => (s % 10) - 1;
const linDe = (s) => 9 - ((s / 10) | 0);
const nomeCasa = (s) => "abcdefgh"[colDe(s)] + (linDe(s) + 1);
const deNome = (n) => casa(n.charCodeAt(0) - 97, n.charCodeAt(1) - 49);

const DIR_N = [-21, -19, -12, -8, 8, 12, 19, 21];
const DIR_B = [-11, -9, 9, 11];
const DIR_R = [-10, -1, 1, 10];
const DIR_K = [-11, -10, -9, -1, 1, 9, 10, 11];

const F_CAP = 1, F_EP = 2, F_ROQUE = 4, F_DUPLO = 8, F_PROMO = 16;
const mv = (de, para, promo = 0, fl = 0) => de | (para << 7) | (promo << 14) | (fl << 18);
const mDe = (m) => m & 127, mPara = (m) => (m >> 7) & 127, mPromo = (m) => (m >> 14) & 15, mFlags = (m) => m >> 18;

// direitos de roque: 1 = O-O branco, 2 = O-O-O branco, 4 = O-O preto, 8 = O-O-O preto.
// Mexer (ou capturar) em e1/a1/h1/e8/a8/h8 tira o direito correspondente.
const MASCARA_ROQUE = new Uint8Array(120).fill(15);
MASCARA_ROQUE[95] = 15 & ~3; MASCARA_ROQUE[98] = 15 & ~1; MASCARA_ROQUE[91] = 15 & ~2;
MASCARA_ROQUE[25] = 15 & ~12; MASCARA_ROQUE[28] = 15 & ~4; MASCARA_ROQUE[21] = 15 & ~8;

// chaves de Zobrist (2 × 32 bits) para reconhecer posições repetidas
let semente = 0x2545f491;
const aleat = () => { semente ^= semente << 13; semente ^= semente >>> 17; semente ^= semente << 5; return semente >>> 0; };
const ZH = [], ZL = [];
for (let p = 0; p < 16; p++) { ZH[p] = new Uint32Array(120); ZL[p] = new Uint32Array(120); for (let s = 0; s < 120; s++) { ZH[p][s] = aleat(); ZL[p][s] = aleat(); } }
const ZROQ_H = new Uint32Array(16), ZROQ_L = new Uint32Array(16);
for (let i = 0; i < 16; i++) { ZROQ_H[i] = aleat(); ZROQ_L[i] = aleat(); }
const ZLADO_H = aleat(), ZLADO_L = aleat();
// a casa de en passant usa a tabela da "peça" FORA (que nunca está no tabuleiro)

class Jogo {
  constructor(fen = INICIAL) { this.carregar(fen); }

  carregar(fen) {
    const b = this.b = new Int8Array(120).fill(FORA);
    for (let l = 0; l < 8; l++) for (let c = 0; c < 8; c++) b[casa(c, l)] = VAZIO;
    const [pos, lado = "w", roq = "-", ep = "-", meio = "0", cheio = "1"] = fen.trim().split(/\s+/);
    let l = 7, c = 0;
    for (const ch of pos) {
      if (ch === "/") { l--; c = 0; }
      else if (ch >= "1" && ch <= "8") c += +ch;
      else { const t = "pnbrqk".indexOf(ch.toLowerCase()) + 1; b[casa(c, l)] = t | (ch === ch.toLowerCase() ? PRETO : 0); c++; }
    }
    this.lado = lado === "b" ? PRETO : BRANCO;
    this.roque = (roq.includes("K") ? 1 : 0) | (roq.includes("Q") ? 2 : 0) | (roq.includes("k") ? 4 : 0) | (roq.includes("q") ? 8 : 0);
    this.ep = ep !== "-" ? deNome(ep) : 0;
    this.meio = +meio || 0; this.cheio = +cheio || 1;
    this.rei = [0, 0];
    for (let s = 21; s <= 98; s++) { if (b[s] === K) this.rei[0] = s; if (b[s] === (K | PRETO)) this.rei[1] = s; }
    this.pilha = [];
    this.calcularHash();
    this.historico = [this.chave()];   // posições da partida (para a regra das 3 repetições)
  }

  calcularHash() {
    let h = 0, l = 0;
    for (let s = 21; s <= 98; s++) { const p = this.b[s]; if (p !== VAZIO && p !== FORA) { h ^= ZH[p][s]; l ^= ZL[p][s]; } }
    h ^= ZROQ_H[this.roque]; l ^= ZROQ_L[this.roque];
    if (this.ep) { h ^= ZH[FORA][this.ep]; l ^= ZL[FORA][this.ep]; }
    if (this.lado === PRETO) { h ^= ZLADO_H; l ^= ZLADO_L; }
    this.h = h >>> 0; this.l = l >>> 0;
  }
  // número único (53 bits) da posição
  chave() { return (this.h & 0x1fffff) * 4294967296 + this.l; }

  // a casa s é atacada por alguma peça da cor "por"?
  atacada(s, por) {
    const b = this.b;
    if (por === BRANCO) { if (b[s + 9] === P || b[s + 11] === P) return true; }
    else if (b[s - 9] === (P | PRETO) || b[s - 11] === (P | PRETO)) return true;
    const cav = N | por, rei = K | por, bis = B | por, tor = R | por, dam = Q | por;
    for (let i = 0; i < 8; i++) if (b[s + DIR_N[i]] === cav) return true;
    for (let i = 0; i < 8; i++) if (b[s + DIR_K[i]] === rei) return true;
    for (let i = 0; i < 4; i++) { const d = DIR_B[i]; let t = s + d; while (b[t] === VAZIO) t += d; if (b[t] === bis || b[t] === dam) return true; }
    for (let i = 0; i < 4; i++) { const d = DIR_R[i]; let t = s + d; while (b[t] === VAZIO) t += d; if (b[t] === tor || b[t] === dam) return true; }
    return false;
  }
  emXeque(cor = this.lado) { return this.atacada(this.rei[cor >> 3], cor ^ PRETO); }

  // lances "pseudo-legais" (podem deixar o próprio rei em xeque; quem chama confere)
  gerar(soCapturas = false) {
    const b = this.b, eu = this.lado, ele = eu ^ PRETO, lista = [];
    const inimiga = (q) => q !== VAZIO && q !== FORA && (q & PRETO) === ele;
    for (let s = 21; s <= 98; s++) {
      const p = b[s];
      if (p === VAZIO || p === FORA || (p & PRETO) !== eu) continue;
      const t = p & 7;
      if (t === P) {
        const fr = eu === BRANCO ? -10 : 10, linPromo = eu === BRANCO ? 7 : 0, linIni = eu === BRANCO ? 1 : 6;
        const um = s + fr;
        const promove = linDe(um) === linPromo;
        if (b[um] === VAZIO) {
          if (promove) { lista.push(mv(s, um, Q, F_PROMO)); if (!soCapturas) { lista.push(mv(s, um, N, F_PROMO), mv(s, um, R, F_PROMO), mv(s, um, B, F_PROMO)); } }
          else if (!soCapturas) {
            lista.push(mv(s, um));
            if (linDe(s) === linIni && b[um + fr] === VAZIO) lista.push(mv(s, um + fr, 0, F_DUPLO));
          }
        }
        for (const a of [um - 1, um + 1]) {
          if (inimiga(b[a])) {
            if (promove) for (const pr of [Q, N, R, B]) lista.push(mv(s, a, pr, F_CAP | F_PROMO));
            else lista.push(mv(s, a, 0, F_CAP));
          } else if (this.ep && a === this.ep) lista.push(mv(s, a, 0, F_CAP | F_EP));
        }
      } else if (t === N || t === K) {
        const dirs = t === N ? DIR_N : DIR_K;
        for (let i = 0; i < 8; i++) {
          const a = s + dirs[i], q = b[a];
          if (q === VAZIO) { if (!soCapturas) lista.push(mv(s, a)); }
          else if (inimiga(q)) lista.push(mv(s, a, 0, F_CAP));
        }
        if (t === K && !soCapturas) this.roques(s, lista);
      } else {
        const dirs = t === B ? DIR_B : t === R ? DIR_R : DIR_K;
        for (let i = 0; i < dirs.length; i++) {
          const d = dirs[i]; let a = s + d;
          while (b[a] === VAZIO) { if (!soCapturas) lista.push(mv(s, a)); a += d; }
          if (inimiga(b[a])) lista.push(mv(s, a, 0, F_CAP));
        }
      }
    }
    return lista;
  }

  roques(s, lista) {
    const b = this.b, eu = this.lado, ele = eu ^ PRETO;
    if (eu === BRANCO && s === 95) {
      if ((this.roque & 1) && b[96] === VAZIO && b[97] === VAZIO && b[98] === R &&
          !this.atacada(95, ele) && !this.atacada(96, ele) && !this.atacada(97, ele)) lista.push(mv(95, 97, 0, F_ROQUE));
      if ((this.roque & 2) && b[94] === VAZIO && b[93] === VAZIO && b[92] === VAZIO && b[91] === R &&
          !this.atacada(95, ele) && !this.atacada(94, ele) && !this.atacada(93, ele)) lista.push(mv(95, 93, 0, F_ROQUE));
    } else if (eu === PRETO && s === 25) {
      if ((this.roque & 4) && b[26] === VAZIO && b[27] === VAZIO && b[28] === (R | PRETO) &&
          !this.atacada(25, ele) && !this.atacada(26, ele) && !this.atacada(27, ele)) lista.push(mv(25, 27, 0, F_ROQUE));
      if ((this.roque & 8) && b[24] === VAZIO && b[23] === VAZIO && b[22] === VAZIO && b[21] === (R | PRETO) &&
          !this.atacada(25, ele) && !this.atacada(24, ele) && !this.atacada(23, ele)) lista.push(mv(25, 23, 0, F_ROQUE));
    }
  }

  fazer(m) {
    const b = this.b, de = mDe(m), para = mPara(m), fl = mFlags(m), p = b[de], eu = this.lado;
    let capSq = para, capt = b[para];
    if (fl & F_EP) { capSq = para + (eu === BRANCO ? 10 : -10); capt = b[capSq]; }
    this.pilha.push({ m, capt, roque: this.roque, ep: this.ep, meio: this.meio, h: this.h, l: this.l });
    let h = this.h, l = this.l;
    if (capt !== VAZIO) { h ^= ZH[capt][capSq]; l ^= ZL[capt][capSq]; b[capSq] = VAZIO; }
    h ^= ZH[p][de]; l ^= ZL[p][de];
    const nova = fl & F_PROMO ? (mPromo(m) | eu) : p;
    b[de] = VAZIO; b[para] = nova;
    h ^= ZH[nova][para]; l ^= ZL[nova][para];
    if (fl & F_ROQUE) {
      const [rd, rp] = para === 97 ? [98, 96] : para === 93 ? [91, 94] : para === 27 ? [28, 26] : [21, 24];
      const torre = b[rd]; b[rd] = VAZIO; b[rp] = torre;
      h ^= ZH[torre][rd] ^ ZH[torre][rp]; l ^= ZL[torre][rd] ^ ZL[torre][rp];
    }
    if ((p & 7) === K) this.rei[eu >> 3] = para;
    if (this.ep) { h ^= ZH[FORA][this.ep]; l ^= ZL[FORA][this.ep]; }
    this.ep = fl & F_DUPLO ? (de + para) >> 1 : 0;
    if (this.ep) { h ^= ZH[FORA][this.ep]; l ^= ZL[FORA][this.ep]; }
    h ^= ZROQ_H[this.roque]; l ^= ZROQ_L[this.roque];
    this.roque &= MASCARA_ROQUE[de] & MASCARA_ROQUE[para];
    h ^= ZROQ_H[this.roque]; l ^= ZROQ_L[this.roque];
    this.meio = (p & 7) === P || capt !== VAZIO ? 0 : this.meio + 1;
    if (eu === PRETO) this.cheio++;
    this.lado ^= PRETO; h ^= ZLADO_H; l ^= ZLADO_L;
    this.h = h >>> 0; this.l = l >>> 0;
  }

  desfazer() {
    const u = this.pilha.pop(), b = this.b, m = u.m, de = mDe(m), para = mPara(m), fl = mFlags(m);
    this.lado ^= PRETO;
    const eu = this.lado;
    const p = fl & F_PROMO ? (P | eu) : b[para];
    b[de] = p; b[para] = VAZIO;
    if (fl & F_EP) b[para + (eu === BRANCO ? 10 : -10)] = u.capt; else b[para] = u.capt;
    if (fl & F_ROQUE) {
      const [rd, rp] = para === 97 ? [98, 96] : para === 93 ? [91, 94] : para === 27 ? [28, 26] : [21, 24];
      b[rd] = b[rp]; b[rp] = VAZIO;
    }
    if ((p & 7) === K) this.rei[eu >> 3] = de;
    if (eu === PRETO) this.cheio--;
    this.roque = u.roque; this.ep = u.ep; this.meio = u.meio; this.h = u.h; this.l = u.l;
  }

  // lance nulo (só a vez passa): usado pela busca do computador
  fazerNulo() {
    this.pilha.push({ m: 0, capt: VAZIO, roque: this.roque, ep: this.ep, meio: this.meio, h: this.h, l: this.l });
    let h = this.h ^ ZLADO_H, l = this.l ^ ZLADO_L;
    if (this.ep) { h ^= ZH[FORA][this.ep]; l ^= ZL[FORA][this.ep]; this.ep = 0; }
    this.meio++; this.lado ^= PRETO; this.h = h >>> 0; this.l = l >>> 0;
  }
  desfazerNulo() { const u = this.pilha.pop(); this.lado ^= PRETO; this.ep = u.ep; this.meio = u.meio; this.h = u.h; this.l = u.l; }

  // o último lance feito deixou o rei de quem jogou em xeque?
  ilegal() { return this.atacada(this.rei[(this.lado ^ PRETO) >> 3], this.lado); }

  legais() {
    const out = [];
    for (const m of this.gerar()) { this.fazer(m); if (!this.ilegal()) out.push(m); this.desfazer(); }
    return out;
  }

  // ---------- partida (lances "de verdade", com histórico) ----------
  jogar(m) { this.fazer(m); this.historico.push(this.chave()); }
  voltar() { this.desfazer(); this.historico.pop(); }
  repeticoes() { const k = this.chave(); let n = 0; for (const x of this.historico) if (x === k) n++; return n; }

  materialInsuficiente() {
    const pecas = [];
    for (let s = 21; s <= 98; s++) { const p = this.b[s]; if (p !== VAZIO && p !== FORA && (p & 7) !== K) pecas.push([p & 7, s]); }
    if (!pecas.length) return true;
    if (pecas.length === 1 && (pecas[0][0] === N || pecas[0][0] === B)) return true;
    if (pecas.every(([t]) => t === B)) {   // só bispos, todos na mesma cor de casa
      const cor = (s) => (colDe(s) + linDe(s)) & 1;
      return pecas.every(([, s]) => cor(s) === cor(pecas[0][1]));
    }
    return false;
  }

  // { fim, motivo, vencedor (BRANCO/PRETO/null), legais }
  situacao() {
    const legais = this.legais();
    if (!legais.length) return this.emXeque()
      ? { fim: true, motivo: "xeque-mate", vencedor: this.lado ^ PRETO, legais }
      : { fim: true, motivo: "afogamento", vencedor: null, legais };
    if (this.meio >= 100) return { fim: true, motivo: "regra dos 50 lances", vencedor: null, legais };
    if (this.repeticoes() >= 3) return { fim: true, motivo: "repetição de posição", vencedor: null, legais };
    if (this.materialInsuficiente()) return { fim: true, motivo: "material insuficiente", vencedor: null, legais };
    return { fim: false, motivo: null, vencedor: null, legais };
  }

  // notação do lance (ex.: Nf3, exd5, O-O, e8=Q+)
  san(m, legais = this.legais()) {
    const b = this.b, de = mDe(m), para = mPara(m), fl = mFlags(m), p = b[de], t = p & 7;
    let s;
    if (fl & F_ROQUE) s = colDe(para) === 6 ? "O-O" : "O-O-O";
    else if (t === P) {
      s = (fl & F_CAP ? "abcdefgh"[colDe(de)] + "x" : "") + nomeCasa(para);
      if (fl & F_PROMO) s += "=" + "NBRQ"[mPromo(m) - 2];
    } else {
      s = " PNBRQK"[t];
      const amb = legais.filter((o) => o !== m && mPara(o) === para && b[mDe(o)] === p);
      if (amb.length) {
        const mesmaCol = amb.some((o) => colDe(mDe(o)) === colDe(de)), mesmaLin = amb.some((o) => linDe(mDe(o)) === linDe(de));
        s += !mesmaCol ? "abcdefgh"[colDe(de)] : !mesmaLin ? String(linDe(de) + 1) : nomeCasa(de);
      }
      if (fl & F_CAP) s += "x";
      s += nomeCasa(para);
    }
    this.fazer(m);
    if (this.emXeque()) s += this.legais().length ? "+" : "#";
    this.desfazer();
    return s;
  }

  uci(m) { return nomeCasa(mDe(m)) + nomeCasa(mPara(m)) + (mPromo(m) ? "nbrq"[mPromo(m) - 2] : ""); }
  deUci(txt) { return this.legais().find((m) => this.uci(m) === txt) || 0; }

  fen() {
    let s = "";
    for (let l = 7; l >= 0; l--) {
      let vazias = 0;
      for (let c = 0; c < 8; c++) {
        const p = this.b[casa(c, l)];
        if (p === VAZIO) { vazias++; continue; }
        if (vazias) { s += vazias; vazias = 0; }
        const ch = "pnbrqk"[(p & 7) - 1];
        s += p & PRETO ? ch : ch.toUpperCase();
      }
      if (vazias) s += vazias;
      if (l) s += "/";
    }
    const r = (this.roque & 1 ? "K" : "") + (this.roque & 2 ? "Q" : "") + (this.roque & 4 ? "k" : "") + (this.roque & 8 ? "q" : "");
    return `${s} ${this.lado === PRETO ? "b" : "w"} ${r || "-"} ${this.ep ? nomeCasa(this.ep) : "-"} ${this.meio} ${this.cheio}`;
  }

  // conta as posições a "prof" lances (testa se as regras estão certas)
  perft(prof) {
    if (prof === 0) return 1;
    let n = 0;
    for (const m of this.gerar()) { this.fazer(m); if (!this.ilegal()) n += this.perft(prof - 1); this.desfazer(); }
    return n;
  }
}

const Xadrez = {
  Jogo, INICIAL, VAZIO, P, N, B, R, Q, K, FORA, PRETO, BRANCO,
  F_CAP, F_EP, F_ROQUE, F_DUPLO, F_PROMO,
  casa, colDe, linDe, nomeCasa, deNome, mDe, mPara, mPromo, mFlags, DIR_N, DIR_B, DIR_R, DIR_K,
};
raiz.Xadrez = Xadrez;
if (typeof module !== "undefined") module.exports = Xadrez;
})(typeof self !== "undefined" ? self : typeof window !== "undefined" ? window : globalThis);
