const BOT_WEBHOOK_URL = 'https://clansitebot.onrender.com/api/donate-notify';
const BOT_REPORT_URL = 'https://clansitebot.onrender.com/api/report';
const ADMIN_NICKS = ['timoshka', 'lyxesoff', 'admin'];

const PAY_METHODS = {
    stars: { name: 'Звёзды Telegram', ratePer200: 100, unit: '⭐ Telegram Stars' },
    card: { name: 'Банковская карта (только Укр)', ratePer200: 75, unit: 'грн' },
    funpay: { name: 'FunPay', ratePer200: 175, unit: 'руб' }
};

let selectedPayMethod = 'stars';

const SHOP_PRODUCTS = {
    tag_wolf: { id: 'tag_wolf', name: 'Приписка [WOLF]', price: 149, once: false, color: '#ffd700', features: ['Попадает в инвентарь сайта', 'Выводится в Minecraft по кнопке «Вывести»'] },
    tag_shadow: { id: 'tag_shadow', name: 'Приписка [SHADOW]', price: 249, once: false, color: '#b84dff', features: ['Попадает в инвентарь сайта', 'Можно продать или вывести в Minecraft'] },
    tag_og: { id: 'tag_og', name: 'Приписка [OG]', price: 349, once: false, color: '#ff5757', features: ['Редкая приписка в инвентарь сайта', 'Выдача боту при нажатии «Вывести»'] },
    cmd_heal: { id: 'cmd_heal', name: 'Команда /heal', price: 79, once: true, color: '#38bdf8', features: ['Покупается только 1 раз', 'Если уже в инвентаре — доступен только вывод'] },
    cmd_enderchest: { id: 'cmd_enderchest', name: 'Команда /enderchest', price: 119, once: true, color: '#38bdf8', features: ['Покупается только 1 раз', 'Если уже в инвентаре — доступен только вывод'] },
    cmd_nick: { id: 'cmd_nick', name: 'Команда /nick', price: 149, once: true, color: '#38bdf8', features: ['Покупается только 1 раз', 'Если уже в инвентаре — доступен только вывод'] }
};

const SHOP_CASES = {
    starter: { id: 'case_starter', name: 'Кейс Стартовый', price: 99, drops: ['Приписка [WOLF]', 'Команда /heal', '150 WC', 'Приписка [SHADOW]'] },
    wolf: { id: 'case_wolf', name: 'Кейс Волка', price: 249, drops: ['Команда /enderchest', 'Приписка [SHADOW]', 'Команда /nick', '300 WC'] },
    royal: { id: 'case_royal', name: 'Королевский кейс', price: 499, drops: ['Приписка [OG]', 'Команда /nick', '600 WC', 'Приписка [WOLF]'] }
};

const STORAGE_KEY = 'mwc_state_v2';

function defaultState() {
    return {
        wc: 1500,
        inventory: [
            { uid: 'inv_1', id: 'cmd_heal', name: 'Команда /heal', price: 79, date: '19.12.2026', status: 'in_inventory' }
        ],
        ownedCommands: ['cmd_heal'],
        listings: [
            { id: 'lot_1', seller: 'WolfTrader', type: 'inventory', itemId: 'tag_wolf', title: 'Приписка [WOLF]', desc: 'Передача через маркет с чатом сделки', price: 140 },
            { id: 'lot_2', seller: 'BuilderPro', type: 'service', itemId: null, title: 'Постройка фермы железа', desc: 'Построю на сервере после оплаты в чате сделки', price: 320 }
        ],
        trades: [],
        bannedUsers: {}
    };
}

let state = loadState();
let currentSelectedProduct = null;
let currentCaseKey = null;
let isCaseSpinning = false;
let selectedInvUid = null;
let activeDealId = null;
let marketFilter = 'all';

function loadState() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return defaultState();
        const parsed = JSON.parse(raw);
        const base = defaultState();
        const merged = { ...base, ...parsed };
        if (!Array.isArray(merged.ownedCommands)) {
            merged.ownedCommands = merged.inventory
                .filter(i => String(i.id || '').startsWith('cmd_'))
                .map(i => i.id);
        }
        return merged;
    } catch (_) {
        return defaultState();
    }
}

function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function currentUser() {
    return localStorage.getItem('mwc_current_user') || '';
}

function isAdmin(user = currentUser()) {
    return ADMIN_NICKS.includes(String(user).trim().toLowerCase());
}

function isBanned(user = currentUser()) {
    return Boolean(state.bannedUsers[String(user).trim().toLowerCase()]);
}

