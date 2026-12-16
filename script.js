// Перемикання вкладок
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

// Копіювання IP сервера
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

// Модальне вікно покупки
const modal = document.getElementById('buy-modal');
const modalItemName = document.getElementById('modal-item-name');

function openModal(itemName, price) {
    modalItemName.innerText = `${itemName} — ${price}`;
    modal.style.display = 'flex';
}

function closeModal() {
    modal.style.display = 'none';
}

function processPayment() {
    const nick = document.getElementById('player-nick').value.trim();
    if (!nick) {
        alert('Введіть ваш ігровий нікнейм!');
        return;
    }
    // Тут підключається платіжний шлюз (наприклад, EasyDonate / TradeMC / Monobank)
    alert(`Формування рахунку для гравця ${nick}... (Підключіть платіжний агрегатор)`);
    closeModal();
}

window.onclick = function(event) {
    if (event.target === modal) {
        closeModal();
    }
}

// Анімація частинок на фоні
const canvas = document.getElementById('particles-canvas');
const ctx = canvas.getContext('2d');
canvas.width = window.innerWidth;
canvas.height = window.innerHeight;

let particlesArray = [];

class Particle {
    constructor() {
        this.x = Math.random() * canvas.width;
        this.y = Math.random() * canvas.height;
        this.size = Math.random() * 2 + 0.5;
        this.speedY = Math.random() * -0.8 - 0.2;
        this.opacity = Math.random() * 0.5 + 0.1;
    }
    update() {
        this.y += this.speedY;
        if (this.y < 0) {
            this.y = canvas.height;
            this.x = Math.random() * canvas.width;
        }
    }
    draw() {
        ctx.fillStyle = `rgba(255, 70, 85, ${this.opacity})`;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
    }
}

function initParticles() {
    particlesArray = [];
    for (let i = 0; i < 70; i++) {
        particlesArray.push(new Particle());
    }
}

function animateParticles() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < particlesArray.length; i++) {
        particlesArray[i].update();
        particlesArray[i].draw();
    }
    requestAnimationFrame(animateParticles);
}

window.addEventListener('resize', () => {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    initParticles();
});

initParticles();
animateParticles();
