let camera, scene, renderer, controls;
let objects = []; // Environment objects for collision
let enemies = [];
let projectiles = [];
let raycaster;

// Input State
let moveForward = false;
let moveBackward = false;
let moveLeft = false;
let moveRight = false;
let canJump = false;

// Dashing
let isDashing = false;
let dashCooldown = 0;
const DASH_DURATION = 0.15; // seconds
let dashTimeRemaining = 0;
let dashDirection = new THREE.Vector3();

// Player State
let health = 100;
let kills = 0;
let isGameOver = false;

// Physics
let prevTime = performance.now();
const velocity = new THREE.Vector3();
const direction = new THREE.Vector3();

// Weapons
const WEAPONS = {
    RIFLE: { id: 1, damage: 25, fireRate: 0.1, color: 0x222222, recoilZ: -2.8, name: 'RIFLE' },
    REVOLVER: { id: 2, damage: 70, fireRate: 0.6, color: 0x888888, recoilZ: -2.5, name: 'REVOLVER' }
};
let currentWeapon = WEAPONS.RIFLE;
let lastFireTime = 0;
let gunModel;

// DOM Elements
const blocker = document.getElementById('blocker');
const instructions = document.getElementById('instructions');
const gameOverScreen = document.getElementById('game-over');
const restartBtn = document.getElementById('restart-btn');
const uiLayer = document.getElementById('ui-layer');

const healthBar = document.getElementById('health-bar');
const healthText = document.getElementById('health-text');
const dashBar = document.getElementById('dash-bar');
const killCount = document.getElementById('kill-count');
const killfeed = document.getElementById('killfeed');
const hitmarker = document.getElementById('hitmarker');
const damageOverlay = document.getElementById('damage-overlay');

const wpn1 = document.getElementById('wpn-1');
const wpn2 = document.getElementById('wpn-2');

init();
animate();

function init() {
    // Scene setup
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a0a0f); // Dark space-like bg
    scene.fog = new THREE.FogExp2(0x0a0a0f, 0.005);

    // Lighting
    const ambientLight = new THREE.AmbientLight(0x404040); // Soft white light
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
    dirLight.position.set(100, 200, 50);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 2048;
    dirLight.shadow.mapSize.height = 2048;
    dirLight.shadow.camera.near = 0.5;
    dirLight.shadow.camera.far = 500;
    dirLight.shadow.camera.left = -200;
    dirLight.shadow.camera.right = 200;
    dirLight.shadow.camera.top = 200;
    dirLight.shadow.camera.bottom = -200;
    scene.add(dirLight);

    const pointLight = new THREE.PointLight(0x00f0ff, 1, 300);
    pointLight.position.set(0, 50, 0);
    scene.add(pointLight);

    // Camera & Controls
    camera = new THREE.PerspectiveCamera(80, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.y = 10;

    controls = new THREE.PointerLockControls(camera, document.body);

    instructions.addEventListener('click', () => {
        if (!isGameOver) controls.lock();
    });

    controls.addEventListener('lock', () => {
        instructions.style.display = 'none';
        blocker.style.display = 'none';
    });

    controls.addEventListener('unlock', () => {
        if (!isGameOver) {
            blocker.style.display = 'flex';
            instructions.style.display = '';
        }
    });

    scene.add(controls.getObject());

    // Input Handling
    setupInput();

    // World Building
    createArena();
    createGunModel();

    // Raycaster for shooting
    raycaster = new THREE.Raycaster();

    // Renderer
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    document.body.appendChild(renderer.domElement);

    window.addEventListener('resize', onWindowResize);

    // Spawners
    setInterval(spawnEnemy, 3000);

    restartBtn.addEventListener('click', resetGame);
}

function setupInput() {
    const onKeyDown = (event) => {
        if (isGameOver) return;
        switch (event.code) {
            case 'ArrowUp': case 'KeyW': moveForward = true; break;
            case 'ArrowLeft': case 'KeyA': moveLeft = true; break;
            case 'ArrowDown': case 'KeyS': moveBackward = true; break;
            case 'ArrowRight': case 'KeyD': moveRight = true; break;
            case 'Space':
                if (canJump) velocity.y += 300;
                canJump = false;
                break;
            case 'ShiftLeft': case 'ShiftRight':
                attemptDash();
                break;
            case 'Digit1': switchWeapon(WEAPONS.RIFLE); break;
            case 'Digit2': switchWeapon(WEAPONS.REVOLVER); break;
        }
    };

    const onKeyUp = (event) => {
        switch (event.code) {
            case 'ArrowUp': case 'KeyW': moveForward = false; break;
            case 'ArrowLeft': case 'KeyA': moveLeft = false; break;
            case 'ArrowDown': case 'KeyS': moveBackward = false; break;
            case 'ArrowRight': case 'KeyD': moveRight = false; break;
        }
    };

    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('keyup', onKeyUp);

    document.addEventListener('mousedown', (e) => {
        if (controls.isLocked && !isGameOver && e.button === 0) {
            // Auto fire for rifle handled in animate, but initial click fires once
            shoot();
        }
    });
}

