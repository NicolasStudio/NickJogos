// =============================================================
//  Pintando o 7 — palavras para desenhar, por tema
//  (fáceis de desenhar; o host escolhe os temas na sala)
// =============================================================
window.P7_TEMAS = {
  "Animais": [
    "Cachorro", "Gato", "Elefante", "Girafa", "Leão", "Tigre", "Zebra", "Macaco", "Cobra", "Jacaré",
    "Tartaruga", "Coelho", "Rato", "Vaca", "Cavalo", "Porco", "Galinha", "Pato", "Pinguim", "Coruja",
    "Papagaio", "Tucano", "Peixe", "Tubarão", "Baleia", "Polvo", "Caranguejo", "Estrela-do-mar", "Água-viva", "Golfinho",
    "Borboleta", "Abelha", "Formiga", "Aranha", "Joaninha", "Caracol", "Minhoca", "Sapo", "Morcego", "Urso",
    "Canguru", "Camelo", "Hipopótamo", "Rinoceronte", "Lobo", "Raposa", "Esquilo", "Ovelha", "Bode", "Flamingo",
    "Cavalo-marinho", "Lagosta", "Mosquito", "Preguiça", "Tamanduá", "Panda", "Coala", "Dinossauro", "Unicórnio", "Dragão",
  ],
  "Comidas": [
    "Pizza", "Hambúrguer", "Cachorro-quente", "Batata frita", "Sorvete", "Bolo", "Brigadeiro", "Pipoca", "Pastel", "Coxinha",
    "Pão de queijo", "Pão", "Queijo", "Ovo frito", "Arroz", "Feijão", "Macarrão", "Sushi", "Taco", "Sanduíche",
    "Banana", "Maçã", "Uva", "Melancia", "Abacaxi", "Morango", "Laranja", "Limão", "Cereja", "Coco",
    "Cenoura", "Milho", "Tomate", "Brócolis", "Cebola", "Alho", "Pimenta", "Cogumelo", "Abóbora", "Batata",
    "Pirulito", "Chocolate", "Biscoito", "Rosquinha", "Panqueca", "Churrasco", "Espetinho", "Salsicha", "Açaí", "Café",
    "Leite", "Suco", "Refrigerante", "Pudim", "Cupcake", "Torrada", "Mel", "Picolé", "Algodão-doce", "Tapioca",
  ],
  "Objetos": [
    "Guarda-chuva", "Óculos", "Relógio", "Celular", "Computador", "Televisão", "Controle remoto", "Fone de ouvido", "Câmera", "Lâmpada",
    "Vela", "Chave", "Cadeado", "Tesoura", "Lápis", "Caneta", "Borracha", "Régua", "Livro", "Mochila",
    "Cadeira", "Mesa", "Cama", "Sofá", "Escada", "Porta", "Janela", "Espelho", "Vassoura", "Balde",
    "Garrafa", "Copo", "Xícara", "Panela", "Garfo", "Colher", "Faca", "Prato", "Geladeira", "Ventilador",
    "Martelo", "Prego", "Serrote", "Pente", "Escova de dentes", "Sabonete", "Toalha", "Chapéu", "Boné", "Sapato",
    "Meia", "Camiseta", "Calça", "Luva", "Anel", "Coroa", "Presente", "Balão", "Pipa", "Bola",
    "Violão", "Bateria", "Piano", "Microfone", "Trombeta", "Dado", "Tabuleiro", "Ioiô", "Pião", "Ampulheta",
  ],
  "Lugares": [
    "Praia", "Montanha", "Vulcão", "Ilha", "Deserto", "Floresta", "Cachoeira", "Rio", "Lago", "Caverna",
    "Castelo", "Igreja", "Escola", "Hospital", "Farmácia", "Mercado", "Padaria", "Restaurante", "Cinema", "Biblioteca",
    "Estádio", "Piscina", "Parque", "Zoológico", "Circo", "Fazenda", "Aeroporto", "Rodoviária", "Ponte", "Farol",
    "Pirâmide", "Iglu", "Barraca", "Casa na árvore", "Prédio", "Favela", "Shopping", "Academia", "Banheiro", "Cozinha",
    "Quarto", "Garagem", "Jardim", "Horta", "Cemitério", "Planeta", "Lua", "Espaço", "Polo Norte", "Labirinto",
  ],
  "Profissões": [
    "Médico", "Dentista", "Enfermeira", "Bombeiro", "Policial", "Professor", "Cozinheiro", "Padeiro", "Pintor", "Pedreiro",
    "Eletricista", "Encanador", "Mecânico", "Motorista", "Piloto", "Astronauta", "Marinheiro", "Pescador", "Fazendeiro", "Jardineiro",
    "Carteiro", "Fotógrafo", "Cantor", "Palhaço", "Mágico", "Bailarina", "Jogador de futebol", "Juiz", "Goleiro", "Detetive",
    "Cientista", "Programador", "Veterinário", "Cabeleireiro", "Costureira", "Garçom", "Salva-vidas", "Pirata", "Ninja", "Cowboy",
  ],
  "Ações e esportes": [
    "Dormir", "Correr", "Pular", "Nadar", "Dançar", "Cantar", "Chorar", "Rir", "Espirrar", "Bocejar",
    "Cozinhar", "Pescar", "Escalar", "Surfar", "Andar de bicicleta", "Andar de skate", "Patinar", "Voar", "Mergulhar", "Acampar",
    "Futebol", "Basquete", "Vôlei", "Tênis", "Boxe", "Golfe", "Xadrez", "Boliche", "Pingue-pongue", "Karatê",
    "Selfie", "Abraço", "Beijo", "Piscar", "Ler", "Escrever", "Desenhar", "Tomar banho", "Escovar os dentes", "Lavar louça",
  ],
  "Natureza e coisas": [
    "Sol", "Chuva", "Arco-íris", "Nuvem", "Raio", "Neve", "Boneco de neve", "Tornado", "Estrela", "Cometa",
    "Árvore", "Flor", "Cacto", "Folha", "Coqueiro", "Girassol", "Rosa", "Cogumelo venenoso", "Fogo", "Fogueira",
    "Carro", "Ônibus", "Bicicleta", "Moto", "Avião", "Helicóptero", "Foguete", "Navio", "Trem", "Submarino",
    "Robô", "Fantasma", "Alienígena", "Disco voador", "Sereia", "Vampiro", "Bruxa", "Esqueleto", "Múmia", "Zumbi",
    "Coração", "Caveira", "Bandeira", "Mapa do tesouro", "Tesouro", "Bomba", "Ímã", "Diamante", "Dinheiro", "Troféu",
  ],
};
