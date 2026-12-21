const API_BASE = "https://ТВОЙ-БЭКЕНД.onrender.com";
const ADMIN_TG_ID = "5125109958";

const IMG_DIR = "./fotki";
const WITHDRAW_FEE = 25;
const WITHDRAW_MS = 24 * 60 * 60 * 1000;
const GOLD_EVERY = 25;
const GOLD_HALF_DEG = 3.5;
const BOTTOM_SVG_DEG = 90;
const MIN_TOPUP = 10;

const SUPABASE_URL = "https://vmvtbjfzdckeqlxszutq.supabase.co";
const SUPABASE_KEY = "sb_publishable_fHvtt5FPQjzUyCEQu-0zUw_sw8SXuOz";

const sb = (() => {
  try {
    if (window.supabase && SUPABASE_URL.startsWith("https://")) {
      return window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
    }
  } catch (e) {
    console.warn("Supabase init skipped:", e);
  }
  return null;
})();

const fileUrl = (name) => `${IMG_DIR}/${encodeURIComponent(name)}.webp`;

const GIFTS = [
  { id: 1,  name: "Heart",               price: 15,     tier: "common", label: "Обычный",    file: "Heart" },
  { id: 2,  name: "Teddy Bear",          price: 15,     tier: "common", label: "Обычный",    file: "Teddy Bear" },
  { id: 3,  name: "Rose",                price: 25,     tier: "common", label: "Обычный",    file: "Rose" },
  { id: 4,  name: "Birthday Cake",       price: 50,     tier: "common", label: "Обычный",    file: "Birthday Cake" },
  { id: 5,  name: "Flowers (Bouquet)",   price: 50,     tier: "common", label: "Обычный",    file: "Flowers" },
  { id: 6,  name: "Rocket",              price: 50,     tier: "common", label: "Обычный",    file: "Rocket" },
  { id: 7,  name: "Trophy",              price: 100,    tier: "common", label: "Обычный",    file: "Trophy" },
  { id: 8,  name: "Diamond",             price: 100,    tier: "common", label: "Обычный",    file: "Diamond" },
  { id: 9,  name: "Ice Cream",           price: 357,    tier: "nft",    label: "NFT",        file: "Choco Almond" },
  { id: 10, name: "Ramen",               price: 357,    tier: "nft",    label: "NFT",        file: "Spicy Beef" },
  { id: 11, name: "Telegram Backpack",   price: 357,    tier: "nft",    label: "NFT",        file: "Striker" },
  { id: 12, name: "Liberty Torch",       price: 357,    tier: "nft",    label: "NFT",        file: "Tribal Totem" },
  { id: 13, name: "Socks",               price: 358,    tier: "nft",    label: "NFT",        file: "Twin Peaks" },
  { id: 14, name: "Liberty Figure",      price: 383,    tier: "nft",    label: "NFT",        file: "Quarterback" },
  { id: 15, name: "SnoopDog",            price: 399,    tier: "nft",    label: "NFT",        file: "SnoopDog" },
  { id: 16, name: "Sharp Tongue",        price: 3386,   tier: "nft",    label: "NFT",        file: "Sharp Tongue" },
  { id: 17, name: "Ice Crystal",         price: 5643,   tier: "nft",    label: "NFT",        file: "Ice Crystal" },
  { id: 18, name: "Gem Signet",          price: 20000,  tier: "rare",   label: "Редкий NFT", file: "Gem Signet" },
  { id: 19, name: "Swiss Watch",         price: 25000,  tier: "rare",   label: "Редкий NFT", file: "Swiss Watch" },
  { id: 20, name: "Golden World Trophy", price: 35000,  tier: "rare",   label: "Редкий NFT", file: "Golden World Trophy" },
  { id: 21, name: "Heart Locket",        price: 45000,  tier: "rare",   label: "Редкий NFT", file: "Heart Locket" },
  { id: 22, name: "Durov's Cap",         price: 100000, tier: "top",    label: "Топ NFT",    file: "Durov's Cap" }
];

const AUTH_KEY = "nft_auth_session_v1";
const STATE_KEY = "nft_upgrader_state";
const byId = (id) => document.getElementById(id);

const createEmptyState = () => ({
  balance: 0, total: 0, wins: 0, xp: 0,
  spinStreak: 0, defuseKits: 0, inventory: []
});

