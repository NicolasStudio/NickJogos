class PuppetSoccer {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        
        // Carregar imagens (jogadores, bola e traves)
        this.ballImage = new Image();
        this.ballImage.src = 'Img/ImagemHeadSoccer/bola.jpg';
        this.ballLoaded = false;
        this.ballImage.onload = () => {
            this.ballLoaded = true;
        };
        
        this.player1Image = new Image();
        this.player1Image.src = 'Img/ImagemHeadSoccer/Jogador1.png';
        this.player1Loaded = false;
        this.player1Image.onload = () => {
            this.player1Loaded = true;
        };
        
        this.player2Image = new Image();
        this.player2Image.src = 'Img/ImagemHeadSoccer/Jogador2.png';
        this.player2Loaded = false;
        this.player2Image.onload = () => {
            this.player2Loaded = true;
        };
        
        // Carregar imagem das traves
        this.goalImage = new Image();
        this.goalImage.src = 'Img/ImagemHeadSoccer/Trave.png';
        this.goalLoaded = false;
        this.goalImage.onload = () => {
            this.goalLoaded = true;
        };
        
        // Carregar imagens das chuteiras
        this.bootRightImage = new Image();
        this.bootRightImage.src = 'Img/ImagemHeadSoccer/ChuteiraDireita.png';

        this.bootLeftImage = new Image();
        this.bootLeftImage.src = 'Img/ImagemHeadSoccer/ChuteiraEsquerda.png';

        // Física da bola (valores para a tela base de 900x500; multiplicados pela escala)
        // Tudo é "por passo" de física (60 por segundo).
        this.BOLA = {
            gravidade: 0.35,      // puxa a bola para baixo
            arrasto: 0.993,       // resistência do ar (bem leve: a bola faz um arco limpo)
            quiqueChao: 0.6,      // quanto da velocidade sobra ao quicar no chão
            quiqueParede: 0.7,    // ... nas paredes e no teto
            atritoChao: 0.975,    // a bola rolando vai parando aos poucos
            repouso: 1.2,         // abaixo dessa velocidade vertical, ela para de quicar (não fica tremendo)
            quiqueJogador: 0.5,   // quanto a bola quica ao bater num jogador
            pesoJogador: 0.6,     // quanto do movimento do jogador passa para a bola (andar/pular)
            maxVel: 20,           // velocidade máxima da bola
            chuteX: 13,           // chute: força para frente
            chuteY: 7,            // chute: força para cima (um arco médio)
        };

        // Configurações do jogo (serão ajustadas no setCanvasSize)
        this.groundY = 400;
        this.gravity = 0.4;
        this.jumpPower = 12;
        
        // Loop com passo fixo: a física sempre roda a 60 atualizações por segundo,
        // independente da taxa de quadros do monitor
        this.step = 1000 / 60;
        this.accumulator = 0;
        this.lastTime = null;
        
        // Jogadores (valores base, serão ajustados)
        this.players = [
            { 
                x: 150, 
                y: this.groundY - 25,
                width: 60,
                height: 60,
                color: '#e74c3c', 
                speed: 3.5,
                velX: 0,
                velY: 0,
                isJumping: false,
                footAngle: 0,
                isKicking: false,
                kickProgress: 0,
                direction: 1,
                image: this.player1Image,
                loaded: false,
                keys: { 
                    up: 'KeyW', 
                    left: 'KeyA', 
                    right: 'KeyD',
                    kick: 'Space'
                }
            },
            { 
                x: 750, 
                y: this.groundY - 25,
                width: 60,
                height: 60,
                color: '#3498db', 
                speed: 3.5,
                velX: 0,
                velY: 0,
                isJumping: false,
                footAngle: 0,
                isKicking: false,
                kickProgress: 0,
                direction: -1,
                image: this.player2Image,
                loaded: false,
                keys: { 
                    up: 'ArrowUp', 
                    left: 'ArrowLeft', 
                    right: 'ArrowRight',
                    kick: 'Numpad0'
                }
            }
        ];
        
        // Bola (valores base, serão ajustados)
        this.ball = { 
            x: 450, 
            y: this.groundY - 25,
            radius: 25,
            speedX: 0, 
            speedY: 0,
            lastCollision: null
        };
        
        // Gols (valores base, serão ajustados)
        this.goals = [
            { x: 0, y: 280, width: 80, height: 140 },
            { x: 820, y: 280, width: 80, height: 140 }
        ];
        
        this.score = [0, 0];
        this.keys = {};

        // Celular/tablet (tela de toque, sem mouse): você contra o computador, com botões na tela.
        // ?mobile no endereço força esta versão (para testar no computador).
        this.mobile = matchMedia('(hover: none) and (pointer: coarse)').matches || /[?&]mobile\b/.test(location.search);
        this.toque = { left: false, right: false, up: false };       // botões na tela (jogador 1)
        this.ia = { left: false, right: false, pensa: 0 };            // computador (jogador 2, só no celular)
        this.emPe = matchMedia('(orientation: portrait)');            // em pé: aviso "deite o celular" e jogo parado
        if (this.mobile) this.prepararCelular();
        
        // Configurações base para referência (tela 900x500)
        this.baseWidth = 900;
        this.baseHeight = 500;
        
        // Configurar canvas responsivo
        this.setCanvasSize();
        window.addEventListener('resize', () => this.setCanvasSize());
        
        this.setupEventListeners();
        requestAnimationFrame((time) => this.gameLoop(time));
    }
    
    setCanvasSize() {
        const container = this.canvas.parentElement;
        this.canvas.width = container.clientWidth;
        this.canvas.height = container.clientHeight;
        
        // Calcular fatores de escala
        const scaleX = this.canvas.width / this.baseWidth;
        const scaleY = this.canvas.height / this.baseHeight;
        this.scale = Math.min(scaleX, scaleY); // Manter proporção
        
        // Aplicar escala a todas as propriedades do jogo
        
        // Chão
        this.groundY = this.canvas.height * 0.8;
        
        // Jogadores
        const playerSize = 60 * this.scale;
        this.players[0].width = playerSize;
        this.players[0].height = playerSize;
        this.players[1].width = playerSize;
        this.players[1].height = playerSize;
        
        this.players[0].x = this.canvas.width * 0.15;
        this.players[1].x = this.canvas.width * 0.85;
        this.players[0].y = this.groundY - playerSize/2;
        this.players[1].y = this.groundY - playerSize/2;
        
        // Velocidades proporcionais
        this.players[0].speed = 3.5 * this.scale;
        this.players[1].speed = 3.5 * this.scale;
        this.jumpPower = 12 * this.scale;
        this.gravity = 0.4 * this.scale;
        
        // Gols
        const goalWidth = 80 * this.scale;
        const goalHeight = 140 * this.scale;
        
        this.goals[0].x = 0;
        this.goals[0].y = this.canvas.height * 0.580;
        this.goals[0].width = goalWidth;
        this.goals[0].height = goalHeight;
        
        this.goals[1].x = this.canvas.width - goalWidth;
        this.goals[1].y = this.canvas.height * 0.580;
        this.goals[1].width = goalWidth;
        this.goals[1].height = goalHeight;
        
        // Bola
        this.ball.radius = 25 * this.scale;
        this.ball.x = this.canvas.width / 2;
        this.ball.y = this.groundY - this.ball.radius;
    }
    
    setupEventListeners() {
        document.addEventListener('keydown', (e) => {
            this.keys[e.code] = true;

            this.players.forEach((player) => {
                if (this.mobile && player === this.players[1]) return;   // no celular o jogador 2 é o computador
                if (e.code === player.keys.up) this.pular(player);
                if (e.code === player.keys.kick) this.chutar(player);
            });
        });
        
        document.addEventListener('keyup', (e) => {
            this.keys[e.code] = false;
        });
    }
    
    pular(player) {
        if (!player.isJumping && player.y >= this.groundY - player.height / 2) {
            player.velY = -this.jumpPower;
            player.isJumping = true;
        }
    }

    chutar(player) {
        if (!player.isKicking) {
            player.isKicking = true;
            player.kickProgress = 0;
            player.kickHit = false;
        }
    }

    // teclado ou, no celular, os botões na tela (jogador 1) e o computador (jogador 2)
    segurando(player, acao) {
        if (this.mobile && player === this.players[1]) return this.ia[acao];
        return !!this.keys[player.keys[acao]] || (this.mobile && this.toque[acao]);
    }

    updatePlayers() {
        if (this.mobile && this.toque.up) this.pular(this.players[0]);   // segurando "Pular": pula de novo ao cair
        this.players.forEach(player => {
            const previousX = player.x;

            if (this.segurando(player, 'left') && player.x - player.width / 2 > 0) {
                player.x -= player.speed;
                player.direction = -1;
            }
            if (this.segurando(player, 'right') && player.x + player.width / 2 < this.canvas.width) {
                player.x += player.speed;
                player.direction = 1;
            }

            player.velX = player.x - previousX;

            if (player.isKicking) {
                player.kickProgress++;
                
                const kickDuration = 15;
                const progress = Math.min(1, player.kickProgress / kickDuration);
                
                // Movimento do pé sem saltos: recua um pouco (0 → 0.25 rad), chuta para frente
                // e para cima (até -0.9 rad) e volta suave à posição normal
                const suave = (t) => t * t * (3 - 2 * t);
                if (progress <= 0.25) {
                    player.footAngle = 0.25 * suave(progress / 0.25);
                } else if (progress <= 0.55) {
                    player.footAngle = 0.25 - 1.15 * suave((progress - 0.25) / 0.3);
                } else {
                    player.footAngle = -0.9 * (1 - suave((progress - 0.55) / 0.45));
                }
                
                // o contato vale só durante o movimento para frente, e uma vez por chute
                if (progress > 0.25 && progress < 0.65 && !player.kickHit) {
                    this.checkKickCollision(player);
                }
                
                if (player.kickProgress > kickDuration) {
                    player.isKicking = false;
                    player.footAngle = 0;
                }
            }
            
            player.y += player.velY;
            player.velY += this.gravity;
            
            if (player.y > this.groundY - player.height / 2) {
                player.y = this.groundY - player.height / 2;
                player.velY = 0;
                player.isJumping = false;
            }
        });
    }
    
    checkKickCollision(player) {
        const footPoints = this.calculateFootPoints(player);
        
        // Criar uma área maior de detecção ao redor do triângulo
        for (let point of footPoints) {
            const dx = point.x - this.ball.x;
            const dy = point.y - this.ball.y;
            const distance = Math.sqrt(dx * dx + dy * dy);
            
            // a bola precisa estar perto do pé e na frente do jogador
            const naFrente = (this.ball.x - player.x) * player.direction > -this.ball.radius * 0.5;
            if (distance < this.ball.radius + (10 * this.scale) && naFrente) {
                // chute limpo: sempre a mesma força, num arco médio para frente,
                // somando um pouco do movimento do jogador (correndo, o chute sai mais forte)
                const B = this.BOLA, s = this.scale;
                this.ball.speedX = B.chuteX * s * player.direction + player.velX * 0.5;
                this.ball.speedY = -B.chuteY * s;
                player.kickHit = true;
                this.ball.lastCollision = Date.now();
                break;
            }
        }
    }
    
    calculateFootPoints(player) {
        // Base do pé (grudada na parte de baixo da cabeça)
        const baseX = player.x;
        const baseY = player.y + player.height / 2 - (2 * this.scale);
        
        // Comprimentos do triângulo escaleno (MAIORES para melhor alcance)
        const length1 = 45 * this.scale;  // Aumentado de 35 para 45
        const length2 = 70 * this.scale;  // Aumentado de 55 para 70
        
        // Pontos do triângulo escaleno
        const kickDirection = player.direction;
        
        const pointA = { x: baseX, y: baseY };
        
        const pointB = {
            x: baseX + Math.cos(player.footAngle) * length2 * kickDirection,
            y: baseY + Math.sin(player.footAngle) * length2
        };
        
        const pointC = {
            x: baseX + Math.cos(player.footAngle - Math.PI/4) * length1 * kickDirection, // Aumentado o ângulo
            y: baseY + Math.sin(player.footAngle - Math.PI/4) * length1
        };
        
        return [pointA, pointB, pointC];
    }
    
    checkBallCollisions() {
        // Colisão com jogadores (cabeça)
        this.players.forEach(player => {
            const dx = this.ball.x - player.x;
            const dy = this.ball.y - player.y;
            const distance = Math.sqrt(dx * dx + dy * dy);
            
            const collisionRadius = this.ball.radius + (player.width / 2);

            if (distance < collisionRadius && distance > 0) {
                const B = this.BOLA;
                const normalX = dx / distance;
                const normalY = dy / distance;
                const overlap = collisionRadius - distance;

                // Tira a bola de dentro do jogador (só o necessário, sem "pular")
                this.ball.x += normalX * overlap;
                this.ball.y += normalY * overlap;
                if (this.ball.y + this.ball.radius > this.groundY) this.ball.y = this.groundY - this.ball.radius;

                // Velocidade da bola em relação ao jogador (o movimento dele conta em parte)
                const relX = this.ball.speedX - player.velX * B.pesoJogador;
                const relY = this.ball.speedY - player.velY * B.pesoJogador;
                const aproximando = relX * normalX + relY * normalY;

                // Só reage se estão se aproximando: bola encostada num jogador parado fica quieta
                if (aproximando < 0) {
                    const impulso = -(1 + B.quiqueJogador) * aproximando;
                    this.ball.speedX += impulso * normalX;
                    this.ball.speedY += impulso * normalY;
                }
            }
        });
        
        // Colisão com gols
        this.goals.forEach((goal, index) => {
            if (this.ball.x - this.ball.radius < goal.x + goal.width &&
                this.ball.x + this.ball.radius > goal.x &&
                this.ball.y - this.ball.radius < goal.y + goal.height &&
                this.ball.y > goal.y) { // o centro da bola passou abaixo do travessão
                
                // Gol na trave esquerda é ponto do Jogador 2, e na direita do Jogador 1
                this.score[index === 0 ? 1 : 0]++;
                this.updateScore();
                this.resetBall();
            }
        });
        
        // Colisão com paredes laterais E PAREDES ACIMA DOS GOLS
        if (this.ball.x - this.ball.radius < 0 &&
            (this.ball.y < this.goals[0].y || this.ball.y > this.goals[0].y + this.goals[0].height)) {
            this.ball.x = this.ball.radius;
            this.ball.speedX = Math.abs(this.ball.speedX) * this.BOLA.quiqueParede;
        }
        if (this.ball.x + this.ball.radius > this.canvas.width &&
            (this.ball.y < this.goals[1].y || this.ball.y > this.goals[1].y + this.goals[1].height)) {
            this.ball.x = this.canvas.width - this.ball.radius;
            this.ball.speedX = -Math.abs(this.ball.speedX) * this.BOLA.quiqueParede;
        }
        
        // NOVO: Colisão com parede invisível acima do gol ESQUERDO
        if (this.ball.x - this.ball.radius < this.goals[0].x + this.goals[0].width &&
            this.ball.x + this.ball.radius > this.goals[0].x &&
            this.ball.y < this.goals[0].y) {
            // Se a bola está na área horizontal do gol esquerdo mas ACIMA do gol
            this.ball.speedX = Math.abs(this.ball.speedX) * this.BOLA.quiqueParede;
            this.ball.x = this.goals[0].x + this.goals[0].width + this.ball.radius;
        }
        
        // NOVO: Colisão com parede invisível acima do gol DIREITO
        if (this.ball.x - this.ball.radius < this.goals[1].x + this.goals[1].width &&
            this.ball.x + this.ball.radius > this.goals[1].x &&
            this.ball.y < this.goals[1].y) {
            // Se a bola está na área horizontal do gol direito mas ACIMA do gol
            this.ball.speedX = -Math.abs(this.ball.speedX) * this.BOLA.quiqueParede;
            this.ball.x = this.goals[1].x - this.ball.radius;
        }
        
        const B = this.BOLA, s = this.scale;

        // Colisão com teto
        if (this.ball.y - this.ball.radius < 0) {
            this.ball.speedY = Math.abs(this.ball.speedY) * B.quiqueParede;
            this.ball.y = this.ball.radius;
        }
        
        // Colisão com chão: quica perdendo força; fraquinho demais, para de quicar e só rola
        if (this.ball.y + this.ball.radius >= this.groundY) {
            this.ball.y = this.groundY - this.ball.radius;
            if (this.ball.speedY > 0) {
                const volta = this.ball.speedY * B.quiqueChao;
                this.ball.speedY = volta > B.repouso * s ? -volta : 0;
            }
            if (this.ball.speedY === 0) {
                this.ball.speedX *= B.atritoChao;
                if (Math.abs(this.ball.speedX) < 0.05 * s) this.ball.speedX = 0;
            }
        }
        
        // Limita a velocidade total (mantendo a direção)
        const maxSpeed = B.maxVel * s;
        const vel = Math.hypot(this.ball.speedX, this.ball.speedY);
        if (vel > maxSpeed) {
            this.ball.speedX *= maxSpeed / vel;
            this.ball.speedY *= maxSpeed / vel;
        }
    }
    
    resetBall() {
        this.ball.x = this.canvas.width / 2;
        this.ball.y = this.groundY - this.ball.radius;
        this.ball.speedX = 0;
        this.ball.speedY = 0;
        this.ball.lastCollision = Date.now();
    }
    
    updateScore() {
        document.getElementById('score1').textContent = this.score[0];
        document.getElementById('score2').textContent = this.score[1];
    }
    
    drawField() {
        this.ctx.fillStyle = '#27ae60';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        
        this.ctx.strokeStyle = 'white';
        this.ctx.lineWidth = 3 * this.scale;
        this.ctx.setLineDash([10 * this.scale, 10 * this.scale]);
        this.ctx.beginPath();
        this.ctx.moveTo(this.canvas.width / 2, 0);
        this.ctx.lineTo(this.canvas.width / 2, this.canvas.height);
        this.ctx.stroke();
        this.ctx.setLineDash([]);
        
        this.ctx.beginPath();
        this.ctx.arc(this.canvas.width / 2, this.canvas.height / 2, 70 * this.scale, 0, Math.PI * 2);
        this.ctx.stroke();
        
        this.ctx.fillStyle = '#145a32';
        this.ctx.fillRect(0, this.groundY, this.canvas.width, this.canvas.height - this.groundY);
        
        // Desenhar traves com imagem
        this.drawGoals();
    }
    
    drawGoals() {
        if (this.goalLoaded) {
            // Trave esquerda
            this.ctx.drawImage(
                this.goalImage,
                this.goals[0].x,
                this.goals[0].y,
                this.goals[0].width,
                this.goals[0].height
            );
            
            // Trave direita (espelhada)
            this.ctx.save();
            this.ctx.translate(this.goals[1].x + this.goals[1].width, this.goals[1].y);
            this.ctx.scale(-1, 1);
            this.ctx.drawImage(
                this.goalImage,
                0,
                0,
                this.goals[1].width,
                this.goals[1].height
            );
            this.ctx.restore();
        } else {
            // Fallback: desenhar retângulos brancos
            this.ctx.fillStyle = '#ffffff';
            this.ctx.fillRect(this.goals[0].x, this.goals[0].y, this.goals[0].width, this.goals[0].height);
            this.ctx.fillRect(this.goals[1].x, this.goals[1].y, this.goals[1].width, this.goals[1].height);
        }
    }
    
    drawPlayer(player) {
        // 1. PRIMEIRO desenha o jogador (FUNDO)
        if ((player === this.players[0] && this.player1Loaded) || 
            (player === this.players[1] && this.player2Loaded)) {
            
            this.ctx.save();
            
            if (player.direction === 1) {
                this.ctx.translate(player.x, 0);
                this.ctx.scale(-1, 1);
                this.ctx.translate(-player.x, 0);
            }
            
            this.ctx.drawImage(
                player.image,
                player.x - player.width / 2,
                player.y - player.height / 2.2,
                player.width,
                player.height
            );
            
            this.ctx.restore();
        } else {
            this.ctx.fillStyle = player.color;
            this.ctx.beginPath();
            this.ctx.arc(player.x, player.y, player.width / 2, 0, Math.PI * 2);
            this.ctx.fill();
        }
        
        // 2. DEPOIS desenha a CHUTEIRA (SOBRE o jogador)
        this.drawBoot(player);
    }

    drawBoot(player) {
        const bootPosition = this.calculateBootPosition(player);
        
        // CORREÇÃO: Usar a chuteira correta baseada na direção
        let bootImage;
        if (player.direction === 1) { // Virado para DIREITA
            bootImage = this.bootRightImage;
        } else { // Virado para ESQUERDA
            bootImage = this.bootLeftImage;
        }
        
        if (bootImage && bootImage.complete && bootImage.naturalHeight !== 0) {
            this.ctx.save();
            
            // Posicionar na base do jogador
            this.ctx.translate(bootPosition.x, bootPosition.y);
            
            // CORREÇÃO: NÃO ESPELHAR - usar a imagem correta diretamente
            // Apenas rotacionar para a animação do chute
            this.ctx.rotate(player.footAngle * player.direction);
            
            // MANTER a escala
            const bootWidth = 50 * this.scale;
            const bootHeight = 32 * this.scale;
            
            this.ctx.drawImage(
                bootImage,
                -bootWidth / 2,
                -bootHeight / 2,
                bootWidth,
                bootHeight
            );
            
            this.ctx.restore();
        } else {
            // Fallback: desenhar triângulo se a imagem não carregar
            const footPoints = this.calculateFootPoints(player);
            
            this.ctx.fillStyle = '#8B4513';
            this.ctx.beginPath();
            this.ctx.moveTo(footPoints[0].x, footPoints[0].y);
            this.ctx.lineTo(footPoints[1].x, footPoints[1].y);
            this.ctx.lineTo(footPoints[2].x, footPoints[2].y);
            this.ctx.closePath();
            this.ctx.fill();
            
            this.ctx.strokeStyle = '#654321';
            this.ctx.lineWidth = 2 * this.scale;
            this.ctx.stroke();
        }
    }

    calculateBootPosition(player) {
        // Posição da chuteira na BASE do jogador
        const baseX = player.x;
        const baseY = player.y + player.height / 2 - (11 * this.scale); // Ajuste fino na altura
        
        const kickDistance = 45 * this.scale;
        
        return {
            x: baseX + Math.cos(player.footAngle) * kickDistance * player.direction,
            y: baseY + Math.sin(player.footAngle) * kickDistance
        };
    }
    
    drawBall() {
        if (this.ballLoaded) {
            const diameter = this.ball.radius * 2.5;
            this.ctx.drawImage(
                this.ballImage, 
                this.ball.x - this.ball.radius * 1.25,
                this.ball.y - this.ball.radius * 1.25,
                diameter, 
                diameter
            );
        } else {
            this.ctx.fillStyle = 'white';
            this.ctx.beginPath();
            this.ctx.arc(this.ball.x, this.ball.y, this.ball.radius, 0, Math.PI * 2);
            this.ctx.fill();
            
            this.ctx.strokeStyle = 'black';
            this.ctx.lineWidth = 2 * this.scale;
            this.ctx.beginPath();
            this.ctx.arc(this.ball.x, this.ball.y, this.ball.radius, 0, Math.PI * 2);
            this.ctx.stroke();
        }
    }
    
    draw() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        
        this.drawField();
        
        // Desenhar jogadores (com triângulo escaleno)
        this.players.forEach(player => {
            this.drawPlayer(player);
        });
        
        // Desenhar bola
        this.drawBall();
    }
    
    updateBall() {
        const B = this.BOLA;
        const noChao = this.ball.y + this.ball.radius >= this.groundY - 0.5 && this.ball.speedY === 0;
        if (!noChao) this.ball.speedY += B.gravidade * this.scale; // parada no chão, não "afunda"
        this.ball.speedX *= B.arrasto;
        this.ball.speedY *= B.arrasto;
        this.ball.x += this.ball.speedX;
        this.ball.y += this.ball.speedY;
    }
    
    // ---------- celular ----------
    prepararCelular() {
        document.body.classList.add('hs-mobile');
        document.getElementById('nome1').textContent = 'Você';
        document.getElementById('nome2').textContent = 'Computador';

        // andar: um dedo só, que pode deslizar de uma seta para a outra
        const andar = document.getElementById('hsAndar'), dedos = new Map();
        const ler = () => {
            const r = andar.getBoundingClientRect(), meio = r.left + r.width / 2;
            let left = false, right = false;
            for (const x of dedos.values()) { if (x < meio - 4) left = true; else if (x > meio + 4) right = true; }
            this.toque.left = left; this.toque.right = right;
            andar.querySelectorAll('.hs-seta').forEach(s => s.classList.toggle('ativo', this.toque[s.dataset.acao]));
        };
        andar.addEventListener('pointerdown', e => { e.preventDefault(); andar.setPointerCapture(e.pointerId); dedos.set(e.pointerId, e.clientX); ler(); });
        andar.addEventListener('pointermove', e => { if (dedos.has(e.pointerId)) { dedos.set(e.pointerId, e.clientX); ler(); } });
        const tirar = e => { if (dedos.delete(e.pointerId)) ler(); };
        andar.addEventListener('pointerup', tirar);
        andar.addEventListener('pointercancel', tirar);

        // pular e chutar
        const botao = (id, ao, segura) => {
            const b = document.getElementById(id);
            const solta = () => { b.classList.remove('ativo'); if (segura) this.toque[segura] = false; };
            b.addEventListener('pointerdown', e => { e.preventDefault(); b.classList.add('ativo'); if (segura) this.toque[segura] = true; ao(); });
            b.addEventListener('pointerup', solta);
            b.addEventListener('pointercancel', solta);
            b.addEventListener('pointerleave', solta);
        };
        botao('hsPular', () => this.pular(this.players[0]), 'up');
        botao('hsChutar', () => this.chutar(this.players[0]));
        document.querySelectorAll('.hs-toque').forEach(el => el.addEventListener('contextmenu', e => e.preventDefault()));

        // deitado: rola até o jogo (o cabeçalho sai de vista); em pé: solta os botões
        const ajustar = () => {
            if (this.emPe.matches) { dedos.clear(); ler(); this.toque.up = false; }
            else document.querySelector('.game-container').scrollIntoView({ block: 'center' });
        };
        this.emPe.addEventListener('change', () => setTimeout(ajustar, 150));
        setTimeout(ajustar, 150);                       // o jogo já é criado depois do load da página
    }

    // Computador (jogador 2, só no celular): defende o gol da direita e ataca para a esquerda.
    // Corre para trás da bola, chuta quando ela está na frente, pula para cabecear bola alta
    // e espera no meio quando a bola está longe. Decide de tempos em tempos e às vezes erra,
    // para dar para ganhar dele.
    pensarIA() {
        const cpu = this.players[1], bola = this.ball, ia = this.ia, s = this.scale, W = this.canvas.width;
        const dx = bola.x - cpu.x;                                     // < 0: a bola está na frente (à esquerda)
        const perto = Math.abs(dx) < cpu.width / 2 + bola.radius + 40 * s;

        // reações a cada passo: chute e cabeçada
        if (dx < 0 && cpu.direction === -1 && perto && bola.y > cpu.y - cpu.height * 0.4 && Math.random() < 0.12) this.chutar(cpu);
        if (Math.abs(dx) < 70 * s && bola.y < cpu.y - cpu.height * 0.7 && bola.speedY > 0 && Math.random() < 0.06) this.pular(cpu);

        if (--ia.pensa > 0) return;
        ia.pensa = 7 + Math.floor(Math.random() * 9);                  // pensa de novo daqui a 7 a 15 passos

        let alvo;
        if (bola.x < W * 0.3 && bola.speedX <= 0) alvo = W * 0.62;     // bola lá no campo do jogador: espera no meio
        else alvo = bola.x + bola.radius + cpu.width * 0.3;            // atrás da bola, para jogá-la para a esquerda
        alvo = Math.min(alvo, W - cpu.width / 2);
        if (Math.random() < 0.12) alvo = cpu.x;                        // às vezes hesita

        // bola atrás dele (entre ele e o próprio gol): volta e pula por cima dela
        if (dx > 0 && dx < cpu.width && Math.random() < 0.5) this.pular(cpu);

        const folga = 8 * s;
        ia.left = cpu.x > alvo + folga;
        ia.right = cpu.x < alvo - folga;
        if (!ia.left && !ia.right) cpu.direction = dx < 0 ? -1 : 1;    // parado: fica de frente para a bola
    }

    gameLoop(currentTime) {
        if (this.lastTime === null) this.lastTime = currentTime;

        // Limita o tempo acumulado (ex.: ao voltar de outra aba) para nada "teleportar"
        this.accumulator += Math.min(currentTime - this.lastTime, 250);
        this.lastTime = currentTime;

        // celular em pé: o aviso cobre a tela e o jogo fica parado até deitar o aparelho
        if (this.mobile && this.emPe.matches) this.accumulator = 0;

        while (this.accumulator >= this.step) {
            if (this.mobile) this.pensarIA();
            this.updatePlayers();
            this.updateBall();
            this.checkBallCollisions();
            this.accumulator -= this.step;
        }

        this.draw();
        requestAnimationFrame((time) => this.gameLoop(time));
    }
}

window.addEventListener('load', () => {
    window.headSoccer = new PuppetSoccer();   // exposto para testes
});

window.addEventListener('keydown', function(e) {
    if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].indexOf(e.code) > -1) {
        e.preventDefault();
    }
}, false);