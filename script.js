// === НАСТРОЙКА SUPABASE ===
const SUPABASE_URL = 'https://ntagllppgbsceqhqmhzz.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_eUF2aV7WWmK_oaWxrgbeSw_7AIiJxuA';

function getSupabaseClient() {
    if (window.__mwcSupabaseClient) return window.__mwcSupabaseClient;
    if (!window.supabase || typeof window.supabase.createClient !== 'function') {
        return null;
    }
    if (!SUPABASE_URL.startsWith('http') || SUPABASE_ANON_KEY.length < 10) {
        return null;
    }
    window.__mwcSupabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    return window.__mwcSupabaseClient;
}

const sb = getSupabaseClient();

// === КУРСЫ ПОПОЛНЕНИЯ (за 200 WC) ===
const PAY_METHODS = {
    stars: { name: 'Звёзды Telegram', ratePer200: 100, unit: '⭐ Telegram Stars' },
    card: { name: 'Банковская карта (только Укр)', ratePer200: 75, unit: 'грн' },
    funpay: { name: 'FunPay', ratePer200: 175, unit: 'руб' }
};

let selectedPayMethod = 'stars';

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
            'Приписка [VIP] на Minecraft-сервере, сайте и в Discord',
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
            'Всё из привилегии VIP (приписка на сервере, сайте и в Discord)',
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
        duration: '1 раз на аккаунт',
        img: 'fotki/rozban.png',
        color: '#ff5757',
        glow: 'rgba(255, 87, 87, 0.35)',
        features: [
            'Просто разбан вашего аккаунта на сервере MyWolfClan',
            'Можно купить только 1 раз (остаётся в инвентаре навсегда)'
        ]
    }
};

let currentSelectedProduct = null;
let currentProfile = { wc: 0, rank: '', inventory: [] };
let selectedInvIndex = null;
let pendingInvAction = null;

function hasRozban() {
    return Array.isArray(currentProfile.inventory) && currentProfile.inventory.some(item => item.id === 'rozban');
}

async function callRpc(fnName, params) {
    const client = getSupabaseClient() || sb;
    if (!client) {
        return { data: null, error: { message: 'SDK Supabase не загружен. Проверьте подключение скрипта в index.html.' } };
    }
    try {
        const res = await client.rpc(fnName, params);
        if (res.error) {
            console.error(`RPC ${fnName} error:`, res.error);
        }
        return res;
    } catch (err) {
        console.error(`RPC ${fnName} exception:`, err);
        return { data: null, error: { message: err?.message || 'Сетевая ошибка' } };
    }
}

// === ПЕРЕКЛЮЧЕНИЕ ВКЛАДОК ===
const navButtons = document.querySelectorAll('.nav-btn');
const sections = document.querySelectorAll('.tab-section');
const navLinks = document.getElementById('nav-links');
const burger = document.getElementById('burger');

function switchTab(tabName) {
    navButtons.forEach(btn => btn.classList.toggle('active', btn.dataset.tab === tabName));
    sections.forEach(sec => sec.classList.toggle('active', sec.id === `tab-${tabName}`));
    if (navLinks) navLinks.classList.remove('open');
}

navButtons.forEach(btn => btn.addEventListener('click', () => switchTab(btn.dataset.tab)));
if (burger && navLinks) burger.addEventListener('click', () => navLinks.classList.toggle('open'));

function showToast(message) {
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.innerText = message;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 3000);
}

function copyIP() {
    const ipText = document.getElementById('server-ip').innerText;
    const statusIcon = document.getElementById('copy-status');
    navigator.clipboard.writeText(ipText).then(() => {
        if (statusIcon) statusIcon.innerText = '✅';
        showToast('IP скопирован в буфер обмена!');
        setTimeout(() => { if (statusIcon) statusIcon.innerText = '📋'; }, 2500);
    });
}

// === МОДАЛЬНОЕ ОКНО ТОВАРА ===
const productModal = document.getElementById('product-modal');