function normalizeUsername(u) {
  return String(u || "").trim().replace(/^@+/, "").toLowerCase();
}

async function sha256Hex(text) {
  const buf = new TextEncoder().encode(text);
  const hash = await crypto.subtle.digest("SHA-256", buf);
  return [...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, "0")).join("");
}

let authSession = (() => {
  try { return JSON.parse(localStorage.getItem(AUTH_KEY) || "null"); } catch { return null; }
})();

let state = (() => {
  try {
    const raw = JSON.parse(localStorage.getItem(STATE_KEY) || "null");
    return raw ? { ...createEmptyState(), ...raw, inventory: Array.isArray(raw.inventory) ? raw.inventory : [] } : createEmptyState();
  } catch { return createEmptyState(); }
})();

let leftMode = "inv", pendingWithdrawUid = null;
let myUid = null, targetId = null, activeMult = null, fast = false, spinning = false;
let goldChainActive = false, goldChainItem = null, goldChainChance = 30;
let arrowRot = 0, saveTimer = null;

function hasBackend() {
  return API_BASE.startsWith("https://") && !API_BASE.includes("ТВОЙ-БЭКЕНД");
}

function isAuthed() {
  return Boolean(authSession?.tg_username && authSession?.token);
}

function isAdmin() {
  const tgId = String(window.Telegram?.WebApp?.initDataUnsafe?.user?.id || "");
  return authSession?.role === "admin" || (tgId && tgId === ADMIN_TG_ID);
}

function requireAuth() {
  if (isAuthed()) return true;
  syncAuthGate();
  return false;
}

function saveLocal() {
  localStorage.setItem(STATE_KEY, JSON.stringify(state));
}

async function syncToSupabase() {
  saveLocal();
  if (!sb || !authSession?.userId) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    try {
      await sb.from("player_state").upsert({
        user_id: String(authSession.userId),
        auth_user_id: authSession.userId,
        balance: state.balance,
        total: state.total,
        wins: state.wins,
        xp: state.xp,
        spin_streak: state.spinStreak || 0,
        defuse_kits: state.defuseKits || 0,
        inventory: state.inventory,
        last_seen: new Date().toISOString(),
        updated_at: new Date().toISOString()
      });
    } catch (e) {
      console.warn("Supabase sync error:", e);
    }
  }, 250);
}

async function loadFromSupabase() {
  if (!sb || !authSession?.userId) return;
  try {
    const { data } = await sb
      .from("player_state")
      .select("*")
      .eq("auth_user_id", authSession.userId)
      .maybeSingle();
    if (!data) return;
    state = {
      balance: Math.max(0, +data.balance || 0),
      total: +data.total || 0,
      wins: +data.wins || 0,
      xp: Math.max(0, +data.xp || 0),
      spinStreak: Math.max(0, +data.spin_streak || 0),
      defuseKits: Math.max(0, +data.defuse_kits || 0),
      inventory: Array.isArray(data.inventory) ? data.inventory : []
    };
    saveLocal();
    renderSlots(); renderGrids(); renderRing();
  } catch (e) {
    console.warn("Supabase load error:", e);
  }
}

function renderAuthUI() {
  const badge = byId("auth-username");
  if (badge) badge.textContent = authSession?.tg_username ? `@${authSession.tg_username}` : "Не вошёл";
  const adminBtn = byId("admin-free-topup");
  if (adminBtn) adminBtn.style.display = isAdmin() ? "inline-flex" : "none";
  const hint = byId("auth-hint");
  if (hint && !hasBackend()) {
    hint.textContent = "Бэкенд API_BASE ещё не подключён: вход под чужим @username в браузере заблокирован.";
  }
}

function syncAuthGate() {
  const authed = isAuthed();
  const gate = byId("auth-gate");
  document.body.classList.toggle("auth-locked", !authed);
  if (gate) gate.classList.toggle("open", !authed);
  if (!authed) {
    byId("modal")?.classList.remove("open");
    byId("withdraw-modal")?.classList.remove("open");
  }
  renderAuthUI();
}

