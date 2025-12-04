'use strict';

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// Nave
const playerShipImage = new Image();
playerShipImage.src = 'nave.png';
let playerShipImageLoaded = false;
playerShipImage.onload = () => {
    playerShipImageLoaded = true;
};
const enemyShipImage = new Image();
enemyShipImage.src = 'inimigo.png';
let enemyShipImageLoaded = false;


// Asteroides
const asteroidImages = {
    3: new Image(), // Grande
    2: new Image(), // Médio
    1: new Image()  // Pequeno
};
asteroidImages[3].src = 'meteorolarge.png';
asteroidImages[2].src = 'metoromiddle.png'; 
asteroidImages[1].src = 'meteorosmall.png';

let allAsteroidImagesLoaded = false;
let loadedCount = 0;
const totalImagesToLoad = Object.keys(asteroidImages).length + 2; 

function checkAllImagesLoaded() {
    loadedCount++;
    if (loadedCount === totalImagesToLoad) {
        allAsteroidImagesLoaded = true; 
        enemyShipImageLoaded = true;
        playerShipImageLoaded = true;
        console.log("Todos os recursos foram carregados com sucesso.");}
}

playerShipImage.onload = checkAllImagesLoaded;
enemyShipImage.onload = checkAllImagesLoaded;
asteroidImages[3].onload = checkAllImagesLoaded;
asteroidImages[2].onload = checkAllImagesLoaded;
asteroidImages[1].onload = checkAllImagesLoaded;

canvas.width = window.innerWidth;
canvas.height = window.innerHeight;

document.body.style.overflow = 'hidden';
document.documentElement.style.overflow = 'hidden';
window.scrollTo(0, 0);

function enterFullscreen() {
    if (canvas.requestFullscreen) {
    canvas.requestFullscreen();
    } else if (canvas.webkitRequestFullscreen) {
    canvas.webkitRequestFullscreen();
    } else if (canvas.msRequestFullscreen) {
    canvas.msRequestFullscreen();}
}

function exitFullscreen() {
    if (document.exitFullscreen) {
    document.exitFullscreen();
    } else if (document.webkitExitFullscreen) {
    document.webkitExitFullscreen();
    } else if (document.msExitFullscreen) {
    document.msExitFullscreen();}
}

window.addEventListener("resize", () => {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;});

function resizeCanvas(){
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    canvas.style.width = window.innerWidth + 'px';
    canvas.style.height = window.innerHeight + 'px';
    ctx.setTransform(dpr,0,0,dpr,0,0);}

window.addEventListener('resize', resizeCanvas);
resizeCanvas();

const CONFIG = {
    startLives: 3,
    maxLives: 5,
    startAsteroids: 4,
    bulletSpeed: 600,       // s
    enemyBulletSpeed: 250,  // s
    bulletLife: 1.2,        // s
    maxBullets: 30,
    asteroidBaseSpeed: 40,  // s
    asteroidSpeedFactor: 1.6,// s
    friendSpawnMin: 30,     // s
    friendSpawnMax: 24,     // s
    invulAfterRespawn: 1.8,  // s
    particleLimit: 300,
    // NOVO:
    enemySpawnScoreInterval: 500 // Inimigo aparece a cada X pontos
};

function rand(min,max){ return Math.random()*(max-min)+min; }
function rint(min,max){ return Math.floor(rand(min,max+1)); }
function clamp(v,a,b){ return Math.max(a,Math.min(b,v)); }
function dist2(a,b){ const dx=a.x-b.x; const dy=a.y-b.y; return dx*dx+dy*dy; }

function wrap(obj){
if(obj.x < 0) obj.x += window.innerWidth;
if(obj.x > window.innerWidth) obj.x -= window.innerWidth;
if(obj.y < 0) obj.y += window.innerHeight;
if(obj.y > window.innerHeight) obj.y -= window.innerHeight;}

class Vec {
constructor(x=0,y=0){ this.x=x; this.y=y; }
add(v){ this.x+=v.x; this.y+=v.y; return this; }
mul(s){ this.x*=s; this.y*=s; return this; }
clone(){ return new Vec(this.x,this.y); }
len(){ return Math.hypot(this.x,this.y); }
}

