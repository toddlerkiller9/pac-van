const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

canvas.width = window.innerWidth;
canvas.height = window.innerHeight;

// DOM Elements
const startScreen = document.getElementById('start-screen');
const gameOverScreen = document.getElementById('game-over-screen');
const scoreEl = document.getElementById('score');
const finalScoreEl = document.getElementById('final-score');
const healthBar = document.getElementById('health-bar');
const startBtn = document.getElementById('start-btn');
const restartBtn = document.getElementById('restart-btn');

// Game State
let isPlaying = false;
let score = 0;
let frameCount = 0;
let animationId;

// Entities
let player;
let projectiles = [];
let enemies = [];
let particles = [];
let stars = [];

// Input
const mouse = {
    x: canvas.width / 2,
    y: canvas.height / 2,
    isDown: false
};

window.addEventListener('mousemove', (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
});

window.addEventListener('mousedown', () => mouse.isDown = true);
window.addEventListener('mouseup', () => mouse.isDown = false);
window.addEventListener('resize', () => {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
});

// Classes
class Player {
    constructor() {
        this.x = canvas.width / 2;
        this.y = canvas.height / 2;
        this.radius = 15;
        this.color = '#00f0ff';
        this.health = 100;
        this.maxHealth = 100;
        this.speed = 0.1; // Smoothing factor for mouse follow
        this.fireCooldown = 0;
    }

    draw() {
        ctx.save();
        ctx.beginPath();
        
        // Ship shape (triangle)
        ctx.translate(this.x, this.y);
        ctx.moveTo(0, -this.radius * 1.5);
        ctx.lineTo(this.radius, this.radius);
        ctx.lineTo(-this.radius, this.radius);
        ctx.closePath();
        
        ctx.fillStyle = this.color;
        ctx.shadowColor = this.color;
        ctx.shadowBlur = 20;
        ctx.fill();
        
        ctx.restore();
    }

    update() {
        // Smoothly follow mouse
        this.x += (mouse.x - this.x) * this.speed;
        this.y += (mouse.y - this.y) * this.speed;

        // Keep inside bounds
        this.x = Math.max(this.radius, Math.min(canvas.width - this.radius, this.x));
        this.y = Math.max(this.radius, Math.min(canvas.height - this.radius, this.y));

        if (this.fireCooldown > 0) this.fireCooldown--;

        if (mouse.isDown && this.fireCooldown === 0) {
            this.shoot();
            this.fireCooldown = 10; // Frames between shots
        }

        this.draw();
    }

    shoot() {
        projectiles.push(new Projectile(this.x, this.y - this.radius, -15, '#00f0ff'));
    }

    takeDamage(amount) {
        this.health -= amount;
        const healthPercent = Math.max(0, (this.health / this.maxHealth) * 100);
        healthBar.style.width = `${healthPercent}%`;
        
        if (this.health <= 0) {
            gameOver();
        }
    }
}

class Projectile {
    constructor(x, y, velocity, color) {
        this.x = x;
        this.y = y;
        this.velocity = velocity;
        this.radius = 4;
        this.color = color;
    }

    draw() {
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fillStyle = this.color;
        ctx.shadowColor = this.color;
        ctx.shadowBlur = 10;
        ctx.fill();
    }

    update() {
        this.y += this.velocity;
        this.draw();
    }
}

class Enemy {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.radius = Math.random() * 15 + 10;
        this.velocity = Math.random() * 2 + 2 + (score * 0.01); // Speeds up over time
        this.color = '#ff0055';
        this.health = this.radius * 2;
    }

    draw() {
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fillStyle = this.color;
        ctx.shadowColor = this.color;
        ctx.shadowBlur = 15;
        ctx.fill();
    }

    update() {
        this.y += this.velocity;
        this.draw();
    }
}

class Particle {
    constructor(x, y, velocityX, velocityY, radius, color) {
        this.x = x;
        this.y = y;
        this.velocityX = velocityX;
        this.velocityY = velocityY;
        this.radius = radius;
        this.color = color;
        this.alpha = 1;
    }

    draw() {
        ctx.save();
        ctx.globalAlpha = this.alpha;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fillStyle = this.color;
        ctx.shadowColor = this.color;
        ctx.shadowBlur = 10;
        ctx.fill();
        ctx.restore();
    }