function attemptDash() {
    if (dashCooldown <= 0) {
        isDashing = true;
        dashCooldown = 3.0; // 3 second cooldown
        dashTimeRemaining = DASH_DURATION;
        
        // Calculate dash direction based on input
        dashDirection.set(0, 0, 0);
        if (moveForward) dashDirection.z -= 1;
        if (moveBackward) dashDirection.z += 1;
        if (moveLeft) dashDirection.x -= 1;
        if (moveRight) dashDirection.x += 1;
        
        if (dashDirection.lengthSq() === 0) {
            dashDirection.z = -1; // Default dash forward
        }
        dashDirection.normalize();

        // Expand FOV slightly for dash effect
        camera.fov = 95;
        camera.updateProjectionMatrix();
    }
}

function switchWeapon(weapon) {
    if (currentWeapon.id === weapon.id) return;
    currentWeapon = weapon;
    
    // Update UI
    wpn1.classList.toggle('active', weapon.id === 1);
    wpn2.classList.toggle('active', weapon.id === 2);

    // Update Model
    if (gunModel) {
        gunModel.material.color.setHex(weapon.color);
        if (weapon.id === 1) {
            gunModel.scale.set(1, 1, 1);
        } else {
            gunModel.scale.set(0.8, 1.2, 0.6); // Make revolver look different
        }
    }
}

function createGunModel() {
    const gunGeo = new THREE.BoxGeometry(0.5, 0.5, 2);
    const gunMat = new THREE.MeshStandardMaterial({ color: currentWeapon.color, roughness: 0.4 });
    gunModel = new THREE.Mesh(gunGeo, gunMat);
    gunModel.position.set(0.8, -0.6, -1.5);
    camera.add(gunModel);
}

function createArena() {
    // Floor - grid pattern
    const gridSize = 400;
    const floorGeo = new THREE.PlaneGeometry(gridSize, gridSize, 20, 20);
    floorGeo.rotateX(-Math.PI / 2);
    
    const floorMat = new THREE.MeshStandardMaterial({ 
        color: 0x111115,
        roughness: 0.1,
        metalness: 0.5,
        wireframe: true // Gives a cool cyber grid look
    });
    
    const floorSolidMat = new THREE.MeshStandardMaterial({
        color: 0x050505,
        roughness: 0.8
    });

    const floorGrid = new THREE.Mesh(floorGeo, floorMat);
    floorGrid.position.y = 0.1;
    scene.add(floorGrid);

    const floorSolid = new THREE.Mesh(new THREE.PlaneGeometry(gridSize, gridSize), floorSolidMat);
    floorSolid.rotateX(-Math.PI / 2);
    floorSolid.receiveShadow = true;
    scene.add(floorSolid);

    // Add obstacles/cover
    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const matCover1 = new THREE.MeshStandardMaterial({ color: 0x222225, roughness: 0.7 });
    const matCover2 = new THREE.MeshStandardMaterial({ color: 0x33333a, roughness: 0.7 });

    const createBlock = (w, h, d, x, y, z, mat) => {
        const mesh = new THREE.Mesh(boxGeo, mat);
        mesh.scale.set(w, h, d);
        mesh.position.set(x, y + h/2, z);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        scene.add(mesh);
        
        // Custom bounding box for simpler collision
        mesh.userData.boundingBox = new THREE.Box3().setFromObject(mesh);
        objects.push(mesh);
    };

    // Symmetrical map
    const layout = [
        [40, 20, 10, 0, 0, -80, matCover1], // North Wall
        [40, 20, 10, 0, 0, 80, matCover1],  // South Wall
        [10, 20, 40, -80, 0, 0, matCover1], // West Wall
        [10, 20, 40, 80, 0, 0, matCover1],  // East Wall
        
        // Inner Cover
        [15, 10, 5, -30, 0, -30, matCover2],
        [15, 10, 5, 30, 0, 30, matCover2],
        [5, 10, 15, -30, 0, 30, matCover2],
        [5, 10, 15, 30, 0, -30, matCover2],

        // Center Piece
        [20, 5, 20, 0, 0, 0, matCover1]
    ];

    layout.forEach(l => createBlock(...l));

    // Boundary Walls (Invisible but block)
    const bounds = 100;
    const createBound = (x, z, w, d) => {
        const mesh = new THREE.Mesh(boxGeo, new THREE.MeshBasicMaterial({visible: false}));
        mesh.scale.set(w, 100, d);
        mesh.position.set(x, 50, z);
        mesh.userData.boundingBox = new THREE.Box3().setFromObject(mesh);
        objects.push(mesh);
    };
    createBound(0, -bounds, bounds*2, 10);
    createBound(0, bounds, bounds*2, 10);
    createBound(-bounds, 0, 10, bounds*2);
    createBound(bounds, 0, 10, bounds*2);
}

