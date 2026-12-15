// Tudo fica dentro desta função: nenhuma variável do jogo vira global no console.
(() => {

const grid = document.querySelector('.grid');

// O tipo de cada carta fica só aqui, na memória do script.
// Nada no HTML (atributos ou imagem) revela o que há embaixo antes de virar.
const conteudoDaCarta = new WeakMap();

const VIDAS_INICIAIS = 5;

const pontuacoes = {
    'Submarino': 180,
    'Rebocador': 130,
    'Cruzador': 90,
    'Encouraçado': 70,
    'PortaAviões': 35,
};

let primeiraCard = '';
let vida = VIDAS_INICIAIS;
let pontos = 0;
let pontosTotais = 0;
let pontosMaximos = 0;   // calculado a partir do tabuleiro montado
let totalNavios = 0;     // cartas de navio no tabuleiro
let naviosAchados = 0;
let bombasAchadas = 0;
let fimDeJogo = false;


const createElement = (tag, className) => {
    const element = document.createElement(tag);
    element.className = className;
    return element;
};

const valorDaCarta = (nome) => {
    for (const chave in pontuacoes) {
        if (nome.includes(chave)) return pontuacoes[chave];
    }
    return 0;
};

const atualizarHud = () => {
    document.getElementById("pontos").innerHTML = "Pontos: " + pontosTotais;
    document.getElementById("vida").innerHTML = "Vidas: " + vida;
};

/* ---------- Mensagem de fim de jogo ---------- */

// Escolhe título, texto, ícone e estrelas conforme o desempenho.
// Vitória: conta quantas bombas o jogador estourou no caminho.
// Derrota: compara os pontos feitos com o máximo possível.
const avaliarDesempenho = (venceu) => {
    if (venceu) {
        if (bombasAchadas === 0) {
            return { estrelas: 5, icone: 'fa-trophy', titulo: 'Você é fera!',
                texto: 'Afundou a frota inteira sem tocar em nenhuma bomba. Jogada perfeita!' };
        }
        if (bombasAchadas === 1) {
            return { estrelas: 4, icone: 'fa-medal', titulo: 'Muito bom!',
                texto: 'Frota inteira no fundo do mar e só uma bomba no caminho.' };
        }
        if (vida === 1) {
            return { estrelas: 3, icone: 'fa-heart-pulse', titulo: 'Por um triz!',
                texto: 'Venceu com a última vida. Essa foi emocionante!' };
        }
        return { estrelas: 3, icone: 'fa-anchor', titulo: 'Você foi muito bem!',
            texto: 'Afundou todos os navios, mesmo levando algumas explosões.' };
    }

    const aproveitamento = pontosMaximos ? pontosTotais / pontosMaximos : 0;

    if (pontosTotais === 0) {
        return { estrelas: 0, icone: 'fa-bomb', titulo: 'Que azar!',
            texto: 'Cinco bombas antes de achar um único navio... o mar não estava para peixe hoje.' };
    }
    if (aproveitamento >= 0.75) {
        return { estrelas: 2, icone: 'fa-ship', titulo: 'Quase chegou lá!',
            texto: 'Faltou muito pouco para afundar a frota inteira.' };
    }
    if (aproveitamento >= 0.45) {
        return { estrelas: 2, icone: 'fa-life-ring', titulo: 'Bom combate!',
            texto: 'Boa parte da frota já foi para o fundo. Na próxima você consegue!' };
    }
    if (aproveitamento >= 0.15) {
        return { estrelas: 1, icone: 'fa-compass', titulo: 'Dá para melhorar!',
            texto: 'Alguns navios afundados, mas as bombas levaram a melhor desta vez.' };
    }
    return { estrelas: 0, icone: 'fa-skull-crossbones', titulo: 'Começo difícil...',
        texto: 'As bombas apareceram cedo demais. Respira fundo e tenta de novo!' };
};

const mostrarModalFim = (venceu) => {
    const r = avaliarDesempenho(venceu);
    const modal = document.getElementById('modalFim');

    modal.classList.toggle('vitoria', venceu);
    modal.classList.toggle('derrota', !venceu);
    document.getElementById('modalIcone').className = 'modal-icone fa-solid ' + r.icone;
    document.getElementById('modalResultado').textContent = venceu ? 'Vitória' : 'Fim de jogo';
    document.getElementById('modalTitulo').textContent = r.titulo;
    document.getElementById('modalTexto').textContent = r.texto;

    document.getElementById('modalEstrelas').innerHTML = Array.from({ length: 5 }, (_, i) =>
        `<i class="fa-solid fa-star${i < r.estrelas ? ' acesa' : ''}"></i>`).join('');
    document.getElementById('modalEstrelas').setAttribute('aria-label', `${r.estrelas} de 5 estrelas`);

    document.getElementById('modalPontos').innerHTML = `${pontosTotais}<small>de ${pontosMaximos}</small>`;
    document.getElementById('modalNavios').innerHTML = `${naviosAchados}<small>de ${totalNavios}</small>`;
    document.getElementById('modalBombas').textContent = bombasAchadas;

    modal.classList.remove('escondido');
    // Pré-carrega todas as imagens para a carta não virar em branco.
['Agua', 'Bomba', 'Submarino', 'Rebocador(1)', 'Rebocador(2)',
 'Cruzador(1)', 'Cruzador(2)', 'Cruzador(3)',
 'Encouraçado(1)', 'Encouraçado(2)', 'Encouraçado(3)', 'Encouraçado(4)',
 'PortaAviões(1)', 'PortaAviões(2)', 'PortaAviões(3)', 'PortaAviões(4)', 'PortaAviões(5)']
    .forEach(nome => { new Image().src = `Img/ImagensBatalha/${nome}.png`; });

document.getElementById('btnJogarNovamente').focus();
};

const checkEndGame = () => {
    const venceu = naviosAchados === totalNavios;
    if (!venceu && vida > 0) return;

    fimDeJogo = true;
    setTimeout(() => mostrarModalFim(venceu), 700);
};

const checkCards = () => {
    const tipo = conteudoDaCarta.get(primeiraCard);

    if (tipo === 'Bomba') {
        // Só subtrai se ainda tiver vida
        if (vida > 0) {
            vida--;
            bombasAchadas++;
        }
    } else {
        const valor = valorDaCarta(tipo);
        if (valor) {
            pontos += valor;
            naviosAchados++;
        }
    }

    pontosTotais = pontos;
    atualizarHud();
    checkEndGame();
};

const revealCard = ({ target }) => {
    if (fimDeJogo || target.parentNode.className.includes('reveal-card') || vida <= 0) return;

    if (primeiraCard === '') {
        const card = target.parentNode;
        card.querySelector('.front').style.backgroundImage =
            `url('Img/ImagensBatalha/${conteudoDaCarta.get(card)}.png')`;
        card.classList.add('reveal-card');
        primeiraCard = card;
        checkCards();
        setTimeout(() => { primeiraCard = ''; }, 200);
    }
};

const createCard = (nome) => {
    const card = createElement('div', 'card');
    const front = createElement('div', 'face front');
    const back = createElement('div', 'face back');

    card.appendChild(front);
    card.appendChild(back);
    conteudoDaCarta.set(card, nome);
    card.addEventListener('click', revealCard);

    const valor = valorDaCarta(nome);
    if (valor) {
        pontosMaximos += valor;
        totalNavios++;
    }

    return card;
};

const loadGame = () => {
    const grid = document.querySelector('.grid');
    grid.innerHTML = "";

    primeiraCard = '';
    vida = VIDAS_INICIAIS;
    pontos = 0;
    pontosTotais = 0;
    pontosMaximos = 0;
    totalNavios = 0;
    naviosAchados = 0;
    bombasAchadas = 0;
    fimDeJogo = false;
    atualizarHud();

    const blocos = [];

    // Função auxiliar para adicionar blocos com largura
    const adicionarBlocos = (quantidade, nomes, largura) => {
        for (let i = 0; i < quantidade; i++) {
            blocos.push({ nomes, largura });
        }
    };

    // Adiciona os blocos
    adicionarBlocos(7, ['Agua'], 1);
    adicionarBlocos(17, ['Bomba'], 1);
    adicionarBlocos(5, ['Submarino'], 1);
    adicionarBlocos(3, ['Rebocador(1)', 'Rebocador(2)'], 2);
    adicionarBlocos(2, ['Cruzador(1)', 'Cruzador(2)', 'Cruzador(3)'], 3);
    adicionarBlocos(1, ['Encouraçado(1)', 'Encouraçado(2)', 'Encouraçado(3)', 'Encouraçado(4)'], 4);
    adicionarBlocos(1, ['PortaAviões(1)', 'PortaAviões(2)', 'PortaAviões(3)', 'PortaAviões(4)', 'PortaAviões(5)'], 5);

    const totalColunas = 10;
    let linhaAtual = [];
    let colunasDisponiveis = totalColunas;

    // Embaralhar blocos
    const blocosEmbaralhados = blocos.sort(() => Math.random() - 0.5);

    // Enquanto houver blocos a posicionar
    while (blocosEmbaralhados.length > 0) {
        let index = blocosEmbaralhados.findIndex(bloco => bloco.largura <= colunasDisponiveis);

        if (index === -1) {
            // Nenhum bloco cabe na linha atual, imprime a linha e reinicia
            linhaAtual.forEach(nome => {
                const card = createCard(nome);
                grid.appendChild(card);
            });
            linhaAtual = [];
            colunasDisponiveis = totalColunas;
            continue;
        }

        const bloco = blocosEmbaralhados.splice(index, 1)[0];
        linhaAtual.push(...bloco.nomes);
        colunasDisponiveis -= bloco.largura;
    }

    // Adiciona a última linha restante
    linhaAtual.forEach(nome => {
        const card = createCard(nome);
        grid.appendChild(card);
    });
};

document.getElementById('btnJogarNovamente').addEventListener('click', () => {
    document.getElementById('modalFim').classList.add('escondido');
    loadGame();
    window.scrollTo({ top: 0, behavior: 'smooth' });
});

loadGame();

})();
