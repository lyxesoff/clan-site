const USERS_KEY = "nft_upgrader_users";
const SESSION_KEY = "nft_upgrader_current_user_id";
const BOT_API_URL = "https://nftgiftupgrader-1.onrender.com";
const ADMIN_TG_ID = "5125109958";

const SUPABASE_URL = "https://vmvtbjfzdckeqlxszutq.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_fHvtt5FPQjzUyCEQu-0zUw_sw8SXuOz";

const BUY_COOLDOWN_MS = 1200;
const WITHDRAW_COOLDOWN_MS = 2 * 24 * 60 * 60 * 1000; // 2 дня

// Жёсткая экономика апгрейда
const MAX_UPGRADE_CHANCE = 52;
const CHANCE_EXPONENT = 1.38;
const CHANCE_HOUSE_FACTOR = 0.68;

// Золотая зона строго по центру снизу (178.5°–181.5°)
const GOLD_CENTER_DEG = 180;
const GOLD_HALF_DEG = 1.5;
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

  // Расширенный пул NFT (на базе имеющихся .webp в /fotki)
  { id: "ice_cream", name: "Ice Cream", price: 357, tier: "NFT", file: "Choco Almond.webp" },
  { id: "ramen", name: "Ramen", price: 357, tier: "NFT", file: "Spicy Beef.webp" },
  { id: "backpack", name: "Telegram Backpack", price: 357, tier: "NFT", file: "Striker.webp" },
  { id: "torch", name: "Liberty Torch", price: 357, tier: "NFT", file: "Tribal Totem.webp" },
  { id: "socks", name: "Socks", price: 358, tier: "NFT", file: "Twin Peaks.webp" },
  { id: "liberty_fig", name: "Liberty Figure", price: 383, tier: "NFT", file: "Quarterback.webp" },
  { id: "snoop", name: "SnoopDog", price: 399, tier: "NFT", file: "SnoopDog.webp" },
  { id: "nft_choco", name: "Choco Almond NFT", price: 720, tier: "NFT", file: "Choco Almond.webp" },
  { id: "nft_spicy", name: "Spicy Beef NFT", price: 1150, tier: "NFT", file: "Spicy Beef.webp" },
  { id: "nft_striker", name: "Striker NFT", price: 1850, tier: "NFT", file: "Striker.webp" },
  { id: "nft_totem", name: "Tribal Totem NFT", price: 2600, tier: "NFT", file: "Tribal Totem.webp" },
  { id: "tongue", name: "Sharp Tongue", price: 3386, tier: "NFT", file: "Sharp Tongue.webp" },
  { id: "nft_peaks", name: "Twin Peaks NFT", price: 4400, tier: "NFT", file: "Twin Peaks.webp" },
  { id: "ice", name: "Ice Crystal", price: 5643, tier: "NFT", file: "Ice Crystal.webp" },
  { id: "nft_qb", name: "Quarterback NFT", price: 9800, tier: "NFT", file: "Quarterback.webp" },

  // Редкий NFT
  { id: "signet", name: "Gem Signet", price: 20000, tier: "Редкий NFT", file: "Gem Signet.webp" },
  { id: "watch", name: "Swiss Watch", price: 25000, tier: "Редкий NFT", file: "Swiss Watch.webp" },
  { id: "world", name: "Golden World Trophy", price: 35000, tier: "Редкий NFT", file: "Golden World Trophy.webp" },
  { id: "locket", name: "Heart Locket", price: 45000, tier: "Редкий NFT", file: "Heart Locket.webp" },
  { id: "rare_signet_gold", name: "Imperial Signet", price: 62000, tier: "Редкий NFT", file: "Gem Signet.webp" },
  { id: "rare_watch_chron", name: "Chronograph Reserve", price: 78000, tier: "Редкий NFT", file: "Swiss Watch.webp" },

  // Топ NFT
  { id: "durov", name: "Durov's Cap", price: 100000, tier: "Топ NFT", file: "Durov's Cap.webp" },
  { id: "top_locket_royal", name: "Royal Heart Locket", price: 145000, tier: "Топ NFT", file: "Heart Locket.webp" },
  { id: "top_durov_prime", name: "Durov's Cap Prime", price: 220000, tier: "Топ NFT", file: "Durov's Cap.webp" }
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
let isInvBusy = false;
let isSyncing = false;
let lastBuyAt = 0;
let toastTimer = null;
let activeBottomTab = "inventory";