function spawnEnemy() {
    if (isGameOver || enemies.length >= 8) return;

    const enemyGroup = new THREE.Group();
    
    // Aesthetic: Glowing core + dark armor
    const armorMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.2, metalness: 0.8 });
    const glowMat = new THREE.MeshBasicMaterial({ color: 0xff0055 });

    // Body
    const bodyMesh = new THREE.Mesh(new THREE.BoxGeometry(3, 4, 3), armorMat);
    bodyMesh.position.y = 2;
    enemyGroup.add(bodyMesh);

    // Eye / Core
    const eyeMesh = new THREE.Mesh(new THREE.BoxGeometry(2, 0.5, 3.1), glowMat);
    eyeMesh.position.y = 3;
    enemyGroup.add(eyeMesh);

    // Pick spawn point far from player
    let spawnValid = false;
    let spawnPos = new THREE.Vector3();
    const playerPos = controls.getObject().position;

    for (let i = 0; i < 10; i++) {
        spawnPos.set(
            (Math.random() - 0.5) * 160,
            0,
            (Math.random() - 0.5) * 160
        );
        if (spawnPos.distanceTo(playerPos) > 40) {
            spawnValid = true;
            break;
        }
    }

    if (!spawnValid) return;

    enemyGroup.position.copy(spawnPos);

    // Hitbox
    const hitBox = new THREE.Mesh(new THREE.BoxGeometry(4, 6, 4), new THREE.MeshBasicMaterial({visible: false}));
    hitBox.position.y = 3;
    hitBox.userData.isEnemy = true;
    hitBox.userData.enemyRef = enemyGroup;
    enemyGroup.add(hitBox);

    scene.add(enemyGroup);

    enemies.push({
        group: enemyGroup,
        hitBox: hitBox,
        health: 100,
        state: 'CHASE', // CHASE, STRAFE, SHOOT
        stateTimer: 0,
        fireCooldown: 0,
        velocity: new THREE.Vector3(),
        strafeDir: 1
    });
}

function shoot() {
    const time = performance.now() / 1000;
    if (time - lastFireTime < currentWeapon.fireRate) return;
    lastFireTime = time;

    // Recoil Visual
    gunModel.position.z = currentWeapon.recoilZ;
    gunModel.rotation.x = 0.1;
    setTimeout(() => { 
        if(gunModel) {
            gunModel.position.z = -1.5; 
            gunModel.rotation.x = 0;
        }
    }, 100);

    raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);

    const hitTargets = enemies.map(e => e.hitBox).concat(objects);
    const intersects = raycaster.intersectObjects(hitTargets);

    if (intersects.length > 0) {
        const hit = intersects[0];
        
        if (hit.object.userData.isEnemy) {
            const enemyData = enemies.find(e => e.hitBox === hit.object);
            if (enemyData) {
                // Determine headshot (y position relative to enemy center)
                const hitY = hit.point.y - enemyData.group.position.y;
                const isHeadshot = hitY > 3.0; // Top part of hitbox
                
                const damage = isHeadshot ? currentWeapon.damage * 2 : currentWeapon.damage;
                enemyData.health -= damage;

                showHitmarker(isHeadshot || enemyData.health <= 0);

                // Flash damage
                const originalColors = [];
                enemyData.group.children.forEach(c => {
                    if (c.material && c.material.color) {
                        originalColors.push(c.material.color.getHex());
                        c.material.color.setHex(0xffffff);
                    }
                });

                setTimeout(() => {
                    let i = 0;
                    enemyData.group.children.forEach(c => {
                        if (c.material && c.material.color && originalColors[i] !== undefined) {
                            c.material.color.setHex(originalColors[i]);
                            i++;
                        }
                    });
                }, 50);

                if (enemyData.health <= 0) {
                    killEnemy(enemyData);
                }
            }
        }
    }
}

