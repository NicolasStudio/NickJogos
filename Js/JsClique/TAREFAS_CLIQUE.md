# Bichingrafia (jogoCliqueSelvagem) - Tarefas

O jogo se chamava Clique Selvagem. Os arquivos, a pasta `JsClique` e as chaves do save
(`clique-selvagem-v1`, `clique-selvagem-config`) mantêm o nome antigo para não perder o progresso salvo.

Jogo de explorar o mundo, fotografar Bichins e batalhar com as cartas das fotos.
HTML/CSS/JS puro, no padrão NickJogos. Abre pelo card -> `jogoCliqueSelvagem.html`.

Arquivos:
- `jogoCliqueSelvagem.html` - página do jogo
- `Css/StylesClique/style.css` - estilos
- `Js/JsClique/dados.js` - tipos, Bichins, evolução, texturas e sprites
- `Js/JsClique/mapas.js` - os mapas, áreas de mato, pessoas e treinadores
- `Js/JsClique/arte.js` - desenho do mapa, objetos e personagens
- `Js/JsClique/jogo.js` - andar, trocar de mapa, NPCs, desafios e save
- `Js/JsClique/foto.js` - encontro e foto do Bichim
- `Js/JsClique/batalha.js` - batalha de cartas
- `Js/JsClique/cartas.js` - álbum, baralho e migração do save
- `Js/JsClique/inicio.js` - tela inicial, configurações e história
- `Img/ImagemClique/` - criaturas, mapa e personagens
- `Img/ImagemCapa/jogoBichingrafia.png` - capa do card

Legenda: [x] feito - [ ] pendente

## Feito
- [x] Tela inicial, configurações e história com a Dona Ipê (nome + oncinha inicial)
- [x] Mundo com 12 mapas: Vila, Trilha da Campina, Rio Grande, Mata Fechada, Encosta do Vulcão,
      Lagoa Azul, Gruta da Mata, Caverna de Magma, Usina Velha, Brejo das Capivaras,
      Copa da Mata e Cerrado em Brasa
- [x] 32 treinadores com sprite, que veem o jogador e vêm desafiar
- [x] Lia, Lu e o Guarda Severino saem do caminho depois de vencidos ou de liberar
- [x] 20 Bichins, 9 tipos (com tipos duplos) e 3 formas de evolução cada
- [x] Bichins de um tipo só para Inseto (Pintinha), Pedra (Itazinho) e Raio (Faisquinho)
- [x] Pintinha agitada (difícil de fotografar) e Itazinho difícil de achar (Clareira do Totem, na Mata Fechada)
- [x] Encosta do Vulcão com chão vulcânico, lava e árvores queimadas
- [x] Card na página inicial (filtros Aventura e Jogos de Cartas)
- [x] Cavernas com encontros menos frequentes (`chance` e `passosMin` no estilo do mapa)
- [x] Personagem anda no meio das tábuas da ponte (antes ficava na beirada de baixo)
- [x] Lourinho (papagaio radioativo, Vento + Veneno), só dentro da Usina Velha
- [x] Usina Velha: prédio no Rio Grande (perto do Lixão), com interior de concreto, barris,
      poças tóxicas e 2 treinadores. Só aparecem Bichins radioativos lá dentro
      (hoje só o Lourinho; os próximos radioativos entram na tabela da usina em `mapas.js`)
- [x] Saídas das cavernas como fenda iluminada na rocha (a luz de fora entra pelo chão)
- [x] Câmeras que evoluem (`CS.CAMERAS` em `dados.js`): missão da Dona Ipê de fotos perfeitas
      (20 → compacta, 50 → digital, 100 → profissional, 200 → teleobjetiva; o contador zera).
      Painel da missão no lado direito do mapa (recolhe com o botão)
- [x] Foto mais difícil: mira e foco dependem da câmera, foco mínimo de 50%,
      Bichins mais rápidos e barra de paciência (se acabar, ele vai embora)
- [x] Taturoxa passou a ser Veneno + Inseto (antes Veneno + Vento)
- [x] Bifurcações: trilha ao norte do Rio Grande leva à Lagoa Azul (ilha com pontes)
- [x] Cavernas com entradas e saídas (portais `Q`/`E` e `portas` em `mapas.js`):
  - Gruta da Mata liga a Mata Fechada à Lagoa Azul (dá a volta)
  - Caverna de Magma, entrando pela Encosta do Vulcão, com o Seu Zé (supervisor da mina)
    e 3 treinadores
