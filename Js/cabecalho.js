// =============================================================
//  NickJogos — seletor de idioma do cabeçalho e tradução (vale para todas as páginas)
// -------------------------------------------------------------
//  • Seletor de idioma no cabeçalho: botão "🌐 PT ▾" que abre um menu (Português, English, Español).
//  • O idioma fica salvo no navegador (localStorage "nj-idioma") e vale para o site todo.
//  • Português é o idioma do site. Em inglês ou espanhol a página é traduzida pelo
//    tradutor do Google, que só é carregado quando o idioma não é o português.
//  • O que não pode ser traduzido (as palavras dos jogos de palavras, nomes) leva
//    translate="no" ou a classe "notranslate" no HTML/JS do jogo.
//  • Para outros scripts: NickIdioma.atual() e NickIdioma.definir("en"); o evento
//    "nj-idioma" avisa quando o idioma muda.
// =============================================================
(() => {
  const IDIOMAS = [
    { id: "pt", rotulo: "PT", nome: "Português" },
    { id: "en", rotulo: "EN", nome: "English" },
    { id: "es", rotulo: "ES", nome: "Español" },
  ];
  const CHAVE = "nj-idioma";
  const valido = (id) => IDIOMAS.some((i) => i.id === id);
  const atual = () => { const id = localStorage.getItem(CHAVE); return valido(id) ? id : "pt"; };

  // ---------- cookie que o tradutor do Google lê ----------
  function dominios() {
    const h = location.hostname, lista = [""];
    if (h && h !== "localhost" && !/^[\d.]+$/.test(h)) {
      const partes = h.split(".");
      for (let i = 0; i < partes.length - 1; i++) lista.push("." + partes.slice(i).join("."));
    }
    return lista;
  }
  function gravarCookie(id) {
    for (const d of dominios()) {
      const dom = d ? `; domain=${d}` : "";
      if (id === "pt") document.cookie = `googtrans=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${dom}`;
      else document.cookie = `googtrans=/pt/${id}; path=/${dom}`;
    }
  }

  // ---------- tradutor do Google ----------
  let carregado = false;
  function carregarTradutor() {
    if (carregado) return;
    carregado = true;
    const caixa = document.createElement("div");
    caixa.id = "google_translate_element";
    document.body.appendChild(caixa);
    window.njTradutorPronto = () => {
      new window.google.translate.TranslateElement(
        { pageLanguage: "pt", includedLanguages: "en,es", autoDisplay: false },
        "google_translate_element");
    };
    const s = document.createElement("script");
    s.src = "https://translate.google.com/translate_a/element.js?cb=njTradutorPronto";
    s.onerror = () => avisar("Não foi possível carregar o tradutor. Verifique sua internet.");
    document.head.appendChild(s);
  }
  // troca de idioma sem recarregar, pelo seletor escondido do Google (quando já está carregado)
  function trocarSemRecarregar(id) {
    const combo = document.querySelector(".goog-te-combo");
    if (!combo || id === "pt") return false;
    combo.value = id;
    combo.dispatchEvent(new Event("change"));
    return true;
  }

  function definir(id) {
    if (!valido(id) || id === atual()) return;
    const antes = atual();
    localStorage.setItem(CHAVE, id);
    gravarCookie(id);
    marcarBotoes();
    window.dispatchEvent(new CustomEvent("nj-idioma", { detail: { idioma: id, antes } }));
    if (id === "pt") return location.reload();   // voltar ao original: só recarregando
    if (trocarSemRecarregar(id)) return;           // inglês <-> espanhol
    carregarTradutor();                            // português -> outro: o tradutor lê o cookie e traduz
  }

  function avisar(msg) {
    console.warn("[NickJogos]", msg);
  }

  // ---------- cabeçalho: botão "🌐 PT ▾" que abre o menu de idiomas ----------
  function seletorHTML() {
    const at = IDIOMAS.find((i) => i.id === atual());
    return `<button type="button" class="nj-idioma-btn" aria-haspopup="true" aria-expanded="false" title="Idioma / Language">` +
      `<i class="fas fa-globe" aria-hidden="true"></i> <span class="nj-idioma-atual">${at.rotulo}</span> <i class="fas fa-chevron-down" aria-hidden="true"></i></button>` +
      `<div class="nj-idioma-menu" role="menu">` + IDIOMAS.map((i) =>
        `<button type="button" role="menuitem" data-idioma="${i.id}"><b>${i.rotulo}</b> ${i.nome} <i class="fas fa-check" aria-hidden="true"></i></button>`).join("") + `</div>`;
  }
  // botões [data-idioma] (a classe do botão ativo pode vir em data-classe-ativo) e listas [data-idioma-lista]
  function marcarBotoes() {
    const id = atual(), rot = IDIOMAS.find((i) => i.id === id).rotulo;
    document.querySelectorAll("[data-idioma]").forEach((b) => {
      b.classList.toggle(b.dataset.classeAtivo || "on", b.dataset.idioma === id);
      b.setAttribute("aria-pressed", b.dataset.idioma === id ? "true" : "false");
    });
    document.querySelectorAll(".nj-idioma-atual").forEach((el) => { el.textContent = rot; });
    document.querySelectorAll("select[data-idioma-lista]").forEach((s) => { s.value = id; });
  }
  function fecharMenus() {
    document.querySelectorAll(".nj-idioma.aberto").forEach((m) => {
      m.classList.remove("aberto");
      m.querySelector(".nj-idioma-btn").setAttribute("aria-expanded", "false");
    });
  }

  function montar() {
    document.querySelectorAll("header .navbar").forEach((nav) => {
      const logo = nav.querySelector(".logo");
      if (logo) { logo.setAttribute("translate", "no"); logo.classList.add("notranslate"); }
      if (!nav.querySelector(".nj-idioma")) {
        const sel = document.createElement("div");
        sel.className = "nj-idioma notranslate";
        sel.setAttribute("translate", "no");
        sel.innerHTML = seletorHTML();
        nav.appendChild(sel);
      }
    });
    marcarBotoes();
  }

  document.addEventListener("click", (ev) => {
    const abre = ev.target.closest(".nj-idioma-btn");
    if (abre) {
      const caixa = abre.parentElement, ia = !caixa.classList.contains("aberto");
      fecharMenus();
      if (ia) { caixa.classList.add("aberto"); abre.setAttribute("aria-expanded", "true"); }
      return;
    }
    // qualquer botão com data-idioma (cabeçalho ou menus de opções dos jogos) troca o idioma
    const b = ev.target.closest("[data-idioma]");
    fecharMenus();
    if (b) definir(b.dataset.idioma);
  });
  document.addEventListener("keydown", (ev) => { if (ev.key === "Escape") fecharMenus(); });
  document.addEventListener("change", (ev) => {
    if (ev.target.matches("select[data-idioma-lista]")) definir(ev.target.value);
  });

  window.NickIdioma = { atual, definir, IDIOMAS, seletorHTML, marcarBotoes };

  function iniciar() {
    montar();
    const id = atual();
    gravarCookie(id);                       // mantém o cookie igual ao idioma salvo
    if (id !== "pt") carregarTradutor();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar);
  else iniciar();
})();
