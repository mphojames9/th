const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const uiLayer = document.getElementById('ui-layer');
const startBtn = document.getElementById('start-btn');
const scoreVal = document.getElementById('score-val');
const sectorVal = document.getElementById('sector-val');
const integrityVal = document.getElementById('integrity-val');
const modifierVal = document.getElementById('modifier-val');

const progressContainer = document.getElementById('progress-container');
const progressLabel = document.getElementById('progress-label');
const progressBarInner = document.getElementById('progress-bar-inner');

const bossHud = document.getElementById('boss-hud');
const bossBarInner = document.getElementById('boss-bar-inner');
const adWrapper = document.getElementById('ad-wrapper');

// Ship Sprite Integration
const shipImg = new Image();
shipImg.src = 'ships/main.png';

// Bullet Sprite Integration
const bullet1Img = new Image(); bullet1Img.src = 'bullets/bullet1.png';
const bullet2Img = new Image(); bullet2Img.src = 'bullets/bullet2.png';
const bullet3Img = new Image(); bullet3Img.src = 'bullets/bullet3.png';
const bullet4Img = new Image(); bullet4Img.src = 'bullets/bullet4.png';

// Boss Sprite Integration
const boss1Img = new Image(); boss1Img.src = 'ships/boss1.png';
const boss2Img = new Image(); boss2Img.src = 'ships/boss2.png';
const boss3Img = new Image(); boss3Img.src = 'ships/boss3.png';
const boss4Img = new Image(); boss4Img.src = 'ships/boss4.png';
const boss5Img = new Image(); boss5Img.src = 'ships/boss5.png';

// Add these to your Global Variables
let currentSessionCoins = 0;
let currentSessionDiamonds = 0;

// Helper function to format numbers like 58000 into "58k"
function formatCoins(num) {
    return num >= 1000 ? (num / 1000).toFixed(1) + 'k' : num;
}

// Function to update the Home Screen Vault UI
function updateHomeCoins() {
    const coinValEl = document.querySelector('.vault-gold .res-val');
    if (coinValEl) {
        let bankedCoins = parseInt(localStorage.getItem('cosmicCoins')) || 0;
        coinValEl.innerText = formatCoins(bankedCoins);
    }
}

// Helper function to format numbers like 58000 into "58k"
function formatCurrency(num) {
    return num >= 1000 ? (num / 1000).toFixed(1) + 'k' : num;
}

// Call it immediately on script load so the home screen is accurate
updateHomeCoins();

function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

// High-level Engine States
let state = 'MENU';
let score = 0, health = 100;
let lastTime = 0, timeSinceSpawn = 0, spawnInterval = 1600;
let screenShake = 0, globalTimeDilation = 1.0;

// Progression & Levels
let sector = 1;
let sectorTimer = 0; 
let bossSpawned = false; 
let levelTransitionTimer = 0;
const BOSS_SPAWN_TIME = 15; 

// Modifiers & Combo Analytics
let comboCount = 0, comboTimer = 0;
let powerups = { overdrive: 0, shield: 0, chronos: 0 };

let player;
let entities = { bullets: [], enemies: [], enemyBullets: [], drops: [], particles: [], shockwaves: [], stars: [], nebulae: [], textVfx: [] };

const EMOJI_POOL = ['🛸', '🛰️', '👾', '🌀', '💎', '☄️', '🚀', '☠️'];
const DROP_TYPES = [
    { type: 'overdrive', emoji: '⚡', color: '#ffd700' },
    { type: 'shield', emoji: '🛡️', color: '#00ff66' },
    { type: 'chronos', emoji: '⏱️', color: '#00e5ff' }
];

class Player {
    constructor() {
        this.size = 140; 
        this.x = canvas.width / 2;
        this.y = canvas.height - 41;
        this.fireCooldown = 0;

        this.tilt = 0;
        this.lastX = this.x;
    }

    update(dt) {
        this.fireCooldown -= dt;

        let dx = this.x - this.lastX;
        let targetTilt = dx * 0.05; 
        targetTilt = Math.max(-0.3, Math.min(0.3, targetTilt)); 

        this.tilt += (targetTilt - this.tilt) * 12 * dt;
        this.lastX = this.x;

        if (levelTransitionTimer > 0) {
            let targetY = canvas.height - 41;
            if (levelTransitionTimer > 2.5) {
                this.y -= 1000 * dt;
            } else if (levelTransitionTimer > 1.5) {
                this.y = canvas.height + 150;
                this.x = canvas.width / 2;
            } else {
                if (this.y > targetY) {
                    this.y -= 500 * dt;
                    if (this.y < targetY) this.y = targetY;
                }
            }
        } else {
            if (this.fireCooldown <= 0) {
                this.fire();
                this.fireCooldown = powerups.overdrive > 0 ? 0.05 : 0.14;
            }
        }
    }

    fire() {
        SFX.playerHit();
        if (sector >= 5) {
            if (powerups.overdrive > 0) {
                for (let i = -3; i <= 3; i++) {
                    entities.bullets.push(new Bullet(this.x + i * 15, this.y - 10, i * 1.5, -22, '#fff', 6, false, bullet2Img));
                }
            } else {
                entities.bullets.push(new Bullet(this.x, this.y - 30, 0, -22, '#9d00ff', 6, false, bullet1Img));
                entities.bullets.push(new Bullet(this.x - 20, this.y - 15, -1, -20, '#00e5ff', 5, false, bullet1Img));
                entities.bullets.push(new Bullet(this.x + 20, this.y - 15, 1, -20, '#00e5ff', 5, false, bullet1Img));
                entities.bullets.push(new Bullet(this.x - 40, this.y, -3, -18, '#9d00ff', 4, false, bullet1Img));
                entities.bullets.push(new Bullet(this.x + 40, this.y, 3, -18, '#9d00ff', 4, false, bullet1Img));
            }
        } else if (sector >= 3) {
            if (powerups.overdrive > 0) {
                entities.bullets.push(new Bullet(this.x, this.y - 25, 0, -20, '#ff00ff', 6, false, bullet2Img));
                entities.bullets.push(new Bullet(this.x - 15, this.y - 10, -2, -19, '#ff00ff', 5, false, bullet2Img));
                entities.bullets.push(new Bullet(this.x + 15, this.y - 10, 2, -19, '#ff00ff', 5, false, bullet2Img));
                entities.bullets.push(new Bullet(this.x - 30, this.y, -5, -17, '#ff00ff', 5, false, bullet2Img));
                entities.bullets.push(new Bullet(this.x + 30, this.y, 5, -17, '#ff00ff', 5, false, bullet2Img));
            } else {
                entities.bullets.push(new Bullet(this.x, this.y - 20, 0, -18, '#00ffcc', 4, false, bullet1Img));
                entities.bullets.push(new Bullet(this.x - 18, this.y - 5, -1.5, -16, '#00ffcc', 3, false, bullet1Img));
                entities.bullets.push(new Bullet(this.x + 18, this.y - 5, 1.5, -16, '#00ffcc', 3, false, bullet1Img));
            }
        } else {
            if (powerups.overdrive > 0) {
                entities.bullets.push(new Bullet(this.x, this.y - 20, 0, -18, '#ffd700', 5, false, bullet2Img));
                entities.bullets.push(new Bullet(this.x - 15, this.y - 10, -3, -17, '#ffd700', 4, false, bullet2Img));
                entities.bullets.push(new Bullet(this.x + 15, this.y - 10, 3, -17, '#ffd700', 4, false, bullet2Img));
            } else {
                entities.bullets.push(new Bullet(this.x - 16, this.y - 10, 0, -15, '#00e5ff', 3, false, bullet1Img));
                entities.bullets.push(new Bullet(this.x + 16, this.y - 10, 0, -15, '#00e5ff', 3, false, bullet1Img));
            }
        }
    }

    draw() {
        let warpMultiplier = levelTransitionTimer > 0 ? 3 : 1;

        let colors = [];
        if (levelTransitionTimer > 0) {
            colors = ['#ffffff', '#f0f0f0', '#cccccc'];
        } else if (sector >= 5) {
            colors = powerups.overdrive > 0 ? ['#ffffff', '#e6e6e6', '#bfbfbf'] : ['#c44dff', '#b366ff', '#e6ccff'];
        } else if (sector >= 3) {
            colors = powerups.overdrive > 0 ? ['#ff99ff', '#ffb3ff', '#ffffff'] : ['#66ffb3', '#99ffeb', '#ffffff'];
        } else {
            colors = powerups.overdrive > 0 ? ['#ffb366', '#ffcc99', '#ffe6cc'] : ['#80efff', '#b3ffff', '#ffffff'];
        }

        let particleCount = powerups.overdrive > 0 ? 8 : 5;
        if (levelTransitionTimer > 0) particleCount = 14;

        for (let i = 0; i < particleCount; i++) {
            let pColor = colors[Math.floor(Math.random() * colors.length)];
            let size = Math.random() * 1.0 + 0.2;
            let vx = (Math.random() - 0.5) * 14;
            let vy = Math.random() * 2 * warpMultiplier + 1.5;

            entities.particles.push(new Particle(
                this.x + (Math.random() * 12 - 6),
                this.y + 24,
                pColor,
                size, vx, vy
            ));
        }

        ctx.shadowBlur = powerups.overdrive > 0 ? 30 : 15;
        ctx.shadowColor = powerups.overdrive > 0 ? '#ffd700' : '#00e5ff';

        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.tilt);

