// =============================================================
//  GeoChute — mapa em outra janela
// -------------------------------------------------------------
//  Esta página é aberta pelo jogo (window.open). Ela não tem regra nenhuma:
//  só mostra o que o jogo manda (pins, posição da rodada, botão de chutar)
//  e devolve para o jogo o clique e o "Chutar!". Quem decide tudo é a janela do jogo.
// =============================================================
(() => {
  const $ = (id) => document.getElementById(id);
  const jogo = window.opener && !window.opener.closed && window.opener.WA && window.opener.WA.janela;

  function aviso(txt) { $("janela-aviso").textContent = txt; $("janela-aviso").classList.toggle("show", !!txt); }
  if (!jogo) {
    aviso("Abra esta janela pelo botão do GeoChute, durante uma partida.");
    $("janela-chutar").classList.add("hidden");
    $("janela-voltar").onclick = () => window.close();
    return;
  }

  const mapa = L.map("janela-map", {
    zoomControl: true, attributionControl: true, minZoom: 1,
    zoomSnap: 0.25, zoomDelta: 0.5, wheelPxPerZoomLevel: 120,
    maxBounds: jogo.WORLD_BOUNDS, maxBoundsViscosity: 1.0,
  });
  L.tileLayer(jogo.TILE_URL, { attribution: jogo.TILE_ATTR, subdomains: "0123", maxZoom: 20, noWrap: true, bounds: jogo.WORLD_BOUNDS }).addTo(mapa);
  // zoom mínimo = o mundo preenche a janela inteira
  const ajustarZoomMin = () => {
    const { x, y } = mapa.getSize();
    if (!x || !y) return;
    const z = Math.ceil(Math.log2(Math.max(x, y) / 256) * 4) / 4;
    mapa.setMinZoom(Math.max(0, z));
    if (mapa._loaded && mapa.getZoom() < z) mapa.setZoom(z, { animate: false });
  };
  mapa.setView([20, 0], 2);
  ajustarZoomMin();
  mapa.on("resize", ajustarZoomMin);

  const camada = L.layerGroup().addTo(mapa);
  let jogando = false;

  mapa.on("click", (e) => { if (jogando) jogo.clique(e.latlng.lat, e.latlng.lng); });
  $("janela-chutar").onclick = () => jogo.chutar();
  $("janela-voltar").onclick = () => window.close();
  document.addEventListener("keydown", (e) => {
    if ((e.code === "Space" || e.code === "Enter") && !e.target.closest("button")) { e.preventDefault(); jogo.chutar(); }
  });
  window.addEventListener("beforeunload", () => { try { jogo.fechou(); } catch {} });

  // o que o jogo chama
  const api = {
    atualizar({ pins, botao, jogando: j }) {
      jogando = j;
      camada.clearLayers();
      pins.forEach((p) => {
        const m = L.marker([p.lat, p.lng], {
          icon: L.divIcon({ className: "", html: p.html, iconSize: p.size, iconAnchor: p.anchor, tooltipAnchor: [0, -14] }),
          opacity: p.opacity == null ? 1 : p.opacity, zIndexOffset: p.z, interactive: !!p.dica,
        }).addTo(camada);
        if (p.dica) m.bindTooltip(p.dica);
        // clicar em cima de um pin também marca o chute naquele ponto
        m.on("click", (ev) => { if (jogando) { const ll = mapa.mouseEventToLatLng(ev.originalEvent); jogo.clique(ll.lat, ll.lng); } });
      });
      $("janela-chutar").textContent = botao.texto;
      $("janela-chutar").disabled = botao.desligado || !j;
      aviso(j ? "" : "Aguardando a próxima rodada… veja o resultado na janela do jogo.");
      document.title = j ? "GeoChute - Mapa" : "GeoChute - Mapa (aguardando)";
    },
    verRodada(centro, zoom) { mapa.setView(centro, Math.max(zoom, mapa.getMinZoom()), { animate: false }); },
  };
  jogo.conectar(api);

  // se o jogo for fechado, esta janela não tem mais o que fazer
  setInterval(() => { if (!window.opener || window.opener.closed) { aviso("O jogo foi fechado."); $("janela-chutar").disabled = true; } }, 1000);
})();
