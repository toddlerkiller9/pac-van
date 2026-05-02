const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d', { alpha: false }); // Optimize for no transparency on background

const scoreElement = document.getElementById('score');
const gameOverScreen = document.getElementById('game-over-screen');
const finalScoreElement = document.getElementById('final-score');
const restartBtn = document.getElementById('restart-btn');

canvas.width = window.innerWidth;
canvas.height = window.innerHeight;

let score = 0;
let animationId;
let isGameOver = false;

// Input handling
const keys = {
    w: false, a: false, s: false, d: false,
    ArrowUp: false, ArrowLeft: false, ArrowDown: false, ArrowRight: false
};
const mouse = { x: canvas.width / 2, y: canvas.height / 2, isDown: false };

window.addEventListener('keydown', e => { if (keys.hasOwnProperty(e.key.toLowerCase())) keys[e.key.toLowerCase()] = true; if (keys.hasOwnProperty(e.key)) keys[e.key] = true; });
window.addEventListener('keyup', e => { if (keys.hasOwnProperty(e.key.toLowerCase())) keys[e.key.toLowerCase()] = false; if (keys.hasOwnProperty(e.key)) keys[e.key] = false; });
window.addEventListener('mousemove', e => { mouse.x = e.clientX; mouse.y = e.clientY; });
window.addEventListener('mousedown', () => { mouse.isDown = true; });
window.addEventListener('mouseup', () => { mouse.isDown = false; });
window.addEventListener('resize', () => { canvas.width = window.innerWidth; canvas.height = window.innerHeight; });

class Player {
    constructor(x, y, radius, color) {
        this.x = x;
        this.y = y;
        this.radius = radius;
        this.color = color;
        this.speed = 5;
    }

    draw() {
        ctx.save();
        ctx.shadowBlur = 20;
        ctx.shadowColor = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2, false);
        ctx.fillStyle = this.color;
        ctx.fill();
        
        // Draw aiming line
        ctx.beginPath();
        ctx.moveTo(this.x, this.y);
        const angle = Math.atan2(mouse.y - this.y, mouse.x - this.x);
        ctx.lineTo(this.x + Math.cos(angle) * 30, this.y + Math.sin(angle) * 30);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.stroke();
        
        ctx.restore();
    }

    update() {
        if ((keys.w || keys.ArrowUp) && this.y - this.radius > 0) this.y -= this.speed;
        if ((keys.s || keys.ArrowDown) && this.y + this.radius < canvas.height) this.y += this.speed;
        if ((keys.a || keys.ArrowLeft) && this.x - this.radius > 0) this.x -= this.speed;
        if ((keys.d || keys.ArrowRight) && this.x + this.radius < canvas.width) this.x += this.speed;
        this.draw();
    }
}

class Projectile {
    constructor(x, y, radius, color, velocity) {
        this.x = x;
        this.y = y;
        this.radius = radius;
        this.color = color;
        this.velocity = velocity;
    }

    draw() {
        ctx.save();
        ctx.shadowBlur = 10;
        ctx.shadowColor = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2, false);
        ctx.fillStyle = this.color;
        ctx.fill();
        ctx.restore();
    }

    update() {
        this.x += this.velocity.x;
        this.y += this.velocity.y;
        this.draw();
    }
}

class Enemy {
    constructor(x, y, radius, color, velocity) {
        this.x = x;
        this.y = y;
        this.radius = radius;
        this.color = color;
        this.velocity = velocity;
    }

    draw() {
        ctx.save();
        ctx.shadowBlur = 15;
        ctx.shadowColor = this.color;
        ctx.beginPath();
        // Spiky shape
        const spikes = 5;
        const outerRadius = this.radius;
        const innerRadius = this.radius / 2;
        let rot = Math.PI / 2 * 3;
        const step = Math.PI / spikes;
        ctx.moveTo(this.x, this.y - outerRadius);
        for(let i = 0; i < spikes; i++) {
            ctx.lineTo(this.x + Math.cos(rot) * outerRadius, this.y + Math.sin(rot) * outerRadius);
            rot += step;
            ctx.lineTo(this.x + Math.cos(rot) * innerRadius, this.y + Math.sin(rot) * innerRadius);
            rot += step;
        }
        ctx.lineTo(this.x, this.y - outerRadius);
        ctx.closePath();
        ctx.fillStyle = this.color;
        ctx.fill();
        ctx.restore();
    }

    update() {
        // Move towards player
        const angle = Math.atan2(player.y - this.y, player.x - this.x);
        this.velocity.x = Math.cos(angle) * 2;
        this.velocity.y = Math.sin(angle) * 2;
        
        this.x += this.velocity.x;
        this.y += this.velocity.y;
        this.draw();
    }
}

const friction = 0.98;
class Particle {
    constructor(x, y, radius, color, velocity) {
        this.x = x;
        this.y = y;
        this.radius = radius;
        this.color = color;
        this.velocity = velocity;
        this.alpha = 1;
    }