        if (shipImg.complete && shipImg.naturalHeight !== 0) {
            ctx.drawImage(shipImg, -this.size / 2, -this.size / 2, this.size, this.size);
        } else {
            ctx.font = `${this.size}px Arial`;
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText('🚀', 0, 0);
        }

        if (powerups.shield > 0 || levelTransitionTimer > 0) {
            ctx.strokeStyle = `rgba(0, 255, 102, ${0.3 + Math.sin(performance.now() * 0.01) * 0.2})`;
            ctx.lineWidth = levelTransitionTimer > 0 ? 5 : 3;
            ctx.shadowBlur = 15; ctx.shadowColor = 'var(--shield)';
            ctx.beginPath(); ctx.arc(0, 0, this.size * 0.8, 0, Math.PI * 2); ctx.stroke();
        }

        ctx.restore();
        ctx.shadowBlur = 0;

        // PLAYER IN-GAME BLOOD SLIDER (Renders directly underneath player)
        if (state === 'PLAYING' && levelTransitionTimer <= 0) {
            const barWidth = this.size * 0.8;
            const barHeight = 6;
            const barX = this.x - barWidth / 2;
            const barY = this.y + this.size / 2 + 14;

            // Slider track frame
            ctx.fillStyle = 'rgba(25, 4, 7, 0.75)';
            ctx.fillRect(barX, barY, barWidth, barHeight);

            // Slider core fill (Blood Red)
            const currentHealthPct = Math.max(0, health) / 100;
            ctx.fillStyle = '#ff3344';
            ctx.fillRect(barX, barY, barWidth * currentHealthPct, barHeight);

            // Studio Accent Border
            ctx.strokeStyle = 'rgba(255, 51, 68, 0.4)';
            ctx.lineWidth = 1;
            ctx.strokeRect(barX, barY, barWidth, barHeight);
        }
    }
}

class Bullet {
    constructor(x, y, vx, vy, color, radius, isEnemy = false, img = null) {
        this.x = x; this.y = y; this.vx = vx; this.vy = vy; this.color = color; this.radius = radius; this.isEnemy = isEnemy; this.img = img;
    }
    update(dt) {
        this.x += this.vx * dt * 60;
        this.y += this.vy * dt * 60;
    }
    draw() {
        ctx.shadowBlur = 12; ctx.shadowColor = this.color;
        if (this.img && this.img.complete && this.img.naturalHeight !== 0) {
            const h = 30;
const w = h * (270 / 1300); // ≈12.46

ctx.drawImage(
    this.img,
    this.x - w / 2,
    this.y - h / 2,
    w,
    h
);
            ctx.drawImage(this.img, this.x - w / 2, this.y - h / 2, w, h);
        } else {
            ctx.fillStyle = this.color;
            if (this.isEnemy) {
                ctx.beginPath(); ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2); ctx.fill();
            } else {
                ctx.fillRect(this.x - this.radius / 2, this.y, this.radius, this.radius * 4);
            }
        }
        ctx.shadowBlur = 0;
    }
}

class Enemy {
    constructor(isBoss = false, bossType = 0, isHunter = false) {
        this.isBoss = isBoss;
        this.bossType = bossType;
        this.isHunter = isHunter;

        this.size = isBoss ? (bossType >= 4 ? 160 : bossType >= 2 ? 140 : 110) : (isHunter ? 65 : 40 + Math.random() * 25);
        this.x = isBoss ? canvas.width / 2 : Math.random() * (canvas.width - this.size * 2) + this.size;
        this.y = -60;

        if (isBoss) {
            this.maxHp = bossType === 1 ? 800 :
                bossType === 2 ? 2400 :
                    bossType === 3 ? 3000 :
                        bossType === 4 ? 6500 : 12000;

            this.img = bossType === 1 ? boss1Img :
                bossType === 2 ? boss2Img :
                    bossType === 3 ? boss3Img :
                        bossType === 4 ? boss4Img : boss5Img;

            this.emoji = bossType === 1 ? '🛸' :
                bossType === 2 ? '👁️‍🗨️' :
                    bossType === 3 ? '🔱' :
                        bossType === 4 ? '☢️' : '👑';
        } else if (isHunter) {
            this.maxHp = 350 + (sector * 50);
            this.emoji = '👹';
        } else {
            this.maxHp = 10 * sector * 1.5;
            this.emoji = EMOJI_POOL[Math.floor(Math.random() * EMOJI_POOL.length)];
        }

        this.hp = this.maxHp;
        let speedMultiplier = 0.5;
        this.speed = isBoss ? 1.0 : (isHunter ? 1.2 : (2.2 + Math.random() * 2) * speedMultiplier);
        this.wobble = Math.random() * Math.PI;
        this.fireTimer = 0;
        this.spiralAngle = 0;
        this.hunterAngle = 0;
    }

    update(dt) {
        let currentSpeed = this.speed * globalTimeDilation;

        if (this.isBoss) {
            if (this.bossType === 1) {
                if (this.y < 120) this.y += currentSpeed * dt * 60;
                this.x = canvas.width / 2 + Math.sin(this.wobble) * (canvas.width * 0.35);
                this.wobble += 0.03 * globalTimeDilation * dt * 60;
            } else if (this.bossType === 2) {
                if (this.y < 150) this.y += currentSpeed * dt * 60;
                else {
                    this.x = canvas.width / 2 + Math.sin(this.wobble) * (canvas.width * 0.35);
                    this.y = 150 + Math.sin(this.wobble * 2) * 50;
                    this.wobble += 0.04 * globalTimeDilation * dt * 60;
                }
            } else if (this.bossType === 3) {
                if (this.y < 130) this.y += currentSpeed * dt * 60;
                else {
                    this.x = canvas.width / 2 + Math.sin(this.wobble) * (canvas.width * 0.4);
                    this.wobble += 0.05 * globalTimeDilation * dt * 60;
                }
            } else if (this.bossType === 4) {
                if (this.y < 180) this.y += currentSpeed * dt * 60;
                else {
                    this.x = canvas.width / 2 + Math.sin(this.wobble) * (canvas.width * 0.3);
                    this.y = 180 + Math.cos(this.wobble * 1.5) * 80;
                    this.wobble += 0.06 * globalTimeDilation * dt * 60;
                }
            } else {
                if (this.y < 150) this.y += currentSpeed * dt * 60;
                else {
                    this.x = canvas.width / 2 + Math.sin(this.wobble) * (canvas.width * 0.4) + Math.cos(this.wobble * 3) * 30;
                    this.y = 150 + Math.sin(this.wobble * 2) * 60;
                    this.wobble += 0.07 * globalTimeDilation * dt * 60;
                }
            }
        } else if (this.isHunter) {
            this.y += currentSpeed * dt * 60;
            if (this.x < player.x) this.x += (currentSpeed * 0.6) * dt * 60;
            if (this.x > player.x) this.x -= (currentSpeed * 0.6) * dt * 60;
        } else {
            this.y += currentSpeed * dt * 60;
            this.x += Math.sin(this.wobble) * 1.5 * globalTimeDilation * dt * 60;
            this.wobble += 0.04 * globalTimeDilation * dt * 60;
        }

        this.fireTimer += dt * globalTimeDilation;

        if (this.isBoss) {
            if (this.bossType === 1 && this.fireTimer > 0.25) {
                entities.enemyBullets.push(new Bullet(this.x - 40, this.y + 20, -2, 7, '#ff007f', 6, true, bullet4Img));
                entities.enemyBullets.push(new Bullet(this.x, this.y + 30, 0, 8, '#ff007f', 8, true, bullet4Img));
                entities.enemyBullets.push(new Bullet(this.x + 40, this.y + 20, 2, 7, '#ff007f', 6, true, bullet4Img));
                this.fireTimer = 0;
            } else if (this.bossType === 2 && this.fireTimer > 0.05) {
                this.spiralAngle += 0.3;
                let vx = Math.cos(this.spiralAngle) * 6;
                let vy = Math.abs(Math.sin(this.spiralAngle) * 6);
                if (vy < 2) vy = 2;
                entities.enemyBullets.push(new Bullet(this.x, this.y + 20, vx, vy, '#ffaa00', 6, true, bullet4Img));
                this.fireTimer = 0;
            } else if (this.bossType === 3 && this.fireTimer > 0.5) {
                for (let i = -2; i <= 2; i++) {
                    entities.enemyBullets.push(new Bullet(this.x, this.y + 40, i * 3, 8, '#00ff66', 7, true, bullet4Img));
                }
                this.fireTimer = 0;
            } else if (this.bossType === 4 && this.fireTimer > 0.2) {
                this.spiralAngle += 0.5;
                entities.enemyBullets.push(new Bullet(this.x, this.y + 30, Math.cos(this.spiralAngle) * 5, 7, '#9d00ff', 6, true, bullet4Img));
                entities.enemyBullets.push(new Bullet(this.x, this.y + 30, Math.cos(this.spiralAngle + Math.PI) * 5, 7, '#9d00ff', 6, true, bullet4Img));
                if (Math.random() < 0.2) {
                    let dx = player.x - this.x; let dy = player.y - this.y;
                    let mag = Math.hypot(dx, dy);
                    entities.enemyBullets.push(new Bullet(this.x, this.y + 30, (dx / mag) * 8, (dy / mag) * 8, '#ff007f', 8, true, bullet4Img));
                }
                this.fireTimer = 0;
            } else if (this.bossType >= 5 && this.fireTimer > 0.8) {
                for (let i = 0; i < 12; i++) {
                    let angle = (Math.PI * 2 / 12) * i + this.spiralAngle;
                    entities.enemyBullets.push(new Bullet(this.x, this.y, Math.cos(angle) * 6, Math.sin(angle) * 6 + 2, '#ff003c', 7, true, bullet4Img));
                }
                this.spiralAngle += 0.15;
                this.fireTimer = 0;
            }
        } else if (this.isHunter) {
            if (this.fireTimer > 1.8) {
                for (let i = 0; i < 8; i++) {
                    let angle = (Math.PI * 2 / 8) * i + this.hunterAngle;
                    let vx = Math.cos(angle) * 3.5;
                    let vy = Math.sin(angle) * 3.5;
                    entities.enemyBullets.push(new Bullet(this.x, this.y, vx, vy, '#ff0000', 6, true, bullet3Img));
                }
                this.hunterAngle += 0.3;
                this.fireTimer = 0;
            }
        } else {
            let cap = Math.max(0.3, 2.0 - (sector * 0.25));
            if (this.fireTimer > cap && this.y > 0 && this.y < canvas.height - 200) {
                entities.enemyBullets.push(new Bullet(this.x, this.y + 10, 0, 6 + sector * 1.2, '#ff007f', 5, true, bullet3Img));
                this.fireTimer = 0;
            }
        }
    }