function openProductModal(productKey) {
    const item = SHOP_PRODUCTS[productKey];
    if (!item || !productModal) return;
    currentSelectedProduct = item;

    const card = document.getElementById('product-modal-card');
    if (card) {
        card.style.borderColor = item.color;
        card.style.boxShadow = `0 25px 70px rgba(0, 0, 0, 0.85), 0 0 35px ${item.glow}`;
    }

    const titleEl = document.getElementById('pm-title');
    if (titleEl) {
        titleEl.innerText = item.name;
        titleEl.style.color = item.color;
    }

    document.getElementById('pm-price').innerText = `${item.price} WC`;
    document.getElementById('pm-name').innerText = item.name;
    document.getElementById('pm-price-text').innerText = `${item.price} WC`;
    document.getElementById('pm-duration').innerText = item.duration;

    const buyBtn = document.getElementById('pm-buy-btn');
    if (buyBtn) {
        if (productKey === 'rozban' && hasRozban()) {
            buyBtn.disabled = true;
            buyBtn.innerText = 'УЖЕ КУПЛЕНО';
            buyBtn.style.background = '#3a4152';
            buyBtn.style.color = '#9aa5b8';
            buyBtn.style.boxShadow = 'none';
        } else {
            buyBtn.disabled = false;
            buyBtn.innerText = 'КУПИТЬ';
            buyBtn.style.background = item.color;
            buyBtn.style.color = productKey === 'vip' ? '#090b10' : '#ffffff';
            buyBtn.style.boxShadow = `0 0 22px ${item.glow}`;
        }
    }

    document.getElementById('pm-features').innerHTML = item.features.map(f => `<li>${f}</li>`).join('');

    const imgEl = document.getElementById('pm-img');
    const fallbackEl = document.getElementById('pm-img-fallback');
    if (imgEl) {
        imgEl.style.display = 'block';
        imgEl.src = item.img;
    }
    if (fallbackEl) {
        fallbackEl.style.display = 'none';
        fallbackEl.innerText = item.name.toUpperCase();
        fallbackEl.style.color = item.color;
    }

    productModal.classList.add('open');
}

function closeProductModal() { if (productModal) productModal.classList.remove('open'); }
if (productModal) productModal.addEventListener('click', (e) => { if (e.target === productModal) closeProductModal(); });

// === ПОКУПКА С БАЛАНСА И ВТОРОЕ ПОДТВЕРЖДЕНИЕ ПРИ ЗАМЕНЕ ===
const confirmBuyModal = document.getElementById('confirm-buy-modal');
const confirmReplaceModal = document.getElementById('confirm-replace-modal');

function openConfirmBuyModal() {
    const currentUser = localStorage.getItem('mwc_current_user');
    if (!currentUser) {
        closeProductModal();
        openAuthModal('login');
        showToast('Сначала войдите в аккаунт!');
        return;
    }
    if (!currentSelectedProduct) return;

    if (currentSelectedProduct.id === 'rozban' && hasRozban()) {
        showToast('Разбан можно купить только 1 раз!');
        return;
    }

    document.getElementById('confirm-buy-error').innerText = '';
    document.getElementById('confirm-buy-text').innerHTML =
        `Вы уверены, что хотите купить <strong>${currentSelectedProduct.name}</strong> за <strong>${currentSelectedProduct.price} WC</strong>?`;
    document.getElementById('confirm-balance-info').innerHTML =
        `Ваш текущий баланс: <strong>${currentProfile.wc} WC</strong>`;

    closeProductModal();
    if (confirmBuyModal) confirmBuyModal.classList.add('open');
}

function closeConfirmBuyModal() { if (confirmBuyModal) confirmBuyModal.classList.remove('open'); }
if (confirmBuyModal) confirmBuyModal.addEventListener('click', (e) => { if (e.target === confirmBuyModal) closeConfirmBuyModal(); });

function closeReplaceModal() { if (confirmReplaceModal) confirmReplaceModal.classList.remove('open'); }
if (confirmReplaceModal) confirmReplaceModal.addEventListener('click', (e) => { if (e.target === confirmReplaceModal) closeReplaceModal(); });

function goToInventoryToFreeze() {
    closeReplaceModal();
    openProfileModal();
}