function showHitmarker(isKill) {
    hitmarker.classList.remove('hit', 'kill-hit');
    void hitmarker.offsetWidth; // Trigger reflow
    hitmarker.classList.add('hit');
    if (isKill) {
        hitmarker.classList.add('kill-hit');
    }
}

function killEnemy(enemyData) {
    scene.remove(enemyData.group);
    enemies = enemies.filter(e => e !== enemyData);
    kills++;
    killCount.innerText = kills;

    // Add to killfeed
    const kfItem = document.createElement('div');
    kfItem.className = 'kill-feed-item';
    kfItem.innerText = `ELIMINATED BOT`;
    killfeed.appendChild(kfItem);
    setTimeout(() => {
        if (killfeed.contains(kfItem)) kfItem.remove();
    }, 3000);

    // Heal slightly on kill
    health = Math.min(100, health + 20);
    updateHealthUI();
}

function enemyShoot(enemyData, playerPos) {
    const projGeo = new THREE.SphereGeometry(0.5, 8, 8);
    const projMat = new THREE.MeshBasicMaterial({ color: 0xff0055 });
    const mesh = new THREE.Mesh(projGeo, projMat);
    
    // Spawn at enemy core
    mesh.position.copy(enemyData.group.position);
    mesh.position.y += 3;

    const dir = new THREE.Vector3().subVectors(playerPos, mesh.position).normalize();
    
    scene.add(mesh);
    projectiles.push({
        mesh: mesh,
        dir: dir,
        speed: 80,
        life: 2.0 // seconds
    });
}

function takeDamage(amount) {
    if (isGameOver) return;
    health -= amount;
    
    // Visual flash
    damageOverlay.classList.remove('taking-damage');
    void damageOverlay.offsetWidth;
    damageOverlay.classList.add('taking-damage');
    setTimeout(() => { damageOverlay.classList.remove('taking-damage'); }, 150);

    updateHealthUI();

    if (health <= 0) {
        gameOver();
    }
}

function updateHealthUI() {
    healthBar.style.width = Math.max(0, health) + '%';
    healthText.innerText = Math.max(0, Math.floor(health)) + ' HP';
    
    if (health < 30) {
        healthBar.style.background = 'linear-gradient(90deg, #ff0000, #ff5500)';
    } else {
        healthBar.style.background = 'linear-gradient(90deg, #00ff88, #00b3ff)';
    }
}

function gameOver() {
    isGameOver = true;
    controls.unlock();
    document.getElementById('final-score').innerText = kills;
    gameOverScreen.classList.remove('hidden');
    blocker.style.display = 'none';
}

function resetGame() {
    health = 100;
    kills = 0;
    updateHealthUI();
    killCount.innerText = '0';
    killfeed.innerHTML = '';
    isGameOver = false;

    dashCooldown = 0;
    isDashing = false;
    
    // Clear entities
    enemies.forEach(e => scene.remove(e.group));
    enemies = [];
    projectiles.forEach(p => scene.remove(p.mesh));
    projectiles = [];

    // Reset player position
    controls.getObject().position.set(0, 10, 0);
    velocity.set(0,0,0);
    
    gameOverScreen.classList.add('hidden');
    blocker.style.display = 'flex';
    instructions.style.display = '';
}

function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
}

// AABB Collision check against world objects
function checkCollision(pos, buffer = 2) {
    const playerBox = new THREE.Box3(
        new THREE.Vector3(pos.x - buffer, pos.y - 10, pos.z - buffer),
        new THREE.Vector3(pos.x + buffer, pos.y + 2, pos.z + buffer)
    );

    for (let obj of objects) {
        if (obj.userData.boundingBox && obj.userData.boundingBox.intersectsBox(playerBox)) {
            return true;
        }
    }
    return false;
}

