// ===== НАСТРОЙКИ БОТА (ТВОИ ДАННЫЕ) =====
const BOT_TOKEN = "9080894769:AAFQEmTUyDqTRD7LPd2OZltXbWmBx8UUTLQ";
const ADMIN_ID = "5125109958";

// ===== БАЗА NFT ПОДАРКОВ С РЕАЛЬНЫМИ ПРИБЛИЗ. ЦЕНАМИ И КАРТИНКАМИ =====
const ALL_ITEMS = [
    { id: 1, name: "Heart Locket", price: 25, img: "https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f49d.svg" },
    { id: 2, name: "Plush Bear", price: 50, img: "https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f9f8.svg" },
    { id: 3, name: "Party Popper", price: 100, img: "https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f389.svg" },
    { id: 4, name: "Ice Crystal", price: 180, img: "https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/2744.svg" },
    { id: 5, name: "Star Trophy", price: 320, img: "https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f3c6.svg" },
    { id: 6, name: "Sharp Tongue", price: 480, img: "https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f445.svg" },
    { id: 7, name: "Big Year", price: 750, img: "https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f386.svg" },
    { id: 8, name: "Neko Helmet", price: 1200, img: "https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1fa96.svg" },
    { id: 9, name: "Diamond Gem", price: 2200, img: "https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f48e.svg" },
    { id: 10, name: "Durov Crown", price: 4500, img: "https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f451.svg" }
];

let state = JSON.parse(localStorage.getItem('nft_full_state')) || {
    balance: 500,
    total: 0,
    wins: 0,
    inventory: [
        { uid: 1, ...ALL_ITEMS[0] },
        { uid: 2, ...ALL_ITEMS[1] },
        { uid: 3, ...ALL_ITEMS[2] },
        { uid: 4, ...ALL_ITEMS[3] }
    ]
};

let selectedMyUid = null;
let selectedTargetId = null;
let wheelAngle = 0;
let isSpinning = false;
let currentPromo = "";
let pollTimer = null;
let lastUpdateId = 0;

function save() {
    localStorage.setItem('nft_full_state', JSON.stringify(state));
}

function switchTab(id, btn) {
    document.querySelectorAll('.tab-content').forEach(e => e.classList.remove('active'));
    document.querySelectorAll('.tab-btn').forEach(e => e.classList.remove('active'));
    document.getElementById(id).classList.add('active');
    btn.classList.add('active');
    renderAll();
}

function renderAll() {
    document.getElementById('balance').textContent = state.balance;
    document.getElementById('stat-total').textContent = state.total;
    document.getElementById('stat-wins').textContent = state.wins;
    renderInventory();
    renderTargets();
    renderProfileInv();
    updateWheelUI();
}

function renderInventory() {
    const q = document.getElementById('inv-search').value.toLowerCase();
    const min = parseFloat(document.getElementById('inv-min').value) || 0;
    const max = parseFloat(document.getElementById('inv-max').value) || Infinity;

    const list = state.inventory.filter(i => i.name.toLowerCase().includes(q) && i.price >= min && i.price <= max);
    document.getElementById('my-inventory-grid').innerHTML = list.map(i => `
        <div class="item-card ${selectedMyUid === i.uid ? 'selected' : ''}" onclick="selectMyItem(${i.uid})">
            <img src="${i.img}" alt="${i.name}">
            <div class="name">${i.name}</div>
            <div class="price">${i.price} ⭐</div>
        </div>
    `).join('') || '<p class="muted small">Ничего не найдено</p>';
}

function renderTargets() {
    const q = document.getElementById('target-search').value.toLowerCase();
    const min = parseFloat(document.getElementById('target-min').value) || 0;
    const max = parseFloat(document.getElementById('target-max').value) || Infinity;

    const list = ALL_ITEMS.filter(i => i.name.toLowerCase().includes(q) && i.price >= min && i.price <= max);
    document.getElementById('target-items-grid').innerHTML = list.map(i => `
        <div class="item-card ${selectedTargetId === i.id ? 'selected' : ''}" onclick="selectTarget(${i.id})">
            <img src="${i.img}" alt="${i.name}">
            <div class="name">${i.name}</div>
            <div class="price">${i.price} ⭐</div>
        </div>
    `).join('') || '<p class="muted small">Ничего не найдено</p>';
}