async function executePurchase(replace = false) {
    const currentUser = localStorage.getItem('mwc_current_user');
    const errBox = replace ? document.getElementById('confirm-replace-error') : document.getElementById('confirm-buy-error');
    const btn = replace ? document.getElementById('confirm-replace-btn') : document.getElementById('confirm-ok-btn');

    if (!currentUser || !currentSelectedProduct) return;

    if (btn) btn.disabled = true;
    const oldText = btn ? btn.innerText : '';
    if (btn) btn.innerText = 'Покупка...';
    if (errBox) errBox.innerText = '';

    const { data, error } = await callRpc('mwc_buy_item', {
        p_username: currentUser,
        p_item_id: currentSelectedProduct.id,
        p_replace: replace
    });

    if (btn) {
        btn.disabled = false;
        btn.innerText = oldText;
    }

    if (error) {
        if (errBox) errBox.innerText = `Ошибка сервера: ${error.message || error.code || 'проверьте RPC mwc_buy_item'}`;
        return;
    }

    if (data && data.need_confirm_replace) {
        closeConfirmBuyModal();
        const repErr = document.getElementById('confirm-replace-error');
        if (repErr) repErr.innerText = '';
        document.getElementById('confirm-replace-text').innerHTML =
            `У вас уже есть привилегия <strong>${data.current_priv}</strong>! При покупке <strong>${data.new_priv}</strong> текущая пропадёт и заменится на новую — или сначала заморозьте её в инвентаре.`;
        if (confirmReplaceModal) confirmReplaceModal.classList.add('open');
        return;
    }

    if (!data || !data.ok) {
        if (errBox) errBox.innerText = (data && data.error) ? data.error : 'Ошибка при покупке!';
        return;
    }

    currentProfile.wc = data.wc;
    currentProfile.rank = data.rank || '';
    currentProfile.inventory = Array.isArray(data.inventory) ? data.inventory : [];

    renderAuthAndProfileUI(currentUser);
    closeConfirmBuyModal();
    closeReplaceModal();
    showToast(`Вы успешно купили ${data.bought_name}!`);
    openProfileModal();
}

// === ПРОФИЛЬ, ИНВЕНТАРЬ, ЗАМОРОЗКА И УДАЛЕНИЕ ===
const profileModal = document.getElementById('profile-modal');
const invActionModal = document.getElementById('inv-action-modal');
const invConfirmModal = document.getElementById('inv-confirm-modal');

function openProfileModal() {
    const currentUser = localStorage.getItem('mwc_current_user');
    if (!currentUser) {
        openAuthModal('login');
        return;
    }
    renderProfileModal(currentUser);
    if (profileModal) profileModal.classList.add('open');
}

function closeProfileModal() { if (profileModal) profileModal.classList.remove('open'); }
if (profileModal) profileModal.addEventListener('click', (e) => { if (e.target === profileModal) closeProfileModal(); });

function renderProfileModal(username) {
    document.getElementById('profile-big-avatar').src = `https://minotar.net/avatar/${username}/64.png`;
    document.getElementById('profile-username').innerText = username;
    document.getElementById('profile-wc').innerText = `${currentProfile.wc} WC`;

    const badgeEl = document.getElementById('profile-rank-badge');
    if (currentProfile.rank) {
        badgeEl.style.display = 'inline-block';
        badgeEl.innerText = `[${currentProfile.rank}]`;
        badgeEl.className = `rank-badge ${currentProfile.rank.toLowerCase()}`;
    } else {
        badgeEl.style.display = 'none';
    }

    const invList = document.getElementById('inventory-list');
    if (!currentProfile.inventory || currentProfile.inventory.length === 0) {
        invList.innerHTML = `<div class="inv-empty">У вас пока нет покупок.</div>`;
    } else {
        invList.innerHTML = currentProfile.inventory
            .map((item, idx) => ({ item, idx }))
            .reverse()
            .map(({ item, idx }) => {
                const isPriv = item.id === 'vip' || item.id === 'premium';
                const isRozban = item.id === 'rozban';
                const isFrozen = Boolean(item.frozen);
                const statusTag = isPriv
                    ? (isFrozen
                        ? `<span class="inv-frozen-tag">❄️ ЗАМОРОЖЕНО</span>`
                        : `<span class="inv-active-tag">АКТИВНА</span>`)
                    : (isRozban ? `<span class="inv-active-tag">НАВСЕГДА</span>` : '');
                const subText = isPriv
                    ? `${item.date || 'Куплено на сайте'} • Нажмите для действий`
                    : (isRozban ? `${item.date || 'Куплено на сайте'} • Куплено (1/1)` : (item.date || 'Куплено на сайте'));
                const clickAttr = isPriv ? `onclick="openInvActionModal(${idx})"` : '';
                return `
                    <div class="inv-item ${item.id || ''} ${isFrozen ? 'frozen' : ''} ${isPriv ? 'clickable' : ''}" ${clickAttr}>
                        <div class="inv-item-left">
                            <div class="inv-item-name-row">
                                <span class="inv-item-name ${item.id ? item.id + '-color' : ''}">${item.name}</span>
                                ${statusTag}
                            </div>
                            <span class="inv-item-date">${subText}</span>
                        </div>
                        <div class="inv-item-price">${item.price} WC</div>
                    </div>
                `;
            }).join('');
    }
}

