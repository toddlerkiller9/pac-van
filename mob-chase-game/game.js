// Game variables
let scene, camera, renderer;
let player, boss;
let enemies = [];
let projectiles = [];
let roads = [];
let gameActive = true;
let health = 100;
let distance = 0;
const WIN_DISTANCE = 5000; // Catch the boss at this distance

// Input state
const keys = { a: false, d: false, ArrowLeft: false, ArrowRight: false };

// DOM Elements
const healthBar = document.getElementById('health-bar');
const scoreEl = document.getElementById('score');
const gameOverScreen = document.getElementById('game-over');
const winScreen = document.getElementById('win-screen');
const restartBtn = document.getElementById('restart-btn');
const winRestartBtn = document.getElementById('win-restart-btn');

function init() {
    // Basic Three.js setup
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x87CEEB);
    scene.fog = new THREE.Fog(0x87CEEB, 50, 300);

    camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    // Camera is positioned behind and slightly above the player
    camera.position.set(0, 15, 30);
    
    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    document.body.appendChild(renderer.domElement);

    // Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 0.6);
    dirLight.position.set(50, 100, 50);
    dirLight.castShadow = true;
    dirLight.shadow.camera.top = 100;
    dirLight.shadow.camera.bottom = -100;
    dirLight.shadow.camera.left = -100;
    dirLight.shadow.camera.right = 100;
    scene.add(dirLight);

    // Create the road (moving ground to simulate infinite forward motion)
    createRoad();

    // Create Player
    player = createCar(0x0000ff); // Blue player car
    player.position.set(0, 1, 0);
    scene.add(player);

    // Create Boss (way ahead)
    boss = createCar(0x000000); // Black mob boss car
    boss.position.set(0, 1, -150);
    scene.add(boss);

    // Event Listeners
    window.addEventListener('keydown', e => { if (keys.hasOwnProperty(e.key)) keys[e.key] = true; });
    window.addEventListener('keyup', e => { if (keys.hasOwnProperty(e.key)) keys[e.key] = false; });
    window.addEventListener('resize', onWindowResize);

    restartBtn.addEventListener('click', resetGame);
    winRestartBtn.addEventListener('click', resetGame);

    // Start Enemy Spawner
    setInterval(spawnEnemy, 2000);

    animate();
}

// Function to create a blocky car
function createCar(color) {
    const carGroup = new THREE.Group();

    // Body
    const bodyGeo = new THREE.BoxGeometry(4, 2, 8);
    const bodyMat = new THREE.MeshStandardMaterial({ color: color });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.y = 1;
    body.castShadow = true;
    carGroup.add(body);

    // Top
    const topGeo = new THREE.BoxGeometry(3, 1.5, 4);
    const topMat = new THREE.MeshStandardMaterial({ color: 0xdddddd }); // Windows color
    const top = new THREE.Mesh(topGeo, topMat);
    top.position.y = 2.75;
    top.position.z = -0.5;
    top.castShadow = true;
    carGroup.add(top);

    // Wheels
    const wheelGeo = new THREE.BoxGeometry(1, 1.5, 1.5);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x333333 });
    
    const wheelPositions = [
        [-2.2, 0.5, 2.5], [2.2, 0.5, 2.5],
        [-2.2, 0.5, -2.5], [2.2, 0.5, -2.5]
    ];

    wheelPositions.forEach(pos => {
        const wheel = new THREE.Mesh(wheelGeo, wheelMat);
        wheel.position.set(...pos);
        wheel.castShadow = true;
        carGroup.add(wheel);
    });

    return carGroup;
}

// Ground/Road Generation
function createRoad() {
    // We create a few segments of road and move them back to create infinite runner effect
    const roadGeo = new THREE.PlaneGeometry(100, 200);
    
    // Roblox stud-like grid pattern
    const gridTexture = new THREE.CanvasTexture(createGridCanvas());
    gridTexture.wrapS = THREE.RepeatWrapping;
    gridTexture.wrapT = THREE.RepeatWrapping;
    gridTexture.repeat.set(10, 20);

    const roadMat = new THREE.MeshStandardMaterial({ 
        color: 0x555555, 
        map: gridTexture,
        roughness: 0.8 
    });

    for (let i = 0; i < 3; i++) {
        const road = new THREE.Mesh(roadGeo, roadMat);
        road.rotation.x = -Math.PI / 2;
        road.position.z = -i * 200;
        road.receiveShadow = true;
        scene.add(road);
        roads.push(road);
    }
}

function createGridCanvas() {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#666';
    ctx.fillRect(0, 0, 64, 64);
    ctx.strokeStyle = '#444';
    ctx.lineWidth = 4;
    ctx.strokeRect(0, 0, 64, 64);
    return canvas;
}

function spawnEnemy() {
    if (!gameActive) return;

    // Only 3 enemies at a time max
    if (enemies.length >= 3) return;

    const enemy = createCar(0xff0000); // Red enemy car
    // Spawn enemy slightly ahead or behind, but not directly on player
    const side = Math.random() > 0.5 ? 1 : -1;
    enemy.position.set(side * (Math.random() * 15 + 10), 1, -50 - Math.random() * 50);
    
    // Enemy state
    enemy.userData = {
        shootTimer: 0,
        zSpeed: (Math.random() * 0.5) + 1 // Speed relative to player
    };

    scene.add(enemy);
    enemies.push(enemy);
}