function animate() {
    requestAnimationFrame(animate);

    const time = performance.now();
    const delta = Math.min((time - prevTime) / 1000, 0.1); // Cap delta

    if (controls.isLocked && !isGameOver) {
        // --- Auto fire ---
        if (currentWeapon.id === 1 && document.pointerLockElement === document.body) {
            // Need a way to check if mouse is held. Since we can't easily poll, 
            // we will stick to single click or rapid clicking for now, unless we add mousedown/up flags.
            // For simplicity, let's just allow fast clicking.
        }

        // --- Dashing & Movement ---
        velocity.x -= velocity.x * 10.0 * delta;
        velocity.z -= velocity.z * 10.0 * delta;
        velocity.y -= 9.8 * 100.0 * delta; // Gravity

        // Handle dash cooldown UI
        if (dashCooldown > 0) {
            dashCooldown -= delta;
            dashBar.style.width = Math.min(100, ((3.0 - dashCooldown) / 3.0) * 100) + '%';
        } else {
            dashBar.style.width = '100%';
        }

        if (isDashing) {
            dashTimeRemaining -= delta;
            if (dashTimeRemaining <= 0) {
                isDashing = false;
                camera.fov = 80;
                camera.updateProjectionMatrix();
            } else {
                // Apply massive velocity in dash direction
                const dashSpeed = 1500;
                
                // Get absolute forward/right vectors based on camera rotation
                const camDir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
                camDir.y = 0; camDir.normalize();
                
                const camRight = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
                camRight.y = 0; camRight.normalize();

                const moveVec = new THREE.Vector3(0,0,0);
                moveVec.addScaledVector(camDir, -dashDirection.z);
                moveVec.addScaledVector(camRight, dashDirection.x);
                moveVec.normalize();

                velocity.x = moveVec.x * dashSpeed;
                velocity.z = moveVec.z * dashSpeed;
            }
        } else {
            direction.z = Number(moveForward) - Number(moveBackward);
            direction.x = Number(moveRight) - Number(moveLeft);
            direction.normalize();

            const speedMultiplier = 800.0;
            if (moveForward || moveBackward) velocity.z -= direction.z * speedMultiplier * delta;
            if (moveLeft || moveRight) velocity.x -= direction.x * speedMultiplier * delta;
        }

        // Apply movement with collision
        const pos = controls.getObject().position;
        const oldX = pos.x;
        const oldZ = pos.z;

        controls.moveRight(-velocity.x * delta);
        if (checkCollision(pos)) {
            pos.x = oldX;
            velocity.x = 0;
        }

        controls.moveForward(-velocity.z * delta);
        if (checkCollision(pos)) {
            pos.z = oldZ;
            velocity.z = 0;
        }

        pos.y += (velocity.y * delta);

        if (pos.y < 10) {
            velocity.y = 0;
            pos.y = 10;
            canJump = true;
        }

        // --- Enemy AI Update ---
        enemies.forEach(enemy => {
            enemy.stateTimer -= delta;
            enemy.fireCooldown -= delta;

            const dist = enemy.group.position.distanceTo(pos);
            enemy.group.lookAt(pos.x, enemy.group.position.y, pos.z);

            // State Transitions
            if (enemy.stateTimer <= 0) {
                enemy.stateTimer = 1 + Math.random();
                if (dist > 60) {
                    enemy.state = 'CHASE';
                } else {
                    enemy.state = Math.random() > 0.5 ? 'STRAFE' : 'SHOOT';
                    enemy.strafeDir = Math.random() > 0.5 ? 1 : -1;
                }
            }

            // Actions
            const enemySpeed = 30;
            if (enemy.state === 'CHASE') {
                enemy.group.translateZ(enemySpeed * delta);
            } else if (enemy.state === 'STRAFE') {
                enemy.group.translateX(enemySpeed * enemy.strafeDir * delta);
            }

            // Keep on ground
            enemy.group.position.y = 0;

            // Shooting
            if (dist < 80 && enemy.fireCooldown <= 0) {
                enemyShoot(enemy, pos);
                enemy.fireCooldown = 1.5 + Math.random();
            }
        });

        // --- Projectiles Update ---
        for (let i = projectiles.length - 1; i >= 0; i--) {
            const p = projectiles[i];
            p.life -= delta;
            
            p.mesh.position.addScaledVector(p.dir, p.speed * delta);

            // Check collision with player
            if (p.mesh.position.distanceTo(pos) < 5) {
                takeDamage(15);
                scene.remove(p.mesh);
                projectiles.splice(i, 1);
                continue;
            }

            // Remove dead projectiles
            if (p.life <= 0) {
                scene.remove(p.mesh);
                projectiles.splice(i, 1);
            }
        }
    }

    prevTime = time;
    renderer.render(scene, camera);
}