async function apiAuth(mode, username, password) {
  const cleanUser = normalizeUsername(username);
  if (!/^[a-z0-9_]{5,32}$/.test(cleanUser)) {
    throw new Error("Укажи корректный Telegram @username (5-32 символа, латиница/_)");
  }
  if (!password || password.length < 6) {
    throw new Error("Пароль минимум 6 символов");
  }
  if (!hasBackend()) {
    throw new Error("Подключи бэкенд API_BASE для проверки паролей и защиты @username");
  }
  const passwordHash = await sha256Hex(password);
  const res = await fetch(`${API_BASE}/auth/${mode}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ tg_username: cleanUser, password_hash: passwordHash })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Ошибка авторизации");
  authSession = data.session;
  localStorage.setItem(AUTH_KEY, JSON.stringify(authSession));
  await loadFromSupabase();
  syncAuthGate();
}

async function changeUsernameInProfile(newUsername, currentPassword) {
  if (!requireAuth() || !hasBackend()) return alert("Нужен подключённый бэкенд API_BASE");
  const cleanUser = normalizeUsername(newUsername);
  if (!/^[a-z0-9_]{5,32}$/.test(cleanUser)) return alert("Некорректный @username");
  if (!currentPassword) return alert("Введи текущий пароль");
  const passwordHash = await sha256Hex(currentPassword);
  const res = await fetch(`${API_BASE}/auth/change-username`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${authSession.token}`
    },
    body: JSON.stringify({ new_username: cleanUser, password_hash: passwordHash })
  });
  const data = await res.json();
  if (!res.ok) return alert(data.error || "Не удалось сменить @username");
  authSession.tg_username = data.tg_username;
  localStorage.setItem(AUTH_KEY, JSON.stringify(authSession));
  renderAuthUI();
  alert(`Юзернейм обновлён на @${data.tg_username}`);
}

async function startStarsPayment(amount) {
  if (!requireAuth() || !hasBackend()) return alert("Оплата звёздами TG работает через бэкенд API_BASE");
  const res = await fetch(`${API_BASE}/payments/stars-invoice`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${authSession.token}`
    },
    body: JSON.stringify({ amount, tg_username: authSession.tg_username })
  });
  const data = await res.json();
  if (!res.ok) return alert(data.error || "Ошибка создания счёта");

  if (window.Telegram?.WebApp?.openInvoice && data.invoice_url) {
    window.Telegram.WebApp.openInvoice(data.invoice_url, async (status) => {
      if (status === "paid") {
        await loadFromSupabase();
        alert(`Оплата прошла! Баланс пополнен на ${amount} ⭐`);
      } else {
        alert("Оплата не завершена");
      }
    });
  } else if (data.invoice_url) {
    window.open(data.invoice_url, "_blank");
  }
}

async function adminFreeTopup(amount) {
  if (!requireAuth() || !isAdmin() || !hasBackend()) return alert("Доступно только администратору через бэкенд");
  const res = await fetch(`${API_BASE}/admin/grant-balance`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${authSession.token}`
    },
    body: JSON.stringify({ amount })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) return alert(data.error || "Ошибка админ-пополнения");
  await loadFromSupabase();
  alert(`Начислено ${amount} ⭐`);
}

const addXP = (pts) => { state.xp += pts; };
const getLevelInfo = () => {
  const step = 500;
  const lvl = Math.floor(state.xp / step) + 1;
  const cur = state.xp % step;
  return { lvl, cur, step, pct: (cur / step) * 100 };
};
const imgTag = (g) => `<img src="${fileUrl(g.file)}" alt="${g.name}" loading="lazy" onerror="this.style.opacity=0.2">`;
const badgeTag = (g) => `<div class="badge ${g.tier}">${g.label}</div>`;

function buildArcAroundBottom(cx, cy, r, sweepDeg) {
  if (sweepDeg <= 0) return "";
  const half = Math.min(sweepDeg, 359) / 2;
  const startDeg = BOTTOM_SVG_DEG + half;
  const endDeg = BOTTOM_SVG_DEG - half;
  const rad = (d) => (d * Math.PI) / 180;
  const x1 = cx + r * Math.cos(rad(startDeg));
  const y1 = cy + r * Math.sin(rad(startDeg));
  const x2 = cx + r * Math.cos(rad(endDeg));
  const y2 = cy + r * Math.sin(rad(endDeg));
  const largeArc = half * 2 > 180 ? 1 : 0;
  return `M ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 0 ${x2} ${y2}`;
}

