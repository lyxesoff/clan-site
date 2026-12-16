const navBtns = document.querySelectorAll('.nav-btn');
const tabContents = document.querySelectorAll('.tab-content');

navBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        navBtns.forEach(b => b.classList.remove('active'));
        tabContents.forEach(c => c.classList.remove('active'));

        btn.classList.add('active');
        const target = btn.getAttribute('data-tab');
        document.getElementById(target).classList.add('active');
    });
});

function copyIP() {
    const ipText = document.getElementById('server-ip').innerText;
    navigator.clipboard.writeText(ipText).then(() => {
        const toast = document.getElementById('copy-toast');
        toast.classList.add('show');
        setTimeout(() => {
            toast.classList.remove('show');
        }, 2500);
    });
}

// Динамический майнкрафтерский фон (кубические блоки и пиксельные частицы)
const canvas = document.getElementById('mc-canvas');
const ctx = canvas.getContext('2d');

function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}
resizeCanvas();

const blockTypes = [
    { top: '#4ade80', left: '#22c55e', right: '#15803d', stroke: 'rgba(255,255,255,0.08)' }, // трава/блок
    { top: '#94a3b8', left: '#64748b', right: '#475569', stroke: 'rgba(255,255,255,0.08)' }, // камень
    { top: '#ff6b78', left: '#ff4655', right: '#b91c2c', stroke: 'rgba(255,255,255,0.12)' }  // акцентный блок
];

class VoxelBlock {
    constructor() {
        this.reset(true);
    }

    reset(randomY = false) {
        this.size = Math.random() * 18 + 14;
        this.x = Math.random() * canvas.width;
        this.y = randomY ? Math.random() * canvas.height : canvas.height + 40;
        this.speedY = -(Math.random() * 0.45 + 0.15);
        this.speedX = (Math.random() - 0.5) * 0.25;
        this.rotation = Math.random() * Math.PI * 2;
        this.rotSpeed = (Math.random() - 0.5) * 0.008;
        this.alpha = Math.random() * 0.22 + 0.06;
        this.palette = blockTypes[Math.floor(Math.random() * blockTypes.length)];
    }

    update() {
        this.y += this.speedY;
        this.x += this.speedX;
        this.rotation += this.rotSpeed;

        if (this.y < -50) {
            this.reset(false);
        }
    }

    draw() {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.rotation);
        ctx.globalAlpha = this.alpha;

        const s = this.size;
        const half = s / 2;

        // Основной квадратный блок в стиле Minecraft
        ctx.fillStyle = this.palette.left;
        ctx.fillRect(-half, -half, s, s);

        // Верхняя пиксельная грань
        ctx.fillStyle = this.palette.top;
        ctx.fillRect(-half, -half, s, s * 0.28);

        // Внутренняя рамка
        ctx.strokeStyle = this.palette.stroke;
        ctx.lineWidth = 1;
        ctx.strokeRect(-half, -half, s, s);

        ctx.restore();
    }
}

class PixelSpark {
    constructor() {
        this.x = Math.random() * canvas.width;
        this.y = Math.random() * canvas.height;
        this.size = Math.floor(Math.random() * 3 + 2) * 2;
        this.speedY = -(Math.random() * 1.1 + 0.4);
        this.alpha = Math.random() * 0.35 + 0.1;
    }

    update() {
        this.y += this.speedY;
        if (this.y < -10) {
            this.y = canvas.height + 10;
            this.x = Math.random() * canvas.width;
        }
    }

    draw() {
        ctx.save();
        ctx.globalAlpha = this.alpha;
        ctx.fillStyle = '#ff4655';
        ctx.fillRect(Math.floor(this.x), Math.floor(this.y), this.size, this.size);
        ctx.restore();
    }
}

let blocks = [];
let sparks = [];

function initWorld() {
    blocks = [];
    sparks = [];
    const blockCount = Math.min(35, Math.floor((canvas.width * canvas.height) / 35000));
    for (let i = 0; i < Math.max(14, blockCount); i++) {
        blocks.push(new VoxelBlock());
    }
    for (let i = 0; i < 45; i++) {
        sparks.push(new PixelSpark());
    }
}

function animateWorld() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    for (let i = 0; i < sparks.length; i++) {
        sparks[i].update();
        sparks[i].draw();
    }

    for (let i = 0; i < blocks.length; i++) {
        blocks[i].update();
        blocks[i].draw();
    }

    requestAnimationFrame(animateWorld);
}

window.addEventListener('resize', () => {
    resizeCanvas();
    initWorld();
});

initWorld();
animateWorld();