    draw() {
        if (this.isBoss || this.isHunter) {
            ctx.shadowBlur = 30;
            ctx.shadowColor = this.bossType === 1 ? 'var(--primary)' :
                this.bossType === 2 ? 'var(--accent)' :
                    this.bossType === 3 ? 'var(--shield)' :
                        this.bossType === 4 ? '#9d00ff' :
                            this.bossType >= 5 ? '#ff003c' :
                                (this.isHunter ? '#ff0000' : 'var(--accent)');
        }

        if (this.img && this.img.complete && this.img.naturalHeight !== 0) {
            ctx.drawImage(this.img, this.x - this.size / 2, this.y - this.size / 2, this.size, this.size);
        } else {
            ctx.font = `${this.size}px Arial`;
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText(this.emoji, this.x, this.y);
        }

        ctx.shadowBlur = 0;

        // BOSS IN-GAME BLOOD SLIDER (Renders directly on top of the Boss)
        if (this.isBoss && this.y > -30) {
            const barWidth = this.size * 1.1;
            const barHeight = 8;
            const barX = this.x - barWidth / 2;
            const barY = this.y - this.size / 2 - 18;

            // Slider track frame
            ctx.fillStyle = 'rgba(25, 4, 7, 0.8)';
            ctx.fillRect(barX, barY, barWidth, barHeight);

            // Slider core fill (Blood Red)
            const currentHpPct = Math.max(0, this.hp) / this.maxHp;
            ctx.fillStyle = '#ff3344';
            ctx.fillRect(barX, barY, barWidth * currentHpPct, barHeight);

            // Studio Accent Border
            ctx.strokeStyle = 'rgba(255, 51, 68, 0.5)';
            ctx.lineWidth = 1;
            ctx.strokeRect(barX, barY, barWidth, barHeight);
        }
    }
}

class DropItem {
    constructor(x, y) {
        this.x = x; this.y = y;
        this.config = DROP_TYPES[Math.floor(Math.random() * DROP_TYPES.length)];
        this.size = 26; this.speed = 3;
    }
    update(dt) { this.y += this.speed * globalTimeDilation * dt * 60; }
    draw() {
        ctx.font = `${this.size}px Arial`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.shadowBlur = 20; ctx.shadowColor = this.config.color;
        ctx.fillText(this.config.emoji, this.x, this.y);
        ctx.shadowBlur = 0;
    }
}

class NebulaCloud {
    constructor() {
        this.x = Math.random() * canvas.width;
        this.y = Math.random() * canvas.height - canvas.height;
        this.radius = Math.random() * 250 + 150;
        this.speed = Math.random() * 0.2 + 0.05;
        this.color = this.getColor();
    }
    getColor() {
        return sector === 1 ? 'rgba(0, 229, 255, 0.03)' :
            sector === 2 ? 'rgba(255, 0, 127, 0.03)' :
                sector === 3 ? 'rgba(0, 255, 102, 0.03)' :
                    sector === 4 ? 'rgba(255, 215, 0, 0.03)' :
                        sector === 5 ? 'rgba(157, 0, 255, 0.03)' :
                            'rgba(255, 0, 60, 0.04)';
    }
    update(dt) {
        this.y += this.speed * globalTimeDilation * dt * 60;
        if (this.y - this.radius > canvas.height) {
            this.y = -this.radius; this.x = Math.random() * canvas.width;
            this.color = this.getColor();
        }
    }
    draw() {
        let grad = ctx.createRadialGradient(this.x, this.y, 10, this.x, this.y, this.radius);
        grad.addColorStop(0, this.color); grad.addColorStop(1, 'transparent');
        ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2); ctx.fill();
    }
}

class Shockwave {
    constructor(x, y, maxR = 90, color = 'rgba(0, 229, 255,') {
        this.x = x; this.y = y; this.radius = 5; this.maxRadius = maxR;
        this.colorBase = color; this.alpha = 1.0;
    }
    update(dt) {
        this.radius += 4 * dt * 60;
        this.alpha = 1.0 - (this.radius / this.maxRadius);
    }
    draw() {
        ctx.strokeStyle = `${this.colorBase} ${this.alpha})`;
        ctx.lineWidth = 2; ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2); ctx.stroke();
    }
}

class Particle {
    constructor(x, y, color, size, vx, vy) {
        this.x = x; this.y = y; this.color = color; this.size = size; this.vx = vx; this.vy = vy;
        this.life = 1.0; this.decay = Math.random() * 0.03 + 0.015;
    }
    update(dt) {
        this.x += this.vx * dt * 60; this.y += this.vy * dt * 60;
        this.life -= this.decay * dt * 60;
    }
    draw() {
        ctx.globalAlpha = Math.max(0, this.life); ctx.fillStyle = this.color;
        ctx.fillRect(this.x, this.y, this.size, this.size); ctx.globalAlpha = 1.0;
    }
}

class TextVfx {
    constructor(x, y, msg, color, sz = "14px", stay = false) {
        this.x = x; this.y = y; this.msg = msg; this.color = color; this.size = sz;
        this.life = 1.0; this.stay = stay;
    }
    update(dt) {
        if (!this.stay) {
            this.y -= 1.5 * dt * 60;
            this.life -= 0.02 * dt * 60;
        } else {
            this.life -= 0.005 * dt * 60;
        }
    }
    draw() {
        ctx.globalAlpha = Math.max(0, this.life); ctx.fillStyle = this.color;
        ctx.font = `bold ${this.size} Orbitron`; ctx.textAlign = 'center';
        ctx.fillText(this.msg, this.x, this.y); ctx.globalAlpha = 1.0;
    }
}

class Star {
    constructor() {
        this.x = Math.random() * canvas.width;
        this.y = Math.random() * canvas.height;
        this.size = Math.random() * 2 + 0.4;
        this.speed = this.size * 0.7;
    }
    update(dt) {
        this.y += this.speed * globalTimeDilation * dt * 60;
        if (this.y > canvas.height) { this.y = 0; this.x = Math.random() * canvas.width; }
    }
    draw() {
        if (globalTimeDilation > 2) {
            ctx.fillStyle = `rgba(255, 255, 255, ${this.size / 2})`;
            ctx.fillRect(this.x, this.y, this.size, this.size * globalTimeDilation);
        } else {
            ctx.fillStyle = `rgba(255, 255, 255, ${this.size / 2})`;
            ctx.fillRect(this.x, this.y, this.size, this.size);
        }
    }
}

function triggerDamage(amount) {
    if (powerups.shield > 0 || levelTransitionTimer > 0) {
        entities.textVfx.push(new TextVfx(player.x, player.y - 30, "ABSORBED", "var(--shield)"));
        return;
    }
    health -= amount; screenShake = 0.35;
    if (health <= 0) processGameOver();
    updateHUD();
}

