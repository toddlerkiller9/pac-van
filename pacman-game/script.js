const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreValue = document.getElementById('scoreValue');
const livesBoard = document.getElementById('livesBoard');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlayTitle');
const overlaySubtitle = document.getElementById('overlaySubtitle');

// Game Constants
const TILE_SIZE = 24;
const MAP_ROWS = 21;
const MAP_COLS = 21;
canvas.width = MAP_COLS * TILE_SIZE;
canvas.height = MAP_ROWS * TILE_SIZE;

// 0: Empty, 1: Wall, 2: Dot, 3: Power Pellet
const levelMap = [
    [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
    [1,2,2,2,2,2,2,2,2,2,1,2,2,2,2,2,2,2,2,2,1],
    [1,3,1,1,1,2,1,1,1,2,1,2,1,1,1,2,1,1,1,3,1],
    [1,2,1,1,1,2,1,1,1,2,1,2,1,1,1,2,1,1,1,2,1],
    [1,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,1],
    [1,2,1,1,1,2,1,2,1,1,1,1,1,2,1,2,1,1,1,2,1],
    [1,2,2,2,2,2,1,2,2,2,1,2,2,2,1,2,2,2,2,2,1],
    [1,1,1,1,1,2,1,1,1,0,1,0,1,1,1,2,1,1,1,1,1],
    [0,0,0,0,1,2,1,0,0,0,0,0,0,0,1,2,1,0,0,0,0],
    [1,1,1,1,1,2,1,0,1,1,0,1,1,0,1,2,1,1,1,1,1],
    [0,0,0,0,0,2,0,0,1,0,0,0,1,0,0,2,0,0,0,0,0],
    [1,1,1,1,1,2,1,0,1,1,1,1,1,0,1,2,1,1,1,1,1],
    [0,0,0,0,1,2,1,0,0,0,0,0,0,0,1,2,1,0,0,0,0],
    [1,1,1,1,1,2,1,2,1,1,1,1,1,2,1,2,1,1,1,1,1],
    [1,2,2,2,2,2,2,2,2,2,1,2,2,2,2,2,2,2,2,2,1],
    [1,2,1,1,1,2,1,1,1,2,1,2,1,1,1,2,1,1,1,2,1],
    [1,3,2,2,1,2,2,2,2,2,0,2,2,2,2,2,1,2,2,3,1],
    [1,1,1,2,1,2,1,2,1,1,1,1,1,2,1,2,1,2,1,1,1],
    [1,2,2,2,2,2,1,2,2,2,1,2,2,2,1,2,2,2,2,2,1],
    [1,2,1,1,1,1,1,1,1,2,1,2,1,1,1,1,1,1,1,2,1],
    [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1]
];

// Map grid copy for game state
let grid = [];
let score = 0;
let lives = 3;
let gameState = 'START'; // START, PLAYING, GAMEOVER, WIN
let animationId;

// Entities
const pacman = {
    x: 10 * TILE_SIZE + TILE_SIZE/2,
    y: 16 * TILE_SIZE + TILE_SIZE/2,
    radius: TILE_SIZE * 0.4,
    speed: 2.5,
    vx: 0,
    vy: 0,
    nextVx: 0,
    nextVy: 0,
    angle: 0,
    mouthOpen: 0,
    mouthDir: 1
};

const ghosts = [
    { id: 'blinky', color: '#ff003c', x: 10 * TILE_SIZE + TILE_SIZE/2, y: 8 * TILE_SIZE + TILE_SIZE/2, vx: 2, vy: 0, state: 'scatter', homeX: 10, homeY: 8 },
    { id: 'pinky', color: '#ff0055', x: 9 * TILE_SIZE + TILE_SIZE/2, y: 10 * TILE_SIZE + TILE_SIZE/2, vx: 0, vy: -2, state: 'scatter', homeX: 9, homeY: 10 },
    { id: 'inky', color: '#00f0ff', x: 10 * TILE_SIZE + TILE_SIZE/2, y: 10 * TILE_SIZE + TILE_SIZE/2, vx: 0, vy: -2, state: 'scatter', homeX: 10, homeY: 10 },
    { id: 'clyde', color: '#ff8800', x: 11 * TILE_SIZE + TILE_SIZE/2, y: 10 * TILE_SIZE + TILE_SIZE/2, vx: 0, vy: -2, state: 'scatter', homeX: 11, homeY: 10 }
];

// Colors
const COLORS = {
    wall: '#00f0ff',
    dot: '#ffffff',
    pellet: '#ffee00'
};

function initGame() {
    grid = levelMap.map(row => [...row]);
    score = 0;
    lives = 3;
    updateScore();
    updateLives();
    resetPositions();
}

function resetPositions() {
    pacman.x = 10 * TILE_SIZE + TILE_SIZE/2;
    pacman.y = 16 * TILE_SIZE + TILE_SIZE/2;
    pacman.vx = 0;
    pacman.vy = 0;
    pacman.nextVx = 0;
    pacman.nextVy = 0;
    pacman.angle = 0;

    ghosts.forEach(g => {
        g.x = g.homeX * TILE_SIZE + TILE_SIZE/2;
        g.y = g.homeY * TILE_SIZE + TILE_SIZE/2;
        g.vx = g.id === 'blinky' ? 2 : 0;
        g.vy = g.id === 'blinky' ? 0 : -2;
        g.state = 'scatter';
    });
}

function drawMap() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    for (let row = 0; row < MAP_ROWS; row++) {
        for (let col = 0; col < MAP_COLS; col++) {
            const tile = grid[row][col];
            const x = col * TILE_SIZE;
            const y = row * TILE_SIZE;
            
            if (tile === 1) {
                // Draw neon wall
                ctx.fillStyle = 'transparent';
                ctx.strokeStyle = COLORS.wall;
                ctx.lineWidth = 2;
                ctx.shadowBlur = 10;
                ctx.shadowColor = COLORS.wall;
                ctx.strokeRect(x + 2, y + 2, TILE_SIZE - 4, TILE_SIZE - 4);
                ctx.shadowBlur = 0;
            } else if (tile === 2) {
                // Draw dot
                ctx.fillStyle = COLORS.dot;
                ctx.shadowBlur = 5;
                ctx.shadowColor = COLORS.dot;
                ctx.beginPath();
                ctx.arc(x + TILE_SIZE/2, y + TILE_SIZE/2, 3, 0, Math.PI * 2);
                ctx.fill();
                ctx.shadowBlur = 0;
            } else if (tile === 3) {
                // Draw power pellet
                ctx.fillStyle = COLORS.pellet;
                ctx.shadowBlur = 15;
                ctx.shadowColor = COLORS.pellet;
                ctx.beginPath();
                ctx.arc(x + TILE_SIZE/2, y + TILE_SIZE/2, 6, 0, Math.PI * 2);
                ctx.fill();
                ctx.shadowBlur = 0;
            }
        }
    }
}

