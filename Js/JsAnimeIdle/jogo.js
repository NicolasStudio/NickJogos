import protagonistas from "./protagonistas.js";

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

const campoBusca = document.getElementById("campoBusca");
const listaSugestoes = document.getElementById("sugestoes");
const cabecalho = document.getElementById("cabecalho");
const palpitesEl = document.getElementById("palpites");
const tentativasEl = document.getElementById("tentativas");
const vitoriaEl = document.getElementById("vitoria");

let alvo;
let palpites = [];
let fimDeJogo = false;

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

// ---------- Limite de partidas por dia ----------
// Guardado no navegador (localStorage). A partida em andamento também fica salva,
// assim recarregar a página não sorteia outro personagem nem gasta outra partida.

const LIMITE_DIARIO = 3;
const CHAVE_DIA = "animeIdle.dia";
const porId = new Map(protagonistas.map((p) => [p.id, p]));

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

function partidasRestantes() {
  return Math.max(0, LIMITE_DIARIO - estado.jogadas);
}

function tempoAteAmanha() {
  const agora = new Date();
  const amanha = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + 1);
  const min = Math.ceil((amanha - agora) / 60000);
  const h = Math.floor(min / 60);
  return h ? `${h}h ${String(min % 60).padStart(2, "0")}min` : `${min}min`;
}

function atualizarLimite() {
  conferirDia();
  const esgotado = partidasRestantes() === 0;
  const info = document.getElementById("partidasHoje");
  info.innerHTML = `Partidas hoje <strong>${Math.min(estado.jogadas, LIMITE_DIARIO)}/${LIMITE_DIARIO}</strong>`;
  info.classList.toggle("esgotado", esgotado);

  const botao = document.getElementById("botaoNovoJogo");
  const aviso = document.getElementById("vitoriaLimite");
  botao.disabled = esgotado;
  botao.textContent = esgotado ? "Volte amanhã" : `Jogar de novo (${partidasRestantes()} restante${partidasRestantes() === 1 ? "" : "s"})`;
  aviso.classList.toggle("escondido", !esgotado);
  aviso.textContent = `Você já jogou as ${LIMITE_DIARIO} partidas de hoje. Novas partidas em ${tempoAteAmanha()}.`;
}

// ---------- Jogo ----------

function limparTela() {
  palpites = [];
  fimDeJogo = false;
  palpitesEl.innerHTML = "";
  listaSugestoes.innerHTML = "";
  vitoriaEl.classList.add("escondido");
  campoBusca.disabled = false;
  campoBusca.value = "";
}

function novoJogo() {
  conferirDia();
  if (partidasRestantes() === 0) {
    atualizarLimite();
    return;
  }
  alvo = protagonistas[Math.floor(Math.random() * protagonistas.length)];
  estado.jogadas++;
  estado.atual = { alvo: alvo.id, palpites: [], fim: false };
  salvarEstado();
  limparTela();
  atualizarTentativas();
  atualizarLimite();
  campoBusca.focus();
}

// Volta a partida salva de hoje (em andamento ou já terminada)
function restaurarJogo() {
  const atual = estado.atual;
  alvo = atual && porId.get(atual.alvo);
  if (!alvo) return false;
  limparTela();
  palpites = atual.palpites.map((id) => porId.get(id)).filter(Boolean);
  palpites.forEach((p) => palpitesEl.prepend(criarLinha(p)));
  atualizarTentativas();
  atualizarLimite();
  if (atual.fim) {
    fimDeJogo = true;
    campoBusca.disabled = true;
    mostrarVitoria(false);
  }
  return true;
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
  document.getElementById("tabela").classList.toggle("vazia", !palpites.length);
}

// Faixa animada com os rostos dos personagens no topo da página
function montarCarrossel() {
  const faixa = document.getElementById("carrossel");
  const embaralhados = [...protagonistas].sort(() => Math.random() - 0.5);
  // duplica a lista para a animação dar a volta sem "pulo"
  faixa.innerHTML = [...embaralhados, ...embaralhados]
    .map((p) => `<img src="${p.imagem}" alt="" loading="lazy">`)
    .join("");

  const totalAnimes = new Set(protagonistas.map((p) => p.anime)).size;
  document.getElementById("contador").textContent =
    `${protagonistas.length} personagens · ${totalAnimes} animes`;
}

function chutar(personagem) {
  if (fimDeJogo || palpites.includes(personagem)) return;

  palpites.push(personagem);
  estado.atual.palpites.push(personagem.id);
  if (personagem === alvo) estado.atual.fim = true;
  salvarEstado();
  campoBusca.value = "";
  listaSugestoes.innerHTML = "";
  atualizarTentativas();

  const linha = criarLinha(personagem);
  palpitesEl.prepend(linha); // palpite mais recente fica em cima

  if (personagem === alvo) {
    fimDeJogo = true;
    campoBusca.disabled = true;
    // espera a animação das células terminar
    const atraso = (colunas.length + 1) * 250 + 400;
    setTimeout(mostrarVitoria, atraso);
  }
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

function mostrarVitoria(rolar = true) {
  document.getElementById("vitoriaImagem").src = alvo.imagem;
  document.getElementById("vitoriaTexto").innerHTML =
    `Era <strong>${alvo.nome}</strong>! Você acertou em <strong>${palpites.length}</strong> ${palpites.length === 1 ? "tentativa" : "tentativas"}.`;
  atualizarLimite();
  vitoriaEl.classList.remove("escondido");
  if (rolar) vitoriaEl.scrollIntoView({ behavior: "smooth" });
}

// ---------- Busca / autocomplete ----------

function mostrarSugestoes() {
  const termo = normalizar(campoBusca.value);
  listaSugestoes.innerHTML = "";
  if (!termo || fimDeJogo) return;

  const resultados = protagonistas
    .filter((p) => !palpites.includes(p))
    .filter((p) => normalizar(p.nome).includes(termo))
    .sort((a, b) => normalizar(a.nome).indexOf(termo) - normalizar(b.nome).indexOf(termo));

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

document.getElementById("botaoNovoJogo").addEventListener("click", novoJogo);

montarCarrossel();
montarCabecalho();
if (!restaurarJogo()) novoJogo();
// mantém o "novas partidas em..." em dia e libera o botão quando virar o dia
setInterval(atualizarLimite, 30000);
