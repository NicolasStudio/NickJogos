// =============================================================
//  Pintando o 7 — palavras para desenhar, por tema
//  (fáceis de desenhar; o host escolhe os temas na sala)
// =============================================================
window.P7_TEMAS = {
  "Animais": [
    "Cachorro", "Gato", "Vaca", "Cavalo", "Porco", "Galinha", "Pato", "Ovelha", "Bode", "Coelho",
    "Rato", "Burro", "Peru", "Pintinho", "Ganso", "Elefante", "Girafa", "Leão", "Tigre", "Zebra",
    "Macaco", "Cobra", "Jacaré", "Urso", "Canguru", "Camelo", "Hipopótamo", "Rinoceronte", "Lobo", "Raposa",
    "Esquilo", "Panda", "Coala", "Preguiça", "Tamanduá", "Coruja", "Papagaio", "Tucano", "Flamingo", "Pinguim",
    "Morcego", "Tartaruga", "Sapo", "Peixe", "Tubarão", "Baleia", "Polvo", "Caranguejo", "Estrela-do-mar", "Água-viva",
    "Golfinho", "Cavalo-marinho", "Lagosta", "Foca", "Camarão", "Lula", "Ostra", "Peixe-palhaço", "Borboleta", "Abelha",
    "Formiga", "Aranha", "Joaninha", "Caracol", "Minhoca", "Mosquito", "Barata", "Grilo", "Mosca", "Libélula",
    "Lagarta", "Vaga-lume", "Escorpião",
  ],
  "Comidas": [
    "Banana", "Maçã", "Uva", "Melancia", "Abacaxi", "Morango", "Laranja", "Limão", "Cereja", "Coco",
    "Pera", "Manga", "Kiwi", "Abacate", "Pêssego", "Cenoura", "Milho", "Tomate", "Brócolis", "Cebola",
    "Alho", "Pimenta", "Cogumelo", "Abóbora", "Batata", "Alface", "Pepino", "Berinjela", "Ervilha", "Beterraba",
    "Sorvete", "Bolo", "Brigadeiro", "Pirulito", "Chocolate", "Biscoito", "Rosquinha", "Pudim", "Cupcake", "Picolé",
    "Algodão-doce", "Bala", "Chiclete", "Torta", "Mel", "Pizza", "Hambúrguer", "Cachorro-quente", "Batata frita", "Pipoca",
    "Pastel", "Coxinha", "Pão de queijo", "Pão", "Queijo", "Ovo frito", "Arroz", "Feijão", "Macarrão", "Sushi",
    "Taco", "Sanduíche", "Panqueca", "Churrasco", "Espetinho", "Salsicha", "Açaí", "Torrada", "Tapioca", "Café",
    "Leite", "Suco", "Refrigerante",
  ],
  "Objetos": [
    "Cadeira", "Mesa", "Cama", "Sofá", "Escada", "Porta", "Janela", "Espelho", "Vassoura", "Balde",
    "Geladeira", "Ventilador", "Televisão", "Controle remoto", "Lâmpada", "Vela", "Chave", "Cadeado", "Relógio", "Guarda-chuva",
    "Garrafa", "Copo", "Xícara", "Panela", "Garfo", "Colher", "Faca", "Prato", "Pente", "Escova de dentes",
    "Sabonete", "Toalha", "Martelo", "Prego", "Serrote", "Lápis", "Caneta", "Borracha", "Régua", "Livro",
    "Mochila", "Tesoura", "Caderno", "Apontador", "Cola", "Estojo", "Giz", "Lousa", "Globo", "Calculadora",
    "Celular", "Computador", "Fone de ouvido", "Câmera", "Robô", "Tablet", "Teclado", "Mouse", "Impressora", "Antena",
    "Pilha", "Tomada", "Drone", "Satélite", "Pen drive",
  ],
  "Roupas e brinquedos": [
    "Óculos", "Chapéu", "Boné", "Sapato", "Meia", "Camiseta", "Calça", "Luva", "Anel", "Coroa",
    "Vestido", "Saia", "Cachecol", "Gravata", "Bota", "Chinelo", "Bermuda", "Colar", "Brinco", "Relógio de pulso",
    "Balão", "Pipa", "Bola", "Dado", "Ioiô", "Pião", "Boneca", "Carrinho", "Ursinho", "Patinete",
    "Violão", "Bateria", "Piano", "Microfone", "Trombeta", "Tambor", "Flauta", "Presente", "Quebra-cabeça", "Videogame",
    "Tabuleiro",
  ],
  "Lugares": [
    "Praia", "Montanha", "Vulcão", "Ilha", "Deserto", "Floresta", "Cachoeira", "Rio", "Lago", "Caverna",
    "Polo Norte", "Lua", "Planeta", "Espaço", "Jardim", "Horta", "Castelo", "Igreja", "Escola", "Hospital",
    "Farmácia", "Mercado", "Padaria", "Restaurante", "Cinema", "Biblioteca", "Estádio", "Piscina", "Parque", "Zoológico",
    "Circo", "Fazenda", "Aeroporto", "Rodoviária", "Ponte", "Farol", "Pirâmide", "Iglu", "Barraca", "Casa na árvore",
    "Prédio", "Favela", "Shopping", "Academia", "Cemitério", "Labirinto", "Banheiro", "Cozinha", "Quarto", "Garagem",
    "Sala", "Varanda", "Lavanderia", "Sótão", "Porão", "Quintal",
  ],
  "Profissões e fantasias": [
    "Médico", "Dentista", "Enfermeira", "Bombeiro", "Policial", "Professor", "Cozinheiro", "Padeiro", "Pintor", "Pedreiro",
    "Eletricista", "Encanador", "Mecânico", "Motorista", "Piloto", "Astronauta", "Marinheiro", "Pescador", "Fazendeiro", "Jardineiro",
    "Carteiro", "Fotógrafo", "Cantor", "Palhaço", "Mágico", "Bailarina", "Juiz", "Detetive", "Cientista", "Programador",
    "Veterinário", "Cabeleireiro", "Costureira", "Garçom", "Salva-vidas", "Pirata", "Ninja", "Cowboy", "Princesa", "Rei",
    "Cavaleiro", "Super-herói", "Fada", "Mago", "Viking", "Bruxa", "Vampiro", "Múmia",
  ],
  "Ações e esportes": [
    "Dormir", "Correr", "Pular", "Nadar", "Dançar", "Cantar", "Chorar", "Rir", "Espirrar", "Bocejar",
    "Cozinhar", "Pescar", "Escalar", "Voar", "Mergulhar", "Acampar", "Selfie", "Abraço", "Beijo", "Piscar",
    "Ler", "Escrever", "Desenhar", "Tomar banho", "Escovar os dentes", "Lavar louça", "Futebol", "Basquete", "Vôlei", "Tênis",
    "Boxe", "Golfe", "Xadrez", "Boliche", "Pingue-pongue", "Karatê", "Surfar", "Andar de bicicleta", "Andar de skate", "Patinar",
    "Goleiro", "Jogador de futebol", "Natação", "Corrida", "Ciclismo", "Pesca",
  ],
  "Natureza": [
    "Sol", "Chuva", "Arco-íris", "Nuvem", "Raio", "Neve", "Boneco de neve", "Tornado", "Estrela", "Cometa",
    "Lua cheia", "Vento", "Trovão", "Granizo", "Eclipse", "Árvore", "Flor", "Cacto", "Folha", "Coqueiro",
    "Girassol", "Rosa", "Cogumelo venenoso", "Grama", "Semente", "Tulipa", "Bambu", "Pinheiro", "Trevo", "Vaso de planta",
  ],
  "Transportes": [
    "Carro", "Ônibus", "Bicicleta", "Moto", "Avião", "Helicóptero", "Foguete", "Navio", "Trem", "Submarino",
    "Caminhão", "Barco", "Balão de ar", "Ambulância", "Trator", "Skate", "Patins", "Canoa", "Metrô", "Táxi",
  ],
  "Monstros e mistérios": [
    "Fantasma", "Alienígena", "Disco voador", "Sereia", "Vampiro", "Bruxa", "Esqueleto", "Múmia", "Zumbi", "Dinossauro",
    "Unicórnio", "Dragão", "Lobisomem", "Monstro do lago", "Pé-grande", "Coração", "Caveira", "Bandeira", "Mapa do tesouro", "Tesouro",
    "Bomba", "Ímã", "Diamante", "Dinheiro", "Troféu", "Fogo", "Fogueira", "Ampulheta", "Medalha", "Estrela cadente",
  ],
  // personagens: só os fáceis de reconhecer num desenho simples
  "Desenhos animados": [
    "Bob Esponja", "Patrick Estrela", "Mickey Mouse", "Pato Donald", "Minions", "Olaf", "Peppa Pig", "Hello Kitty", "Scooby-Doo", "Garfield",
    "Snoopy", "Smurf", "Nemo", "Stitch", "Shrek", "Pernalonga", "Pica-Pau", "Homer Simpson", "Bart Simpson", "Pinóquio",
    "Mônica", "Cebolinha", "Cascão", "Magali", "Chico Bento", "Bidu", "Sansão", "Horácio",
  ],
  // personagens: só os fáceis de reconhecer num desenho simples
  "Heróis e games": [
    "Superman", "Batman", "Homem-Aranha", "Hulk", "Mulher-Maravilha", "Capitão América", "Homem de Ferro", "Flash", "Thor", "Wolverine",
    "Pikachu", "Mario", "Sonic", "Pac-Man", "Angry Birds", "Creeper", "Among Us", "Yoshi", "Kirby", "Tetris",
  ],
};