function signedBottomOffset(deg) {
  const mod = ((deg % 360) + 360) % 360;
  return mod > 180 ? mod - 360 : mod;
}

function calcChanceForPair(myPrice, targetPrice) {
  if (!myPrice || !targetPrice || targetPrice <= myPrice) return 0;
  const mult = targetPrice / myPrice;
  if (mult <= 2.2) return Math.min(Math.max(92 / mult, 25), 55);
  const raw = Math.pow(1 / mult, 1.15) * 78;
  return Math.min(Math.max(raw, 0.5), 48);
}

function calcChance() {
  if (goldChainActive) return goldChainChance;
  const my = state.inventory.find(x => x.uid === myUid && !x.withdrawUntil);
  const t = GIFTS.find(x => x.id === targetId);
  if (!my || !t) return 0;
  return calcChanceForPair(my.price, t.price);
}

function syncControlsLock() {
  const locked = spinning || !isAuthed();
  document.querySelectorAll(".mult, .subtab, .btn-fast, #btn-go").forEach(el => {
    el.disabled = el.id === "btn-go" ? (locked || calcChance() <= 0) : locked;
  });
  document.querySelectorAll(".card, .buy-btn").forEach(el => {
    el.style.pointerEvents = locked ? "none" : "";
    el.style.opacity = locked ? "0.6" : "";
  });
}

function renderDefuseUI() {
  const el = byId("defuse-count");
  if (el) el.textContent = state.defuseKits;
  const box = document.querySelector(".ring-box");
  if (box) box.classList.toggle("gold-mode", goldChainActive);
}

function renderRing() {
  const ch = calcChance();
  byId("win-zone")?.setAttribute("d", buildArcAroundBottom(160, 160, 134, ch * 3.6));
  byId("gold-zone")?.setAttribute("d", buildArcAroundBottom(160, 160, 134, GOLD_HALF_DEG * 2));
  const tag = byId("chance-tag");
  if (tag) {
    tag.textContent = goldChainActive
      ? `GOLD AUTO X2 (${goldChainChance}%)`
      : !ch ? "ВЫБЕРИ ЦЕЛЬ" : ch >= 40 ? "ВЫСОКАЯ ЗОНА" : ch >= 15 ? "СРЕДНЯЯ ЗОНА" : "НИЗКАЯ ЗОНА";
  }
  const my = goldChainActive ? goldChainItem : state.inventory.find(x => x.uid === myUid && !x.withdrawUntil);
  [2, 4, 8, 10].forEach(m => {
    const el = byId(`m${m}`);
    if (!el) return;
    if (!my) { el.textContent = m === 2 ? "~50%" : `~${(92 / m).toFixed(1)}%`; return; }
    const goal = my.price * m;
    const pool = GIFTS.filter(x => x.price > my.price);
    if (!pool.length) { el.textContent = "—"; return; }
    const best = pool.reduce((a, b) => Math.abs(b.price - goal) < Math.abs(a.price - goal) ? b : a);
    el.textContent = `${calcChanceForPair(my.price, best.price).toFixed(1)}%`;
  });
  renderDefuseUI();
  syncControlsLock();
}

function renderSlots() {
  const my = goldChainActive ? goldChainItem : state.inventory.find(x => x.uid === myUid && !x.withdrawUntil);
  const t = GIFTS.find(x => x.id === targetId);
  const mySlot = byId("slot-my-body");
  const tSlot = byId("slot-target-body");
  if (mySlot) {
    mySlot.innerHTML = my
      ? `${imgTag(my)}<div class="slot-name">${my.name}</div><div class="slot-price">${my.price} ⭐</div>${badgeTag(my)}`
      : `<div class="plus-ico">+</div><small>Выбери слева</small>`;
  }
  if (tSlot) {
    tSlot.innerHTML = t
      ? `${imgTag(t)}<div class="slot-name">${t.name}</div><div class="slot-price">${t.price} ⭐</div>${badgeTag(t)}`
      : `<div class="plus-ico">+</div><small>Выбери справа</small>`;
  }
}

function filterList(list, qId, minId, maxId) {
  const q = (byId(qId)?.value || "").toLowerCase();
  const min = parseFloat(byId(minId)?.value) || 0;
  const max = parseFloat(byId(maxId)?.value) || Infinity;
  return list.filter(x => x.name.toLowerCase().includes(q) && x.price >= min && x.price <= max);
}