function drawPacman() {
    ctx.save();
    ctx.translate(pacman.x, pacman.y);
    ctx.rotate(pacman.angle);
    
    // Animate mouth
    pacman.mouthOpen += 0.1 * pacman.mouthDir;
    if (pacman.mouthOpen >= 0.5 || pacman.mouthOpen <= 0) {
        pacman.mouthDir *= -1;
    }
    
    ctx.fillStyle = '#ffee00';
    ctx.shadowBlur = 15;
    ctx.shadowColor = '#ffee00';
    ctx.beginPath();
    ctx.arc(0, 0, pacman.radius, pacman.mouthOpen * Math.PI, (2 - pacman.mouthOpen) * Math.PI);
    ctx.lineTo(0, 0);
    ctx.fill();
    ctx.restore();
}

function drawGhosts() {
    ghosts.forEach(g => {
        ctx.fillStyle = g.state === 'frightened' ? '#0000ff' : g.color;
        ctx.shadowBlur = 15;
        ctx.shadowColor = ctx.fillStyle;
        
        ctx.beginPath();
        // Ghost body shape
        ctx.arc(g.x, g.y - 2, TILE_SIZE/2 - 2, Math.PI, 0);
        ctx.lineTo(g.x + TILE_SIZE/2 - 2, g.y + TILE_SIZE/2 - 2);
        
        // Wavy bottom
        ctx.lineTo(g.x + TILE_SIZE/4, g.y + TILE_SIZE/2 - 6);
        ctx.lineTo(g.x, g.y + TILE_SIZE/2 - 2);
        ctx.lineTo(g.x - TILE_SIZE/4, g.y + TILE_SIZE/2 - 6);
        ctx.lineTo(g.x - TILE_SIZE/2 + 2, g.y + TILE_SIZE/2 - 2);
        
        ctx.fill();
        
        // Eyes
        if (g.state !== 'frightened') {
            ctx.fillStyle = 'white';
            ctx.shadowBlur = 0;
            ctx.beginPath();
            ctx.arc(g.x - 4, g.y - 4, 3, 0, Math.PI * 2);
            ctx.arc(g.x + 4, g.y - 4, 3, 0, Math.PI * 2);
            ctx.fill();
            
            ctx.fillStyle = 'blue';
            ctx.beginPath();
            ctx.arc(g.x - 4 + g.vx*0.5, g.y - 4 + g.vy*0.5, 1.5, 0, Math.PI * 2);
            ctx.arc(g.x + 4 + g.vx*0.5, g.y - 4 + g.vy*0.5, 1.5, 0, Math.PI * 2);
            ctx.fill();
        } else {
            // Frightened face
            ctx.strokeStyle = '#ffee00';
            ctx.lineWidth = 2;
            ctx.shadowBlur = 5;
            ctx.shadowColor = '#ffee00';
            ctx.beginPath();
            ctx.moveTo(g.x - 4, g.y + 2);
            ctx.lineTo(g.x - 2, g.y - 1);
            ctx.lineTo(g.x, g.y + 2);
            ctx.lineTo(g.x + 2, g.y - 1);
            ctx.lineTo(g.x + 4, g.y + 2);
            ctx.stroke();
            
            ctx.fillStyle = '#ffee00';
            ctx.beginPath();
            ctx.arc(g.x - 4, g.y - 4, 1.5, 0, Math.PI*2);
            ctx.arc(g.x + 4, g.y - 4, 1.5, 0, Math.PI*2);
            ctx.fill();
        }
    });
}