- [x] Novas regiões, cada uma com 2 treinadores e um Bichim raro novo:
  - Brejo das Capivaras (sul do Rio Grande, pela trilha da direita): brejo e lamaçal.
    Capivarinha (Água, só no mato verde) e Lamapotinho (Terra + Água, só no lamaçal marrom)
  - Copa da Mata (norte da Mata Fechada, pela clareira do totem): Miquito (Planta, agitado)
  - Cerrado em Brasa (leste da Encosta do Vulcão): Brasirica (Fogo, agitada)
- [x] Placas de madeira com imagem (`mapa/placa.png`; o fundo escuro é apagado só na tela)
- [x] Setas e espaço não rolam mais a página; foco da câmera esvazia devagar;
      Bichins mais lentos com as duas últimas câmeras (`lentidao` em `CS.CAMERAS`)

## Próximo: expansão do mundo
Hoje o caminho é sempre em linha reta: um mapa leva ao próximo. A ideia é abrir o mundo.
- [ ] Mais bifurcações e regiões (outras regiões a definir)
- [ ] Tiles de caverna (hoje as cavernas usam um desenho provisório feito no código):
  - [ ] `mapa/chao-caverna.png` - chão de caverna que se repete sem emenda
  - [ ] `mapa/rocha.png` - bloco de parede de rocha (fundo transparente, como a árvore)
  - [x] `mapa/entrada-caverna.png` e `mapa/entrada-vulcanica.png` - bocas de caverna
        (a vulcânica na Encosta, via `entrada` no mapa)
  - [ ] Quando chegarem: registrar o chão em `CS.TEXTURAS` e os objetos em `CS.OBJETOS`
- [ ] Imagem do Lourânio (2ª forma do papagaio) com fundo transparente.
      Hoje ele usa a imagem da 1ª forma (ver TODO em `dados.js`)
- [ ] Mais treinadores reaproveitando os sprites genéricos (garoto, escoteira, mochileiro,
      nadadora), que podem se repetir várias vezes pelo mundo com nomes e falas diferentes
- [ ] Mais Bichins: pelo menos mais um de cada tipo
- [x] Capivarinha (`capivara-1`) veio com fundo preto: ele é apagado só na tela
      (`fundoEscuro` na espécie, em `dados.js`; o arquivo não é alterado)
- [ ] Arrumar o layout dos mapas: hoje as coisas ficam muito jogadas, uma em cima da outra
- [ ] Tipo novo: Metal (definir contra quem é forte e fraco, e o golpe)
- [x] Pedras vulcânicas e cristais (`mapa/pedras-vulcanicas.png`, peças via `recorte`):
      paredes da Caverna de Magma, pedras da Encosta; versão cinza nas paredes da Gruta

## Para o final (fazer tudo de uma vez quando o jogo estiver quase pronto)
- [x] Desligar o modo de teste: `CS.MODO_TESTE = false` em `dados.js`
      (o botão "+ Foto" e a tecla + do álbum somavam fotos sem caçar; para testar, volte para true)
- [ ] Versão para celular (controles na tela e layout)
- [ ] Comprimir as imagens: muitas têm de 1 a 2,7 MB e deixam o jogo lento para carregar
- [ ] Imagem da Minhocuçu (3ª forma da minhoca) com fundo transparente.
      Hoje ela usa a imagem da 2ª forma (ver TODO em `dados.js`)
- [ ] Final do jogo: hoje, depois de vencer o Caio, não acontece nada especial.
      Pensar numa cena de encerramento ou num título de campeão
- [ ] Saves antigos: decidir se quem já tinha save antes da história nova
      também é desafiado pela Dona Ipê
- [ ] Treinador que vence o jogador fica onde parou (só volta ao lugar ao recarregar)

## Ideia futura (ainda não decidida): multiplayer
Não seria os dois jogadores andando juntos pelo mapa. A ideia:
- dentro de um lugar do mundo (uma casa, por exemplo) existe um computador;
- cada jogador acessa o computador no seu próprio jogo;
- isso cria uma conexão entre os dois PCs, e cada um batalha com as suas cartas contra o outro.