let lastTime = performance.now();
let running = false;
let paused = false;
let showMenu = true; 

let score = 0;
let level = 1;
let lives = CONFIG.startLives;
let highscore = +localStorage.getItem('asteroids_high') || 0;
let nextEnemySpawnScore = CONFIG.enemySpawnScoreInterval;

let player, asteroids, bullets, particles, friends, enemies, enemyBullets;
let friendTimer = rand(CONFIG.friendSpawnMin, CONFIG.friendSpawnMax);
let friendPresent = false;

const input = { left:false, right:false, up:false, shoot:false };
window.addEventListener('keydown', e=>{
    if(e.code === 'ArrowLeft' || e.code==='KeyA') input.left = true;
    if(e.code === 'ArrowRight' || e.code==='KeyD') input.right = true;
    if(e.code === 'ArrowUp' || e.code==='KeyW') input.up = true;
    if(e.code === 'Space') { input.shoot = true; e.preventDefault(); }
    if(e.code === 'KeyP') { if(running) paused = !paused; }
    if(e.code === 'Enter') { 
        if(showMenu){
        enterFullscreen();
        initGame();
        showMenu = false;
        } else if(!running) {
        enterFullscreen();
        initGame();
        } else if(running && paused){
        paused = false;
        }
    }
});
window.addEventListener('keyup', e=>{
    if(e.code === 'ArrowLeft' || e.code==='KeyA') input.left = false;
    if(e.code === 'ArrowRight' || e.code==='KeyD') input.right = false;
    if(e.code === 'ArrowUp' || e.code==='KeyW') input.up = false;
    if(e.code === 'Space') input.shoot = false;
});

canvas.addEventListener('touchstart', ev=>{
    const t = ev.touches[0];
    const x = t.clientX;
    if(x < window.innerWidth*0.33) input.left = true;
    else if(x > window.innerWidth*0.66) input.right = true;
    else input.up = true;
}, {passive:false});
canvas.addEventListener('touchend', ev=>{
input.left = input.right = input.up = false;
}, {passive:false});


// Nave player
class Player {
    constructor(){
        this.x = window.innerWidth/2;
        this.y = window.innerHeight/2;
        this.angle = -Math.PI/2;
        this.radius = 14; 
        this.vel = new Vec(0,0);
        this.acc = 380; // aceleração
        this.drag = 0.990;
        this.shootCooldown = 0;
        this.invul = CONFIG.invulAfterRespawn;
        this.visible = true;
        
        // Dimensões da imagem da nave
        this.imageWidth = 40; 
        this.imageHeight = 40; 
    }
    respawn(){
        this.x = window.innerWidth/2;
        this.y = window.innerHeight/2;
        this.vel = new Vec(0,0);
        this.angle = -Math.PI/2;
        this.invul = CONFIG.invulAfterRespawn;
        this.visible = true;
    }
    update(dt){
        // rotação da nave
        if(input.left) this.angle -= 3.8 * dt;
        if(input.right) this.angle += 3.8 * dt;
        if(input.up){
            this.vel.x += Math.cos(this.angle) * this.acc * dt;
            this.vel.y += Math.sin(this.angle) * this.acc * dt;
            if(Math.random() < 0.6){
                const ang = this.angle + (Math.random()-0.5)*0.8;
                const sp = rand(60,240);
                particles.push(new Particle(this.x + Math.cos(this.angle)*(-this.imageHeight/2 + 5), 
                                            this.y + Math.sin(this.angle)*(-this.imageHeight/2 + 5),
                                            Math.cos(ang)*-sp + this.vel.x, Math.sin(ang)*-sp + this.vel.y,
                                            rand(0.35,0.85), ['rgba(255,200,100,0.95)','rgba(255,120,30,0.95)'][Math.random()<0.6?0:1], 2));
            }
        }
        this.vel.mul(this.drag);
        this.x += this.vel.x * dt;
        this.y += this.vel.y * dt;
        wrap(this);
        this.shootCooldown -= dt;
        if(this.invul > 0){
        this.invul -= dt;
        this.visible = Math.floor(this.invul*6) % 2 === 0;
        } else this.visible = true;}

