// === НАСТРОЙКА SUPABASE ===
const SUPABASE_URL = 'https://ntagllppgbsceqhqmhzz.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_eUF2aV7WWmK_oaWxrgbeSw_7AIiJxuA';

const isSupabaseReady =
    window.supabase &&
    SUPABASE_URL.startsWith('http') &&
    SUPABASE_ANON_KEY.length > 20;

const sb = isSupabaseReady
    ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    : null;

// === ДАННЫЕ ТОВАРОВ ===
const SHOP_PRODUCTS = {
    vip: {
        id: 'vip',
        name: 'VIP',
        price: 299,
        duration: 'Навсегда',
        img: 'fotki/vip.png',
        color: '#ffd700',
        glow: 'rgba(255, 215, 0, 0.35)',
        features: [
            'Приписка [VIP] на Minecraft-сервере и в Discord-канале',
            'Больше преимуществ и доверенности, чем у простого игрока',
            'Скидка 5% при следующих пополнениях',
            'Команда /sethome: 1 дом (у обычных игроков её нет)',
            'КД на телепорт /home — 2 минуты'
        ]
    },
    premium: {
        id: 'premium',
        name: 'Premium',
        price: 400,
        duration: 'Навсегда',
        img: 'fotki/premium.png',
        color: '#b84dff',
        glow: 'rgba(184, 77, 255, 0.35)',
        features: [
            'Всё из привилегии VIP (приписка на сервере и в Discord)',
            'Ещё больше функций в Discord-канале (можно кикать с ГС)',
            'Больше фичей и ещё больше доверенности',
            'Скидка 15% при следующих пополнениях',
            'Команда /sethome: 2 дома (у обычных игроков её нет)',
            'КД на телепорт /home — 30 секунд'
        ]
    },
    rozban: {
        id: 'rozban',
        name: 'Разбан',
        price: 120,
        duration: 'Разовая услуга',
        img: 'fotki/rozban.png',
        color: '#ff5757',
        glow: 'rgba(255, 87, 87, 0.35)',
        features: [
            'Просто разбан вашего аккаунта на сервере MyWolfClan'
        ]
    }
};

let currentSelectedProduct = null;

// === ПЕРЕКЛЮЧЕНИЕ ВКЛАДОК ===
const navButtons = document.querySelectorAll('.nav-btn');
const sections = document.querySelectorAll('.tab-section');
const navLinks = document.getElementById('nav-links');
const burger = document.getElementById('burger');

function switchTab(tabName) {
    navButtons.forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tab === tabName);
    });

    sections.forEach(sec => {
        sec.classList.toggle('active', sec.id === `tab-${tabName}`);
    });

    navLinks.classList.remove('open');
}

navButtons.forEach(btn => {
    btn.addEventListener('click', () => {
        switchTab(btn.dataset.tab);
    });
});

burger.addEventListener('click', () => {
    navLinks.classList.toggle('open');
});

function showToast(message) {
    const toast = document.getElementById('toast');
    toast.innerText = message;
    toast.classList.add('show');
    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}

function copyIP() {
    const ipText = document.getElementById('server-ip').innerText;
    const statusIcon = document.getElementById('copy-status');

    navigator.clipboard.writeText(ipText).then(() => {
        statusIcon.innerText = '✅';
        showToast('IP скопирован в буфер обмена!');

        setTimeout(() => {
            statusIcon.innerText = '📋';
        }, 2500);
    });
}

// === МОДАЛЬНОЕ ОКНО ТОВАРА ===
const productModal = document.getElementById('product-modal');

function openProductModal(productKey) {
    const item = SHOP_PRODUCTS[productKey];
    if (!item) return;
    currentSelectedProduct = item;

    const card = document.getElementById('product-modal-card');
    card.style.borderColor = item.color;
    card.style.boxShadow = `0 25px 70px rgba(0, 0, 0, 0.85), 0 0 35px ${item.glow}`;

    const titleEl = document.getElementById('pm-title');
    titleEl.innerText = item.name;
    titleEl.style.color = item.color;

    document.getElementById('pm-price').innerText = `${item.price} WC`;
    document.getElementById('pm-name').innerText = item.name;
    document.getElementById('pm-price-text').innerText = `${item.price} WC`;
    document.getElementById('pm-duration').innerText = item.duration;

    const buyBtn = document.getElementById('pm-buy-btn');
    buyBtn.style.background = item.color;
    buyBtn.style.color = productKey === 'vip' ? '#090b10' : '#ffffff';
    buyBtn.style.boxShadow = `0 0 22px ${item.glow}`;

    const listEl = document.getElementById('pm-features');
    listEl.innerHTML = item.features.map(f => `<li>${f}</li>`).join('');

    const imgEl = document.getElementById('pm-img');
    const fallbackEl = document.getElementById('pm-img-fallback');
    imgEl.style.display = 'block';
    fallbackEl.style.display = 'none';
    fallbackEl.innerText = item.name.toUpperCase();
    fallbackEl.style.color = item.color;
    imgEl.src = item.img;

    productModal.classList.add('open');
}

