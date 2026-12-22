const USERS_KEY = "nft_upgrader_users";
const SESSION_KEY = "nft_upgrader_current_user_id";
const BOT_API_URL = "https://nftgiftupgrader-1.onrender.com";
const ADMIN_TG_ID = "5125109958";

const SUPABASE_URL = "https://vmvtbjfzdckeqlxszutq.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_fHvtt5FPQjzUyCEQu-0zUw_sw8SXuOz";

const BUY_COOLDOWN_MS = 1200;

// Золотая зона строго по центру снизу (177°–183°)
const GOLD_CENTER_DEG = 180;
const GOLD_HALF_DEG = 3;
const GOLD_START_DEG = GOLD_CENTER_DEG - GOLD_HALF_DEG;
const GOLD_END_DEG = GOLD_CENTER_DEG + GOLD_HALF_DEG;

const GIFTS = [
  { id: "heart", name: "Heart", price: 15, tier: "Обычный", file: "Heart.webp" },
  { id: "teddy", name: "Teddy Bear", price: 15, tier: "Обычный", file: "Teddy Bear.webp" },
  { id: "rose", name: "Rose", price: 25, tier: "Обычный", file: "Rose.webp" },
  { id: "cake", name: "Birthday Cake", price: 50, tier: "Обычный", file: "Birthday Cake.webp" },
  { id: "flowers", name: "Flowers (Bouquet)", price: 50, tier: "Обычный", file: "Flowers.webp" },
  { id: "rocket", name: "Rocket", price: 50, tier: "Обычный", file: "Rocket.webp" },
  { id: "trophy", name: "Trophy", price: 100, tier: "Обычный", file: "Trophy.webp" },
  { id: "diamond", name: "Diamond", price: 100, tier: "Обычный", file: "Diamond.webp" },
  { id: "ice_cream", name: "Ice Cream", price: 357, tier: "NFT", file: "Choco Almond.webp" },
  { id: "ramen", name: "Ramen", price: 357, tier: "NFT", file: "Spicy Beef.webp" },
  { id: "backpack", name: "Telegram Backpack", price: 357, tier: "NFT", file: "Striker.webp" },
  { id: "torch", name: "Liberty Torch", price: 357, tier: "NFT", file: "Tribal Totem.webp" },
  { id: "socks", name: "Socks", price: 358, tier: "NFT", file: "Twin Peaks.webp" },
  { id: "liberty_fig", name: "Liberty Figure", price: 383, tier: "NFT", file: "Quarterback.webp" },
  { id: "snoop", name: "SnoopDog", price: 399, tier: "NFT", file: "SnoopDog.webp" },
  { id: "tongue", name: "Sharp Tongue", price: 3386, tier: "NFT", file: "Sharp Tongue.webp" },
  { id: "ice", name: "Ice Crystal", price: 5643, tier: "NFT", file: "Ice Crystal.webp" },
  { id: "signet", name: "Gem Signet", price: 20000, tier: "Редкий NFT", file: "Gem Signet.webp" },
  { id: "watch", name: "Swiss Watch", price: 25000, tier: "Редкий NFT", file: "Swiss Watch.webp" },
  { id: "world", name: "Golden World Trophy", price: 35000, tier: "Редкий NFT", file: "Golden World Trophy.webp" },
  { id: "locket", name: "Heart Locket", price: 45000, tier: "Редкий NFT", file: "Heart Locket.webp" },
  { id: "durov", name: "Durov's Cap", price: 100000, tier: "Топ NFT", file: "Durov's Cap.webp" }
];

const giftUrl = (file) => encodeURI(`fotki/${file}`);

let currentEditField = null;
let selectedInvIndices = [];
let selectedTargetId = null;
let activeMultiplier = null;
let arrowRotation = 0;
let isSpinning = false;
let isTopupSending = false;
let isBuying = false;
let isSyncing = false;
let lastBuyAt = 0;
let toastTimer = null;
let activeBottomTab = "inventory";

let goldHits = 0;
let defuseCount = 0;
let goldChain = 1;
let lastWonGift = null;
let autoChainActive = false;