function openInvActionModal(idx) {
    const item = currentProfile.inventory[idx];
    if (!item || (item.id !== 'vip' && item.id !== 'premium')) return;

    selectedInvIndex = idx;
    const isFrozen = Boolean(item.frozen);

    document.getElementById('inv-action-error').innerText = '';
    document.getElementById('inv-action-title').innerText = item.name.toUpperCase();
    document.getElementById('inv-action-desc').innerHTML = isFrozen
        ? `Привилегия <strong>${item.name}</strong> сейчас <strong>заморожена</strong> (приписка скрыта).`
        : `Привилегия <strong>${item.name}</strong> сейчас <strong>активна</strong>.`;

    document.getElementById('inv-freeze-btn').innerText = isFrozen
        ? '🔓 Разморозить (вернуть приписку)'
        : '❄️ Заморозить (скрыть приписку)';

    if (invActionModal) invActionModal.classList.add('open');
}

function closeInvActionModal() { if (invActionModal) invActionModal.classList.remove('open'); }
if (invActionModal) invActionModal.addEventListener('click', (e) => { if (e.target === invActionModal) closeInvActionModal(); });

function askInvConfirm(action) {
    const item = currentProfile.inventory[selectedInvIndex];
    if (!item) return;

    pendingInvAction = action;
    const isFrozen = Boolean(item.frozen);
    document.getElementById('inv-confirm-error').innerText = '';

    if (action === 'freeze') {
        document.getElementById('inv-confirm-text').innerHTML = isFrozen
            ? `Вы уверены, что хотите <strong>разморозить</strong> <strong>${item.name}</strong>? Приписка снова появится на сайте.`
            : `Вы уверены, что хотите <strong>заморозить</strong> <strong>${item.name}</strong>? Приписка пропадёт до разморозки.`;
    } else {
        document.getElementById('inv-confirm-text').innerHTML =
            `Вы уверены, что хотите навсегда <strong>убрать ${item.name}</strong> из инвентаря? Приписка пропадёт.`;
    }

    closeInvActionModal();
    if (invConfirmModal) invConfirmModal.classList.add('open');
}

function closeInvConfirmModal() { if (invConfirmModal) invConfirmModal.classList.remove('open'); }
if (invConfirmModal) invConfirmModal.addEventListener('click', (e) => { if (e.target === invConfirmModal) closeInvConfirmModal(); });

async function executeInvAction() {
    const currentUser = localStorage.getItem('mwc_current_user');
    const errBox = document.getElementById('inv-confirm-error');
    const okBtn = document.getElementById('inv-confirm-ok-btn');

    if (!currentUser || selectedInvIndex === null || !pendingInvAction) return;

    if (okBtn) okBtn.disabled = true;
    if (errBox) errBox.innerText = '';

    const rpcName = pendingInvAction === 'freeze' ? 'mwc_toggle_freeze' : 'mwc_remove_item';
    const { data, error } = await callRpc(rpcName, {
        p_username: currentUser,
        p_index: selectedInvIndex
    });

    if (okBtn) okBtn.disabled = false;

    if (error || !data || !data.ok) {
        if (errBox) errBox.innerText = (data && data.error) ? data.error : (error?.message || 'Ошибка выполнения действия!');
        return;
    }

    currentProfile.rank = data.rank || '';
    currentProfile.inventory = Array.isArray(data.inventory) ? data.inventory : [];

    renderAuthAndProfileUI(currentUser);
    renderProfileModal(currentUser);
    closeInvConfirmModal();
    showToast(pendingInvAction === 'freeze' ? 'Статус привилегии обновлён!' : 'Привилегия убрана из инвентаря!');
}