function updateHomeVault() {
    // Update Coins
    const coinValEl = document.querySelector('.vault-gold .res-val');
    if (coinValEl) {
        let bankedCoins = parseInt(localStorage.getItem('cosmicCoins')) || 0;
        coinValEl.innerText = formatCurrency(bankedCoins);
    } else {
        console.warn("Coin UI element not found yet.");
    }
    
    // Update Diamonds
    const diamondValEl = document.querySelector('.vault-crystal .res-val');
    if (diamondValEl) {
        let bankedDiamonds = parseInt(localStorage.getItem('cosmicDiamonds')) || 0;
        diamondValEl.innerText = formatCurrency(bankedDiamonds);
        console.log("💎 Diamond UI Updated to:", bankedDiamonds); // Confirms it worked
    } else {
        console.error("❌ Diamond UI element not found! Check HTML timing.");
    }
} 
updateHomeVault()
function triggerWarpSequence(nextSector) {
    levelTransitionTimer = 4.0;
    sector = nextSector;
    sectorTimer = 0; 
    bossSpawned = false; 

    // --- ADD THIS LINE ---
    // Award 1 Diamond for completing the level
    currentSessionDiamonds++; 

    localStorage.setItem('cosmicSector', sector);

    health = 100;
    updateHUD();
    
            // --- COIN & DIAMOND BANKING LOGIC ---
        let totalBankedCoins = parseInt(localStorage.getItem('cosmicCoins')) || 0;
        totalBankedCoins += currentSessionCoins;
        localStorage.setItem('cosmicCoins', totalBankedCoins);

        let totalBankedDiamonds = parseInt(localStorage.getItem('cosmicDiamonds')) || 0;
        totalBankedDiamonds += currentSessionDiamonds;
        localStorage.setItem('cosmicDiamonds', totalBankedDiamonds);

        // Update the Home Screen UI (assuming you have updateHomeVault() set up)
        if (typeof updateHomeVault === "function") updateHomeVault();

    let colorStr = sector === 2 ? "var(--primary)" :
        sector === 3 ? "var(--shield)" :
            sector === 4 ? "var(--accent)" :
                sector === 5 ? "#9d00ff" : "#ff003c";

    entities.textVfx.push(new TextVfx(canvas.width / 2, canvas.height / 2, `WARPING TO SECTOR ${nextSector}`, colorStr, clampFontSize(2, 6, 4), true));

    entities.enemies = [];
    entities.enemyBullets = [];

    sectorVal.innerText = `SECTOR ${sector}`;

    if (sector === 1) { document.documentElement.style.setProperty('--grid-color', 'rgba(0, 229, 255, 0.03)'); sectorVal.style.color = "var(--secondary)"; }
    else if (sector === 2) { document.documentElement.style.setProperty('--grid-color', 'rgba(255, 0, 127, 0.04)'); sectorVal.style.color = "var(--primary)"; }
    else if (sector === 3) { document.documentElement.style.setProperty('--grid-color', 'rgba(0, 255, 102, 0.04)'); sectorVal.style.color = "var(--shield)"; }
    else if (sector === 4) { document.documentElement.style.setProperty('--grid-color', 'rgba(255, 215, 0, 0.04)'); sectorVal.style.color = "var(--accent)"; }
    else if (sector === 5) { document.documentElement.style.setProperty('--grid-color', 'rgba(157, 0, 255, 0.04)'); sectorVal.style.color = "#9d00ff"; }
    else { document.documentElement.style.setProperty('--grid-color', 'rgba(255, 0, 60, 0.05)'); sectorVal.style.color = "#ff003c"; }
}

function clampFontSize(min, vw, max) {
    return `clamp(${min}rem, ${vw}vw, ${max}rem)`;
}

function addScore(basePoints) {
    let multiplier = 1;
    if (comboCount >= 8) multiplier = 8;
    else if (comboCount >= 5) multiplier = 4;
    else if (comboCount >= 2) multiplier = 2;

    score += basePoints * multiplier;
    localStorage.setItem('cosmicScore', score);
    updateHUD();
}

function createExplosion(x, y, isBig = false, isBoss = false) {
    const colors = isBoss ? ['#ff003c', '#9d00ff', '#ffffff'] : (isBig ? ['#ff007f', '#ffaa00', '#ffffff'] : ['#00e5ff', '#ffffff']);
    let count = isBoss ? 100 : (isBig ? 60 : 18);
    for (let i = 0; i < count; i++) {
        entities.particles.push(new Particle(x, y, colors[Math.floor(Math.random() * colors.length)], Math.random() * 5 + 2, (Math.random() - 0.5) * 18, (Math.random() - 0.5) * 18));
    }
    entities.shockwaves.push(new Shockwave(x, y, isBoss ? 350 : (isBig ? 250 : 80), isBoss ? 'rgba(255,0,60,' : 'rgba(0, 229, 255,'));
}

function updateHUD() {
    scoreVal.innerText = score.toString().padStart(6, '0');
    integrityVal.innerText = `INTEGRITY ${Math.max(0, health)}%`;
    integrityVal.style.color = health <= 30 ? '#ff0000' : 'var(--primary)';



    let percentage = Math.min(100, (sectorTimer / BOSS_SPAWN_TIME) * 100);
    progressBarInner.style.width = `${percentage}%`;

    let activeBoss = entities.enemies.find(e => e.isBoss);
    if (activeBoss || levelTransitionTimer > 0) {
        progressContainer.style.opacity = 0;
    } else {
        progressContainer.style.opacity = 1;
        if (percentage >= 100) {
            progressLabel.innerText = "CRITICAL TARGET APPROACHING";
            progressLabel.style.color = "var(--primary)";
        } else {
            progressLabel.innerText = `SECTOR ${sector} PROGRESS`;
            progressLabel.style.color = "#fff";
        }
    }
}

function init() {

    health = 100; comboCount = 0; comboTimer = 0;
    
    currentSessionCoins = 0; //
    // Clean up Game Over UI state
uiLayer.classList.remove('premium-overlay-dark');
canvas.style.display = "block";
canvas.style.opacity = "1";

document.getElementById("game-hud").style.display = "flex";
let backBtn = document.getElementById('back-btn');
if (backBtn) backBtn.style.display = 'none';
    startBackgroundMusic();
    player = new Player();
    Object.keys(entities).forEach(k => entities[k] = []);

    sector = parseInt(localStorage.getItem('cosmicSector')) || 1;
    score = sector === 1 ? 0 : (parseInt(localStorage.getItem('cosmicScore')) || 0);
    localStorage.setItem('cosmicScore', score);

    health = 100; comboCount = 0; comboTimer = 0;
    sectorTimer = 0; 
    bossSpawned = false; 
    levelTransitionTimer = 0;

    Object.keys(powerups).forEach(k => powerups[k] = 0);

    spawnInterval = Math.max(600, 1600 - (sector * 200));
    globalTimeDilation = 1.0;

    sectorVal.innerText = `SECTOR ${sector}`;
    if (sector === 1) { document.documentElement.style.setProperty('--grid-color', 'rgba(0, 229, 255, 0.03)'); sectorVal.style.color = "var(--secondary)"; }
    else if (sector === 2) { document.documentElement.style.setProperty('--grid-color', 'rgba(255, 0, 127, 0.04)'); sectorVal.style.color = "var(--primary)"; }
    else if (sector === 3) { document.documentElement.style.setProperty('--grid-color', 'rgba(0, 255, 102, 0.04)'); sectorVal.style.color = "var(--shield)"; }
    else if (sector === 4) { document.documentElement.style.setProperty('--grid-color', 'rgba(255, 215, 0, 0.04)'); sectorVal.style.color = "var(--accent)"; }
    else if (sector === 5) { document.documentElement.style.setProperty('--grid-color', 'rgba(157, 0, 255, 0.04)'); sectorVal.style.color = "#9d00ff"; }
    else { document.documentElement.style.setProperty('--grid-color', 'rgba(255, 0, 60, 0.05)'); sectorVal.style.color = "#ff003c"; }

    for (let i = 0; i < 120; i++) entities.stars.push(new Star());
    for (let i = 0; i < 4; i++) entities.nebulae.push(new NebulaCloud());

    updateHUD();
    bossHud.style.opacity = 0;
    progressContainer.style.opacity = 1;

    state = 'PLAYING';
    uiLayer.classList.add('hidden');
    adWrapper.classList.add('hidden');
    lastTime = performance.now();
    requestAnimationFrame(coreLoop);
}