let goldHits = 0;
let defuseCount = 0;
let goldChain = 1;
let lastWonGift = null;
let autoChainActive = false;

function normalizeInvItem(raw, idx = 0) {
  const uid = raw?.uid || `item_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 7)}`;
  const withdrawUntil = Number(raw?.withdrawUntil || raw?.withdraw_until || 0);
  const catalogMatch = GIFTS.find(g => g.id === raw?.id || g.name === raw?.name);
  const tier = raw?.tier || catalogMatch?.tier || "Обычный";
  return {
    uid,
    id: raw?.id || catalogMatch?.id || "gift",
    name: raw?.name || catalogMatch?.name || "Gift",
    price: Number(raw?.price ?? catalogMatch?.price ?? 0),
    tier,
    file: raw?.file || catalogMatch?.file || "Heart.webp",
    withdrawUntil
  };
}

function normalizeInventory(list) {
  if (!Array.isArray(list)) return [];
  return list.map((item, i) => normalizeInvItem(item, i));
}

function isNftItem(item) {
  const tier = String(item?.tier || "").toLowerCase();
  if (tier.includes("nft")) return true;
  const match = GIFTS.find(g => g.id === item?.id || g.name === item?.name);
  return String(match?.tier || "").toLowerCase().includes("nft");
}

function isItemWithdrawn(item) {
  return Number(item?.withdrawUntil || 0) > Date.now();
}

function formatCooldown(msLeft) {
  const totalSec = Math.max(0, Math.floor(msLeft / 1000));
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n) => String(n).padStart(2, "0");
  return days > 0 ? `${days}д ${pad(hours)}:${pad(mins)}:${pad(secs)}` : `${pad(hours)}:${pad(mins)}:${pad(secs)}`;
}

