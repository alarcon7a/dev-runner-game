/**
 * DEV RUNNER: THE DEADLINE
 * Un juego optimizado sin dependencias externas.
 */

/* --- AUDIO SYSTEM (Web Audio API) --- */
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

const Sound = {
    playTone: (freq, type, duration) => {
        if (audioCtx.state === 'suspended') audioCtx.resume();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
        gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + duration);
    },
    jump: () => Sound.playTone(150, 'square', 0.1),
    crash: () => Sound.playTone(50, 'sawtooth', 0.3),
    score: () => Sound.playTone(600, 'sine', 0.1),
    powerup: () => {
        Sound.playTone(400, 'square', 0.1);
        setTimeout(() => Sound.playTone(600, 'square', 0.1), 100);
    }
};

/* --- SPRITES (Pixel Art Maps) --- */
// 1 = pixel lleno, 0 = vacío
const SPRITES = {
    dev: [
        [0,1,1,1,0],
        [0,1,1,1,0],
        [1,1,1,1,1],
        [0,1,1,1,0],
        [0,1,0,1,0]
    ],
    bug: [ // Syntax Error (Rojo)
        [1,0,1,0,1],
        [0,1,1,1,0],
        [1,1,1,1,1],
        [0,1,0,1,0],
        [1,0,0,0,1]
    ],
    conflict: [ // Merge Conflict (Morado)
        [0,1,0,1,0],
        [1,1,1,1,1],
        [0,1,0,1,0],
        [1,0,1,0,1],
        [0,0,0,0,0]
    ],
    token: [ // Debug Token
        [0,1,1,1,0],
        [1,0,1,0,1],
        [1,1,1,1,1],
        [1,0,1,0,1],
        [0,1,1,1,0]
    ]
};

/* --- GAME CONFIGURATION --- */
const CONFIG = {
    gravity: 0.6,
    jumpForce: -10,
    speed: 6,
    maxSpeed: 12,
    groundHeight: 20,
    spawnRate: 90 // Frames
};

/* --- CLASSES --- */

class Game {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.width = 0;
        this.height = 0;
        this.frame = 0;
        this.score = 0;
        this.highScore = localStorage.getItem('devRunnerHighScore') || 0;
        this.speed = CONFIG.speed;
        this.isPlaying = false;
        this.isGameOver = false;
        this.entities = [];
        this.particles = [];
        this.player = null;
        
        // Powerups
        this.debugMode = false;
        this.debugTimer = 0;

        // Easter Egg
        this.jetpackUnlocked = false;

        this.resize();
        window.addEventListener('resize', () => this.resize());
        
        // Inputs
        window.addEventListener('keydown', (e) => this.handleInput(e));
        window.addEventListener('touchstart', (e) => this.handleInput(e));
        
        this.ui = {
            score: document.getElementById('score'),
            hi: document.getElementById('high-score'),
            start: document.getElementById('start-screen'),
            over: document.getElementById('game-over-screen'),
            reason: document.getElementById('crash-reason'),
            debug: document.getElementById('debug-mode-indicator')
        };
        
        this.ui.hi.innerText = this.pad(this.highScore);
        