function updatePacman() {
    let nextX = pacman.x + pacman.vx;
    let nextY = pacman.y + pacman.vy;
    
    const currentCol = Math.floor(pacman.x / TILE_SIZE);
    const currentRow = Math.floor(pacman.y / TILE_SIZE);

    // Wall collision checks using edges
    if (pacman.vx > 0) { // moving right
        let rightEdge = nextX + pacman.radius;
        let rightCol = Math.floor(rightEdge / TILE_SIZE);
        if (rightCol < MAP_COLS && grid[currentRow] && grid[currentRow][rightCol] === 1) {
            nextX = rightCol * TILE_SIZE - pacman.radius - 0.1;
            pacman.vx = 0;
        }
    } else if (pacman.vx < 0) { // moving left
        let leftEdge = nextX - pacman.radius;
        let leftCol = Math.floor(leftEdge / TILE_SIZE);
        if (leftCol >= 0 && grid[currentRow] && grid[currentRow][leftCol] === 1) {
            nextX = (leftCol + 1) * TILE_SIZE + pacman.radius + 0.1;
            pacman.vx = 0;
        }
    } else if (pacman.vy > 0) { // moving down
        let bottomEdge = nextY + pacman.radius;
        let bottomRow = Math.floor(bottomEdge / TILE_SIZE);
        if (bottomRow < MAP_ROWS && grid[bottomRow] && grid[bottomRow][currentCol] === 1) {
            nextY = bottomRow * TILE_SIZE - pacman.radius - 0.1;
            pacman.vy = 0;
        }
    } else if (pacman.vy < 0) { // moving up
        let topEdge = nextY - pacman.radius;
        let topRow = Math.floor(topEdge / TILE_SIZE);
        if (topRow >= 0 && grid[topRow] && grid[topRow][currentCol] === 1) {
            nextY = (topRow + 1) * TILE_SIZE + pacman.radius + 0.1;
            pacman.vy = 0;
        }
    }

    // Screen wrap
    if (nextX < -pacman.radius) nextX = canvas.width + pacman.radius;
    if (nextX > canvas.width + pacman.radius) nextX = -pacman.radius;

    pacman.x = nextX;
    pacman.y = nextY;
    
    // Eat dots based on new position
    const newCol = Math.floor(pacman.x / TILE_SIZE);
    const newRow = Math.floor(pacman.y / TILE_SIZE);
    
    if (newRow >= 0 && newRow < MAP_ROWS && newCol >= 0 && newCol < MAP_COLS) {
        if (grid[newRow][newCol] === 2) {
            grid[newRow][newCol] = 0;
            score += 10;
            updateScore();
        } else if (grid[newRow][newCol] === 3) {
            grid[newRow][newCol] = 0;
            score += 50;
            updateScore();
            triggerFrightenedMode();
        }
    }
}

