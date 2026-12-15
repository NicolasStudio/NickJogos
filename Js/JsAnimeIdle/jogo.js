import protagonistas from "./protagonistas.js";
import { iniciarOnline } from "./online.js";
import { novidades } from "./novidades.js";

// Colunas da tabela. Para adicionar uma nova dica, basta adicionar aqui
// (e o campo correspondente em protagonistas.js).
// tipo: "texto" (igual/diferente/parcial) ou "numero" (mostra seta pra cima/baixo)
const colunas = [
  { campo: "anime", titulo: "Anime", tipo: "texto" },
  { campo: "tipoAnime", titulo: "Tipo", tipo: "texto" },
  { campo: "genero", titulo: "Gênero", tipo: "texto" },
  { campo: "anoEstreia", titulo: "Ano de estreia", tipo: "numero" },
  { campo: "corPrincipal", titulo: "Cor principal", tipo: "texto" },
  { campo: "usaFerramentraPrincipal", titulo: "Ferramenta", tipo: "texto" },
  { campo: "energia", titulo: "Energia", tipo: "texto" },
  { campo: "vilao", titulo: "Vilão", tipo: "texto" },
  { campo: "redimido", titulo: "Vilão redimido", tipo: "texto" },
];

const $ = (id) => document.getElementById(id);
const campoBusca = $("campoBusca");
const listaSugestoes = $("sugestoes");
const cabecalho = $("cabecalho");
const palpitesEl = $("palpites");
const tentativasEl = $("tentativas");
const vitoriaEl = $("vitoria");
const porId = new Map(protagonistas.map((p) => [p.id, p]));
const ANIMES = [...new Set(protagonistas.map((p) => p.anime))];
// Personagens dos animes escolhidos (null ou lista vazia = todos)
function daPool(animes) {
  const s = animes && animes.length ? new Set(animes) : null;
  const lista = protagonistas.filter((p) => !s || s.has(p.anime));
  return lista.length ? lista : protagonistas; // anime que não existe mais = todos
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// ---------- Utilidades ----------

// Imagem que ainda nao foi enviada: mostra um "?" no lugar do icone de imagem quebrada
const SEM_IMAGEM = "data:image/svg+xml," + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#3b2a6e"/>' +
  '<text x="50" y="68" font-size="56" font-family="Impact,sans-serif" text-anchor="middle" fill="#ffd23f">?</text></svg>'
);
document.addEventListener("error", (e) => {
  const img = e.target;
  if (img.tagName !== "IMG" || img.src === SEM_IMAGEM) return;
  if (img.closest("#carrossel")) img.remove(); // na faixa do topo, so some
  else img.src = SEM_IMAGEM;
}, true);

