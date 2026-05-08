const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

let gridSize = 20;
let cellSize = 20;

let snake = [];
let oldSnake = [];
let dir = {x: 1, y: 0};
let nextDir = {x: 1, y: 0};
let food = {x: 15, y: 10};

let score = 0;
let highScore = localStorage.getItem('snakeHighScore') || 0;
document.getElementById('high-score').innerText = highScore;

let lastTime = performance.now();
let accumulator = 0;
let baseTickRate = 180;
let tickRate = baseTickRate; 
let isGameOver = false;
let isPaused = false;
let gameStarted = false;
let animationFrameId;

let particles = [];

// Audio Context Setup
let audioCtx;
function initAudio() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
}

function playSound(type) {
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    
    if (type === 'eat') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(400, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(1200, audioCtx.currentTime + 0.1);
        gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.1);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.1);
    } else if (type === 'die') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(150, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(40, audioCtx.currentTime + 0.5);
        gain.gain.setValueAtTime(0.5, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.5);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.5);
    } else if (type === 'click') {
        osc.type = 'square';
        osc.frequency.setValueAtTime(600, audioCtx.currentTime);
        gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.05);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.05);
    }
}

function spawnFood() {
    let valid = false;
    while (!valid) {
        food.x = Math.floor(Math.random() * gridSize);
        food.y = Math.floor(Math.random() * gridSize);
        valid = true;
        for (let s of snake) {
            if (s.x === food.x && s.y === food.y) {
                valid = false;
                break;
            }
        }
    }
}

function spawnParticles(x, y, color) {
    for (let i=0; i<15; i++) {
        particles.push({
            x: x, y: y,
            vx: (Math.random() - 0.5) * 15,
            vy: (Math.random() - 0.5) * 15,
            life: 1,
            color: color
        });
    }
}

function initGame() {
    if (animationFrameId) cancelAnimationFrame(animationFrameId);
    
    snake = [{x: 5, y: 10}, {x: 4, y: 10}, {x: 3, y: 10}];
    oldSnake = JSON.parse(JSON.stringify(snake));
    dir = {x: 1, y: 0};
    nextDir = {x: 1, y: 0};
    score = 0;
    tickRate = baseTickRate;
    document.getElementById('score').innerText = score;
    spawnFood();
    isGameOver = false;
    isPaused = false;
    particles = [];
    lastTime = performance.now();
    accumulator = 0;
}

function update() {
    // Only update direction on grid tick to prevent self-collision via quick double turns
    if ((nextDir.x !== 0 && dir.x === 0) || (nextDir.y !== 0 && dir.y === 0)) {
        dir = nextDir;
    }
    
    oldSnake = JSON.parse(JSON.stringify(snake));
    
    let head = {x: snake[0].x + dir.x, y: snake[0].y + dir.y};
    
    if (head.x < 0 || head.x >= gridSize || head.y < 0 || head.y >= gridSize) {
        gameOver();
        return;
    }
    for (let i = 0; i < snake.length; i++) {
        if (head.x === snake[i].x && head.y === snake[i].y) {
            gameOver();
            return;
        }
    }
    
    snake.unshift(head);
    
    if (head.x === food.x && head.y === food.y) {
        playSound('eat');
        score += 10;
        tickRate = Math.max(60, baseTickRate - score * 0.5);
        document.getElementById('score').innerText = score;
        spawnParticles(food.x * cellSize + cellSize/2, food.y * cellSize + cellSize/2, '#ff3333');
        spawnFood();
    } else {
        snake.pop();
    }
}

function gameOver() {
    isGameOver = true;
    playSound('die');
    if (score > highScore) {
        highScore = score;
        localStorage.setItem('snakeHighScore', highScore);
        document.getElementById('high-score').innerText = highScore;
    }
    document.getElementById('final-score').innerText = score;
    document.getElementById('game-over-screen').classList.remove('hidden');
    document.querySelector('.game-container').classList.add('shake');
}

function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
        let p = particles[i];
        p.x += p.vx * (dt/16);
        p.y += p.vy * (dt/16);
        p.life -= (dt/1000) * 2;
        if (p.life <= 0) particles.splice(i, 1);
    }
}

function draw(progress) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Draw Food
    let foodX = food.x * cellSize + cellSize/2;
    let foodY = food.y * cellSize + cellSize/2;
    
    ctx.shadowBlur = 20;
    ctx.shadowColor = '#ff3333';
    ctx.fillStyle = '#ff0000';
    ctx.beginPath();
    ctx.arc(foodX, foodY, cellSize * 0.4, 0, Math.PI * 2);
    ctx.fill();
    
    // Food shiny spot
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.beginPath();
    ctx.arc(foodX - cellSize*0.15, foodY - cellSize*0.15, cellSize * 0.1, 0, Math.PI * 2);
    ctx.fill();
    
    // Draw Particles
    particles.forEach(p => {
        ctx.fillStyle = p.color;
        ctx.shadowBlur = 10;
        ctx.shadowColor = p.color;
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
        ctx.fill();
    });
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
    
    if (snake.length === 0) return;
    
    // Draw Snake
    let pts = [];
    for (let i = 0; i < snake.length; i++) {
        let current = snake[i];
        let old = oldSnake[i] || current;
        let renderX = old.x + (current.x - old.x) * progress;
        let renderY = old.y + (current.y - old.y) * progress;
        pts.push({x: renderX * cellSize + cellSize/2, y: renderY * cellSize + cellSize/2});
    }
    
    for (let i = pts.length - 1; i >= 0; i--) {
        let p = pts[i];
        
        ctx.shadowBlur = 10;
        ctx.shadowColor = '#FFD700';
        ctx.fillStyle = '#1a1a1a';
        ctx.strokeStyle = '#FFD700';
        ctx.lineWidth = 2;
        
        ctx.beginPath();
        let size = cellSize * 0.9;
        
        if (ctx.roundRect) {
            ctx.roundRect(p.x - size/2, p.y - size/2, size, size, 5);
        } else {
            ctx.rect(p.x - size/2, p.y - size/2, size, size); // fallback
        }
        ctx.fill();
        ctx.stroke();
        
        if (i === 0) {
            // Draw glowing eyes for head
            ctx.fillStyle = '#FFD700';
            ctx.shadowBlur = 15;
            let eyeOffsetX = dir.x === 0 ? size * 0.25 : 0;
            let eyeOffsetY = dir.y === 0 ? size * 0.25 : 0;
            
            // Adjust eye position to point forward
            let forwardX = dir.x * size * 0.25;
            let forwardY = dir.y * size * 0.25;
            
            ctx.beginPath();
            ctx.arc(p.x + eyeOffsetX + forwardX, p.y + eyeOffsetY + forwardY, size*0.15, 0, Math.PI*2);
            ctx.arc(p.x - eyeOffsetX + forwardX, p.y - eyeOffsetY + forwardY, size*0.15, 0, Math.PI*2);
            ctx.fill();
        }
    }
    ctx.shadowBlur = 0;
}

