const SUPABASE_URL = window.MWC_SUPABASE_URL || '';
const SUPABASE_ANON_KEY = window.MWC_SUPABASE_ANON_KEY || '';
const sbClient = (window.supabase && SUPABASE_URL && SUPABASE_ANON_KEY && !SUPABASE_URL.includes('YOUR_PROJECT'))
    ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    : null;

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
    vip: { id: 'vip', name: 'VIP', price: 299, once: false, color: '#ffd700', features: ['Привилегия VIP в инвентарь сайта', 'Выдача в Minecraft по кнопке «Вывести»'] },
    premium: { id: 'premium', name: 'PREMIUM', price: 400, once: false, color: '#b84dff', features: ['Привилегия PREMIUM в инвентарь сайта', 'Выдача в Minecraft по кнопке «Вывести»'] },
    rozban: { id: 'rozban', name: 'Разбан', price: 120, once: true, color: '#ff5757', features: ['Разблокировка аккаунта на сервере', 'Покупается 1 раз, заявка уходит боту'] },
    tag_wolf: { id: 'tag_wolf', name: 'Приписка [WOLF]', price: 149, once: false, color: '#ffd700', features: ['Попадает в инвентарь сайта', 'Выводится в Minecraft по кнопке «Вывести»'] },
    tag_shadow: { id: 'tag_shadow', name: 'Приписка [SHADOW]', price: 249, once: false, color: '#b84dff', features: ['Попадает в инвентарь сайта', 'Можно продать или вывести в Minecraft'] },
    tag_og: { id: 'tag_og', name: 'Приписка [OG]', price: 349, once: false, color: '#ff5757', features: ['Редкая приписка в инвентарь сайта', 'Выдача боту при нажатии «Вывести»'] }
};

const SHOP_CASES = {
    novice: {
        id: 'case_novice',
        name: 'Кейс Новичок',
        price: 75,
        coinsMin: 5,
        coinsMax: 120,
        coinChance: 80,
        topChance: 0.0001, // 0.01%
        drops: ['Монеты WC (5–120)', 'Приписка [WOLF]', 'Разбан', 'VIP', 'PREMIUM']
    },
    pro: {
        id: 'case_pro',
        name: 'Кейс Про',
        price: 125,
        coinsMin: 25,
        coinsMax: 150,
        coinChance: 65,
        topChance: 0.02, // 2%
        drops: ['Монеты WC (25–150)', 'Приписка [SHADOW]', 'Приписка [OG]', 'VIP', 'PREMIUM']
    },
    hacker: {
        id: 'case_hacker',
        name: 'Кейс Хакер',
        price: 200,
        coinsMin: 300,
        coinsMax: 550,
        coinChance: 40,
        topChance: 0.10, // 10%
        drops: ['Монеты WC (300–550)', 'Приписка [OG]', 'Разбан', 'VIP', 'PREMIUM']
    }
};

const STORAGE_KEY = 'mwc_state_v4';