function fmtLeft(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(s / 3600)).padStart(2, "0")}:${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

function renderProfileCards() {
  const grid = byId("prof-grid");
  if (!grid) return;
  const now = Date.now();
  grid.innerHTML = state.inventory.map(x => {
    const isWd = Boolean(x.withdrawUntil && x.withdrawUntil > now);
    return `
      <div class="prof-card ${isWd ? "withdrawing" : ""}">
        ${imgTag(x)}<div class="n">${x.name}</div><div class="p">${x.price} ⭐</div>
        <div class="prof-actions">
          <button class="btn-wd" onclick="openWithdraw(${x.uid})">Вывод</button>
          <button class="btn-sell" onclick="sellItem(${x.uid})">Продать</button>
        </div>
        ${isWd ? `<div class="wd-overlay"><div class="wd-label">ВЫВЕДЕНО</div><div class="wd-timer" data-until="${x.withdrawUntil}">${fmtLeft(x.withdrawUntil - now)}</div></div>` : ""}
      </div>`;
  }).join("") || `<p class="muted">Инвентарь пуст</p>`;
}

function renderGrids() {
  const lvl = getLevelInfo();
  if (byId("balance")) byId("balance").textContent = state.balance;
  if (byId("st-total")) byId("st-total").textContent = state.total;
  if (byId("st-wins")) byId("st-wins").textContent = state.wins;
  if (byId("lvl-num")) byId("lvl-num").textContent = lvl.lvl;
  if (byId("st-xp")) byId("st-xp").textContent = lvl.cur;
  if (byId("st-xp-need")) byId("st-xp-need").textContent = lvl.step;
  if (byId("xp-fill")) byId("xp-fill").style.width = `${lvl.pct}%`;
  renderAuthUI();
  renderDefuseUI();

  const availInv = state.inventory.filter(x => !x.withdrawUntil);
  const leftGrid = byId("my-grid");
  if (leftGrid) {
    leftGrid.innerHTML = leftMode === "inv"
      ? (filterList(availInv, "my-q", "my-min", "my-max").map(x => `
          <div class="card ${x.uid === myUid ? "picked" : ""}" onclick="pickMy(${x.uid})">
            ${imgTag(x)}<div class="n">${x.name}</div><div class="p">${x.price} ⭐</div>${badgeTag(x)}
          </div>`).join("") || `<p class="muted">Инвентарь пуст</p>`)
      : filterList(GIFTS, "my-q", "my-min", "my-max").map(x => `
          <div class="card">
            ${imgTag(x)}<div class="n">${x.name}</div><div class="p">${x.price} ⭐</div>${badgeTag(x)}
            <button class="buy-btn" onclick="buyGift(${x.id})">Купить</button>
          </div>`).join("");
  }

  const tGrid = byId("t-grid");
  if (tGrid) {
    tGrid.innerHTML = filterList(GIFTS, "t-q", "t-min", "t-max").map(x => `
      <div class="card ${x.id === targetId ? "picked" : ""}" onclick="pickTarget(${x.id})">
        ${imgTag(x)}<div class="n">${x.name}</div><div class="p">${x.price} ⭐</div>${badgeTag(x)}
      </div>`).join("");
  }

  renderProfileCards();
  syncControlsLock();
}

function buyGift(id) {
  if (!requireAuth() || spinning) return;
  const g = GIFTS.find(x => x.id === id);
  if (!g) return;
  if (state.balance < g.price) return alert("Недостаточно звёзд!");
  state.balance -= g.price;
  addXP(Math.max(15, Math.floor(g.price / 10)));
  const item = { uid: Date.now() + Math.random(), ...g };
  state.inventory.push(item);
  myUid = item.uid;
  if (activeMult) applyMult(activeMult);
  syncToSupabase(); renderSlots(); renderGrids(); renderRing();
}

function pickMy(uid) { if (requireAuth() && !spinning && !goldChainActive) { myUid = uid; if (activeMult) applyMult(activeMult); renderSlots(); renderGrids(); renderRing(); } }
function pickTarget(id) { if (requireAuth() && !spinning && !goldChainActive) { targetId = id; activeMult = null; document.querySelectorAll(".mult").forEach(b => b.classList.remove("active")); renderSlots(); renderGrids(); renderRing(); } }

function applyMult(mult) {
  if (!requireAuth() || spinning || goldChainActive) return;
  const my = state.inventory.find(x => x.uid === myUid && !x.withdrawUntil);
  if (!my) return alert("Выбери предмет слева");
  activeMult = mult;
  document.querySelectorAll(".mult").forEach(b => b.classList.toggle("active", +b.dataset.mult === mult));
  const goal = my.price * mult;
  const pool = GIFTS.filter(x => x.price > my.price);
  if (!pool.length) return;
  targetId = pool.reduce((a, b) => Math.abs(b.price - goal) < Math.abs(a.price - goal) ? b : a).id;
  renderSlots(); renderGrids(); renderRing();
}

function pickNextX2Target(basePrice) {
  const pool = GIFTS.filter(x => x.price > basePrice);
  if (!pool.length) return GIFTS[GIFTS.length - 1];
  const goal = basePrice * 2;
  return pool.reduce((a, b) => Math.abs(b.price - goal) < Math.abs(a.price - goal) ? b : a);
}

function sellItem(uid) {
  if (!requireAuth() || spinning) return;
  const item = state.inventory.find(x => x.uid === uid && !x.withdrawUntil);
  if (!item || !confirm(`Продать ${item.name} за ${item.price} ⭐?`)) return;
  state.balance += item.price;
  addXP(10);
  state.inventory = state.inventory.filter(x => x.uid !== uid);
  if (myUid === uid) myUid = null;
  syncToSupabase(); renderSlots(); renderGrids(); renderRing();
}

function openWithdraw(uid) {
  if (!requireAuth() || spinning) return;
  const item = state.inventory.find(x => x.uid === uid && !x.withdrawUntil);
  if (!item) return;
  pendingWithdrawUid = uid;
  if (byId("wd-item-info")) byId("wd-item-info").textContent = `Предмет: ${item.name} (${item.price} ⭐) · Выдача на @${authSession.tg_username}`;
  byId("withdraw-modal")?.classList.add("open");
}

byId("close-withdraw")?.addEventListener("click", () => byId("withdraw-modal")?.classList.remove("open"));
byId("cancel-withdraw")?.addEventListener("click", () => byId("withdraw-modal")?.classList.remove("open"));
byId("confirm-withdraw")?.addEventListener("click", async () => {
  if (!requireAuth() || !hasBackend()) return alert("Нужен подключённый бэкенд API_BASE");
  const item = state.inventory.find(x => x.uid === pendingWithdrawUid && !x.withdrawUntil);
  if (!item) return;
  if (state.balance < WITHDRAW_FEE) return alert(`Нужно ${WITHDRAW_FEE} ⭐ комиссии`);

  const res = await fetch(`${API_BASE}/withdrawals/request`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "Authorization": `Bearer ${authSession.token}` },
    body: JSON.stringify({ uid: item.uid, gift_name: item.name, tg_username: authSession.tg_username })
  });
  if (!res.ok) return alert("Ошибка заявки на вывод");

  state.balance -= WITHDRAW_FEE;
  item.withdrawUntil = Date.now() + WITHDRAW_MS;
  if (myUid === item.uid) myUid = null;
  syncToSupabase(); renderSlots(); renderGrids(); renderRing();
  byId("withdraw-modal")?.classList.remove("open");
});

