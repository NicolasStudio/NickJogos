// Novidades do Anime Idle (aparecem no botão "Novidades" do topo).
//
// Para registrar uma atualização, adicione um bloco NO TOPO da lista:
//   {
//     data: "AAAA-MM-DD",          // a data também decide a bolinha de "novo"
//     titulo: "Resumo curto",
//     itens: ["O que mudou", "+5 personagens de Yu-Gi-Oh!: Fulano, Ciclano…"],
//   },
// Quem ainda não viu a atualização mais recente vê uma bolinha vermelha no botão.

export const novidades = [
  {
    data: "2026-12-09",
    titulo: "Multijogador online",
    itens: [
      "Novo modo Multijogador: crie uma sala e chame os amigos pelo código ou link de convite",
      "Todos contra todos: o mesmo personagem para todo mundo e quem acertar mais rápido fica na frente",
      "O host escolhe os animes e o número de rodadas (5, 10 ou 15)",
      "Cronômetro no lugar do tempo limite e placar final pelo menor tempo total",
      "No Solo agora dá para escolher os animes e o jogo guarda o seu melhor tempo",
      "Saíram Sword Art Online, Digimon e Chaotic",
    ],
  },
  {
    data: "2026-12-03",
    titulo: "+28 personagens e limite diário",
    itens: [
      "+10 de Naruto, +9 de Demon Slayer (anime novo!) e +6 de Dragon Ball",
      "Limite de 3 partidas por dia no Solo",
    ],
  },
  {
    data: "2026-12-02",
    titulo: "+46 personagens",
    itens: [
      "+15 de One Piece, +12 de Pokémon (anime novo!), +10 de Naruto e +9 de Dragon Ball",
      "Imagens dos personagens mais nítidas",
    ],
  },
  {
    data: "2026-11-29",
    titulo: "Lançamento do Anime Idle",
    itens: ["Adivinhe o personagem de anime pelas dicas de cada palpite"],
  },
];