    draw(ctx){
        if(!this.visible || !playerShipImageLoaded) return;
        
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.angle + Math.PI/2);

        ctx.drawImage(
        playerShipImage,
        -this.imageWidth / 2, 
        -this.imageHeight / 2, 
        this.imageWidth,
        this.imageHeight
        );

       
        if(input.up){
            const t = performance.now()*0.02;
            const flameLen = 12 + Math.sin(t*6)*3;
            const flameBaseY = this.imageHeight / 2 - 4; 
            
            ctx.beginPath();
            ctx.moveTo(0, flameBaseY); 
            ctx.quadraticCurveTo(-8, flameBaseY + flameLen / 2, 0, flameBaseY + flameLen);
            ctx.quadraticCurveTo(8, flameBaseY + flameLen / 2, 0, flameBaseY);
            ctx.fillStyle = 'rgba(255,140,40,0.95)';
            ctx.fill();
            
            ctx.beginPath();
            ctx.moveTo(0, flameBaseY - 2);
            ctx.quadraticCurveTo(-6, flameBaseY + flameLen * 0.4, 0, flameBaseY + flameLen * 0.7);
            ctx.quadraticCurveTo(6, flameBaseY + flameLen * 0.4, 0, flameBaseY - 2);
            ctx.fillStyle = 'rgba(255,220,120,0.95)';
            ctx.fill();}

        ctx.restore();}

    tryShoot(){
        if(this.shootCooldown <= 0 && bullets.length < CONFIG.maxBullets){
            const bx = this.x + Math.cos(this.angle) * (this.imageHeight / 2 - 5); 
            const by = this.y + Math.sin(this.angle) * (this.imageHeight / 2 - 5);
            const speed = CONFIG.bulletSpeed;
            bullets.push(new Bullet(bx,by, this.vel.x + Math.cos(this.angle)*speed, this.vel.y + Math.sin(this.angle)*speed));
            this.shootCooldown = 0.18;} // s
    }
}

class Enemy {
    constructor(){
        // Spawn
        const spawnX = player.x < window.innerWidth / 2 ? window.innerWidth - 50 : 50;
        const spawnY = player.y < window.innerHeight / 2 ? window.innerHeight - 50 : 50;
        this.x = spawnX;
        this.y = spawnY;
        this.radius = 18;
        this.vel = new Vec(0,0);
        this.speed = 80; //velocidade 
        this.shootCooldown = rand(0.5, 1.5);
        this.life = 1;
        
        this.imageWidth = 70; 
        this.imageHeight = 70; 
    }
    update(dt){
        const dx = player.x - this.x;
        const dy = player.y - this.y;
        const dist = Math.hypot(dx, dy);
        
        if (dist > 50) {
        const angle = Math.atan2(dy, dx);
        this.vel.x = Math.cos(angle) * this.speed;
        this.vel.y = Math.sin(angle) * this.speed;
        } else {
        this.vel.x = 0;
        this.vel.y = 0;
        }

        this.x += this.vel.x * dt;
        this.y += this.vel.y * dt;
        wrap(this);
        
        this.shootCooldown -= dt;
        if(this.shootCooldown <= 0){
        this.tryShoot();
        this.shootCooldown = rand(1.5, 3.0);
        }
    }
    draw(ctx){
        if(!enemyShipImageLoaded) return;
        
        ctx.save();
        ctx.translate(this.x, this.y);

        ctx.drawImage(
        enemyShipImage,
        -this.imageWidth / 2, 
        -this.imageHeight / 2, 
        this.imageWidth,
        this.imageHeight
        );
        ctx.restore();
    }
    tryShoot(){
        const dx = player.x - this.x;
        const dy = player.y - this.y;
        const angle = Math.atan2(dy, dx);
        
        const speed = CONFIG.enemyBulletSpeed;
        const vx = Math.cos(angle) * speed;
        const vy = Math.sin(angle) * speed;
        
        enemyBullets.push(new EnemyBullet(this.x, this.y, vx, vy));
    }
}