function closeProductModal() {
    productModal.classList.remove('open');
}

productModal.addEventListener('click', (e) => {
    if (e.target === productModal) closeProductModal();
});

function openTopupFromProduct() {
    const name = currentSelectedProduct ? `${currentSelectedProduct.name} (${currentSelectedProduct.price} WC)` : null;
    closeProductModal();
    openTopupModal(name);
}

// === МОДАЛЬНОЕ ОКНО ПОПОЛНЕНИЯ WC ===
const topupModal = document.getElementById('topup-modal');
const topupSelectedItem = document.getElementById('topup-selected-item');

function openTopupModal(itemName = null) {
    if (itemName) {
        topupSelectedItem.innerHTML = `Покупка: <strong>${itemName}</strong> • Пополнение WC через модера в TG`;
    } else {
        topupSelectedItem.innerHTML = `Пополнение <strong>WC</strong> только через модера в Telegram`;
    }
    topupModal.classList.add('open');
}

function closeTopupModal() {
    topupModal.classList.remove('open');
}

topupModal.addEventListener('click', (e) => {
    if (e.target === topupModal) closeTopupModal();
});

// === АВТОРИЗАЦИЯ И РЕГИСТРАЦИЯ ===
const authModal = document.getElementById('auth-modal');
const loginForm = document.getElementById('login-form');
const registerForm = document.getElementById('register-form');
const tabBtnLogin = document.getElementById('tab-btn-login');
const tabBtnRegister = document.getElementById('tab-btn-register');

function openAuthModal(mode = 'login') {
    authModal.classList.add('open');
    switchAuthMode(mode);
}

function closeAuthModal() {
    authModal.classList.remove('open');
    document.getElementById('login-error').innerText = '';
    document.getElementById('reg-error').innerText = '';
}

authModal.addEventListener('click', (e) => {
    if (e.target === authModal) closeAuthModal();
});

function switchAuthMode(mode) {
    document.getElementById('login-error').innerText = '';
    document.getElementById('reg-error').innerText = '';

    if (mode === 'login') {
        loginForm.classList.add('active');
        registerForm.classList.remove('active');
        tabBtnLogin.classList.add('active');
        tabBtnRegister.classList.remove('active');
    } else {
        registerForm.classList.add('active');
        loginForm.classList.remove('active');
        tabBtnRegister.classList.add('active');
        tabBtnLogin.classList.remove('active');
    }
}

function getUsersDB() {
    return JSON.parse(localStorage.getItem('mwc_users') || '{}');
}

function saveUsersDB(db) {
    localStorage.setItem('mwc_users', JSON.stringify(db));
}

async function handleRegister(e) {
    e.preventDefault();
    const username = document.getElementById('reg-username').value.trim();
    const pass = document.getElementById('reg-password').value;
    const passConfirm = document.getElementById('reg-password-confirm').value;
    const errBox = document.getElementById('reg-error');

    if (pass !== passConfirm) {
        errBox.innerText = 'Пароли не совпадают!';
        return;
    }

    if (sb) {
        const { data: existing } = await sb
            .from('users')
            .select('username')
            .ilike('username', username)
            .maybeSingle();

        if (existing) {
            errBox.innerText = 'Этот никнейм уже зарегистрирован!';
            return;
        }

        const { error } = await sb
            .from('users')
            .insert([{ username, password: pass, wc: 0 }]);

        if (error) {
            errBox.innerText = 'Ошибка регистрации: ' + error.message;
            return;
        }
    } else {
        const db = getUsersDB();
        const lowerKey = username.toLowerCase();
        if (db[lowerKey]) {
            errBox.innerText = 'Этот никнейм уже зарегистрирован!';
            return;
        }
        db[lowerKey] = { username, password: pass, wc: 0, createdAt: Date.now() };
        saveUsersDB(db);
    }

    localStorage.setItem('mwc_current_user', username);
    await updateAuthUI();
    closeAuthModal();
    showToast(`Аккаунт ${username} создан!`);
}

async function handleLogin(e) {
    e.preventDefault();
    const username = document.getElementById('login-username').value.trim();
    const pass = document.getElementById('login-password').value;
    const errBox = document.getElementById('login-error');

    let loggedName = null;

    if (sb) {
        const { data: userRow, error } = await sb
            .from('users')
            .select('username, password, wc')
            .ilike('username', username)
            .maybeSingle();

        if (error || !userRow || userRow.password !== pass) {
            errBox.innerText = 'Неверный никнейм или пароль!';
            return;
        }
        loggedName = userRow.username;
    } else {
        const db = getUsersDB();
        const userRecord = db[username.toLowerCase()];
        if (!userRecord || userRecord.password !== pass) {
            errBox.innerText = 'Неверный никнейм или пароль!';
            return;
        }
        loggedName = userRecord.username;
    }

    localStorage.setItem('mwc_current_user', loggedName);
    await updateAuthUI();
    closeAuthModal();
    showToast(`С возвращением, ${loggedName}!`);
}

