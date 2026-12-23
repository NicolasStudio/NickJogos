// Final Pixel — cenários.
// Cada cenário é uma imagem larga (as imagens ficam como foram feitas: só são escaladas na hora de desenhar).
//   largura/altura → tamanho real da imagem
//   chao           → linha (px da imagem) onde ficam os pés dos lutadores
//   fundo(c, t, dt) → animações por trás dos lutadores; o jogo já aplicou câmera e escala,
//                     então as coordenadas aqui são em px da imagem
//   frente(c, dt)   → partículas por cima de tudo, em px da tela (pétalas, folhas, brasas...)
(function () {
  const W = 1280, H = 720;
  const acaso = (a, b) => a + Math.random() * (b - a);

  // brilho redondo (lanterna, tocha, lua...)
  function luz(c, x, y, r, a, cor) {
    if (a <= 0) return;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${cor},${a})`); g.addColorStop(1, `rgba(${cor},0)`);
    const antes = c.globalCompositeOperation;
    c.globalCompositeOperation = "lighter";           // luz soma com a imagem, não pinta por cima
    c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
    c.globalCompositeOperation = antes;
  }
  // intensidade de chama tremendo; k separa uma chama da outra
  const chama = (t, k) => .45 + Math.sin(t * 9 + k) * .08 + Math.sin(t * 23 + k * 2) * .06;
  // várias chamas de uma vez: [x, y, raio]
  function chamas(c, t, lista, cor = "255,170,60", forca = 1) {
    lista.forEach(([x, y, r], i) => luz(c, x, y, r, chama(t, i * 1.7) * forca, cor));
  }

  // água (ou lava) caindo: riscos descendo dentro de um retângulo
  function cachoeira(c, t, x, y, w, h, cor = "255,255,255", a = .28, vel = 140) {
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
    c.fillStyle = `rgba(${cor},${a})`;
    const n = Math.max(2, Math.round(w / 6)), passo = w / n;
    for (let k = 0; k < n; k++) {
      const fx = x + k * passo + 1, off = (t * vel + k * 37) % 60;
      for (let fy = y - 60 + off; fy < y + h; fy += 60) c.fillRect(fx, fy, 2, 22);
    }
    c.restore();
  }

  // reflexos que piscam numa área (água, poça)
  function brilhos(qtd, x1, x2, y1, y2, cor = "255,230,160", larg = 14) {
    const sortear = b => Object.assign(b, { x: acaso(x1, x2), y: acaso(y1, y2), w: acaso(3, larg), v: acaso(1, 3) });
    const lista = Array.from({ length: qtd }, () => sortear({ f: Math.random() * 3 }));
    return (c, dt) => {
      for (const b of lista) {
        b.f += dt * b.v * 3;
        if (b.f > Math.PI) { b.f = 0; sortear(b); }
        c.fillStyle = `rgba(${cor},${Math.max(0, Math.sin(b.f)) * .7})`;
        c.fillRect(b.x, b.y, b.w, 2);
      }
    };
  }

  // vaga-lumes / faíscas flutuando numa área
  function vagalumes(qtd, x1, x2, y1, y2, cor = "220,255,120") {
    const lista = Array.from({ length: qtd }, () => ({ x: acaso(x1, x2), y: acaso(y1, y2), f: Math.random() * 9, v: acaso(.5, 1.4) }));
    return (c, t, dt) => {
      for (const v of lista) {
        v.f += dt * v.v;
        v.x += Math.cos(v.f * 1.3) * 18 * dt; v.y += Math.sin(v.f * 1.7) * 12 * dt;
        const a = Math.max(0, Math.sin(v.f * 2.2)) * .9;
        luz(c, v.x, v.y, 9, a * .5, cor);
        c.fillStyle = `rgba(${cor},${a})`; c.fillRect(v.x - 1, v.y - 1, 3, 3);
      }
    };
  }

  // partículas que atravessam a tela (pétalas, folhas, brasas subindo)
  function particulas(qtd, nova) {
    const lista = Array.from({ length: qtd }, () => nova(true));
    return (c, dt) => {
      for (const p of lista) {
        p.f += dt * 3; p.x += (p.vx + Math.sin(p.f) * (p.ginga || 20)) * dt; p.y += p.vy * dt;
        if (p.y > H + 10 || p.y < -30 || p.x > W + 30 || p.x < -60) Object.assign(p, nova(false));
        c.fillStyle = p.c;
        c.fillRect(Math.round(p.x), Math.round(p.y), p.t * 2, p.t + (Math.sin(p.f) > 0 ? 1 : 0));
      }
    };
  }
  // pétalas caindo da esquerda para a direita
  const queda = (qtd, cores, vel = 1) => particulas(qtd, qualquerY => ({
    x: Math.random() * 1150 - 120, y: qualquerY ? Math.random() * H : -10 - Math.random() * 200,
    vx: (25 + Math.random() * 35) * vel, vy: (30 + Math.random() * 30) * vel, f: Math.random() * 6,
    t: 2 + Math.random() * 3 | 0, c: cores[Math.random() * cores.length | 0]
  }));
  // brasas subindo
  const brasas = (qtd, cores) => particulas(qtd, qualquerY => ({
    x: Math.random() * W, y: qualquerY ? Math.random() * H : H + 5 + Math.random() * 60,
    vx: acaso(-10, 10), vy: acaso(-70, -35), f: Math.random() * 6, ginga: 14,
    t: Math.random() < .7 ? 1 : 2, c: cores[Math.random() * cores.length | 0]
  }));
  // poeira bem leve no ar
  const poeira = qtd => particulas(qtd, () => ({
    x: Math.random() * W, y: acaso(0, H),
    vx: acaso(4, 14), vy: acaso(-6, 6), f: Math.random() * 6, ginga: 6, t: 1,
    c: `rgba(255,230,190,${acaso(.15, .4).toFixed(2)})`
  }));

  // pássaros cruzando o céu
  function passaros(qtd, x1, x2, y1, y2) {
    const lista = Array.from({ length: qtd }, (_, i) => ({ x: acaso(x1, x2), y: acaso(y1, y2), v: acaso(30, 55), f: i }));
    return (c, t, dt) => {
      c.fillStyle = "rgba(40,30,50,.8)";
      for (const p of lista) {
        p.x += p.v * dt;
        if (p.x > x2) { p.x = x1; p.y = acaso(y1, y2); }
        const asa = Math.sin(t * 9 + p.f) > 0 ? -2 : 1;
        c.fillRect(p.x - 4, p.y + asa, 3, 1); c.fillRect(p.x - 1, p.y, 2, 1); c.fillRect(p.x + 1, p.y + asa, 3, 1);
      }
    };
  }

  // ---------- os cenários ----------
  const DIR = "Img/ImagemFinalPixel/cenarios/";
  const C = [];

  // Porto do Sol Poente
  {
    const agua = brilhos(45, 1045, 1170, 360, 500), agua2 = brilhos(25, 250, 1900, 380, 500, "255,230,160", 8);
    C.push({
      id: "porto", nome: "Porto do Sol Poente", img: DIR + "porto.png", largura: 2172, altura: 724, chao: 658,
      fundo(c, t, dt) {
        luz(c, 1101, 283, 170, .16 + Math.sin(t * 1.3) * .05, "255,200,120");      // sol
        chamas(c, t, [[338, 318, 75], [1860, 196, 80]]);                            // lanternas
        agua(c, dt); agua2(c, dt);
        cachoeira(c, t, 1612, 192, 52, 172);
      },
      frente: queda(55, ["#e8345a", "#ff6f8a"])
    });
  }

  // Cidadela Sombria
  C.push({
    id: "cidadela", nome: "Cidadela Sombria", img: DIR + "cidadela.png", largura: 2172, altura: 724, chao: 645,
    fundo(c, t) {
      luz(c, 1180, 75, 230, .14 + Math.sin(t * .8) * .05, "255,70,70");             // lua de sangue
      chamas(c, t, [[588, 215, 95], [1782, 230, 95]], "190,90,255", 1.1);            // braseiros roxos
      chamas(c, t, [[40, 305, 34], [65, 300, 30], [255, 335, 34], [290, 350, 28], [528, 405, 34],
        [562, 425, 26], [1898, 362, 32], [2142, 245, 34], [2112, 258, 26]]);           // velas
      luz(c, 2150, 340, 70, .3 + Math.sin(t * 1.7) * .12, "200,90,255");             // cristal
      luz(c, 383, 198, 40, .35 + Math.sin(t * 2.5) * .15, "200,90,255");             // orbe da estátua
      c.save(); c.translate(1090, 552); c.scale(1, .22);                             // círculo mágico pulsando
      luz(c, 0, 0, 260, .16 + Math.sin(t * 2) * .08, "210,80,255");
      c.restore();
      cachoeira(c, t, 735, 330, 45, 110, "255,150,70", .35, 70);                      // lava descendo
      cachoeira(c, t, 1265, 292, 28, 50, "255,150,70", .35, 70);
      cachoeira(c, t, 1380, 318, 42, 132, "255,150,70", .35, 70);
      cachoeira(c, t, 1635, 368, 32, 54, "255,150,70", .35, 70);
      luz(c, 650, 680, 80, .2 + Math.sin(t * 1.4) * .1, "255,80,40");                 // rachaduras de lava
      luz(c, 1480, 675, 110, .2 + Math.sin(t * 1.4 + 2) * .1, "255,80,40");
    },
    frente: brasas(40, ["#ff7a3c", "#ff3c5a", "#c86bff", "#ffb347"])
  });

  // Selva Esquecida
  {
    const pocinha = brilhos(30, 1270, 1500, 385, 440, "220,245,255", 12);
    const luzes = vagalumes(22, 300, 1900, 180, 470);
    C.push({
      id: "selva", nome: "Selva Esquecida", img: DIR + "selva.png", largura: 2172, altura: 724, chao: 615,
      fundo(c, t, dt) {
        [[1120, 70, .07], [1260, 90, .06], [1400, 60, .05]].forEach(([x, w, a], i) => {   // feixes de sol
          c.fillStyle = `rgba(255,250,190,${a + Math.sin(t * .7 + i * 2) * .025})`;
          c.beginPath(); c.moveTo(x, 0); c.lineTo(x + w, 0); c.lineTo(x + w + 160, 420); c.lineTo(x + 120, 420); c.fill();
        });
        cachoeira(c, t, 1455, 255, 88, 120, "255,255,255", .3, 150);
        pocinha(c, dt);
        luzes(c, t, dt);
      },
      frente: queda(30, ["#4f8a2a", "#7cb342", "#c5d64a"], .8)
    });
  }

  // Salão do Trono
  C.push({
    id: "salao", nome: "Salão do Trono", img: DIR + "salao.png", largura: 2172, altura: 724, chao: 640,
    fundo(c, t) {
      chamas(c, t, [[62, 205, 95], [490, 205, 95], [1645, 210, 95], [2137, 232, 95]]);     // tochas
      chamas(c, t, [[1795, 238, 40], [2085, 245, 34]]);                                     // velas
      cachoeira(c, t, 1150, 258, 40, 115, "255,255,255", .25, 110);                        // cachoeira ao longe
    },
    frente: poeira(35)
  });

  // Bosque Encantado
  {
    const lago = brilhos(40, 1070, 1400, 405, 450, "255,225,235", 12);
    const luzes = vagalumes(26, 150, 2050, 150, 480, "255,220,140");
    C.push({
      id: "bosque", nome: "Bosque Encantado", img: DIR + "bosque.png", largura: 2172, altura: 724, chao: 620,
      fundo(c, t, dt) {
        luz(c, 1225, 40, 200, .14 + Math.sin(t * .9) * .05, "255,200,170");            // sol entre as árvores
        cachoeira(c, t, 1418, 258, 90, 140, "255,255,255", .3, 150);
        cachoeira(c, t, 1095, 340, 28, 55, "255,255,255", .25, 120);
        lago(c, dt);
        luzes(c, t, dt);
      },
      frente: queda(45, ["#ff5d8f", "#ff8fb1", "#e8345a"])
    });
  }

  // Arena do Festival
  C.push({
    id: "festival", nome: "Arena do Festival", img: DIR + "festival.png", largura: 2172, altura: 724, chao: 585,
    fundo(c, t) {
      luz(c, 950, 105, 190, .15 + Math.sin(t * 1.1) * .05, "255,190,120");            // sol
      chamas(c, t, [[66, 264, 70], [384, 174, 65], [462, 174, 65], [1248, 240, 60],
        [1500, 234, 60], [1850, 240, 60], [1915, 240, 60]]);                             // lanternas
      cachoeira(c, t, 1150, 195, 26, 85, "255,255,255", .22, 120);
      cachoeira(c, t, 1560, 130, 30, 100, "255,255,255", .22, 120);
    },
    frente: queda(50, ["#ff9ecb", "#ffc4dd", "#f06aa0"])
  });

  // Praça do Mercado
  {
    const aves = passaros(5, 750, 1500, 40, 140);
    C.push({
      id: "mercado", nome: "Praça do Mercado", img: DIR + "mercado.png", largura: 2172, altura: 724, chao: 640,
      fundo(c, t, dt) {
        chamas(c, t, [[102, 270, 70], [672, 144, 60], [1644, 144, 60], [2124, 282, 70]]);  // lanternas
        cachoeira(c, t, 1215, 195, 45, 110, "255,255,255", .25, 120);
        aves(c, t, dt);
      },
      frente: poeira(25)
    });
  }

  window.FP_CENARIOS = C;
})();