function createId(prefix) {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function showToast(msg) {
    const t = document.getElementById('toast');
    t.innerText = msg;
    t.classList.add('show');
    setTimeout(() => t.classList.remove('show'), 3000);
}

// === ЖАЛОБА НА ИГРОКА ===
const reportModal = document.getElementById('report-modal');
function openReportModal(prefillNick = '', prefillReason = '') {
    if (prefillNick) document.getElementById('report-target-nick').value = prefillNick;
    if (prefillReason) document.getElementById('report-reason').value = prefillReason;
    document.getElementById('report-error').innerText = '';
    renderReportFilesPreview();
    reportModal.classList.add('open');
}
function closeReportModal() { reportModal.classList.remove('open'); }
reportModal.addEventListener('click', e => { if (e.target === reportModal) closeReportModal(); });

function renderReportFilesPreview() {
    const input = document.getElementById('report-files');
    const preview = document.getElementById('report-files-preview');
    const files = Array.from(input.files || []).slice(0, 5);
    if (!files.length) {
        preview.innerHTML = '';
        return;
    }
    preview.innerHTML = files.map(f => {
        const mb = (f.size / (1024 * 1024)).toFixed(1);
        return `<span class="report-file-chip">${f.name} (${mb} МБ)</span>`;
    }).join('');
}

async function handleSubmitReport(e) {
    e.preventDefault();
    const errEl = document.getElementById('report-error');
    const btn = document.getElementById('report-submit-btn');
    const targetNick = document.getElementById('report-target-nick').value.trim();
    const reason = document.getElementById('report-reason').value;
    const desc = document.getElementById('report-desc').value.trim();
    const files = Array.from(document.getElementById('report-files').files || []).slice(0, 5);

    if (!targetNick || !desc) {
        errEl.innerText = 'Укажите ник игрока и описание.';
        return;
    }

    const maxBytes = 48 * 1024 * 1024;
    for (const f of files) {
        if (f.size > maxBytes) {
            errEl.innerText = `Файл "${f.name}" слишком большой (лимит ~48 МБ).`;
            return;
        }
    }

    btn.disabled = true;
    btn.innerText = 'Отправка...';
    errEl.innerText = '';

    const reportId = createId('rep');
    const reporter = currentUser() || 'Гость';

    const fd = new FormData();
    fd.append('report_id', reportId);
    fd.append('reporter', reporter);
    fd.append('target_nick', targetNick);
    fd.append('reason', reason);
    fd.append('description', desc);
    files.forEach(f => fd.append('files', f, f.name));

    try {
        const res = await fetch(BOT_REPORT_URL, { method: 'POST', body: fd });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.ok) {
            throw new Error(data.error || 'Ошибка отправки в бота');
        }

        state.trades.unshift({
            id: reportId,
            kind: 'REPORT',
            buyer: reporter,
            seller: targetNick,
            item: `${reason}: ${desc.slice(0, 50)}`,
            price: 0,
            status: `Отправлено в ТГ (${data.files_sent || 0} файл.)`
        });
        saveState();

        document.getElementById('report-form').reset();
        renderReportFilesPreview();
        closeReportModal();
        showToast(`Жалоба #${reportId} отправлена в ТГ-бота!`);
    } catch (err) {
        errEl.innerText = err.message || 'Не удалось отправить жалобу.';
    } finally {
        btn.disabled = false;
        btn.innerText = 'Отправить жалобу в ТГ';
    }
}

// === КОМАНДЫ ТОЛЬКО 1 РАЗ ===
function hasCommandAlready(itemId) {
    if (!itemId || !SHOP_PRODUCTS[itemId]?.once) return false;
    const inInv = state.inventory.some(i => i.id === itemId);
    const inOwned = Array.isArray(state.ownedCommands) && state.ownedCommands.includes(itemId);
    const inTrades = state.trades.some(t =>
        (t.kind === 'SHOP' || t.kind === 'WITHDRAW') &&
        t.buyer === currentUser() &&
        String(t.item || '').includes(SHOP_PRODUCTS[itemId].name)
    );
    return inInv || inOwned || inTrades;
}

function refreshShopCardsUI() {
    document.querySelectorAll('#shop-sec-commands .item-card').forEach(card => {
        const onclickAttr = card.getAttribute('onclick') || '';
        const match = onclickAttr.match(/openProductModal\('([^']+)'\)/);
        if (!match) return;
        const key = match[1];
        const owned = currentUser() && hasCommandAlready(key);
        let badge = card.querySelector('.owned-badge');
        if (owned && !badge) {
            badge = document.createElement('div');
            badge.className = 'owned-badge';
            badge.style.cssText = 'margin:0 16px 14px;padding:6px 10px;border-radius:8px;background:rgba(0,255,136,0.14);border:1px solid rgba(0,255,136,0.45);color:#00ff88;font-size:12px;font-weight:800;text-align:center;';
            badge.innerText = 'В инвентаре (только вывод)';
            card.appendChild(badge);
        } else if (!owned && badge) {
            badge.remove();
        }
    });
}