// === МОДАЛЬНОЕ ОКНО ПОПОЛНЕНИЯ WC С КАЛЬКУЛЯТОРОМ И ПРОВЕРКОЙ ===
const topupModal = document.getElementById('topup-modal');
const topupSelectedItem = document.getElementById('topup-selected-item');

function openTopupModal(itemName = null) {
    if (topupSelectedItem) {
        topupSelectedItem.innerHTML = itemName
            ? `Покупка: <strong>${itemName}</strong> • Выберите способ оплаты`
            : `Выберите способ оплаты и введите сумму <strong>WC</strong>`;
    }
    selectPayMethod(selectedPayMethod);
    updateTopupCalc();
    if (topupModal) topupModal.classList.add('open');
}

function closeTopupModal() { if (topupModal) topupModal.classList.remove('open'); }
if (topupModal) topupModal.addEventListener('click', (e) => { if (e.target === topupModal) closeTopupModal(); });

function selectPayMethod(method) {
    if (!PAY_METHODS[method]) return;
    selectedPayMethod = method;
    document.querySelectorAll('.pay-method-card').forEach(card => {
        card.classList.toggle('active', card.dataset.method === method);
    });
    updateTopupCalc();
}

function setTopupAmount(amount) {
    const input = document.getElementById('topup-wc-input');
    if (input) input.value = amount;
    updateTopupCalc();
}

function formatPrice(val) {
    const rounded = Math.round(val * 100) / 100;
    return Number.isInteger(rounded) ? rounded.toString() : rounded.toFixed(2);
}

function validateTopupAmount(rawValue) {
    const trimmed = String(rawValue).trim();
    if (!trimmed) return { ok: false, error: 'Введите сумму пополнения (минимум 50 WC).' };
    const num = Number(trimmed);
    if (!Number.isFinite(num) || !Number.isInteger(num)) return { ok: false, error: 'Введите целое число WC.' };
    if (num < 50) return { ok: false, error: 'Минимальная сумма пополнения — 50 WC.' };
    if (num <= 500 && num % 10 !== 0) {
        return { ok: false, error: 'До 500 WC можно выбирать только круглые числа (50, 60, 100, 200...). Любое число доступно от 501 WC!' };
    }
    return { ok: true, value: num };
}

function updateTopupCalc() {
    const input = document.getElementById('topup-wc-input');
    const out = document.getElementById('topup-total-price');
    const errEl = document.getElementById('topup-error');
    const submitBtn = document.getElementById('topup-submit-btn');

    if (!input || !out || !errEl) return;

    const method = PAY_METHODS[selectedPayMethod];
    const check = validateTopupAmount(input.value);

    if (!check.ok) {
        errEl.innerText = check.error;
        out.innerText = '—';
        if (submitBtn) submitBtn.disabled = true;
        return;
    }

    errEl.innerText = '';
    if (submitBtn) submitBtn.disabled = false;
    const total = (check.value / 200) * method.ratePer200;
    out.innerText = `${formatPrice(total)} ${method.unit}`;
}

function sendTopupToTelegram() {
    const input = document.getElementById('topup-wc-input');
    const errEl = document.getElementById('topup-error');
    const check = validateTopupAmount(input ? input.value : '');

    if (!check.ok) {
        if (errEl) errEl.innerText = check.error;
        showToast(check.error);
        return;
    }

    const wc = check.value;
    const method = PAY_METHODS[selectedPayMethod];
    const total = (wc / 200) * method.ratePer200;
    const nick = localStorage.getItem('mwc_current_user') || 'не указан';
    const msg = `Привет! Хочу пополнить ${wc} WC на ник ${nick}. Способ оплаты: ${method.name}. К оплате: ${formatPrice(total)} ${method.unit}`;

    navigator.clipboard.writeText(msg).then(() => {
        showToast('Заявка скопирована! Вставьте её в чат с @bosrut');
    }).catch(() => {});

    window.open('https://t.me/bosrut', '_blank');
}

