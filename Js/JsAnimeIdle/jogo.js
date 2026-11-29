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

// ---------- Jogo ----------

function novoJogo() {
  alvo = protagonistas[Math.floor(Math.random() * protagonistas.length)];
  palpites = [];
  fimDeJogo = false;
  palpitesEl.innerHTML = "";
  vitoriaEl.classList.add("escondido");
  campoBusca.disabled = false;
  campoBusca.value = "";
  atualizarTentativas();
  campoBusca.focus();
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

function mostrarVitoria() {
  document.getElementById("vitoriaImagem").src = alvo.imagem;
  document.getElementById("vitoriaTexto").innerHTML =
    `Era <strong>${alvo.nome}</strong>! Você acertou em <strong>${palpites.length}</strong> ${palpites.length === 1 ? "tentativa" : "tentativas"}.`;
  vitoriaEl.classList.remove("escondido");
  vitoriaEl.scrollIntoView({ behavior: "smooth" });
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
novoJogo();