function coreLoop(time) {
    if (state !== 'PLAYING') return;
    requestAnimationFrame(coreLoop);

    let dt = (time - lastTime) / 1000;
    if (dt > 0.1) dt = 0.1;
    lastTime = time;

    ctx.save();
    if (screenShake > 0) {
        let sMod = (screenShake / 0.35) * 12;
        ctx.translate((Math.random() - 0.5) * sMod, (Math.random() - 0.5) * sMod);
        screenShake -= dt;
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (levelTransitionTimer > 0) {
        levelTransitionTimer -= dt;
        globalTimeDilation = 10.0;
        modifierVal.innerText = "SYSTEM: WARP DRIVE ACTIVE";
    } else {
        globalTimeDilation = 1.0;
        let statusText = "SYSTEM: NOMINAL";
        if (powerups.shield > 0) { powerups.shield -= dt; statusText = "MATRIX: SHIELD ACTIVE"; }
        if (powerups.overdrive > 0) { powerups.overdrive -= dt; statusText = "WEAPONS: OVERDRIVE"; }
        if (powerups.chronos > 0) { powerups.chronos -= dt; globalTimeDilation = 0.35; statusText = "TIME: COGNITIVE DELAY"; }
        modifierVal.innerText = statusText;
    }

    entities.nebulae.forEach(n => { n.update(dt); n.draw(); });
    entities.stars.forEach(s => { s.update(dt); s.draw(); });

    if (comboTimer > 0) {
        comboTimer -= dt;
        if (comboTimer <= 0) { comboCount = 0; updateHUD(); }
    }

    player.update(dt);
    player.draw();

    if (levelTransitionTimer <= 0) {
        let activeBoss = entities.enemies.find(e => e.isBoss);
        if (activeBoss) {
            bossHud.style.opacity = 1;
            let bTitle = "EXOGENOUS UNIT";
            if (activeBoss.bossType === 1) bTitle = "COMMANDER DETECTED";
            else if (activeBoss.bossType === 2) bTitle = "DREADNOUGHT DETECTED";
            else if (activeBoss.bossType === 3) bTitle = "STELLAR LEVIATHAN DETECTED";
            else if (activeBoss.bossType === 4) bTitle = "VOID ANNIHILATOR DETECTED";
            else if (activeBoss.bossType >= 5) bTitle = "APEX SOVEREIGN DETECTED";
            document.getElementById('boss-title').innerText = bTitle;

            bossBarInner.style.width = `${(activeBoss.hp / activeBoss.maxHp) * 100}%`;
            progressContainer.style.opacity = 0;
        } else {
            bossHud.style.opacity = 0;
            progressContainer.style.opacity = 1;

            sectorTimer += dt;
            updateHUD(); 

            if (sectorTimer >= BOSS_SPAWN_TIME && !bossSpawned) {
                let bType = Math.min(sector, 5);
                entities.enemies.push(new Enemy(true, bType));
                bossSpawned = true;

                let warningMsg = "WARNING: UNKNOWN ENTITY";
                let wColor = "var(--primary)";

                if (bType === 1) { warningMsg = "WARNING: SECTOR 1 COMMANDER"; wColor = "var(--primary)"; }
                else if (bType === 2) { warningMsg = "CRITICAL: SECTOR 2 DREADNOUGHT"; wColor = "var(--accent)"; }
                else if (bType === 3) { warningMsg = "CRITICAL: SECTOR 3 LEVIATHAN"; wColor = "var(--shield)"; }
                else if (bType === 4) { warningMsg = "FATAL: SECTOR 4 ANNIHILATOR"; wColor = "#9d00ff"; }
                else if (bType >= 5) { warningMsg = "APEX: SECTOR 5 SOVEREIGN"; wColor = "#ff003c"; }

                entities.textVfx.push(new TextVfx(canvas.width / 2, 250, warningMsg, wColor, "18px"));
            } else if (!bossSpawned) {
                timeSinceSpawn += dt * 1000;
                if (timeSinceSpawn > spawnInterval) {
                    let activeHunters = entities.enemies.filter(e => e.isHunter).length;
                    let maxHunters = (sector === 3 || sector === 4) ? 1 : (2 + Math.floor(sector / 2));
                    let maxTotalEnemies = sector === 4 ? 2 : (3 + (sector * 2));

                    if (entities.enemies.length < maxTotalEnemies) {
                        if (sector >= 3 && Math.random() < (0.15 + sector * 0.05) && activeHunters < maxHunters) {
                            entities.enemies.push(new Enemy(false, 0, true));
                        } else {
                            entities.enemies.push(new Enemy(false));
                        }
                    }
                    timeSinceSpawn = 0;
                    spawnInterval = Math.max(600, 1600 - (sector * 200));
                }
            }
        }
    }

    processEntities(entities.bullets, dt, b => b.y < -30);

    processEntities(entities.enemyBullets, dt, eb => {
        if (circleCollides(eb.x, eb.y, eb.radius, player.x, player.y, 16)) {
            triggerDamage(10 + (sector * 2)); createExplosion(eb.x, eb.y); return true;
        }
        return eb.y > canvas.height + 30 || eb.x < -30 || eb.x > canvas.width + 30;
    });

    processEntities(entities.enemies, dt, e => {
        let destroyed = false;
        entities.bullets = entities.bullets.filter(b => {
            if (!destroyed && circleCollides(e.x, e.y, e.size / 2, b.x, b.y, b.radius)) {
                e.hp -= (powerups.overdrive > 0 ? 8 : 12);
                SFX.enemyHit();
                createExplosion(b.x, b.y, false);
                if (e.hp <= 0) {
                    if (e.isBoss) SFX.bossDead();
                    else SFX.enemyDead();
                    destroyed = true;
                    comboCount++; comboTimer = 2.5;
                    let pts = e.isBoss ? (e.bossType * 2500) : (150 * sector);
                    addScore(pts);
                    currentSessionCoins++;
                    entities.textVfx.push(new TextVfx(e.x, e.y, `+${pts}`, e.isBoss ? "var(--primary)" : "var(--secondary)"));

                    if (e.isBoss || Math.random() < 0.15) entities.drops.push(new DropItem(e.x, e.y));

                    if (e.isBoss) {
                        SFX.bossHit();
                        triggerWarpSequence(sector + 1);
                    }
                }
                return false;
            }
            return true;
        });

        if (!destroyed && circleCollides(e.x, e.y, e.size / 3, player.x, player.y, 20)) {
            triggerDamage(e.isBoss ? 60 : 30);
            createExplosion(e.x, e.y, e.isBoss, e.isBoss);
            destroyed = true;
        }

        if (destroyed && e.hp <= 0) createExplosion(e.x, e.y, e.isBoss, e.isBoss);
        return destroyed || e.y > canvas.height + 60;
    });

    processEntities(entities.drops, dt, d => {
        if (circleCollides(d.x, d.y, d.size, player.x, player.y, 22)) {
            powerups[d.config.type] = 6.0;
            entities.textVfx.push(new TextVfx(player.x, player.y - 45, d.config.type.toUpperCase(), d.config.color, "16px"));
            return true;
        }
        return d.y > canvas.height;
    });

    processEntities(entities.particles, dt, p => p.life <= 0);
    processEntities(entities.shockwaves, dt, s => s.alpha <= 0);
    processEntities(entities.textVfx, dt, t => t.life <= 0);

    ctx.restore();
}

function processEntities(array, dt, expireCheck) {
    for (let i = array.length - 1; i >= 0; i--) {
        array[i].update(dt); array[i].draw();
        if (expireCheck(array[i])) array.splice(i, 1);
    }
}

function circleCollides(x1, y1, r1, x2, y2, r2) {
    return Math.hypot(x1 - x2, y1 - y2) < (r1 + r2);
}

window.AudioConfig = JSON.parse(localStorage.getItem("audioConfig")) || {
    musicEnabled: true,
    sfxEnabled: true,
    musicVolume: 0.3,
    sfxVolume: 1.0
};

const AudioConfig = window.AudioConfig;

// ==========================================
// NEW GAME OVER & CONTINUE LOGIC
// ==========================================

function processGameOver() {
    SFX.playerDead();
    stopBackgroundMusic();
    
    // Set a new state so the coreLoop pauses but doesn't fully reset
    state = 'GAMEOVER_PROMPT'; 
    createExplosion(player.x, player.y, true, true);

    // Fade the gameplay away temporarily
    canvas.style.transition = "opacity 0.8s ease";
    canvas.style.opacity = "0";

    // Wait for the explosion animation, then ask to continue
    setTimeout(() => {
        promptContinue();
    }, 1500);
}

function promptContinue() {
    let modalParent = document.getElementById('game-over-modal');

    // Create the modal container if it doesn't exist yet
    if (!modalParent) {
        modalParent = document.createElement('div');
        modalParent.id = 'game-over-modal';
        modalParent.className = 'premium-overlay-dark';
        modalParent.style.position = 'absolute';
        modalParent.style.inset = '0';
        modalParent.style.display = 'flex';
        modalParent.style.justifyContent = 'center';
        modalParent.style.alignItems = 'center';
        modalParent.style.zIndex = '9999';
        modalParent.style.background = 'rgba(4, 5, 10, 0.85)';
        modalParent.style.backdropFilter = 'blur(10px)';
        document.body.appendChild(modalParent);
    }

    // 1. Get current diamond count
    let bankedDiamonds = parseInt(localStorage.getItem('cosmicDiamonds')) || 0;
    let canAfford = bankedDiamonds >= 3;

    // 2. Insert the Premium Neon-Chrono "Continue?" layout matching your screenshot aesthetic
    modalParent.innerHTML = `
        <div class="modal-content" style="
            text-align: center; 
            display: flex; 
            flex-direction: column; 
            gap: 16px; 
            width: 330px; 
            background: linear-gradient(180deg, #0b111e 0%, #05070c 100%); 
            padding: 24px; 
            border-radius: 12px; 
            border: 2px solid #00e5ff; 
            box-shadow: 0 0 30px rgba(0, 229, 255, 0.25), inset 0 0 15px rgba(0, 229, 255, 0.05);
            font-family: 'Orbitron', sans-serif;
            box-sizing: border-box;
        ">
            <div style="display: flex; flex-direction: column; gap: 4px;">
                <h1 id="modal-title" style="margin: 0; color: #ff3344; font-size: 1.5rem; font-weight: 900; letter-spacing: 2px; text-shadow: 0 0 10px rgba(255, 51, 68, 0.4);">CRITICAL DAMAGE</h1>
                <div style="font-size: 0.75rem; color: #00e5ff; font-weight: bold; letter-spacing: 3px; text-transform: uppercase;">SECTOR ${sector} // PROTOCOL FAILED</div>
            </div>

            <div style="width: 100%; height: 1px; background: linear-gradient(90deg, transparent, rgba(0, 229, 255, 0.4), transparent);"></div>
            
            <div style="
                margin: 6px 0; 
                padding: 14px; 
                background: rgba(0, 0, 0, 0.5); 
                border-radius: 8px; 
                border: 1px solid rgba(0, 229, 255, 0.15);
                box-shadow: inset 0 0 10px rgba(0, 0, 0, 0.8);
            ">
                <span style="color: #6a7b95; font-size: 0.7rem; font-weight: bold; text-transform: uppercase; letter-spacing: 1.5px; display: block; margin-bottom: 4px;">SECURE VAULT BALANCE</span>
                <span style="font-size: 1.8rem; color: #ffffff; font-weight: 800; letter-spacing: 1px; text-shadow: 0 0 12px rgba(255, 255, 255, 0.2);">💎 ${bankedDiamonds}</span>
            </div>
            
            <div class="ignition-dock" style="display: flex; flex-direction: column; align-items: center; gap: 12px; width: 100%;">
                ${canAfford 
                    ? `<button id="modal-continue-btn" class="btn-deploy" style="
                        width: 100%;
                        background: linear-gradient(180deg, #00f0ff 0%, #00bfff 100%); 
                        color: #000000; 
                        font-weight: 900; 
                        font-size: 0.9rem;
                        letter-spacing: 1.5px;
                        border: none; 
                        padding: 14px;
                        border-radius: 6px;
                        cursor: pointer;
                        box-shadow: 0 4px 15px rgba(0, 229, 255, 0.4);
                        text-transform: uppercase;
                        transition: all 0.2s ease;
                       ">RESTORE HULL (-3 💎)</button>`
                    : `<button id="modal-ad-btn" class="btn-deploy" style="
                        width: 100%;
                        background: linear-gradient(180deg, #ff007f 0%, #9d00ff 100%); 
                        color: #ffffff; 
                        font-weight: 900; 
                        font-size: 0.85rem;
                        letter-spacing: 1px;
                        border: none; 
                        padding: 14px;
                        border-radius: 6px;
                        cursor: pointer;
                        box-shadow: 0 4px 15px rgba(255, 0, 127, 0.3);
                        text-transform: uppercase;
                        transition: all 0.2s ease;
                       ">EMERGENCY REPAIR (🎥 AD)</button>`
                }
                
                <button id="modal-decline-btn" class="btn-deploy btn-back" style="
                    width: 100%; 
                    background: transparent; 
                    border: 1px solid rgba(255, 51, 68, 0.5); 
                    color: #ff3344;
                    font-size: 0.8rem;
                    font-weight: bold;
                    letter-spacing: 1.5px;
                    padding: 12px;
                    border-radius: 6px;
                    cursor: pointer;
                    text-transform: uppercase;
                    transition: all 0.2s ease;
                ">ABORT MISSION</button>
            </div>
        </div>
    `;

    // 3. Bind interactive actions based on your diamond budget criteria
    if (canAfford) {
        document.getElementById('modal-continue-btn').onclick = () => {
            bankedDiamonds -= 3;
            localStorage.setItem('cosmicDiamonds', bankedDiamonds);
            
            if (typeof updateHomeVault === "function") updateHomeVault();
            
            modalParent.style.display = 'none';
            resumeGame();
        };
    } else {
        // Rewarded Ad UI Simulator System
        document.getElementById('modal-ad-btn').onclick = (e) => {
            let btn = e.target;
            
            btn.disabled = true;
            btn.style.background = "#141923";
            btn.style.border = "1px solid rgba(255,255,255,0.1)";
            btn.style.color = "#6a7b95";
            btn.style.boxShadow = "none";
            btn.innerText = "📡 INCOMING TRANSMISSION... ⏳";
            
            setTimeout(() => {
                btn.innerText = "✅ REPAIRS AUTHORIZED!";
                btn.style.background = "#00ff66";
                btn.style.color = "#000000";
                btn.style.boxShadow = "0 0 15px rgba(0, 255, 102, 0.4)";
                
                setTimeout(() => {
                    modalParent.style.display = 'none';
                    resumeGame();
                }, 900);
            }, 2500);
        };
    }
    
    // Always map the escape routing
    document.getElementById('modal-decline-btn').onclick = () => {
        showFinalGameOver();
    };
    
    modalParent.style.display = 'flex';
}

function resumeGame() {
    // 1. Restore player health and position
    health = 100;
    player.x = canvas.width / 2;
    player.y = canvas.height - 41;
    
    // 2. Clear out enemy bullets and give a brief shield so the player 
    // doesn't instantly die the exact moment they respawn.
    entities.enemyBullets = [];
    powerups.shield = 3.0; 

    // 3. Bring the canvas back
    canvas.style.display = "block";
    canvas.style.opacity = "1";
    
    // 4. Update UI and restart music
    updateHUD();
    startBackgroundMusic();
    
    // 5. Resume the game loop
    state = 'PLAYING';
    
    // Critical: Reset lastTime so the engine doesn't calculate a massive time jump
    lastTime = performance.now(); 
    requestAnimationFrame(coreLoop);
}

function showFinalGameOver() {
    let modalParent = document.getElementById('game-over-modal');
    
    // Completely hide gameplay
    canvas.style.display = "none";
    document.getElementById("game-hud").style.display = "none";

    // Show ads if applicable
    if (typeof adWrapper !== 'undefined' && adWrapper) {
        adWrapper.classList.remove('hidden');
    }

    // --- COIN & DIAMOND BANKING LOGIC ---
    let totalBankedCoins = parseInt(localStorage.getItem('cosmicCoins')) || 0;
    totalBankedCoins += currentSessionCoins;
    localStorage.setItem('cosmicCoins', totalBankedCoins);

    let totalBankedDiamonds = parseInt(localStorage.getItem('cosmicDiamonds')) || 0;
    totalBankedDiamonds += currentSessionDiamonds;
    localStorage.setItem('cosmicDiamonds', totalBankedDiamonds);

    // Update the Home Screen UI
    if (typeof updateHomeVault === "function") updateHomeVault();

    // Insert your original Final Game Over layout
    modalParent.innerHTML = `
        <div class="modal-content" style="text-align: center; display: flex; flex-direction: column; gap: 15px; width: 320px;">
            <h1 id="modal-title" style="margin: 0; color: #ff3344; letter-spacing: 2px;">SYSTEM FAILURE</h1>
            <h2 id="modal-subtitle" style="margin: 0; font-weight: normal; font-size: 0.95rem; opacity: 0.8;">SECTOR ${sector} REACHED | SCORE: ${score.toString().padStart(6, '0')}</h2>
            
            <div style="background: rgba(15, 15, 25, 0.85); border: 1px solid rgba(255, 255, 255, 0.15); border-radius: 8px; padding: 15px; margin-top: 10px; display: flex; flex-direction: column; gap: 12px;">
                <span style="color: #aaa; font-size: 0.85rem; text-transform: uppercase; letter-spacing: 1px;">Resources Secured</span>
                
                <div style="display: flex; justify-content: space-around; align-items: center;">
                    <div style="display: flex; flex-direction: column; align-items: center;">
                        <span style="font-size: 1.4rem; color: #ffd700; font-weight: bold; text-shadow: 0 0 10px rgba(255,215,0,0.3);">🪙 +${currentSessionCoins}</span>
                        <span style="font-size: 0.75rem; color: #777; margin-top: 2px;">Vault: ${totalBankedCoins >= 1000 ? (totalBankedCoins/1000).toFixed(1) + 'k' : totalBankedCoins}</span>
                    </div>
                    
                    <div style="width: 1px; height: 35px; background: rgba(255,255,255,0.1);"></div>
                    
                    <div style="display: flex; flex-direction: column; align-items: center;">
                        <span style="font-size: 1.4rem; color: #00f0ff; font-weight: bold; text-shadow: 0 0 10px rgba(0,240,255,0.3);">💎 +${currentSessionDiamonds}</span>
                        <span style="font-size: 0.75rem; color: #777; margin-top: 2px;">Vault: ${totalBankedDiamonds >= 1000 ? (totalBankedDiamonds/1000).toFixed(1) + 'k' : totalBankedDiamonds}</span>
                    </div>
                </div>
            </div>
            
            <div class="ignition-dock" style="display: flex; flex-direction: column; align-items: center; gap: 15px; margin-top: 20px;">
                <button id="modal-retry-btn" class="btn-deploy">RETRY MISSION</button>
                <button id="modal-back-btn" class="btn-deploy btn-back">RETURN TO COMMAND</button>
            </div>
        </div>
    `;

    // Bind original click events
    document.getElementById('modal-retry-btn').onclick = () => {
        modalParent.style.display = 'none';
        init(); 
    };
    
    document.getElementById('modal-back-btn').onclick = () => {
        location.reload(); 
    };
}

let isDragging = false;
let dragOffsetX = 0;
let dragOffsetY = 0;

function isPointerOnPlayer(px, py) {
    if (!player) return false;
    const hitRadius = player.size;
    return Math.hypot(px - player.x, py - player.y) <= hitRadius;
}

function startDrag(clientX, clientY) {
    if (state === 'PLAYING' && player && levelTransitionTimer <= 1.5) {
        if (isPointerOnPlayer(clientX, clientY)) {
            isDragging = true;
            dragOffsetX = player.x - clientX;
            dragOffsetY = player.y - clientY;
        }
    }
}

function moveDrag(clientX, clientY) {
    if (state === 'PLAYING' && player && isDragging && levelTransitionTimer <= 1.5) {
        let newX = clientX + dragOffsetX;
        let newY = clientY + dragOffsetY;

        player.x = Math.max(player.size / 2, Math.min(canvas.width - player.size / 2, newX));
        player.y = Math.max(player.size / 2 + 85, Math.min(canvas.height - player.size / 2, newY));
    }
}

function endDrag() {
    isDragging = false;
}

window.addEventListener('mousedown', e => startDrag(e.clientX, e.clientY));
window.addEventListener('mousemove', e => moveDrag(e.clientX, e.clientY));
window.addEventListener('mouseup', endDrag);

window.addEventListener('touchstart', e => {
    if (state === 'PLAYING') startDrag(e.touches[0].clientX, e.touches[0].clientY);
}, { passive: false });

window.addEventListener('touchmove', e => {
    if (state === 'PLAYING') {
        if (isDragging) e.preventDefault(); 
        moveDrag(e.touches[0].clientX, e.touches[0].clientY);
    }
}, { passive: false });

window.addEventListener('touchend', endDrag);
window.addEventListener('touchcancel', endDrag);

startBtn.addEventListener('click', init);

for (let i = 0; i < 60; i++) entities.stars.push(new Star());
entities.stars.forEach(s => s.draw());

// =========================
// BACKGROUND MUSIC
// =========================
let bgMusic = new Audio('https://cdn.pixabay.com/download/audio/2022/03/15/audio_c8c8a73467.mp3');
bgMusic.loop = true;
bgMusic.volume = AudioConfig.musicVolume;
bgMusic.muted = !AudioConfig.musicEnabled;
bgMusic.preload = 'auto';

function startBackgroundMusic() {
    if (!AudioConfig.musicEnabled) {
        bgMusic.pause();
        return;
    }

    bgMusic.volume = AudioConfig.musicVolume;
    bgMusic.muted = false;

    if (bgMusic.paused) {
        bgMusic.currentTime = 0;
        bgMusic.play().catch(err => {
            console.warn(err);
        });
    }
}



function stopBackgroundMusic() {
    bgMusic.pause();
    bgMusic.currentTime = 0;
}

// ==========================================
// PAUSE MENU LOGIC
// ==========================================

function togglePause() {
    // Only allow pausing if the game is actively playing
    if (state !== 'PLAYING') return; 
    
    // Pause the game loop
    state = 'PAUSED';
    
    let modalParent = document.getElementById('pause-modal');

    // Create the pause modal container if it doesn't exist
    if (!modalParent) {
        modalParent = document.createElement('div');
        modalParent.id = 'pause-modal';
        modalParent.className = 'premium-overlay-dark';
        modalParent.style.position = 'absolute';
        modalParent.style.inset = '0';
        modalParent.style.display = 'flex';
        modalParent.style.justifyContent = 'center';
        modalParent.style.alignItems = 'center';
        modalParent.style.zIndex = '9999';
        modalParent.style.background = 'rgba(4, 5, 10, 0.85)';
        modalParent.style.backdropFilter = 'blur(10px)';
        document.body.appendChild(modalParent);
    }

    // Insert the Premium Pause UI
    modalParent.innerHTML = `
        <div class="modal-content" style="
            text-align: center; 
            display: flex; 
            flex-direction: column; 
            gap: 16px; 
            width: 330px; 
            background: linear-gradient(180deg, #0b111e 0%, #05070c 100%); 
            padding: 24px; 
            border-radius: 12px; 
            border: 2px solid #00e5ff; 
            box-shadow: 0 0 30px rgba(0, 229, 255, 0.25), inset 0 0 15px rgba(0, 229, 255, 0.05);
            font-family: 'Orbitron', sans-serif;
            box-sizing: border-box;
        ">
            <h1 style="margin: 0; color: #00e5ff; font-size: 1.5rem; font-weight: 900; letter-spacing: 2px; text-shadow: 0 0 10px rgba(0, 229, 255, 0.4);">MISSION PAUSED</h1>
            
            <!-- Divider -->
            <div style="width: 100%; height: 1px; background: linear-gradient(90deg, transparent, rgba(0, 229, 255, 0.4), transparent);"></div>
            
            <!-- Live Stats Card -->
            <div style="display: flex; flex-direction: column; gap: 10px; text-align: left; background: rgba(0, 0, 0, 0.5); padding: 15px; border-radius: 8px; border: 1px solid rgba(0, 229, 255, 0.15); box-shadow: inset 0 0 10px rgba(0,0,0,0.8);">
                <div style="display: flex; justify-content: space-between; color: #fff; border-bottom: 1px solid rgba(255,255,255,0.05); padding-bottom: 5px;">
                    <span style="color: #6a7b95; font-size: 0.8rem; font-weight: bold; text-transform: uppercase;">Current Score:</span>
                    <span style="font-weight: bold; color: #ffffff; text-shadow: 0 0 5px rgba(255,255,255,0.3);">${score.toString().padStart(6, '0')}</span>
                </div>
                <div style="display: flex; justify-content: space-between; color: #fff;">
                    <span style="color: #6a7b95; font-size: 0.8rem; font-weight: bold; text-transform: uppercase;">Session Coins:</span>
                    <span style="font-weight: bold; color: #ffd700; text-shadow: 0 0 5px rgba(255,215,0,0.3);">🪙 ${currentSessionCoins}</span>
                </div>
                <div style="display: flex; justify-content: space-between; color: #fff;">
                    <span style="color: #6a7b95; font-size: 0.8rem; font-weight: bold; text-transform: uppercase;">Session Diamonds:</span>
                    <span style="font-weight: bold; color: #00f0ff; text-shadow: 0 0 5px rgba(0,240,255,0.3);">💎 ${currentSessionDiamonds}</span>
                </div>
            </div>

            <!-- Action Buttons -->
            <div style="display: flex; flex-direction: column; gap: 12px; margin-top: 5px;">
                <button id="modal-resume-btn" style="
                    width: 100%;
                    background: linear-gradient(180deg, #00f0ff 0%, #00bfff 100%); 
                    color: #000; 
                    font-weight: 900; 
                    font-size: 0.9rem;
                    letter-spacing: 1.5px;
                    border: none; 
                    padding: 14px;
                    border-radius: 6px;
                    cursor: pointer;
                    box-shadow: 0 4px 15px rgba(0, 229, 255, 0.4);
                    text-transform: uppercase;
                    transition: all 0.2s ease;
                ">▶ RESUME MISSION</button>

                <button id="modal-settings-btn" style="
                    width: 100%;
                    background: rgba(0, 229, 255, 0.05); 
                    color: #00e5ff; 
                    border: 1px solid rgba(0, 229, 255, 0.4);
                    font-weight: bold; 
                    font-size: 0.8rem;
                    letter-spacing: 1px;
                    padding: 12px;
                    border-radius: 6px;
                    cursor: pointer;
                    text-transform: uppercase;
                ">⚙️ SYSTEM SETTINGS</button>
                
                <button id="modal-howtoplay-btn" style="
                    width: 100%;
                    background: rgba(255, 215, 0, 0.1); 
                    color: #ffd700; 
                    border: 1px solid rgba(255, 215, 0, 0.4);
                    font-weight: bold; 
                    font-size: 0.8rem;
                    letter-spacing: 1px;
                    padding: 12px;
                    border-radius: 6px;
                    cursor: pointer;
                    text-transform: uppercase;
                ">📖 HOW TO PLAY</button>
                
                <button id="modal-quit-btn" style="
                    width: 100%;
                    background: transparent; 
                    color: #ff3344; 
                    border: 1px solid rgba(255, 51, 68, 0.4);
                    font-weight: bold; 
                    font-size: 0.8rem;
                    letter-spacing: 1px;
                    padding: 12px;
                    border-radius: 6px;
                    cursor: pointer;
                    text-transform: uppercase;
                ">ABORT (MAIN MENU)</button>
            </div>
        </div>
    `;
    
    modalParent.style.display = 'flex';

    // Button Logic: Resume
    document.getElementById('modal-resume-btn').onclick = () => {
        modalParent.style.display = 'none';
        state = 'PLAYING';
        
        // Critical: Reset lastTime so the engine doesn't calculate a massive time jump while paused
        lastTime = performance.now();
        requestAnimationFrame(coreLoop);
    };

    // Button Logic: How To Play
    document.getElementById('modal-howtoplay-btn').onclick = () => {
        showHowToPlay();
    };

    // Button Logic: Abort Mission
    document.getElementById('modal-quit-btn').onclick = () => {
        modalParent.style.display = 'none';
        location.reload(); // Routes to your existing Game Over screen to bank loot
    };

    // ADD IT HERE: Button Logic: Settings
    document.getElementById('modal-settings-btn').onclick = () => {
        showSettings();
    };
}

// Bind the pause button to the togglePause function
const pauseBtn = document.getElementById('pause-btn');
if (pauseBtn) {
    pauseBtn.addEventListener('click', togglePause);
}

function showHowToPlay() {
    let htpModal = document.getElementById('how-to-play-modal');

    // Create the modal container if it doesn't exist
    if (!htpModal) {
        htpModal = document.createElement('div');
        htpModal.id = 'how-to-play-modal';
        htpModal.className = 'premium-overlay-dark';
        htpModal.style.position = 'absolute';
        htpModal.style.inset = '0';
        htpModal.style.display = 'flex';
        htpModal.style.justifyContent = 'center';
        htpModal.style.alignItems = 'center';
        // Z-index must be higher than the pause menu (which is 9999)
        htpModal.style.zIndex = '10005'; 
        htpModal.style.background = 'rgba(4, 5, 10, 0.85)';
        htpModal.style.backdropFilter = 'blur(10px)';
        document.body.appendChild(htpModal);
    }

    // Insert the Premium How To Play UI
    htpModal.innerHTML = `
        <div class="modal-content" style="
            text-align: left; 
            display: flex; 
            flex-direction: column; 
            gap: 16px; 
            width: 340px; 
            background: linear-gradient(180deg, #0b111e 0%, #05070c 100%); 
            padding: 24px; 
            border-radius: 12px; 
            border: 2px solid #ffd700; 
            box-shadow: 0 0 30px rgba(255, 215, 0, 0.25), inset 0 0 15px rgba(255, 215, 0, 0.05);
            font-family: 'Orbitron', sans-serif;
            box-sizing: border-box;
        ">
            <h1 style="margin: 0; color: #ffd700; font-size: 1.4rem; font-weight: 900; letter-spacing: 2px; text-shadow: 0 0 10px rgba(255, 215, 0, 0.4); text-align: center;">COMBAT MANUAL</h1>
            
            <div style="width: 100%; height: 1px; background: linear-gradient(90deg, transparent, rgba(255, 215, 0, 0.4), transparent);"></div>
            
            <ul style="color: #e0e0e0; font-size: 0.85rem; line-height: 1.6; padding-left: 20px; margin: 0; display: flex; flex-direction: column; gap: 10px;">
                <li><strong style="color: #00e5ff;">NAVIGATE:</strong> Drag your finger or mouse to move the ship.</li>
                <li><strong style="color: #ff3344;">COMBAT:</strong> Weapons fire automatically. Avoid enemy projectiles and hull collisions.</li>
                <li><strong style="color: #00ff66;">POWER-UPS:</strong> Collect items to boost your ship:<br>
                    <span style="font-size: 1.1rem;">🛡️</span> Shield | <span style="font-size: 1.1rem;">⚡</span> Overdrive | <span style="font-size: 1.1rem;">⏱️</span> Chronos
                </li>
                <li><strong style="color: #ffd700;">OBJECTIVE:</strong> Defeat the Sector Boss to warp to the next galaxy!</li>
            </ul>

            <button id="close-htp-btn" class="btn-deploy" style="
                margin-top: 10px;
                width: 100%;
                background: rgba(255, 255, 255, 0.1); 
                color: #fff; 
                border: 1px solid rgba(255, 255, 255, 0.3);
                font-weight: bold; 
                font-size: 0.85rem;
                letter-spacing: 1px;
                padding: 12px;
                border-radius: 6px;
                cursor: pointer;
                text-transform: uppercase;
                transition: all 0.2s ease;
            ">CLOSE DATABASE</button>
        </div>
    `;

    // Bind the close button
    document.getElementById('close-htp-btn').onclick = () => {
        htpModal.style.display = 'none';
    };

    htpModal.style.display = 'flex';
}

window.AudioConfig = {
    musicEnabled: true,
    sfxEnabled: true,
    musicVolume: 0.3,
    sfxVolume: 1.0
};


function showSettings() {
    let settingsModal = document.getElementById('settings-modal');

    // Create the modal container if it doesn't exist
    if (!settingsModal) {
        settingsModal = document.createElement('div');
        settingsModal.id = 'settings-modal';
        settingsModal.className = 'premium-overlay-dark';
        settingsModal.style.position = 'absolute';
        settingsModal.style.inset = '0';
        settingsModal.style.display = 'flex';
        settingsModal.style.justifyContent = 'center';
        settingsModal.style.alignItems = 'center';
        settingsModal.style.zIndex = '10010'; // Higher than pause menu
        settingsModal.style.background = 'rgba(4, 5, 10, 0.85)';
        settingsModal.style.backdropFilter = 'blur(10px)';
        document.body.appendChild(settingsModal);
    }

    // Inject Custom CSS for Premium Sci-Fi Sliders (Only once)
    if (!document.getElementById('sci-fi-slider-styles')) {
        const style = document.createElement('style');
        style.id = 'sci-fi-slider-styles';
        style.innerHTML = `
            .sci-fi-slider {
                -webkit-appearance: none; width: 100%; height: 6px; background: rgba(255, 255, 255, 0.1);
                border-radius: 5px; outline: none; border: 1px solid rgba(0, 229, 255, 0.2);
            }
            .sci-fi-slider::-webkit-slider-thumb {
                -webkit-appearance: none; appearance: none; width: 16px; height: 16px;
                border-radius: 50%; background: #00e5ff; cursor: pointer;
                box-shadow: 0 0 10px rgba(0, 229, 255, 0.8); transition: transform 0.1s;
            }
            .sci-fi-slider::-webkit-slider-thumb:hover { transform: scale(1.2); }
            .sci-fi-btn { padding: 6px 12px; border-radius: 4px; font-weight: bold; cursor: pointer; border: 1px solid transparent; }
            .btn-active { background: rgba(0, 255, 102, 0.15); color: #00ff66; border-color: rgba(0, 255, 102, 0.5); box-shadow: 0 0 10px rgba(0,255,102,0.2); }
            .btn-inactive { background: rgba(255, 51, 68, 0.1); color: #ff3344; border-color: rgba(255, 51, 68, 0.5); }
        `;
        document.head.appendChild(style);
    }

    // Build the Premium UI
    settingsModal.innerHTML = `
        <div class="modal-content" style="
            text-align: left; display: flex; flex-direction: column; gap: 16px; width: 340px; 
            background: linear-gradient(180deg, #0b111e 0%, #05070c 100%); padding: 24px; 
            border-radius: 12px; border: 2px solid #00e5ff; 
            box-shadow: 0 0 30px rgba(0, 229, 255, 0.25), inset 0 0 15px rgba(0, 229, 255, 0.05);
            font-family: 'Orbitron', sans-serif; box-sizing: border-box;
        ">
            <h1 style="margin: 0; color: #00e5ff; font-size: 1.4rem; font-weight: 900; letter-spacing: 2px; text-shadow: 0 0 10px rgba(0, 229, 255, 0.4); text-align: center;">AUDIO CONFIG</h1>
            <div style="width: 100%; height: 1px; background: linear-gradient(90deg, transparent, rgba(0, 229, 255, 0.4), transparent);"></div>
            
            <div style="background: rgba(0,0,0,0.4); padding: 12px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.05);">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
                    <span style="color: #e0e0e0; font-size: 0.85rem; font-weight: bold; letter-spacing: 1px;">BACKGROUND MUSIC</span>
                    <button id="toggle-music-btn" class="sci-fi-btn ${AudioConfig.musicEnabled ? 'btn-active' : 'btn-inactive'}">
                        ${AudioConfig.musicEnabled ? 'ENABLED' : 'MUTED'}
                    </button>
                </div>
                <div style="display: flex; align-items: center; gap: 10px;">
                    <span style="font-size: 0.8rem; color: #6a7b95;">MIN</span>
                    <input type="range" id="music-slider" class="sci-fi-slider" min="0" max="1" step="0.05" value="${AudioConfig.musicVolume}">
                    <span style="font-size: 0.8rem; color: #6a7b95;">MAX</span>
                </div>
            </div>

            <div style="background: rgba(0,0,0,0.4); padding: 12px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.05);">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
                    <span style="color: #e0e0e0; font-size: 0.85rem; font-weight: bold; letter-spacing: 1px;">WEAPONS & EFFECTS</span>
                    <button id="toggle-sfx-btn" class="sci-fi-btn ${AudioConfig.sfxEnabled ? 'btn-active' : 'btn-inactive'}">
                        ${AudioConfig.sfxEnabled ? 'ENABLED' : 'MUTED'}
                    </button>
                </div>
                <div style="display: flex; align-items: center; gap: 10px;">
                    <span style="font-size: 0.8rem; color: #6a7b95;">MIN</span>
                    <input type="range" id="sfx-slider" class="sci-fi-slider" min="0" max="1" step="0.05" value="${AudioConfig.sfxVolume}">
                    <span style="font-size: 0.8rem; color: #6a7b95;">MAX</span>
                </div>
            </div>

            <button id="close-settings-btn" class="btn-deploy" style="
                margin-top: 5px; width: 100%; background: rgba(255, 255, 255, 0.1); color: #fff; 
                border: 1px solid rgba(255, 255, 255, 0.3); font-weight: bold; font-size: 0.85rem;
                letter-spacing: 1px; padding: 12px; border-radius: 6px; cursor: pointer;
            ">APPLY & CLOSE</button>
        </div>
    `;

    settingsModal.style.display = 'flex';

    // --- LOGIC BINDINGS ---

    const musicBtn = document.getElementById('toggle-music-btn');
    const sfxBtn = document.getElementById('toggle-sfx-btn');
    const musicSlider = document.getElementById('music-slider');
    const sfxSlider = document.getElementById('sfx-slider');

    // Music Toggle (Safe Check)
    if (musicBtn) {
        musicBtn.onclick = () => {
            AudioConfig.musicEnabled = !AudioConfig.musicEnabled;
            if (AudioConfig.musicEnabled) {
                musicBtn.className = 'sci-fi-btn btn-active';
                musicBtn.innerText = 'ENABLED';
                if (typeof bgMusic !== 'undefined') bgMusic.muted = false;
            } else {
                musicBtn.className = 'sci-fi-btn btn-inactive';
                musicBtn.innerText = 'MUTED';
                if (typeof bgMusic !== 'undefined') bgMusic.muted = true;
            }
        };
    }

    // Music Volume Slider (Safe Check)
    if (musicSlider) {
        musicSlider.oninput = (e) => {
            AudioConfig.musicVolume = parseFloat(e.target.value);
            if (typeof bgMusic !== 'undefined' && bgMusic) {
                bgMusic.volume = AudioConfig.musicVolume;
            }
        };
    }

    // SFX Toggle (Safe Check)
    if (sfxBtn) {
        sfxBtn.onclick = () => {
            AudioConfig.sfxEnabled = !AudioConfig.sfxEnabled;
            if (AudioConfig.sfxEnabled) {
                sfxBtn.className = 'sci-fi-btn btn-active';
                sfxBtn.innerText = 'ENABLED';
            } else {
                sfxBtn.className = 'sci-fi-btn btn-inactive';
                sfxBtn.innerText = 'MUTED';
            }
        };
    }

    // SFX Volume Slider (Safe Check)
    if (sfxSlider) {
        sfxSlider.oninput = (e) => {
            AudioConfig.sfxVolume = parseFloat(e.target.value);
        };
    }

    // Close Modal (Safe Check)
    const closeBtn = document.getElementById('close-settings-btn');
    if (closeBtn) {
        closeBtn.onclick = () => {
            settingsModal.style.display = 'none';
        };
    }
}
