const SUPABASE_URL = 'https://jwehaxmosmzzqfnozgde.supabase.co';
const SUPABASE_KEY = 'sb_publishable_TNON7lTqycNt_cFI7ul2nA_GLbbEXfE';
const db = window.supabase && window.supabase.createClient
    ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY)
    : null;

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

const authTabs = document.querySelectorAll('.auth-tab');
const loginForm = document.getElementById('login-form');
const registerForm = document.getElementById('register-form');
const authMessage = document.getElementById('auth-message');
const authBox = document.getElementById('auth-box');
const profileBox = document.getElementById('profile-box');
const authNavBtn = document.getElementById('auth-nav-btn');

const REG_COOLDOWN_MS = 60 * 60 * 1000;
const REG_CD_KEY = 'mwc_last_reg_ts';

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

async function loadProfile(user) {
    if (!user) {
        authBox.style.display = 'block';
        profileBox.style.display = 'none';
        authNavBtn.textContent = 'Войти';
        return;
    }

    authBox.style.display = 'none';
    profileBox.style.display = 'block';
    authNavBtn.textContent = 'Профиль';

    if (!db) return;

    const { data, error } = await db
        .from('profiles')
        .select('nickname, wc_balance, rank')
        .eq('id', user.id)
        .single();

    if (error || !data) {
        const fallbackNick = (user.user_metadata && user.user_metadata.nickname)
            ? user.user_metadata.nickname
            : user.email.split('@')[0];
        document.getElementById('profile-nick').textContent = fallbackNick;
        document.getElementById('profile-wc').textContent = '0';
        document.getElementById('profile-rank').textContent = 'Игрок';
        return;
    }

    document.getElementById('profile-nick').textContent = data.nickname;
    document.getElementById('profile-wc').textContent = data.wc_balance;
    document.getElementById('profile-rank').textContent = data.rank;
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
