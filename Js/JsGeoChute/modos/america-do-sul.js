// Modo AMÉRICA DO SUL — adivinhe em qual país da América do Sul você está.
//
// Para adicionar um local, coloque uma nova linha dentro de "locais":
//   [latitude, longitude, "Nome que aparece no resultado"],
// Dica: use um ponto que tenha Street View (no Google Maps, arraste o bonequinho até a rua
// e copie as coordenadas da URL).

(window.MODOS = window.MODOS || []).push({
  id: "america-sul",
  nome: "América do Sul",
  icone: "🏔️",
  imagem: "Img/ImagemGeoChute/modo-america-do-sul.webp", // ícone do cartão (se faltar, usa o emoji acima)
  descricao: "Dos Andes à Amazônia",   // texto pequeno no cartão do menu
  regra: "Você está em algum lugar da América do Sul. Marque o ponto mais perto possível — a pontuação é mais exigente que no modo América.", // explicação que aparece no balão (tooltip) do modo
  escala: 600,
  mapa: { centro: [-22, -62], zoom: 3 },
  locais: [
    [-23.56080, -46.65590, "São Paulo, Brasil"],
    [-22.97050, -43.18285, "Rio de Janeiro, Brasil"],
    [-15.79360, -47.88220, "Brasília, Brasil"],
    [-13.0100, -38.5320, "Salvador, Brasil"],
    [-8.1190, -34.8990, "Recife, Brasil"],
    [-30.0277, -51.2287, "Porto Alegre, Brasil"],
    [-3.1300, -60.0230, "Manaus, Brasil"],
    [-34.60370, -58.38233, "Buenos Aires, Argentina"],
    [-31.41610, -64.18330, "Córdoba, Argentina"],
    [-32.94740, -60.63930, "Rosário, Argentina"],
    [-32.8895, -68.8458, "Mendoza, Argentina"],
    [-24.78770, -65.41060, "Salta, Argentina"],
    [-41.13410, -71.31030, "Bariloche, Argentina"],
    [-54.8019, -68.3030, "Ushuaia, Argentina"],
    [-33.43720, -70.65050, "Santiago, Chile"],
    [-33.0472, -71.6127, "Valparaíso, Chile"],
    [-36.82640, -73.04980, "Concepción, Chile"],
    [-29.9045, -71.2489, "La Serena, Chile"],
    [-23.6509, -70.3975, "Antofagasta, Chile"],
    [-12.12050, -77.03000, "Lima, Peru"],
    [-13.51640, -71.97850, "Cusco, Peru"],
    [-16.3989, -71.5370, "Arequipa, Peru"],
    [-8.11100, -79.02880, "Trujillo, Peru"],
    [4.6533, -74.0563, "Bogotá, Colômbia"],
    [6.24480, -75.58120, "Medellín, Colômbia"],
    [3.4516, -76.5320, "Cali, Colômbia"],
    [10.42420, -75.55000, "Cartagena, Colômbia"],
    [-0.1807, -78.4678, "Quito, Equador"],
    [-2.1894, -79.8891, "Guayaquil, Equador"],
    [-2.89800, -79.00450, "Cuenca, Equador"],
    [-16.4990, -68.1340, "La Paz, Bolívia"],
    [-17.7833, -63.1821, "Santa Cruz de la Sierra, Bolívia"],
    [-17.39350, -66.15637, "Cochabamba, Bolívia"],
    [-19.0478, -65.2596, "Sucre, Bolívia"],
    [-34.9060, -56.1910, "Montevidéu, Uruguai"],
    [-34.9620, -54.9440, "Punta del Este, Uruguai"],
    [-34.4711, -57.8440, "Colônia do Sacramento, Uruguai"],
  ],
});
