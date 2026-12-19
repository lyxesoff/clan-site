// === НАСТРОЙКА SUPABASE И WEBHOOK ===
const SUPABASE_URL = 'https://ntagllppgbsceqhqmhzz.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_eUF2aV7WWmK_oaWxrgbeSw_7AIiJxuA';
const BOT_WEBHOOK_URL = 'https://clansitebot.onrender.com/api/donate-notify';

const isSupabaseReady =
    window.supabase &&
    SUPABASE_URL.startsWith('http') &&
    SUPABASE_ANON_KEY.length > 20;

const sb = isSupabaseReady
    ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    : null;

const PAY_METHODS = {
    stars: { name: 'Звёзды Telegram', ratePer200: 100, unit: '⭐ Telegram Stars' },
    card: { name: 'Банковская карта (только Укр)', ratePer200: 75, unit: 'грн' },
    funpay: { name: 'FunPay', ratePer200: 175, unit: 'руб' }
};

let selectedPayMethod = 'stars';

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
    },
    cmd_heal: {
        id: 'cmd_heal',
        name: 'Команда /heal',
        price: 79,
        duration: 'Навсегда',
        img: 'fotki/vip.png',
        color: '#38bdf8',
        glow: 'rgba(56, 189, 248, 0.35)',
        features: [
            'Мгновенно восстанавливает здоровье и голод',
            'Кулдаун: 60 секунд'
        ]
    },
    cmd_enderchest: {
        id: 'cmd_enderchest',
        name: 'Команда /enderchest',
        price: 119,
        duration: 'Навсегда',
        img: 'fotki/premium.png',
        color: '#38bdf8',
        glow: 'rgba(56, 189, 248, 0.35)',
        features: [
            'Открывает эндер-сундук из любой точки мира',
            'Удобно для PvP и рейдов'
        ]
    },
    cmd_nick: {
        id: 'cmd_nick',
        name: 'Команда /nick',
        price: 149,
        duration: 'Навсегда',
        img: 'fotki/vip.png',
        color: '#38bdf8',
        glow: 'rgba(56, 189, 248, 0.35)',
        features: [
            'Позволяет сменить отображаемый ник в чате',
            'Поддержка цветов и форматирования'
        ]
    }
};

const SHOP_CASES = {
    starter: {
        id: 'case_starter',
        name: 'Кейс Стартовый',
        price: 99,
        drops: ['150 WC', 'Команда /heal', '300 WC', 'VIP (7д)', '500 WC']
    },
    wolf: {
        id: 'case_wolf',
        name: 'Кейс Волка',
        price: 249,
        drops: ['VIP', 'Команда /enderchest', '600 WC', 'Команда /nick', 'Premium (14д)']
    },
    royal: {
        id: 'case_royal',
        name: 'Королевский кейс',
        price: 499,
        drops: ['Premium', 'VIP + 500 WC', '1200 WC', 'Команда /nick', 'Разбан']
    }
};

let currentSelectedProduct = null;
let currentCaseKey = null;
let isCaseSpinning = false;
let currentProfile = { wc: 0, rank: '', inventory: [] };
let selectedInvIndex = null;
let pendingInvAction = null;

