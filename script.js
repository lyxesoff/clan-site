const USERS_KEY = "nft_upgrader_users";
const SESSION_KEY = "nft_upgrader_current_user_id";
const BOT_API_URL = "https://nftgiftupgrader-1.onrender.com";
const ADMIN_TG_ID = "5125109958";

// Подставь свои данные проекта из Supabase -> Settings -> API
const SUPABASE_URL = "https://YOUR_PROJECT.supabase.co";
const SUPABASE_ANON_KEY = "YOUR_SUPABASE_ANON_KEY";

// Узкая золотая зона ровно по центру снизу (~1.7% круга)
const GOLD_START_DEG = 177;
const GOLD_END_DEG = 183;

const GIFTS = [
  { id: "teddy", name: "Teddy Bear", price: 15, file: "Teddy Bear.webp" },
  { id: "heart", name: "Heart", price: 20, file: "Heart.webp" },
  { id: "rose", name: "Rose", price: 25, file: "Rose.webp" },
  { id: "cake", name: "Birthday Cake", price: 35, file: "Birthday Cake.webp" },
  { id: "giftbox", name: "Gift Box", price: 45, file: "Gift Box.webp" },
  { id: "flowers", name: "Flowers", price: 50, file: "Flowers.webp" },
  { id: "choco", name: "Choco Almond", price: 65, file: "Choco Almond.webp" },
  { id: "beef", name: "Spicy Beef", price: 80, file: "Spicy Beef.webp" },
  { id: "trophy", name: "Trophy", price: 100, file: "Trophy.webp" },
  { id: "totem", name: "Tribal Totem", price: 140, file: "Tribal Totem.webp" },
  { id: "striker", name: "Striker", price: 180, file: "Striker.webp" },
  { id: "qb", name: "Quarterback", price: 220, file: "Quarterback.webp" },
  { id: "rocket", name: "Rocket", price: 280, file: "Rocket.webp" },
  { id: "tongue", name: "Sharp Tongue", price: 350, file: "Sharp Tongue.webp" },
  { id: "snoop", name: "SnoopDog", price: 450, file: "SnoopDog.webp" },
  { id: "ice", name: "Ice Crystal", price: 600, file: "Ice Crystal.webp" },
  { id: "diamond", name: "Diamond", price: 850, file: "Diamond.webp" },
  { id: "signet", name: "Gem Signet", price: 1100, file: "Gem Signet.webp" },
  { id: "watch", name: "Swiss Watch", price: 1500, file: "Swiss Watch.webp" },
  { id: "locket", name: "Heart Locket", price: 2200, file: "Heart Locket.webp" },
  { id: "peaks", name: "Twin Peaks", price: 2800, file: "Twin Peaks.webp" },
  { id: "world", name: "Golden World Trophy", price: 3600, file: "Golden World Trophy.webp" },
  { id: "durov", name: "Durov's Cap", price: 5000, file: "Durov's Cap.webp" }
];

const giftUrl = (file) => encodeURI(`fotki/${file}`);

let currentEditField = null;
let selectedInvIndex = null;
let selectedTargetId = null;
let chanceOverride = null;
let arrowRotation = 0;
let isSpinning = false;
let isTopupSending = false;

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

