// =============================================================
//  Cidade Dorme — jogo de dedução social online (Firebase)
// -------------------------------------------------------------
//  Usa o mesmo projeto Firebase do GeoChute (Js/JsGeoChute/firebase-config.js),
//  na mesma área "rooms" — as salas deste jogo são marcadas com jogo: "cidade".
//
//  Não existe mestre humano: o navegador do host faz o papel de narrador. Ele sorteia
//  os papéis, recebe as escolhas da noite, resolve a noite e a votação e passa as fases.
//
//  rooms/{CÓDIGO}
//    jogo, host, status ("lobby" | "game"), opcoes: { tempoDia, revelar }, createdAt
//    players : { id: { name, at, pub } }    pub = chave pública (ECDH) do jogador
//    chat    : { chave: { id, t } }
//    game    : {
//      id, ordem: [ids], roster: { id: { name, pub } }, hostPub, opcoes,
//      cofre      (papéis + resumo das noites, cifrado só para o host)
//      envelopes  { id: papel cifrado para o dono (assassinos recebem os cúmplices e a chave do grupo) }
//      fase ("papeis" | "noite" | "amanhecer" | "dia" | "votacao" | "resultado" | "fim"),
//      rodada, ate (fim do tempo da fase), desde, aviso, vivos: { id: true },
//      acoes  { rN: { id: escolha da noite cifrada para o host } }   (todos escolhem algo à noite)
//      resp   { rN: { id: resposta cifrada para o jogador } }        (todos recebem uma resposta)
//      prontos{ p0 | dN: { id: true } }, votos { rN: { id: alvo | "ninguem" } },
//      mortes { id: { n, como ("noite" | "voto" | "saiu"), papel | null } },
//      secreto{ chave: { iv, ct } }  (conversa dos assassinos, cifrada com a chave do grupo)
//      final  { vencedor, papeis, noites }, log: { chave: { t, em } }
//    }
//
//  Segredo: cada jogador gera um par de chaves no navegador e publica só a pública. Todo
//  mundo faz uma escolha à noite e todo mundo recebe uma resposta, então nem o banco nem
//  quem olha a tela do outro descobre quem tem poderes. (O host, por ser o narrador, guarda
//  o envelope com os papéis no próprio navegador.)
// =============================================================
(() => {
  const SDK = "https://www.gstatic.com/firebasejs/10.12.2/";
  const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const JOGO = "cidade";
  const MIN_JOG = 4, MAX_JOG = 12;
  const SEG = { papeis: 30, noite: 90, amanhecer: 10, votacao: 60, resultado: 10 };
  const AUSENCIA = 20000;   // quem fica fora da sala por mais que isso sai da partida
  const CORES = ["#e5484d", "#f76b15", "#ffc53d", "#46a758", "#12a594", "#0090ff", "#6e56cf", "#d6409f", "#a18072", "#8e8c99", "#3e63dd", "#7ce2fe"];

  // Médico e Anjo são o mesmo papel com nomes diferentes (cada versão do jogo usa um):
  // a sala escolhe qual dos dois entra na partida.
  const PAPEIS = {
    assassino: { nome: "Assassino", nomeF: "Assassina", emoji: "🔪", art: "um assassino", artF: "uma assassina", time: "assassinos", img: "assassino",
      desc: "À noite, combine com seus cúmplices quem vai morrer. De dia, finja ser um morador inocente." },
    medico: { nome: "Médico", nomeF: "Médica", emoji: "🩺", art: "o médico", artF: "a médica", time: "cidade", img: "medico", verbo: "salvar", feito: "salvou",
      desc: "Toda noite, escolha alguém para salvar (pode ser você). Se os assassinos atacarem essa pessoa, você cuida dela e ela sobrevive. Não vale salvar a mesma pessoa duas noites seguidas." },
    anjo: { nome: "Anjo", emoji: "😇", art: "o anjo", time: "cidade", img: "anjo", verbo: "proteger", feito: "protegeu",
      desc: "Toda noite, escolha alguém para proteger (pode ser você). Se os assassinos atacarem essa pessoa, ela sobrevive. Não vale proteger a mesma pessoa duas noites seguidas." },
    detetive: { nome: "Detetive", emoji: "🕵️", art: "o detetive", artF: "a detetive", time: "cidade", img: "detetive",
      desc: "Toda noite, investigue um morador e descubra se ele é assassino. Cuidado ao contar o que sabe: os assassinos vão querer você fora do caminho." },
    cidadao: { nome: "Cidadão", nomeF: "Cidadã", emoji: "🧑", art: "um cidadão", artF: "uma cidadã", time: "cidade", img: "cidadao", imgF: "cidada",
      desc: "Você não tem poder especial. Use a conversa e o voto para descobrir os assassinos. À noite, marque quem você acha suspeito (assim ninguém percebe quem tem poderes)." },
  };
  const ehProtetor = (p) => p === "medico" || p === "anjo";
  const IMG = (nome, mini) => `Img/ImagemCidadeDorme/web/${nome}${mini ? "-mini" : ""}.webp`;
  const imgPapel = (papel, sexo, mini) => IMG(sexo === "f" && PAPEIS[papel].imgF ? PAPEIS[papel].imgF : PAPEIS[papel].img, mini);
  // baixa as imagens antes de precisar delas, para o cartão do papel aparecer na hora
  const precarregadas = new Map();
  function precarregar(src) {
    if (precarregadas.has(src)) return;
    const i = new Image();
    i.decoding = "async"; i.src = src;
    precarregadas.set(src, i);
    if (i.decode) i.decode().catch(() => {});
  }
  const nomePapel = (papel, sexo) => (sexo === "f" && PAPEIS[papel].nomeF) || PAPEIS[papel].nome;
  const qtdAssassinos = (n) => (n < 6 ? 1 : n <= 10 ? 2 : 3);
  function montarPapeis(n, protetor) {
    const l = [];
    for (let i = 0; i < qtdAssassinos(n); i++) l.push("assassino");
    l.push(protetor === "anjo" ? "anjo" : "medico", "detetive");
    while (l.length < n) l.push("cidadao");
    return l;
  }

  // ---------- Nome → cidadão ou cidadã (só para escolher o desenho do personagem) ----------
  const FEM = new Set(("beatriz isabel isabelle isabele raquel rachel mabel ester esther ines carmen ingrid miriam miriam ruth rute lais thais tais isis iris doris " +
    "dolores mercedes lourdes alice nicole denise simone yasmin yasmim jasmin jasmim kelly sueli suely nataly nathaly natali nathali emily emilly evelyn evellyn " +
    "ketlyn kethellen ellen hellen helen karen caren sharon allison alison madison jennifer jenifer lilian liliane vivian viviane marian ariel abigail rosamund " +
    "maite noemi joyce grace hope pietra sarah sara hannah ana deborah rebeca rebecca ruby lizzy liz any dany gabi nath bel babi cris mari dani " +
    "luz flor ayumi yumi sakura mei aiko hanna").split(" "));
  const MASC = new Set(("luca lucca joshua nicola alexis dennis francis louis otis chris elias jonas lucas matheus mateus jesus marcos carlos thomas tomas denis luis luiz enzo davi levi ravi " +
    "luigi noah noa jose josue andre jorge felipe filipe henrique guilherme alexandre vicente dante wellington kevin bryan ryan allan alan ivan juan jean " +
    "gabriel daniel miguel rafael manoel manuel samuel ismael emanuel ezequiel joel abel nathan natan bruno caio theo teo bernardo arthur artur victor vitor " +
    "heitor igor peter rudy henry harry rony juca garcia moises isaias zacarias jeremias tobias messias matias barnabe dudu nick nico ").split(" "));
  function sexoDoNome(nome) {
    const n = String(nome || "").trim().split(/\s+/)[0].normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z]/g, "");
    if (n.length < 2) return null;
    if (FEM.has(n)) return "f";
    if (MASC.has(n)) return "m";
    if (/(a|ah)$/.test(n)) return "f";
    if (/(ane|iane|ine|ise|ice|ele|elle|ete|ette|ilde|ely|elly|eli|lly|ly|lyn|llen|len|ah|is)$/.test(n)) return "f";
    return "m";
  }

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  const pid = sessionStorage.getItem("cidade-pid") || (() => {
    const id = "p" + Math.random().toString(36).slice(2, 10);
    sessionStorage.setItem("cidade-pid", id);
    return id;
  })();

  let db = null, offset = 0;
  let ref = null, code = null, room = null, viewKey = null;
  let meu = null, abrindoMeu = null;   // { gid, papel, cumplices, grupo (CryptoKey) }
  let cofreHost = null;                // { gid, papeis, noites }
  let faseVista = null, papelVisivel = false;
  const resps = new Map();             // "gid:n" -> resposta da noite (ou "..." enquanto abre)
  const secretos = new Map();          // chave -> { id, t } (ou "..." enquanto abre)
  const ausente = {};
  let transicionado = null, hostOcupado = false;

  const agora = () => Date.now() + offset;
  const isHost = () => room && room.host === pid;
  const players = () => (room && room.players) || {};
  const presente = (id) => !!players()[id];
  const nomeCru = (id) => (room && room.game && room.game.roster[id] && room.game.roster[id].name) || (players()[id] && players()[id].name) || "?";
  const nomeDe = (id) => esc(nomeCru(id));
  const vivosIds = (g) => g.ordem.filter((id) => g.vivos && g.vivos[id]);
  const estouVivo = (g) => !!(g.vivos && g.vivos[pid]);
  const corDe = (g, id) => CORES[Math.max(0, g.ordem.indexOf(id)) % CORES.length];
  // todo mundo aparece como um morador (cidadão ou cidadã, pelo nome), com uma cor própria em volta
  const avatar = (sexo, cor) => `<span class="avatar" style="--c:${cor}"><img src="${IMG(sexo === "f" ? "cidada" : "cidadao", true)}" alt=""></span>`;
  const sexoDe = (id) => (room && room.game && room.game.roster[id] && room.game.roster[id].sexo) || (players()[id] && players()[id].sexo) || "m";
  const avatarDe = (g, id) => avatar(sexoDe(id), corDe(g, id));
  const opcoesDe = (o) => ({
    tempoDia: [60, 120, 180].includes(+(o && o.tempoDia)) ? +o.tempoDia : 120,
    revelar: o && o.revelar === "nao" ? "nao" : "sim",
    protetor: o && o.protetor === "anjo" ? "anjo" : "medico",
  });
  const protetorDe = (g) => opcoesDe(g.opcoes).protetor;
  const chaveLog = () => agora().toString(36) + Math.random().toString(36).slice(2, 6);

  // ---------- Criptografia (WebCrypto: ECDH P-256 + AES-GCM) ----------
  const sub = crypto.subtle;
  const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
  const deb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const CURVA = { name: "ECDH", namedCurve: "P-256" };
  let minhasChaves = null;
  const segredos = new Map();

  async function chaves() {
    if (minhasChaves) return minhasChaves;
    const salvo = sessionStorage.getItem("cidade-chave");
    if (salvo) {
      const { priv, pub } = JSON.parse(salvo);
      minhasChaves = { priv: await sub.importKey("jwk", priv, CURVA, true, ["deriveKey"]), pub: JSON.stringify(pub) };
      return minhasChaves;
    }
    const par = await sub.generateKey(CURVA, true, ["deriveKey"]);
    const priv = await sub.exportKey("jwk", par.privateKey), pub = await sub.exportKey("jwk", par.publicKey);
    sessionStorage.setItem("cidade-chave", JSON.stringify({ priv, pub }));
    minhasChaves = { priv: par.privateKey, pub: JSON.stringify(pub) };
    return minhasChaves;
  }
  async function segredoCom(pubStr) {
    if (segredos.has(pubStr)) return segredos.get(pubStr);
    const { priv } = await chaves();
    const pub = await sub.importKey("jwk", JSON.parse(pubStr), CURVA, false, []);
    const k = await sub.deriveKey({ name: "ECDH", public: pub }, priv, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
    segredos.set(pubStr, k);
    return k;
  }
  async function fechar(chave, obj) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await sub.encrypt({ name: "AES-GCM", iv }, chave, new TextEncoder().encode(JSON.stringify(obj)));
    return { iv: b64(iv), ct: b64(ct) };
  }
  async function abrir(chave, caixa) {
    const pt = await sub.decrypt({ name: "AES-GCM", iv: deb64(caixa.iv) }, chave, deb64(caixa.ct));
    return JSON.parse(new TextDecoder().decode(pt));
  }
  const cifrar = async (pubStr, obj) => fechar(await segredoCom(pubStr), obj);
  const decifrar = async (pubStr, caixa) => abrir(await segredoCom(pubStr), caixa);

  // ---------- Firebase ----------
  const loadScript = (src) => new Promise((ok, fail) => {
    const s = document.createElement("script");
    s.src = src; s.onload = ok;
    s.onerror = () => fail(new Error("Não foi possível conectar. Verifique sua internet."));
    document.head.appendChild(s);
  });
  async function initFirebase() {
    if (db) return db;
    if (!window.FIREBASE_CONFIG) throw new Error("O multijogador não está configurado (firebase-config.js).");
    if (!window.crypto || !crypto.subtle) throw new Error("Este navegador não tem o recurso de segurança necessário. Abra o jogo pelo site (https).");
    if (!window.firebase) {
      await loadScript(SDK + "firebase-app-compat.js");
      await loadScript(SDK + "firebase-database-compat.js");
    }
    if (!firebase.apps.length) firebase.initializeApp(window.FIREBASE_CONFIG);
    db = firebase.database();
    db.ref(".info/serverTimeOffset").on("value", (s) => (offset = s.val() || 0));
    return db;
  }

  // ---------- Telas, avisos e caixas ----------
  function mostrar(nome) {
    document.querySelectorAll(".tela").forEach((t) => t.classList.toggle("escondido", t.id !== "tela-" + nome));
    document.body.classList.toggle("jogando", nome === "jogo");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function toast(msg) {
    const t = $("toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(t._h);
    t._h = setTimeout(() => t.classList.remove("show"), 4000);
  }
  function caixa(html, botoes, { fechavel = true } = {}) {
    return new Promise((resolve) => {
      $("caixaConteudo").innerHTML = html;
      $("caixaBotoes").innerHTML = botoes.map((b, i) => `<button class="botao ${b.cls || ""}" data-i="${i}">${b.txt}</button>`).join("");
      $("caixa").classList.remove("escondido");
      const fim = (v) => { $("caixa").classList.add("escondido"); $("caixaBotoes").onclick = $("caixa").onclick = null; resolve(v); };
      $("caixaBotoes").onclick = (e) => { const b = e.target.closest("[data-i]"); if (b) fim(botoes[+b.dataset.i].val); };
      $("caixa").onclick = (e) => { if (fechavel && e.target === $("caixa")) fim(null); };
    });
  }
  const confirmar = (icone, titulo, texto, ok, cancelar) =>
    caixa(`<div class="caixa-icone">${icone}</div><h2>${titulo}</h2><p>${texto}</p>`, [{ txt: cancelar, cls: "sec", val: false }, { txt: ok, val: true }]);

  // ---------- Narração por voz (no celular do host, por padrão) ----------
  const vozLigada = () => { const v = localStorage.getItem("cidade-voz"); return v === null ? isHost() : v === "1"; };
  // falas gravadas com voz neural (soam humanas e iguais em qualquer aparelho); nomes aparecem na tela
  const NARRADOR = "Music/MusicCidadeDorme/narrador/";
  const VELOCIDADES = { devagar: { r: 0.9, nome: "Mais devagar" }, normal: { r: 1, nome: "Normal" }, rapida: { r: 1.15, nome: "Mais rápida" } };
  const velVoz = () => (VELOCIDADES[localStorage.getItem("cidade-voz-vel")] || VELOCIDADES.normal).r;
  const narrador = new Audio();
  narrador.preload = "auto";
  let filaVoz = [], esperaVoz = null;
  function proximaFala() {
    clearTimeout(esperaVoz);
    const id = filaVoz.shift();
    if (!id) return;
    narrador.src = NARRADOR + id + ".mp3";
    narrador.playbackRate = velVoz();
    narrador.preservesPitch = true;
    narrador.play().catch(() => { filaVoz = []; });
  }
  narrador.addEventListener("ended", () => { esperaVoz = setTimeout(proximaFala, 350); });
  narrador.addEventListener("error", () => { esperaVoz = setTimeout(proximaFala, 50); });
  function pararVoz() { filaVoz = []; clearTimeout(esperaVoz); narrador.pause(); }
  function falar(falas, sempre) {
    if (!falas || !falas.length || (!sempre && !vozLigada())) return;
    pararVoz();
    filaVoz = falas.slice();
    proximaFala();
  }
  // o celular só deixa tocar som depois de um toque na página: o primeiro toque "destrava" o narrador
  const SILENCIO = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=";
  function destravarVoz() {
    document.removeEventListener("pointerdown", destravarVoz, true);
    if (narrador.src) return;
    narrador.src = SILENCIO;
    narrador.play().catch(() => {});
  }
  document.addEventListener("pointerdown", destravarVoz, true);
  // a frase "E era... um assassino!" quando o papel de quem saiu é revelado
  function falaRevela(g, papel, id) {
    if (!papel || (g.opcoes && g.opcoes.revelar === "nao")) return [];
    const f = sexoDe(id) === "f";
    const nome = { assassino: f ? "assassina" : "assassino", medico: f ? "medica" : "medico", anjo: "anjo",
      detetive: f ? "detetive-f" : "detetive", cidadao: f ? "cidada" : "cidadao" }[papel];
    return nome ? ["era-" + nome] : [];
  }
  function falasDaFase(g) {
    switch (g.fase) {
      case "papeis": return ["papeis"];
      case "noite": return [(g.rodada === 1 ? "noite1-" : "noite-") + protetorDe(g)];
      case "dia": return ["dia"];
      case "votacao": return ["votacao"];
      case "amanhecer": case "resultado": case "fim": return Array.isArray(g.narra) ? g.narra : [];
    }
    return [];
  }
  function renderVoz() {
    $("btnVoz").innerHTML = `<i class="fas fa-volume-${vozLigada() ? "high" : "xmark"}"></i>`;
    $("btnVoz").classList.toggle("on", vozLigada());
  }
  // configuração da narração: ligar/desligar e velocidade
  function htmlConfigVoz() {
    const vel = localStorage.getItem("cidade-voz-vel") in VELOCIDADES ? localStorage.getItem("cidade-voz-vel") : "normal";
    return `<div class="caixa-icone">🔊</div><h2>Narração</h2>
      <p class="nota">A voz sai só deste aparelho: basta um celular narrando, de preferência o de quem criou a sala.</p>
      <div class="config-voz">
        <span class="rotulo">Narração</span>
        <div class="seletor"><button class="${vozLigada() ? "on" : ""}" data-voz="liga" data-v="1">Ligada</button><button class="${vozLigada() ? "" : "on"}" data-voz="liga" data-v="0">Desligada</button></div>
        <span class="rotulo">Velocidade <small>(toque para ouvir)</small></span>
        <div class="seletor">${Object.entries(VELOCIDADES).map(([k, o]) => `<button class="${k === vel ? "on" : ""}" data-voz="vel" data-v="${k}">${o.nome}</button>`).join("")}</div>
      </div>`;
  }
  $("caixaConteudo").addEventListener("click", (e) => {
    const b = e.target.closest("[data-voz]");
    if (!b) return;
    const tipo = b.dataset.voz, v = b.dataset.v;
    if (tipo === "liga") { localStorage.setItem("cidade-voz", v); renderVoz(); }
    if (tipo === "vel") localStorage.setItem("cidade-voz-vel", v);
    $("caixaConteudo").innerHTML = htmlConfigVoz();
    if (tipo === "liga" && v === "0") pararVoz();
    else falar(["teste"], true);
  });
  $("btnVoz").addEventListener("click", () => caixa(htmlConfigVoz(), [{ txt: "Pronto", val: true }]));

  // mantém a tela acesa durante a partida (se o celular apagar, a conexão cai)
  let trava = null;
  async function telaAcesa() {
    try {
      if (!trava && "wakeLock" in navigator && document.visibilityState === "visible") {
        trava = await navigator.wakeLock.request("screen");
        trava.addEventListener("release", () => (trava = null));
      }
    } catch (e) { /* sem suporte */ }
  }
  document.addEventListener("visibilitychange", () => { if (room && room.status === "game") telaAcesa(); });

  // ---------- Regras ----------
  function regrasHTML() {
    return `
      <p><b>Objetivo:</b> há assassinos escondidos entre os moradores. A cidade vence quando todos os assassinos forem expulsos. Os assassinos vencem quando forem tantos quanto os outros moradores vivos.</p>
      <ul class="papeis-lista">${["assassino", "detetive", "medico", "cidadao"].map((k) => { const p = PAPEIS[k];
        return `<li><img class="papel-mini" src="${IMG(p.img, true)}" alt=""><span><b>${k === "medico" ? "Médico (ou Anjo)" : p.nome}</b> ${p.desc}</span></li>`; }).join("")}</ul>
      <p><b>Quantos assassinos?</b> Até 5 jogadores: 1. De 6 a 10: 2. Com 11 ou 12: 3. Sempre há 1 detetive e 1 médico. Algumas versões do jogo chamam o médico de anjo: na sala dá para escolher qual dos dois entra, e o poder é o mesmo.</p>
      <p><b>A rodada:</b> 🌙 de noite, cada um faz sua escolha em segredo no celular → ☀️ de manhã o jogo conta quem morreu → 💬 todos conversam → 🗳️ votam em quem expulsar.</p>
      <p><b>Jogando juntos na mesma sala?</b> Deixe a narração por voz ligada no celular de quem criou a sala, e cada um usa o próprio celular para as escolhas.</p>`;
  }
  $("regrasInicio").innerHTML = regrasHTML();
  $("btnRegras").addEventListener("click", () => caixa(`<div class="caixa-icone">🌙</div><h2>Como jogar</h2><div class="regras">${regrasHTML()}</div>`, [{ txt: "Entendi", val: true }]));

  // ---------- Entrar / criar / sair ----------
  function genCode() { let c = ""; for (let i = 0; i < 5; i++) c += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]; return c; }
  const meuNome = () => $("mpNome").value.trim().slice(0, 16);

  // personagem do jogador: o jogo adivinha pelo nome, e a pessoa pode trocar com um toque
  let sexoEscolhido = localStorage.getItem("cidade-sexo-manual") === "1" ? localStorage.getItem("cidade-sexo") : null;
  const meuSexo = () => sexoEscolhido || sexoDoNome(meuNome()) || "m";
  function renderSexo() {
    const s = meuSexo(), tem = meuNome().length > 0;
    $("nomeAvatar").querySelector("img").src = IMG(s === "f" ? "cidada" : "cidadao", true);
    document.querySelectorAll("#sexoLinha [data-sexo]").forEach((b) => b.classList.toggle("on", b.dataset.sexo === s));
    $("sexoNota").textContent = !tem ? "Digite seu nome: o jogo escolhe o seu personagem pelo nome."
      : sexoEscolhido ? `Você vai aparecer como ${s === "f" ? "cidadã" : "cidadão"} (escolhido por você).`
      : `Pelo nome, você vai aparecer como ${s === "f" ? "cidadã" : "cidadão"}. Não é isso? Toque na outra opção.`;
  }
  $("mpNome").addEventListener("input", () => {
    if (!meuNome()) { sexoEscolhido = null; localStorage.removeItem("cidade-sexo-manual"); }
    renderSexo();
  });
  $("sexoLinha").addEventListener("click", (e) => {
    const b = e.target.closest("[data-sexo]");
    if (!b) return;
    sexoEscolhido = b.dataset.sexo;
    localStorage.setItem("cidade-sexo", sexoEscolhido);
    localStorage.setItem("cidade-sexo-manual", "1");
    renderSexo();
  });
  function exigirNome() { if (meuNome()) return; $("mpNome").focus(); throw new Error("Digite seu nome para jogar."); }

  async function criarSala() {
    exigirNome();
    await initFirebase();
    for (let i = 0; i < 8; i++) {
      const c = genCode();
      const res = await db.ref("rooms/" + c).transaction((cur) => (cur ? undefined : {
        jogo: JOGO, host: pid, status: "lobby", opcoes: { tempoDia: 120, revelar: "sim", protetor: "medico" }, createdAt: firebase.database.ServerValue.TIMESTAMP,
      }));
      if (res.committed) return entrar(c);
    }
    throw new Error("Não foi possível criar a sala. Tente de novo.");
  }

  async function entrar(c) {
    exigirNome();
    c = String(c || "").trim().toUpperCase();
    if (!/^[A-Z0-9]{5}$/.test(c)) throw new Error("Digite o código de 5 letras da sala.");
    await initFirebase();
    const { pub } = await chaves();
    const r = (await db.ref("rooms/" + c).once("value")).val();
    if (!r) throw new Error("Sala não encontrada. Confira o código.");
    if (r.jogo !== JOGO) throw new Error("Esse código não é de uma sala do Cidade Dorme.");
    const voltando = r.game && r.game.roster && r.game.roster[pid];
    if (r.status !== "lobby" && !voltando) throw new Error("Essa partida já começou. Espere ela acabar e tente de novo.");
    if (!voltando && !(r.players && r.players[pid]) && Object.keys(r.players || {}).length >= MAX_JOG) throw new Error(`A sala está cheia (máximo ${MAX_JOG} jogadores).`);
    code = c; ref = db.ref("rooms/" + c); room = r;
    const me = ref.child("players/" + pid);
    await me.set({ name: meuNome(), sexo: meuSexo(), at: (r.players && r.players[pid] && r.players[pid].at) || firebase.database.ServerValue.TIMESTAMP, pub });
    me.onDisconnect().remove();
    if (r.host === pid) ref.onDisconnect().remove();
    localStorage.setItem("cidade-nome", meuNome());
    localStorage.setItem("cidade-sexo", meuSexo());
    history.replaceState(null, "", location.pathname + "?sala=" + c);
    viewKey = null;
    ref.on("value", aoMudar);
  }

  async function sair(msg) {
    const r = ref, eraHost = isHost();
    if (r) {
      r.off("value", aoMudar);
      try {
        if (eraHost) { await r.onDisconnect().cancel(); await r.remove(); }
        else { await r.child("players/" + pid).onDisconnect().cancel(); await r.child("players/" + pid).remove(); }
      } catch (e) { /* sala já não existe */ }
    }
    ref = null; room = null; code = null; viewKey = null; faseVista = null;
    meu = null; cofreHost = null; papelVisivel = false;
    resps.clear(); secretos.clear();
    pararVoz();
    if (trava) { trava.release().catch(() => {}); trava = null; }
    $("caixa").classList.add("escondido");
    document.body.classList.remove("dia");
    document.body.classList.add("noite");
    history.replaceState(null, "", location.pathname);
    mostrar("inicio");
    if (msg) toast(msg);
  }

  async function confirmarSaida() {
    const emJogo = room && room.status === "game" && room.game && room.game.fase !== "fim";
    const sim = await confirmar("🚪", "Sair da sala?",
      isHost() ? "Você criou a sala e é o narrador: a sala será fechada para todos."
        : emJogo ? "Seu personagem sai da cidade e a partida continua sem você." : "Você pode entrar de novo com o código.", "Sair", "Ficar");
    if (sim && ref) sair();
  }

  function aoMudar(snap) {
    const r = snap.val();
    if (!r) return sair("A sala foi encerrada pelo host.");
    room = r;
    if (!r.players || !r.players[pid]) return sair("Você saiu da sala.");
    if (r.status === "lobby") renderSala();
    else renderPartida();
    if (isHost()) hostConferir();
  }

  // ---------- Sala ----------
  function idsPorChegada() { return Object.keys(players()).sort((a, b) => (players()[a].at || 0) - (players()[b].at || 0)); }

  function previaPapeis(n, protetor) {
    const qtd = {};
    montarPapeis(n, protetor).forEach((p) => (qtd[p] = (qtd[p] || 0) + 1));
    const plural = { assassino: "assassinos", cidadao: "cidadãos" };
    return Object.keys(PAPEIS).filter((p) => qtd[p]).map((p) =>
      `<span class="chip papel-${p}">${PAPEIS[p].emoji} ${qtd[p]} ${qtd[p] > 1 ? plural[p] : PAPEIS[p].nome.toLowerCase()}</span>`).join("");
  }

  function renderSala() {
    if (viewKey !== "sala") {
      viewKey = "sala"; faseVista = null; meu = null; cofreHost = null; papelVisivel = false;
      resps.clear(); secretos.clear();
      $("caixa").classList.add("escondido");
      document.body.classList.remove("dia"); document.body.classList.add("noite");
      mostrar("sala");
    }
    const host = isHost(), ids = idsPorChegada();
    $("salaCodigo").textContent = code;
    $("salaQtd").textContent = ids.length;
    $("salaJogadores").innerHTML = ids.map((id, i) => {
      const p = players()[id];
      return `<li class="${id === pid ? "eu" : ""}">
        ${avatar(p.sexo, CORES[i % CORES.length])}
        <b>${esc(p.name || "?")}</b>
        ${id === room.host ? '<span class="tag" title="Criou a sala e narra a partida">👑 narrador</span>' : ""}
        ${id === pid ? '<span class="tag voce">você</span>' : ""}
      </li>`;
    }).join("");
    const op = opcoesDe(room.opcoes);
    $("papeisPrevia").innerHTML = ids.length >= MIN_JOG ? previaPapeis(Math.min(ids.length, MAX_JOG), op.protetor)
      : `<span class="nota">Com ${MIN_JOG} jogadores: ${previaPapeis(MIN_JOG, op.protetor)}</span>`;
    document.querySelectorAll("#opcoes .seletor").forEach((s) => {
      s.querySelectorAll("button").forEach((b) => {
        b.classList.toggle("on", String(op[s.dataset.opcao]) === b.dataset.v);
        b.disabled = !host;
      });
    });
    const pronto = ids.length >= MIN_JOG && ids.every((id) => players()[id].pub);
    $("btnIniciar").classList.toggle("escondido", !host);
    $("btnIniciar").disabled = !pronto;
    $("salaStatus").textContent = !host ? "Aguardando quem criou a sala iniciar a partida…"
      : ids.length < MIN_JOG ? `Mande o convite: precisa de pelo menos ${MIN_JOG} jogadores (faltam ${MIN_JOG - ids.length}). O ideal é de 6 a 12.`
      : "Tudo pronto! Clique em Iniciar quando todos tiverem entrado.";
  }

  $("opcoes").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-v]");
    if (!b || !ref || !isHost() || room.status !== "lobby") return;
    const chave = b.closest(".seletor").dataset.opcao;
    ref.child("opcoes/" + chave).set(chave === "tempoDia" ? +b.dataset.v : b.dataset.v);
  });

  // o host sorteia os papéis e entrega cada um cifrado para o seu dono
  async function iniciarPartida() {
    if (!isHost()) return;
    const ids = idsPorChegada().slice(0, MAX_JOG);
    if (ids.length < MIN_JOG) return;
    $("btnIniciar").disabled = true;
    const { pub: hostPub } = await chaves();
    const op = opcoesDe(room.opcoes);
    const sorteio = shuffle(montarPapeis(ids.length, op.protetor));
    const papeis = {};
    ids.forEach((id, i) => (papeis[id] = sorteio[i]));
    const assassinos = ids.filter((id) => papeis[id] === "assassino");
    const grupo = b64(crypto.getRandomValues(new Uint8Array(32)));
    const roster = {}, envelopes = {}, vivos = {};
    for (const id of ids) {
      const pub = players()[id].pub;
      roster[id] = { name: players()[id].name || "?", sexo: players()[id].sexo === "f" ? "f" : "m", pub };
      vivos[id] = true;
      envelopes[id] = await cifrar(pub, papeis[id] === "assassino"
        ? { papel: papeis[id], cumplices: assassinos.filter((x) => x !== id), grupo }
        : { papel: papeis[id] });
    }
    const gid = Math.random().toString(36).slice(2, 10);
    cofreHost = { gid, papeis, noites: [] };
    const t = agora(), na = assassinos.length;
    await ref.update({
      status: "game", chat: null,
      game: {
        id: gid, ordem: ids, roster, hostPub, envelopes, vivos, opcoes: op,
        cofre: await cifrar(hostPub, { papeis, noites: [] }),
        fase: "papeis", rodada: 0, ate: t + SEG.papeis * 1000, desde: t,
        log: { a: { t: `🏙️ A partida começou com ${ids.length} moradores. Entre eles há ${na} ${na > 1 ? "assassinos" : "assassino"}, 1 detetive e 1 ${PAPEIS[op.protetor].nome.toLowerCase()}.`, em: t } },
      },
    });
  }

  // ---------- Partida (lado de cada jogador) ----------
  async function abrirMeuPapel(g) {
    if ((meu && meu.gid === g.id) || abrindoMeu === g.id || !g.envelopes || !g.envelopes[pid]) return;
    abrindoMeu = g.id;
    try {
      const e = await decifrar(g.hostPub, g.envelopes[pid]);
      precarregar(imgPapel(e.papel, sexoDe(pid)));
      meu = {
        gid: g.id, papel: e.papel, cumplices: e.cumplices || [],
        grupo: e.grupo ? await sub.importKey("raw", deb64(e.grupo), { name: "AES-GCM" }, false, ["encrypt", "decrypt"]) : null,
      };
      if (room && room.game && room.game.id === g.id) renderPartida();
    } catch (err) { toast("Não foi possível abrir o seu papel."); }
    finally { abrindoMeu = null; }
  }
  const meuPapel = (g) => (meu && meu.gid === g.id ? meu.papel : null);

  // resposta da noite N para mim (decifrada uma vez e guardada)
  function minhaResp(g, n) {
    const k = g.id + ":" + n, v = resps.get(k);
    if (v && v !== "...") return v;
    const c = g.resp && g.resp["r" + n] && g.resp["r" + n][pid];
    if (!v && c) {
      resps.set(k, "...");
      decifrar(g.hostPub, c).then((o) => { resps.set(k, o); if (room && room.game && room.game.id === g.id) renderPartida(); })
        .catch(() => resps.delete(k));
    }
    return null;
  }

  function renderPartida() {
    const g = room.game;
    if (!g) return;
    if (!g.roster[pid]) return sair("A partida começou sem você. Entre de novo quando ela acabar.");
    if (viewKey !== "jogo-" + g.id) {
      viewKey = "jogo-" + g.id; faseVista = null; papelVisivel = false;
      document.querySelectorAll(".aba").forEach((a) => a.classList.toggle("on", a.dataset.aba === "registro"));
      document.querySelectorAll(".aba-conteudo").forEach((c) => c.classList.toggle("escondido", c.id !== "aba-registro"));
      mostrar("jogo");
      telaAcesa();
      Object.keys(PAPEIS).forEach((p) => ["m", "f"].forEach((sx) => precarregar(imgPapel(p, sx, true))));
    }
    abrirMeuPapel(g);
    const chave = g.id + ":" + g.fase + ":" + g.rodada;
    if (faseVista !== chave) {
      faseVista = chave;
      $("caixa").classList.add("escondido");
      if (agora() - (g.desde || 0) < 8000) falar(falasDaFase(g));
      papelVisivel = g.fase === "fim";   // a cada fase o papel volta a ficar escondido (ninguém espia por cima do ombro)
    }
    const noite = g.fase === "noite" || g.fase === "papeis";
    document.body.classList.toggle("noite", noite);
    document.body.classList.toggle("dia", !noite);
    renderVoz();
    renderFase(g);
    renderAcao(g);
    renderMeuPapel(g);
    renderJogadoresPartida(g);
    renderLog(g);
    renderChat(g);
    renderSecreto(g);
    tique();
  }

  const FASES = {
    papeis: { icone: "fa-masks-theater", titulo: "Conheça seu papel", texto: "Veja seu papel em segredo, lá embaixo. A primeira noite começa quando todos estiverem prontos." },
    noite: { icone: "fa-moon", titulo: "A cidade dorme…", texto: "Cada morador faz sua escolha em segredo no próprio celular. Ninguém fala nada!" },
    amanhecer: { icone: "fa-sun", titulo: "A cidade acorda" },
    dia: { icone: "fa-comments", titulo: "Discussão", texto: "Conversem e tentem descobrir os assassinos. Quando estiver pronto, toque em Pronto para votar." },
    votacao: { icone: "fa-check-to-slot", titulo: "Votação", texto: "Escolha quem a cidade deve expulsar. O voto é aberto: todos veem quem votou em quem." },
    resultado: { icone: "fa-scale-balanced", titulo: "Resultado da votação" },
    fim: { icone: "fa-trophy", titulo: "Fim de jogo" },
  };
  function renderFase(g) {
    const f = FASES[g.fase] || FASES.noite;
    $("faseIcone").innerHTML = `<i class="fas ${f.icone}"></i>`;
    $("faseTitulo").textContent = f.titulo;
    $("faseRodada").textContent = g.fase === "papeis" ? "Antes da primeira noite"
      : g.fase === "fim" ? "A partida acabou"
      : g.fase === "noite" ? `Noite ${g.rodada}` : `Dia ${g.rodada}`;
    $("faseTexto").textContent = f.texto || g.aviso || "";
    $("painelFase").dataset.fase = g.fase;
  }

  // relógio da fase
  function tique() {
    const g = room && room.game;
    if (!g || room.status !== "game" || g.fase === "fim" || !g.ate) { $("relogio").classList.add("escondido"); return; }
    const s = Math.max(0, Math.ceil((g.ate - agora()) / 1000));
    $("relogio").classList.remove("escondido");
    $("relogio").textContent = Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
    $("relogio").classList.toggle("acabando", s <= 10);
  }
  setInterval(tique, 500);

  function botoesAlvo(g, ids, acao, { marcado = null, bloqueado = null, extra = "" } = {}) {
    return `<div class="alvos">${ids.map((id) => {
      const bloq = id === bloqueado;
      return `<button class="alvo ${marcado === id ? "on" : ""}" data-acao="${acao}" data-alvo="${id}" ${bloq ? "disabled" : ""}>
        ${avatarDe(g, id)}<span>${nomeDe(id)}${id === pid ? " <small>(você)</small>" : ""}${bloq ? `<small>${PAPEIS[protetorDe(g)].feito} ontem</small>` : ""}</span></button>`;
    }).join("")}${extra}</div>`;
  }
  const contagem = (obj, ids) => `${ids.filter((id) => obj && obj[id]).length}/${ids.length}`;

  let vivas = [];
  const viva = (h, tag = "span") => { vivas.push(h); return `<${tag} data-viva="${vivas.length - 1}"></${tag}>`; };
  function renderAcao(g) {
    vivas = [];
    const box = $("painelAcao"), vivos = vivosIds(g), n = g.rodada, papel = meuPapel(g);
    let html = "";
    if (g.fase === "fim") html = htmlFim(g);
    else if (g.fase === "amanhecer" || g.fase === "resultado") {
      const emoji = g.fase === "resultado" ? "⚖️" : /mort[oa]/.test(g.aviso || "") ? "⚰️" : /salvou|protegeu/.test(g.aviso || "") ? PAPEIS[protetorDe(g)].emoji : "🌅";
      html = `<div class="anuncio"><div class="anuncio-emoji">${emoji}</div><p>${esc(g.aviso || "")}</p></div>`;
    } else if (!estouVivo(g)) {
      html = `<div class="anuncio morto"><div class="anuncio-emoji">💀</div><p>Você saiu da cidade.</p><small>Continue assistindo em silêncio, sem dar dicas para ninguém!</small></div>`;
    } else if (g.fase === "papeis") {
      const pr = (g.prontos && g.prontos.p0) || {};
      html = `<p class="acao-titulo">Descubra quem você é nesta cidade… e guarde segredo!</p>
        ${papelVisivel ? "" : '<button class="botao sec grande" data-acao="verpapel"><i class="fas fa-eye"></i> Ver meu papel</button>'}
        <button class="botao grande ${pr[pid] ? "sec" : ""}" data-acao="pronto" data-chave="p0">${pr[pid] ? '<i class="fas fa-check"></i> Pronto! Esperando os outros' : '<i class="fas fa-bed"></i> Estou pronto para dormir'}</button>
        ${viva(`<small class="acao-nota">${contagem(pr, vivos)} prontos</small>`)}`;
    } else if (g.fase === "noite") {
      html = htmlNoite(g, vivos, n, papel);
    } else if (g.fase === "dia") {
      const pr = (g.prontos && g.prontos["d" + n]) || {};
      html = `<p class="acao-titulo">Quem está mentindo?</p>
        <button class="botao grande ${pr[pid] ? "sec" : ""}" data-acao="pronto" data-chave="d${n}">${pr[pid] ? '<i class="fas fa-check"></i> Pronto (toque para desfazer)' : '<i class="fas fa-check-to-slot"></i> Pronto para votar'}</button>
        ${viva(`<small class="acao-nota">${contagem(pr, vivos)} prontos para votar · a votação começa quando todos estiverem prontos ou o tempo acabar</small>`)}`;
    } else if (g.fase === "votacao") {
      const votos = (g.votos && g.votos["r" + n]) || {}, meuVoto = votos[pid];
      html = `<p class="acao-titulo">${meuVoto ? "Seu voto foi registrado. Você pode mudar até a votação acabar." : "Em quem você vota?"}</p>
        ${botoesAlvo(g, vivos.filter((id) => id !== pid), "votar", { marcado: meuVoto,
          extra: `<button class="alvo ninguem ${meuVoto === "ninguem" ? "on" : ""}" data-acao="votar" data-alvo="ninguem"><span class="avatar vazio" style="--c:#555">–</span><span>Ninguém</span></button>` })}
        ${viva(htmlApuracao(g, votos, vivos), "div")}`;
    }
    // a estrutura (botões) só é refeita quando muda; contadores e apuração mudam por dentro,
    // para um toque não se perder enquanto os outros jogadores votam
    if (box._html !== html) { box._html = html; box.innerHTML = html; }
    box.querySelectorAll("[data-viva]").forEach((el) => {
      const h = vivas[+el.dataset.viva];
      if (el._h !== h) { el._h = h; el.innerHTML = h; }
    });
  }

  function htmlNoite(g, vivos, n, papel) {
    if (!papel) return `<p class="acao-titulo">Abrindo seu papel…</p>`;
    const minha = g.acoes && g.acoes["r" + n] && g.acoes["r" + n][pid];
    const feitos = viva(`<small class="acao-nota">${contagem(g.acoes && g.acoes["r" + n], vivos)} moradores já escolheram</small>`);
    if (minha) {
      let extra = "";
      if (papel === "detetive") {
        const r = minhaResp(g, n);
        extra = !r ? `<p class="resp carregando"><i class="fas fa-magnifying-glass"></i> Investigando…</p>`
          : `<p class="resp ${r.assassino ? "mau" : "bom"}">${r.assassino ? "🔪" : "✅"} <b>${nomeDe(r.alvo)}</b> ${resultadoDet(r)}</p>`;
      } else if (papel === "assassino") extra = `<p class="nota">Combine com seus cúmplices na aba <b>Cúmplices</b>. Se votarem em pessoas diferentes, o jogo sorteia entre elas.</p>`;
      return `<div class="anuncio"><div class="anuncio-emoji">😴</div><p>Escolha feita. Agora durma e espere o amanhecer…</p>${extra}</div>${feitos}`;
    }
    let pergunta, ids, bloqueado = null;
    if (papel === "assassino") {
      pergunta = "🔪 Quem vocês vão atacar esta noite?";
      ids = vivos.filter((id) => id !== pid && !meu.cumplices.includes(id));
    } else if (ehProtetor(papel)) {
      pergunta = `${PAPEIS[papel].emoji} Quem você vai ${PAPEIS[papel].verbo} esta noite?`;
      ids = vivos;
      const ontem = n > 1 ? minhaResp(g, n - 1) : null;
      bloqueado = ontem && ontem.protegeu;
    } else if (papel === "detetive") {
      pergunta = "🕵️ Quem você vai investigar?";
      ids = vivos.filter((id) => id !== pid);
    } else {
      pergunta = "🧑 Quem você acha suspeito?";
      ids = vivos.filter((id) => id !== pid);
    }
    return `<div class="acao-papel"><img class="papel-mini" src="${imgPapel(papel, sexoDe(pid), true)}" alt=""><p class="acao-titulo">${pergunta}</p></div>${botoesAlvo(g, ids, "noite", { bloqueado })}${feitos}`;
  }

  const resultadoDet = (r) => {
    const f = sexoDe(r.alvo) === "f";
    return r.assassino ? `<b>é ${f ? "uma assassina" : "um assassino"}!</b>` : `não é ${f ? "assassina" : "assassino"}.`;
  };

  function htmlApuracao(g, votos, vivos) {
    const por = {};
    vivos.forEach((id) => { const a = votos[id]; if (a) (por[a] = por[a] || []).push(id); });
    const linhas = Object.entries(por).sort((a, b) => b[1].length - a[1].length).map(([alvo, quem]) =>
      `<li><b>${alvo === "ninguem" ? "Ninguém" : nomeDe(alvo)}</b><span class="barra" style="--p:${(quem.length / vivos.length) * 100}%"></span><span class="qtd">${quem.length}</span>
        <small>${quem.map(nomeDe).join(", ")}</small></li>`).join("");
    return `<div class="apuracao"><small class="acao-nota">${contagem(votos, vivos)} votaram</small><ul>${linhas}</ul></div>`;
  }

  function htmlFim(g) {
    const f = g.final || {}, papeis = f.papeis || {}, cidade = f.vencedor === "cidade", P = PAPEIS[protetorDe(g)];
    const souDoTime = meuPapel(g) && PAPEIS[meuPapel(g)].time === (cidade ? "cidade" : "assassinos");
    const mortes = g.mortes || {};
    const situacao = (id) => {
      const m = mortes[id];
      if (!m) return "sobreviveu";
      const f = sexoDe(id) === "f";
      return m.como === "noite" ? `${f ? "morta" : "morto"} na noite ${m.n}` : m.como === "voto" ? `${f ? "expulsa" : "expulso"} no dia ${m.n}` : "saiu da partida";
    };
    const quem = g.ordem.map((id) => {
      const papel = PAPEIS[papeis[id]] ? papeis[id] : "cidadao";
      return `<li class="${mortes[id] ? "morto" : ""} papel-${papel}"><img class="papel-mini" src="${imgPapel(papel, sexoDe(id), true)}" alt="">
        <span><b>${nomeDe(id)}${id === pid ? " <small>(você)</small>" : ""}</b><small>${situacao(id)}</small></span>
        <span class="chip papel-${papel}">${nomePapel(papel, sexoDe(id))}</span></li>`;
    }).join("");
    const noites = (f.noites || []).map((x) => `<li><b>Noite ${x.n}</b>
        <span>🔪 ${x.alvo ? `atacaram <b>${nomeDe(x.alvo)}</b>` : "ninguém foi atacado"}</span>
        <span>${P.emoji} ${x.protegido ? `${P.feito} <b>${nomeDe(x.protegido)}</b>` : `não ${P.verbo === "salvar" ? "salvou" : "protegeu"} ninguém`}</span>
        <span>🕵️ ${x.investigado ? `investigou <b>${nomeDe(x.investigado)}</b>` : "não investigou"}</span>
        <span class="saldo">${x.morto ? `⚰️ ${nomeDe(x.morto)} morreu` : x.salvo ? `✨ ${P.art} ${P.feito} a vítima` : "🌙 ninguém morreu"}</span></li>`).join("");
    const host = isHost();
    return `<div class="vitoria ${cidade ? "cidade" : "assassinos"}">
        <div class="anuncio-emoji">${cidade ? "🏙️" : "🔪"}</div>
        <h2>${cidade ? "A cidade venceu!" : "Os assassinos venceram!"}</h2>
        <p>${esc(g.aviso || "")}</p>
        ${meuPapel(g) ? `<b class="meu-resultado">${souDoTime ? "🏆 Você ganhou!" : "Você perdeu desta vez."}</b>` : ""}
      </div>
      <h3 class="sub">Quem era quem</h3><ul class="revelacao">${quem}</ul>
      ${noites ? `<h3 class="sub">O que aconteceu nas noites</h3><ul class="noites">${noites}</ul>` : ""}
      <div class="fim-botoes">
        ${host ? '<button class="botao" data-acao="denovo"><i class="fas fa-rotate-right"></i> Jogar de novo</button>' : '<p class="nota">Quem criou a sala pode começar outra partida.</p>'}
      </div>`;
  }

  $("painelAcao").addEventListener("click", async (e) => {
    const b = e.target.closest("[data-acao]");
    const g = room && room.game;
    if (!b || !g || !ref || b.disabled) return;
    const n = g.rodada, acao = b.dataset.acao, alvo = b.dataset.alvo;
    if (acao === "denovo") { if (isHost()) ref.update({ status: "lobby", game: null, chat: null }); return; }
    if (acao === "verpapel") { papelVisivel = true; renderPartida(); $("meuPapel").scrollIntoView({ behavior: "smooth", block: "center" }); return; }
    if (!estouVivo(g)) return;
    if (acao === "pronto") {
      const k = b.dataset.chave, ja = g.prontos && g.prontos[k] && g.prontos[k][pid];
      ref.child(`game/prontos/${k}/${pid}`).set(ja ? null : true);
    } else if (acao === "votar") {
      if (g.fase !== "votacao") return;
      ref.child(`game/votos/r${n}/${pid}`).set(alvo);
    } else if (acao === "noite") {
      if (g.fase !== "noite" || (g.acoes && g.acoes["r" + n] && g.acoes["r" + n][pid])) return;
      const papel = meuPapel(g);
      const verbo = { assassino: "atacar", medico: "salvar", anjo: "proteger", detetive: "investigar", cidadao: "marcar como suspeito" }[papel];
      const ok = await confirmar(PAPEIS[papel].emoji, `${verbo[0].toUpperCase() + verbo.slice(1)} ${nomeDe(alvo)}?`,
        "Depois de confirmar, não dá para mudar nesta noite.", "Confirmar", "Voltar");
      const g2 = room && room.game;
      if (!ok || !g2 || g2.id !== g.id || g2.fase !== "noite" || g2.rodada !== n) return;
      await ref.child(`game/acoes/r${n}/${pid}`).set(await cifrar(g.hostPub, { alvo }));
      if (papel === "assassino" && meu.grupo && meu.cumplices.length) enviarSecreto(`🎯 Escolhi atacar ${nomeCru(alvo)}.`);
    }
  });

  function renderMeuPapel(g) {
    const papel = meuPapel(g), p = papel && PAPEIS[papel];
    $("btnVerPapel").classList.toggle("escondido", papelVisivel);
    $("papelAberto").classList.toggle("escondido", !papelVisivel);
    if (!papelVisivel) return;
    if (!p) { $("papelAberto").innerHTML = '<p class="nota">Abrindo seu papel…</p>'; return; }
    let extra = "";
    if (papel === "assassino") {
      extra = meu.cumplices.length
        ? `<p class="extra">Seus cúmplices: ${meu.cumplices.map((id) => `<b>${nomeDe(id)}</b>`).join(", ")}</p>`
        : `<p class="extra">Você é o único assassino. Boa sorte!</p>`;
    } else if (papel === "detetive") {
      const achados = [];
      for (let n = 1; n <= g.rodada; n++) {
        const r = minhaResp(g, n);
        if (r && r.alvo) achados.push(`<li>Noite ${n}: <b>${nomeDe(r.alvo)}</b> ${r.assassino ? "🔪" : "✅"} ${resultadoDet(r)}</li>`);
      }
      extra = achados.length ? `<p class="extra">Suas investigações:</p><ul class="achados">${achados.join("")}</ul>` : "";
    }
    const html = `<div class="papel-cartao papel-${papel}">
        <img class="papel-img" width="132" height="132" src="${imgPapel(papel, sexoDe(pid))}" alt="${esc(nomePapel(papel, sexoDe(pid)))}">
        <div><small>Você é</small><h3>${nomePapel(papel, sexoDe(pid))}</h3><p>${p.desc}</p>${extra}</div>
      </div>
      ${g.fase !== "fim" ? '<button class="botao sec mini" id="btnEsconderPapel"><i class="fas fa-eye-slash"></i> Esconder</button>' : ""}`;
    if ($("papelAberto")._html !== html) { $("papelAberto")._html = html; $("papelAberto").innerHTML = html; }
  }
  $("btnVerPapel").addEventListener("click", () => { papelVisivel = true; if (room && room.game) renderPartida(); });
  $("papelAberto").addEventListener("click", (e) => {
    if (e.target.closest("#btnEsconderPapel")) { papelVisivel = false; if (room && room.game) renderPartida(); }
  });

  function renderJogadoresPartida(g) {
    const n = g.rodada, mortes = g.mortes || {}, fim = g.fase === "fim";
    const papeisFim = (fim && g.final && g.final.papeis) || {};
    const pr = g.fase === "papeis" ? (g.prontos && g.prontos.p0) : g.fase === "dia" ? (g.prontos && g.prontos["d" + n]) : null;
    const votos = g.fase === "votacao" ? (g.votos && g.votos["r" + n]) || {} : null;
    const cump = (meu && meu.gid === g.id && meu.cumplices) || [];
    const html = g.ordem.map((id) => {
      const m = mortes[id], papel = papeisFim[id] || (m && m.papel) || (cump.includes(id) ? "assassino" : null);
      let marca = "";
      if (pr && !m) marca = pr[id] ? '<span class="ok" title="Pronto">✓</span>' : "";
      if (votos && !m) marca = votos[id] ? '<span class="ok" title="Já votou">🗳️</span>' : "";
      return `<li class="${id === pid ? "eu" : ""} ${m ? "morto" : ""} ${!presente(id) ? "fora" : ""}">
        ${avatarDe(g, id)}
        <span class="quem"><b>${nomeDe(id)}${id === pid ? " <small>(você)</small>" : ""}</b>
          <small>${m ? (m.como === "noite" ? `💀 ${sexoDe(id) === "f" ? "morta" : "morto"} à noite` : m.como === "voto" ? `🚫 ${sexoDe(id) === "f" ? "expulsa" : "expulso"}` : "🚪 saiu") : !presente(id) ? "desconectado…" : "vivo"}${id === room.host ? " · 👑" : ""}</small></span>
        ${papel ? `<span class="selo papel-${papel}" title="${fim || m ? nomePapel(papel, sexoDe(id)) : "Seu cúmplice"}"><img src="${imgPapel(papel, sexoDe(id), true)}" alt="${fim || m ? nomePapel(papel, sexoDe(id)) : "cúmplice"}"></span>` : ""}
        ${marca}
      </li>`;
    }).join("");
    if ($("listaJogadores")._html !== html) { $("listaJogadores")._html = html; $("listaJogadores").innerHTML = html; }
  }

  function renderLog(g) {
    const itens = Object.values(g.log || {}).sort((a, b) => a.em - b.em).slice(-80);
    const box = $("log"), embaixo = box.scrollHeight - box.scrollTop - box.clientHeight < 40;
    box.innerHTML = itens.map((l) => `<li>${esc(l.t)}</li>`).join("");
    if (embaixo) box.scrollTop = box.scrollHeight;
  }

  // ---------- Conversas ----------
  const vistos = { conversa: 0, cumplices: 0 };
  function marcarNovas(aba, total) {
    const b = document.querySelector(`.aba[data-aba="${aba}"]`);
    if (b.classList.contains("on")) vistos[aba] = total;
    b.classList.toggle("nova", total > vistos[aba]);
  }

  function renderChat(g) {
    const msgs = Object.values(room.chat || {}).slice(-80);
    const box = $("chat"), embaixo = box.scrollHeight - box.scrollTop - box.clientHeight < 40;
    box.innerHTML = msgs.map((m) => `<li class="${m.id === pid ? "eu" : ""}"><b>${nomeDe(m.id)}:</b> ${esc(m.t)}</li>`).join("")
      || '<li class="vazio">Converse com os outros moradores aqui.</li>';
    if (embaixo) box.scrollTop = box.scrollHeight;
    const fim = g.fase === "fim";
    const motivo = fim ? "" : !estouVivo(g) ? "Quem saiu da cidade não fala 🤫" : g.fase === "noite" ? "A cidade está dormindo 🤫" : "";
    $("chatTexto").disabled = !!motivo;
    $("formChat").querySelector("button").disabled = !!motivo;
    $("chatTexto").placeholder = motivo || "Escreva uma mensagem…";
    marcarNovas("conversa", msgs.filter((m) => m.id !== pid).length);
  }
  $("formChat").addEventListener("submit", (e) => {
    e.preventDefault();
    const t = $("chatTexto").value.trim().slice(0, 140);
    if (!t || !ref || $("chatTexto").disabled) return;
    $("chatTexto").value = "";
    ref.child("chat").push({ id: pid, t });
  });

  // conversa secreta dos assassinos: cifrada com a chave do grupo (quem escreveu vai dentro da mensagem)
  function renderSecreto(g) {
    const ehAssassino = meuPapel(g) === "assassino" && meu.grupo && meu.cumplices.length > 0;
    $("abaCumplices").classList.toggle("escondido", !ehAssassino);
    if (!ehAssassino) {
      if ($("abaCumplices").classList.contains("on")) document.querySelector('.aba[data-aba="registro"]').click();
      return;
    }
    const entradas = Object.entries(g.secreto || {});
    const lidas = [];
    for (const [k, c] of entradas) {
      const v = secretos.get(k);
      if (v && v !== "...") lidas.push(v);
      else if (!v) {
        secretos.set(k, "...");
        abrir(meu.grupo, c).then((o) => { secretos.set(k, o); if (room && room.game && room.game.id === g.id) renderSecreto(room.game); })
          .catch(() => secretos.set(k, { id: null, t: "(mensagem ilegível)" }));
      }
    }
    lidas.sort((a, b) => (a.em || 0) - (b.em || 0));
    const box = $("chatSecreto"), embaixo = box.scrollHeight - box.scrollTop - box.clientHeight < 40;
    box.innerHTML = lidas.map((m) => `<li class="${m.id === pid ? "eu" : ""}"><b>${m.id ? nomeDe(m.id) : "?"}:</b> ${esc(m.t)}</li>`).join("")
      || '<li class="vazio">Ninguém falou nada ainda.</li>';
    if (embaixo) box.scrollTop = box.scrollHeight;
    const bloqueado = !estouVivo(g) || g.fase === "fim";
    $("secretoTexto").disabled = bloqueado;
    $("formSecreto").querySelector("button").disabled = bloqueado;
    marcarNovas("cumplices", lidas.filter((m) => m.id !== pid).length);
  }
  async function enviarSecreto(t) {
    if (!ref || !meu || !meu.grupo) return;
    ref.child("game/secreto").push(await fechar(meu.grupo, { id: pid, t, em: agora() }));
  }
  $("formSecreto").addEventListener("submit", (e) => {
    e.preventDefault();
    const t = $("secretoTexto").value.trim().slice(0, 140);
    if (!t || $("secretoTexto").disabled) return;
    $("secretoTexto").value = "";
    enviarSecreto(t);
  });

  document.querySelector(".abas").addEventListener("click", (e) => {
    const b = e.target.closest("[data-aba]");
    if (!b) return;
    document.querySelectorAll(".aba").forEach((a) => a.classList.toggle("on", a === b));
    document.querySelectorAll(".aba-conteudo").forEach((c) => c.classList.toggle("escondido", c.id !== "aba-" + b.dataset.aba));
    b.classList.remove("nova");
    if (room && room.game) { renderChat(room.game); renderSecreto(room.game); }
  });

  // ---------- Narrador (só roda no navegador do host) ----------
  async function abrirCofre(g) {
    if (cofreHost && cofreHost.gid === g.id) return cofreHost;
    const c = await decifrar(g.hostPub, g.cofre);
    cofreHost = { gid: g.id, papeis: c.papeis, noites: c.noites || [] };
    return cofreHost;
  }
  function vencedor(vivos, papeis) {
    const vs = Object.keys(vivos || {}).filter((id) => vivos[id]);
    const a = vs.filter((id) => papeis[id] === "assassino").length;
    if (a === 0) return "cidade";
    if (a >= vs.length - a) return "assassinos";
    return null;
  }
  const revela = (g, papel, id) => (g.opcoes && g.opcoes.revelar === "nao" ? "" : ` Era ${(sexoDe(id) === "f" && PAPEIS[papel].artF) || PAPEIS[papel].art}.`);
  function finalizar(g, cof, v, t, porSaida) {
    const aviso = v === "cidade"
      ? (porSaida ? "Não sobrou nenhum assassino na cidade. A cidade venceu!" : "Todos os assassinos foram descobertos. A cidade venceu!")
      : "Os assassinos dominaram a cidade. Os assassinos venceram!";
    return {
      fase: "fim", ate: null, desde: t, aviso,
      narra: [v === "cidade" ? (porSaida ? "fim-cidade-saida" : "fim-cidade") : "fim-assassinos"],
      final: { vencedor: v, papeis: cof.papeis, noites: cof.noites },
      ["log/" + chaveLog()]: { t: (v === "cidade" ? "🏆 " : "🔪 ") + aviso, em: t },
    };
  }
  function iniciarNoite(n, t) {
    return { fase: "noite", rodada: n, ate: t + SEG.noite * 1000, desde: t, aviso: null,
      ["log/" + chaveLog()]: { t: `🌙 Noite ${n}: a cidade dorme.`, em: t } };
  }
  function maisVotado(cont) {
    const max = Math.max(0, ...Object.values(cont));
    const topo = Object.keys(cont).filter((k) => cont[k] === max);
    return { max, topo };
  }

  // quem desconectou por muito tempo sai da partida
  async function conferirAusentes(g, cof, t) {
    const saiu = [];
    for (const id of vivosIds(g)) {
      if (presente(id)) delete ausente[id];
      else { ausente[id] = ausente[id] || t; if (t - ausente[id] > AUSENCIA) saiu.push(id); }
    }
    if (!saiu.length) return false;
    const upd = {}, vivos = { ...g.vivos };
    saiu.forEach((id) => {
      vivos[id] = null; upd["vivos/" + id] = null; delete ausente[id];
      upd["mortes/" + id] = { n: g.rodada, como: "saiu", papel: g.opcoes && g.opcoes.revelar === "nao" ? null : cof.papeis[id] };
      upd["log/" + chaveLog()] = { t: `🚪 ${nomeCru(id)} saiu da partida.${revela(g, cof.papeis[id], id)}`, em: t };
    });
    const v = vencedor(vivos, cof.papeis);
    if (v) { Object.assign(upd, finalizar(g, cof, v, t, true)); transicionado = g.id + ":" + g.fase + ":" + g.rodada; }
    await ref.child("game").update(upd);
    return true;
  }

  // cada escolha da noite recebe uma resposta cifrada (o detetive recebe o resultado; os outros, um "ok")
  async function responderAcoes(g, cof) {
    const r = "r" + g.rodada, acoes = (g.acoes && g.acoes[r]) || {}, feitas = (g.resp && g.resp[r]) || {};
    const upd = {};
    for (const id of Object.keys(acoes)) {
      if (feitas[id]) continue;
      let alvo = null;
      try { alvo = (await decifrar(g.roster[id].pub, acoes[id])).alvo; } catch (e) { /* ilegível */ }
      const papel = cof.papeis[id];
      const resposta = papel === "detetive" && alvo ? { alvo, assassino: cof.papeis[alvo] === "assassino" }
        : ehProtetor(papel) ? { protegeu: alvo } : { ok: true };
      upd[`resp/${r}/${id}`] = await cifrar(g.roster[id].pub, resposta);
    }
    if (Object.keys(upd).length) await ref.child("game").update(upd);
  }

  async function resolverNoite(g, cof, t) {
    const n = g.rodada, acoes = (g.acoes && g.acoes["r" + n]) || {}, vivos = g.vivos || {};
    const escolha = {};
    for (const id of Object.keys(acoes)) {
      try { escolha[id] = (await decifrar(g.roster[id].pub, acoes[id])).alvo; } catch (e) { /* ilegível */ }
    }
    const papelVivo = (p) => vivosIds(g).filter((id) => cof.papeis[id] === p);
    const cont = {};
    papelVivo("assassino").forEach((id) => {
      const a = escolha[id];
      if (a && vivos[a] && cof.papeis[a] !== "assassino") cont[a] = (cont[a] || 0) + 1;
    });
    const { topo } = maisVotado(cont);
    const alvo = topo.length ? topo[Math.floor(Math.random() * topo.length)] : null;
    const anjo = vivosIds(g).find((id) => ehProtetor(cof.papeis[id])), det = papelVivo("detetive")[0];
    const protegido = (anjo && escolha[anjo]) || null, investigado = (det && escolha[det]) || null;
    const morto = alvo && alvo !== protegido ? alvo : null, salvo = !!alvo && alvo === protegido;
    cof.noites = [...cof.noites, { n, alvo, protegido, investigado, morto, salvo }];
    const P = PAPEIS[protetorDe(g)];
    const aviso = morto ? `${nomeCru(morto)} foi ${sexoDe(morto) === "f" ? "encontrada morta" : "encontrado morto"} esta manhã.${revela(g, cof.papeis[morto], morto)}`
      : salvo ? `Os assassinos atacaram, mas ${P.art} ${P.feito} a vítima! Ninguém morreu esta noite.`
      : "A noite foi tranquila. Ninguém morreu.";
    const upd = {
      fase: "amanhecer", ate: t + SEG.amanhecer * 1000, desde: t, aviso,
      narra: morto ? ["vitima", ...falaRevela(g, cof.papeis[morto], morto)] : salvo ? ["salvo-" + protetorDe(g)] : ["tranquila"],
      cofre: await cifrar(g.hostPub, { papeis: cof.papeis, noites: cof.noites }),
      ["log/" + chaveLog()]: { t: "☀️ " + aviso, em: t },
    };
    if (morto) {
      upd["vivos/" + morto] = null;
      upd["mortes/" + morto] = { n, como: "noite", papel: g.opcoes && g.opcoes.revelar === "nao" ? null : cof.papeis[morto] };
    }
    return upd;
  }

  function resolverVotacao(g, cof, t) {
    const n = g.rodada, votos = (g.votos && g.votos["r" + n]) || {}, vivos = vivosIds(g);
    const cont = {};
    vivos.forEach((id) => { const a = votos[id]; if (a && (a === "ninguem" || g.vivos[a])) cont[a] = (cont[a] || 0) + 1; });
    const pular = cont.ninguem || 0;
    delete cont.ninguem;
    const { max, topo } = maisVotado(cont);
    const expulso = topo.length === 1 && max > pular ? topo[0] : null;
    const aviso = expulso ? `A cidade decidiu expulsar ${nomeCru(expulso)} (${max} ${max > 1 ? "votos" : "voto"}).${revela(g, cof.papeis[expulso], expulso)}`
      : !Object.keys(votos).length ? "Ninguém votou. Ninguém foi expulso."
      : topo.length > 1 && max >= pular ? "Deu empate na votação. Ninguém foi expulso."
      : "A cidade decidiu não expulsar ninguém.";
    const narra = expulso ? ["expulso", ...falaRevela(g, cof.papeis[expulso], expulso)]
      : !Object.keys(votos).length ? ["ninguem-votou"] : topo.length > 1 && max >= pular ? ["empate"] : ["nao-expulsar"];
    const upd = { fase: "resultado", ate: t + SEG.resultado * 1000, desde: t, aviso, narra, ["log/" + chaveLog()]: { t: "⚖️ " + aviso, em: t } };
    if (expulso) {
      upd["vivos/" + expulso] = null;
      upd["mortes/" + expulso] = { n, como: "voto", papel: g.opcoes && g.opcoes.revelar === "nao" ? null : cof.papeis[expulso] };
    }
    return upd;
  }

  async function proximaFase(g, cof, t) {
    const acabou = t >= (g.ate || 0), vivos = vivosIds(g), n = g.rodada;
    const todos = (obj) => vivos.length > 0 && vivos.every((id) => obj && obj[id]);
    const depois = (seguir) => { const v = vencedor(g.vivos, cof.papeis); return v ? finalizar(g, cof, v, t) : seguir(); };
    switch (g.fase) {
      case "papeis":
        if (acabou || todos(g.prontos && g.prontos.p0)) return iniciarNoite(1, t);
        break;
      case "noite":
        if (acabou || todos(g.acoes && g.acoes["r" + n])) return resolverNoite(g, cof, t);
        break;
      case "amanhecer":
        if (acabou) return depois(() => ({ fase: "dia", ate: t + opcoesDe(g.opcoes).tempoDia * 1000, desde: t,
          ["log/" + chaveLog()]: { t: `💬 Dia ${n}: hora de conversar.`, em: t } }));
        break;
      case "dia":
        if (acabou || todos(g.prontos && g.prontos["d" + n])) return { fase: "votacao", ate: t + SEG.votacao * 1000, desde: t, aviso: null };
        break;
      case "votacao":
        if (acabou || todos(g.votos && g.votos["r" + n])) return resolverVotacao(g, cof, t);
        break;
      case "resultado":
        if (acabou) return depois(() => iniciarNoite(n + 1, t));
        break;
    }
    return null;
  }

  async function hostConferir() {
    if (!isHost() || !ref || !room || room.status !== "game" || !room.game || hostOcupado) return;
    const g = room.game;
    if (g.fase === "fim") return;
    const chave = g.id + ":" + g.fase + ":" + g.rodada;
    if (transicionado === chave) return;
    hostOcupado = true;
    try {
      const t = agora(), cof = await abrirCofre(g);
      if (await conferirAusentes(g, cof, t)) return;
      if (g.fase === "noite") await responderAcoes(g, cof);
      const nova = await proximaFase(g, cof, t);
      if (nova) { transicionado = chave; await ref.child("game").update(nova); }
    } catch (e) { transicionado = null; console.error("Cidade Dorme (narrador):", e); }
    finally { hostOcupado = false; }
  }
  setInterval(hostConferir, 1500);

  // ---------- Botões ----------
  async function ocupado(btn, fn) {
    if (btn.disabled) return;
    const html = btn.innerHTML;
    btn.disabled = true;
    btn.textContent = "Conectando…";
    try { await fn(); }
    catch (e) { toast(e.message || "Algo deu errado. Tente de novo."); }
    finally { btn.disabled = false; btn.innerHTML = html; }
  }
  $("btnCriar").addEventListener("click", () => ocupado($("btnCriar"), criarSala));
  $("btnEntrar").addEventListener("click", () => ocupado($("btnEntrar"), () => entrar($("mpCodigo").value)));
  $("mpCodigo").addEventListener("keydown", (e) => { if (e.key === "Enter") $("btnEntrar").click(); });
  $("mpCodigo").addEventListener("input", (e) => (e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "")));
  $("btnConvite").addEventListener("click", async () => {
    const link = location.origin + location.pathname + "?sala=" + code;
    try { await navigator.clipboard.writeText(link); toast("Convite copiado! Mande o link para seus amigos."); }
    catch { prompt("Copie o link do convite:", link); }
  });
  $("btnIniciar").addEventListener("click", () => iniciarPartida().catch((e) => { toast("Não foi possível iniciar: " + e.message); $("btnIniciar").disabled = false; }));
  ["btnSairSala", "btnSairJogo"].forEach((id) => $(id).addEventListener("click", confirmarSaida));

  $("mpNome").value = localStorage.getItem("cidade-nome") || "";
  renderSexo();
  const convite = new URLSearchParams(location.search).get("sala");
  if (convite) {
    $("mpCodigo").value = convite.toUpperCase().slice(0, 5);
    if (meuNome()) $("btnEntrar").click();
    else { $("mpNome").focus(); toast(`Digite seu nome e clique em Entrar para jogar na sala ${convite.toUpperCase()}.`); }
  }

  // para testes no console
  window.cidadeDorme = { estado: () => ({ pid, code, room, meu: meu && { papel: meu.papel, cumplices: meu.cumplices } }) };
})();