function getUsers() {
  try { return JSON.parse(localStorage.getItem(USERS_KEY)) || []; } catch { return []; }
}
function saveUsers(users) { localStorage.setItem(USERS_KEY, JSON.stringify(users)); }
function getCurrentUser() {
  const id = localStorage.getItem(SESSION_KEY);
  return getUsers().find(u => u.id === id) || null;
}
function updateCurrentUser(mutator) {
  const users = getUsers();
  const idx = users.findIndex(u => u.id === localStorage.getItem(SESSION_KEY));
  if (idx === -1) return null;
  mutator(users[idx], users, idx);
  saveUsers(users);
  return users[idx];
}

function showError(id, msg) { const el = document.getElementById(id); el.textContent = msg; el.classList.remove("hidden"); }
function hideError(id) { const el = document.getElementById(id); el.textContent = ""; el.classList.add("hidden"); }
const normUser = (v) => v.trim().replace(/^@+/, "");

function showToast(message, type = "error", duration = 2400) {
  let el = document.getElementById("toast-center");
  if (!el) {
    el = document.createElement("div");
    el.id = "toast-center";
    el.className = "toast-center";
    document.body.appendChild(el);
  }
  el.textContent = message;
  el.className = `toast-center ${type} show`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.classList.remove("show");
  }, duration);
}

function setShopButtonsDisabled(disabled) {
  document.querySelectorAll("#shop-grid button, #inventory-grid button").forEach((btn) => {
    btn.disabled = disabled;
  });
}

function sbHeaders(extra = {}) {
  return {
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    ...extra
  };
}

function getSelectedInvSum(inv) {
  if (!Array.isArray(inv) || !selectedInvIndices.length) return 0;
  return selectedInvIndices.reduce((sum, idx) => sum + (inv[idx]?.price || 0), 0);
}

function cleanSelectedIndices(inv) {
  const len = Array.isArray(inv) ? inv.length : 0;
  selectedInvIndices = selectedInvIndices.filter(i => Number.isInteger(i) && i >= 0 && i < len);
}

// SUPABASE SYNC
async function syncFromSupabase() {
  const user = getCurrentUser();
  if (!user || isBuying || isSpinning || isSyncing) return;
  isSyncing = true;

  try {
    const qId = encodeURIComponent(user.tgId);
    const qUser = encodeURIComponent(user.username);
    const url = `${SUPABASE_URL}/rest/v1/profiles?or=(tg_id.eq.${qId},username.ilike.${qUser})&select=balance,inventory,defuse_kits`;
    const res = await fetch(url, { headers: sbHeaders() });
    if (!res.ok) return;
    const rows = await res.json();
    if (!Array.isArray(rows) || rows.length === 0) return;

    const row = rows[0];
    const dbBalance = Number(row.balance ?? 0);
    const dbInventory = Array.isArray(row.inventory) ? row.inventory : [];
    const dbDefuses = Number(row.defuse_kits ?? 0);

    updateCurrentUser(u => {
      u.balance = dbBalance;
      u.inventory = dbInventory;
    });
    defuseCount = dbDefuses;
    cleanSelectedIndices(dbInventory);

    document.getElementById("header-balance").textContent = dbBalance;
    document.getElementById("profile-balance").textContent = dbBalance;
    renderInventoryPanel();
    updateChance();
  } catch {
    // игнорируем сетевые сбои
  } finally {
    isSyncing = false;
  }
}

async function pushStateToSupabase(balance, inventory, defuseKits = defuseCount) {
  const user = getCurrentUser();
  if (!user) return false;

  try {
    const qId = encodeURIComponent(user.tgId);
    const res = await fetch(`${SUPABASE_URL}/rest/v1/profiles?tg_id=eq.${qId}`, {
      method: "PATCH",
      headers: sbHeaders({
        "Content-Type": "application/json",
        Prefer: "return=representation"
      }),
      body: JSON.stringify({
        balance,
        inventory: inventory || [],
        defuse_kits: defuseKits,
        updated_at: new Date().toISOString()
      })
    });
    return res.ok;
  } catch {
    return false;
  }
}

// AUTH
function switchAuthTab(tab) {
  hideError("auth-error");
  const isLogin = tab === "login";
  document.getElementById("tab-login-btn").classList.toggle("active", isLogin);
  document.getElementById("tab-reg-btn").classList.toggle("active", !isLogin);
  document.getElementById("login-form").classList.toggle("hidden", !isLogin);
  document.getElementById("register-form").classList.toggle("hidden", isLogin);
}

