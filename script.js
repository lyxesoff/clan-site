const SUPABASE_URL = 'https://jwehaxmosmzzqfnozgde.supabase.co';
const SUPABASE_KEY = 'sb_publishable_TNON7lTqycNt_cFI7ul2nA_GLbbEXfE';
const db = window.supabase && window.supabase.createClient
    ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY)
    : null;

const SUPPORT_USERNAME = 'bosrut';
const MIN_TOPUP_WC = 50;

// Настройки курса оплаты за 1 WC (при необходимости поменяй числа под свой прайс)
const PAYMENT_METHODS = {
    stars: {
        label: 'Telegram звёзды',
        unitName: 'звёзд',
        ratePerWc: 1, // 50 звёзд = 50 WC
        note: '50 звёзд = 50 WC. Перед оплатой напиши @bosrut.'
    },
    ua_card: {
        label: 'Укр карты (UA)',
        unitName: 'грн',
        ratePerWc: 1, // при необходимости укажи курс в грн за 1 WC, например 0.5 или 1
        note: 'Оплата только украинскими картами (UA). Перед оплатой напиши @bosrut.'
    },
    funpay: {
        label: 'FunPay',
        unitName: 'руб',
        ratePerWc: 1, // при необходимости укажи цену в рублях за 1 WC
        note: 'Оформление через FunPay. Перед оплатой напиши @bosrut.'
    }
};

const navBtns = document.querySelectorAll('.nav-btn');
const tabContents = document.querySelectorAll('.tab-content');

function openTab(target) {
    navBtns.forEach(b => b.classList.toggle('active', b.getAttribute('data-tab') === target));
    tabContents.forEach(c => c.classList.toggle('active', c.id === target));
}

navBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        openTab(btn.getAttribute('data-tab'));
    });
});

const errorToast = document.getElementById('error-toast');
const errorToastText = document.getElementById('error-toast-text');
let errorToastTimer = null;

function showErrorToast(message) {
    if (!errorToast || !errorToastText) {
        alert(message);
        return;
    }
    errorToastText.textContent = message;
    errorToast.classList.remove('show');
    void errorToast.offsetWidth;
    errorToast.classList.add('show');

    if (errorToastTimer) {
        clearTimeout(errorToastTimer);
    }
    errorToastTimer = setTimeout(() => {
        errorToast.classList.remove('show');
    }, 3000);
}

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

// Авторизация / Регистрация / Профиль / Инвентарь
const authTabs = document.querySelectorAll('.auth-tab');
const loginForm = document.getElementById('login-form');
const registerForm = document.getElementById('register-form');
const authMessage = document.getElementById('auth-message');
const authBox = document.getElementById('auth-box');
const profileBox = document.getElementById('profile-box');
const authNavBtn = document.getElementById('auth-nav-btn');

const REG_COOLDOWN_MS = 60 * 60 * 1000;
const REG_CD_KEY = 'mwc_last_reg_ts';

let currentNickname = 'Гость';
let customOrderText = '';

function nickToTechEmail(nickname) {
    return `${nickname.toLowerCase()}@mywolfclan.local`;
}

authTabs.forEach(tab => {
    tab.addEventListener('click', () => {
        authTabs.forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        const mode = tab.getAttribute('data-auth');
        loginForm.classList.toggle('active', mode === 'login');
        registerForm.classList.toggle('active', mode === 'register');
        if (authMessage) authMessage.textContent = '';
    });
});