// Remove acentos e deixa minúsculo, para a busca e comparação ignorarem isso
function normalizar(texto) {
  return String(texto)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

// "Kunai e Shuriken" -> ["kunai", "shuriken"]
function separarValores(valor) {
  return normalizar(valor)
    .split(/,| e /)
    .map((v) => v.trim())
    .filter(Boolean);
}

function compararTexto(palpite, certo) {
  if (normalizar(palpite) === normalizar(certo)) return "correto";
  const a = separarValores(palpite);
  const b = separarValores(certo);
  return a.some((v) => b.includes(v)) ? "parcial" : "errado";
}

function compararNumero(palpite, certo) {
  if (palpite === certo) return { estado: "correto", seta: "" };
  return { estado: "errado", seta: palpite < certo ? "maior" : "menor" };
}

// 83456 ms -> "1:23.4"
function fmtTempo(ms) {
  ms = Math.max(0, Math.round(ms || 0));
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}.${Math.floor((ms % 1000) / 100)}`;
}

function toast(msg) {
  const t = $("toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove("show"), 3500);
}

// Confirmação no estilo do jogo. Devolve uma Promise: true = confirmou, false = cancelou.
// Esc ou clicar fora cancela. O foco começa no Cancelar, para um Enter sem querer não confirmar.
function confirmar({ titulo, texto = "", ok = "Confirmar", cancelar = "Cancelar", icone = "❓" }) {
  const modal = $("modal");
  $("modalIcone").textContent = icone;
  $("modalTitulo").textContent = titulo;
  $("modalTexto").textContent = texto;
  $("modalTexto").classList.toggle("escondido", !texto);
  $("modalOk").textContent = ok;
  $("modalCancelar").textContent = cancelar;
  modal.classList.remove("escondido");
  $("modalCancelar").focus();
  return new Promise((resolve) => {
    const fechar = (resposta) => {
      modal.classList.add("escondido");
      $("modalOk").onclick = $("modalCancelar").onclick = modal.onclick = null;
      removeEventListener("keydown", teclas, true);
      resolve(resposta);
    };
    const teclas = (e) => {
      if (e.key === "Escape") { e.preventDefault(); fechar(false); }
    };
    $("modalOk").onclick = () => fechar(true);
    $("modalCancelar").onclick = () => fechar(false);
    modal.onclick = (e) => { if (e.target === modal) fechar(false); };
    addEventListener("keydown", teclas, true);
  });
}

// ---------- Seletor de animes ("Todos" ou um ou vários) ----------
// selecionados = lista de nomes de anime ou null (= todos)
function montarChips(el, selecionados, { aoMudar, somenteLeitura = false } = {}) {
  const todos = !selecionados || !selecionados.length || selecionados.length === ANIMES.length;
  const sel = new Set(todos ? [] : selecionados);
  const qtd = (a) => protagonistas.filter((p) => p.anime === a).length;
  el.classList.toggle("readonly", somenteLeitura);
  el.innerHTML = `<button data-anime="" class="${todos ? "on" : ""}">Todos <small>${protagonistas.length}</small></button>` +
    ANIMES.map((a) => `<button data-anime="${esc(a)}" class="${sel.has(a) ? "on" : ""}">${esc(a)} <small>${qtd(a)}</small></button>`).join("");
  el.querySelectorAll("button").forEach((b) => (b.disabled = somenteLeitura));
  el.onclick = (e) => {
    const b = e.target.closest("button");
    if (!b || somenteLeitura) return;
    const a = b.dataset.anime;
    let novo = null;
    if (a) {
      const s = new Set(sel);
      if (s.has(a)) s.delete(a); else s.add(a);
      novo = s.size && s.size < ANIMES.length ? ANIMES.filter((x) => s.has(x)) : null;
    }
    aoMudar(novo);
  };
}

// ---------- Telas ----------
const TELAS = ["inicio", "sala", "jogo", "resultado", "final"];
function mostrar(nome) {
  TELAS.forEach((t) => $("tela-" + t).classList.toggle("escondido", t !== nome));
  window.scrollTo({ top: 0 });
}

// Ajusta a tela de partida para o solo ou para o multijogador
function prepararTelaJogo({ solo, rodada, total }) {
  $("rodadaRotulo").textContent = solo ? "Partida" : "Rodada";
  $("rodadaTxt").textContent = solo ? `${Math.min(estado.jogadas, LIMITE_DIARIO)}/${LIMITE_DIARIO}` : `${rodada}/${total}`;
  $("corrida").classList.toggle("escondido", solo);
  $("acoesRodada").classList.toggle("escondido", solo);
}

// ---------- Rodada (a mesma mecânica no solo e no multijogador) ----------
// opções: { alvo, inicio (ms), agora() (relógio), palpitesSalvos, aoChutar(p, n, acertou, tempo), aoAcertar(n, tempo) }
let alvo = null;
let palpites = [];
let fimDeJogo = true;
let rodada = null;
let cronoId = null;
let poolBusca = protagonistas; // personagens que aparecem na busca (animes escolhidos)

function iniciarRodada(opcoes) {
  rodada = opcoes;
  alvo = opcoes.alvo;
  poolBusca = opcoes.pool || protagonistas;
  palpites = [];
  fimDeJogo = false;
  palpitesEl.innerHTML = "";
  listaSugestoes.innerHTML = "";
  vitoriaEl.classList.add("escondido");
  campoBusca.value = "";
  (opcoes.palpitesSalvos || []).forEach((p) => {
    palpites.push(p);
    palpitesEl.prepend(criarLinha(p));
  });
  atualizarTentativas();
  clearInterval(cronoId);
  cronoId = setInterval(tique, 100);
  tique();
}

// Cronômetro progressivo; antes da largada mostra a contagem "3, 2, 1"
function tique() {
  if (!rodada) return;
  const contagem = $("contagem");
  const falta = rodada.inicio - rodada.agora();
  if (falta > 0) {
    campoBusca.disabled = true;
    contagem.classList.remove("escondido");
    contagem.textContent = Math.ceil(falta / 1000);
    $("cronometro").textContent = fmtTempo(0);
    return;
  }
  if (!contagem.classList.contains("escondido")) {
    contagem.classList.add("escondido");
    if (!fimDeJogo) {
      campoBusca.disabled = false;
      campoBusca.focus();
    }
  }
  if (!fimDeJogo) $("cronometro").textContent = fmtTempo(rodada.agora() - rodada.inicio);
}

// Para tudo (sair da partida, fim da rodada no online)
function pararRodada() {
  clearInterval(cronoId);
  rodada = null;
  fimDeJogo = true;
  campoBusca.disabled = true;
  listaSugestoes.innerHTML = "";
  $("contagem").classList.add("escondido");
}

// Trava a busca mas deixa a tela como está (acertou ou desistiu no online)
function travarBusca() {
  fimDeJogo = true;
  campoBusca.disabled = true;
  listaSugestoes.innerHTML = "";
}

function chutar(personagem) {
  if (fimDeJogo || !rodada || palpites.includes(personagem)) return;
  if (rodada.agora() < rodada.inicio) return;

  palpites.push(personagem);
  campoBusca.value = "";
  listaSugestoes.innerHTML = "";
  atualizarTentativas();
  palpitesEl.prepend(criarLinha(personagem)); // palpite mais recente fica em cima

  // guarda a rodada antes de avisar: no online, o último acerto pode encerrar a rodada na hora
  const r = rodada, n = palpites.length;
  const acertou = personagem === alvo;
  const tempo = r.agora() - r.inicio;
  if (acertou) {
    travarBusca();
    $("cronometro").textContent = fmtTempo(tempo);
  }
  r.aoChutar?.(personagem, n, acertou, tempo);
  // espera a animação das células terminar
  if (acertou) setTimeout(() => { if (rodada === r) r.aoAcertar?.(n, tempo); }, (colunas.length + 1) * 250 + 400);
}

function montarCabecalho() {
  const titulos = ["Personagem", ...colunas.map((c) => c.titulo)];
  cabecalho.innerHTML = titulos.map((t) => `<div class="celula-titulo">${t}</div>`).join("");
}

function atualizarTentativas() {
  tentativasEl.innerHTML = palpites.length
    ? `Tentativas <strong>${palpites.length}</strong>`
    : "";
  // esconde o cabeçalho da tabela enquanto não houver palpites
  $("tabela").classList.toggle("vazia", !palpites.length);
}

// Faixa animada com os rostos dos personagens no topo da página
function montarCarrossel() {
  const faixa = $("carrossel");
  const embaralhados = [...protagonistas].sort(() => Math.random() - 0.5);
  // duplica a lista para a animação dar a volta sem "pulo"
  faixa.innerHTML = [...embaralhados, ...embaralhados]
    .map((p) => `<img src="${p.imagem}" alt="" loading="lazy">`)
    .join("");

  const totalAnimes = new Set(protagonistas.map((p) => p.anime)).size;
  $("contador").textContent = `${protagonistas.length} personagens · ${totalAnimes} animes`;
}

function criarLinha(personagem) {
  const linha = document.createElement("div");
  linha.className = "linha";

  // Célula da imagem
  const celImg = document.createElement("div");
  celImg.className = "celula imagem";
  celImg.innerHTML = `
    <img src="${personagem.imagem}" alt="${personagem.nome}">
    <span class="nome">${personagem.nome}</span>`;
  linha.appendChild(celImg);

  colunas.forEach((col, i) => {
    const valor = personagem[col.campo] ?? "?";
    const certo = alvo[col.campo];
    const cel = document.createElement("div");
    cel.className = "celula";

    let estado;
    if (col.tipo === "numero") {
      const r = compararNumero(valor, certo);
      estado = r.estado;
      if (r.seta) cel.classList.add("seta", r.seta);
    } else {
      estado = compararTexto(valor, certo);
    }

    cel.classList.add(estado);
    cel.innerHTML = `<span>${valor}</span>`;
    cel.style.animationDelay = `${(i + 1) * 250}ms`;
    linha.appendChild(cel);
  });

  return linha;
}

// Painel amarelo de "Acertou!" (solo e online)
function mostrarVitoria({ titulo = "Acertou!", imagem, html, botoes = true }) {
  $("vitoriaTitulo").textContent = titulo;
  const img = $("vitoriaImagem");
  img.classList.toggle("escondido", !imagem);
  if (imagem) img.src = imagem;
  $("vitoriaTexto").innerHTML = html;
  $("vitoriaBotoes").classList.toggle("escondido", !botoes);
  if (!botoes) $("vitoriaLimite").classList.add("escondido");
  vitoriaEl.classList.remove("escondido");
  vitoriaEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

// ---------- Solo: limite de partidas por dia ----------
// Guardado no navegador (localStorage). A partida em andamento também fica salva,
// assim recarregar a página não sorteia outro personagem nem gasta outra partida.

const LIMITE_DIARIO = 3;
const CHAVE_DIA = "animeIdle.dia";
const CHAVE_RECORDE = "animeIdle.recorde";
const CHAVE_ANIMES = "animeIdle.animes";

let soloAnimes = null;
try { soloAnimes = JSON.parse(localStorage.getItem(CHAVE_ANIMES)); } catch {}
// Com uma partida em andamento, os chips mostram os animes DELA e ficam travados:
// "Continuar partida" retoma a mesma partida, então trocar de anime ali não teria efeito.
function renderSoloChips() {
  const andamento = soloEmAndamento();
  montarChips($("soloAnimes"), andamento ? estado.atual.animes : soloAnimes, {
    somenteLeitura: andamento,
    aoMudar: (novo) => {
      soloAnimes = novo;
      localStorage.setItem(CHAVE_ANIMES, JSON.stringify(novo));
      renderSoloChips();
    },
  });
}

function hoje() {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

function lerEstado() {
  try {
    const e = JSON.parse(localStorage.getItem(CHAVE_DIA));
    if (e && e.data === hoje()) return e;
  } catch {}
  return { data: hoje(), jogadas: 0, atual: null };
}

function salvarEstado() {
  try {
    localStorage.setItem(CHAVE_DIA, JSON.stringify(estado));
  } catch {}
}

let estado = lerEstado();

// virou o dia com a página aberta? recomeça a contagem
// (uma partida que estava em andamento continua e conta como a 1ª do novo dia)
function conferirDia() {
  if (estado.data === hoje()) return;
  const emAndamento = estado.atual && !estado.atual.fim;
  estado = { data: hoje(), jogadas: emAndamento ? 1 : 0, atual: estado.atual };
  salvarEstado();
}

const partidasRestantes = () => Math.max(0, LIMITE_DIARIO - estado.jogadas);
const soloEmAndamento = () => estado.atual && !estado.atual.fim && porId.has(estado.atual.alvo);

function tempoAteAmanha() {
  const agora = new Date();
  const amanha = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + 1);
  const min = Math.ceil((amanha - agora) / 60000);
  const h = Math.floor(min / 60);
  return h ? `${h}h ${String(min % 60).padStart(2, "0")}min` : `${min}min`;
}

// Atualiza tudo que depende do limite: botão da tela inicial e botões do "Acertou!"
function atualizarSolo() {
  conferirDia();
  const restantes = partidasRestantes();
  const esgotado = restantes === 0;
  const andamento = soloEmAndamento();

  const info = $("partidasHoje");
  info.innerHTML = `Partidas hoje <strong>${Math.min(estado.jogadas, LIMITE_DIARIO)}/${LIMITE_DIARIO}</strong>`;
  info.classList.toggle("esgotado", esgotado);

  const btn = $("btnSolo");
  btn.disabled = esgotado && !andamento;
  btn.innerHTML = andamento ? '<i class="fas fa-play"></i> Continuar partida'
    : esgotado ? '<i class="fas fa-moon"></i> Volte amanhã' : '<i class="fas fa-play"></i> Jogar sozinho';
  $("soloAviso").textContent = andamento ? "Termine a partida em andamento para trocar de anime."
    : esgotado ? `Você já jogou as ${LIMITE_DIARIO} partidas de hoje. Novas partidas em ${tempoAteAmanha()}.` : "";
  renderSoloChips();

  const recorde = +localStorage.getItem(CHAVE_RECORDE);
  $("soloRecorde").textContent = recorde ? `🏆 Seu recorde: ${fmtTempo(recorde)}` : "";

  const novo = $("botaoNovoJogo");
  novo.disabled = esgotado;
  novo.textContent = esgotado ? "Volte amanhã" : `Jogar de novo (${restantes} restante${restantes === 1 ? "" : "s"})`;
  const aviso = $("vitoriaLimite");
  aviso.textContent = `Você já jogou as ${LIMITE_DIARIO} partidas de hoje. Novas partidas em ${tempoAteAmanha()}.`;
  if (!$("vitoriaBotoes").classList.contains("escondido")) aviso.classList.toggle("escondido", !esgotado);
}

function jogarSolo() {
  conferirDia();
  if (!soloEmAndamento()) {
    if (partidasRestantes() === 0) return atualizarSolo();
    const pool = daPool(soloAnimes);
    const p = pool[Math.floor(Math.random() * pool.length)];
    estado.jogadas++;
    estado.atual = { alvo: p.id, palpites: [], fim: false, inicio: Date.now() + 3000, animes: soloAnimes };
    salvarEstado();
  }
  const a = estado.atual;
  mostrar("jogo");
  prepararTelaJogo({ solo: true });
  iniciarRodada({
    alvo: porId.get(a.alvo),
    pool: daPool(a.animes),
    inicio: a.inicio,
    agora: Date.now,
    palpitesSalvos: a.palpites.map((id) => porId.get(id)).filter(Boolean),
    aoChutar: (p, n, acertou, tempo) => {
      a.palpites.push(p.id);
      if (acertou) { a.fim = true; a.tempo = tempo; }
      salvarEstado();
    },
    aoAcertar: vitoriaSolo,
  });
  atualizarSolo();
}

function vitoriaSolo(n, tempo) {
  const recorde = +localStorage.getItem(CHAVE_RECORDE);
  const novoRecorde = !recorde || tempo < recorde;
  if (novoRecorde) localStorage.setItem(CHAVE_RECORDE, Math.round(tempo));
  mostrarVitoria({
    imagem: alvo.imagem,
    html: `Era <strong>${esc(alvo.nome)}</strong>! Você acertou em <strong>${n}</strong> ${n === 1 ? "tentativa" : "tentativas"} e <strong>${fmtTempo(tempo)}</strong>.` +
      (novoRecorde ? " 🏆 Novo recorde!" : ` Seu recorde: ${fmtTempo(recorde)}.`),
  });
  atualizarSolo();
}

function voltarAoInicio() {
  pararRodada();
  mostrar("inicio");
  atualizarSolo();
}

// ---------- Busca / autocomplete ----------

function mostrarSugestoes() {
  const termo = normalizar(campoBusca.value);
  listaSugestoes.innerHTML = "";
  if (!termo || fimDeJogo) return;

  const resultados = poolBusca
    .filter((p) => !palpites.includes(p))
    .filter((p) => normalizar(p.nome).startsWith(termo)) // só nomes que COMEÇAM com o que foi digitado
    .sort((a, b) => normalizar(a.nome).localeCompare(normalizar(b.nome)));

  resultados.forEach((p, i) => {
    const li = document.createElement("li");
    if (i === 0) li.classList.add("ativo");
    li.innerHTML = `<img src="${p.imagem}" alt=""><span>${p.nome}</span>`;
    li.addEventListener("click", () => chutar(p));
    li.personagem = p;
    listaSugestoes.appendChild(li);
  });
}

campoBusca.addEventListener("input", mostrarSugestoes);

// Setas para navegar, Enter para escolher
campoBusca.addEventListener("keydown", (e) => {
  const itens = [...listaSugestoes.children];
  if (!itens.length) return;
  let idx = itens.findIndex((li) => li.classList.contains("ativo"));

  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    e.preventDefault();
    itens[idx]?.classList.remove("ativo");
    idx = e.key === "ArrowDown" ? (idx + 1) % itens.length : (idx - 1 + itens.length) % itens.length;
    itens[idx].classList.add("ativo");
    itens[idx].scrollIntoView({ block: "nearest" });
  } else if (e.key === "Enter") {
    e.preventDefault();
    chutar(itens[Math.max(idx, 0)].personagem);
  }
});

document.addEventListener("click", (e) => {
  if (!e.target.closest(".busca")) listaSugestoes.innerHTML = "";
});

// ---------- Multijogador ----------
const online = iniciarOnline({
  $, esc, fmtTempo, toast, confirmar, mostrar, porId, protagonistas, daPool, montarChips,
  iniciarRodada, pararRodada, travarBusca, mostrarVitoria, prepararTelaJogo, voltarAoInicio,
});

// ---------- Botões ----------
$("btnSolo").addEventListener("click", jogarSolo);
$("botaoNovoJogo").addEventListener("click", jogarSolo);
$("botaoMenu").addEventListener("click", voltarAoInicio);
$("btnSairJogo").addEventListener("click", () => {
  if (online.ativo) online.confirmarSaida();
  else voltarAoInicio(); // a partida solo fica salva: dá para continuar depois
});

// ---------- Novidades ----------
// A bolinha vermelha aparece até a pessoa abrir a lista depois da atualização mais recente.
// Guarda data + título da última vista, então duas atualizações no mesmo dia também contam.
const CHAVE_NOVIDADES = "animeIdle.novidadeVista";
const chaveNovidade = (n) => (n ? `${n.data}|${n.titulo}` : "");
const ultimaNovidade = chaveNovidade(novidades[0]);
// quantas do topo da lista a pessoa ainda não viu (primeira visita ou desconhecida: só a mais recente)
function qtdNaoVistas() {
  const i = novidades.findIndex((n) => chaveNovidade(n) === localStorage.getItem(CHAVE_NOVIDADES));
  return i >= 0 ? i : 1;
}
function fmtData(iso) {
  const [a, m, d] = iso.split("-");
  return `${d}/${m}/${a}`;
}
function abrirNovidades() {
  const naoVistas = qtdNaoVistas();
  $("novidadesLista").innerHTML = novidades.map((n, i) => `
    <article class="novidade">
      <div class="novidade-topo">
        <span class="novidade-data">${fmtData(n.data)}</span>
        ${i < naoVistas ? '<span class="novidade-tag">Novo</span>' : ""}
      </div>
      <h3>${esc(n.titulo)}</h3>
      <ul>${n.itens.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>
    </article>`).join("");
  $("modalNovidades").classList.remove("escondido");
  $("novidadesLista").scrollTop = 0;
  $("novidadesFechar").focus();
  localStorage.setItem(CHAVE_NOVIDADES, ultimaNovidade);
  $("pontoNovo").classList.add("escondido");
}
function fecharNovidades() {
  if ($("modalNovidades").classList.contains("escondido")) return;
  $("modalNovidades").classList.add("escondido");
  $("btnNovidades").focus();
}
$("btnNovidades").addEventListener("click", abrirNovidades);
$("novidadesFechar").addEventListener("click", fecharNovidades);
$("modalNovidades").addEventListener("click", (e) => { if (e.target === e.currentTarget) fecharNovidades(); });
addEventListener("keydown", (e) => { if (e.key === "Escape") fecharNovidades(); });
$("pontoNovo").classList.toggle("escondido", !ultimaNovidade || qtdNaoVistas() === 0);

montarCarrossel();
montarCabecalho();
renderSoloChips();
mostrar("inicio");
atualizarSolo();
online.aoCarregar();
// mantém o "novas partidas em..." em dia e libera o botão quando virar o dia
setInterval(atualizarSolo, 30000);
