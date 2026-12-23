// =============================================================
//  Rei de Ouro — regras do xadrez de 4 jogadores (battle royale)
// -------------------------------------------------------------
//  Cada um por si, com as regras normais do xeque: ninguém pode fazer um lance que
//  deixe o próprio rei atacado por QUALQUER adversário. Na sua vez, se você está em
//  xeque e não tem lance, é xeque-mate: você sai e todas as suas peças somem. Sem
//  lance e sem xeque (afogado), a vez passa. Como há vários jogadores, um xeque dado
//  por um pode ser aproveitado pelo próximo: quem alcança um rei pode capturá-lo, e o
//  dono sai na hora. Quem sai por tempo, desistência ou abandono também some.
//  Ganha quem sobrar. Sem roque e sem en passant; o peão anda 2 casas na saída e vira
//  dama ao chegar na 8ª fileira.
//
//  TABULEIROS (uma lista de casas com vizinhança; cada casa tem um "sentido" local)
//   • 4 jogadores: cruz 14×14 sem os cantos 3×3. Assentos: 0 embaixo, 1 esquerda,
//     2 em cima, 3 direita (ordem dos turnos).
//
//  Lance (texto): "de-para" com os números das casas, ou "-" (passar: sem lances).
// =============================================================
(function (raiz) {
  const ORTO = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  const FILEIRA = ["r", "n", "b", "q", "k", "b", "n", "r"];
  const VALOR = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

  // ---------------- tabuleiro de 4 jogadores (cruz) ----------------
  function cruz() {
    const N = 14, ok = (x, y) => x >= 0 && y >= 0 && x < N && y < N && !((x < 3 || x > 10) && (y < 3 || y > 10));
    const casas = [];
    const donoDe = (x, y) => (y > 10 ? 0 : x < 3 ? 1 : y < 3 ? 2 : x > 10 ? 3 : -1);   // -1 = centro (neutro)
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (ok(x, y)) {
      casas.push({ id: y * N + x, x, y, poly: [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]], clara: (x + y) % 2 === 1, dono: donoDe(x, y) });
    }
    const ID = (v) => v;
    function orto(id, dx, dy) {
      const x = (id % N) + dx, y = Math.floor(id / N) + dy;
      return ok(x, y) ? { id: y * N + x, m: ID } : null;
    }
    // giro de 90° (embaixo → esquerda → em cima → direita)
    const rot = ([x, y], q) => { for (let i = 0; i < q; i++) [x, y] = [N - 1 - y, x]; return [x, y]; };
    const rotV = ([x, y], q) => { for (let i = 0; i < q; i++) [x, y] = [-y, x]; return [x, y]; };
    const frente = (dono) => rotV([0, -1], dono);
    const local = (dono, id) => rot([id % N, Math.floor(id / N)], (4 - dono) % 4);   // coordenadas como se fosse o assento 0
    const ehSaida = (dono, id) => local(dono, id)[1] === 12;
    const promove = (dono, id) => local(dono, id)[1] === 6;    // 8ª fileira
    function inicio(p) {
      const lista = [];
      for (let f = 0; f < 8; f++) {
        const [x1, y1] = rot([3 + f, 13], p), [x2, y2] = rot([3 + f, 12], p);
        lista.push([y1 * N + x1, FILEIRA[f]], [y2 * N + x2, "p"]);
      }
      return lista;
    }
    const giro = (p) => -90 * p;
    const rotP = ([x, y], q) => { for (let i = 0; i < q; i++) [x, y] = [N - y, x]; return [x, y]; };
    const faixa = (p) => [rotP([3, 14.3], p), rotP([11, 14.3], p)];
    return { n: 4, casas, orto, frente, ehSaida, promove, inicio, giro, faixa, centro: [7, 7], lado: N };
  }

  const TABS = {};
  const tabuleiro = (n) => TABS[n] || (TABS[n] = cruz());

  // passo com vetor qualquer (ortogonal ou diagonal); na diagonal tenta os dois caminhos
  function passo(T, id, v) {
    if (v[0] === 0 || v[1] === 0) { const r = T.orto(id, v[0], v[1]); return r ? [{ id: r.id, v: r.m(v) }] : []; }
    const res = [];
    for (const [p1, p2] of [[[v[0], 0], [0, v[1]]], [[0, v[1]], [v[0], 0]]]) {
      const r1 = T.orto(id, p1[0], p1[1]); if (!r1) continue;
      const q = r1.m(p2), r2 = T.orto(r1.id, q[0], q[1]); if (!r2 || r2.id === id) continue;
      if (!res.some((r) => r.id === r2.id)) res.push({ id: r2.id, v: r2.m(r1.m(v)) });
    }
    return res;
  }
  // caminho de vários passos ortogonais (o cavalo); os vetores seguem o giro do tabuleiro
  function caminho(T, id, vs) {
    let atual = id, resto = vs.map((v) => v.slice());
    while (resto.length) {
      const r = T.orto(atual, resto[0][0], resto[0][1]); if (!r) return -1;
      atual = r.id; resto = resto.slice(1).map(r.m);
    }
    return atual;
  }

  // ---------------- partida ----------------
  class Partida {
    constructor(n) {
      this.n = n; this.T = tabuleiro(n);
      this.pecas = new Map();          // casa → { t, d }  (tipo, dono)
      this.vivos = Array(n).fill(true);
      this.vez = 0;
      this.ultimo = null;              // { de, para, por }
      this.nLance = 0;
      this.eventos = [];               // { lance, tipo: "cap" | "fora", ... } — para o painel de acontecimentos
      for (let p = 0; p < n; p++) for (const [c, t] of this.T.inicio(p)) this.pecas.set(c, { t, d: p });
    }
    lancesDe(p) {
      const T = this.T, res = [];
      const add = (de, para) => res.push({ de, para });
      const livre = (c) => !this.pecas.has(c);
      const inimiga = (c) => { const x = this.pecas.get(c); return x && x.d !== p; };
      for (const [de, pc] of this.pecas) {
        if (pc.d !== p) continue;
        if (pc.t === "p") {
          const f = T.frente(p, de), um = passo(T, de, f);
          for (const s of um) if (livre(s.id)) {
            add(de, s.id);
            if (T.ehSaida(p, de)) for (const s2 of passo(T, s.id, s.v)) if (livre(s2.id)) add(de, s2.id);
          }
          const lados = f[0] === 0 ? [[1, f[1]], [-1, f[1]]] : [[f[0], 1], [f[0], -1]];
          const vistos = new Set();
          for (const d of lados) for (const s of passo(T, de, d)) if (inimiga(s.id) && !vistos.has(s.id)) { vistos.add(s.id); add(de, s.id); }
        } else if (pc.t === "n") {
          const vistos = new Set();
          for (const a of ORTO) for (const b of (a[0] === 0 ? [[1, 0], [-1, 0]] : [[0, 1], [0, -1]])) {
            for (const vs of [[a, a, b], [a, b, a], [b, a, a]]) {
              const c = caminho(T, de, vs);
              if (c >= 0 && c !== de && !vistos.has(c) && (livre(c) || inimiga(c))) { vistos.add(c); add(de, c); }
            }
          }
        } else if (pc.t === "k") {
          const vistos = new Set();
          for (const d of [...ORTO, ...DIAG]) for (const s of passo(T, de, d)) if (!vistos.has(s.id) && (livre(s.id) || inimiga(s.id))) { vistos.add(s.id); add(de, s.id); }
        } else {
          const dirs = pc.t === "r" ? ORTO : pc.t === "b" ? DIAG : [...ORTO, ...DIAG];
          const vistos = new Set();
          for (const d of dirs) {
            const fila = [{ id: de, v: d }], pass = new Set();
            while (fila.length) {
              const cur = fila.pop();
              for (const s of passo(T, cur.id, cur.v)) {
                const chave = s.id + ":" + s.v; if (pass.has(chave) || s.id === de) continue; pass.add(chave);
                if (livre(s.id)) { if (!vistos.has(s.id)) { vistos.add(s.id); add(de, s.id); } fila.push(s); }
                else if (inimiga(s.id) && !vistos.has(s.id)) { vistos.add(s.id); add(de, s.id); }
              }
            }
          }
        }
      }
      return res;
    }
    // ---------- xeque ----------
    rei(p) { for (const [c, pc] of this.pecas) if (pc.d === p && pc.t === "k") return c; return -1; }
    capturasPeao(de, dono) {   // casas que o peão em "de" ataca
      const f = this.T.frente(dono, de), lados = f[0] === 0 ? [[1, f[1]], [-1, f[1]]] : [[f[0], 1], [f[0], -1]];
      const res = []; for (const d of lados) for (const s of passo(this.T, de, d)) res.push(s.id); return res;
    }
    // algum adversário vivo ataca a casa (do jogador p)? devolve o assento de quem ataca ou -1
    atacante(casa, p) { const r = this.atacantes(casa, p, false); return r.length ? r[0].d : -1; }
    // quem ataca a casa: [{ de: casa da peça, d: dono }] (todos = false para no primeiro)
    atacantes(casa, p, todos = true) {
      const res = [], achou = (de, d) => { if (!res.some((x) => x.de === de)) res.push({ de, d }); return !todos; };
      if (casa < 0) return res;
      const T = this.T, inimigo = (c) => { const pc = this.pecas.get(c); return pc && pc.d !== p && this.vivos[pc.d] ? pc : null; };
      for (const [dirs, tipos] of [[ORTO, "rq"], [DIAG, "bq"]]) for (const d of dirs) {
        const fila = [{ id: casa, v: d }], pass = new Set();
        while (fila.length) {
          const cur = fila.pop();
          for (const s of passo(T, cur.id, cur.v)) {
            const chave = s.id + ":" + s.v; if (pass.has(chave) || s.id === casa) continue; pass.add(chave);
            const pc = this.pecas.get(s.id);
            if (!pc) { fila.push(s); continue; }
            if (pc.d !== p && this.vivos[pc.d] && tipos.includes(pc.t) && achou(s.id, pc.d)) return res;
          }
        }
      }
      for (const a of ORTO) for (const b of (a[0] === 0 ? [[1, 0], [-1, 0]] : [[0, 1], [0, -1]])) for (const vs of [[a, a, b], [a, b, a], [b, a, a]]) {
        const c = caminho(T, casa, vs), pc = c >= 0 && inimigo(c); if (pc && pc.t === "n" && achou(c, pc.d)) return res;
      }
      for (const d of [...ORTO, ...DIAG]) for (const s of passo(T, casa, d)) {
        const pc = inimigo(s.id); if (!pc) continue;
        if (pc.t === "k" && achou(s.id, pc.d)) return res;
        if (pc.t === "p" && this.capturasPeao(s.id, pc.d).includes(casa) && achou(s.id, pc.d)) return res;
      }
      return res;
    }
    emXeque(p) { return this.vivos[p] && this.atacante(this.rei(p), p) >= 0; }
    // o lance deixa o próprio rei a salvo? (captura de rei tira o dono do jogo antes de conferir)
    seguro(p, l) {
      const pc = this.pecas.get(l.de), alvo = this.pecas.get(l.para);
      this.pecas.delete(l.de); this.pecas.set(l.para, pc);
      const morto = alvo && alvo.t === "k" ? alvo.d : -1;
      if (morto >= 0) this.vivos[morto] = false;
      const ok = this.atacante(pc.t === "k" ? l.para : this.rei(p), p) < 0;
      if (morto >= 0) this.vivos[morto] = true;
      this.pecas.set(l.de, pc); if (alvo) this.pecas.set(l.para, alvo); else this.pecas.delete(l.para);
      return ok;
    }
    legais(p) { return this.lancesDe(p).filter((l) => this.seguro(p, l)); }
    temLance(p) { for (const l of this.lancesDe(p)) if (this.seguro(p, l)) return true; return false; }
    // passa a vez depois de "de": xeque-mate tira o jogador; afogado passa a vez
    avancar(de) {
      let v = this.proximoVivo(de), afogados = 0;
      this.vez = v;
      while (v >= 0 && !this.fim().fim) {
        if (this.temLance(v)) return;
        const at = this.atacante(this.rei(v), v);
        if (at >= 0) { this.eliminar(v, "mate", at, this.nLance); return; }   // eliminar já passa a vez adiante
        if (++afogados >= this.restantes().length) { this.todosAfogados = true; return; }
        v = this.vez = this.proximoVivo(v);
      }
    }

    proximoVivo(p) { for (let i = 1; i <= this.n; i++) { const q = (p + i) % this.n; if (this.vivos[q]) return q; } return -1; }
    eliminar(p, motivo, por, lance) {
      if (!this.vivos[p]) return;
      this.vivos[p] = false;
      for (const [c, pc] of [...this.pecas]) if (pc.d === p) this.pecas.delete(c);
      this.eventos.push({ lance, tipo: "fora", quem: p, por, motivo });   // motivo: rei | mate | desistiu | tempo | saiu
      if (this.vez === p) this.avancar(p);
    }
    // aplica um lance de quem está na vez ("-" = passar). Devolve false se não for válido.
    //  conferir = false: confia na lista (refazer uma partida já conferida, mais rápido)
    jogar(txt, i = 0, conferir = true) {
      const p = this.vez;
      if (p < 0 || this.fim().fim) return false;
      this.nLance = i + 1;
      if (txt !== "-") {
        const [de, para] = txt.split("-").map(Number);
        const pc = this.pecas.get(de);
        if (!pc || pc.d !== p) return false;
        if (conferir && !this.legais(p).some((l) => l.de === de && l.para === para)) return false;
        const alvo = this.pecas.get(para);
        this.pecas.delete(de);
        this.pecas.set(para, { t: pc.t === "p" && this.T.promove(p, para) ? "q" : pc.t, d: p });
        this.ultimo = { de, para, por: p, capt: alvo ? alvo.t : null, vitima: alvo ? alvo.d : null };
        if (alvo) this.eventos.push({ lance: i, tipo: "cap", por: p, t: alvo.t, vitima: alvo.d });
        if (alvo && alvo.t === "k") this.eliminar(alvo.d, "rei", p, i);
      } else this.ultimo = { passou: true, por: p };
      this.avancar(p);
      return true;
    }
    restantes() { return this.vivos.map((v, i) => (v ? i : -1)).filter((i) => i >= 0); }
    // fim: sobrou um (vencedor) ou só restam reis sozinhos (empate entre eles)
    fim() {
      const r = this.restantes();
      if (r.length <= 1) return { fim: true, vencedor: r.length ? r[0] : null };
      if (this.todosAfogados) return { fim: true, vencedor: null, empate: r };
      const soReis = [...this.pecas.values()].every((pc) => pc.t === "k");
      return soReis ? { fim: true, vencedor: null, empate: r } : { fim: false };
    }
    material(p) { let s = 0; for (const pc of this.pecas.values()) if (pc.d === p) s += VALOR[pc.t]; return s; }
  }

  // refaz a partida a partir da lista de lances e das saídas (desistência, tempo, abandono)
  //  fora: { assento: { em: nº de lances quando saiu, motivo } }
  function refazer(n, lances, fora) {
    const P = new Partida(n), saidas = Object.entries(fora || {}).map(([s, f]) => ({ s: +s, em: f.em, motivo: f.motivo })).sort((a, b) => a.em - b.em);
    let j = 0;
    for (let i = 0; i <= lances.length; i++) {
      P.nLance = i;
      while (j < saidas.length && saidas[j].em <= i) { P.eliminar(saidas[j].s, saidas[j].motivo, null, i); j++; }
      if (i === lances.length || P.fim().fim) break;
      if (!P.jogar(lances[i], i, false)) break;
    }
    return P;
  }

  const XadrezMulti = { Partida, tabuleiro, refazer, passo, VALOR };
  raiz.XadrezMulti = XadrezMulti;
  if (typeof module !== "undefined") module.exports = XadrezMulti;
})(typeof self !== "undefined" ? self : typeof window !== "undefined" ? window : globalThis);