setInterval(() => {
  const now = Date.now();
  let changed = false;
  document.querySelectorAll(".wd-timer").forEach(el => {
    const rem = +el.dataset.until - now;
    if (rem <= 0) changed = true;
    else el.textContent = fmtLeft(rem);
  });
  if (changed) { saveLocal(); renderProfileCards(); }
}, 1000);

function animateArrowTo(targetModDeg, duration, onDone) {
  const arrow = byId("arrow-spinner");
  if (!arrow) return onDone(targetModDeg);
  const currentMod = ((arrowRot % 360) + 360) % 360;
  const endRot = arrowRot + 1800 + ((targetModDeg - currentMod + 360) % 360);
  if (fast) { arrowRot = endRot; arrow.setAttribute("transform", `rotate(${arrowRot % 360} 160 160)`); onDone(targetModDeg); return; }
  const startRot = arrowRot, t0 = performance.now();
  const tick = (now) => {
    const p = Math.min((now - t0) / duration, 1);
    const cur = startRot + (endRot - startRot) * (1 - Math.pow(1 - p, 3.2));
    arrow.setAttribute("transform", `rotate(${cur % 360} 160 160)`);
    if (p < 1) requestAnimationFrame(tick); else { arrowRot = endRot; onDone(((arrowRot % 360) + 360) % 360); }
  };
  requestAnimationFrame(tick);
}