    draw() {
        ctx.save();
        ctx.globalAlpha = this.alpha;
        ctx.shadowBlur = 10;
        ctx.shadowColor = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2, false);
        ctx.fillStyle = this.color;
        ctx.fill();
        ctx.restore();
    }

    update() {
        this.velocity.x *= friction;
        this.velocity.y *= friction;
        this.x += this.velocity.x;
        this.y += this.velocity.y;
        this.alpha -= 0.01;
        this.draw();
    }
}

let player;
let projectiles = [];
let enemies = [];
let particles = [];
let spawnInterval;
let shootInterval;

function init() {
    player = new Player(canvas.width / 2, canvas.height / 2, 15, '#00ffff');
    projectiles = [];
    enemies = [];
    particles = [];
    score = 0;
    scoreElement.innerHTML = score;
    isGameOver = false;
    gameOverScreen.classList.add('hidden');
    
    clearInterval(spawnInterval);
    clearInterval(shootInterval);
    
    spawnInterval = setInterval(spawnEnemy, 1000);
    shootInterval = setInterval(shootProjectile, 150); // Auto-fire rate when mouse down
    
    animate();
}

function spawnEnemy() {
    const radius = Math.random() * 15 + 10;
    let x, y;
    if (Math.random() < 0.5) {
        x = Math.random() < 0.5 ? 0 - radius : canvas.width + radius;
        y = Math.random() * canvas.height;
    } else {
        x = Math.random() * canvas.width;
        y = Math.random() < 0.5 ? 0 - radius : canvas.height + radius;
    }

    const color = `hsl(${Math.random() * 360}, 100%, 50%)`;
    enemies.push(new Enemy(x, y, radius, color, { x: 0, y: 0 }));
}

function shootProjectile() {
    if (!mouse.isDown || isGameOver) return;
    
    const angle = Math.atan2(mouse.y - player.y, mouse.x - player.x);
    const velocity = {
        x: Math.cos(angle) * 12,
        y: Math.sin(angle) * 12
    };
    projectiles.push(new Projectile(player.x, player.y, 4, '#ffffff', velocity));
}

function createExplosion(x, y, color, count = 15) {
    for (let i = 0; i < count; i++) {
        particles.push(new Particle(x, y, Math.random() * 3, color, {
            x: (Math.random() - 0.5) * (Math.random() * 8),
            y: (Math.random() - 0.5) * (Math.random() * 8)
        }));
    }
}

function animate() {
    if (isGameOver) return;
    animationId = requestAnimationFrame(animate);
    
    // Slight trail effect
    ctx.fillStyle = 'rgba(5, 5, 5, 0.2)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // Background Grid effect
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.lineWidth = 1;
    for(let i = 0; i < canvas.width; i+=50) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, canvas.height); ctx.stroke();
    }
    for(let i = 0; i < canvas.height; i+=50) {
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(canvas.width, i); ctx.stroke();
    }

    player.update();

    particles.forEach((particle, index) => {
        if (particle.alpha <= 0) {
            particles.splice(index, 1);
        } else {
            particle.update();
        }
    });

    projectiles.forEach((projectile, pIndex) => {
        projectile.update();

        // Remove projectiles off screen
        if (projectile.x + projectile.radius < 0 || projectile.x - projectile.radius > canvas.width ||
            projectile.y + projectile.radius < 0 || projectile.y - projectile.radius > canvas.height) {
            setTimeout(() => { projectiles.splice(pIndex, 1); }, 0);
        }
    });

    enemies.forEach((enemy, eIndex) => {
        enemy.update();

        // Player Collision
        const dist = Math.hypot(player.x - enemy.x, player.y - enemy.y);
        if (dist - enemy.radius - player.radius < 1) {
            gameOver();
        }

        // Projectile Collision
        projectiles.forEach((projectile, pIndex) => {
            const pDist = Math.hypot(projectile.x - enemy.x, projectile.y - enemy.y);
            if (pDist - enemy.radius - projectile.radius < 1) {
                // Hit
                createExplosion(projectile.x, projectile.y, enemy.color);
                
                if (enemy.radius - 10 > 10) {
                    // Shrink enemy
                    score += 50;
                    scoreElement.innerHTML = score;
                    enemy.radius -= 10;
                    setTimeout(() => { projectiles.splice(pIndex, 1); }, 0);
                } else {
                    // Destroy enemy
                    score += 100;
                    scoreElement.innerHTML = score;
                    createExplosion(enemy.x, enemy.y, enemy.color, 30);
                    setTimeout(() => {
                        enemies.splice(eIndex, 1);
                        projectiles.splice(pIndex, 1);
                    }, 0);
                }
            }
        });
    });
}

function gameOver() {
    isGameOver = true;
    cancelAnimationFrame(animationId);
    clearInterval(spawnInterval);
    clearInterval(shootInterval);
    finalScoreElement.innerHTML = score;
    gameOverScreen.classList.remove('hidden');
}

restartBtn.addEventListener('click', init);

// Start game
init();