function renderInventory(items = []) {
    const grid = document.getElementById('inventory-grid');
    const countEl = document.getElementById('inventory-count');
    if (!grid || !countEl) return;

    const normalized = Array.isArray(items) ? items : [];
    countEl.textContent = `${normalized.length} предметов`;

    const totalSlots = Math.max(6, normalized.length + (normalized.length % 2 === 0 ? 2 : 1));
    grid.innerHTML = '';

    for (let i = 0; i < totalSlots; i++) {
        const item = normalized[i];
        const slot = document.createElement('div');
        if (item) {
            slot.className = 'inv-slot filled';
            slot.innerHTML = `
                <i class="fa-solid ${item.icon || 'fa-cube'}"></i>
                <div class="inv-item-name">${item.name || 'Предмет'}</div>
                <div class="inv-item-qty">x${item.qty || 1}</div>
            `;
        } else {
            slot.className = 'inv-slot empty';
            slot.innerHTML = `
                <i class="fa-solid fa-box"></i>
                <div class="inv-item-qty">Пусто</div>
            `;
        }
        grid.appendChild(slot);
    }
}

async function loadProfile(user) {
    if (!user) {
        currentNickname = 'Гость';
        authBox.style.display = 'block';
        profileBox.style.display = 'none';
        authNavBtn.textContent = 'Войти';
        renderInventory([]);
        return;
    }

    authBox.style.display = 'none';
    profileBox.style.display = 'block';
    authNavBtn.textContent = 'Профиль';

    if (!db) return;

    const { data, error } = await db
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single();

    if (error || !data) {
        const fallbackNick = (user.user_metadata && user.user_metadata.nickname)
            ? user.user_metadata.nickname
            : user.email.split('@')[0];
        currentNickname = fallbackNick;
        document.getElementById('profile-nick').textContent = fallbackNick;
        document.getElementById('profile-wc').textContent = '0';
        document.getElementById('profile-rank').textContent = 'Игрок';
        renderInventory([]);
        return;
    }

    currentNickname = data.nickname;
    document.getElementById('profile-nick').textContent = data.nickname;
    document.getElementById('profile-wc').textContent = data.wc_balance ?? 0;
    document.getElementById('profile-rank').textContent = data.rank || 'Игрок';

    let invItems = [];
    if (Array.isArray(data.inventory)) {
        invItems = data.inventory;
    } else if (typeof data.inventory === 'string' && data.inventory.trim()) {
        try {
            const parsed = JSON.parse(data.inventory);
            if (Array.isArray(parsed)) invItems = parsed;
        } catch (_e) {
            invItems = [];
        }
    }
    renderInventory(invItems);
}

registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (authMessage) authMessage.textContent = '';

    const submitBtn = registerForm.querySelector('button[type="submit"]');
    if (submitBtn && submitBtn.disabled) return;

    if (!db) {
        showErrorToast('Supabase не инициализирован.');
        return;
    }

    const lastReg = Number(localStorage.getItem(REG_CD_KEY) || 0);
    const elapsed = Date.now() - lastReg;
    if (lastReg && elapsed < REG_COOLDOWN_MS) {
        const minsLeft = Math.ceil((REG_COOLDOWN_MS - elapsed) / 60000);
        showErrorToast(`Повторная регистрация доступна через ${minsLeft} мин.`);
        return;
    }

    const nickname = document.getElementById('reg-nickname').value.trim();
    const password = document.getElementById('reg-password').value;

    if (!/^[a-zA-Z0-9_]{3,16}$/.test(nickname)) {
        showErrorToast('Укажите корректный игровой ник Minecraft (3–16 символов: латиница, цифры, _).');
        return;
    }

    const hasMinLen = password.length >= 8;
    const hasUpper = /[A-ZА-ЯЁІЇЄҐ]/.test(password);
    const hasSpecial = /[^A-Za-zА-Яа-яЁёІіЇїЄєҐґ0-9]/.test(password);

    if (!hasMinLen || !hasUpper || !hasSpecial) {
        showErrorToast('Пароль: мин. 8 символов, 1 заглавная буква и 1 спецсимвол.');
        return;
    }

    if (submitBtn) submitBtn.disabled = true;

    try {
        const { data: isTaken, error: checkError } = await db.rpc('is_nickname_taken', { nick: nickname });
        if (!checkError && isTaken) {
            showErrorToast('Этот игровой ник уже занят.');
            return;
        }

        const techEmail = nickToTechEmail(nickname);
        const { data, error } = await db.auth.signUp({
            email: techEmail,
            password,
            options: {
                data: {
                    nickname: nickname
                }
            }
        });

        if (error) {
            if (error.message && error.message.toLowerCase().includes('already registered')) {
                showErrorToast('Этот игровой ник уже занят.');
            } else {
                showErrorToast(error.message);
            }
            return;
        }

        localStorage.setItem(REG_CD_KEY, String(Date.now()));

        if (data.session) {
            await loadProfile(data.user);
        } else {
            const { data: signInData, error: signInError } = await db.auth.signInWithPassword({
                email: techEmail,
                password
            });
            if (signInError) {
                showErrorToast('Выключи Confirm email в настройках Supabase.');
                return;
            }
            await loadProfile(signInData.user);
        }
    } catch (_err) {
        showErrorToast('Нет соединения с сервером регистрации.');
    } finally {
        if (submitBtn) submitBtn.disabled = false;
    }
});

loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (authMessage) authMessage.textContent = '';

    const submitBtn = loginForm.querySelector('button[type="submit"]');
    if (submitBtn && submitBtn.disabled) return;

    if (!db) {
        showErrorToast('Supabase не инициализирован.');
        return;
    }

    const nickname = document.getElementById('login-nickname').value.trim();
    const password = document.getElementById('login-password').value;

    if (!/^[a-zA-Z0-9_]{3,16}$/.test(nickname)) {
        showErrorToast('Введите корректный игровой ник (3–16 символов).');
        return;
    }

    if (submitBtn) submitBtn.disabled = true;

    try {
        const techEmail = nickToTechEmail(nickname);
        const { data, error } = await db.auth.signInWithPassword({
            email: techEmail,
            password
        });
        if (error) {
            showErrorToast('Неверный ник или пароль.');
            return;
        }

        await loadProfile(data.user);
    } catch (_err) {
        showErrorToast('Нет соединения с сервером авторизации.');
    } finally {
        if (submitBtn) submitBtn.disabled = false;
    }
});

document.getElementById('logout-btn').addEventListener('click', async () => {
    if (db) await db.auth.signOut();
    await loadProfile(null);
});

// Модалка пополнения WC и перехода в техподдержку @bosrut
const topupModal = document.getElementById('topup-modal');
const openTopupBtn = document.getElementById('open-topup-btn');
const closeTopupBtn = document.getElementById('close-topup-btn');
const topupWcInput = document.getElementById('topup-wc-input');
const payMethodBtns = document.querySelectorAll('.pay-method');
const quickAmtBtns = document.querySelectorAll('.quick-amt');
const calcWcOut = document.getElementById('calc-wc-out');
const calcMethodLabel = document.getElementById('calc-method-label');
const calcPayOut = document.getElementById('calc-pay-out');
const methodNoteEl = document.getElementById('method-note');
const supportOrderPreview = document.getElementById('support-order-preview');
const copyOrderBtn = document.getElementById('copy-order-btn');
const goSupportLink = document.getElementById('go-support-link');

let selectedMethod = 'stars';

function updateTopupCalculator() {
    const rawVal = Number(topupWcInput.value);
    const wcAmount = Number.isFinite(rawVal) && rawVal > 0 ? Math.floor(rawVal) : MIN_TOPUP_WC;
    const methodInfo = PAYMENT_METHODS[selectedMethod] || PAYMENT_METHODS.stars;
    const payTotal = Math.ceil(wcAmount * methodInfo.ratePerWc);

    calcWcOut.textContent = `${wcAmount} WC`;
    calcMethodLabel.textContent = methodInfo.label;
    calcPayOut.textContent = `${payTotal} ${methodInfo.unitName}`;
    methodNoteEl.textContent = methodInfo.note;

    const text = customOrderText ||
        `Привет @${SUPPORT_USERNAME}! Хочу пополнить баланс на сервере MyWolfClan:\n` +
        `Ник: ${currentNickname}\n` +
        `Сумма: ${wcAmount} WC (минимум 50 WC)\n` +
        `Способ оплаты: ${methodInfo.label} (${payTotal} ${methodInfo.unitName})\n` +
        `Пишу перед оплатой.`;

    supportOrderPreview.value = text;
    goSupportLink.href = `https://t.me/${SUPPORT_USERNAME}?text=${encodeURIComponent(text)}`;
}