// Bala do Jogador
class Bullet {
    constructor(x,y,vx,vy){
        this.x = x; this.y = y; this.vx = vx; this.vy = vy;
        this.life = CONFIG.bulletLife;
        this.radius = 2.4;
    }
    update(dt){
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        wrap(this);
        this.life -= dt;
    }
    draw(ctx){
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI*2);
        ctx.fill();
    }
}

// Bala do Inimigo
class EnemyBullet {
    constructor(x,y,vx,vy){
        this.x = x; this.y = y; this.vx = vx; this.vy = vy;
        this.life = CONFIG.bulletLife * 1.5; // duração da bala inimiga
        this.radius = 3.5;
    }
    update(dt){
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        wrap(this);
        this.life -= dt;
    }
    draw(ctx){
        ctx.fillStyle = '#f00';
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI*2);
        ctx.fill();
    }
}

// Asteroides
class Asteroid {
    constructor(x,y,size){
        this.x = (x !== undefined)? x : rand(0, window.innerWidth);
        this.y = (y !== undefined)? y : rand(0, window.innerHeight);
        this.size = size || 3; //tamanho
        this.radius = 10 + this.size * 14; 
        const base = CONFIG.asteroidBaseSpeed * Math.pow(CONFIG.asteroidSpeedFactor, (3 - this.size));
        const ang = rand(0, Math.PI*2);
        const sp = rand(base*0.6, base*1.3);
        this.vx = Math.cos(ang)*sp;
        this.vy = Math.sin(ang)*sp;
        this.rot = rand(-0.8, 0.8);
        this.rotPhase = rand(0, Math.PI*2);
        this.angle = rand(0, Math.PI*2);

        // Dimensões dos asteroides
        if (this.size === 3) {
            this.imageWidth = 180; 
            this.imageHeight = 180; 
        } else if (this.size === 2) {
            this.imageWidth = 80; 
            this.imageHeight = 80; 
        } else { 
            this.imageWidth = 40; 
            this.imageHeight = 40; 
        }
    }
    update(dt){
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        this.angle += this.rot * dt * 0.6;
        wrap(this);}
    draw(ctx){
        if(!allAsteroidImagesLoaded) return; 

        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.angle);

        const currentAsteroidImage = asteroidImages[this.size];
        if (currentAsteroidImage) {
            ctx.drawImage(
            currentAsteroidImage,
            -this.imageWidth / 2, 
            -this.imageHeight / 2, 
            this.imageWidth,
            this.imageHeight);}
        
        ctx.restore();
    }
    split(){
        if(this.size <= 1) return [];
        const childs = [];
        const pieces = rint(2,3);
        for(let i=0;i<pieces;i++){
            const nx = this.x + rand(-6,6);
            const ny = this.y + rand(-6,6);
            const nsize = this.size - 1;
            const a = new Asteroid(nx, ny, nsize);
            a.vx += rand(-60,60);
            a.vy += rand(-60,60);
            childs.push(a);}
return childs;}}

class Particle {
    constructor(x,y,vx,vy,life,color,size=2){
        this.x = x; this.y = y; this.vx = vx; this.vy = vy; this.life = life; this.max = life;
        this.color = color || '#fff';
        this.size = size;}

    update(dt){
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        this.vx *= 0.997; this.vy *= 0.997;
        this.life -= dt;
        wrap(this);}

    draw(ctx){
        const a = Math.max(0, this.life / this.max);
        ctx.globalAlpha = a;
        ctx.fillStyle = this.color;
        ctx.fillRect(this.x - this.size/2, this.y - this.size/2, this.size, this.size);
        ctx.globalAlpha = 1;}
}