// === АВТОРИЗАЦИЯ И РЕГИСТРАЦИЯ ===
const authModal = document.getElementById('auth-modal');
const loginForm = document.getElementById('login-form');
const registerForm = document.getElementById('register-form');
const tabBtnLogin = document.getElementById('tab-btn-login');
const tabBtnRegister = document.getElementById('tab-btn-register');

function openAuthModal(mode = 'login') {
    if (!authModal) return;
    authModal.classList.add('open');
    switchAuthMode(mode);
}

function closeAuthModal() {
    if (!authModal) return;
    authModal.classList.remove('open');
    const lErr = document.getElementById('login-error');
    const rErr = document.getElementById('reg-error');
    if (lErr) lErr.innerText = '';
    if (rErr) rErr.innerText = '';
}
if (authModal) authModal.addEventListener('click', (e) => { if (e.target === authModal) closeAuthModal(); });

function switchAuthMode(mode) {
    const lErr = document.getElementById('login-error');
    const rErr = document.getElementById('reg-error');
    if (lErr) lErr.innerText = '';
    if (rErr) rErr.innerText = '';
    if (mode === 'login') {
        loginForm?.classList.add('active');
        registerForm?.classList.remove('active');
        tabBtnLogin?.classList.add('active');
        tabBtnRegister?.classList.remove('active');
    } else {
        registerForm?.classList.add('active');
        loginForm?.classList.remove('active');
        tabBtnRegister?.classList.add('active');
        tabBtnLogin?.classList.remove('active');
    }
}

async function handleRegister(e) {
    e.preventDefault();
    const username = document.getElementById('reg-username').value.trim();
    const pass = document.getElementById('reg-password').value;
    const passConfirm = document.getElementById('reg-password-confirm').value;
    const errBox = document.getElementById('reg-error');

    if (!username) { errBox.innerText = 'Введите никнейм!'; return; }
    if (pass !== passConfirm) { errBox.innerText = 'Пароли не совпадают!'; return; }

    const { data, error } = await callRpc('mwc_register', { p_username: username, p_password: pass });
    if (error) {
        errBox.innerText = `Ошибка регистрации: ${error.message}`;
        return;
    }
    if (!data || !data.ok) {
        errBox.innerText = (data && data.error) ? data.error : 'Ошибка регистрации!';
        return;
    }

    localStorage.setItem('mwc_current_user', data.username);
    currentProfile = { wc: 0, rank: '', inventory: [] };
    renderAuthAndProfileUI(data.username);
    closeAuthModal();
    showToast(`Аккаунт ${data.username} создан!`);
}

async function handleLogin(e) {
    e.preventDefault();
    const username = document.getElementById('login-username').value.trim();
    const pass = document.getElementById('login-password').value;
    const errBox = document.getElementById('login-error');

    if (!username || !pass) { errBox.innerText = 'Введите никнейм и пароль!'; return; }

    const { data, error } = await callRpc('mwc_login', { p_username: username, p_password: pass });
    if (error) {
        errBox.innerText = `Ошибка входа: ${error.message}`;
        return;
    }
    if (!data || !data.ok) {
        errBox.innerText = (data && data.error) ? data.error : 'Неверный никнейм или пароль!';
        return;
    }

    localStorage.setItem('mwc_current_user', data.username);
    currentProfile = {
        wc: typeof data.wc === 'number' ? data.wc : 0,
        rank: data.rank || '',
        inventory: Array.isArray(data.inventory) ? data.inventory : []
    };
    renderAuthAndProfileUI(data.username);
    closeAuthModal();
    showToast(`С возвращением, ${data.username}!`);
}