function createOrderId() {
    return `ord_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function hasRozban() {
    return Array.isArray(currentProfile.inventory) && currentProfile.inventory.some(item => item.id === 'rozban');
}

function isValidMinecraftNick(nick) {
    return /^[A-Za-z0-9_]{3,16}$/.test(nick);
}

const navButtons = document.querySelectorAll('.nav-btn');
const sections = document.querySelectorAll('.tab-section');
const navLinks = document.getElementById('nav-links');
const burger = document.getElementById('burger');

function switchTab(tabName) {
    navButtons.forEach(btn => btn.classList.toggle('active', btn.dataset.tab === tabName));
    sections.forEach(sec => sec.classList.toggle('active', sec.id === `tab-${tabName}`));
    navLinks.classList.remove('open');
}

navButtons.forEach(btn => btn.addEventListener('click', () => switchTab(btn.dataset.tab)));
burger.addEventListener('click', () => navLinks.classList.toggle('open'));

function selectShopCategory(category, shouldScroll = false) {
    document.querySelectorAll('.shop-cat-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.cat === category);
    });

    const blocks = document.querySelectorAll('.shop-category-block');
    blocks.forEach(block => {
        const match = category === 'all' || block.dataset.cat === category;
        block.classList.toggle('hidden', !match);
    });

    if (shouldScroll && category !== 'all') {
        const target = document.getElementById(`shop-sec-${category}`);
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
}

function showToast(message) {
    const toast = document.getElementById('toast');
    toast.innerText = message;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 3000);
}

function copyIP() {
    const ipText = document.getElementById('server-ip').innerText;
    const statusIcon = document.getElementById('copy-status');
    navigator.clipboard.writeText(ipText).then(() => {
        statusIcon.innerText = '✅';
        showToast('IP скопирован в буфер обмена!');
        setTimeout(() => { statusIcon.innerText = '📋'; }, 2500);
    });
}

async function sendPurchaseToTgBot(payload) {
    const res = await fetch(BOT_WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });
    if (!res.ok) return { ok: false, error: 'Webhook failed' };
    return res.json();
}

const caseModal = document.getElementById('case-modal');

function openCaseModal(caseKey) {
    const c = SHOP_CASES[caseKey];
    if (!c) return;
    currentCaseKey = caseKey;

    document.getElementById('case-modal-title').innerText = c.name.toUpperCase();
    document.getElementById('case-modal-price').innerText = `Цена открытия: ${c.price} WC`;
    document.getElementById('case-result-box').style.display = 'none';

    const reel = document.getElementById('case-reel');
    reel.style.transition = 'none';
    reel.style.transform = 'translateX(0px)';

    const items = [];
    for (let i = 0; i < 24; i++) {
        items.push(c.drops[i % c.drops.length]);
    }
    reel.innerHTML = items.map(label => `<div class="case-slot">${label}</div>`).join('');

    caseModal.classList.add('open');
}

function closeCaseModal() {
    if (isCaseSpinning) return;
    caseModal.classList.remove('open');
}
caseModal.addEventListener('click', (e) => { if (e.target === caseModal) closeCaseModal(); });

async function spinCase() {
    if (isCaseSpinning || !currentCaseKey) return;
    const c = SHOP_CASES[currentCaseKey];
    const currentUser = localStorage.getItem('mwc_current_user');

    if (!currentUser) {
        closeCaseModal();
        openAuthModal('login');
        showToast('Сначала войдите в аккаунт!');
        return;
    }

    if (currentProfile.wc < c.price) {
        showToast(`Недостаточно WC! Нужно ${c.price} WC`);
        return;
    }

    isCaseSpinning = true;
    const spinBtn = document.getElementById('case-spin-btn');
    spinBtn.disabled = true;
    spinBtn.innerText = 'Крутится...';

    currentProfile.wc -= c.price;
    renderAuthAndProfileUI(currentUser);

    const winIndex = 17;
    const winLabel = c.drops[Math.floor(Math.random() * c.drops.length)];
    const reel = document.getElementById('case-reel');
    const slots = Array.from({ length: 24 }, (_, idx) =>
        idx === winIndex ? winLabel : c.drops[idx % c.drops.length]
    );
    reel.innerHTML = slots.map(label => `<div class="case-slot">${label}</div>`).join('');

    requestAnimationFrame(() => {
        reel.style.transition = 'transform 3.2s cubic-bezier(0.12, 0.82, 0.22, 1)';
        reel.style.transform = `translateX(-${winIndex * 157 - 160}px)`;
    });

    setTimeout(async () => {
        const orderId = createOrderId();
        currentProfile.inventory.push({
            order_id: orderId,
            id: c.id,
            name: `${c.name}: ${winLabel}`,
            price: c.price,
            date: new Date().toLocaleDateString('ru-RU'),
            frozen: false
        });
        renderAuthAndProfileUI(currentUser);

        const resBox = document.getElementById('case-result-box');
        resBox.style.display = 'block';
        document.getElementById('case-result-text').innerText = `Выпало: ${winLabel} (заказ ${orderId})`;

        try {
            await sendPurchaseToTgBot({
                order_id: orderId,
                account: currentUser,
                nick: currentUser,
                item: `${c.id}_${winLabel}`,
                price: c.price,
                replace: false
            });
        } catch (_) {}

        isCaseSpinning = false;
        spinBtn.disabled = false;
        spinBtn.innerText = 'Открыть ещё раз';
        showToast(`Выпало: ${winLabel}!`);
    }, 3300);
}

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

    document.getElementById('pm-features').innerHTML = item.features.map(f => `<li>${f}</li>`).join('');

    const imgEl = document.getElementById('pm-img');
    const fallbackEl = document.getElementById('pm-img-fallback');
    imgEl.style.display = 'block';
    fallbackEl.style.display = 'none';
    fallbackEl.innerText = item.name.toUpperCase();
    fallbackEl.style.color = item.color;
    imgEl.src = item.img;

    productModal.classList.add('open');
}

function closeProductModal() { productModal.classList.remove('open'); }
productModal.addEventListener('click', (e) => { if (e.target === productModal) closeProductModal(); });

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

    const nickInput = document.getElementById('confirm-mc-nick');
    if (nickInput) nickInput.value = currentUser;

    document.getElementById('confirm-buy-error').innerText = '';
    document.getElementById('confirm-buy-text').innerHTML =
        `Вы уверены, что хотите купить <strong>${currentSelectedProduct.name}</strong> за <strong>${currentSelectedProduct.price} WC</strong>?`;
    document.getElementById('confirm-balance-info').innerHTML =
        `Ваш текущий баланс: <strong>${currentProfile.wc} WC</strong>`;

    closeProductModal();
    confirmBuyModal.classList.add('open');
}

function closeConfirmBuyModal() { confirmBuyModal.classList.remove('open'); }
confirmBuyModal.addEventListener('click', (e) => { if (e.target === confirmBuyModal) closeConfirmBuyModal(); });

function closeReplaceModal() { confirmReplaceModal.classList.remove('open'); }
confirmReplaceModal.addEventListener('click', (e) => { if (e.target === confirmReplaceModal) closeReplaceModal(); });

function goToInventoryToFreeze() {
    closeReplaceModal();
    openProfileModal();
}

async function executePurchase(replace = false) {
    const currentUser = localStorage.getItem('mwc_current_user');
    const nickInput = document.getElementById('confirm-mc-nick');
    const mcNick = (nickInput ? nickInput.value : currentUser || '').trim();
    const errBox = replace ? document.getElementById('confirm-replace-error') : document.getElementById('confirm-buy-error');
    const btn = replace ? document.getElementById('confirm-replace-btn') : document.getElementById('confirm-ok-btn');

    if (!currentSelectedProduct) return;

    if (!isValidMinecraftNick(mcNick)) {
        errBox.innerText = 'Введите корректный ник Minecraft (3–16 символов: A-Z, 0-9, _).';
        return;
    }

    btn.disabled = true;
    const oldText = btn.innerText;
    btn.innerText = 'Отправка...';
    errBox.innerText = '';

    const orderId = createOrderId();

    try {
        const tgRes = await sendPurchaseToTgBot({
            order_id: orderId,
            account: currentUser || mcNick,
            nick: mcNick,
            item: currentSelectedProduct.id,
            price: currentSelectedProduct.price,
            replace
        });

        btn.disabled = false;
        btn.innerText = oldText;

        if (!tgRes || !tgRes.ok) {
            errBox.innerText = 'Не удалось отправить заявку в Telegram-бот!';
            return;
        }

        if (currentProfile.wc >= currentSelectedProduct.price) {
            currentProfile.wc -= currentSelectedProduct.price;
            currentProfile.inventory.push({
                order_id: orderId,
                id: currentSelectedProduct.id,
                name: currentSelectedProduct.name,
                price: currentSelectedProduct.price,
                date: new Date().toLocaleDateString('ru-RU'),
                frozen: false
            });
            if (currentSelectedProduct.id === 'vip' || currentSelectedProduct.id === 'premium') {
                currentProfile.rank = currentSelectedProduct.name.toUpperCase();
            }
            if (currentUser) renderAuthAndProfileUI(currentUser);
        }

        closeConfirmBuyModal();
        closeReplaceModal();
        showToast(`Заявка ${orderId} на ${mcNick} (${currentSelectedProduct.name}) отправлена в Telegram!`);
    } catch (_) {
        btn.disabled = false;
        btn.innerText = oldText;
        errBox.innerText = 'Ошибка соединения с ботом!';
    }
}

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
    profileModal.classList.add('open');
}

function closeProfileModal() { profileModal.classList.remove('open'); }
profileModal.addEventListener('click', (e) => { if (e.target === profileModal) closeProfileModal(); });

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

    invActionModal.classList.add('open');
}

function closeInvActionModal() { invActionModal.classList.remove('open'); }
invActionModal.addEventListener('click', (e) => { if (e.target === invActionModal) closeInvActionModal(); });

function askInvConfirm(action) {
    const item = currentProfile.inventory[selectedInvIndex];
    if (!item) return;

    pendingInvAction = action;
    const isFrozen = Boolean(item.frozen);
    document.getElementById('inv-confirm-error').innerText = '';

    if (action === 'freeze') {
        document.getElementById('inv-confirm-text').innerHTML = isFrozen
            ? `Вы уверены, что хотите <strong>разморозить</strong> <strong>${item.name}</strong>?`
            : `Вы уверены, что хотите <strong>заморозить</strong> <strong>${item.name}</strong>?`;
    } else {
        document.getElementById('inv-confirm-text').innerHTML =
            `Вы уверены, что хотите навсегда <strong>убрать ${item.name}</strong> из инвентаря?`;
    }

    closeInvActionModal();
    invConfirmModal.classList.add('open');
}

function closeInvConfirmModal() { invConfirmModal.classList.remove('open'); }
invConfirmModal.addEventListener('click', (e) => { if (e.target === invConfirmModal) closeInvConfirmModal(); });

async function executeInvAction() {
    const currentUser = localStorage.getItem('mwc_current_user');
    const item = currentProfile.inventory[selectedInvIndex];
    if (!currentUser || !item) return;

    if (pendingInvAction === 'freeze') {
        item.frozen = !item.frozen;
    } else {
        currentProfile.inventory.splice(selectedInvIndex, 1);
    }

    const activePriv = currentProfile.inventory.find(i => (i.id === 'vip' || i.id === 'premium') && !i.frozen);
    currentProfile.rank = activePriv ? activePriv.name.toUpperCase() : '';

    renderAuthAndProfileUI(currentUser);
    renderProfileModal(currentUser);
    closeInvConfirmModal();
    showToast('Статус обновлён!');
}

const topupModal = document.getElementById('topup-modal');
const topupSelectedItem = document.getElementById('topup-selected-item');

function openTopupModal(itemName = null) {
    topupSelectedItem.innerHTML = itemName
        ? `Покупка: <strong>${itemName}</strong> • Выберите способ оплаты`
        : `Выберите способ оплаты и введите сумму <strong>WC</strong>`;
    selectPayMethod(selectedPayMethod);
    updateTopupCalc();
    topupModal.classList.add('open');
}

function closeTopupModal() { topupModal.classList.remove('open'); }
topupModal.addEventListener('click', (e) => { if (e.target === topupModal) closeTopupModal(); });

function selectPayMethod(method) {
    if (!PAY_METHODS[method]) return;
    selectedPayMethod = method;
    document.querySelectorAll('.pay-method-card').forEach(card => {
        card.classList.toggle('active', card.dataset.method === method);
    });
    updateTopupCalc();
}

function setTopupAmount(amount) {
    document.getElementById('topup-wc-input').value = amount;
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
        return { ok: false, error: 'До 500 WC можно выбирать только круглые числа (50, 60, 100, 200...).' };
    }
    return { ok: true, value: num };
}

function updateTopupCalc() {
    const input = document.getElementById('topup-wc-input');
    const out = document.getElementById('topup-total-price');
    const errEl = document.getElementById('topup-error');
    const submitBtn = document.getElementById('topup-submit-btn');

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
    const check = validateTopupAmount(input.value);

    if (!check.ok) {
        errEl.innerText = check.error;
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
authModal.addEventListener('click', (e) => { if (e.target === authModal) closeAuthModal(); });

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

async function handleRegister(e) {
    e.preventDefault();
    const username = document.getElementById('reg-username').value.trim();
    const pass = document.getElementById('reg-password').value;
    const passConfirm = document.getElementById('reg-password-confirm').value;
    const errBox = document.getElementById('reg-error');

    if (pass !== passConfirm) { errBox.innerText = 'Пароли не совпадают!'; return; }
    if (!isValidMinecraftNick(username)) { errBox.innerText = 'Некорректный ник!'; return; }

    localStorage.setItem('mwc_current_user', username);
    currentProfile = { wc: 0, rank: '', inventory: [] };
    renderAuthAndProfileUI(username);
    closeAuthModal();
    showToast(`Аккаунт ${username} создан!`);
}

async function handleLogin(e) {
    e.preventDefault();
    const username = document.getElementById('login-username').value.trim();
    const errBox = document.getElementById('login-error');

    if (!isValidMinecraftNick(username)) { errBox.innerText = 'Некорректный ник!'; return; }

    localStorage.setItem('mwc_current_user', username);
    if (!currentProfile.wc) currentProfile.wc = 2222;
    renderAuthAndProfileUI(username);
    closeAuthModal();
    showToast(`С возвращением, ${username}!`);
}

function logoutUser() {
    localStorage.removeItem('mwc_current_user');
    currentProfile = { wc: 0, rank: '', inventory: [] };
    closeProfileModal();
    renderAuthAndProfileUI(null);
    showToast('Вы вышли из аккаунта');
}

function updateAuthUI() {
    const currentUser = localStorage.getItem('mwc_current_user');
    if (currentUser && !currentProfile.wc) {
        currentProfile.wc = 2222;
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
        wcPill.style.display = 'flex';
        wcBalance.innerText = currentProfile.wc;
        if (shopMyBalance) shopMyBalance.innerHTML = `Баланс: <strong>${currentProfile.wc} WC</strong>`;

        const rankHtml = currentProfile.rank
            ? `<span class="rank-badge ${currentProfile.rank.toLowerCase()}">[${currentProfile.rank}]</span>`
            : '';

        headerBox.innerHTML = `
            <div class="user-profile-pill" onclick="openProfileModal()" title="Открыть профиль и инвентарь">
                <img class="user-avatar" src="https://minotar.net/avatar/${currentUser}/32.png" alt="skin">
                ${rankHtml}
                <span class="user-name">${currentUser}</span>
            </div>
        `;
        if (shopHint) shopHint.innerText = `Покупки с баланса будут выданы на ник: ${currentUser}`;
        if (chatHint) chatHint.innerHTML = `Вы вошли в чат как ${rankHtml} <strong>${currentUser}</strong>`;
    } else {
        wcPill.style.display = 'none';
        if (shopMyBalance) shopMyBalance.innerHTML = `Баланс: <strong>0 WC</strong>`;
        headerBox.innerHTML = `<button class="auth-open-btn" onclick="openAuthModal('login')">Войти</button>`;
        if (shopHint) shopHint.innerText = 'Авторизуйтесь, чтобы покупать привилегии с баланса WC.';
        if (chatHint) chatHint.innerText = 'Войдите в аккаунт, чтобы писать сообщения в общий чат MyWolfClan.';
    }
}

updateAuthUI();

const bgLayer = document.getElementById('parallax-bg');
document.addEventListener('mousemove', (e) => {
    const x = (window.innerWidth / 2 - e.pageX) / 45;
    const y = (window.innerHeight / 2 - e.pageY) / 45;
    bgLayer.style.transform = `scale(1.06) translate(${x}px, ${y}px)`;
});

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