class Friend {
    constructor(){
        const side = rint(0,3);
        if(side === 0){ this.x = -20; this.y = rand(0, window.innerHeight); }
        else if(side === 1){ this.x = window.innerWidth+20; this.y = rand(0, window.innerHeight); }
        else if(side === 2){ this.x = rand(0, window.innerWidth); this.y = -20; }
        else { this.x = rand(0, window.innerWidth); this.y = window.innerHeight+20; }
        const cx = window.innerWidth/2, cy = window.innerHeight/2;
        const dx = cx - this.x, dy = cy - this.y;
        const l = Math.hypot(dx,dy) || 1;
        this.vx = (dx/l) * rand(40,80);
        this.vy = (dy/l) * rand(40,80);
        this.radius = 12;
        this.timer = rand(8,14);} // s
    
    update(dt){
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        this.timer -= dt;
        wrap(this);}

    draw(ctx){
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.beginPath();
        ctx.arc(0,0,this.radius,0,Math.PI*2);
        ctx.fillStyle = 'rgba(110,255,140,0.95)';
        ctx.fill();
        ctx.strokeStyle = '#b6ffc0';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();}
}

function initGame(){
    player = new Player();
    asteroids = [];
    bullets = [];
    particles = [];
    friends = [];
    enemies = [];
    enemyBullets = []; 
    score = 0;
    level = 1;
    lives = CONFIG.startLives;
    friendTimer = rand(CONFIG.friendSpawnMin, CONFIG.friendSpawnMax);
    friendPresent = false;
    nextEnemySpawnScore = CONFIG.enemySpawnScoreInterval; 
    spawnAsteroids(CONFIG.startAsteroids);
    running = true;
    paused = false;
    lastTime = performance.now();}

function restartGame(){
    initGame();}

function spawnAsteroids(count){
    for(let i=0;i<count;i++){
        let x,y;
        do{
            x = rand(0, window.innerWidth);
            y = rand(0, window.innerHeight);
        } while(Math.hypot(x-player.x, y-player.y) < 140);
        asteroids.push(new Asteroid(x,y,3));}
}

function circleCollide(aX, aY, aR, bX, bY, bR){
    const dx = aX - bX, dy = aY - bY;
    return dx*dx + dy*dy <= (aR + bR)*(aR + bR);}

function spawnAsteroidParticles(a){
    const count = 18 + (4 - a.size)*6;
    for(let i=0;i<count && particles.length < CONFIG.particleLimit;i++){
        const ang = rand(0, Math.PI*2);
        const sp = rand(60,260) * (1 + (3 - a.size)*0.25);
        particles.push(new Particle(a.x, a.y, Math.cos(ang)*sp + a.vx, Math.sin(ang)*sp + a.vy, rand(0.5,1.1),
                                     'rgba(255,200,160,0.95)', (a.size===1?2:1)));}
}

function spawnPlayerExplosion(){
    for(let i=0;i<36 && particles.length < CONFIG.particleLimit;i++){
        const ang = rand(0, Math.PI*2);
        const sp = rand(90,380);
        particles.push(new Particle(player.x, player.y, Math.cos(ang)*sp + player.vel.x, Math.sin(ang)*sp + player.vel.y,
                                     rand(0.6,1.2), ['#ffb3b3','#ffd8b3','#ffffff'][rint(0,2)], 3));}
}
function spawnEnemyExplosion(e){
    for(let i=0;i<24 && particles.length < CONFIG.particleLimit;i++){
        const ang = rand(0, Math.PI*2);
        const sp = rand(100,400);
        particles.push(new Particle(e.x, e.y, Math.cos(ang)*sp + e.vel.x, Math.sin(ang)*sp + e.vel.y,
                                     rand(0.5,1.0), ['#ff0000','#ffa500','#ff8c00'][rint(0,2)], 3));
    }
}