function shootProjectile(enemyCar) {
    const projGeo = new THREE.BoxGeometry(1, 1, 1);
    const projMat = new THREE.MeshStandardMaterial({ color: 0xffff00, emissive: 0xaa5500 });
    const proj = new THREE.Mesh(projGeo, projMat);
    
    proj.position.copy(enemyCar.position);
    proj.position.y += 1;

    // Calculate direction to player
    const dir = new THREE.Vector3();
    dir.subVectors(player.position, proj.position).normalize();

    proj.userData = {
        velocity: dir.multiplyScalar(2) // Speed of bullet
    };

    scene.add(proj);
    projectiles.push(proj);
}

function updateHealth(amount) {
    health += amount;
    if (health < 0) health = 0;
    if (health > 100) health = 100;
    
    healthBar.style.width = health + '%';
    if (health > 60) healthBar.style.background = '#00ff00';
    else if (health > 30) healthBar.style.background = '#ffff00';
    else healthBar.style.background = '#ff0000';

    if (health <= 0) {
        gameOver();
    }
}

function gameOver() {
    gameActive = false;
    gameOverScreen.classList.remove('hidden');
}

function winGame() {
    gameActive = false;
    winScreen.classList.remove('hidden');
}

function resetGame() {
    health = 100;
    updateHealth(0);
    distance = 0;
    gameActive = true;
    player.position.x = 0;
    boss.position.z = -150;
    
    // Clear enemies and projectiles
    enemies.forEach(e => scene.remove(e));
    projectiles.forEach(p => scene.remove(p));
    enemies = [];
    projectiles = [];

    gameOverScreen.classList.add('hidden');
    winScreen.classList.add('hidden');
}

function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
}

// Game Loop
const clock = new THREE.Clock();

function animate() {
    requestAnimationFrame(animate);

    if (!gameActive) {
        renderer.render(scene, camera);
        return;
    }

    const delta = clock.getDelta();
    const gameSpeed = 100 * delta; // Forward speed simulation

    // Update Distance
    distance += gameSpeed;
    scoreEl.innerText = `Distance: ${Math.floor(distance)}m / ${WIN_DISTANCE}m`;

    if (distance >= WIN_DISTANCE) {
        winGame();
    }

    // Move Road (Illusion of moving forward)
    roads.forEach(road => {
        road.position.z += gameSpeed;
        if (road.position.z > 200) {
            road.position.z -= 600; // Loop road back
        }
    });

    // Boss gets closer as distance nears WIN_DISTANCE
    const progress = distance / WIN_DISTANCE;
    boss.position.z = -150 + (progress * 130); // Boss ends up at z = -20

    // Player Movement
    const playerSpeed = 30 * delta;
    if ((keys.a || keys.ArrowLeft) && player.position.x > -20) player.position.x -= playerSpeed;
    if ((keys.d || keys.ArrowRight) && player.position.x < 20) player.position.x += playerSpeed;

    // Slight tilt when steering
    player.rotation.z = THREE.MathUtils.lerp(player.rotation.z, (keys.a || keys.ArrowLeft) ? 0.2 : (keys.d || keys.ArrowRight) ? -0.2 : 0, 0.1);

    // Enemy Update
    for (let i = enemies.length - 1; i >= 0; i--) {
        const enemy = enemies[i];
        
        // Enemies slowly match player's z position, but drift a bit
        enemy.position.z += enemy.userData.zSpeed * delta * 10;
        
        // If enemy gets too far behind, remove it
        if (enemy.position.z > 50) {
            scene.remove(enemy);
            enemies.splice(i, 1);
            continue;
        }

        // Enemy shooting logic
        enemy.userData.shootTimer += delta;
        if (enemy.userData.shootTimer > 1.5 && enemy.position.z < player.position.z + 10) {
            shootProjectile(enemy);
            enemy.userData.shootTimer = 0;
        }

        // Steer slightly towards player x
        if (enemy.position.x < player.position.x - 2) enemy.position.x += 10 * delta;
        if (enemy.position.x > player.position.x + 2) enemy.position.x -= 10 * delta;
    }

    // Projectile Update
    const playerBox = new THREE.Box3().setFromObject(player);
    for (let i = projectiles.length - 1; i >= 0; i--) {
        const proj = projectiles[i];
        proj.position.add(proj.userData.velocity);

        // Remove if too far
        if (proj.position.z > 50 || proj.position.z < -200) {
            scene.remove(proj);
            projectiles.splice(i, 1);
            continue;
        }

        // Collision detection
        const projBox = new THREE.Box3().setFromObject(proj);
        if (playerBox.intersectsBox(projBox)) {
            // Hit!
            updateHealth(-20);
            scene.remove(proj);
            projectiles.splice(i, 1);
            
            // Flash screen effect
            scene.background.setHex(0xff0000);
            setTimeout(() => { if(gameActive) scene.background.setHex(0x87CEEB); }, 100);
        }
    }

    renderer.render(scene, camera);
}

// Start game
init();