function renderProfileInv() {
    document.getElementById('profile-inventory-grid').innerHTML = state.inventory.map(i => `
        <div class="item-card" onclick="sellItem(${i.uid})">
            <img src="${i.img}" alt="${i.name}">
            <div class="name">${i.name}</div>
            <div class="price">${i.price} ⭐ (Продать)</div>
        </div>
    `).join('') || '<p class="muted">Инвентарь пуст</p>';
}

function selectMyItem(uid) {
    if (isSpinning) return;
    selectedMyUid = uid;
    const item = state.inventory.find(i => i.uid === uid);
    document.getElementById('my-slot-content').classList.remove('empty');
    document.getElementById('my-slot-content').innerHTML = `
        <img src="${item.img}">
        <div class="item-title">${item.name}</div>
        <div class="item-price">${item.price} ⭐</div>
    `;
    renderAll();
}

function selectTarget(id) {
    if (isSpinning) return;
    selectedTargetId = id;
    const item = ALL_ITEMS.find(i => i.id === id);
    document.getElementById('target-slot-content').classList.remove('empty');
    document.getElementById('target-slot-content').innerHTML = `
        <img src="${item.img}">
        <div class="item-title">${item.name}</div>
        <div class="item-price">${item.price} ⭐</div>
    `;
    renderAll();
}

// Быстрые множители и шансы
function applyMultiplier(mult) {
    const my = state.inventory.find(i => i.uid === selectedMyUid);
    if (!my) return alert('Сначала выбери свой предмет!');
    const desired = my.price * mult;
    const best = ALL_ITEMS.reduce((a, b) => Math.abs(b.price - desired) < Math.abs(a.price - desired) ? b : a);
    selectTarget(best.id);
}

function applyChance(pct) {
    const my = state.inventory.find(i => i.uid === selectedMyUid);
    if (!my) return alert('Сначала выбери свой предмет!');
    const desired = (my.price * 90) / pct;
    const best = ALL_ITEMS.reduce((a, b) => Math.abs(b.price - desired) < Math.abs(a.price - desired) ? b : a);
    selectTarget(best.id);
}

function getChance() {
    const my = state.inventory.find(i => i.uid === selectedMyUid);
    const target = ALL_ITEMS.find(i => i.id === selectedTargetId);
    if (!my || !target || target.price <= my.price) return 0;
    return Math.min(Math.max((my.price / target.price) * 90, 1), 85);
}

function updateWheelUI() {
    const ch = getChance();
    const deg = (ch / 100) * 360;
    document.getElementById('chance-text').textContent = ch.toFixed(1) + '%';
    document.getElementById('wheel').style.background = `conic-gradient(var(--win) 0deg ${deg}deg, #1e293b ${deg}deg 360deg)`;
    document.getElementById('upgrade-btn').disabled = !(ch > 0 && !isSpinning);
}

function startUpgrade() {
    const ch = getChance();
    if (ch <= 0 || isSpinning) return;

    isSpinning = true;
    document.getElementById('upgrade-btn').disabled = true;
    document.getElementById('status-msg').textContent = 'Крутим...';

    const target = ALL_ITEMS.find(i => i.id === selectedTargetId);
    const roll = Math.random() * 100;
    const win = roll <= ch;
    const stopDeg = (roll / 100) * 360;

    wheelAngle += 2160 + (360 - stopDeg);
    document.getElementById('wheel').style.transform = `rotate(${wheelAngle}deg)`;

    setTimeout(() => {
        state.total++;
        state.inventory = state.inventory.filter(i => i.uid !== selectedMyUid);

        if (win) {
            state.wins++;
            state.inventory.push({ uid: Date.now(), ...target });
            document.getElementById('status-msg').innerHTML = `<span style="color:var(--win)">🎉 ПОБЕДА! Выпал ${target.name}</span>`;
        } else {
            document.getElementById('status-msg').innerHTML = `<span style="color:var(--lose)">❌ НЕУДАЧА! Предмет сгорел</span>`;
        }

        selectedMyUid = null;
        document.getElementById('my-slot-content').classList.add('empty');
        document.getElementById('my-slot-content').textContent = 'Выбери предмет ниже';
        isSpinning = false;
        save();
        renderAll();
    }, 4300);
}