// SUPABASE BALANCE SYNC
async function syncBalanceFromSupabase() {
  const user = getCurrentUser();
  if (!user || SUPABASE_URL.includes("YOUR_PROJECT") || SUPABASE_ANON_KEY.includes("YOUR_SUPABASE")) return;

  try {
    const qId = encodeURIComponent(user.tgId);
    const qUser = encodeURIComponent(user.username);
    const url = `${SUPABASE_URL}/rest/v1/profiles?or=(tg_id.eq.${qId},username.ilike.${qUser})&select=balance`;
    const res = await fetch(url, {
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`
      }
    });
    if (!res.ok) return;
    const rows = await res.json();
    if (Array.isArray(rows) && rows.length > 0) {
      const dbBalance = Number(rows[0].balance || 0);
      updateCurrentUser(u => { u.balance = dbBalance; });
      document.getElementById("header-balance").textContent = dbBalance;
      document.getElementById("profile-balance").textContent = dbBalance;
    }
  } catch {
    // игнорируем сетевые ошибки при фоне
  }
}

async function pushBalanceToSupabase(balance) {
  const user = getCurrentUser();
  if (!user || SUPABASE_URL.includes("YOUR_PROJECT") || SUPABASE_ANON_KEY.includes("YOUR_SUPABASE")) return;

  try {
    const qId = encodeURIComponent(user.tgId);
    await fetch(`${SUPABASE_URL}/rest/v1/profiles?tg_id=eq.${qId}`, {
      method: "PATCH",
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ balance })
    });
  } catch {
    // игнорируем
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
  selectedInvIndex = null;
  selectedTargetId = null;
  chanceOverride = null;
  goldHits = 0;
  defuseCount = 0;
  goldChain = 1;
  lastWonGift = null;
  autoChainActive = false;
  renderApp();
}

// NAV
function switchPage(page) {
  ["upgrader", "shop", "profile"].forEach(p => {
    document.getElementById(`nav-${p}`).classList.toggle("active", p === page);
    document.getElementById(`page-${p}`).classList.toggle("hidden", p !== page);
  });
}

// SHOP
function renderShop() {
  const grid = document.getElementById("shop-grid");
  grid.innerHTML = GIFTS.map(g => `
    <div class="item-card">
      <img src="${giftUrl(g.file)}" alt="${g.name}" />
      <div class="item-name">${g.name}</div>
      <div class="item-price">★ ${g.price}</div>
      <button class="btn-small" onclick="buyGift('${g.id}')">Купить</button>
    </div>
  `).join("");
}

function buyGift(giftId) {
  const gift = GIFTS.find(g => g.id === giftId);
  if (!gift) return;
  const user = getCurrentUser();
  if (!user) return;
  if ((user.balance || 0) < gift.price) return alert("Недостаточно звёзд ★");

  const updated = updateCurrentUser(u => {
    u.balance -= gift.price;
    u.inventory = u.inventory || [];
    u.inventory.push({ id: gift.id, name: gift.name, price: gift.price, file: gift.file });
  });
  if (updated) pushBalanceToSupabase(updated.balance);
  renderApp();
}

// GOLD HUD
function renderGoldHud() {
  document.getElementById("gold-hits").textContent = goldHits;
  document.getElementById("defuse-count").textContent = defuseCount;
  document.getElementById("gold-chain").textContent = `x${goldChain}`;
}

function updateWheelRing(chance) {
  const winDeg = (chance / 100) * 360;
  document.getElementById("wheel-ring").style.background = `
    conic-gradient(
      var(--accent) 0deg ${Math.min(winDeg, GOLD_START_DEG)}deg,
      var(--surface-2) ${Math.min(winDeg, GOLD_START_DEG)}deg ${GOLD_START_DEG}deg,
      var(--gold) ${GOLD_START_DEG}deg ${GOLD_END_DEG}deg,
      ${winDeg > GOLD_END_DEG ? `var(--accent) ${GOLD_END_DEG}deg ${winDeg}deg, var(--surface-2) ${winDeg}deg 360deg` : `var(--surface-2) ${GOLD_END_DEG}deg 360deg`}
    )
  `;
}

function getNextX2Target(currentTarget) {
  const doubled = currentTarget.price * 2;
  const higher = GIFTS.filter(g => g.price >= doubled).sort((a, b) => a.price - b.price);
  return higher[0] || GIFTS[GIFTS.length - 1];
}

// PRESETS
function applyMultiplier(mult) {
  if (isSpinning) return;
  const user = getCurrentUser();
  const inv = user?.inventory || [];
  const hasItem = selectedInvIndex !== null && inv[selectedInvIndex];
  if (!hasItem) return alert("Сначала выберите подарок в инвентаре.");

  const betStars = getValidatedBetStars(user, true) || 0;
  const totalInput = inv[selectedInvIndex].price + betStars;
  const desired = totalInput * mult;

  const target = GIFTS.reduce((best, g) =>
    Math.abs(g.price - desired) < Math.abs(best.price - desired) ? g : best
  , GIFTS[0]);

  chanceOverride = null;
  selectedTargetId = target.id;
  highlightChanceButtons();
  renderUpgrader();
}

function applyChancePreset(val) {
  if (isSpinning) return;
  chanceOverride = chanceOverride === val ? null : val;
  highlightChanceButtons();
  updateChance();
}

function highlightChanceButtons() {
  document.querySelectorAll(".chance-btn").forEach(btn => {
    btn.classList.toggle("active", Number(btn.dataset.chance) === chanceOverride);
  });
}

function onInputChange() {
  chanceOverride = null;
  highlightChanceButtons();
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
  const hasItem = selectedInvIndex !== null && inv[selectedInvIndex];
  if (!hasItem) return alert("Сначала выберите подарок в инвентаре.");
  if ((user.balance || 0) < 10) return alert("Минимум для доплаты звёздами — 10 ★.");
  document.getElementById("bet-stars").value = user.balance;
  onInputChange();
}

function getChance() {
  const user = getCurrentUser();
  if (!user || !selectedTargetId) return 0;
  const target = GIFTS.find(g => g.id === selectedTargetId);
  const inv = user.inventory || [];
  const hasItem = selectedInvIndex !== null && inv[selectedInvIndex];
  if (!target || !hasItem) return 0;

  if (chanceOverride !== null) return chanceOverride;

  const betStars = getValidatedBetStars(user, true);
  if (betStars === null) return 0;

  const totalInput = inv[selectedInvIndex].price + betStars;
  return Math.max(1, Math.min(80, Number(((totalInput / target.price) * 80).toFixed(1))));
}

function updateChance() {
  const chance = getChance();
  document.getElementById("chance-text").textContent = `${chance}%`;
  updateWheelRing(chance);
  document.getElementById("upgrade-btn").disabled = isSpinning || chance <= 0;
}

function selectInventory(idx) {
  if (isSpinning) return;
  selectedInvIndex = selectedInvIndex === idx ? null : idx;
  renderUpgrader();
}

function clearSource() {
  if (isSpinning) return;
  selectedInvIndex = null;
  chanceOverride = null;
  document.getElementById("bet-stars").value = 0;
  highlightChanceButtons();
  renderUpgrader();
}

function selectTarget(id) {
  if (isSpinning) return;
  selectedTargetId = id;
  chanceOverride = null;
  highlightChanceButtons();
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
    </div>
  `).join("");
}

function renderUpgrader() {
  const user = getCurrentUser();
  if (!user) return;
  const inv = user.inventory || [];

  const sourceSlot = document.getElementById("source-slot");
  const invItem = selectedInvIndex !== null ? inv[selectedInvIndex] : null;
  if (invItem) {
    sourceSlot.classList.remove("empty");
    sourceSlot.innerHTML = `<img src="${giftUrl(invItem.file)}" /><div>${invItem.name}</div><div class="item-price">★ ${invItem.price}</div>`;
  } else {
    sourceSlot.classList.add("empty");
    sourceSlot.textContent = "Выберите подарок в инвентаре";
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

  document.getElementById("inv-count").textContent = `${inv.length} шт.`;
  document.getElementById("inventory-grid").innerHTML = inv.length
    ? inv.map((item, i) => `
        <div class="item-card ${selectedInvIndex === i ? "selected" : ""}" onclick="selectInventory(${i})">
          <img src="${giftUrl(item.file)}" alt="${item.name}" />
          <div class="item-name">${item.name}</div>
          <div class="item-price">★ ${item.price}</div>
        </div>
      `).join("")
    : `<div class="muted">Пусто. Купите подарок в Магазине.</div>`;

  renderTargets();
  renderGoldHud();
  updateChance();
}

function spinOnce(targetGift, chance) {
  const wheelWrap = document.getElementById("wheel-wrap");
  const resEl = document.getElementById("upgrade-result");
  isSpinning = true;
  document.getElementById("upgrade-btn").disabled = true;

  const stopDeg = Math.random() * 360;
  const winZoneEnd = (chance / 100) * 360;
  const hitGold = stopDeg >= GOLD_START_DEG && stopDeg <= GOLD_END_DEG;
  const isWin = hitGold || stopDeg <= winZoneEnd;

  arrowRotation += 360 * 5 + stopDeg;
  document.getElementById("wheel-arrow").style.transform = `rotate(${arrowRotation}deg)`;
  wheelWrap.classList.toggle("gold-active", hitGold || autoChainActive);

  setTimeout(() => {
    if (hitGold) {
      goldHits += 1;
      if (goldHits % 2 === 0) defuseCount += 1;
      goldChain *= 2;
      lastWonGift = { id: targetGift.id, name: targetGift.name, price: targetGift.price, file: targetGift.file };
      autoChainActive = true;

      const nextTarget = getNextX2Target(targetGift);
      selectedTargetId = nextTarget.id;
      resEl.className = "upgrade-result win";
      resEl.textContent = `ЗОЛОТО! Авто x2 -> цель ${nextTarget.name} (дефузов: ${defuseCount})`;
      renderGoldHud();
      renderUpgrader();

      setTimeout(() => spinOnce(nextTarget, Math.max(15, Math.min(75, Number((chance * 0.85).toFixed(1))))), 900);
      return;
    }

    if (isWin) {
      lastWonGift = { id: targetGift.id, name: targetGift.name, price: targetGift.price, file: targetGift.file };
      if (autoChainActive) {
        const nextTarget = getNextX2Target(targetGift);
        selectedTargetId = nextTarget.id;
        resEl.className = "upgrade-result win";
        resEl.textContent = `x2 взято! Продолжаем до ${nextTarget.name}...`;
        renderUpgrader();
        setTimeout(() => spinOnce(nextTarget, Math.max(15, Math.min(75, Number((chance * 0.85).toFixed(1))))), 900);
        return;
      }

      updateCurrentUser(u => {
        u.inventory = u.inventory || [];
        u.inventory.push(lastWonGift);
      });
      resEl.className = "upgrade-result win";
      resEl.textContent = `ВЫИГРЫШ! ${targetGift.name} добавлен в инвентарь.`;
      lastWonGift = null;
      goldChain = 1;
      wheelWrap.classList.remove("gold-active");
      isSpinning = false;
      renderGoldHud();
      renderApp();
      return;
    }

    if (defuseCount > 0) {
      defuseCount -= 1;
      resEl.className = "upgrade-result win";
      resEl.textContent = `ДЕФУЗ спас! Осталось: ${defuseCount}. Крутим ещё раз...`;
      renderGoldHud();
      setTimeout(() => spinOnce(targetGift, chance), 800);
      return;
    }

    if (lastWonGift) {
      const prize = lastWonGift;
      updateCurrentUser(u => {
        u.inventory = u.inventory || [];
        u.inventory.push(prize);
      });
      resEl.className = "upgrade-result win";
      resEl.textContent = `Цепь стоп! Забираешь последний трофей: ${prize.name}.`;
    } else {
      resEl.className = "upgrade-result lose";
      resEl.textContent = "ПРОИГРЫШ! Стрелка прошла мимо зоны.";
    }

    lastWonGift = null;
    goldChain = 1;
    autoChainActive = false;
    selectedInvIndex = null;
    chanceOverride = null;
    document.getElementById("bet-stars").value = 0;
    highlightChanceButtons();
    wheelWrap.classList.remove("gold-active");
    isSpinning = false;
    renderGoldHud();
    renderApp();
  }, 3250);
}

function runUpgrade() {
  if (isSpinning) return;
  const user = getCurrentUser();
  const target = GIFTS.find(g => g.id === selectedTargetId);
  const inv = user?.inventory || [];
  const hasItem = selectedInvIndex !== null && inv[selectedInvIndex];
  if (!user || !target || !hasItem) return;

  const betStars = getValidatedBetStars(user, true);
  if (betStars === null) return alert("Доп. звёзды: 0 или от 10 до вашего баланса.");

  const chance = getChance();
  const invIdx = selectedInvIndex;
  const updated = updateCurrentUser(u => {
    u.balance -= betStars;
    u.inventory.splice(invIdx, 1);
  });
  if (updated) pushBalanceToSupabase(updated.balance);

  const resEl = document.getElementById("upgrade-result");
  resEl.className = "upgrade-result";
  resEl.textContent = "Крутится...";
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
  if (amount < 10) return alert("Минимум 10 ★.");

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
    setTimeout(syncBalanceFromSupabase, 2000);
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
  syncBalanceFromSupabase();
}

renderApp();
setInterval(syncBalanceFromSupabase, 10000);