    update() {
        this.x += this.velocityX;
        this.y += this.velocityY;
        this.alpha -= 0.02;
        this.draw();
    }
}

class Star {
    constructor() {
        this.x = Math.random() * canvas.width;
        this.y = Math.random() * canvas.height;
        this.size = Math.random() * 2;
        this.speed = Math.random() * 0.5 + 0.1;
    }

    draw() {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
        ctx.fillRect(this.x, this.y, this.size, this.size);
    }

    update() {
        this.y += this.speed;
        if (this.y > canvas.height) {
            this.y = 0;
            this.x = Math.random() * canvas.width;
        }
        this.draw();
    }
}

// Functions
function initBackground() {
    stars = [];
    for (let i = 0; i < 100; i++) {
        stars.push(new Star());
    }
}

function spawnEnemies() {
    // Spawn rate increases with score
    const spawnRate = Math.max(20, 60 - Math.floor(score / 50));
    
    if (frameCount % spawnRate === 0) {
        const x = Math.random() * (canvas.width - 30) + 15;
        enemies.push(new Enemy(x, -30));
    }
}

function createExplosion(x, y, color) {
    for (let i = 0; i < 15; i++) {
        const velocityX = (Math.random() - 0.5) * 6;
        const velocityY = (Math.random() - 0.5) * 6;
        particles.push(new Particle(x, y, velocityX, velocityY, Math.random() * 3 + 1, color));
    }
}

function checkCollisions() {
    // Projectiles hit enemies
    projectiles.forEach((p, pIndex) => {
        enemies.forEach((e, eIndex) => {
            const dist = Math.hypot(p.x - e.x, p.y - e.y);
            
            if (dist - e.radius - p.radius < 0) {
                // Hit
                setTimeout(() => {
                    projectiles.splice(pIndex, 1);
                    e.health -= 25;
                    
                    if (e.health <= 0) {
                        enemies.splice(eIndex, 1);
                        createExplosion(e.x, e.y, e.color);
                        score += 10;
                        scoreEl.innerText = score;
                    } else {
                        createExplosion(p.x, p.y, '#ffffff'); // Small spark
                    }
                }, 0);
            }
        });
    });

    // Enemies hit player
    enemies.forEach((e, eIndex) => {
        const dist = Math.hypot(player.x - e.x, player.y - e.y);
        
        if (dist - e.radius - player.radius < 0) {
            setTimeout(() => {
                enemies.splice(eIndex, 1);
                createExplosion(player.x, player.y, player.color);
                player.takeDamage(20);
            }, 0);
        }
    });
}

function animate() {
    animationId = requestAnimationFrame(animate);
    
    // Clear screen with trail effect
    ctx.fillStyle = 'rgba(5, 5, 10, 0.3)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    stars.forEach(star => star.update());

    if (!isPlaying) return;

    frameCount++;
    
    player.update();
    spawnEnemies();
    checkCollisions();

    // Update Particles
    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        if (p.alpha <= 0) {
            particles.splice(i, 1);
        } else {
            p.update();
        }
    }

    // Update Projectiles
    for (let i = projectiles.length - 1; i >= 0; i--) {
        const p = projectiles[i];
        if (p.y < 0) {
            projectiles.splice(i, 1);
        } else {
            p.update();
        }
    }

    // Update Enemies
    for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        if (e.y > canvas.height + e.radius) {
            enemies.splice(i, 1);
            player.takeDamage(5); // Penalty for letting enemies pass
        } else {
            e.update();
        }
    }
}

function startGame() {
    isPlaying = true;
    score = 0;
    frameCount = 0;
    scoreEl.innerText = score;
    player = new Player();
    projectiles = [];
    enemies = [];
    particles = [];
    
    startScreen.classList.add('hidden');
    gameOverScreen.classList.add('hidden');
    healthBar.style.width = '100%';
}

function gameOver() {
    isPlaying = false;
    finalScoreEl.innerText = score;
    gameOverScreen.classList.remove('hidden');
}

// Event Listeners
startBtn.addEventListener('click', startGame);
restartBtn.addEventListener('click', startGame);

// Initialize
initBackground();
animate();