function logoutUser() {
    localStorage.removeItem('mwc_current_user');
    currentProfile = { wc: 0, rank: '', inventory: [] };
    closeProfileModal();
    renderAuthAndProfileUI(null);
    showToast('Вы вышли из аккаунта');
}

async function updateAuthUI() {
    const currentUser = localStorage.getItem('mwc_current_user');
    if (currentUser) {
        const { data, error } = await callRpc('mwc_get_profile', { p_username: currentUser });
        if (!error && data && data.ok) {
            currentProfile = {
                wc: typeof data.wc === 'number' ? data.wc : 0,
                rank: data.rank || '',
                inventory: Array.isArray(data.inventory) ? data.inventory : []
            };
        }
    }
    renderAuthAndProfileUI(currentUser);
}

function renderAuthAndProfileUI(currentUser) {
    const headerBox = document.getElementById('auth-header-box');
    const wcPill = document.getElementById('wc-pill');
    const wcBalance = document.getElementById('wc-balance');
    const shopMyBalance = document.getElementById('shop-my-balance');
    const shopHint = document.getElementById('shop-user-hint');
    const chatHint = document.getElementById('chat-user-hint');

    if (currentUser) {
        if (wcPill) wcPill.style.display = 'flex';
        if (wcBalance) wcBalance.innerText = currentProfile.wc;
        if (shopMyBalance) shopMyBalance.innerHTML = `Баланс: <strong>${currentProfile.wc} WC</strong>`;

        const rankHtml = currentProfile.rank
            ? `<span class="rank-badge ${currentProfile.rank.toLowerCase()}">[${currentProfile.rank}]</span>`
            : '';

        if (headerBox) {
            headerBox.innerHTML = `
                <div class="user-profile-pill" onclick="openProfileModal()" title="Открыть профиль и инвентарь">
                    <img class="user-avatar" src="https://minotar.net/avatar/${currentUser}/32.png" alt="skin">
                    ${rankHtml}
                    <span class="user-name">${currentUser}</span>
                </div>
            `;
        }
        if (shopHint) shopHint.innerText = `Покупки с баланса будут выданы на ник: ${currentUser}`;
        if (chatHint) chatHint.innerHTML = `Вы вошли в чат как ${rankHtml} <strong>${currentUser}</strong>`;
    } else {
        if (wcPill) wcPill.style.display = 'none';
        if (shopMyBalance) shopMyBalance.innerHTML = `Баланс: <strong>0 WC</strong>`;
        if (headerBox) headerBox.innerHTML = `<button class="auth-open-btn" onclick="openAuthModal('login')">Войти</button>`;
        if (shopHint) shopHint.innerText = 'Авторизуйтесь, чтобы покупать привилегии с баланса WC.';
        if (chatHint) chatHint.innerText = 'Войдите в аккаунт, чтобы писать сообщения в общий чат MyWolfClan.';
    }
}

updateAuthUI();

// === ПАРАЛЛАКС ФОНА ===
const bgLayer = document.getElementById('parallax-bg');
if (bgLayer) {
    document.addEventListener('mousemove', (e) => {
        const x = (window.innerWidth / 2 - e.pageX) / 45;
        const y = (window.innerHeight / 2 - e.pageY) / 45;
        bgLayer.style.transform = `scale(1.06) translate(${x}px, ${y}px)`;
    });
}

// === ЧАСТИЦЫ ===
const canvas = document.getElementById('mc-particles');
if (canvas) {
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
        constructor() { this.reset(); }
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

    for (let i = 0; i < 65; i++) particles.push(new Particle());

    function animateParticles() {
        ctx.clearRect(0, 0, width, height);
        particles.forEach(p => { p.update(); p.draw(); });
        requestAnimationFrame(animateParticles);
    }
    animateParticles();
}

// === БАЗОВАЯ ЗАЩИТА ОТ СЛУЧАЙНОГО КОПИРОВАНИЯ ===
document.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('keydown', (e) => {
    if (e.key === 'F12') e.preventDefault();
    if (e.ctrlKey && e.shiftKey && ['I', 'i', 'J', 'j', 'C', 'c'].includes(e.key)) e.preventDefault();
    if (e.ctrlKey && ['U', 'u', 'S', 's'].includes(e.key)) e.preventDefault();
});