function loop(timestamp) {
    if (!gameStarted) return;
    
    let dt = timestamp - lastTime;
    lastTime = timestamp;
    
    // cap dt to prevent huge jumps if tab was inactive
    if (dt > 1000) dt = 16;
    
    if (!isPaused && !isGameOver) {
        accumulator += dt;
        
        while (accumulator >= tickRate) {
            update();
            accumulator -= tickRate;
        }
        
        updateParticles(dt);
        
        let progress = accumulator / tickRate;
        if (progress > 1) progress = 1;
        draw(progress);
    }
    
    animationFrameId = requestAnimationFrame(loop);
}

function resize() {
    const isMobile = window.innerWidth <= 768;
    const padding = isMobile ? 10 : 40;
    const topBarHeight = 80;
    const controlsHeight = isMobile ? 220 : 0;
    
    let availableWidth = window.innerWidth - padding * 2;
    let availableHeight = window.innerHeight - topBarHeight - controlsHeight - padding * 2;
    
    let size = Math.min(availableWidth, availableHeight);
    size = Math.max(size, 200);
    
    gridSize = 20;
    cellSize = Math.floor(size / gridSize);
    size = cellSize * gridSize;
    
    canvas.width = size;
    canvas.height = size;
    
    document.getElementById('mobile-controls').style.display = isMobile ? 'flex' : 'none';
    
    if (gameStarted && !isGameOver && !isPaused) {
        draw(accumulator / tickRate);
    }
}
window.addEventListener('resize', resize);

// Input Handling
window.addEventListener('keydown', e => {
    if (e.code === 'Space') {
        if (gameStarted && !isGameOver) {
            initAudio();
            playSound('click');
            isPaused = !isPaused;
            document.getElementById('pause-screen').classList.toggle('hidden', !isPaused);
            if (!isPaused) {
                lastTime = performance.now();
            }
        }
        e.preventDefault();
        return;
    }
    
    if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].indexOf(e.code) > -1) {
        e.preventDefault();
    }
    
    if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') {
        if (dir.y === 0) nextDir = {x: 0, y: -1};
    } else if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') {
        if (dir.y === 0) nextDir = {x: 0, y: 1};
    } else if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') {
        if (dir.x === 0) nextDir = {x: -1, y: 0};
    } else if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') {
        if (dir.x === 0) nextDir = {x: 1, y: 0};
    }
});

const handleDirInput = (newDir) => (e) => {
    e.preventDefault();
    initAudio();
    playSound('click');
    if (newDir === 'UP' && dir.y === 0) nextDir = {x: 0, y: -1};
    if (newDir === 'DOWN' && dir.y === 0) nextDir = {x: 0, y: 1};
    if (newDir === 'LEFT' && dir.x === 0) nextDir = {x: -1, y: 0};
    if (newDir === 'RIGHT' && dir.x === 0) nextDir = {x: 1, y: 0};
};

const btnUp = document.getElementById('btn-up');
const btnDown = document.getElementById('btn-down');
const btnLeft = document.getElementById('btn-left');
const btnRight = document.getElementById('btn-right');

['touchstart', 'mousedown'].forEach(evt => {
    btnUp.addEventListener(evt, handleDirInput('UP'));
    btnDown.addEventListener(evt, handleDirInput('DOWN'));
    btnLeft.addEventListener(evt, handleDirInput('LEFT'));
    btnRight.addEventListener(evt, handleDirInput('RIGHT'));
});

// UI Events
document.getElementById('start-btn').addEventListener('click', () => {
    initAudio();
    playSound('click');
    document.getElementById('start-screen').classList.add('hidden');
    document.getElementById('game-screen').classList.remove('hidden');
    resize();
    initGame();
    gameStarted = true;
    lastTime = performance.now();
    animationFrameId = requestAnimationFrame(loop);
});

document.getElementById('restart-btn').addEventListener('click', () => {
    initAudio();
    playSound('click');
    document.getElementById('game-over-screen').classList.add('hidden');
    document.querySelector('.game-container').classList.remove('shake');
    initGame();
    lastTime = performance.now();
    animationFrameId = requestAnimationFrame(loop);
});

// Loading fake simulation
window.onload = () => {
    setTimeout(() => {
        document.getElementById('loading-screen').classList.add('hidden');
        document.getElementById('start-screen').classList.remove('hidden');
    }, 1500);
    resize();
};