function spinArrow(isAutoGold = false) {
  if (!requireAuth()) return;
  const ch = calcChance();
  const target = GIFTS.find(x => x.id === targetId);
  const my = goldChainActive ? goldChainItem : state.inventory.find(x => x.uid === myUid && !x.withdrawUntil);
  if (ch <= 0 || !target || !my || spinning) return;
  spinning = true; syncControlsLock();
  state.spinStreak = (state.spinStreak || 0) + 1;
  const forceGold = !isAutoGold && (state.spinStreak % GOLD_EVERY === 0);
  const zoneHalfDeg = (ch * 3.6) / 2;
  const stopModDeg = forceGold
    ? (((Math.random() * 2 - 1) * Math.max(GOLD_HALF_DEG - 1.5, 0.5)) + 360) % 360
    : ((Math.random() * 100 <= ch
        ? (Math.random() * 2 - 1) * Math.max(zoneHalfDeg - 1.5, 0.5)
        : (Math.random() < 0.5 ? -1 : 1) * (Math.min(zoneHalfDeg + 10, 170) + Math.random() * Math.max(170 - zoneHalfDeg, 10))) + 360) % 360;

  animateArrowTo(stopModDeg, isAutoGold ? 2100 : 3100, (finalModDeg) => {
    const absOffset = Math.abs(signedBottomOffset(finalModDeg));
    const hitGold = absOffset <= GOLD_HALF_DEG;
    const win = hitGold || absOffset <= zoneHalfDeg;
    state.total++;
    if (hitGold) {
      state.defuseKits += 1; state.wins++; addXP(120);
      goldChainActive = true; goldChainChance = 30;
      goldChainItem = { ...(goldChainItem || my), price: Math.max((goldChainItem || my).price, target.price) };
      targetId = pickNextX2Target(goldChainItem.price).id;
      spinning = false; syncToSupabase(); renderSlots(); renderGrids(); renderRing();
      setTimeout(() => { if (!spinning && goldChainActive) spinArrow(true); }, 650);
      return;
    }
    if (win) {
      state.wins++; addXP(80);
      const wonItem = { uid: Date.now() + Math.random(), ...target };
      if (!goldChainActive) {
        state.inventory = state.inventory.filter(x => x.uid !== myUid);
        state.inventory.push(wonItem); myUid = null;
      } else {
        goldChainItem = wonItem;
        goldChainChance = Math.max(3, +(goldChainChance * 0.55).toFixed(1));
        targetId = pickNextX2Target(wonItem.price).id;
      }
      spinning = false; syncToSupabase(); renderSlots(); renderGrids(); renderRing();
      if (goldChainActive) setTimeout(() => { if (!spinning && goldChainActive) spinArrow(true); }, 650);
      return;
    }
    if (state.defuseKits > 0) {
      state.defuseKits -= 1; addXP(25);
      spinning = false; syncToSupabase(); renderSlots(); renderGrids(); renderRing();
      setTimeout(() => { if (!spinning) spinArrow(goldChainActive); }, 650);
      return;
    }
    addXP(20);
    if (goldChainActive) {
      const savedItem = goldChainItem || my;
      state.inventory = state.inventory.filter(x => x.uid !== myUid);
      state.inventory.push({ ...savedItem, uid: Date.now() + Math.random(), withdrawUntil: undefined });
      goldChainActive = false; goldChainItem = null; goldChainChance = 30; myUid = null;
    } else {
      state.inventory = state.inventory.filter(x => x.uid !== myUid); myUid = null;
    }
    spinning = false; syncToSupabase(); renderSlots(); renderGrids(); renderRing();
  });
}