function update(dt){
    if(!running) return;
    if(paused) return;

    if(score >= nextEnemySpawnScore && enemies.length < 1){ // 1 inimigo por vez
        enemies.push(new Enemy());
        nextEnemySpawnScore += CONFIG.enemySpawnScoreInterval;}
    
    player.update(dt);
    if(input.shoot) player.tryShoot();
    for(let i = bullets.length - 1; i >= 0; i--){
        bullets[i].update(dt);
        if(bullets[i].life <= 0) bullets.splice(i,1);}
    
    for(let i = enemyBullets.length - 1; i >= 0; i--){
        enemyBullets[i].update(dt);
        if(enemyBullets[i].life <= 0) enemyBullets.splice(i,1);}

    for(let a of asteroids) a.update(dt);
    
    for(let e of enemies) e.update(dt);

    for(let i=friends.length-1;i>=0;i--){
        friends[i].update(dt);
        if(friends[i].timer <= 0) friends.splice(i,1), friendPresent = false;}

    for(let i=particles.length-1;i>=0;i--){
        particles[i].update(dt);
        if(particles[i].life <= 0) particles.splice(i,1);}

    // bala e asteoride
    for(let bi=bullets.length-1; bi>=0; bi--){
        const b = bullets[bi];
        for(let ai=asteroids.length-1; ai>=0; ai--){
            const a = asteroids[ai];
            if(circleCollide(b.x,b.y,b.radius, a.x,a.y,a.radius)){
                // hit
                spawnAsteroidParticles(a);
                score += 30 * a.size;
                const childs = a.split();
                asteroids.splice(ai,1);
                if(childs.length) asteroids.push(...childs);
                bullets.splice(bi,1);
                break;}}
    }

    // bala e inimigo
    for(let bi=bullets.length-1; bi>=0; bi--){
        const b = bullets[bi];
        for(let ei=enemies.length-1; ei>=0; ei--){
            const e = enemies[ei];
            if(circleCollide(b.x,b.y,b.radius, e.x,e.y,e.radius)){
                // hit
                e.life--;
                if(e.life <= 0){
                spawnEnemyExplosion(e);
                score += 150; // Pontuação por destruir o inimigo
                enemies.splice(ei,1);}
                bullets.splice(bi,1);
                break;}}
    }
    
    if(player.invul <= 0){
        for(let i=enemyBullets.length-1; i>=0; i--){
            const eb = enemyBullets[i];
            if(circleCollide(eb.x,eb.y,eb.radius, player.x,player.y,player.radius)){
                // hit
                spawnPlayerExplosion();
                lives--;
                if(lives <= 0){
                running = false;
                if(score > highscore){ highscore = score; localStorage.setItem('asteroids_high', highscore); }
                } else {
                player.respawn();
                }
                enemyBullets.splice(i,1);
                break;}}
    }

    if(player.invul <= 0){
        for(let ai=asteroids.length-1; ai>=0; ai--){
            const a = asteroids[ai];
            if(circleCollide(player.x,player.y,player.radius, a.x,a.y,a.radius)){
                // hit 
                spawnPlayerExplosion();
                lives--;
                if(lives <= 0){
                    // game over
                running = false;
                if(score > highscore){ highscore = score; localStorage.setItem('asteroids_high', highscore); }
                } else {
                player.respawn();
                }
                const childs = a.split();
                asteroids.splice(ai,1);
                if(childs.length) asteroids.push(...childs);
                break;}}
    }
    
    if(player.invul <= 0){
        for(let ei=enemies.length-1; ei>=0; ei--){
            const e = enemies[ei];
            if(circleCollide(player.x,player.y,player.radius, e.x,e.y,e.radius)){
                // hit
                lives--;
                if(lives <= 0){
                running = false;
                if(score > highscore){ highscore = score; localStorage.setItem('asteroids_high', highscore); }
                } else {
                player.respawn();}

                spawnEnemyExplosion(e);
                enemies.splice(ei,1);
                break;}}
    }


    for(let fi=friends.length-1; fi>=0; fi--){
        const f = friends[fi];
        if(circleCollide(player.x,player.y,player.radius, f.x,f.y,f.radius)){
            lives = Math.min(CONFIG.maxLives, lives + 1);
            for(let i=0;i<18 && particles.length < CONFIG.particleLimit;i++){
            particles.push(new Particle(f.x, f.y, rand(-180,180), rand(-180,180), rand(0.4,0.9), 'rgba(180,255,200,0.95)', 2));
            }
            friends.splice(fi,1);
            friendPresent = false;
            break;
        }
    }

    friendTimer -= dt;
    if(!friendPresent && friendTimer <= 0){
        friends.push(new Friend());
        friendPresent = true;
        friendTimer = rand(CONFIG.friendSpawnMin, CONFIG.friendSpawnMax);
    }

    if(asteroids.length === 0){
        level++;
        spawnAsteroids(CONFIG.startAsteroids + level - 1);
    }
}

