// Modo BRASIL — adivinhe a cidade e o estado em que você está.
//
// Para adicionar um local, coloque uma nova linha dentro de "locais":
//   [latitude, longitude, "Nome que aparece no resultado"],
// Dica: use um ponto que tenha Street View (no Google Maps, arraste o bonequinho até a rua
// e copie as coordenadas da URL).

(window.MODOS = window.MODOS || []).push({
  id: "brasil",         // não mude: é usado para guardar o recorde
  nome: "Brasil",
  icone: "🦜",
  imagem: "Img/ImagemGeoChute/modo-brasil.webp", // ícone do cartão (se faltar, usa o emoji acima)
  descricao: "Cidades e estados",   // texto pequeno no cartão do menu
  regra: "Você está em alguma cidade do Brasil. Marque o ponto mais perto possível — como as distâncias são menores, errar por pouco já custa pontos.", // explicação que aparece no balão (tooltip) do modo
  escala: 350,
  mapa: { centro: [-14, -52], zoom: 3 },
  locais: [
    [-23.56080, -46.65590, "São Paulo, SP"],
    [-22.97050, -43.18285, "Rio de Janeiro, RJ"],
    [-15.79360, -47.88220, "Brasília, DF"],
    [-13.0100, -38.5320, "Salvador, BA"],
    [-8.1190, -34.8990, "Recife, PE"],
    [-3.7250, -38.4950, "Fortaleza, CE"],
    [-19.93200, -43.93864, "Belo Horizonte, MG"],
    [-25.42840, -49.27100, "Curitiba, PR"],
    [-30.0277, -51.2287, "Porto Alegre, RS"],
    [-27.59500, -48.54732, "Florianópolis, SC"],
    [-3.1300, -60.0230, "Manaus, AM"],
    [-1.4550, -48.5030, "Belém, PA"],
    [-16.67940, -49.25500, "Goiânia, GO"],
    [-5.8800, -35.1750, "Natal, RN"],
    [-7.11560, -34.82500, "João Pessoa, PB"],
    [-9.6660, -35.7150, "Maceió, AL"],
    [-2.5300, -44.3000, "São Luís, MA"],
    [-20.4630, -54.6200, "Campo Grande, MS"],
    [-15.6000, -56.1000, "Cuiabá, MT"],
    [-20.31400, -40.29250, "Vitória, ES"],
    [-5.0900, -42.8030, "Teresina, PI"],
    [-10.9800, -37.0500, "Aracaju, SE"],
    [-29.3790, -50.8760, "Gramado, RS"],
    [-25.5160, -54.5850, "Foz do Iguaçu, PR"],
    [-20.38350, -43.50140, "Ouro Preto, MG"],
    [-23.96940, -46.33300, "Santos, SP"],
    [-22.90440, -47.06000, "Campinas, SP"],
    [-8.7612, -63.9004, "Porto Velho, RO"],
    [-10.1840, -48.3340, "Palmas, TO"],
    [0.0340, -51.0500, "Macapá, AP"],
    [2.8200, -60.6730, "Boa Vista, RR"],
    [-9.9750, -67.8100, "Rio Branco, AC"],
  ],
});