document.querySelectorAll(".tab").forEach(b => b.onclick = () => {
  if (!requireAuth() || spinning) return;
  document.querySelectorAll(".tab, .view").forEach(x => x.classList.remove("active"));
  b.classList.add("active");
  byId(`tab-${b.dataset.tab}`)?.classList.add("active");
});
document.querySelectorAll(".subtab").forEach(b => b.onclick = () => {
  if (!requireAuth() || spinning) return;
  document.querySelectorAll(".subtab").forEach(x => x.classList.remove("active"));
  b.classList.add("active");
  leftMode = b.dataset.side;
  renderGrids();
});
document.querySelectorAll(".mult").forEach(b => b.onclick = () => applyMult(+b.dataset.mult));
byId("btn-go")?.addEventListener("click", () => spinArrow(false));
byId("btn-fast")?.addEventListener("click", (e) => { if (requireAuth() && !spinning) { fast = !fast; e.currentTarget.classList.toggle("on", fast); } });
["my-q", "my-min", "my-max", "t-q", "t-min", "t-max"].forEach(id => byId(id)?.addEventListener("input", renderGrids));

byId("open-topup")?.addEventListener("click", () => { if (!requireAuth()) return; renderAuthUI(); byId("modal")?.classList.add("open"); });
byId("prof-topup")?.addEventListener("click", () => { if (!requireAuth()) return; renderAuthUI(); byId("modal")?.classList.add("open"); });
byId("close-modal")?.addEventListener("click", () => byId("modal")?.classList.remove("open"));

byId("send-bot")?.addEventListener("click", async () => {
  if (!requireAuth()) return;
  const amount = parseInt(byId("amount")?.value, 10) || 0;
  if (amount < MIN_TOPUP) return alert(`Минимум ${MIN_TOPUP} ⭐`);
  await startStarsPayment(amount);
});

byId("admin-free-topup")?.addEventListener("click", async () => {
  const amount = parseInt(byId("amount")?.value, 10) || 100;
  await adminFreeTopup(amount);
});

document.querySelectorAll(".auth-tab").forEach(btn => {
  btn.onclick = () => {
    document.querySelectorAll(".auth-tab").forEach(x => x.classList.remove("active"));
    btn.classList.add("active");
    const isReg = btn.dataset.authMode === "register";
    if (byId("auth-login-btn")) byId("auth-login-btn").style.display = isReg ? "none" : "inline-flex";
    if (byId("auth-register-btn")) byId("auth-register-btn").style.display = isReg ? "inline-flex" : "none";
  };
});

byId("auth-register-btn")?.addEventListener("click", async () => {
  try { await apiAuth("register", byId("auth-user")?.value, byId("auth-pass")?.value); }
  catch (e) { alert(e.message); }
});
byId("auth-login-btn")?.addEventListener("click", async () => {
  try { await apiAuth("login", byId("auth-user")?.value, byId("auth-pass")?.value); }
  catch (e) { alert(e.message); }
});
byId("profile-change-user-btn")?.addEventListener("click", async () => {
  await changeUsernameInProfile(byId("profile-new-user")?.value, byId("profile-cur-pass")?.value);
});
byId("logout-btn")?.addEventListener("click", () => {
  authSession = null;
  localStorage.removeItem(AUTH_KEY);
  syncAuthGate();
});
byId("reset")?.addEventListener("click", () => {
  if (!requireAuth() || spinning) return;
  localStorage.removeItem(STATE_KEY);
  state = createEmptyState();
  goldChainActive = false; goldChainItem = null; goldChainChance = 30;
  myUid = null; targetId = null; activeMult = null;
  syncToSupabase(); renderSlots(); renderGrids(); renderRing();
});

(() => {
  const c = byId("particles"), ctx = c?.getContext("2d");
  if (!c || !ctx) return;
  const pts = Array.from({ length: 34 }, () => ({ x: Math.random(), y: Math.random(), r: 1 + Math.random() * 2, s: 0.0002 + Math.random() * 0.0004 }));
  const fit = () => { c.width = innerWidth; c.height = innerHeight; };
  fit(); addEventListener("resize", fit);
  const draw = () => {
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.fillStyle = "rgba(56,189,248,0.26)";
    for (const p of pts) { p.y = (p.y + p.s) % 1; ctx.beginPath(); ctx.arc(p.x * c.width, p.y * c.height, p.r, 0, Math.PI * 2); ctx.fill(); }
    requestAnimationFrame(draw);
  };
  draw();
})();

try { renderSlots(); renderGrids(); renderRing(); } catch (e) { console.warn("Initial render error:", e); }
syncAuthGate();
if (isAuthed()) loadFromSupabase();