function handleRegister(e) {
  e.preventDefault();
  hideError("auth-error");
  const username = normUser(document.getElementById("reg-username").value);
  const tgId = document.getElementById("reg-tgid").value.trim();
  const password = document.getElementById("reg-password").value;

  if (username.length < 3) return showError("auth-error", "Username минимум 3 символа.");
  if (!/^\d{5,15}$/.test(tgId)) return showError("auth-error", "Telegram ID — только цифры.");
  if (password.length < 4) return showError("auth-error", "Пароль минимум 4 символа.");

  const users = getUsers();
  if (users.some(u => u.username.toLowerCase() === username.toLowerCase())) return showError("auth-error", "Такой Username уже занят.");
  if (users.some(u => u.tgId === tgId)) return showError("auth-error", "Этот Telegram ID уже занят.");

  const newUser = { id: String(Date.now()), username, tgId, password, balance: 0, inventory: [] };
  users.push(newUser);
  saveUsers(users);
  localStorage.setItem(SESSION_KEY, newUser.id);
  renderApp();
}

function handleLogin(e) {
  e.preventDefault();
  hideError("auth-error");
  const raw = document.getElementById("login-identifier").value.trim();
  const password = document.getElementById("login-password").value;
  const clean = normUser(raw).toLowerCase();

  const user = getUsers().find(u => u.username.toLowerCase() === clean || u.tgId === raw);
  if (!user) return showError("auth-error", "Аккаунт не найден.");
  if (user.password !== password) return showError("auth-error", "Неверный пароль.");

  localStorage.setItem(SESSION_KEY, user.id);
  renderApp();
}

function logout() {
  localStorage.removeItem(SESSION_KEY);
  selectedInvIndices = [];
  selectedTargetId = null;
  activeMultiplier = null;
  goldHits = 0;
  defuseCount = 0;
  goldChain = 1;
  lastWonGift = null;
  autoChainActive = false;
  setGoldGlow(false);
  renderApp();
}

// NAV
function switchPage(page) {
  ["upgrader", "shop", "profile"].forEach(p => {
    document.getElementById(`nav-${p}`).classList.toggle("active", p === page);
    document.getElementById(`page-${p}`).classList.toggle("hidden", p !== page);
  });
}

function hideTopGoldHud() {
  const hud = document.querySelector(".gold-hud");
  if (hud) hud.classList.add("hidden");
}

function setGoldGlow(active) {
  const card = document.querySelector(".wheel-card");
  const wrap = document.getElementById("wheel-wrap");
  if (card) card.classList.toggle("gold-glow", active);
  if (wrap) wrap.classList.toggle("gold-active", active);
}

function setCenterStatus(text, type = "") {
  const el = document.getElementById("upgrade-result");
  if (!el) return;
  el.className = `upgrade-result ${type}`.trim();
  el.textContent = text;
}

// ВКЛАДКИ ВНИЗУ АПГРЕЙДЕРА: [🎁 Инвентарь] и [🛒 Магазин]
function ensureBottomTabs() {
  const invGrid = document.getElementById("inventory-grid");
  if (!invGrid) return;
  const panel = invGrid.closest(".panel");
  if (!panel || panel.querySelector(".inv-switcher")) return;

  const switcher = document.createElement("div");
  switcher.className = "inv-switcher";
  switcher.style.cssText = "display:flex;gap:8px;margin-bottom:10px;";
  switcher.innerHTML = `
    <button type="button" id="tab-inv-box" class="btn-small" onclick="switchBottomTab('inventory')">🎁 Инвентарь</button>
    <button type="button" id="tab-shop-box" class="btn-small ghost" onclick="switchBottomTab('shop')">🛒 Магазин</button>
  `;
  panel.insertBefore(switcher, invGrid);
}

function switchBottomTab(tab) {
  activeBottomTab = tab;
  const invBtn = document.getElementById("tab-inv-box");
  const shopBtn = document.getElementById("tab-shop-box");
  if (invBtn) invBtn.className = tab === "inventory" ? "btn-small" : "btn-small ghost";
  if (shopBtn) shopBtn.className = tab === "shop" ? "btn-small" : "btn-small ghost";
  renderInventoryPanel();
}