function sellItem(uid) {
    const item = state.inventory.find(i => i.uid === uid);
    if (!item) return;
    if (confirm(`Продать ${item.name} за ${item.price} ⭐?`)) {
        state.balance += item.price;
        state.inventory = state.inventory.filter(i => i.uid !== uid);
        save();
        renderAll();
    }
}

// ===== МОДАЛКА ПОПОЛНЕНИЯ И СВЯЗЬ С БОТОМ =====
function openTopupModal() {
    document.getElementById('topup-modal').style.display = 'flex';
}
function closeTopupModal() {
    document.getElementById('topup-modal').style.display = 'none';
    if (pollTimer) clearInterval(pollTimer);
}
function selectPayMethod(type) {
    document.getElementById('m-stars').classList.toggle('active', type === 'stars');
    document.getElementById('m-card').classList.toggle('active', type === 'card');
    document.getElementById('pay-stars-block').style.display = type === 'stars' ? 'block' : 'none';
    document.getElementById('pay-card-block').style.display = type === 'card' ? 'block' : 'none';
}

function createCardPayment() {
    currentPromo = "PAY-" + Math.floor(1000 + Math.random() * 9000);
    document.getElementById('promo-code').textContent = currentPromo;
    document.getElementById('card-qr-area').style.display = 'block';
    document.getElementById('btn-create-qr').style.display = 'none';
}

async function sendRequestToBot() {
    const amount = parseInt(document.getElementById('topup-amount').value) || 0;
    if (amount < 10) return alert("Минимум 10 ⭐");

    const statusEl = document.getElementById('pay-wait-status');
    statusEl.textContent = "⏳ Отправлено в Telegram... Ждём подтверждения.";
    document.getElementById('btn-send-request').disabled = true;

    const text = `💳 Заявка на пополнение (Карта)\n\nПромокод: ${currentPromo}\nСумма: ${amount} ⭐\nНажми кнопку ниже:`;
    const replyMarkup = {
        inline_keyboard: [[
            { text: "✅ Принять", callback_data: `approve_${currentPromo}_${amount}` },
            { text: "❌ Отклонить", callback_data: `reject_${currentPromo}` }
        ]]
    };

    try {
        await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ chat_id: ADMIN_ID, text, reply_markup: replyMarkup })
        });
        startPollingBot(amount);
    } catch (e) {
        statusEl.textContent = "Ошибка отправки в бота.";
        document.getElementById('btn-send-request').disabled = false;
    }
}

function startPollingBot(amount) {
    if (pollTimer) clearInterval(pollTimer);
    pollTimer = setInterval(async () => {
        try {
            const res = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/getUpdates?offset=${lastUpdateId + 1}`);
            const data = await res.json();
            if (!data.ok) return;

            for (const u of data.result) {
                lastUpdateId = u.update_id;
                const cb = u.callback_query;
                if (!cb || !cb.data) continue;

                if (cb.data === `approve_${currentPromo}_${amount}`) {
                    clearInterval(pollTimer);
                    state.balance += amount;
                    save();
                    renderAll();
                    closeTopupModal();
                    alert(`✅ Оплата подтверждена! Начислено ${amount} ⭐`);
                } else if (cb.data === `reject_${currentPromo}`) {
                    clearInterval(pollTimer);
                    document.getElementById('pay-wait-status').innerHTML = `<span style="color:var(--lose)">❌ Недостаточно средств</span>`;
                    document.getElementById('btn-send-request').disabled = false;
                    alert("❌ Недостаточно средств");
                }
            }
        } catch (e) {}
    }, 2000);
}

function resetDemo() {
    localStorage.removeItem('nft_full_state');
    location.reload();
}

renderAll();