function getUsers() {
  try { return JSON.parse(localStorage.getItem(USERS_KEY)) || []; } catch { return []; }
}
function saveUsers(users) { localStorage.setItem(USERS_KEY, JSON.stringify(users)); }
function getCurrentUser() {
  const id = localStorage.getItem(SESSION_KEY);
  const user = getUsers().find(u => u.id === id) || null;
  if (user) user.inventory = normalizeInventory(user.inventory);
  return user;
}
function updateCurrentUser(mutator) {
  const users = getUsers();
  const idx = users.findIndex(u => u.id === localStorage.getItem(SESSION_KEY));
  if (idx === -1) return null;
  users[idx].inventory = normalizeInventory(users[idx].inventory);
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
  document.querySelectorAll("#shop-grid button, #inventory-grid button, .profile-inv-grid button").forEach((btn) => {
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
  selectedInvIndices = selectedInvIndices.filter(
    i => Number.isInteger(i) && i >= 0 && i < len && !isItemWithdrawn(inv[i])
  );
}

// SUPABASE SYNC
async function syncFromSupabase() {
  const user = getCurrentUser();
  if (!user || isBuying || isInvBusy || isSpinning || isSyncing) return;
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
    const dbInventory = normalizeInventory(row.inventory);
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
    renderProfileInventory();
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
        inventory: normalizeInventory(inventory),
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
  if (page === "profile") renderProfileInventory();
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

// ИНВЕНТАРЬ В ПРОФИЛЕ: продать на баланс / вывести в ТГ с КД 2 дня (вывод только для NFT)
function ensureProfileInventorySection() {
  const profileCard = document.querySelector(".profile-card");
  if (!profileCard || profileCard.querySelector(".profile-inv-section")) return;

  const section = document.createElement("div");
  section.className = "profile-inv-section";
  section.innerHTML = `
    <div class="profile-inv-head">
      <h3>Инвентарь профиля</h3>
      <span class="muted" id="profile-inv-count">0 шт.</span>
    </div>
    <div class="profile-inv-grid" id="profile-inv-grid"></div>
  `;
  const logoutBtn = profileCard.querySelector(".btn-danger");
  if (logoutBtn) {
    profileCard.insertBefore(section, logoutBtn);
  } else {
    profileCard.appendChild(section);
  }
}

function renderProfileInventory() {
  ensureProfileInventorySection();
  const user = getCurrentUser();
  const grid = document.getElementById("profile-inv-grid");
  const countEl = document.getElementById("profile-inv-count");
  if (!user || !grid) return;

  const inv = normalizeInventory(user.inventory);
  if (countEl) countEl.textContent = `${inv.length} шт.`;

  if (!inv.length) {
    grid.innerHTML = `<div class="muted">Инвентарь пуст.</div>`;
    return;
  }

  const now = Date.now();
  grid.innerHTML = inv.map((item, idx) => {
    const left = Number(item.withdrawUntil || 0) - now;
    const locked = left > 0;
    const canWithdraw = isNftItem(item);
    return `
      <div class="inv-card ${locked ? "withdrawn" : ""}" data-uid="${item.uid}">
        ${locked ? `
          <div class="inv-lock-overlay">
            <div class="inv-lock-title">ВЫВЕДЕНО</div>
            <div class="inv-lock-timer" data-until="${item.withdrawUntil}">${formatCooldown(left)}</div>
          </div>
        ` : ""}
        <div class="inv-card-body">
          <img src="${giftUrl(item.file)}" alt="${item.name}" />
          <div class="item-name">${item.name}</div>
          <div class="item-tier">${item.tier}</div>
          <div class="item-price">★ ${item.price}</div>
          <div class="inv-actions">
            <button type="button" class="btn-small ghost" ${locked || isInvBusy ? "disabled" : ""} onclick="sellInventoryItem(${idx})">Продать</button>
            <button type="button" class="btn-small" ${locked || isInvBusy || !canWithdraw ? "disabled" : ""} title="${canWithdraw ? "Вывести NFT в Telegram" : "Вывод доступен только для NFT"}" onclick="withdrawInventoryItem(${idx})">${canWithdraw ? "Вывести" : "Только NFT"}</button>
          </div>
        </div>
      </div>
    `;
  }).join("");
}

function tickProfileTimers() {
  const timers = document.querySelectorAll(".inv-lock-timer");
  if (!timers.length) return;
  const now = Date.now();
  let needRerender = false;
  timers.forEach(el => {
    const until = Number(el.dataset.until || 0);
    const left = until - now;
    if (left <= 0) {
      needRerender = true;
    } else {
      el.textContent = formatCooldown(left);
    }
  });
  if (needRerender) {
    renderProfileInventory();
    renderInventoryPanel();
  }
}

async function sellInventoryItem(idx) {
  if (isInvBusy || isSpinning) return;
  const user = getCurrentUser();
  if (!user) return;
  const inv = normalizeInventory(user.inventory);
  const item = inv[idx];
  if (!item) return;
  if (isItemWithdrawn(item)) {
    return showToast("Предмет уже выведен (КД 2 дня)", "gold");
  }

  isInvBusy = true;
  setShopButtonsDisabled(true);

  try {
    const nextInv = inv.filter((_, i) => i !== idx);
    const nextBalance = Number(user.balance || 0) + Number(item.price || 0);

    const saved = await pushStateToSupabase(nextBalance, nextInv, defuseCount);
    if (!saved) {
      return showToast("Ошибка продажи в базе", "error");
    }

    selectedInvIndices = [];
    updateCurrentUser(u => {
      u.balance = nextBalance;
      u.inventory = nextInv;
    });
    showToast(`Продано: ${item.name} (+${item.price} ★)`, "success", 1800);
    renderApp();
  } finally {
    isInvBusy = false;
    setShopButtonsDisabled(false);
  }
}

async function withdrawInventoryItem(idx) {
  if (isInvBusy || isSpinning) return;
  const user = getCurrentUser();
  if (!user) return;
  const inv = normalizeInventory(user.inventory);
  const item = inv[idx];
  if (!item) return;
  if (isItemWithdrawn(item)) {
    return showToast("Предмет уже выведен (КД 2 дня)", "gold");
  }
  if (!isNftItem(item)) {
    return showToast("Нельзя выводить простые подарки — только NFT", "error");
  }

  isInvBusy = true;
  setShopButtonsDisabled(true);

  try {
    const withdrawUntil = Date.now() + WITHDRAW_COOLDOWN_MS;
    const nextInv = inv.map((it, i) => i === idx ? { ...it, withdrawUntil } : it);

    try {
      await fetch(`${BOT_API_URL}/withdraw-request`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: user.username,
          tg_id: user.tgId,
          item_id: item.id,
          item_name: item.name,
          tier: item.tier,
          price: item.price,
          withdraw_until: withdrawUntil
        })
      });
    } catch {
      // игнорируем недоступность бота
    }

    const saved = await pushStateToSupabase(Number(user.balance || 0), nextInv, defuseCount);
    if (!saved) {
      return showToast("Ошибка сохранения вывода в базе", "error");
    }

    selectedInvIndices = [];
    updateCurrentUser(u => {
      u.inventory = nextInv;
    });
    showToast(`Выведено в ТГ: ${item.name} (КД 2 дня)`, "gold", 2200);
    renderApp();
  } finally {
    isInvBusy = false;
    setShopButtonsDisabled(false);
  }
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
  const inv = normalizeInventory(user.inventory);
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

  const now = Date.now();
  grid.innerHTML = inv.length
    ? inv.map((item, i) => {
        const left = Number(item.withdrawUntil || 0) - now;
        const locked = left > 0;
        return `
          <div class="item-card ${locked ? "withdrawn" : ""} ${selectedInvIndices.includes(i) ? "selected" : ""}" onclick="${locked ? "" : `selectInventory(${i})`}">
            ${locked ? `
              <div class="inv-lock-overlay">
                <div class="inv-lock-title">ВЫВЕДЕНО</div>
                <div class="inv-lock-timer" data-until="${item.withdrawUntil}">${formatCooldown(left)}</div>
              </div>
            ` : ""}
            <img src="${giftUrl(item.file)}" alt="${item.name}" />
            <div class="item-name">${item.name}</div>
            <div class="item-price">★ ${item.price}</div>
          </div>
        `;
      }).join("")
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
    let currentInventory = normalizeInventory(user.inventory);
    let currentDefuses = defuseCount;

    if (res.ok) {
      const rows = await res.json();
      if (Array.isArray(rows) && rows.length > 0) {
        currentBalance = Number(rows[0].balance ?? currentBalance);
        currentInventory = normalizeInventory(rows[0].inventory);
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
      normalizeInvItem({ id: gift.id, name: gift.name, price: gift.price, tier: gift.tier, file: gift.file }, currentInventory.length)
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

// Симметричная дуга выигрыша от низа (180°) вверх по обеим сторонам + золото (178.5°–181.5°)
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

function findTargetForMultiplier(totalInput, mult) {
  const sorted = [...GIFTS].sort((a, b) => a.price - b.price);
  const exactOrHigher = sorted.find(g => g.price >= totalInput * mult);
  if (exactOrHigher) return { target: exactOrHigher, fallback: false };

  const strictlyHigher = sorted.find(g => g.price > totalInput);
  if (strictlyHigher) return { target: strictlyHigher, fallback: true };

  return { target: null, fallback: false };
}

function applyMultiplier(mult) {
  if (isSpinning) return;
  const user = getCurrentUser();
  const inv = normalizeInventory(user?.inventory);
  cleanSelectedIndices(inv);
  if (!selectedInvIndices.length) return showToast("Сначала выберите подарок в инвентаре", "error");

  const selectedSum = getSelectedInvSum(inv);
  const betStars = getValidatedBetStars(user, selectedSum, true) || 0;
  const totalInput = selectedSum + betStars;

  const { target, fallback } = findTargetForMultiplier(totalInput, mult);

  if (!target) {
    return showToast("Для этой суммы нет цели дороже в каталоге", "error");
  }

  activeMultiplier = mult;
  selectedTargetId = target.id;
  highlightMultiplierButtons();
  renderUpgrader();

  if (fallback) {
    showToast(`Нет x${mult} — выбрана цель ${target.name} (★ ${target.price})`, "gold", 1800);
  }
}

function highlightMultiplierButtons() {
  document.querySelectorAll(".mult-btn").forEach(btn => {
    btn.classList.toggle("active", Number(btn.dataset.mult) === activeMultiplier);
  });
}

function onInputChange() {
  activeMultiplier = null;
  highlightMultiplierButtons();
  renderUpgrader();
}

// Доп. звёзды добавляются СВЕРХУ к цене выбранных предметов (0 или от 10 до баланса)
function getValidatedBetStars(user, selectedSum, silent = true) {
  const raw = Math.floor(Number(document.getElementById("bet-stars").value) || 0);
  if (raw === 0) return 0;
  if (!selectedInvIndices.length) {
    if (!silent) showToast("Сначала выберите подарок в инвентаре", "error");
    return null;
  }
  if (raw < 10) {
    if (!silent) showToast("Доп. звёзды: 0 или минимум 10 ★", "error");
    return null;
  }
  if (raw > Number(user.balance || 0)) {
    if (!silent) showToast("Недостаточно звёзд ★ на балансе", "error");
    return null;
  }
  return raw;
}

function fillFullBalance() {
  const user = getCurrentUser();
  if (!user) return;
  const inv = normalizeInventory(user.inventory);
  cleanSelectedIndices(inv);
  if (!selectedInvIndices.length) return showToast("Сначала выберите подарок в инвентаре", "error");

  const balance = Number(user.balance || 0);
  if (balance < 10) {
    return showToast("Минимум для доплаты — 10 ★", "error");
  }
  document.getElementById("bet-stars").value = balance;
  onInputChange();
}

function getChance() {
  const user = getCurrentUser();
  if (!user || !selectedTargetId) return 0;
  const target = GIFTS.find(g => g.id === selectedTargetId);
  const inv = normalizeInventory(user.inventory);
  cleanSelectedIndices(inv);
  if (!target || !selectedInvIndices.length) return 0;

  const selectedSum = getSelectedInvSum(inv);
  const betStars = getValidatedBetStars(user, selectedSum, true);
  if (betStars === null) return 0;

  const totalInput = selectedSum + betStars;
  if (target.price <= totalInput) return 0;

  const ratio = totalInput / target.price;
  const curved = Math.pow(ratio, CHANCE_EXPONENT) * 100 * CHANCE_HOUSE_FACTOR;
  return Math.max(1, Math.min(MAX_UPGRADE_CHANCE, Number(curved.toFixed(1))));
}

function updateChance() {
  const chance = getChance();
  document.getElementById("chance-text").textContent = `${chance}%`;
  updateWheelRing(chance);
  document.getElementById("upgrade-btn").disabled = isSpinning || chance <= 0;
}

function selectInventory(idx) {
  if (isSpinning || activeBottomTab !== "inventory") return;
  const user = getCurrentUser();
  const inv = normalizeInventory(user?.inventory);
  if (isItemWithdrawn(inv[idx])) {
    return showToast("Предмет выведен (КД 2 дня)", "gold");
  }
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
  const user = getCurrentUser();
  const inv = normalizeInventory(user?.inventory);
  cleanSelectedIndices(inv);
  const selectedSum = getSelectedInvSum(inv);
  const betStars = getValidatedBetStars(user, selectedSum, true) || 0;
  const totalInput = selectedSum + betStars;
  const target = GIFTS.find(g => g.id === id);

  if (target && selectedInvIndices.length && target.price <= totalInput) {
    return showToast(`Цель должна быть дороже ★ ${totalInput}`, "error");
  }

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
  const inv = normalizeInventory(user.inventory);
  cleanSelectedIndices(inv);

  const sourceSlot = document.getElementById("source-slot");
  if (selectedInvIndices.length) {
    const sum = getSelectedInvSum(inv);
    const betStars = getValidatedBetStars(user, sum, true) || 0;
    const total = sum + betStars;
    const first = inv[selectedInvIndices[0]];
    const label = selectedInvIndices.length === 1
      ? first.name
      : `Выбрано: ${selectedInvIndices.length} шт.`;
    const priceText = betStars > 0 ? `★ ${total} (${sum} + ${betStars})` : `★ ${sum}`;
    sourceSlot.classList.remove("empty");
    sourceSlot.innerHTML = `<img src="${giftUrl(first.file)}" /><div>${label}</div><div class="item-price">${priceText}</div>`;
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
      lastWonGift = normalizeInvItem({ id: targetGift.id, name: targetGift.name, price: targetGift.price, tier: targetGift.tier, file: targetGift.file });
      autoChainActive = true;
      setGoldGlow(true);

      const nextTarget = getNextX2Target(targetGift);
      selectedTargetId = nextTarget.id;
      const defuseText = defuseCount > 0 ? ` • дефузов: ${defuseCount}` : "";
      setCenterStatus(`ЗОЛОТО x${goldChain}${defuseText} -> ${nextTarget.name}`, "gold");
      renderUpgrader();

      const nextChance = Math.max(5, Math.min(40, Number((chance * 0.62).toFixed(1))));
      setTimeout(() => spinOnce(nextTarget, nextChance), 900);
      return;
    }

    if (isWin) {
      lastWonGift = normalizeInvItem({ id: targetGift.id, name: targetGift.name, price: targetGift.price, tier: targetGift.tier, file: targetGift.file });
      if (autoChainActive) {
        const nextTarget = getNextX2Target(targetGift);
        selectedTargetId = nextTarget.id;
        const defuseText = defuseCount > 0 ? ` • дефузов: ${defuseCount}` : "";
        setCenterStatus(`x${goldChain}${defuseText} -> ${nextTarget.name}`, "gold");
        renderUpgrader();
        const nextChance = Math.max(5, Math.min(40, Number((chance * 0.62).toFixed(1))));
        setTimeout(() => spinOnce(nextTarget, nextChance), 900);
        return;
      }

      const updated = updateCurrentUser(u => {
        u.inventory = normalizeInventory(u.inventory);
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
        u.inventory = normalizeInventory(u.inventory);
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
  const inv = normalizeInventory(user?.inventory);
  cleanSelectedIndices(inv);
  if (!user || !selectedInvIndices.length) return showToast("Сначала выберите подарок в инвентаре", "error");

  const selectedSum = getSelectedInvSum(inv);
  const betStars = getValidatedBetStars(user, selectedSum, false);
  if (betStars === null) return;

  const totalInput = selectedSum + betStars;
  if (!target || target.price <= totalInput) {
    return showToast("Цель должна быть дороже суммы входа", "error");
  }

  const chance = getChance();
  if (chance <= 0) return showToast("Некорректный шанс апгрейда", "error");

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

// СНЕГ НА ФОНЕ
function initSnow(count = 42) {
  const layer = document.getElementById("snow-layer");
  if (!layer || layer.dataset.ready === "1") return;
  layer.dataset.ready = "1";

  const frag = document.createDocumentFragment();
  for (let i = 0; i < count; i++) {
    const flake = document.createElement("span");
    flake.className = "snowflake";
    const size = 2 + Math.random() * 4;
    const left = Math.random() * 100;
    const duration = 7 + Math.random() * 10;
    const delay = -(Math.random() * duration);
    const drift = (Math.random() * 44 - 22).toFixed(1) + "px";
    const opacity = (0.35 + Math.random() * 0.6).toFixed(2);

    flake.style.width = `${size}px`;
    flake.style.height = `${size}px`;
    flake.style.left = `${left}%`;
    flake.style.opacity = opacity;
    flake.style.animationDuration = `${duration}s`;
    flake.style.animationDelay = `${delay}s`;
    flake.style.setProperty("--snow-drift", drift);
    frag.appendChild(flake);
  }
  layer.appendChild(frag);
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
  renderProfileInventory();
  syncFromSupabase();
}

initSnow();
renderApp();
setInterval(tickProfileTimers, 1000);
setInterval(syncFromSupabase, 10000);