function updateGhosts() {
    // Simple ghost AI for now: wander randomly at intersections
    ghosts.forEach(g => {
        const xDist = Math.abs((g.x % TILE_SIZE) - TILE_SIZE/2);
        const yDist = Math.abs((g.y % TILE_SIZE) - TILE_SIZE/2);
        
        if (xDist < 2 && yDist < 2) {
            const col = Math.floor(g.x / TILE_SIZE);
            const row = Math.floor(g.y / TILE_SIZE);
            
            // Snap to center
            g.x = col * TILE_SIZE + TILE_SIZE/2;
            g.y = row * TILE_SIZE + TILE_SIZE/2;
            
            // Find valid directions
            const dirs = [
                { vx: 0, vy: -g.speed || -2 }, // up
                { vx: g.speed || 2, vy: 0 },   // right
                { vx: 0, vy: g.speed || 2 },   // down
                { vx: -(g.speed || 2), vy: 0 } // left
            ];
            
            const validDirs = dirs.filter(d => {
                // Don't reverse direction directly unless trapped
                if (d.vx === -g.vx && d.vy === -g.vy && (g.vx !== 0 || g.vy !== 0)) return false;
                
                const nc = col + Math.sign(d.vx);
                const nr = row + Math.sign(d.vy);
                return nr >= 0 && nr < MAP_ROWS && nc >= 0 && nc < MAP_COLS && grid[nr][nc] !== 1;
            });
            
            if (validDirs.length > 0) {
                const pick = validDirs[Math.floor(Math.random() * validDirs.length)];
                g.vx = pick.vx;
                g.vy = pick.vy;
            } else {
                // Reverse if stuck
                g.vx *= -1;
                g.vy *= -1;
            }
        }
        
        g.x += g.vx;
        g.y += g.vy;
        
        // Collision with Pacman
        const dist = Math.hypot(pacman.x - g.x, pacman.y - g.y);
        if (dist < TILE_SIZE - 4) {
            if (g.state === 'frightened') {
                // Eat ghost
                g.x = g.homeX * TILE_SIZE + TILE_SIZE/2;
                g.y = g.homeY * TILE_SIZE + TILE_SIZE/2;
                g.state = 'scatter';
                score += 200;
                updateScore();
            } else {
                // Pacman dies
                handleDeath();
            }
        }
    });
}

function triggerFrightenedMode() {
    ghosts.forEach(g => {
        g.state = 'frightened';
        g.speed = 1; // Slow down
        // Reverse direction
        g.vx *= -1;
        g.vy *= -1;
    });
    
    setTimeout(() => {
        ghosts.forEach(g => {
            if (g.state === 'frightened') {
                g.state = 'scatter';
                g.speed = 2;
            }
        });
    }, 6000);
}

