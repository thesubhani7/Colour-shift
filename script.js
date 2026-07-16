(function() {
    'use strict';

    // DOM refs
    const canvas = document.getElementById('gameCanvas');
    const ctx = canvas.getContext('2d');
    const scoreText = document.getElementById('scoreText');
    const highScoreText = document.getElementById('highScoreText');
    const colorDot = document.getElementById('colorDot');
    const colorLabel = document.getElementById('colorLabel');
    const finalScore = document.getElementById('finalScore');
    const finalHighScore = document.getElementById('finalHighScore');
    const fwWarning = document.getElementById('fwWarning');
    const powerBtn = document.getElementById('power-btn');
    const powerCount = document.getElementById('powerCount');
    const shieldBadge = document.getElementById('shieldBadge');
    const slowBadge = document.getElementById('slowBadge');
    const boostBadge = document.getElementById('boostBadge');
    const shieldTimer = document.getElementById('shieldTimer');
    const slowTimer = document.getElementById('slowTimer');
    const boostTimer = document.getElementById('boostTimer');

    const menuOverlay = document.getElementById('menuOverlay');
    const gameOverOverlay = document.getElementById('gameOverOverlay');
    const startBtn = document.getElementById('startBtn');
    const restartBtn = document.getElementById('restartBtn');
    const menuBtn = document.getElementById('menuBtn');

    // Constants
    const W = 400, H = 720;
    const COLORS = [
        { name: 'RED', hex: '#ff4757', glow: 'rgba(255,71,87,0.5)' },
        { name: 'BLUE', hex: '#3742fa', glow: 'rgba(55,66,250,0.5)' },
        { name: 'GREEN', hex: '#2ed573', glow: 'rgba(46,213,115,0.5)' },
        { name: 'YELLOW', hex: '#ffa502', glow: 'rgba(255,165,2,0.5)' },
        { name: 'PURPLE', hex: '#a29bfe', glow: 'rgba(162,155,254,0.5)' },
        { name: 'ORANGE', hex: '#ff6b35', glow: 'rgba(255,107,53,0.5)' },
    ];
    const POWER_TYPES = [
        { id: 'shield', icon: '🛡️', name: 'Shield' },
        { id: 'slow', icon: '🐢', name: 'Slow' },
        { id: 'boost', icon: '⭐', name: 'Boost' },
    ];

    // Difficulty
    function getFullWidthChance(score) {
        if (score < 500) return 0;
        if (score < 1000) return 0.05;
        if (score < 1500) return 0.12;
        if (score < 2000) return 0.20;
        if (score < 2500) return 0.30;
        return 0.40;
    }

    function getDoubleSpawnChance(score) {
        if (score < 800) return 0;
        if (score < 1200) return 0.04;
        if (score < 1800) return 0.10;
        if (score < 2400) return 0.18;
        return 0.25;
    }

    // Game state
    let game = {
        running: false,
        score: 0,
        highScore: parseInt(localStorage.getItem('colorShiftPower')) || 0,
        speed: 2.4,
        baseSpeed: 2.4,
        maxSpeed: 9.0,
        ballColorIndex: 0,
        ballX: 60,
        ballY: H - 130,
        ballRadius: 20,
        barriers: [],
        gems: [],
        particles: [],
        powerups: [],
        spawnTimer: 0,
        spawnInterval: 75,
        gemTimer: 0,
        gemInterval: 35,
        powerSpawnTimer: 0,
        powerSpawnInterval: 120,
        frame: 0,
        gameOver: false,
        started: false,
        trail: [],
        bgOffset: 0,
        tapCooldown: 0,
        isDragging: false,
        dragStartX: 0,
        dragTargetX: 60,
        burstCount: 0,
        burstWarningTimer: 0,
        fullWidthActive: false,
        inventory: [],
        shieldActive: false,
        shieldTimer: 0,
        slowActive: false,
        slowTimer: 0,
        boostActive: false,
        boostTimer: 0,
        scoreMultiplier: 1,
        speedMultiplier: 1,
    };

    // Helpers
    function random(a, b) { return Math.random() * (b - a) + a; }
    function randomInt(a, b) { return Math.floor(random(a, b + 1)); }
    function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
    function getColor(idx) { return COLORS[idx % COLORS.length]; }
    function nextColor(idx) { return (idx + 1) % COLORS.length; }

    // High score
    function updateHighScore() {
        if (game.score > game.highScore) {
            game.highScore = game.score;
            localStorage.setItem('colorShiftPower', String(game.highScore));
        }
        highScoreText.textContent = game.highScore;
    }

    // Cycle color
    function cycleColor() {
        if (!game.running || game.gameOver) return;
        if (game.tapCooldown > 0) return;
        game.tapCooldown = 8;

        game.ballColorIndex = nextColor(game.ballColorIndex);
        const c = getColor(game.ballColorIndex);
        colorDot.style.background = c.hex;
        colorLabel.textContent = c.name;

        colorDot.classList.remove('flash');
        void colorDot.offsetWidth;
        colorDot.classList.add('flash');

        spawnColorParticles(game.ballX, game.ballY, c.hex);
        if (navigator.vibrate) navigator.vibrate(12);
    }

    // Particles
    function spawnColorParticles(x, y, color) {
        for (let i = 0; i < 14; i++) {
            const angle = random(0, Math.PI * 2);
            const speed = random(0.6, 3.6);
            game.particles.push({
                x: x + random(-8, 8),
                y: y + random(-8, 8),
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - 0.6,
                life: 1,
                decay: random(0.01, 0.025),
                size: random(3, 9),
                color: color,
            });
        }
    }

    function spawnGemParticles(x, y) {
        for (let i = 0; i < 18; i++) {
            const angle = random(0, Math.PI * 2);
            const speed = random(1.2, 4.5);
            game.particles.push({
                x: x + random(-6, 6),
                y: y + random(-6, 6),
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - 1.2,
                life: 1,
                decay: random(0.01, 0.022),
                size: random(3, 8),
                color: '#ffd700',
            });
        }
    }

    function spawnBarrierExplosion(x, y, color, count) {
        count = count || 40;
        for (let i = 0; i < count; i++) {
            const angle = random(0, Math.PI * 2);
            const speed = random(1.5, 5.5);
            game.particles.push({
                x: x + random(-20, 20),
                y: y + random(-20, 20),
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - 1.5,
                life: 1,
                decay: random(0.008, 0.022),
                size: random(4, 16),
                color: color,
            });
        }
    }

    function spawnPowerUpParticles(x, y) {
        for (let i = 0; i < 20; i++) {
            const angle = random(0, Math.PI * 2);
            const speed = random(1, 4);
            game.particles.push({
                x: x + random(-8, 8),
                y: y + random(-8, 8),
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - 1.0,
                life: 1,
                decay: random(0.015, 0.03),
                size: random(3, 10),
                color: '#00d4ff',
            });
        }
    }

    // Spawn barrier
    function spawnBarrier(forceFullWidth = null) {
        let isFullWidth;
        if (forceFullWidth === true) isFullWidth = true;
        else if (forceFullWidth === false) isFullWidth = false;
        else {
            const chance = getFullWidthChance(game.score);
            isFullWidth = Math.random() < chance;
        }

        if (isFullWidth) {
            const overlapping = game.barriers.some(b =>
                b.isFullWidth && Math.abs(b.y - (-30)) < 120
            );
            if (overlapping) isFullWidth = false;
        }

        const colorIndex = randomInt(0, COLORS.length - 1);
        const c = getColor(colorIndex);
        const h = 26 + random(-4, 8);

        let x, width;
        if (isFullWidth) {
            x = W / 2;
            width = W + 4;
        } else {
            const laneWidth = W / 5;
            const laneIndex = randomInt(0, 4);
            x = laneIndex * laneWidth + laneWidth / 2;
            width = 36 + random(-6, 12);
        }

        const yStart = -h - random(0, 30);

        game.barriers.push({
            x: x,
            y: yStart,
            width: width,
            height: h,
            colorIndex: colorIndex,
            color: c.hex,
            passed: false,
            isFullWidth: isFullWidth,
            rotation: isFullWidth ? 0 : random(-0.04, 0.04),
            scale: 1.0,
        });

        if (isFullWidth) {
            game.fullWidthActive = true;
            fwWarning.classList.add('active');
        } else {
            const hasFullWidth = game.barriers.some(b => b.isFullWidth && b.y < H + 30);
            if (!hasFullWidth) {
                game.fullWidthActive = false;
                fwWarning.classList.remove('active');
            }
        }
    }

    function spawnPowerUp() {
        const type = POWER_TYPES[randomInt(0, POWER_TYPES.length - 1)];
        const x = random(30, W - 30);
        const y = -30;
        game.powerups.push({
            x: x,
            y: y,
            type: type,
            radius: 14,
            collected: false,
            bob: random(0, Math.PI * 2),
            speed: 0.03 + random(0, 0.02),
        });
    }

    function spawnGem() {
        const x = random(24, W - 24);
        const y = -24;
        game.gems.push({
            x: x,
            y: y,
            radius: 10 + random(0, 4),
            collected: false,
            bob: random(0, Math.PI * 2),
            speed: 0.04 + random(0, 0.02),
        });
    }

    // Power use
    function usePower() {
        if (game.inventory.length === 0) return;
        const type = game.inventory.shift();
        applyPower(type);
        updatePowerUI();
    }

    function applyPower(type) {
        switch (type.id) {
            case 'shield':
                game.shieldActive = true;
                game.shieldTimer = 300;
                shieldBadge.classList.add('active');
                break;
            case 'slow':
                game.slowActive = true;
                game.slowTimer = 180;
                game.speedMultiplier = 0.5;
                slowBadge.classList.add('active');
                break;
            case 'boost':
                game.boostActive = true;
                game.boostTimer = 300;
                game.scoreMultiplier = 2;
                boostBadge.classList.add('active');
                break;
        }
        spawnColorParticles(game.ballX, game.ballY, '#00d4ff');
        if (navigator.vibrate) navigator.vibrate(20);
    }

    function updatePowerUI() {
        powerCount.textContent = game.inventory.length;
        powerBtn.style.opacity = game.inventory.length > 0 ? '1' : '0.4';
    }

    // Reset
    function resetGame() {
        game.running = true;
        game.started = true;
        game.gameOver = false;
        game.score = 0;
        game.speed = game.baseSpeed;
        game.barriers = [];
        game.gems = [];
        game.particles = [];
        game.powerups = [];
        game.spawnTimer = 0;
        game.gemTimer = 0;
        game.powerSpawnTimer = 0;
        game.frame = 0;
        game.bgOffset = 0;
        game.tapCooldown = 0;
        game.isDragging = false;
        game.dragTargetX = 60;
        game.burstCount = 0;
        game.burstWarningTimer = 0;
        game.fullWidthActive = false;
        game.trail = [];
        game.inventory = [];
        game.shieldActive = false;
        game.shieldTimer = 0;
        game.slowActive = false;
        game.slowTimer = 0;
        game.boostActive = false;
        game.boostTimer = 0;
        game.scoreMultiplier = 1;
        game.speedMultiplier = 1;
        game.ballColorIndex = 0;
        game.ballX = 60;
        game.ballY = H - 130;

        const c = getColor(0);
        colorDot.style.background = c.hex;
        colorLabel.textContent = c.name;
        scoreText.textContent = '0';
        updateHighScore();
        fwWarning.classList.remove('active');
        shieldBadge.classList.remove('active');
        slowBadge.classList.remove('active');
        boostBadge.classList.remove('active');
        shieldTimer.textContent = '';
        slowTimer.textContent = '';
        boostTimer.textContent = '';
        updatePowerUI();

        menuOverlay.classList.remove('active');
        menuOverlay.classList.add('hidden');
        gameOverOverlay.classList.remove('active');
        gameOverOverlay.classList.add('hidden');

        spawnBarrier(false);
    }

    // Game Over
    function endGame() {
        if (game.gameOver) return;
        game.gameOver = true;
        game.running = false;
        game.fullWidthActive = false;
        fwWarning.classList.remove('active');
        updateHighScore();
        finalScore.textContent = game.score;
        finalHighScore.textContent = game.highScore;
        gameOverOverlay.classList.remove('hidden');
        requestAnimationFrame(() => {
            gameOverOverlay.classList.add('active');
        });
        for (let i = 0; i < 70; i++) {
            const angle = random(0, Math.PI * 2);
            const speed = random(0.6, 5.5);
            game.particles.push({
                x: game.ballX + random(-16, 16),
                y: game.ballY + random(-16, 16),
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - 2.0,
                life: 1,
                decay: random(0.006, 0.02),
                size: random(4, 18),
                color: '#ff4757',
            });
        }
        if (navigator.vibrate) navigator.vibrate([30, 60, 30]);
    }

    // Collision
    function circleRectCollision(cx, cy, cr, rx, ry, rw, rh) {
        const nearX = clamp(cx, rx - rw / 2, rx + rw / 2);
        const nearY = clamp(cy, ry - rh / 2, ry + rh / 2);
        const dx = cx - nearX;
        const dy = cy - nearY;
        return (dx * dx + dy * dy) < (cr * cr);
    }

    // Update
    function update() {
        if (!game.running || game.gameOver) return;

        game.frame++;
        if (game.tapCooldown > 0) game.tapCooldown--;

        // Effects timers
        if (game.shieldActive) {
            game.shieldTimer--;
            shieldTimer.textContent = Math.ceil(game.shieldTimer / 60) + 's';
            if (game.shieldTimer <= 0) {
                game.shieldActive = false;
                shieldBadge.classList.remove('active');
                shieldTimer.textContent = '';
            }
        }
        if (game.slowActive) {
            game.slowTimer--;
            slowTimer.textContent = Math.ceil(game.slowTimer / 60) + 's';
            if (game.slowTimer <= 0) {
                game.slowActive = false;
                game.speedMultiplier = 1;
                slowBadge.classList.remove('active');
                slowTimer.textContent = '';
            }
        }
        if (game.boostActive) {
            game.boostTimer--;
            boostTimer.textContent = Math.ceil(game.boostTimer / 60) + 's';
            if (game.boostTimer <= 0) {
                game.boostActive = false;
                game.scoreMultiplier = 1;
                boostBadge.classList.remove('active');
                boostTimer.textContent = '';
            }
        }

        let currentSpeed = game.speed * game.speedMultiplier;
        if (game.frame % 260 === 0 && game.speed < game.maxSpeed) {
            game.speed += 0.18;
        }

        game.bgOffset = (game.bgOffset + currentSpeed * 0.3) % 100;

        // Drag
        if (game.isDragging) {
            const dx = game.dragTargetX - game.ballX;
            game.ballX += dx * 0.18;
            const padding = game.ballRadius + 4;
            game.ballX = clamp(game.ballX, padding, W - padding);
        } else {
            game.ballX += Math.sin(game.frame * 0.02) * 0.08;
            game.ballX = clamp(game.ballX, game.ballRadius + 4, W - game.ballRadius - 4);
        }
        game.ballY = H - 130 + Math.sin(game.frame * 0.028) * 3;

        // Spawn barriers
        game.spawnTimer++;
        const dynamicInterval = Math.max(30, game.spawnInterval - Math.floor(game.speed * 3.0));

        if (game.burstCount === 0 && game.spawnTimer >= dynamicInterval) {
            const doubleChance = getDoubleSpawnChance(game.score);
            if (Math.random() < doubleChance) {
                game.burstCount = 2;
                game.burstWarningTimer = 30;
            }
        }

        if (game.spawnTimer >= dynamicInterval || game.burstCount > 0) {
            if (game.burstCount === 0) {
                game.spawnTimer = 0;
            } else {
                game.spawnTimer = Math.max(0, game.spawnTimer - 10);
            }

            let isFullWidth = Math.random() < getFullWidthChance(game.score);
            if (game.burstCount > 0 && Math.random() < 0.65) {
                isFullWidth = true;
            }
            spawnBarrier(isFullWidth);

            if (game.burstCount > 0) {
                game.burstCount--;
                if (game.burstCount === 0) {
                    game.spawnTimer = 0;
                    game.burstWarningTimer = 0;
                }
            }
        }

        // Gems
        game.gemTimer++;
        if (game.gemTimer >= game.gemInterval) {
            game.gemTimer = 0;
            if (Math.random() < 0.5) spawnGem();
        }

        // Power-ups
        game.powerSpawnTimer++;
        if (game.powerSpawnTimer >= game.powerSpawnInterval) {
            game.powerSpawnTimer = 0;
            if (Math.random() < 0.3 && game.inventory.length < 5) {
                spawnPowerUp();
            }
        }

        // Move barriers
        for (let i = game.barriers.length - 1; i >= 0; i--) {
            const b = game.barriers[i];
            b.y += currentSpeed;
            if (!b.passed && b.y > game.ballY) {
                b.passed = true;
                let points = b.isFullWidth ? 25 : 10;
                points = Math.floor(points * game.scoreMultiplier);
                game.score += points;
                scoreText.textContent = game.score;
                updateHighScore();
                if (b.isFullWidth) {
                    spawnBarrierExplosion(b.x, b.y, b.color, 20);
                    if (navigator.vibrate) navigator.vibrate(8);
                }
            }
            if (b.y > H + 60) {
                game.barriers.splice(i, 1);
            }
        }

        // Gems collision
        for (let i = game.gems.length - 1; i >= 0; i--) {
            const g = game.gems[i];
            g.y += currentSpeed * 0.8;
            g.bob += g.speed;
            if (g.y > H + 30) {
                game.gems.splice(i, 1);
                continue;
            }
            if (!g.collected) {
                const dx = g.x - game.ballX;
                const dy = g.y - game.ballY;
                if (dx * dx + dy * dy < (game.ballRadius + g.radius) ** 2) {
                    g.collected = true;
                    let pts = 25 * game.scoreMultiplier;
                    game.score += Math.floor(pts);
                    scoreText.textContent = game.score;
                    updateHighScore();
                    spawnGemParticles(g.x, g.y);
                    game.gems.splice(i, 1);
                    if (navigator.vibrate) navigator.vibrate(10);
                }
            }
        }

        // Power-ups collision
        for (let i = game.powerups.length - 1; i >= 0; i--) {
            const p = game.powerups[i];
            p.y += currentSpeed * 0.7;
            p.bob += p.speed;
            if (p.y > H + 30) {
                game.powerups.splice(i, 1);
                continue;
            }
            if (!p.collected) {
                const dx = p.x - game.ballX;
                const dy = p.y - game.ballY;
                if (dx * dx + dy * dy < (game.ballRadius + p.radius) ** 2) {
                    p.collected = true;
                    if (game.inventory.length < 5) {
                        game.inventory.push(p.type);
                        spawnPowerUpParticles(p.x, p.y);
                        updatePowerUI();
                        if (navigator.vibrate) navigator.vibrate(15);
                    } else {
                        game.score += 5;
                        scoreText.textContent = game.score;
                        updateHighScore();
                        spawnColorParticles(p.x, p.y, '#ffd700');
                    }
                    game.powerups.splice(i, 1);
                }
            }
        }

        // Barrier collision
        const br = game.ballRadius;
        for (const b of game.barriers) {
            if (Math.abs(b.y - game.ballY) > br + b.height / 2 + 14) continue;

            const ballIdx = game.ballColorIndex;
            const match = (ballIdx === b.colorIndex);

            if (match) {
                if (game.frame % 3 === 0) {
                    spawnColorParticles(
                        game.ballX + random(-10, 10),
                        game.ballY + random(-10, 10),
                        b.color
                    );
                }
                continue;
            }

            if (circleRectCollision(game.ballX, game.ballY, br,
                    b.x, b.y, b.width, b.height)) {
                if (game.shieldActive) {
                    game.shieldActive = false;
                    shieldBadge.classList.remove('active');
                    shieldTimer.textContent = '';
                    spawnBarrierExplosion(b.x, b.y, b.color, 40);
                    const index = game.barriers.indexOf(b);
                    if (index > -1) game.barriers.splice(index, 1);
                    if (navigator.vibrate) navigator.vibrate(30);
                    continue;
                }
                if (b.isFullWidth) {
                    spawnBarrierExplosion(b.x, b.y, '#ff0000', 60);
                }
                endGame();
                return;
            }
        }

        // Full-width warning
        const hasFullWidth = game.barriers.some(b => b.isFullWidth && b.y < H + 40);
        if (!hasFullWidth) {
            game.fullWidthActive = false;
            fwWarning.classList.remove('active');
        } else {
            game.fullWidthActive = true;
        }

        // Particles
        for (let i = game.particles.length - 1; i >= 0; i--) {
            const p = game.particles[i];
            p.x += p.vx;
            p.y += p.vy;
            p.vy += 0.04;
            p.life -= p.decay;
            if (p.life <= 0) game.particles.splice(i, 1);
        }

        // Trail
        game.trail.push({ x: game.ballX, y: game.ballY, life: 1 });
        if (game.trail.length > 20) game.trail.shift();
        for (const t of game.trail) t.life -= 0.045;
        game.trail = game.trail.filter(t => t.life > 0);
    }

    // Draw
    function draw() {
        ctx.clearRect(0, 0, W, H);

        const grad = ctx.createLinearGradient(0, 0, 0, H);
        grad.addColorStop(0, '#0b0e1a');
        grad.addColorStop(0.5, '#12172e');
        grad.addColorStop(1, '#0b0e1a');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);

        ctx.strokeStyle = 'rgba(255,255,255,0.012)';
        ctx.lineWidth = 1;
        for (let y = -20; y < H + 20; y += 28) {
            const offsetY = (y + game.bgOffset * 0.5) % 100 - 20;
            ctx.beginPath();
            ctx.moveTo(0, offsetY);
            ctx.lineTo(W, offsetY);
            ctx.stroke();
        }

        const laneW = W / 5;
        for (let i = 1; i < 5; i++) {
            const x = i * laneW;
            ctx.strokeStyle = 'rgba(255,255,255,0.015)';
            ctx.lineWidth = 1;
            ctx.setLineDash([4, 10]);
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, H);
            ctx.stroke();
            ctx.setLineDash([]);
        }

        // Gems
        for (const g of game.gems) {
            const bobY = Math.sin(g.bob) * 3;
            const x = g.x;
            const y = g.y + bobY;
            const glow = ctx.createRadialGradient(x, y, 0, x, y, g.radius * 2.8);
            glow.addColorStop(0, 'rgba(255,215,0,0.2)');
            glow.addColorStop(1, 'rgba(255,215,0,0)');
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(x, y, g.radius * 2.8, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowColor = '#ffd700';
            ctx.shadowBlur = 24;
            ctx.fillStyle = '#ffd700';
            ctx.beginPath();
            ctx.arc(x, y, g.radius, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
            ctx.fillStyle = 'rgba(255,255,255,0.3)';
            ctx.beginPath();
            ctx.arc(x - g.radius * 0.25, y - g.radius * 0.25, g.radius * 0.35, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,0.6)';
            ctx.beginPath();
            ctx.arc(x + g.radius * 0.4, y - g.radius * 0.4, g.radius * 0.12, 0, Math.PI * 2);
            ctx.fill();
        }

        // Power-ups
        for (const p of game.powerups) {
            const bobY = Math.sin(p.bob) * 3;
            const x = p.x;
            const y = p.y + bobY;
            const r = p.radius;
            const glow = ctx.createRadialGradient(x, y, 0, x, y, r * 2.5);
            glow.addColorStop(0, 'rgba(0, 212, 255, 0.25)');
            glow.addColorStop(1, 'rgba(0, 212, 255, 0)');
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(x, y, r * 2.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowColor = '#00d4ff';
            ctx.shadowBlur = 30;
            ctx.fillStyle = '#1a1a3a';
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
            ctx.font = `${r * 1.2}px sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = '#fff';
            ctx.fillText(p.type.icon, x, y + 1);
            ctx.strokeStyle = 'rgba(0, 212, 255, 0.3)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            ctx.stroke();
        }

        // Barriers
        for (const b of game.barriers) {
            const w = b.width;
            const h = b.height;
            const x = b.x;
            const y = b.y;
            const isFull = b.isFullWidth;

            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(b.rotation);

            const glowRadius = isFull ? w * 0.55 : w * 0.9;
            const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, glowRadius);
            const c = getColor(b.colorIndex);
            const alpha = isFull ? 0.45 : 0.2;
            glow.addColorStop(0, c.glow.replace('0.5', String(alpha)));
            glow.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(0, 0, glowRadius, 0, Math.PI * 2);
            ctx.fill();

            if (isFull) {
                ctx.shadowColor = '#ff6b6b';
                ctx.shadowBlur = 50 + Math.sin(game.frame * 0.05) * 20;
            } else {
                ctx.shadowColor = c.glow;
                ctx.shadowBlur = 30;
            }

            const r = isFull ? 4 : 6;
            const color = isFull ? lightenColor(b.color, 0.2) : b.color;
            ctx.fillStyle = color;

            if (isFull) {
                ctx.beginPath();
                ctx.moveTo(-w / 2 + r, -h / 2);
                ctx.lineTo(w / 2 - r, -h / 2);
                ctx.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
                ctx.lineTo(w / 2, h / 2 - r);
                ctx.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
                ctx.lineTo(-w / 2 + r, h / 2);
                ctx.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
                ctx.lineTo(-w / 2, -h / 2 + r);
                ctx.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
                ctx.closePath();
                ctx.fill();
            } else {
                ctx.beginPath();
                ctx.moveTo(-w / 2 + r, -h / 2);
                ctx.lineTo(w / 2 - r, -h / 2);
                ctx.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
                ctx.lineTo(w / 2, h / 2 - r);
                ctx.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
                ctx.lineTo(-w / 2 + r, h / 2);
                ctx.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
                ctx.lineTo(-w / 2, -h / 2 + r);
                ctx.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
                ctx.closePath();
                ctx.fill();
            }

            ctx.shadowBlur = 0;

            if (isFull) {
                ctx.fillStyle = 'rgba(255,255,255,0.06)';
                ctx.fillRect(-w / 2 + 6, -h / 2 + 2, w - 12, 3);
                ctx.fillRect(-w / 2 + 6, h / 2 - 5, w - 12, 3);
                ctx.fillStyle = 'rgba(255,255,255,0.04)';
                for (let s = -w / 2 + 10; s < w / 2 - 10; s += 18) {
                    ctx.fillRect(s, -h / 2 + 6, 3, h - 12);
                }
                ctx.fillStyle = 'rgba(255,255,255,0.25)';
                ctx.font = 'bold 18px "Segoe UI", sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.shadowColor = 'rgba(0,0,0,0.5)';
                ctx.shadowBlur = 12;
                ctx.fillText(c.name.toUpperCase(), 0, 0);
                ctx.shadowBlur = 0;
                ctx.fillStyle = 'rgba(255,255,255,0.08)';
                ctx.font = '7px sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'bottom';
                ctx.fillText('⬛ FULL WIDTH ⬛', 0, -h / 2 - 4);
            } else {
                ctx.fillStyle = 'rgba(255,255,255,0.08)';
                ctx.beginPath();
                ctx.rect(-w / 2 + 4, -h / 2 + 3, w - 8, h * 0.25);
                ctx.fill();
                ctx.fillStyle = 'rgba(255,255,255,0.05)';
                ctx.font = '7px sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(c.name, 0, 0);
            }

            ctx.strokeStyle = isFull ? 'rgba(255,200,100,0.15)' : 'rgba(255,255,255,0.06)';
            ctx.lineWidth = isFull ? 2 : 1.5;
            ctx.strokeRect(-w / 2 + 2, -h / 2 + 2, w - 4, h - 4);

            ctx.restore();

            if (isFull && b.y < 150 && b.y > -50) {
                ctx.fillStyle = `rgba(255,200,100,${0.04 + Math.sin(game.frame * 0.07) * 0.02})`;
                ctx.fillRect(0, b.y - 2, 4, b.height + 4);
                ctx.fillRect(W - 4, b.y - 2, 4, b.height + 4);
            }
        }

        // Trail
        for (const t of game.trail) {
            const alpha = t.life * 0.25;
            const size = (1 - t.life) * 14 + 4;
            const c = getColor(game.ballColorIndex);
            ctx.fillStyle = c.hex + Math.floor(alpha * 70).toString(16).padStart(2, '0');
            ctx.beginPath();
            ctx.arc(t.x, t.y, size, 0, Math.PI * 2);
            ctx.fill();
        }

        // Ball
        const ballC = getColor(game.ballColorIndex);
        const bx = game.ballX, by = game.ballY;
        const br = game.ballRadius;

        const outerGlow = ctx.createRadialGradient(bx, by, 0, bx, by, br * 3.5);
        outerGlow.addColorStop(0, ballC.glow);
        outerGlow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = outerGlow;
        ctx.beginPath();
        ctx.arc(bx, by, br * 3.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.shadowColor = ballC.glow;
        ctx.shadowBlur = 50;
        const gradBall = ctx.createRadialGradient(
            bx - br * 0.3, by - br * 0.3, 0,
            bx, by, br
        );
        gradBall.addColorStop(0, '#ffffff');
        gradBall.addColorStop(0.25, ballC.hex);
        gradBall.addColorStop(1, ballC.hex);
        ctx.fillStyle = gradBall;
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.beginPath();
        ctx.arc(bx - br * 0.2, by - br * 0.25, br * 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.1)';
        ctx.beginPath();
        ctx.arc(bx - br * 0.05, by - br * 0.4, br * 0.15, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.beginPath();
        ctx.arc(bx + 2, by - 4, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1a1a2e';
        ctx.beginPath();
        ctx.arc(bx + 4.5, by - 3, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(bx + 5.5, by - 5, 1.2, 0, Math.PI * 2);
        ctx.fill();

        // Particles
        for (const p of game.particles) {
            ctx.globalAlpha = p.life;
            ctx.shadowBlur = 12;
            ctx.shadowColor = p.color;
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.globalAlpha = 1;
        ctx.shadowBlur = 0;

        // Score glow
        ctx.fillStyle = 'rgba(255,255,255,0.02)';
        ctx.font = '130px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(game.score, W / 2, H / 2 + 30);

        // Speed meter
        const speedPercent = (game.speed - game.baseSpeed) / (game.maxSpeed - game.baseSpeed);
        ctx.fillStyle = 'rgba(255,255,255,0.04)';
        ctx.fillRect(12, H - 16, 70, 4);
        ctx.fillStyle = `rgba(255,215,0,${0.15 + speedPercent * 0.4})`;
        ctx.fillRect(12, H - 16, 70 * speedPercent, 4);

        // Full-width count
        const fwCount = game.barriers.filter(b => b.isFullWidth && b.y < H + 30).length;
        if (fwCount > 0) {
            ctx.fillStyle = `rgba(255,200,100,${0.08 + Math.sin(game.frame * 0.06) * 0.03})`;
            ctx.font = '10px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'top';
            ctx.fillText(`⚡ ${fwCount} FULL-WIDTH ⚡`, W / 2, 8);
        }

        // Burst warning
        if (game.burstWarningTimer > 0 || game.burstCount > 0) {
            const alpha = 0.4 + Math.sin(game.frame * 0.2) * 0.15;
            ctx.fillStyle = `rgba(255, 50, 50, ${alpha * 0.7})`;
            ctx.font = 'bold 26px "Segoe UI", sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.shadowColor = 'rgba(255,0,0,0.5)';
            ctx.shadowBlur = 30;
            ctx.fillText('⚠ DOUBLE WALL ⚠', W / 2, H / 2 - 120);
            ctx.shadowBlur = 0;
            ctx.strokeStyle = `rgba(255, 50, 50, ${alpha * 0.3})`;
            ctx.lineWidth = 4;
            ctx.strokeRect(4, 4, W - 8, H - 8);
        }

        // Phase indicator
        let phase = 'EASY';
        if (game.score >= 500) phase = 'MEDIUM';
        if (game.score >= 1000) phase = 'HARD';
        if (game.score >= 2000) phase = 'INSANE';
        ctx.fillStyle = 'rgba(255,255,255,0.04)';
        ctx.font = '10px sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'bottom';
        ctx.fillText(`PHASE: ${phase}`, 12, H - 24);
        ctx.textAlign = 'right';
        ctx.fillText(`⚡${game.inventory.length}`, W - 12, H - 24);
    }

    // Color helper
    function lightenColor(hex, amt) {
        let r = parseInt(hex.slice(1, 3), 16);
        let g = parseInt(hex.slice(3, 5), 16);
        let b = parseInt(hex.slice(5, 7), 16);
        r = Math.min(255, r + amt * 255);
        g = Math.min(255, g + amt * 255);
        b = Math.min(255, b + amt * 255);
        return `#${[r,g,b].map(c => Math.round(c).toString(16).padStart(2,'0')).join('')}`;
    }

    // Loop
    function loop() {
        update();
        draw();
        requestAnimationFrame(loop);
    }

    // Event handlers
    function getCanvasCoords(e) {
        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        let clientX, clientY;
        if (e.touches) {
            clientX = e.touches[0].clientX;
            clientY = e.touches[0].clientY;
        } else {
            clientX = e.clientX;
            clientY = e.clientY;
        }
        return {
            x: (clientX - rect.left) * scaleX,
            y: (clientY - rect.top) * scaleY,
        };
    }

    function handleDragStart(e) {
        e.preventDefault();
        if (!game.started || game.gameOver || !game.running) return;
        const coords = getCanvasCoords(e);
        game.isDragging = true;
        game.dragStartX = coords.x;
        game.dragTargetX = coords.x;
    }

    function handleDragMove(e) {
        e.preventDefault();
        if (!game.isDragging) return;
        const coords = getCanvasCoords(e);
        game.dragTargetX = coords.x;
        const padding = game.ballRadius + 4;
        game.dragTargetX = clamp(game.dragTargetX, padding, W - padding);
    }

    function handleDragEnd(e) {
        e.preventDefault();
        if (game.isDragging && game.started && game.running && !game.gameOver) {
            const dx = Math.abs(game.dragTargetX - game.dragStartX);
            if (dx < 12) {
                cycleColor();
            }
        }
        game.isDragging = false;
    }

    // Attach events
    canvas.addEventListener('mousedown', handleDragStart);
    canvas.addEventListener('mousemove', handleDragMove);
    canvas.addEventListener('mouseup', handleDragEnd);
    canvas.addEventListener('mouseleave', handleDragEnd);

    canvas.addEventListener('touchstart', handleDragStart, { passive: false });
    canvas.addEventListener('touchmove', handleDragMove, { passive: false });
    canvas.addEventListener('touchend', handleDragEnd, { passive: false });
    canvas.addEventListener('touchcancel', handleDragEnd, { passive: false });

    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    powerBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        usePower();
    });
    powerBtn.addEventListener('touchstart', (e) => {
        e.stopPropagation();
        usePower();
    });

    // Keyboard
    function handleKey(e) {
        if (e.key === ' ' || e.key === 'Space') {
            e.preventDefault();
            if (!game.started || game.gameOver || !game.running) return;
            cycleColor();
        }
        if (e.key === 'e' || e.key === 'E') {
            e.preventDefault();
            usePower();
        }
        if (e.key === 'ArrowLeft') {
            e.preventDefault();
            if (game.running && !game.gameOver) {
                game.dragTargetX = clamp(game.ballX - 25, game.ballRadius + 4, W - game.ballRadius - 4);
                game.isDragging = true;
            }
        }
        if (e.key === 'ArrowRight') {
            e.preventDefault();
            if (game.running && !game.gameOver) {
                game.dragTargetX = clamp(game.ballX + 25, game.ballRadius + 4, W - game.ballRadius - 4);
                game.isDragging = true;
            }
        }
        if (e.key === 'r' || e.key === 'R') {
            if (game.gameOver) resetGame();
        }
    }
    document.addEventListener('keydown', handleKey);

    // UI buttons
    startBtn.addEventListener('click', (e) => {
        e.preventDefault();
        resetGame();
        menuOverlay.classList.remove('active');
        menuOverlay.classList.add('hidden');
        gameOverOverlay.classList.remove('active');
        gameOverOverlay.classList.add('hidden');
    });

    restartBtn.addEventListener('click', (e) => {
        e.preventDefault();
        resetGame();
        gameOverOverlay.classList.remove('active');
        gameOverOverlay.classList.add('hidden');
    });

    menuBtn.addEventListener('click', (e) => {
        e.preventDefault();
        game.running = false;
        game.started = false;
        game.isDragging = false;
        game.fullWidthActive = false;
        game.burstCount = 0;
        game.burstWarningTimer = 0;
        fwWarning.classList.remove('active');
        gameOverOverlay.classList.remove('active');
        gameOverOverlay.classList.add('hidden');
        menuOverlay.classList.remove('hidden');
        menuOverlay.classList.add('active');
        highScoreText.textContent = game.highScore;
        scoreText.textContent = '0';
    });

    // Init
    highScoreText.textContent = game.highScore;
    scoreText.textContent = '0';
    const initC = getColor(0);
    colorDot.style.background = initC.hex;
    colorLabel.textContent = initC.name;
    game.ballY = H - 130;
    updatePowerUI();

    loop();
    console.log('🔥 Color Shift – Power-Ups & Phases (fixed)');
})();