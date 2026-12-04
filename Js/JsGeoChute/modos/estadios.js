// Modo ESTÁDIOS — você está em (ou na frente de) um estádio famoso. Em que cidade ele fica?
//
// Como no modo Capitais, basta clicar dentro da cidade certa: qualquer palpite a até
// "raioAcerto" km do estádio vale a pontuação máxima.
//
// Para adicionar um estádio, coloque uma nova linha dentro de "locais":
//   [latitude, longitude, "Estádio — Cidade, País"],
// Dica: use um ponto com Street View no estádio ou na rua em frente (no Google Maps,
// arraste o bonequinho até lá e copie as coordenadas da URL).

(window.MODOS = window.MODOS || []).push({
  id: "estadios",       // não mude: é usado para guardar o recorde
  nome: "Estádios",
  icone: "🏟️",
  imagem: "Img/ImagemGeoChute/modo-estadios.webp", // ícone do cartão (se faltar, usa o emoji acima)
  descricao: "Estádios famosos",   // texto pequeno no cartão do menu
  regra: "Você está em um estádio famoso — dentro dele ou na rua em frente. Clique em qualquer lugar da cidade do estádio (até 15 km) e ganhe 5.000. Errou a cidade? No máximo 3.000, caindo com a distância.", // explicação que aparece no balão (tooltip) do modo
  raioAcerto: 15,       // km — clicou dentro da cidade (até essa distância) = pontuação máxima
  escala: 800,          // km — fora da cidade, os pontos caem com a distância
  tituloAcerto: "🎯 Achou o estádio!",
  tituloErro: "😅 Cidade errada...",
  mapa: { centro: [20, 0], zoom: 1 },
  locais: [
    [-22.9122, -43.2302, "Maracanã — Rio de Janeiro, Brasil"],
    [-23.6000, -46.7200, "MorumBIS — São Paulo, Brasil"],
    [-19.8659, -43.9711, "Mineirão — Belo Horizonte, Brasil"],
    [-23.5453, -46.4742, "Neo Química Arena — São Paulo, Brasil"],
    [-23.5275, -46.6787, "Allianz Parque — São Paulo, Brasil"],
    [-25.4480, -49.2760, "Arena da Baixada — Curitiba, Brasil"],
    [-30.0655, -51.2359, "Beira-Rio — Porto Alegre, Brasil"],
    [-29.9739, -51.1948, "Arena do Grêmio — Porto Alegre, Brasil"],
    [-12.9787, -38.5045, "Arena Fonte Nova — Salvador, Brasil"],
    [-3.8071, -38.5224, "Castelão — Fortaleza, Brasil"],
    [-15.7835, -47.8992, "Mané Garrincha — Brasília, Brasil"],
    [-23.9510, -46.3388, "Vila Belmiro — Santos, Brasil"],
    [-22.8909, -43.2283, "São Januário — Rio de Janeiro, Brasil"],
    [-34.6347, -58.3650, "La Bombonera — Buenos Aires, Argentina"],
    [-34.5453, -58.4498, "Monumental de Núñez — Buenos Aires, Argentina"],
    [-34.8945, -56.1527, "Estádio Centenário — Montevidéu, Uruguai"],
    [-33.4625, -70.6110, "Estádio Nacional — Santiago, Chile"],
    [4.6452, -74.0790, "El Campín — Bogotá, Colômbia"],
    [-12.0670, -77.0335, "Estádio Nacional — Lima, Peru"],
    [19.3029, -99.1505, "Estádio Azteca — Cidade do México, México"],
    [40.8135, -74.0745, "MetLife Stadium — Nova Jersey, EUA"],
    [34.1613, -118.1676, "Rose Bowl — Pasadena, EUA"],
    [33.9535, -118.3392, "SoFi Stadium — Los Angeles, EUA"],
    [49.2775, -123.1095, "BC Place — Vancouver, Canadá"],
    [41.3809, 2.1228, "Camp Nou — Barcelona, Espanha"],
    [40.4531, -3.6883, "Santiago Bernabéu — Madri, Espanha"],
    [40.4362, -3.5995, "Metropolitano — Madri, Espanha"],
    [39.4746, -0.3583, "Mestalla — Valência, Espanha"],
    [37.3845, -5.9712, "Sánchez-Pizjuán — Sevilha, Espanha"],
    [43.2643, -2.9505, "San Mamés — Bilbau, Espanha"],
    [53.4627, -2.2895, "Old Trafford — Manchester, Inglaterra"],
    [53.4840, -2.1980, "Etihad Stadium — Manchester, Inglaterra"],
    [53.4308, -2.9608, "Anfield — Liverpool, Inglaterra"],
    [51.5560, -0.2796, "Wembley — Londres, Inglaterra"],
    [51.5546, -0.1095, "Emirates Stadium — Londres, Inglaterra"],
    [51.4823, -0.1900, "Stamford Bridge — Londres, Inglaterra"],
    [51.6043, -0.0664, "Tottenham Hotspur Stadium — Londres, Inglaterra"],
    [55.8497, -4.2055, "Celtic Park — Glasgow, Escócia"],
    [48.2188, 11.6247, "Allianz Arena — Munique, Alemanha"],
    [51.4926, 7.4519, "Signal Iduna Park — Dortmund, Alemanha"],
    [52.5147, 13.2395, "Estádio Olímpico — Berlim, Alemanha"],
    [45.4781, 9.1240, "San Siro — Milão, Itália"],
    [41.9341, 12.4547, "Estádio Olímpico — Roma, Itália"],
    [45.1096, 7.6413, "Allianz Stadium — Turim, Itália"],
    [40.8279, 14.1931, "Estádio Diego Maradona — Nápoles, Itália"],
    [48.8414, 2.2530, "Parc des Princes — Paris, França"],
    [48.9245, 2.3602, "Stade de France — Saint-Denis, França"],
    [43.2699, 5.3958, "Vélodrome — Marselha, França"],
    [38.7527, -9.1847, "Estádio da Luz — Lisboa, Portugal"],
    [41.1618, -8.5839, "Estádio do Dragão — Porto, Portugal"],
    [38.7612, -9.1609, "Estádio José Alvalade — Lisboa, Portugal"],
    [52.3144, 4.9419, "Johan Cruijff ArenA — Amsterdã, Holanda"],
    [51.8939, 4.5231, "De Kuip — Roterdã, Holanda"],
    [47.5030, 19.0980, "Puskás Aréna — Budapeste, Hungria"],
    [55.7158, 37.5537, "Luzhniki — Moscou, Rússia"],
    [-26.2348, 27.9824, "Soccer City — Joanesburgo, África do Sul"],
    [35.9030, 139.7175, "Saitama Stadium — Saitama, Japão"],
    [37.5683, 126.8972, "Estádio da Copa de Seul — Seul, Coreia do Sul"],
    [25.4207, 51.4904, "Estádio Lusail — Lusail, Catar"],
    [25.2637, 51.4482, "Estádio Khalifa — Doha, Catar"],
    [-37.8200, 144.9834, "Melbourne Cricket Ground — Melbourne, Austrália"],
    [-33.8465, 151.0640, "Stadium Australia — Sydney, Austrália"],
  ],
});