function switchTab(tab) {
    if (tab === 'admin' && !isAdmin()) {
        showToast('Доступ только для администратора!');
        return;
    }
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
    document.querySelectorAll('.tab-section').forEach(s => s.classList.toggle('active', s.id === `tab-${tab}`));
    document.getElementById('nav-links').classList.remove('open');
    if (tab === 'shop') refreshShopCardsUI();
    if (tab === 'market') renderMarket();
    if (tab === 'admin') renderAdmin();
}

document.querySelectorAll('.nav-btn').forEach(btn => btn.addEventListener('click', () => switchTab(btn.dataset.tab)));
document.getElementById('burger').addEventListener('click', () => document.getElementById('nav-links').classList.toggle('open'));

function copyIP() {
    navigator.clipboard.writeText(document.getElementById('server-ip').innerText).then(() => {
        document.getElementById('copy-status').innerText = '✅';
        showToast('IP скопирован!');
        setTimeout(() => { document.getElementById('copy-status').innerText = '📋'; }, 2000);
    });
}

function selectShopCategory(cat, scroll = false) {
    document.querySelectorAll('#shop-cat-tabs .shop-cat-btn').forEach(b => b.classList.toggle('active', b.dataset.cat === cat));
    document.querySelectorAll('.shop-category-block').forEach(block => {
        block.classList.toggle('hidden', cat !== 'all' && block.dataset.cat !== cat);
    });
    refreshShopCardsUI();
    if (scroll && cat !== 'all') {
        const el = document.getElementById(`shop-sec-${cat}`);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
}

async function sendBotEvent(payload) {
    try {
        await fetch(BOT_WEBHOOK_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
    } catch (_) {}
}

// === МАГАЗИН ===
const productModal = document.getElementById('product-modal');
function openProductModal(key) {
    const item = SHOP_PRODUCTS[key];
    if (!item) return;
    currentSelectedProduct = item;
    document.getElementById('pm-title').innerText = item.name;
    document.getElementById('pm-title').style.color = item.color;
    document.getElementById('pm-price').innerText = `${item.price} WC`;
    document.getElementById('pm-name').innerText = item.name;
    document.getElementById('pm-price-text').innerText = `${item.price} WC`;
    document.getElementById('pm-img-fallback').innerText = item.name.split(' ').pop();
    document.getElementById('pm-img-fallback').style.color = item.color;
    document.getElementById('pm-features').innerHTML = item.features.map(f => `<li>✔ ${f}</li>`).join('');

    const buyBtn = document.getElementById('pm-buy-btn');
    const alreadyOwned = currentUser() && hasCommandAlready(item.id);
    if (alreadyOwned) {
        buyBtn.disabled = true;
        buyBtn.innerText = 'УЖЕ В ИНВЕНТАРЕ (ТОЛЬКО ВЫВОД)';
        buyBtn.style.opacity = '0.65';
        buyBtn.style.cursor = 'not-allowed';
    } else {
        buyBtn.disabled = false;
        buyBtn.innerText = 'КУПИТЬ В ИНВЕНТАРЬ';
        buyBtn.style.opacity = '1';
        buyBtn.style.cursor = 'pointer';
    }

    productModal.classList.add('open');
}
function closeProductModal() { productModal.classList.remove('open'); }
productModal.addEventListener('click', e => { if (e.target === productModal) closeProductModal(); });

function buyShopItemToInventory() {
    const user = currentUser();
    if (!user) { closeProductModal(); openAuthModal('login'); return; }
    if (isBanned(user)) { showToast('Ваш аккаунт забанен!'); return; }
    const item = currentSelectedProduct;
    if (!item) return;

    if (item.once && hasCommandAlready(item.id)) {
        showToast('Эта команда уже есть у тебя! Купить 2-й раз нельзя, только вывести.');
        return;
    }

    if (state.wc < item.price) { showToast(`Недостаточно WC (${item.price} WC)`); return; }

    state.wc -= item.price;
    if (item.once && !state.ownedCommands.includes(item.id)) {
        state.ownedCommands.push(item.id);
    }

    const invItem = {
        uid: createId('inv'),
        id: item.id,
        name: item.name,
        price: item.price,
        date: new Date().toLocaleDateString('ru-RU'),
        status: 'in_inventory'
    };
    state.inventory.push(invItem);
    state.trades.unshift({
        id: createId('trd'),
        kind: 'SHOP',
        buyer: user,
        seller: 'SERVER',
        item: item.name,
        price: item.price,
        status: 'В инвентаре'
    });
    saveState();
    updateAuthUI();
    refreshShopCardsUI();
    closeProductModal();
    showToast(`${item.name} добавлен в инвентарь сайта!`);
}

// === КЕЙСЫ ===
const caseModal = document.getElementById('case-modal');
function openCaseModal(key) {
    const c = SHOP_CASES[key];
    if (!c) return;
    currentCaseKey = key;
    document.getElementById('case-modal-title').innerText = c.name.toUpperCase();
    document.getElementById('case-modal-price').innerText = `Цена: ${c.price} WC`;
    document.getElementById('case-result-box').style.display = 'none';
    const reel = document.getElementById('case-reel');
    reel.style.transition = 'none';
    reel.style.transform = 'translateX(0px)';
    reel.innerHTML = Array.from({ length: 24 }, (_, i) => `<div class="case-slot">${c.drops[i % c.drops.length]}</div>`).join('');
    caseModal.classList.add('open');
}
function closeCaseModal() { if (!isCaseSpinning) caseModal.classList.remove('open'); }
caseModal.addEventListener('click', e => { if (e.target === caseModal) closeCaseModal(); });

function spinCase() {
    if (isCaseSpinning || !currentCaseKey) return;
    const user = currentUser();
    if (!user) { closeCaseModal(); openAuthModal('login'); return; }
    if (isBanned(user)) { showToast('Ваш аккаунт забанен!'); return; }
    const c = SHOP_CASES[currentCaseKey];
    if (state.wc < c.price) { showToast('Недостаточно WC!'); return; }

    isCaseSpinning = true;
    const btn = document.getElementById('case-spin-btn');
    btn.disabled = true;
    state.wc -= c.price;
    saveState();
    updateAuthUI();

    const winIndex = 17;
    const drop = c.drops[Math.floor(Math.random() * c.drops.length)];
    const reel = document.getElementById('case-reel');
    reel.innerHTML = Array.from({ length: 24 }, (_, i) => `<div class="case-slot">${i === winIndex ? drop : c.drops[i % c.drops.length]}</div>`).join('');
    requestAnimationFrame(() => {
        reel.style.transition = 'transform 3.2s cubic-bezier(0.12, 0.82, 0.22, 1)';
        reel.style.transform = `translateX(-${winIndex * 157 - 160}px)`;
    });

    setTimeout(() => {
        state.inventory.push({
            uid: createId('inv'),
            id: c.id,
            name: drop,
            price: c.price,
            date: new Date().toLocaleDateString('ru-RU'),
            status: 'in_inventory'
        });
        state.trades.unshift({
            id: createId('trd'),
            kind: 'CASE',
            buyer: user,
            seller: 'SERVER',
            item: `${c.name}: ${drop}`,
            price: c.price,
            status: 'В инвентаре'
        });
        saveState();
        updateAuthUI();
        document.getElementById('case-result-box').style.display = 'block';
        document.getElementById('case-result-text').innerText = `Выпало: ${drop} (в инвентаре сайта)`;
        isCaseSpinning = false;
        btn.disabled = false;
        showToast(`Выпало: ${drop}`);
    }, 3300);
}

// === ПРОФИЛЬ И ИНВЕНТАРЬ ===
const profileModal = document.getElementById('profile-modal');
const invItemModal = document.getElementById('inv-item-modal');

function openProfileModal() {
    const user = currentUser();
    if (!user) { openAuthModal('login'); return; }
    document.getElementById('profile-big-avatar').src = `https://minotar.net/avatar/${user}/64.png`;
    document.getElementById('profile-username').innerText = user;
    document.getElementById('profile-wc').innerText = `${state.wc} WC`;

    const list = document.getElementById('inventory-list');
    if (!state.inventory.length) {
        list.innerHTML = `<div class="inv-empty">Инвентарь пуст.</div>`;
    } else {
        list.innerHTML = state.inventory.map(item => `
            <div class="inv-item" onclick="openInvItemModal('${item.uid}')">
                <div>
                    <strong>${item.name}</strong>
                    <div class="market-seller">${item.date} • ${item.status === 'withdrawn' ? 'Выведено (нажмите для повторной заявки)' : 'Нажмите: Вывести / Продать'}</div>
                </div>
                <span class="wc-tag">${item.price} WC</span>
            </div>
        `).join('');
    }
    profileModal.classList.add('open');
}
function closeProfileModal() { profileModal.classList.remove('open'); }
profileModal.addEventListener('click', e => { if (e.target === profileModal) closeProfileModal(); });

function openInvItemModal(uid) {
    const item = state.inventory.find(i => i.uid === uid);
    if (!item) return;
    selectedInvUid = uid;
    document.getElementById('inv-item-title').innerText = item.name.toUpperCase();
    document.getElementById('inv-item-desc').innerText = `Цена: ${item.price} WC. Выберите действие:`;
    document.getElementById('inv-withdraw-nick').value = currentUser();
    document.getElementById('inv-item-error').innerText = '';
    invItemModal.classList.add('open');
}
function closeInvItemModal() { invItemModal.classList.remove('open'); }
invItemModal.addEventListener('click', e => { if (e.target === invItemModal) closeInvItemModal(); });

async function withdrawInventoryItem() {
    const idx = state.inventory.findIndex(i => i.uid === selectedInvUid);
    if (idx === -1) return;
    const item = state.inventory[idx];
    const mcNick = document.getElementById('inv-withdraw-nick').value.trim() || currentUser();
    const orderId = createId('wd');

    if (SHOP_PRODUCTS[item.id]?.once) {
        item.status = 'withdrawn';
    } else {
        state.inventory.splice(idx, 1);
    }

    state.trades.unshift({
        id: orderId,
        kind: 'WITHDRAW',
        buyer: currentUser(),
        seller: 'BOT',
        item: `${item.name} (MC: ${mcNick})`,
        price: item.price,
        status: 'Заявка боту'
    });
    saveState();
    updateAuthUI();
    refreshShopCardsUI();
    closeInvItemModal();
    openProfileModal();

    await sendBotEvent({
        order_id: orderId,
        account: currentUser(),
        nick: mcNick,
        item: `ВЫВОД: ${item.name}`,
        price: item.price,
        replace: false
    });
    showToast(`Заявка ${orderId} отправлена боту.`);
}

function sellInventoryItemQuick() {
    const idx = state.inventory.findIndex(i => i.uid === selectedInvUid);
    if (idx === -1) return;
    const item = state.inventory[idx];
    const refund = Math.max(10, Math.round(item.price * 0.7));
    state.inventory.splice(idx, 1);
    state.wc += refund;
    state.trades.unshift({
        id: createId('sell'),
        kind: 'SELL',
        buyer: 'SYSTEM',
        seller: currentUser(),
        item: item.name,
        price: refund,
        status: 'Продано'
    });
    saveState();
    updateAuthUI();
    refreshShopCardsUI();
    closeInvItemModal();
    openProfileModal();
    showToast(`Продано за ${refund} WC`);
}

function listInventoryItemOnMarket() {
    closeInvItemModal();
    closeProfileModal();
    switchTab('market');
    openCreateListingModal(selectedInvUid);
}

// === МАРКЕТ И СДЕЛКИ ===
const createListingModal = document.getElementById('create-listing-modal');
function setMarketFilter(filter) {
    marketFilter = filter;
    document.querySelectorAll('[data-mfilter]').forEach(b => b.classList.toggle('active', b.dataset.mfilter === filter));
    renderMarket();
}

function openCreateListingModal(preselectUid = null) {
    const user = currentUser();
    if (!user) { openAuthModal('login'); return; }
    if (isBanned(user)) { showToast('Ваш аккаунт забанен!'); return; }

    const sel = document.getElementById('listing-inv-select');
    sel.innerHTML = state.inventory.map(i => `<option value="${i.uid}">${i.name} (${i.price} WC)</option>`).join('');
    if (preselectUid) sel.value = preselectUid;
    toggleListingSource();
    createListingModal.classList.add('open');
}
function closeCreateListingModal() { createListingModal.classList.remove('open'); }
createListingModal.addEventListener('click', e => { if (e.target === createListingModal) closeCreateListingModal(); });

function toggleListingSource() {
    const type = document.getElementById('listing-type').value;
    document.getElementById('listing-inv-wrap').style.display = type === 'inventory' ? 'flex' : 'none';
    document.getElementById('listing-title-wrap').style.display = type === 'service' ? 'flex' : 'none';
}

function handleCreateListing(e) {
    e.preventDefault();
    const user = currentUser();
    if (!user) return;
    const type = document.getElementById('listing-type').value;
    const desc = document.getElementById('listing-desc').value.trim();
    const price = Number(document.getElementById('listing-price').value);
    const err = document.getElementById('listing-error');

    let title = '';
    let itemId = null;

    if (type === 'inventory') {
        const uid = document.getElementById('listing-inv-select').value;
        const idx = state.inventory.findIndex(i => i.uid === uid);
        if (idx === -1) { err.innerText = 'Выберите предмет из инвентаря.'; return; }
        const item = state.inventory[idx];
        title = item.name;
        itemId = item.id;
        state.inventory.splice(idx, 1);
    } else {
        title = document.getElementById('listing-title').value.trim();
        if (!title) { err.innerText = 'Введите название услуги.'; return; }
    }

    state.listings.unshift({ id: createId('lot'), seller: user, type, itemId, title, desc, price });
    saveState();
    closeCreateListingModal();
    renderMarket();
    showToast('Лот выставлен на Маркет!');
}

function buyListing(lotId) {
    const user = currentUser();
    if (!user) { openAuthModal('login'); return; }
    if (isBanned(user)) { showToast('Ваш аккаунт забанен!'); return; }
    const idx = state.listings.findIndex(l => l.id === lotId);
    if (idx === -1) return;
    const lot = state.listings[idx];
    if (lot.seller === user) { showToast('Нельзя купить свой лот.'); return; }
    if (state.wc < lot.price) { showToast('Недостаточно WC!'); return; }

    state.wc -= lot.price;
    const tradeId = createId('mkt');
    const trade = {
        id: tradeId,
        kind: 'MARKET',
        buyer: user,
        seller: lot.seller,
        item: lot.title,
        price: lot.price,
        status: 'В холде (чат открыт)',
        messages: [{ author: 'SYSTEM', text: `Сделка #${tradeId} создана. Средства заблокированы до подтверждения выдачи.` }]
    };
    state.trades.unshift(trade);
    state.listings.splice(idx, 1);
    saveState();
    updateAuthUI();
    renderMarket();
    openDealChat(tradeId);
    showToast('Лот куплен! Открыт чат с продавцом.');
}

function renderMarket() {
    const grid = document.getElementById('market-listings-grid');
    const dealsBox = document.getElementById('market-deals-box');
    const dealsList = document.getElementById('market-deals-list');
    const user = currentUser();

    const filtered = state.listings.filter(l => marketFilter === 'all' || l.type === marketFilter);
    grid.innerHTML = filtered.length ? filtered.map(l => `
        <div class="market-card">
            <span class="market-badge ${l.type === 'service' ? 'service' : ''}">${l.type === 'service' ? 'УСЛУГА' : 'ИНВЕНТАРЬ'}</span>
            <h3>${l.title}</h3>
            <div class="market-seller">Продавец: <strong>${l.seller}</strong></div>
            <p class="market-desc">${l.desc}</p>
            <div class="market-footer">
                <span class="item-price">${l.price} <span class="wc-tag">WC</span></span>
                <button type="button" class="wc-topup-inline-btn" onclick="buyListing('${l.id}')">Купить и чат</button>
            </div>
        </div>
    `).join('') : `<div class="inv-empty">Лотов пока нет.</div>`;

    const myDeals = state.trades.filter(t => t.kind === 'MARKET' && (t.buyer === user || t.seller === user || isAdmin(user)));
    dealsBox.style.display = myDeals.length ? 'block' : 'none';
    dealsList.innerHTML = myDeals.map(t => `
        <div class="deal-row">
            <div>
                <strong>#${t.id}</strong> — ${t.item} (${t.price} WC) • <span>${t.buyer} → ${t.seller}</span> • <b>${t.status}</b>
            </div>
            <button type="button" class="wc-topup-inline-btn" onclick="openDealChat('${t.id}')">Открыть чат</button>
        </div>
    `).join('');
}

// === ЧАТ СДЕЛКИ ===
const dealChatModal = document.getElementById('deal-chat-modal');
function openDealChat(tradeId) {
    const t = state.trades.find(x => x.id === tradeId);
    if (!t) return;
    activeDealId = tradeId;
    document.getElementById('deal-chat-title').innerText = `СДЕЛКА #${t.id}`;
    document.getElementById('deal-chat-meta').innerText = `${t.item} • ${t.price} WC • ${t.buyer} ↔ ${t.seller} • ${t.status}`;
    renderDealMessages(t);
    dealChatModal.classList.add('open');
}
function closeDealChatModal() { dealChatModal.classList.remove('open'); }
dealChatModal.addEventListener('click', e => { if (e.target === dealChatModal) closeDealChatModal(); });

function renderDealMessages(t) {
    const box = document.getElementById('deal-messages');
    const msgs = t.messages || [];
    box.innerHTML = msgs.map(m => `<div class="deal-msg"><strong>${m.author}:</strong> ${m.text}</div>`).join('');
    box.scrollTop = box.scrollHeight;
}

function sendDealMessage(e) {
    e.preventDefault();
    const t = state.trades.find(x => x.id === activeDealId);
    if (!t) return;
    const input = document.getElementById('deal-chat-input');
    const text = input.value.trim();
    if (!text) return;
    t.messages = t.messages || [];
    t.messages.push({ author: currentUser() || 'Гость', text });
    input.value = '';
    saveState();
    renderDealMessages(t);
}

function confirmDealDelivered() {
    const t = state.trades.find(x => x.id === activeDealId);
    if (!t) return;
    t.status = 'Выдано';
    t.messages.push({ author: 'SYSTEM', text: 'Выдача подтверждена.' });
    saveState();
    renderMarket();
    openDealChat(t.id);
    showToast('Выдача подтверждена!');
}

function reportScamFromDeal() {
    const t = state.trades.find(x => x.id === activeDealId);
    if (!t) return;
    closeDealChatModal();
    openReportModal(t.seller, 'Скам на маркете / RMT');
}

// === АДМИНКА ===
function renderAdmin() {
    if (!isAdmin()) return;
    document.getElementById('admin-stat-trades').innerText = `Трейдов: ${state.trades.length}`;
    document.getElementById('admin-stat-bans').innerText = `Банов: ${Object.keys(state.bannedUsers).length}`;

    const tbody = document.getElementById('admin-trades-tbody');
    tbody.innerHTML = state.trades.map(t => `
        <tr>
            <td>${t.id}</td>
            <td>${t.kind}</td>
            <td>${t.buyer}</td>
            <td>${t.seller}</td>
            <td>${t.item}</td>
            <td>${t.price} WC</td>
            <td><strong>${t.status}</strong></td>
            <td style="display:flex; gap:6px; flex-wrap:wrap;">
                <button type="button" class="wc-topup-inline-btn" onclick="adminRefundTrade('${t.id}')">Вернуть WC</button>
                <button type="button" class="logout-btn" onclick="adminBanSeller('${t.seller}')">Бан продавца</button>
            </td>
        </tr>
    `).join('') || `<tr><td colspan="8">Записей пока нет.</td></tr>`;

    const bansBox = document.getElementById('admin-bans-list');
    const entries = Object.entries(state.bannedUsers);
    bansBox.innerHTML = entries.length ? entries.map(([nick, reason]) => `
        <div class="ban-row">
            <span><strong>${nick}</strong> — ${reason}</span>
            <button type="button" class="wc-topup-inline-btn" onclick="adminUnban('${nick}')">Разбанить</button>
        </div>
    `).join('') : `<div class="inv-empty">Забаненных нет.</div>`;
}

function adminRefundTrade(tradeId) {
    const t = state.trades.find(x => x.id === tradeId);
    if (!t || t.status === 'Возврат WC') return;
    t.status = 'Возврат WC';
    if (t.buyer === currentUser()) state.wc += Number(t.price || 0);
    saveState();
    updateAuthUI();
    renderAdmin();
    showToast(`Возврат ${t.price} WC по #${tradeId}`);
}

function adminBanUser() {
    const nick = document.getElementById('admin-ban-nick-input').value.trim().toLowerCase();
    const reason = document.getElementById('admin-ban-reason-input').value.trim() || 'Скам на маркете';
    if (!nick) return;
    state.bannedUsers[nick] = reason;
    saveState();
    renderAdmin();
    showToast(`Забанен: ${nick}`);
}

function adminBanSeller(seller) {
    if (!seller || seller === 'SERVER' || seller === 'SYSTEM' || seller === 'BOT') return;
    state.bannedUsers[seller.toLowerCase()] = 'Скам на маркете (из лога трейдов)';
    saveState();
    renderAdmin();
    showToast(`Продавец ${seller} забанен!`);
}

function adminUnban(nick) {
    delete state.bannedUsers[nick];
    saveState();
    renderAdmin();
    showToast(`Разбанен: ${nick}`);
}

// === ПОПОЛНЕНИЕ WC ===
const topupModal = document.getElementById('topup-modal');
function openTopupModal() { selectPayMethod(selectedPayMethod); updateTopupCalc(); topupModal.classList.add('open'); }
function closeTopupModal() { topupModal.classList.remove('open'); }
topupModal.addEventListener('click', e => { if (e.target === topupModal) closeTopupModal(); });

function selectPayMethod(m) {
    selectedPayMethod = m;
    document.querySelectorAll('.pay-method-card').forEach(c => c.classList.toggle('active', c.dataset.method === m));
    updateTopupCalc();
}

function updateTopupCalc() {
    const wc = Number(document.getElementById('topup-wc-input').value);
    const m = PAY_METHODS[selectedPayMethod];
    if (!wc || wc < 50) {
        document.getElementById('topup-error').innerText = 'Минимум 50 WC';
        document.getElementById('topup-total-price').innerText = '—';
        return;
    }
    document.getElementById('topup-error').innerText = '';
    document.getElementById('topup-total-price').innerText = `${Math.round((wc / 200) * m.ratePer200)} ${m.unit}`;
}

function sendTopupToTelegram() {
    const wc = Number(document.getElementById('topup-wc-input').value);
    const m = PAY_METHODS[selectedPayMethod];
    const msg = `Привет! Хочу пополнить ${wc} WC на ник ${currentUser() || 'гость'} через ${m.name}.`;
    navigator.clipboard.writeText(msg).catch(() => {});
    window.open('https://t.me/bosrut', '_blank');
    showToast('Заявка скопирована для @bosrut');
}

// === АВТОРИЗАЦИЯ ===
const authModal = document.getElementById('auth-modal');
function openAuthModal(mode = 'login') { authModal.classList.add('open'); switchAuthMode(mode); }
function closeAuthModal() { authModal.classList.remove('open'); }
authModal.addEventListener('click', e => { if (e.target === authModal) closeAuthModal(); });

function switchAuthMode(mode) {
    document.getElementById('login-form').classList.toggle('active', mode === 'login');
    document.getElementById('register-form').classList.toggle('active', mode === 'register');
    document.getElementById('tab-btn-login').classList.toggle('active', mode === 'login');
    document.getElementById('tab-btn-register').classList.toggle('active', mode === 'register');
}

function handleRegister(e) {
    e.preventDefault();
    const u = document.getElementById('reg-username').value.trim();
    const p1 = document.getElementById('reg-password').value;
    const p2 = document.getElementById('reg-password-confirm').value;
    if (p1 !== p2) { document.getElementById('reg-error').innerText = 'Пароли не совпадают'; return; }
    localStorage.setItem('mwc_current_user', u);
    closeAuthModal();
    updateAuthUI();
    refreshShopCardsUI();
    showToast(`Аккаунт ${u} создан!`);
}

function handleLogin(e) {
    e.preventDefault();
    const u = document.getElementById('login-username').value.trim();
    localStorage.setItem('mwc_current_user', u);
    closeAuthModal();
    updateAuthUI();
    refreshShopCardsUI();
    showToast(`Вход выполнен: ${u}`);
}

function logoutUser() {
    localStorage.removeItem('mwc_current_user');
    closeProfileModal();
    switchTab('home');
    updateAuthUI();
    refreshShopCardsUI();
    showToast('Вы вышли');
}

function updateAuthUI() {
    const user = currentUser();
    const headerBox = document.getElementById('auth-header-box');
    const wcPill = document.getElementById('wc-pill');
    const adminBtn = document.getElementById('admin-nav-btn');

    if (user) {
        wcPill.style.display = 'flex';
        document.getElementById('wc-balance').innerText = state.wc;
        document.getElementById('shop-my-balance').innerHTML = `Баланс: <strong>${state.wc} WC</strong>`;
        headerBox.innerHTML = `
            <div class="user-profile-pill" onclick="openProfileModal()">
                <img class="user-avatar" src="https://minotar.net/avatar/${user}/32.png" alt="skin">
                <span class="user-name">${user}</span>
            </div>
        `;
        adminBtn.style.display = isAdmin(user) ? 'inline-block' : 'none';
    } else {
        wcPill.style.display = 'none';
        headerBox.innerHTML = `<button class="auth-open-btn" onclick="openAuthModal('login')">Войти</button>`;
        adminBtn.style.display = 'none';
    }
}

updateAuthUI();
refreshShopCardsUI();
renderMarket();

const bgLayer = document.getElementById('parallax-bg');
document.addEventListener('mousemove', e => {
    const x = (window.innerWidth / 2 - e.pageX) / 45;
    const y = (window.innerHeight / 2 - e.pageY) / 45;
    bgLayer.style.transform = `scale(1.06) translate(${x}px, ${y}px)`;
});
