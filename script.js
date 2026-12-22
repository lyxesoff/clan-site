const USERS_KEY = "nft_upgrader_users";
const SESSION_KEY = "nft_upgrader_current_user_id";
const BOT_USERNAME = "твои_бот_username"; // без @
const ADMIN_TG_ID = "5125109958";

// Золотая зона внизу (около 180°, так как 0° сверху)
const GOLD_START_DEG = 166;
const GOLD_END_DEG = 194;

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
let arrowRotation = 0;
let isSpinning = false;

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

  updateCurrentUser(u => {
    u.balance -= gift.price;
    u.inventory = u.inventory || [];
    u.inventory.push({ id: gift.id, name: gift.name, price: gift.price, file: gift.file });
  });
  renderApp();
}

// GOLD HUD
function renderGoldHud() {
  const hitsEl = document.getElementById("gold-hits");
  const defEl = document.getElementById("defuse-count");
  const chainEl = document.getElementById("gold-chain");
  if (hitsEl) hitsEl.textContent = goldHits;
  if (defEl) defEl.textContent = defuseCount;
  if (chainEl) chainEl.textContent = `x${goldChain}`;
}

function updateWheelRing(chance) {
  const winDeg = (chance / 100) * 360;
  document.getElementById("wheel-ring").style.background = `
    conic-gradient(
      var(--accent) 0deg ${winDeg}deg,
      var(--surface-2) ${winDeg}deg ${GOLD_START_DEG}deg,
      #ffd700 ${GOLD_START_DEG}deg ${GOLD_END_DEG}deg,
      var(--surface-2) ${GOLD_END_DEG}deg 360deg
    )
  `;
}

function getNextX2Target(currentTarget) {
  const doubled = currentTarget.price * 2;
  const higher = GIFTS.filter(g => g.price >= doubled).sort((a, b) => a.price - b.price);
  return higher[0] || GIFTS[GIFTS.length - 1];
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
  updateChance();
}

function getChance() {
  const user = getCurrentUser();
  if (!user || !selectedTargetId) return 0;
  const target = GIFTS.find(g => g.id === selectedTargetId);
  const inv = user.inventory || [];
  const hasItem = selectedInvIndex !== null && inv[selectedInvIndex];
  if (!target || !hasItem) return 0;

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
  document.getElementById("bet-stars").value = 0;
  renderUpgrader();
}

function selectTarget(id) {
  if (isSpinning) return;
  selectedTargetId = id;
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
    document.getElementById("target-price").textContent = `Цена: ★ ${target.price}`;
  } else {
    targetSlot.classList.add("empty");
    targetSlot.textContent = "Выберите справа снизу";
    document.getElementById("target-price").textContent = "Цена: —";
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
      resEl.textContent = `ЗОЛОТО! Авто x2 → цель ${nextTarget.name} (дефузов: ${defuseCount})`;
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
      resEl.textContent = `Выигрыш! ${targetGift.name} добавлен в инвентарь.`;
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
      resEl.textContent = "Проигрыш! Стрелка прошла мимо зоны.";
    }

    lastWonGift = null;
    goldChain = 1;
    autoChainActive = false;
    selectedInvIndex = null;
    document.getElementById("bet-stars").value = 0;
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
  updateCurrentUser(u => {
    u.balance -= betStars;
    u.inventory.splice(invIdx, 1);
  });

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

function startTelegramTopup() {
  const user = getCurrentUser();
  if (!user) return;
  const amount = Math.floor(Number(document.getElementById("topup-amount").value) || 0);
  if (amount < 10) return alert("Минимум 10 ★.");
  const payload = encodeURIComponent(`topup_${user.username}_${user.tgId}_${amount}`);
  window.open(`https://t.me/${BOT_USERNAME}?start=${payload}`, "_blank");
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
}

renderApp();