function defaultState() {
    return {
        wc: 0,
        inventory: [],
        ownedOnce: [],
        listings: [],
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
        return {
            ...base,
            ...parsed,
            wc: Number.isFinite(Number(parsed.wc)) ? Math.max(0, Number(parsed.wc)) : 0,
            inventory: Array.isArray(parsed.inventory) ? parsed.inventory : [],
            ownedOnce: Array.isArray(parsed.ownedOnce) ? parsed.ownedOnce : [],
            listings: Array.isArray(parsed.listings) ? parsed.listings : [],
            trades: Array.isArray(parsed.trades) ? parsed.trades : [],
            bannedUsers: (parsed.bannedUsers && typeof parsed.bannedUsers === 'object') ? parsed.bannedUsers : {}
        };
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
    if (!t) return;
    t.innerText = msg;
    t.classList.add('show');
    setTimeout(() => t.classList.remove('show'), 3000);
}

// === SUPABASE СИНХРОНИЗАЦИЯ ===
async function syncMarketFromCloud() {
    if (!sbClient) return;
    try {
        const [{ data: lots, error: lotErr }, { data: trades, error: trErr }] = await Promise.all([
            sbClient.from('market_listings').select('*').order('created_at', { ascending: false }),
            sbClient.from('market_trades').select('*').order('created_at', { ascending: false }).limit(100)
        ]);
        if (!lotErr && Array.isArray(lots)) {
            state.listings = lots.map(r => ({
                id: r.id,
                seller: r.seller,
                type: r.type || 'service',
                itemId: r.item_id || null,
                title: r.title,
                desc: r.description || '',
                price: Number(r.price) || 0
            }));
        }
        if (!trErr && Array.isArray(trades)) {
            const byId = new Map(state.trades.map(t => [t.id, t]));
            trades.forEach(r => {
                byId.set(r.id, {
                    id: r.id,
                    kind: r.kind || 'MARKET',
                    buyer: r.buyer,
                    seller: r.seller,
                    item: r.item,
                    price: Number(r.price) || 0,
                    status: r.status || 'В холде',
                    messages: Array.isArray(r.messages) ? r.messages : []
                });
            });
            state.trades = Array.from(byId.values());
        }
        saveState();
        renderMarket();
        if (isAdmin()) renderAdmin();
    } catch (_) {}
}

async function upsertListingCloud(lot) {
    if (!sbClient) return;
    await sbClient.from('market_listings').upsert({
        id: lot.id,
        seller: lot.seller,
        type: lot.type,
        item_id: lot.itemId || null,
        title: lot.title,
        description: lot.desc || '',
        price: Number(lot.price) || 0
    });
}

async function deleteListingCloud(lotId) {
    if (!sbClient) return;
    await sbClient.from('market_listings').delete().eq('id', lotId);
}

async function upsertTradeCloud(trade) {
    if (!sbClient) return;
    await sbClient.from('market_trades').upsert({
        id: trade.id,
        kind: trade.kind || 'MARKET',
        buyer: trade.buyer,
        seller: trade.seller,
        item: trade.item,
        price: Number(trade.price) || 0,
        status: trade.status || 'В холде',
        messages: trade.messages || []
    });
}

async function syncProfileFromSupabase(username) {
    if (!sbClient || !username) return;
    try {
        const { data, error } = await sbClient.rpc('mwc_get_profile', { p_username: username });
        if (!error && data && data.ok) {
            state.wc = Math.max(0, Number(data.wc) || 0);
            if (Array.isArray(data.inventory)) {
                state.inventory = data.inventory;
            }
            saveState();
            updateAuthUI();
        }
    } catch (_) {}
}

// === ОТПРАВКА В ТГ-БОТА ===
async function sendBotEvent(payload) {
    try {
        const res = await fetch(BOT_WEBHOOK_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        return res.ok;
    } catch (_) {
        return false;
    }
}

// === ЖАЛОБА ===
const reportModal = document.getElementById('report-modal');
function openReportModal(prefillNick = '', prefillReason = '') {
    if (!reportModal) return;
    if (prefillNick) document.getElementById('report-target-nick').value = prefillNick;
    if (prefillReason) document.getElementById('report-reason').value = prefillReason;
    document.getElementById('report-error').innerText = '';
    renderReportFilesPreview();
    reportModal.classList.add('open');
}
function closeReportModal() { reportModal?.classList.remove('open'); }
reportModal?.addEventListener('click', e => { if (e.target === reportModal) closeReportModal(); });

function renderReportFilesPreview() {
    const input = document.getElementById('report-files');
    const preview = document.getElementById('report-files-preview');
    if (!input || !preview) return;
    const files = Array.from(input.files || []).slice(0, 5);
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

        const trade = {
            id: reportId,
            kind: 'REPORT',
            buyer: reporter,
            seller: targetNick,
            item: `${reason}: ${desc.slice(0, 50)}`,
            price: 0,
            status: `Отправлено в ТГ (${data.files_sent || 0} файл.)`,
            messages: []
        };
        state.trades.unshift(trade);
        saveState();
        await upsertTradeCloud(trade);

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

// === НАВИГАЦИЯ ===
function hasOwnedOnce(itemId) {
    if (!itemId || !SHOP_PRODUCTS[itemId]?.once) return false;
    return state.ownedOnce.includes(itemId) || state.inventory.some(i => i.id === itemId);
}

function refreshShopCardsUI() {
    document.querySelectorAll('#tab-shop .item-card').forEach(card => {
        const onclickAttr = card.getAttribute('onclick') || '';
        const match = onclickAttr.match(/openProductModal\('([^']+)'\)/);
        if (!match) return;
        const key = match[1];
        const owned = currentUser() && hasOwnedOnce(key);
        let badge = card.querySelector('.owned-badge');
        if (owned && !badge) {
            badge = document.createElement('div');
            badge.className = 'owned-badge';
            badge.innerText = 'Уже куплено';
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
    document.getElementById('nav-links')?.classList.remove('open');
    if (tab === 'shop') refreshShopCardsUI();
    if (tab === 'market') {
        renderMarket();
        syncMarketFromCloud();
    }
    if (tab === 'admin') {
        renderAdmin();
        syncMarketFromCloud();
    }
}

document.querySelectorAll('.nav-btn').forEach(btn => btn.addEventListener('click', () => switchTab(btn.dataset.tab)));
document.getElementById('burger')?.addEventListener('click', () => document.getElementById('nav-links')?.classList.toggle('open'));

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

// === МАГАЗИН + ПОДТВЕРЖДЕНИЕ ПОКУПКИ ===
const productModal = document.getElementById('product-modal');
const confirmBuyModal = document.getElementById('confirm-buy-modal');

function openProductModal(key) {
    const item = SHOP_PRODUCTS[key];
    if (!item || !productModal) return;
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
    const alreadyOwned = currentUser() && hasOwnedOnce(item.id);
    buyBtn.disabled = Boolean(alreadyOwned);
    buyBtn.innerText = alreadyOwned ? 'УЖЕ В ИНВЕНТАРЕ' : 'КУПИТЬ В ИНВЕНТАРЬ';
    productModal.classList.add('open');
}
function closeProductModal() { productModal?.classList.remove('open'); }
productModal?.addEventListener('click', e => { if (e.target === productModal) closeProductModal(); });

function openConfirmBuyModal() {
    const user = currentUser();
    if (!user) { closeProductModal(); openAuthModal('login'); return; }
    if (isBanned(user)) { showToast('Ваш аккаунт забанен!'); return; }
    const item = currentSelectedProduct;
    if (!item || !confirmBuyModal) return;
    if (item.once && hasOwnedOnce(item.id)) {
        showToast('Этот товар можно купить только 1 раз.');
        return;
    }
    document.getElementById('confirm-buy-summary').innerText = `Товар: ${item.name} • Цена: ${item.price} WC • Баланс: ${state.wc} WC`;
    document.getElementById('confirm-mc-nick').value = user;
    document.getElementById('confirm-buy-error').innerText = '';
    confirmBuyModal.classList.add('open');
}
function closeConfirmBuyModal() { confirmBuyModal?.classList.remove('open'); }
confirmBuyModal?.addEventListener('click', e => { if (e.target === confirmBuyModal) closeConfirmBuyModal(); });

async function confirmBuyNow() {
    const user = currentUser();
    const item = currentSelectedProduct;
    const mcNick = document.getElementById('confirm-mc-nick').value.trim();
    const errEl = document.getElementById('confirm-buy-error');

    if (!user || !item) return;
    if (!/^[A-Za-z0-9_]{3,16}$/.test(mcNick)) {
        errEl.innerText = 'Ник в Minecraft: 3–16 символов (латиница, цифры, _).';
        return;
    }
    if (item.once && hasOwnedOnce(item.id)) {
        errEl.innerText = 'Этот товар уже куплен.';
        return;
    }
    if (state.wc < item.price) {
        errEl.innerText = `Недостаточно WC (нужно ${item.price} WC, у вас ${state.wc} WC).`;
        return;
    }

    if (sbClient && ['vip', 'premium', 'rozban'].includes(item.id)) {
        const { data, error } = await sbClient.rpc('mwc_buy_item', {
            p_username: user,
            p_item_id: item.id,
            p_replace: true,
            p_minecraft_nick: mcNick
        });
        if (error || !data?.ok) {
            errEl.innerText = data?.error || error?.message || 'Ошибка покупки в базе.';
            return;
        }
        state.wc = Math.max(0, Number(data.wc) || 0);
        if (Array.isArray(data.inventory)) state.inventory = data.inventory;
    } else {
        state.wc -= item.price;
        state.inventory.push({
            uid: createId('inv'),
            id: item.id,
            name: item.name,
            price: item.price,
            date: new Date().toLocaleDateString('ru-RU'),
            status: 'in_inventory'
        });
    }

    if (item.once && !state.ownedOnce.includes(item.id)) state.ownedOnce.push(item.id);

    const orderId = createId('ord');
    const trade = {
        id: orderId,
        kind: 'SHOP',
        buyer: user,
        seller: 'SERVER',
        item: `${item.name} (MC: ${mcNick})`,
        price: item.price,
        status: 'В инвентаре',
        messages: []
    };
    state.trades.unshift(trade);
    saveState();
    await upsertTradeCloud(trade);
    updateAuthUI();
    refreshShopCardsUI();
    closeConfirmBuyModal();
    closeProductModal();

    await sendBotEvent({
        order_id: orderId,
        account: user,
        nick: mcNick,
        item: `ПОКУПКА: ${item.name}`,
        price: item.price,
        replace: false
    });
    showToast(`Куплено: ${item.name}!`);
}

// === КЕЙСЫ ===
const caseModal = document.getElementById('case-modal');
const confirmCaseModal = document.getElementById('confirm-case-modal');

function openCaseModal(key) {
    const c = SHOP_CASES[key];
    if (!c || !caseModal) return;
    currentCaseKey = key;
    document.getElementById('case-modal-title').innerText = c.name.toUpperCase();
    document.getElementById('case-modal-price').innerText = `Цена: ${c.price} WC`;
    document.getElementById('case-result-box').style.display = 'none';

    const card = caseModal.querySelector('.case-modal-card');
    card?.classList.remove('top-drop-shake');
    const badge = document.getElementById('top-drop-badge');
    if (badge) badge.style.display = 'none';

    const reel = document.getElementById('case-reel');
    reel.style.transition = 'none';
    reel.style.transform = 'translateX(0px)';
    reel.innerHTML = Array.from({ length: 24 }, (_, i) => `<div class="case-slot">${c.drops[i % c.drops.length]}</div>`).join('');

    let dropsList = document.getElementById('case-possible-drops');
    if (!dropsList) {
        dropsList = document.createElement('div');
        dropsList.id = 'case-possible-drops';
        dropsList.className = 'case-possible-drops';
        document.getElementById('case-spin-btn')?.insertAdjacentElement('beforebegin', dropsList);
    }
    const topPct = (c.topChance * 100).toFixed(c.topChance < 0.01 ? 2 : 0);
    dropsList.innerHTML = `
        <div class="market-sub-title" style="margin-top:10px;">Что может выпасть:</div>
        <div class="report-files-preview">
            <span class="report-file-chip">💎 ${c.coinsMin}–${c.coinsMax} WC (${c.coinChance}%)</span>
            <span class="report-file-chip">👑 VIP / PREMIUM — ${topPct}%</span>
            ${c.drops.filter(d => !d.startsWith('Монеты')).map(d => `<span class="report-file-chip">${d}</span>`).join('')}
        </div>
    `;
    caseModal.classList.add('open');
}
function closeCaseModal() { if (!isCaseSpinning) caseModal?.classList.remove('open'); }
caseModal?.addEventListener('click', e => { if (e.target === caseModal) closeCaseModal(); });

function requestSpinCase() {
    if (isCaseSpinning || !currentCaseKey) return;
    const user = currentUser();
    if (!user) { closeCaseModal(); openAuthModal('login'); return; }
    if (isBanned(user)) { showToast('Ваш аккаунт забанен!'); return; }
    const c = SHOP_CASES[currentCaseKey];
    if (state.wc < c.price) { showToast(`Недостаточно WC (нужно ${c.price} WC)!`); return; }

    document.getElementById('confirm-case-text').innerText = `Крутить «${c.name}» за ${c.price} WC? Баланс: ${state.wc} WC.`;
    document.getElementById('confirm-case-error').innerText = '';
    confirmCaseModal?.classList.add('open');
}
function closeConfirmCaseModal() { confirmCaseModal?.classList.remove('open'); }
confirmCaseModal?.addEventListener('click', e => { if (e.target === confirmCaseModal) closeConfirmCaseModal(); });

function rollCaseDrop(c) {
    const r = Math.random();
    if (r < c.topChance) {
        const isPremium = Math.random() < 0.5;
        return { kind: 'rank', itemId: isPremium ? 'premium' : 'vip', label: isPremium ? 'PREMIUM' : 'VIP', isTopDrop: true, wcReward: 0 };
    }
    if (Math.random() * 100 < c.coinChance) {
        const wcReward = Math.floor(Math.random() * (c.coinsMax - c.coinsMin + 1)) + c.coinsMin;
        return { kind: 'coins', itemId: null, label: `${wcReward} WC`, isTopDrop: false, wcReward };
    }
    const pool = c.drops.filter(d => !d.startsWith('Монеты') && d !== 'VIP' && d !== 'PREMIUM');
    const pick = pool[Math.floor(Math.random() * pool.length)] || 'Приписка [WOLF]';
    const itemId = pick.includes('Разбан') ? 'rozban' : pick.includes('SHADOW') ? 'tag_shadow' : pick.includes('OG') ? 'tag_og' : 'tag_wolf';
    return { kind: 'item', itemId, label: pick, isTopDrop: false, wcReward: 0 };
}

function confirmSpinCase() {
    closeConfirmCaseModal();
    if (isCaseSpinning || !currentCaseKey) return;
    const user = currentUser();
    const c = SHOP_CASES[currentCaseKey];
    if (!user || !c || state.wc < c.price) return;

    isCaseSpinning = true;
    const btn = document.getElementById('case-spin-btn');
    btn.disabled = true;
    state.wc -= c.price;
    saveState();
    updateAuthUI();

    const result = rollCaseDrop(c);
    const winIndex = 17;
    const reel = document.getElementById('case-reel');
    reel.innerHTML = Array.from({ length: 24 }, (_, i) => `<div class="case-slot">${i === winIndex ? result.label : c.drops[i % c.drops.length]}</div>`).join('');

    requestAnimationFrame(() => {
        reel.style.transition = 'transform 3.6s cubic-bezier(0.12, 0.82, 0.22, 1)';
        reel.style.transform = `translateX(-${winIndex * 157 - 160}px)`;
    });

    setTimeout(async () => {
        const orderId = createId('case');
        if (result.kind === 'coins') {
            state.wc += result.wcReward;
        } else {
            state.inventory.push({
                uid: createId('inv'),
                id: result.itemId,
                name: result.label,
                price: c.price,
                date: new Date().toLocaleDateString('ru-RU'),
                status: 'in_inventory'
            });
        }

        const trade = {
            id: orderId,
            kind: 'CASE',
            buyer: user,
            seller: 'SERVER',
            item: `${c.name}: ${result.label}`,
            price: c.price,
            status: result.isTopDrop ? 'ТОП ДРОП' : 'Выдано',
            messages: []
        };
        state.trades.unshift(trade);
        saveState();
        await upsertTradeCloud(trade);
        updateAuthUI();

        const box = document.getElementById('case-result-box');
        box.style.display = 'block';
        document.getElementById('case-result-text').innerText = result.isTopDrop ? `🔥 ТОП ДРОП: ${result.label}!` : `Выпало: ${result.label}`;

        const card = caseModal.querySelector('.case-modal-card');
        if (result.isTopDrop && card) {
            card.classList.add('top-drop-shake');
            let badge = document.getElementById('top-drop-badge');
            if (!badge) {
                badge = document.createElement('div');
                badge.id = 'top-drop-badge';
                badge.className = 'top-drop-banner';
                box.prepend(badge);
            }
            badge.innerText = '🔥 ТОП ДРОП! 🔥';
            badge.style.display = 'block';
            setTimeout(() => card.classList.remove('top-drop-shake'), 3000);
        }

        isCaseSpinning = false;
        btn.disabled = false;
        await sendBotEvent({
            order_id: orderId,
            account: user,
            nick: user,
            item: `${result.isTopDrop ? 'ТОП ДРОП ' : ''}${c.name}: ${result.label}`,
            price: c.price,
            replace: false
        });
        showToast(result.isTopDrop ? `ТОП ДРОП: ${result.label}!` : `Выпало: ${result.label}`);
    }, 3700);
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
    list.innerHTML = state.inventory.length ? state.inventory.map(item => `
        <div class="inv-item" onclick="openInvItemModal('${item.uid}')">
            <div>
                <strong>${item.name}</strong>
                <div class="market-seller">${item.date} • Нажмите: Вывести / Продать</div>
            </div>
            <span class="wc-tag">${item.price} WC</span>
        </div>
    `).join('') : `<div class="inv-empty">Инвентарь пуст.</div>`;
    profileModal.classList.add('open');
}
function closeProfileModal() { profileModal?.classList.remove('open'); }
profileModal?.addEventListener('click', e => { if (e.target === profileModal) closeProfileModal(); });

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
function closeInvItemModal() { invItemModal?.classList.remove('open'); }
invItemModal?.addEventListener('click', e => { if (e.target === invItemModal) closeInvItemModal(); });

async function withdrawInventoryItem() {
    const idx = state.inventory.findIndex(i => i.uid === selectedInvUid);
    if (idx === -1) return;
    const item = state.inventory[idx];
    const mcNick = document.getElementById('inv-withdraw-nick').value.trim();
    if (!/^[A-Za-z0-9_]{3,16}$/.test(mcNick)) {
        document.getElementById('inv-item-error').innerText = 'Введите корректный ник Minecraft.';
        return;
    }
    const orderId = createId('wd');
    state.inventory.splice(idx, 1);
    const trade = { id: orderId, kind: 'WITHDRAW', buyer: currentUser(), seller: 'BOT', item: `${item.name} (MC: ${mcNick})`, price: item.price, status: 'Заявка боту', messages: [] };
    state.trades.unshift(trade);
    saveState();
    await upsertTradeCloud(trade);
    closeInvItemModal();
    openProfileModal();
    await sendBotEvent({ order_id: orderId, account: currentUser(), nick: mcNick, item: `ВЫВОД: ${item.name}`, price: item.price, replace: false });
    showToast(`Заявка ${orderId} отправлена боту!`);
}

function sellInventoryItemQuick() {
    const idx = state.inventory.findIndex(i => i.uid === selectedInvUid);
    if (idx === -1) return;
    const item = state.inventory[idx];
    const refund = Math.max(10, Math.round(item.price * 0.7));
    state.inventory.splice(idx, 1);
    state.wc += refund;
    saveState();
    updateAuthUI();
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

// === МАРКЕТ ===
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
function closeCreateListingModal() { createListingModal?.classList.remove('open'); }
createListingModal?.addEventListener('click', e => { if (e.target === createListingModal) closeCreateListingModal(); });

function toggleListingSource() {
    const type = document.getElementById('listing-type').value;
    document.getElementById('listing-inv-wrap').style.display = type === 'inventory' ? 'flex' : 'none';
    document.getElementById('listing-title-wrap').style.display = type === 'service' ? 'flex' : 'none';
}

async function handleCreateListing(e) {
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

    const lot = { id: createId('lot'), seller: user, type, itemId, title, desc, price };
    state.listings.unshift(lot);
    saveState();
    await upsertListingCloud(lot);
    closeCreateListingModal();
    renderMarket();
    showToast('Лот выставлен на Маркет!');
}

async function buyListing(lotId) {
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
        messages: [{ author: 'SYSTEM', text: `Сделка #${tradeId} создана.` }]
    };
    state.trades.unshift(trade);
    state.listings.splice(idx, 1);
    saveState();
    await deleteListingCloud(lotId);
    await upsertTradeCloud(trade);
    updateAuthUI();
    renderMarket();
    openDealChat(tradeId);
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
    `).join('') : `<div class="inv-empty">Пока пусто — лоты появятся, когда кто-то выставит их.</div>`;

    const myDeals = state.trades.filter(t => t.kind === 'MARKET' && (t.buyer === user || t.seller === user || isAdmin(user)));
    dealsBox.style.display = myDeals.length ? 'block' : 'none';
    dealsList.innerHTML = myDeals.map(t => `
        <div class="deal-row">
            <div><strong>#${t.id}</strong> — ${t.item} (${t.price} WC) • <b>${t.status}</b></div>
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
function closeDealChatModal() { dealChatModal?.classList.remove('open'); }
dealChatModal?.addEventListener('click', e => { if (e.target === dealChatModal) closeDealChatModal(); });

function renderDealMessages(t) {
    const box = document.getElementById('deal-messages');
    box.innerHTML = (t.messages || []).map(m => `<div class="deal-msg"><strong>${m.author}:</strong> ${m.text}</div>`).join('');
    box.scrollTop = box.scrollHeight;
}

async function sendDealMessage(e) {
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
    await upsertTradeCloud(t);
    renderDealMessages(t);
}

async function confirmDealDelivered() {
    const t = state.trades.find(x => x.id === activeDealId);
    if (!t) return;
    t.status = 'Выдано';
    t.messages.push({ author: 'SYSTEM', text: 'Выдача подтверждена.' });
    saveState();
    await upsertTradeCloud(t);
    renderMarket();
    openDealChat(t.id);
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
            <td>${t.id}</td><td>${t.kind}</td><td>${t.buyer}</td><td>${t.seller}</td><td>${t.item}</td><td>${t.price} WC</td><td><strong>${t.status}</strong></td>
            <td style="display:flex; gap:6px; flex-wrap:wrap;">
                <button type="button" class="wc-topup-inline-btn" onclick="adminRefundTrade('${t.id}')">Вернуть WC</button>
                <button type="button" class="logout-btn" onclick="adminBanSeller('${t.seller}')">Бан продавца</button>
            </td>
        </tr>
    `).join('') || `<tr><td colspan="8">Записей пока нет.</td></tr>`;

    const bansBox = document.getElementById('admin-bans-list');
    const entries = Object.entries(state.bannedUsers);
    bansBox.innerHTML = entries.length ? entries.map(([nick, reason]) => `
        <div class="ban-row"><span><strong>${nick}</strong> — ${reason}</span><button type="button" class="wc-topup-inline-btn" onclick="adminUnban('${nick}')">Разбанить</button></div>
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
}

function adminBanUser() {
    const nick = document.getElementById('admin-ban-nick-input').value.trim().toLowerCase();
    const reason = document.getElementById('admin-ban-reason-input').value.trim() || 'Скам на маркете';
    if (!nick) return;
    state.bannedUsers[nick] = reason;
    saveState();
    renderAdmin();
}

function adminBanSeller(seller) {
    if (!seller || ['SERVER', 'SYSTEM', 'BOT'].includes(seller)) return;
    state.bannedUsers[seller.toLowerCase()] = 'Скам на маркете';
    saveState();
    renderAdmin();
}

function adminUnban(nick) {
    delete state.bannedUsers[nick];
    saveState();
    renderAdmin();
}

// === ПОПОЛНЕНИЕ WC ===
const topupModal = document.getElementById('topup-modal');
function openTopupModal() { selectPayMethod(selectedPayMethod); updateTopupCalc(); topupModal.classList.add('open'); }
function closeTopupModal() { topupModal?.classList.remove('open'); }
topupModal?.addEventListener('click', e => { if (e.target === topupModal) closeTopupModal(); });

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

// === АВТОРИЗАЦИЯ (SUPABASE RPC + 0 WC) ===
const authModal = document.getElementById('auth-modal');
function openAuthModal(mode = 'login') { authModal.classList.add('open'); switchAuthMode(mode); }
function closeAuthModal() { authModal?.classList.remove('open'); }
authModal?.addEventListener('click', e => { if (e.target === authModal) closeAuthModal(); });

function switchAuthMode(mode) {
    document.getElementById('login-form').classList.toggle('active', mode === 'login');
    document.getElementById('register-form').classList.toggle('active', mode === 'register');
    document.getElementById('tab-btn-login').classList.toggle('active', mode === 'login');
    document.getElementById('tab-btn-register').classList.toggle('active', mode === 'register');
}

async function handleRegister(e) {
    e.preventDefault();
    const u = document.getElementById('reg-username').value.trim();
    const p1 = document.getElementById('reg-password').value;
    const p2 = document.getElementById('reg-password-confirm').value;
    const err = document.getElementById('reg-error');
    if (p1 !== p2) { err.innerText = 'Пароли не совпадают'; return; }

    if (!sbClient) {
        err.innerText = 'Не настроен Supabase URL/ANON KEY в index.html!';
        return;
    }

    const { data, error } = await sbClient.rpc('mwc_register', { p_username: u, p_password: p1 });
    if (error || !data?.ok) {
        err.innerText = data?.error || error?.message || 'Ошибка регистрации';
        return;
    }

    localStorage.setItem('mwc_current_user', data.username || u);
    state.wc = 0;
    state.inventory = [];
    saveState();
    closeAuthModal();
    updateAuthUI();
    refreshShopCardsUI();
    showToast(`Аккаунт ${u} создан! Баланс: 0 WC.`);
}

async function handleLogin(e) {
    e.preventDefault();
    const u = document.getElementById('login-username').value.trim();
    const p = document.getElementById('login-password').value;
    const err = document.getElementById('login-error');

    if (!sbClient) {
        err.innerText = 'Не настроен Supabase URL/ANON KEY в index.html!';
        return;
    }

    const { data, error } = await sbClient.rpc('mwc_login', { p_username: u, p_password: p });
    if (error || !data?.ok) {
        err.innerText = data?.error || error?.message || 'Неверный логин или пароль';
        return;
    }

    localStorage.setItem('mwc_current_user', data.username || u);
    state.wc = Math.max(0, Number(data.wc) || 0);
    state.inventory = Array.isArray(data.inventory) ? data.inventory : [];
    saveState();
    closeAuthModal();
    updateAuthUI();
    refreshShopCardsUI();
    showToast(`Вход выполнен: ${data.username || u}`);
}

function logoutUser() {
    localStorage.removeItem('mwc_current_user');
    state.wc = 0;
    state.inventory = [];
    saveState();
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
if (currentUser()) syncProfileFromSupabase(currentUser());
syncMarketFromCloud();

const bgLayer = document.getElementById('parallax-bg');
document.addEventListener('mousemove', e => {
    if (!bgLayer) return;
    const x = (window.innerWidth / 2 - e.pageX) / 45;
    const y = (window.innerHeight / 2 - e.pageY) / 45;
    bgLayer.style.transform = `scale(1.06) translate(${x}px, ${y}px)`;
});