function draw(){
    ctx.fillStyle = '#000';
    ctx.fillRect(0,0, window.innerWidth, window.innerHeight);

    ctx.fillStyle = '#05060b';
    for(let i=0;i<80;i++){
        const sx = (i*73) % window.innerWidth;
        const sy = (i*127) % window.innerHeight;
        ctx.fillRect(sx, sy, 1, 1);
    }

    if(!showMenu){
        for(let a of asteroids) a.draw(ctx);
        
        for(let e of enemies) e.draw(ctx);

        for(let b of bullets) b.draw(ctx);
        
        for(let eb of enemyBullets) eb.draw(ctx);

        for(let f of friends) f.draw(ctx);

        for(let p of particles) p.draw(ctx);

        player.draw(ctx);

        ctx.save();
        ctx.fillStyle = '#fff';
        ctx.font = '18px monospace';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${Math.floor(score)}`, 16, 26);
        ctx.fillText(`High: ${highscore}`, 16, 50);
        ctx.fillText(`Lives: ${lives}`, 16, 74);
        ctx.fillText(`Level: ${level}`, 16, 98);

        // comandos
        ctx.font = '14px monospace';
        ctx.textAlign = 'left';
        const cmd = '←/→ or A/D = girar   ↑ or W = thrust   Espaço = atirar   P = pause   Enter = start/restart';
        ctx.fillText(cmd, 16, window.innerHeight - 18);

        // pausa e game over
        if(paused){
            ctx.fillStyle = 'yellow';
            ctx.font = '40px monospace';
            ctx.textAlign = 'center';
            ctx.fillText('PAUSADO', window.innerWidth/2, window.innerHeight/2);
        }
        if(!running){
            ctx.fillStyle = '#fff';
            ctx.font = '42px monospace';
            ctx.textAlign = 'center';
            ctx.fillText('GAME OVER', window.innerWidth/2, window.innerHeight/2 - 20);
            ctx.font = '18px monospace';
            ctx.fillText('Pressione ENTER para reiniciar', window.innerWidth/2, window.innerHeight/2 + 20);
        }
        ctx.restore();
    } else { // MENU
        ctx.save();
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 80px "Press Start 2P"'; 
        ctx.shadowColor = 'rgba(43, 255, 0, 1)'; 
        ctx.shadowBlur = 15;
        ctx.fillText('ASTEROIDS', window.innerWidth / 2, window.innerHeight / 2 - 100);

        ctx.font = '30px "Press Start 2P"';
        ctx.shadowBlur = 10;
        ctx.fillText('By Arthur Diniz', window.innerWidth / 2, window.innerHeight / 2 - 30);

        if (Math.floor(performance.now() / 500) % 2 === 0) {
            ctx.font = '40px "Press Start 2P"';
            ctx.fillStyle = 'rgba(0, 255, 26, 1)'; 
            ctx.shadowColor = 'rgba(55, 255, 0, 1)';
            ctx.shadowBlur = 15;
            ctx.fillText('PRESS ENTER TO START', window.innerWidth / 2, window.innerHeight / 2 + 100);}
        
        ctx.restore();}}

function loop(now){
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    
    if(!showMenu && running && !paused) {
    update(dt);}
    
    draw();
    requestAnimationFrame(loop);}

requestAnimationFrame(loop);

window.addEventListener('keydown', (e)=>{
    if(e.code === 'Enter'){
        if(showMenu){ 
        enterFullscreen();
        initGame();
        showMenu = false;
        } else if(!running) { 
        enterFullscreen();
        restartGame();}}
});
document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
    exitFullscreen();
    }
});