function handleDeath() {
    lives--;
    updateLives();
    gameState = 'PAUSED';
    
    if (lives <= 0) {
        gameOver();
    } else {
        setTimeout(() => {
            resetPositions();
            gameState = 'PLAYING';
        }, 1500);
    }
}

function updateScore() {
    scoreValue.innerText = score;
    scoreValue.classList.add('pop');
    setTimeout(() => scoreValue.classList.remove('pop'), 200);
    
    // Check win condition
    let dotsLeft = false;
    for (let r = 0; r < MAP_ROWS; r++) {
        for (let c = 0; c < MAP_COLS; c++) {
            if (grid[r][c] === 2 || grid[r][c] === 3) dotsLeft = true;
        }
    }
    
    if (!dotsLeft && gameState === 'PLAYING') {
        winGame();
    }
}

function updateLives() {
    livesBoard.innerHTML = '';
    for (let i = 0; i < lives; i++) {
        const icon = document.createElement('div');
        icon.className = 'life-icon';
        livesBoard.appendChild(icon);
    }
}

function gameOver() {
    gameState = 'GAMEOVER';
    overlay.classList.remove('hidden');
    overlayTitle.innerText = 'GAME OVER';
    overlayTitle.style.color = 'var(--neon-red)';
    overlaySubtitle.innerText = 'Click to Restart';
}

function winGame() {
    gameState = 'WIN';
    overlay.classList.remove('hidden');
    overlayTitle.innerText = 'YOU WIN!';
    overlayTitle.style.color = 'var(--neon-green)';
    overlaySubtitle.innerText = `Final Score: ${score}\nClick to Restart`;
}

function gameLoop() {
    if (gameState === 'PLAYING') {
        updatePacman();
        updateGhosts();
    }
    
    drawMap();
    if (gameState !== 'GAMEOVER') drawPacman();
    drawGhosts();
    
    animationId = requestAnimationFrame(gameLoop);
}

// Controls
window.addEventListener('keydown', (e) => {
    if (gameState === 'START' || gameState === 'GAMEOVER' || gameState === 'WIN') {
        if (e.code === 'Space') startGame();
        return;
    }
    
    const speed = pacman.speed;
    const colCenter = Math.floor(pacman.x / TILE_SIZE) * TILE_SIZE + TILE_SIZE/2;
    const rowCenter = Math.floor(pacman.y / TILE_SIZE) * TILE_SIZE + TILE_SIZE/2;

    switch (e.key) {
        case 'ArrowUp':
        case 'w':
        case 'W':
            pacman.vx = 0; 
            pacman.vy = -speed;
            pacman.x = colCenter;
            pacman.angle = -Math.PI / 2;
            break;
        case 'ArrowDown':
        case 's':
        case 'S':
            pacman.vx = 0; 
            pacman.vy = speed;
            pacman.x = colCenter;
            pacman.angle = Math.PI / 2;
            break;
        case 'ArrowLeft':
        case 'a':
        case 'A':
            pacman.vy = 0; 
            pacman.vx = -speed;
            pacman.y = rowCenter;
            pacman.angle = Math.PI;
            break;
        case 'ArrowRight':
        case 'd':
        case 'D':
            pacman.vy = 0; 
            pacman.vx = speed;
            pacman.y = rowCenter;
            pacman.angle = 0;
            break;
    }
});

overlay.addEventListener('click', startGame);

function startGame() {
    if (gameState === 'GAMEOVER' || gameState === 'WIN') {
        initGame();
    } else if (gameState === 'START') {
        initGame();
    }
    
    overlay.classList.add('hidden');
    gameState = 'PLAYING';
    if (!animationId) gameLoop();
}

// Initial draw
initGame();
drawMap();
drawPacman();
drawGhosts();