function renderInventoryPanel() {
  ensureBottomTabs();
  const user = getCurrentUser();
  if (!user) return;
  const inv = Array.isArray(user.inventory) ? user.inventory : [];
  cleanSelectedIndices(inv);

  const grid = document.getElementById("inventory-grid");
  const countEl = document.getElementById("inv-count");
  if (countEl) countEl.textContent = `${inv.length} шт.`;

  if (activeBottomTab === "shop") {
    grid.innerHTML = GIFTS.map(g => `
      <div class="item-card">
        <img src="${giftUrl(g.file)}" alt="${g.name}" />
        <div class="item-name">${g.name}</div>
        <div class="item-price">★ ${g.price}</div>
        <div class="item-tier">${g.tier}</div>
        <button class="btn-small" ${isBuying ? "disabled" : ""} onclick="buyGift('${g.id}')">Купить</button>
      </div>
    `).join("");
    return;
  }

  grid.innerHTML = inv.length
    ? inv.map((item, i) => `
        <div class="item-card ${selectedInvIndices.includes(i) ? "selected" : ""}" onclick="selectInventory(${i})">
          <img src="${giftUrl(item.file)}" alt="${item.name}" />
          <div class="item-name">${item.name}</div>
          <div class="item-price">★ ${item.price}</div>
        </div>
      `).join("")
    : `<div class="muted">Пусто. Нажми «🛒 Магазин» или вкладку Магазин.</div>`;
}

// SHOP
function renderShop() {
  const grid = document.getElementById("shop-grid");
  if (!grid) return;
  grid.innerHTML = GIFTS.map(g => `
    <div class="item-card">
      <img src="${giftUrl(g.file)}" alt="${g.name}" />
      <div class="item-name">${g.name}</div>
      <div class="item-price">★ ${g.price}</div>
      <div class="item-tier">${g.tier}</div>
      <button class="btn-small" ${isBuying ? "disabled" : ""} onclick="buyGift('${g.id}')">Купить</button>
    </div>
  `).join("");
}