function openTopupModal(defaultWc = 50, orderOverride = '') {
    customOrderText = orderOverride;
    topupWcInput.value = String(Math.max(MIN_TOPUP_WC, Number(defaultWc) || MIN_TOPUP_WC));
    updateTopupCalculator();
    topupModal.style.display = 'flex';
}

function openDonateSupport(itemName, wcCost) {
    const methodInfo = PAYMENT_METHODS[selectedMethod] || PAYMENT_METHODS.stars;
    const msg =
        `Привет @${SUPPORT_USERNAME}! Хочу купить на сервере MyWolfClan:\n` +
        `Ник: ${currentNickname}\n` +
        `Товар: ${itemName} (${wcCost} WC)\n` +
        `Способ оплаты: ${methodInfo.label}\n` +
        `Пишу перед оплатой.`;
    openTopupModal(Math.max(MIN_TOPUP_WC, wcCost), msg);
}

openTopupBtn.addEventListener('click', () => {
    openTopupModal(50, '');
});

closeTopupBtn.addEventListener('click', () => {
    topupModal.style.display = 'none';
});

topupModal.addEventListener('click', (e) => {
    if (e.target === topupModal) {
        topupModal.style.display = 'none';
    }
});

payMethodBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        payMethodBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        selectedMethod = btn.getAttribute('data-method');
        customOrderText = '';
        updateTopupCalculator();
    });
});

topupWcInput.addEventListener('input', () => {
    customOrderText = '';
    updateTopupCalculator();
});

topupWcInput.addEventListener('change', () => {
    const val = Number(topupWcInput.value);
    if (!Number.isFinite(val) || val < MIN_TOPUP_WC) {
        topupWcInput.value = String(MIN_TOPUP_WC);
        showErrorToast(`Минимальное пополнение — ${MIN_TOPUP_WC} WC.`);
    }
    customOrderText = '';
    updateTopupCalculator();
});

quickAmtBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        const amt = Number(btn.getAttribute('data-amt')) || MIN_TOPUP_WC;
        topupWcInput.value = String(Math.max(MIN_TOPUP_WC, amt));
        customOrderText = '';
        updateTopupCalculator();
    });
});

copyOrderBtn.addEventListener('click', () => {
    if (!supportOrderPreview.value) return;
    navigator.clipboard.writeText(supportOrderPreview.value).then(() => {
        showErrorToast('Текст для @bosrut скопирован.');
    });
});

renderInventory([]);

if (db) {
    db.auth.onAuthStateChange((_event, session) => {
        loadProfile(session ? session.user : null);
    });

    (async () => {
        try {
            const { data: { session } } = await db.auth.getSession();
            loadProfile(session ? session.user : null);
        } catch (_err) {
            loadProfile(null);
        }
    })();
}

// Динамический майнкрафтерский фон
const canvas = document.getElementById('mc-canvas');
const ctx = canvas.getContext('2d');

function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}
resizeCanvas();

const blockTypes = [
    { top: '#4ade80', left: '#22c55e', right: '#15803d', stroke: 'rgba(255,255,255,0.08)' },
    { top: '#94a3b8', left: '#64748b', right: '#475569', stroke: 'rgba(255,255,255,0.08)' },
    { top: '#ff6b78', left: '#ff4655', right: '#b91c2c', stroke: 'rgba(255,255,255,0.12)' }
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

        ctx.fillStyle = this.palette.left;
        ctx.fillRect(-half, -half, s, s);

        ctx.fillStyle = this.palette.top;
        ctx.fillRect(-half, -half, s, s * 0.28);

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
