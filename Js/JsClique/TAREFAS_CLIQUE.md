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
- [x] Mundo com 5 mapas: Vila, Trilha da Campina, Rio Grande, Mata Fechada, Encosta do Vulcão
- [x] 16 treinadores com sprite, que veem o jogador e vêm desafiar
- [x] Lia, Lu e o Guarda Severino saem do caminho depois de vencidos ou de liberar
- [x] 12 Bichins, 9 tipos (com tipos duplos) e 3 formas de evolução cada
- [x] Encosta do Vulcão com chão vulcânico, lava e árvores queimadas
- [x] Card na página inicial (filtros Aventura e Jogos de Cartas)

## Próximo: expansão do mundo
Hoje o caminho é sempre em linha reta: um mapa leva ao próximo. A ideia é abrir o mundo.
- [ ] Rotas que se dividem: bifurcações que levam a lugares diferentes, em vez de um caminho só
- [ ] Cenários temáticos de verdade, com a sensação de entrar num lugar diferente:
  - [ ] região de água (mais rio, lagos, ilhas, pontes)
  - [ ] região de fogo (mais lava, cavernas, perto da cratera)
  - [ ] outras regiões a definir
- [ ] Mais treinadores reaproveitando os sprites genéricos (garoto, escoteira, mochileiro,
      nadadora), que podem se repetir várias vezes pelo mundo com nomes e falas diferentes
- [ ] Mais Bichins: pelo menos mais um de cada tipo
  - hoje não há Bichim só de Inseto, Pedra ou Raio (esses tipos só aparecem em tipos duplos)
- [ ] Tipo novo: Metal (definir contra quem é forte e fraco, e o golpe)
- [ ] Supervisor de obra (`personagem/supervisor.png`): sprite pronto, falta decidir
      o papel (alguém só para conversar na entrada da Encosta, ou mais um treinador)
- [ ] Pedra vulcânica sem musgo para a Encosta (opcional; hoje usa a pedra comum)

## Para o final (fazer tudo de uma vez quando o jogo estiver quase pronto)
- [ ] Desligar o modo de teste: `CS.MODO_TESTE = false` em `dados.js`
      (hoje o álbum mostra o botão "+ Foto" que soma fotos sem caçar)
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