async function buyGift(giftId) {
  const now = Date.now();
  if (isBuying || isSpinning) return;
  if (now - lastBuyAt < BUY_COOLDOWN_MS) {
    showToast("Подожди секунду — анти-спам покупок", "gold", 1200);
    return;
  }

  const gift = GIFTS.find((g) => g.id === giftId);
  const user = getCurrentUser();
  if (!gift || !user) return;

  isBuying = true;
  lastBuyAt = now;
  setShopButtonsDisabled(true);

  try {
    const qId = encodeURIComponent(user.tgId);
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/profiles?tg_id=eq.${qId}&select=balance,inventory,defuse_kits`,
      { headers: sbHeaders() }
    );

    let currentBalance = Number(user.balance || 0);
    let currentInventory = Array.isArray(user.inventory) ? [...user.inventory] : [];
    let currentDefuses = defuseCount;

    if (res.ok) {
      const rows = await res.json();
      if (Array.isArray(rows) && rows.length > 0) {
        currentBalance = Number(rows[0].balance ?? currentBalance);
        currentInventory = Array.isArray(rows[0].inventory) ? rows[0].inventory : currentInventory;
        currentDefuses = Number(rows[0].defuse_kits ?? currentDefuses);
      }
    }

    if (currentBalance < gift.price) {
      showToast(`Недостаточно звёзд ★ (нужно ${gift.price})`, "error");
      return;
    }

    const newBalance = currentBalance - gift.price;
    const newInventory = [
      ...currentInventory,
      { id: gift.id, name: gift.name, price: gift.price, tier: gift.tier, file: gift.file }
    ];

    const saved = await pushStateToSupabase(newBalance, newInventory, currentDefuses);
    if (!saved) {
      showToast("Ошибка сохранения покупки в базе", "error");
      return;
    }

    defuseCount = currentDefuses;
    updateCurrentUser((u) => {
      u.balance = newBalance;
      u.inventory = newInventory;
    });

    showToast(`Куплено: ${gift.name} (-${gift.price} ★)`, "success", 1800);
    renderApp();
  } catch {
    showToast("Сеть не ответила, попробуй ещё раз", "error");
  } finally {
    isBuying = false;
    setShopButtonsDisabled(false);
  }
}

// ТОЛЬКО КНОПКИ ИКСОВ: x2, x3, x5, x10
function ensurePresetsRow() {
  const wheelCard = document.querySelector(".wheel-card");
  const btn = document.getElementById("upgrade-btn");
  if (!wheelCard || !btn) return;

  let row = wheelCard.querySelector(".presets-row");
  if (!row) {
    row = document.createElement("div");
    row.className = "presets-row";
    wheelCard.insertBefore(row, btn);
  }

  row.innerHTML = `
    <button type="button" class="preset-btn mult-btn" data-mult="2" onclick="applyMultiplier(2)">x2</button>
    <button type="button" class="preset-btn mult-btn" data-mult="3" onclick="applyMultiplier(3)">x3</button>
    <button type="button" class="preset-btn mult-btn" data-mult="5" onclick="applyMultiplier(5)">x5</button>
    <button type="button" class="preset-btn mult-btn" data-mult="10" onclick="applyMultiplier(10)">x10</button>
  `;
}

// Симметричная дуга выигрыша от низа (180°) вверх по обеим сторонам + золото (177°–183°)
function updateWheelRing(chance) {
  const clamped = Math.max(0, Math.min(100, Number(chance) || 0));
  const halfWin = (clamped / 100) * 180;
  const winStart = Math.max(0, GOLD_CENTER_DEG - halfWin);
  const winEnd = Math.min(360, GOLD_CENTER_DEG + halfWin);

  const loseColor = "var(--lose-zone)";
  const winColor = "var(--accent)";
  const goldColor = "var(--gold)";

  const stops = [
    `${loseColor} 0deg ${winStart}deg`,
    `${winColor} ${winStart}deg ${GOLD_START_DEG}deg`,
    `${goldColor} ${GOLD_START_DEG}deg ${GOLD_END_DEG}deg`,
    `${winColor} ${GOLD_END_DEG}deg ${winEnd}deg`,
    `${loseColor} ${winEnd}deg 360deg`
  ].join(", ");

  document.getElementById("wheel-ring").style.background = `conic-gradient(${stops})`;
}

function getNextX2Target(currentTarget) {
  const doubled = currentTarget.price * 2;
  const higher = GIFTS.filter(g => g.price >= doubled).sort((a, b) => a.price - b.price);
  return higher[0] || GIFTS[GIFTS.length - 1];
}

// Подбор подарка под выбранный икс (x2 / x3 / x5 / x10)
function applyMultiplier(mult) {
  if (isSpinning) return;
  const user = getCurrentUser();
  const inv = user?.inventory || [];
  cleanSelectedIndices(inv);
  if (!selectedInvIndices.length) return showToast("Сначала выберите подарок в инвентаре", "error");

  const betStars = getValidatedBetStars(user, true) || 0;
  const totalInput = getSelectedInvSum(inv) + betStars;
  const minTargetPrice = totalInput * mult;

  const sorted = [...GIFTS].sort((a, b) => a.price - b.price);
  const target = sorted.find(g => g.price >= minTargetPrice) || sorted[sorted.length - 1];

  activeMultiplier = activeMultiplier === mult ? null : mult;
  selectedTargetId = activeMultiplier ? target.id : selectedTargetId;
  highlightMultiplierButtons();
  renderUpgrader();
}

function highlightMultiplierButtons() {
  document.querySelectorAll(".mult-btn").forEach(btn => {
    btn.classList.toggle("active", Number(btn.dataset.mult) === activeMultiplier);
  });
}

function onInputChange() {
  activeMultiplier = null;
  highlightMultiplierButtons();
  updateChance();
}

// UPGRADER
function getValidatedBetStars(user, hasItem) {
  const raw = Math.floor(Number(document.getElementById("bet-stars").value) || 0);
  if (raw === 0) return 0;
  if (!hasItem) return null;
  if (raw < 10 || raw > (user.balance || 0)) return null;
  return raw;
}

function fillFullBalance() {
  const user = getCurrentUser();
  if (!user) return;
  const inv = user.inventory || [];
  cleanSelectedIndices(inv);
  if (!selectedInvIndices.length) return showToast("Сначала выберите подарок в инвентаре", "error");
  if ((user.balance || 0) < 10) return showToast("Минимум для доплаты — 10 ★", "error");
  document.getElementById("bet-stars").value = user.balance;
  onInputChange();
}

function getChance() {
  const user = getCurrentUser();
  if (!user || !selectedTargetId) return 0;
  const target = GIFTS.find(g => g.id === selectedTargetId);
  const inv = user.inventory || [];
  cleanSelectedIndices(inv);
  if (!target || !selectedInvIndices.length) return 0;

  const betStars = getValidatedBetStars(user, true);
  if (betStars === null) return 0;

  const totalInput = getSelectedInvSum(inv) + betStars;
  if (target.price <= 0) return 0;
  const rawChance = (totalInput / target.price) * 100;
  return Math.max(1, Math.min(80, Number(rawChance.toFixed(1))));
}

function updateChance() {
  const chance = getChance();
  document.getElementById("chance-text").textContent = `${chance}%`;
  updateWheelRing(chance);
  document.getElementById("upgrade-btn").disabled = isSpinning || chance <= 0;
}

function selectInventory(idx) {
  if (isSpinning || activeBottomTab !== "inventory") return;
  const pos = selectedInvIndices.indexOf(idx);
  if (pos === -1) {
    selectedInvIndices.push(idx);
  } else {
    selectedInvIndices.splice(pos, 1);
  }
  activeMultiplier = null;
  highlightMultiplierButtons();
  renderUpgrader();
}

function clearSource() {
  if (isSpinning) return;
  selectedInvIndices = [];
  activeMultiplier = null;
  document.getElementById("bet-stars").value = 0;
  highlightMultiplierButtons();
  renderUpgrader();
}

function selectTarget(id) {
  if (isSpinning) return;
  selectedTargetId = id;
  activeMultiplier = null;
  highlightMultiplierButtons();
  renderUpgrader();
}

function renderTargets() {
  const q = (document.getElementById("target-search").value || "").trim().toLowerCase();
  const list = GIFTS.filter(g => g.name.toLowerCase().includes(q));
  document.getElementById("targets-grid").innerHTML = list.map(g => `
    <div class="item-card ${selectedTargetId === g.id ? "selected" : ""}" onclick="selectTarget('${g.id}')">
      <img src="${giftUrl(g.file)}" alt="${g.name}" />
      <div class="item-name">${g.name}</div>
      <div class="item-price">★ ${g.price}</div>
      <div class="item-tier">${g.tier}</div>
    </div>
  `).join("");
}

function renderUpgrader() {
  hideTopGoldHud();
  ensurePresetsRow();
  highlightMultiplierButtons();

  const user = getCurrentUser();
  if (!user) return;
  const inv = user.inventory || [];
  cleanSelectedIndices(inv);

  const sourceSlot = document.getElementById("source-slot");
  if (selectedInvIndices.length) {
    const sum = getSelectedInvSum(inv);
    const first = inv[selectedInvIndices[0]];
    const label = selectedInvIndices.length === 1
      ? first.name
      : `Выбрано: ${selectedInvIndices.length} шт.`;
    sourceSlot.classList.remove("empty");
    sourceSlot.innerHTML = `<img src="${giftUrl(first.file)}" /><div>${label}</div><div class="item-price">★ ${sum}</div>`;
  } else {
    sourceSlot.classList.add("empty");
    sourceSlot.textContent = "Выберите 1 или несколько подарков";
  }

  const targetSlot = document.getElementById("target-slot");
  const target = GIFTS.find(g => g.id === selectedTargetId);
  if (target) {
    targetSlot.classList.remove("empty");
    targetSlot.innerHTML = `<img src="${giftUrl(target.file)}" /><div>${target.name}</div>`;
    document.getElementById("target-price").textContent = `ЦЕНА: ★ ${target.price}`;
  } else {
    targetSlot.classList.add("empty");
    targetSlot.textContent = "Выберите справа снизу";
    document.getElementById("target-price").textContent = "ЦЕНА: —";
  }

  renderInventoryPanel();
  renderTargets();
  updateChance();
}

function spinOnce(targetGift, chance) {
  const wheelArrow = document.getElementById("wheel-arrow");
  isSpinning = true;
  document.getElementById("upgrade-btn").disabled = true;

  const stopDeg = Math.random() * 360;
  const distFromBottom = Math.min(Math.abs(stopDeg - GOLD_CENTER_DEG), 360 - Math.abs(stopDeg - GOLD_CENTER_DEG));
  const halfWinDeg = (chance / 100) * 180;
  const hitGold = distFromBottom <= GOLD_HALF_DEG;
  const isWin = hitGold || distFromBottom <= halfWinDeg;

  const currentMod = ((arrowRotation % 360) + 360) % 360;
  const delta = ((stopDeg - currentMod) + 360) % 360;
  arrowRotation += 360 * 6 + delta;
  wheelArrow.style.transform = `rotate(${arrowRotation}deg)`;

  if (hitGold || autoChainActive) {
    setGoldGlow(true);
  }

  setTimeout(async () => {
    if (hitGold) {
      goldHits += 1;
      if (goldHits % 2 === 0) defuseCount += 1;
      goldChain *= 2;
      lastWonGift = { id: targetGift.id, name: targetGift.name, price: targetGift.price, tier: targetGift.tier, file: targetGift.file };
      autoChainActive = true;
      setGoldGlow(true);

      const nextTarget = getNextX2Target(targetGift);
      selectedTargetId = nextTarget.id;
      const defuseText = defuseCount > 0 ? ` • дефузов: ${defuseCount}` : "";
      setCenterStatus(`ЗОЛОТО x${goldChain}${defuseText} -> ${nextTarget.name}`, "gold");
      renderUpgrader();

      setTimeout(() => spinOnce(nextTarget, Math.max(15, Math.min(75, Number((chance * 0.85).toFixed(1))))), 900);
      return;
    }

    if (isWin) {
      lastWonGift = { id: targetGift.id, name: targetGift.name, price: targetGift.price, tier: targetGift.tier, file: targetGift.file };
      if (autoChainActive) {
        const nextTarget = getNextX2Target(targetGift);
        selectedTargetId = nextTarget.id;
        const defuseText = defuseCount > 0 ? ` • дефузов: ${defuseCount}` : "";
        setCenterStatus(`x${goldChain}${defuseText} -> ${nextTarget.name}`, "gold");
        renderUpgrader();
        setTimeout(() => spinOnce(nextTarget, Math.max(15, Math.min(75, Number((chance * 0.85).toFixed(1))))), 900);
        return;
      }

      const updated = updateCurrentUser(u => {
        u.inventory = u.inventory || [];
        u.inventory.push(lastWonGift);
      });
      if (updated) await pushStateToSupabase(updated.balance, updated.inventory, defuseCount);

      setCenterStatus(`ВЫИГРЫШ! ${targetGift.name} добавлен в инвентарь.`, "win");
      lastWonGift = null;
      goldChain = 1;
      setGoldGlow(false);
      isSpinning = false;
      renderApp();
      return;
    }

    if (defuseCount > 0) {
      defuseCount -= 1;
      const u = getCurrentUser();
      if (u) await pushStateToSupabase(u.balance, u.inventory, defuseCount);
      setCenterStatus(`ДЕФУЗ спас! Осталось: ${defuseCount} (x${goldChain})`, "gold");
      setTimeout(() => spinOnce(targetGift, chance), 850);
      return;
    }

    if (lastWonGift) {
      const prize = lastWonGift;
      const updated = updateCurrentUser(u => {
        u.inventory = u.inventory || [];
        u.inventory.push(prize);
      });
      if (updated) await pushStateToSupabase(updated.balance, updated.inventory, defuseCount);
      setCenterStatus(`Цепь x${goldChain} стоп! Трофей: ${prize.name}`, "win");
    } else {
      setCenterStatus("ПРОИГРЫШ! Стрелка остановилась в зоне проигрыша.", "lose");
    }

    lastWonGift = null;
    goldChain = 1;
    autoChainActive = false;
    selectedInvIndices = [];
    activeMultiplier = null;
    document.getElementById("bet-stars").value = 0;
    highlightMultiplierButtons();
    setGoldGlow(false);
    isSpinning = false;
    renderApp();
  }, 3450);
}

async function runUpgrade() {
  if (isSpinning) return;
  const user = getCurrentUser();
  const target = GIFTS.find(g => g.id === selectedTargetId);
  const inv = user?.inventory || [];
  cleanSelectedIndices(inv);
  if (!user || !target || !selectedInvIndices.length) return;

  const betStars = getValidatedBetStars(user, true);
  if (betStars === null) return showToast("Доп. звёзды: 0 или от 10 до баланса", "error");

  const chance = getChance();
  const removeSet = new Set(selectedInvIndices);
  const nextInv = inv.filter((_, i) => !removeSet.has(i));
  const nextBalance = Number(user.balance || 0) - betStars;

  selectedInvIndices = [];
  updateCurrentUser(u => {
    u.balance = nextBalance;
    u.inventory = nextInv;
  });
  await pushStateToSupabase(nextBalance, nextInv, defuseCount);

  setCenterStatus("Крутится...", "");
  spinOnce(target, chance);
}

// PROFILE EDIT
function openEditModal(field) {
  currentEditField = field;
  hideError("edit-error");
  const user = getCurrentUser();
  if (!user) return;
  document.getElementById("edit-confirm-pass").value = "";
  const input = document.getElementById("edit-new-value");
  if (field === "username") {
    document.getElementById("edit-modal-title").textContent = "Изменить Username";
    input.value = user.username;
  } else {
    document.getElementById("edit-modal-title").textContent = "Изменить Telegram ID";
    input.value = user.tgId;
  }
  document.getElementById("edit-modal").classList.remove("hidden");
}
function closeEditModal() { document.getElementById("edit-modal").classList.add("hidden"); }

function handleEditSubmit(e) {
  e.preventDefault();
  hideError("edit-error");
  const users = getUsers();
  const idx = users.findIndex(u => u.id === localStorage.getItem(SESSION_KEY));
  if (idx === -1) return;
  const user = users[idx];
  const val = document.getElementById("edit-new-value").value.trim();
  const pass = document.getElementById("edit-confirm-pass").value;

  if (pass !== user.password) return showError("edit-error", "Неверный пароль.");

  if (currentEditField === "username") {
    const clean = normUser(val);
    if (clean.length < 3) return showError("edit-error", "Минимум 3 символа.");
    if (users.some((u, i) => i !== idx && u.username.toLowerCase() === clean.toLowerCase())) return showError("edit-error", "Username занят.");
    user.username = clean;
  } else {
    if (!/^\d{5,15}$/.test(val)) return showError("edit-error", "Только цифры.");
    if (users.some((u, i) => i !== idx && u.tgId === val)) return showError("edit-error", "Telegram ID занят.");
    user.tgId = val;
  }
  saveUsers(users);
  closeEditModal();
  renderApp();
}

// TOPUP
function updateTopupPreview() {
  const user = getCurrentUser();
  if (!user) return;
  const amount = Math.max(10, Math.floor(Number(document.getElementById("topup-amount").value) || 0));
  document.getElementById("topup-preview").textContent =
    user.tgId === ADMIN_TG_ID
      ? `Админ ${user.tgId}: бесплатное подтверждение в боте для @${user.username} (${amount} ★)`
      : `Аккаунт @${user.username} — оплата ${amount} ★ через бота`;
}

function openTopupModal() {
  updateTopupPreview();
  document.getElementById("topup-modal").classList.remove("hidden");
}
function closeTopupModal() { document.getElementById("topup-modal").classList.add("hidden"); }

async function startTelegramTopup() {
  if (isTopupSending) return;
  const user = getCurrentUser();
  if (!user) return;
  const amount = Math.floor(Number(document.getElementById("topup-amount").value) || 0);
  if (amount < 10) return showToast("Минимум 10 ★", "error");

  const preview = document.getElementById("topup-preview");
  isTopupSending = true;
  preview.textContent = "Отправляем запрос в бота...";

  try {
    const res = await fetch(`${BOT_API_URL}/topup-request`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: user.username,
        tg_id: user.tgId,
        amount
      })
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      preview.textContent = "Бот не смог написать этому ID — пусть пользователь нажмёт /start в боте.";
      return;
    }
    preview.textContent = "Запрос отправлен! Подтверди в боте — баланс обновится.";
    setTimeout(syncFromSupabase, 2000);
  } catch {
    preview.textContent = "Нет связи с сервером бота (если Render уснул — подожди 30–50 сек и нажми снова).";
  } finally {
    isTopupSending = false;
  }
}

// RENDER
function renderApp() {
  const user = getCurrentUser();
  document.getElementById("auth-screen").classList.toggle("hidden", !!user);
  document.getElementById("app-screen").classList.toggle("hidden", !user);
  if (!user) return;

  document.getElementById("header-nick").textContent = "@" + user.username;
  document.getElementById("header-balance").textContent = user.balance || 0;
  document.getElementById("profile-username").textContent = "@" + user.username;
  document.getElementById("profile-tgid").textContent = user.tgId;
  document.getElementById("profile-balance").textContent = user.balance || 0;

  renderShop();
  renderUpgrader();
  syncFromSupabase();
}

renderApp();
setInterval(syncFromSupabase, 10000);