        this.loop = this.loop.bind(this);
    }

    resize() {
        this.width = this.canvas.parentElement.clientWidth;
        this.height = this.canvas.parentElement.clientHeight;
        this.canvas.width = this.width;
        this.canvas.height = this.height;
    }

    start() {
        if (this.isPlaying) return;
        this.isPlaying = true;
        this.isGameOver = false;
        this.score = 0;
        this.speed = CONFIG.speed;
        this.frame = 0;
        this.entities = [];
        this.particles = [];
        this.jetpackUnlocked = false;
        this.debugMode = false;
        
        this.player = new Player(this);
        
        this.ui.start.classList.add('hidden');
        this.ui.over.classList.add('hidden');
        this.ui.debug.classList.add('hidden');
        
        requestAnimationFrame(this.loop);
    }

    handleInput(e) {
        if (e.type === 'keydown' && e.code !== 'Space' && e.code !== 'ArrowUp') return;
        if (e.type === 'touchstart') e.preventDefault(); // Prevenir scroll

        if (!this.isPlaying && !this.isGameOver) {
            this.start();
        } else if (this.isGameOver) {
            this.start(); // Reiniciar
        } else {
            this.player.jump();
        }
    }

    spawnObstacle() {
        const type = Math.random() > 0.7 ? 'token' : 'obstacle';
        
        if (type === 'token') {
             this.entities.push(new Token(this));
        } else {
            // Variedad de obstaculos
            const variant = Math.random();
            if (variant < 0.33) {
                this.entities.push(new Obstacle(this, 'Syntax Error', '#ff5555', SPRITES.bug));
            } else if (variant < 0.66) {
                this.entities.push(new Obstacle(this, 'Merge Conflict', '#bd93f9', SPRITES.conflict, true)); // Flying
            } else {
                this.entities.push(new Obstacle(this, 'Runtime Exception', '#f1fa8c', SPRITES.bug));
            }
        }
    }

    gameOver(reason) {
        this.isPlaying = false;
        this.isGameOver = true;
        Sound.crash();
        
        if (this.score > this.highScore) {
            this.highScore = this.score;
            localStorage.setItem('devRunnerHighScore', this.highScore);
            this.ui.hi.innerText = this.pad(this.highScore);
        }
        
        this.ui.reason.innerText = `Exception: ${reason}`;
        this.ui.over.classList.remove('hidden');
    }

    pad(n) {
        return n.toString().padStart(5, '0');
    }

    update() {
        if (!this.isPlaying) return;

        // Speed progression
        if (this.frame % 600 === 0 && this.speed < CONFIG.maxSpeed) {
            this.speed += 0.5;
        }

        // Score
        if (this.frame % 10 === 0) {
            this.score++;
            this.ui.score.innerText = this.pad(this.score);
            if (this.score % 100 === 0) Sound.score();
            
            // Easter Egg: Jetpack
            if (this.score >= 1000 && !this.jetpackUnlocked) {
                this.jetpackUnlocked = true;
                this.player.enableJetpack();
            }
        }

        // Spawning
        if (this.frame % Math.floor(CONFIG.spawnRate * (6/this.speed)) === 0) {
            this.spawnObstacle();
        }

        // Powerup logic
        if (this.debugMode) {
            this.debugTimer--;
            if (this.debugTimer <= 0) {
                this.debugMode = false;
                this.ui.debug.classList.add('hidden');
                this.speed = this.originalSpeed; // Restaurar velocidad
            }
        }

        this.player.update();

        // Entities
        for (let i = this.entities.length - 1; i >= 0; i--) {
            let ent = this.entities[i];
            ent.update();
            if (ent.markedForDeletion) this.entities.splice(i, 1);
        }
        
        // Particles
        for (let i = this.particles.length - 1; i >= 0; i--) {
            this.particles[i].update();
            if (this.particles[i].opacity <= 0) this.particles.splice(i, 1);
        }

        this.frame++;
    }

    draw() {
        this.ctx.clearRect(0, 0, this.width, this.height);

        // Ground line
        this.ctx.beginPath();
        this.ctx.moveTo(0, this.height - CONFIG.groundHeight);
        this.ctx.lineTo(this.width, this.height - CONFIG.groundHeight);
        this.ctx.strokeStyle = '#66fcf1'; // Nuevo color para la línea del suelo
        this.ctx.lineWidth = 2;
        this.ctx.stroke();

        // Draw Entities
        this.player.draw(this.ctx);
        this.entities.forEach(ent => ent.draw(this.ctx));
        this.particles.forEach(p => p.draw(this.ctx));
    }

    loop() {
        this.update();
        this.draw();
        if (this.isPlaying) requestAnimationFrame(this.loop);
    }

    activateDebugMode() {
        this.debugMode = true;
        this.debugTimer = 300; // 5 segundos aprox
        this.originalSpeed = this.speed;
        this.speed = this.speed * 0.5; // Slow motion
        this.ui.debug.classList.remove('hidden');
        Sound.powerup();
    }
}

class Entity {
    constructor(game, x, y, w, h) {
        this.game = game;
        this.x = x;
        this.y = y;
        this.w = w;
        this.h = h;
        this.markedForDeletion = false;
    }
    
    drawPixelArt(ctx, map, color) {
        ctx.fillStyle = color;
        const pixelSize = this.w / 5; // Asumiendo grid 5x5
        
        for(let r=0; r<5; r++) {
            for(let c=0; c<5; c++) {
                if(map[r] && map[r][c]) {
                    ctx.fillRect(this.x + c*pixelSize, this.y + r*pixelSize, pixelSize, pixelSize);
                }
            }
        }
    }
}