function logoutUser() {
    localStorage.removeItem('mwc_current_user');
    updateAuthUI();
    showToast('Вы вышли из аккаунта');
}

async function fetchUserBalance(username) {
    if (sb) {
        const { data } = await sb
            .from('users')
            .select('wc')
            .ilike('username', username)
            .maybeSingle();
        return data && typeof data.wc === 'number' ? data.wc : 0;
    }
    const db = getUsersDB();
    const userRecord = db[username.toLowerCase()];
    return userRecord && typeof userRecord.wc === 'number' ? userRecord.wc : 0;
}

async function updateAuthUI() {
    const currentUser = localStorage.getItem('mwc_current_user');
    const headerBox = document.getElementById('auth-header-box');
    const wcPill = document.getElementById('wc-pill');
    const wcBalance = document.getElementById('wc-balance');
    const shopMyBalance = document.getElementById('shop-my-balance');
    const shopHint = document.getElementById('shop-user-hint');
    const chatHint = document.getElementById('chat-user-hint');

    if (currentUser) {
        const balance = await fetchUserBalance(currentUser);

        wcPill.style.display = 'flex';
        wcBalance.innerText = balance;
        if (shopMyBalance) shopMyBalance.innerHTML = `Баланс: <strong>${balance} WC</strong>`;

        headerBox.innerHTML = `
            <div class="user-profile-pill">
                <img class="user-avatar" src="https://minotar.net/avatar/${currentUser}/32.png" alt="skin">
                <span class="user-name">${currentUser}</span>
                <button class="logout-btn" onclick="logoutUser()">Выйти</button>
            </div>
        `;
        if (shopHint) shopHint.innerText = `Покупки будут выданы на ник: ${currentUser}`;
        if (chatHint) chatHint.innerText = `Вы вошли в чат как ${currentUser}`;
    } else {
        wcPill.style.display = 'none';
        if (shopMyBalance) shopMyBalance.innerHTML = `Баланс: <strong>0 WC</strong>`;
        headerBox.innerHTML = `<button class="auth-open-btn" onclick="openAuthModal('login')">Войти</button>`;
        if (shopHint) shopHint.innerText = 'Авторизуйтесь, чтобы привязать покупки к вашему нику.';
        if (chatHint) chatHint.innerText = 'Войдите в аккаунт, чтобы писать сообщения в общий чат MyWolfClan.';
    }
}

updateAuthUI();

// === ПАРАЛЛАКС ФОНА ===
const bgLayer = document.getElementById('parallax-bg');

document.addEventListener('mousemove', (e) => {
    const x = (window.innerWidth / 2 - e.pageX) / 45;
    const y = (window.innerHeight / 2 - e.pageY) / 45;
    bgLayer.style.transform = `scale(1.06) translate(${x}px, ${y}px)`;
});

// === ЧАСТИЦЫ ===
const canvas = document.getElementById('mc-particles');
const ctx = canvas.getContext('2d');

let width, height;
let particles = [];

function resizeCanvas() {
    width = canvas.width = window.innerWidth;
    height = canvas.height = window.innerHeight;
}

window.addEventListener('resize', resizeCanvas);
resizeCanvas();

class Particle {
    constructor() {
        this.reset();
    }

    reset() {
        this.x = Math.random() * width;
        this.y = Math.random() * height;
        this.size = Math.floor(Math.random() * 5) + 3;
        this.speedY = -(Math.random() * 0.6 + 0.2);
        this.speedX = (Math.random() - 0.5) * 0.4;
        this.alpha = Math.random() * 0.6 + 0.2;
        this.color = Math.random() > 0.3 ? '0, 255, 136' : '138, 43, 226';
    }

    update() {
        this.y += this.speedY;
        this.x += this.speedX;

        if (this.y < -10) {
            this.y = height + 10;
            this.x = Math.random() * width;
        }
    }

    draw() {
        ctx.fillStyle = `rgba(${this.color}, ${this.alpha})`;
        ctx.shadowBlur = 10;
        ctx.shadowColor = `rgba(${this.color}, 0.8)`;
        ctx.fillRect(this.x, this.y, this.size, this.size);
    }
}

for (let i = 0; i < 65; i++) {
    particles.push(new Particle());
}

function animateParticles() {
    ctx.clearRect(0, 0, width, height);
    particles.forEach(p => {
        p.update();
        p.draw();
    });
    requestAnimationFrame(animateParticles);
}

animateParticles();