class Player extends Entity {
    constructor(game) {
        super(game, 50, 0, 40, 40);
        this.y = game.height - CONFIG.groundHeight - this.h;
        this.vy = 0;
        this.grounded = true;
        this.hasJetpack = false;
    }

    jump() {
        if (this.grounded) {
            this.vy = CONFIG.jumpForce;
            this.grounded = false;
            Sound.jump();
        } else if (this.hasJetpack) {
            // Double jump / Fly
            this.vy = CONFIG.jumpForce * 0.8;
            this.spawnJetpackParticles();
            Sound.jump();
        }
    }
    
    enableJetpack() {
        this.hasJetpack = true;
        // Visual feedback
        for(let i=0; i<10; i++) this.spawnJetpackParticles();
    }

    spawnJetpackParticles() {
        for(let i=0; i<3; i++) {
            this.game.particles.push(new Particle(
                this.x, this.y + this.h, 
                '#00ff00', -2, Math.random() * 4
            ));
        }
    }

    update() {
        this.vy += CONFIG.gravity;
        this.y += this.vy;

        // Ground Collision
        if (this.y > this.game.height - CONFIG.groundHeight - this.h) {
            this.y = this.game.height - CONFIG.groundHeight - this.h;
            this.vy = 0;
            this.grounded = true;
        }
    }

    draw(ctx) {
        // Color cambia si hay jetpack
        const color = this.hasJetpack ? '#00ff00' : '#50fa7b';
        this.drawPixelArt(ctx, SPRITES.dev, color);
    }
}

class Obstacle extends Entity {
    constructor(game, name, color, spriteMap, flying = false) {
        super(game, game.width, 0, 30, 30);
        this.name = name;
        this.color = color;
        this.spriteMap = spriteMap;
        
        if (flying) {
            this.y = game.height - CONFIG.groundHeight - this.h - 40 - (Math.random() * 30);
        } else {
            this.y = game.height - CONFIG.groundHeight - this.h;
        }
    }

    update() {
        this.x -= this.game.speed;
        if (this.x + this.w < 0) this.markedForDeletion = true;

        // Collision Detection (AABB)
        const p = this.game.player;
        // Hacemos la hitbox un poco más pequeña para ser generosos
        const buffer = 5;
        
        if (
            p.x < this.x + this.w - buffer &&
            p.x + p.w > this.x + buffer &&
            p.y < this.y + this.h - buffer &&
            p.y + p.h > this.y + buffer
        ) {
            this.game.gameOver(this.name);
        }
    }

    draw(ctx) {
        this.drawPixelArt(ctx, this.spriteMap, this.color);
    }
}

class Token extends Entity {
    constructor(game) {
        super(game, game.width, 0, 20, 20);
        this.y = game.height - CONFIG.groundHeight - 80; // Siempre flotando
        this.oscillation = Math.random() * Math.PI;
    }

    update() {
        this.x -= this.game.speed;
        this.oscillation += 0.1;
        this.y += Math.sin(this.oscillation); // Flotar arriba y abajo

        if (this.x + this.w < 0) this.markedForDeletion = true;

        // Collision
        const p = this.game.player;
        if (
            p.x < this.x + this.w &&
            p.x + p.w > this.x &&
            p.y < this.y + this.h &&
            p.y + p.h > this.y
        ) {
            this.game.activateDebugMode();
            this.markedForDeletion = true;
            // Particle effect
            for(let i=0; i<5; i++) {
                this.game.particles.push(new Particle(this.x, this.y, '#fff', Math.random()*4-2, Math.random()*4-2));
            }
        }
    }

    draw(ctx) {
        this.drawPixelArt(ctx, SPRITES.token, '#8be9fd');
    }
}

class Particle {
    constructor(x, y, color, vx, vy) {
        this.x = x;
        this.y = y;
        this.color = color;
        this.vx = vx || Math.random() * 2 - 1;
        this.vy = vy || Math.random() * 2 - 1;
        this.size = Math.random() * 4 + 1;
        this.opacity = 1;
    }

    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.opacity -= 0.05;
    }

    draw(ctx) {
        ctx.save();
        ctx.globalAlpha = this.opacity;
        ctx.fillStyle = this.color;
        ctx.fillRect(this.x, this.y, this.size, this.size);
        ctx.restore();
    }
}

// Iniciar instancia
const game = new Game();
