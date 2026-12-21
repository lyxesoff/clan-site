const BOT_TOKEN = "9080894769:AAFQEmTUyDqTRD7LPd2OZltXbWmBx8UUTLQ";
const ADMIN_ID = "5125109958";
const RIG_API_BASE = ""; // например "https://твой-бот.onrender.com"
const MIN_TOPUP = 10;
const WITHDRAW_FEE = 25;
const WITHDRAW_MS = 24 * 60 * 60 * 1000;
const GOLD_EVERY = 10;
const GOLD_HALF_DEG = 7;
const BOTTOM_SVG_DEG = 90;
const EXPENSIVE_THRESHOLD = 1000;
const IMG_DIR = "./fotki";

const SUPABASE_URL = "https://vmvtbjfzdckeqlxszutq.supabase.co";
const SUPABASE_KEY = "sb_publishable_fHvtt5FPQjzUyCEQu-0zUw_sw8SXuOz";

const sb = (() => {
  try {
    if (window.supabase && SUPABASE_URL.startsWith("https://")) {
      return window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
    }
  } catch (e) { console.warn("Supabase init:", e); }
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

const ACCOUNTS_KEY = "nft_accounts_v1";
const SESSION_KEY = "nft_session_v1";
const STATE_PREFIX = "nft_state_";
const byId = (id) => document.getElementById(id);

const normUser = (u) => String(u || "").trim().replace(/^@+/, "").toLowerCase();
const normTgId = (id) => String(id || "").replace(/\D/g, "");
const emptyState = () => ({ balance: 0, total: 0, wins: 0, xp: 0, spinStreak: 0, defuseKits: 0, inventory: [] });

function normState(raw) {
  if (!raw || typeof raw !== "object") return emptyState();
  return {
    balance: Math.max(0, +raw.balance || 0),
    total: +raw.total || 0,
    wins: +raw.wins || 0,
    xp: Math.max(0, +raw.xp || 0),
    spinStreak: Math.max(0, +raw.spinStreak || 0),
    defuseKits: Math.max(0, +raw.defuseKits || 0),
    inventory: Array.isArray(raw.inventory) ? raw.inventory : []
  };
}

async function sha256(text) {
  const buf = new TextEncoder().encode(text);
  const hash = await crypto.subtle.digest("SHA-256", buf);
  return [...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, "0")).join("");
}

let accounts = (() => {
  try { return JSON.parse(localStorage.getItem(ACCOUNTS_KEY) || "{}"); } catch { return {}; }
})();
let session = (() => {
  try { return JSON.parse(localStorage.getItem(SESSION_KEY) || "null"); } catch { return null; }
})();

let state = emptyState();
let rigConfig = { scope: "none", mode: "normal", expensive_threshold: EXPENSIVE_THRESHOLD };
let leftMode = "inv", payMethod = "stars", pendingWithdrawUid = null, editField = null;
let myUid = null, targetId = null, activeMult = null, fast = false, spinning = false;
let goldChainActive = false, goldChainItem = null, goldChainChance = 50;
let arrowRot = 0, promo = "", pollId = null, lastUpdate = 0, saveTimer = null;

const isAuthed = () => Boolean(session?.account_id && accounts[session.account_id]);
const curAcc = () => (isAuthed() ? accounts[session.account_id] : null);

function requireAuth() {
  if (isAuthed()) return true;
  syncAuthGate();
  return false;
}

function saveAccountsLocal() {
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
}

function saveStateLocal() {
  if (!session?.account_id) return;
  localStorage.setItem(STATE_PREFIX + session.account_id, JSON.stringify(state));
}

async function syncCloud() {
  saveStateLocal();
  const acc = curAcc();
  if (!sb || !acc) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    try {
      await sb.from("site_accounts").upsert({
        account_id: acc.account_id,
        username: acc.username,
        tg_id: acc.tg_id || "",
        password_hash: acc.password_hash,
        updated_at: new Date().toISOString()
      });
      await sb.from("player_state").upsert({
        user_id: acc.account_id,
        username: acc.username,
        tg_id: acc.tg_id || "",
        balance: state.balance,
        total: state.total,
        wins: state.wins,
        xp: state.xp,
        spin_streak: state.spinStreak,
        defuse_kits: state.defuseKits,
        inventory: state.inventory,
        last_seen: new Date().toISOString(),
        updated_at: new Date().toISOString()
      });
    } catch (e) { console.warn("Cloud sync:", e); }
  }, 200);
}

async function loadAccountCloud(acc) {
  const localRaw = localStorage.getItem(STATE_PREFIX + acc.account_id);
  state = localRaw ? normState(JSON.parse(localRaw)) : emptyState();
  if (!sb) return;
  try {
    const { data } = await sb.from("player_state").select("*").eq("user_id", acc.account_id).maybeSingle();
    if (data) {
      state = normState({
        balance: data.balance, total: data.total, wins: data.wins, xp: data.xp,
        spinStreak: data.spin_streak, defuseKits: data.defuse_kits, inventory: data.inventory
      });
      saveStateLocal();
    }
  } catch (e) { console.warn("Cloud load:", e); }
}

async function fetchAccountByUsername(username) {
  const localKey = Object.keys(accounts).find(k => accounts[k].username === username);
  if (localKey) return accounts[localKey];
  if (!sb) return null;
  try {
    const { data } = await sb.from("site_accounts").select("*").eq("username", username).maybeSingle();
    if (data) {
      accounts[data.account_id] = data;
      saveAccountsLocal();
      return data;
    }
  } catch (_) {}
  return null;
}

async function fetchRigConfig() {
  if (!RIG_API_BASE) return;
  try {
    const acc = curAcc();
    const q = encodeURIComponent(acc?.tg_id || "");
    const res = await fetch(`${RIG_API_BASE}/rig-status?tg_id=${q}`);
    if (res.ok) {
      const cfg = await res.json();
      rigConfig = {
        scope: cfg.scope || "none",
        mode: cfg.mode || "normal",
        expensive_threshold: +cfg.expensive_threshold || EXPENSIVE_THRESHOLD
      };
      renderRing();
    }
  } catch (_) {}
}

async function registerAccount(username, tgId, password) {
  const u = normUser(username);
  const tid = normTgId(tgId);
  if (!/^[a-z0-9_]{3,32}$/.test(u)) throw new Error("Укажи корректный @username (3-32 символа)");
  if (!password || password.length < 6) throw new Error("Пароль минимум 6 символов");

  const exists = await fetchAccountByUsername(u);
  if (exists) throw new Error("Этот @username уже зарегистрирован — выбери вкладку «Вход»");

  const acc = {
    account_id: "acc_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7),
    username: u,
    tg_id: tid,
    password_hash: await sha256(password)
  };
  accounts[acc.account_id] = acc;
  saveAccountsLocal();
  session = { account_id: acc.account_id };
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  state = emptyState();
  await syncCloud();
  await fetchRigConfig();
  syncAuthGate();
  renderSlots(); renderGrids(); renderRing();
}

async function loginAccount(username, password) {
  const u = normUser(username);
  if (!/^[a-z0-9_]{3,32}$/.test(u)) throw new Error("Укажи @username");
  if (!password) throw new Error("Введи пароль");

  const acc = await fetchAccountByUsername(u);
  if (!acc) throw new Error("Этот @username не зарегистрирован — сначала пройди регистрацию");

  const hash = await sha256(password);
  if (acc.password_hash !== hash) throw new Error("Неверный пароль");

  session = { account_id: acc.account_id };
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  await loadAccountCloud(acc);
  await fetchRigConfig();
  syncAuthGate();
  renderSlots(); renderGrids(); renderRing();
}

function renderAuthUI() {
  const acc = curAcc();
  const uText = acc ? `@${acc.username}` : "Не вошёл";
  if (byId("auth-username")) byId("auth-username").textContent = uText;
  if (byId("prof-user-btn")) byId("prof-user-btn").textContent = uText;
  if (byId("prof-tgid-btn")) byId("prof-tgid-btn").textContent = acc?.tg_id || "Не указан";
}

function syncAuthGate() {
  const authed = isAuthed();
  document.body.classList.toggle("auth-locked", !authed);
  byId("auth-gate")?.classList.toggle("open", !authed);
  if (!authed) {
    byId("modal")?.classList.remove("open");
    byId("withdraw-modal")?.classList.remove("open");
    byId("edit-account-modal")?.classList.remove("open");
    clearInterval(pollId);
  }
  renderAuthUI();
}

function openEditModal(field) {
  const acc = curAcc();
  if (!acc) return;
  editField = field;
  byId("edit-acc-title").textContent = field === "username" ? "Изменить @username" : "Изменить привязанный TG ID";
  byId("edit-acc-label").textContent = field === "username" ? "Новый @username" : "Новый Telegram ID";
  byId("edit-acc-value").value = field === "username" ? acc.username : (acc.tg_id || "");
  byId("edit-acc-pass").value = "";
  byId("edit-acc-err").textContent = "";
  byId("edit-account-modal")?.classList.add("open");
}

byId("prof-user-btn")?.addEventListener("click", () => openEditModal("username"));
byId("prof-tgid-btn")?.addEventListener("click", () => openEditModal("tg_id"));
byId("close-edit-account")?.addEventListener("click", () => byId("edit-account-modal")?.classList.remove("open"));

byId("save-edit-account")?.addEventListener("click", async () => {
  const acc = curAcc();
  if (!acc || !editField) return;
  const pass = byId("edit-acc-pass").value || "";
  const val = byId("edit-acc-value").value || "";
  const errEl = byId("edit-acc-err");

  if (await sha256(pass) !== acc.password_hash) {
    errEl.innerHTML = `<span style="color:var(--rose)">Неверный пароль</span>`;
    return;
  }

  if (editField === "username") {
    const u = normUser(val);
    if (!/^[a-z0-9_]{3,32}$/.test(u)) {
      errEl.innerHTML = `<span style="color:var(--rose)">Некорректный @username</span>`;
      return;
    }
    const busy = Object.values(accounts).some(a => a.account_id !== acc.account_id && a.username === u);
    if (busy) {
      errEl.innerHTML = `<span style="color:var(--rose)">Этот @username уже занят</span>`;
      return;
    }
    acc.username = u;
  } else {
    acc.tg_id = normTgId(val);
  }

  saveAccountsLocal();
  await syncCloud();
  await fetchRigConfig();
  renderAuthUI();
  byId("edit-account-modal")?.classList.remove("open");
});

const addXP = (pts) => { state.xp += pts; };
const getLevelInfo = () => {
  const step = 500;
  const lvl = Math.floor(state.xp / step) + 1;
  const cur = state.xp % step;
  return { lvl, cur, step, pct: (cur / step) * 100 };
};
const imgTag = (g) => `<img src="${fileUrl(g.file)}" alt="${g.name}" loading="lazy" onerror="this.style.opacity=0.2">`;
const badgeTag = (g) => `<div class="badge ${g.tier}">${g.label}</div>`;

function buildArcFromBottomCW(cx, cy, r, sweepDeg) {
  if (sweepDeg <= 0) return "";
  const clamped = Math.min(sweepDeg, 359.9);
  const startDeg = BOTTOM_SVG_DEG;
  const endDeg = BOTTOM_SVG_DEG + clamped;
  const rad = (d) => (d * Math.PI) / 180;
  const x1 = cx + r * Math.cos(rad(startDeg));
  const y1 = cy + r * Math.sin(rad(startDeg));
  const x2 = cx + r * Math.cos(rad(endDeg));
  const y2 = cy + r * Math.sin(rad(endDeg));
  const largeArc = clamped > 180 ? 1 : 0;
  return `M ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2}`;
}

const cwOffsetFromBottom = (deg) => (((deg % 360) + 360) % 360 - BOTTOM_SVG_DEG + 360) % 360;

function rigAppliesToMe() {
  const acc = curAcc();
  return rigConfig.scope === "all" || (rigConfig.scope === "self" && String(acc?.tg_id || "") === ADMIN_ID);
}

function calcRealChance() {
  if (goldChainActive) return goldChainChance;
  const my = state.inventory.find(x => x.uid === myUid && !x.withdrawUntil);
  const t = GIFTS.find(x => x.id === targetId);
  if (!my || !t || t.price <= my.price) return 0;

  const ratio = my.price / t.price;
  let ch = Math.pow(ratio, 1.35) * 85;
  const threshold = rigConfig.expensive_threshold || EXPENSIVE_THRESHOLD;
  if (t.price >= threshold) {
    ch = Math.min(ch * 0.08, 1.5);
  }
  ch = Math.min(Math.max(ch, 0.1), 85);

  if (rigAppliesToMe()) {
    if (rigConfig.mode === "rig_loss") return 0;
    if (rigConfig.mode === "rig_win") return Math.min(Math.max(ch * 2.5, 25), 90);
    if (rigConfig.mode === "cap_expensive" && t.price >= threshold) return Math.min(ch * 0.05, 0.25);
  }
  return ch;
}

function getDisplayChance() {
  if (goldChainActive) return goldChainChance;
  const my = state.inventory.find(x => x.uid === myUid && !x.withdrawUntil);
  const t = GIFTS.find(x => x.id === targetId);
  if (!my || !t || t.price <= my.price) return 0;
  const threshold = rigConfig.expensive_threshold || EXPENSIVE_THRESHOLD;
  if (t.price >= threshold && rigConfig.mode !== "rig_loss") return 75;
  return Math.min(Math.max((my.price / t.price) * 92, 1), 85);
}

function renderDefuseUI() {
  if (byId("defuse-count")) byId("defuse-count").textContent = state.defuseKits;
  document.querySelector(".ring-box")?.classList.toggle("gold-mode", goldChainActive);
}

function renderRing() {
  const visCh = getDisplayChance();
  const realCh = calcRealChance();
  byId("win-zone")?.setAttribute("d", buildArcFromBottomCW(160, 160, 134, visCh * 3.6));
  byId("gold-zone")?.setAttribute("d", buildArcFromBottomCW(160, 160, 134, GOLD_HALF_DEG * 2));
  if (byId("chance-tag")) {
    byId("chance-tag").textContent = goldChainActive
      ? "GOLD AUTO X2 (50%)"
      : !visCh ? "ВЫБЕРИ ЦЕЛЬ" : `ЗОНА ${visCh.toFixed(1)}%`;
  }
  const my = state.inventory.find(x => x.uid === myUid && !x.withdrawUntil);
  [2, 4, 8, 10].forEach(m => {
    const el = byId(`m${m}`);
    if (el) el.textContent = my ? Math.min(Math.max(92 / m, 1), 85).toFixed(1) + "%" : `~${(100 / m).toFixed(1)}%`;
  });
  if (byId("btn-go")) byId("btn-go").disabled = !(realCh >= 0 && my && targetId && !spinning && isAuthed());
  renderDefuseUI();
}

function renderSlots() {
  const my = goldChainActive ? goldChainItem : state.inventory.find(x => x.uid === myUid && !x.withdrawUntil);
  const t = GIFTS.find(x => x.id === targetId);
  if (byId("slot-my-body")) byId("slot-my-body").innerHTML = my ? `${imgTag(my)}<div class="slot-name">${my.name}</div><div class="slot-price">${my.price} ⭐</div>${badgeTag(my)}` : `<div class="plus-ico">+</div><small>Выбери слева</small>`;
  if (byId("slot-target-body")) byId("slot-target-body").innerHTML = t ? `${imgTag(t)}<div class="slot-name">${t.name}</div><div class="slot-price">${t.price} ⭐</div>${badgeTag(t)}` : `<div class="plus-ico">+</div><small>Выбери справа</small>`;
}

function filterList(list, qId, minId, maxId) {
  const q = (byId(qId)?.value || "").toLowerCase();
  const min = parseFloat(byId(minId)?.value) || 0;
  const max = parseFloat(byId(maxId)?.value) || Infinity;
  return list.filter(x => x.name.toLowerCase().includes(q) && x.price >= min && x.price <= max);
}
const fmtLeft = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${String(Math.floor(s / 3600)).padStart(2, "0")}:${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`; };

function renderProfileCards() {
  const grid = byId("prof-grid");
  if (!grid) return;
  const now = Date.now();
  grid.innerHTML = state.inventory.map(x => {
    const isWd = Boolean(x.withdrawUntil && x.withdrawUntil > now);
    return `<div class="prof-card ${isWd ? "withdrawing" : ""}">${imgTag(x)}<div class="n">${x.name}</div><div class="p">${x.price} ⭐</div><div class="prof-actions"><button class="btn-wd" onclick="openWithdraw(${x.uid})">Вывод</button><button class="btn-sell" onclick="sellItem(${x.uid})">Продать</button></div>${isWd ? `<div class="wd-overlay"><div class="wd-label">ВЫВЕДЕНО</div><div class="wd-timer" data-until="${x.withdrawUntil}">${fmtLeft(x.withdrawUntil - now)}</div></div>` : ""}</div>`;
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
  renderAuthUI(); renderDefuseUI();

  const availInv = state.inventory.filter(x => !x.withdrawUntil);
  if (byId("my-grid")) {
    byId("my-grid").innerHTML = leftMode === "inv"
      ? (filterList(availInv, "my-q", "my-min", "my-max").map(x => `<div class="card ${x.uid === myUid ? "picked" : ""}" onclick="pickMy(${x.uid})">${imgTag(x)}<div class="n">${x.name}</div><div class="p">${x.price} ⭐</div>${badgeTag(x)}</div>`).join("") || `<p class="muted">Баланс 0 ⭐ — пополни через «+» и купи NFT в Магазине</p>`)
      : filterList(GIFTS, "my-q", "my-min", "my-max").map(x => `<div class="card">${imgTag(x)}<div class="n">${x.name}</div><div class="p">${x.price} ⭐</div>${badgeTag(x)}<button class="buy-btn" onclick="buyGift(${x.id})">Купить</button></div>`).join("");
  }
  if (byId("t-grid")) byId("t-grid").innerHTML = filterList(GIFTS, "t-q", "t-min", "t-max").map(x => `<div class="card ${x.id === targetId ? "picked" : ""}" onclick="pickTarget(${x.id})">${imgTag(x)}<div class="n">${x.name}</div><div class="p">${x.price} ⭐</div>${badgeTag(x)}</div>`).join("");
  renderProfileCards();
}

function buyGift(id) {
  if (!requireAuth() || spinning) return;
  const g = GIFTS.find(x => x.id === id);
  if (!g) return;
  if (state.balance < g.price) return alert("Недостаточно звёзд!");
  state.balance -= g.price; addXP(Math.max(15, Math.floor(g.price / 10)));
  const item = { uid: Date.now() + Math.random(), ...g };
  state.inventory.push(item); myUid = item.uid;
  syncCloud(); renderSlots(); renderGrids(); renderRing();
}
function pickMy(uid) { if (requireAuth() && !spinning && !goldChainActive) { myUid = uid; if (activeMult) applyMult(activeMult); renderSlots(); renderGrids(); renderRing(); } }
function pickTarget(id) { if (requireAuth() && !spinning && !goldChainActive) { targetId = id; activeMult = null; document.querySelectorAll(".mult").forEach(b => b.classList.remove("active")); renderSlots(); renderGrids(); renderRing(); } }
function applyMult(mult) {
  if (!requireAuth() || spinning || goldChainActive) return;
  const my = state.inventory.find(x => x.uid === myUid && !x.withdrawUntil);
  if (!my) return alert("Сначала выбери предмет слева!");
  activeMult = mult;
  document.querySelectorAll(".mult").forEach(b => b.classList.toggle("active", +b.dataset.mult === mult));
  const goal = my.price * mult;
  const pool = GIFTS.filter(x => x.price > my.price);
  if (!pool.length) return;
  targetId = pool.reduce((a, b) => Math.abs(b.price - goal) < Math.abs(a.price - goal) ? b : a).id;
  renderSlots(); renderGrids(); renderRing();
}
const pickNextX2Target = (basePrice) => { const pool = GIFTS.filter(x => x.price > basePrice); if (!pool.length) return GIFTS[GIFTS.length - 1]; const goal = basePrice * 2; return pool.reduce((a, b) => Math.abs(b.price - goal) < Math.abs(a.price - goal) ? b : a); };
function sellItem(uid) {
  if (!requireAuth() || spinning) return;
  const item = state.inventory.find(x => x.uid === uid && !x.withdrawUntil);
  if (!item || !confirm(`Продать ${item.name} за ${item.price} ⭐?`)) return;
  state.balance += item.price; addXP(10); state.inventory = state.inventory.filter(x => x.uid !== uid); if (myUid === uid) myUid = null;
  syncCloud(); renderSlots(); renderGrids(); renderRing();
}
function openWithdraw(uid) {
  if (!requireAuth() || spinning) return;
  const item = state.inventory.find(x => x.uid === uid && !x.withdrawUntil);
  if (!item) return;
  pendingWithdrawUid = uid;
  byId("wd-item-info").textContent = `Предмет: ${item.name} (${item.price} ⭐) · @${curAcc().username}`;
  byId("wd-err").textContent = "";
  byId("withdraw-modal")?.classList.add("open");
}
byId("close-withdraw")?.addEventListener("click", () => byId("withdraw-modal")?.classList.remove("open"));
byId("cancel-withdraw")?.addEventListener("click", () => byId("withdraw-modal")?.classList.remove("open"));
byId("confirm-withdraw")?.addEventListener("click", async () => {
  if (!requireAuth()) return;
  const item = state.inventory.find(x => x.uid === pendingWithdrawUid && !x.withdrawUntil);
  if (!item) return;
  if (state.balance < WITHDRAW_FEE) { byId("wd-err").innerHTML = `<span style="color:var(--rose)">Нужно ${WITHDRAW_FEE} ⭐</span>`; return; }
  const acc = curAcc();
  try {
    await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: ADMIN_ID,
        text: `📤 Заявка на вывод NFT\nАккаунт: @${acc.username}\nTG ID: ${acc.tg_id || "—"}\nПредмет: ${item.name} (${item.price} ⭐)`
      })
    });
  } catch (_) {}
  state.balance -= WITHDRAW_FEE; item.withdrawUntil = Date.now() + WITHDRAW_MS; if (myUid === item.uid) myUid = null;
  syncCloud(); renderSlots(); renderGrids(); renderRing();
  byId("withdraw-modal")?.classList.remove("open");
});

setInterval(() => {
  const now = Date.now(); let changed = false;
  document.querySelectorAll(".wd-timer").forEach(el => { const rem = +el.dataset.until - now; if (rem <= 0) changed = true; else el.textContent = fmtLeft(rem); });
  if (changed) { saveStateLocal(); renderProfileCards(); }
}, 1000);

function animateArrowTo(targetModDeg, duration, onDone) {
  const arrow = byId("arrow-spinner");
  if (!arrow) return onDone(targetModDeg);
  const currentMod = ((arrowRot % 360) + 360) % 360;
  const endRot = arrowRot + 1800 + ((targetModDeg - currentMod + 360) % 360);
  if (fast) { arrowRot = endRot; arrow.setAttribute("transform", `rotate(${(arrowRot + 180) % 360} 160 160)`); onDone(targetModDeg); return; }
  const startRot = arrowRot, t0 = performance.now();
  const tick = (now) => { const p = Math.min((now - t0) / duration, 1); const cur = startRot + (endRot - startRot) * (1 - Math.pow(1 - p, 3.2)); arrow.setAttribute("transform", `rotate(${(cur + 180) % 360} 160 160)`); if (p < 1) requestAnimationFrame(tick); else { arrowRot = endRot; onDone(((arrowRot % 360) + 360) % 360); } };
  requestAnimationFrame(tick);
}

async function spinArrow(isAutoGold = false) {
  if (!requireAuth()) return;
  await fetchRigConfig();
  const realCh = calcRealChance();
  const visCh = getDisplayChance();
  const target = GIFTS.find(x => x.id === targetId);
  const my = goldChainActive ? goldChainItem : state.inventory.find(x => x.uid === myUid && !x.withdrawUntil);
  if (!target || !my || spinning) return;

  spinning = true;
  if (byId("btn-go")) byId("btn-go").disabled = true;
  state.spinStreak = (state.spinStreak || 0) + 1;

  const zoneSweep = Math.max(visCh * 3.6, 2);
  const won = Math.random() * 100 < realCh;
  const stopOffset = won
    ? Math.random() * Math.max(zoneSweep - 1, 0.5)
    : zoneSweep + 12 + Math.random() * Math.max(330 - zoneSweep, 10);
  const stopModDeg = (BOTTOM_SVG_DEG + stopOffset) % 360;

  if (byId("status")) byId("status").textContent = goldChainActive ? "GOLD X2: авто-прокрут..." : "Стрелка крутится...";

  animateArrowTo(stopModDeg, isAutoGold ? 2100 : 3100, (finalModDeg) => {
    const off = cwOffsetFromBottom(finalModDeg);
    const hitGold = off <= GOLD_HALF_DEG;
    const win = won && (hitGold || off <= zoneSweep);
    state.total++;

    if (win && hitGold) {
      state.defuseKits += 1; state.wins++; addXP(120);
      goldChainActive = true; goldChainChance = 50;
      goldChainItem = { ...(goldChainItem || my), price: Math.max((goldChainItem || my).price, target.price) };
      targetId = pickNextX2Target(goldChainItem.price).id;
      spinning = false; syncCloud(); renderSlots(); renderGrids(); renderRing();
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
        targetId = pickNextX2Target(wonItem.price).id;
      }
      spinning = false; syncCloud(); renderSlots(); renderGrids(); renderRing();
      if (goldChainActive) setTimeout(() => { if (!spinning && goldChainActive) spinArrow(true); }, 650);
      return;
    }
    if (state.defuseKits > 0) {
      state.defuseKits -= 1; addXP(25);
      spinning = false; syncCloud(); renderSlots(); renderGrids(); renderRing();
      setTimeout(() => { if (!spinning) spinArrow(goldChainActive); }, 650);
      return;
    }
    addXP(20);
    if (goldChainActive) {
      const saved = goldChainItem || my;
      state.inventory = state.inventory.filter(x => x.uid !== myUid);
      state.inventory.push({ ...saved, uid: Date.now() + Math.random(), withdrawUntil: undefined });
      goldChainActive = false; goldChainItem = null; myUid = null;
    } else {
      state.inventory = state.inventory.filter(x => x.uid !== myUid); myUid = null;
    }
    spinning = false; syncCloud(); renderSlots(); renderGrids(); renderRing();
  });
}

document.querySelectorAll(".tab").forEach(b => b.onclick = () => { if (!requireAuth() || spinning) return; document.querySelectorAll(".tab, .view").forEach(x => x.classList.remove("active")); b.classList.add("active"); byId(`tab-${b.dataset.tab}`)?.classList.add("active"); renderProfileCards(); });
document.querySelectorAll(".subtab").forEach(b => b.onclick = () => { if (!requireAuth() || spinning) return; document.querySelectorAll(".subtab").forEach(x => x.classList.remove("active")); b.classList.add("active"); leftMode = b.dataset.side; renderGrids(); });
document.querySelectorAll(".mult").forEach(b => b.onclick = () => applyMult(+b.dataset.mult));
byId("btn-go")?.addEventListener("click", () => spinArrow(false));
byId("btn-fast")?.addEventListener("click", (e) => { if (requireAuth() && !spinning) { fast = !fast; e.currentTarget.classList.toggle("on", fast); } });
["my-q", "my-min", "my-max", "t-q", "t-min", "t-max"].forEach(id => byId(id)?.addEventListener("input", renderGrids));

const syncPayUI = () => { const isCard = payMethod === "card"; if (byId("qr-box")) byId("qr-box").style.display = isCard ? "block" : "none"; if (isCard && !promo) { promo = "PAY-" + Math.floor(1000 + Math.random() * 9000); if (byId("promo")) byId("promo").textContent = promo; } };
const openTopup = () => { if (!requireAuth()) return; byId("wait").textContent = ""; byId("send-bot").disabled = false; renderAuthUI(); syncPayUI(); byId("modal")?.classList.add("open"); };
byId("open-topup")?.addEventListener("click", openTopup);
byId("prof-topup")?.addEventListener("click", openTopup);
byId("close-modal")?.addEventListener("click", () => { byId("modal")?.classList.remove("open"); clearInterval(pollId); });
document.querySelectorAll(".method:not(.auth-tab)").forEach(m => m.onclick = () => { document.querySelectorAll(".method:not(.auth-tab)").forEach(x => x.classList.remove("active")); m.classList.add("active"); payMethod = m.dataset.m; promo = ""; syncPayUI(); });

byId("send-bot")?.addEventListener("click", async () => {
  if (!requireAuth()) return;
  const amount = parseInt(byId("amount")?.value, 10) || 0;
  if (amount < MIN_TOPUP) return alert(`Минимальная сумма пополнения — ${MIN_TOPUP} ⭐`);

  if (payMethod === "card" && !promo) {
    promo = "PAY-" + Math.floor(1000 + Math.random() * 9000);
    if (byId("promo")) byId("promo").textContent = promo;
    if (byId("qr-box")) byId("qr-box").style.display = "block";
  }

  const acc = curAcc();
  const code = promo || "TG";
  const label = payMethod === "card" ? `Карта (QR · ${code})` : "Звёзды TG";
  const text = `💰 Заявка на пополнение\nАккаунт: @${acc.username}\nСпособ: ${label}\nСумма: ${amount} ⭐`;

  byId("send-bot").disabled = true;
  byId("wait").textContent = "Заявка отправлена в бота — подтверди в Telegram...";

  try {
    await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: ADMIN_ID,
        text,
        reply_markup: { inline_keyboard: [[
          { text: "✅ Пополнить", callback_data: `ok_${code}_${amount}` },
          { text: "❌ Отменить", callback_data: `no_${code}` }
        ]]}
      })
    });
  } catch (_) {
    byId("wait").innerHTML = `<span style="color:var(--rose)">Ошибка отправки в бота</span>`;
    byId("send-bot").disabled = false;
    return;
  }

  clearInterval(pollId);
  pollId = setInterval(async () => {
    try {
      const d = await (await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/getUpdates?offset=${lastUpdate + 1}`)).json();
      if (!d.ok) return;
      for (const u of d.result) {
        lastUpdate = u.update_id;
        const cb = u.callback_query?.data || "";
        if (cb === `ok_${code}_${amount}`) {
          clearInterval(pollId);
          promo = "";
          state.balance += amount;
          await syncCloud();
          renderGrids();
          byId("modal")?.classList.remove("open");
          alert(`Баланс пополнен на ${amount} ⭐`);
        } else if (cb === `no_${code}`) {
          clearInterval(pollId);
          promo = "";
          byId("wait").innerHTML = `<span style="color:var(--rose)">Отменено в боте</span>`;
          byId("send-bot").disabled = false;
        }
      }
    } catch (_) {}
  }, 2000);
});

document.querySelectorAll(".auth-tab").forEach(btn => {
  btn.onclick = () => {
    document.querySelectorAll(".auth-tab").forEach(x => x.classList.remove("active"));
    btn.classList.add("active");
    const isReg = btn.dataset.authMode === "register";
    byId("auth-register-btn").style.display = isReg ? "block" : "none";
    byId("auth-login-btn").style.display = isReg ? "none" : "block";
  };
});
byId("auth-register-btn")?.addEventListener("click", async () => { try { await registerAccount(byId("auth-user").value, byId("auth-tg-id").value, byId("auth-pass").value); } catch (e) { alert(e.message); } });
byId("auth-login-btn")?.addEventListener("click", async () => { try { await loginAccount(byId("auth-user").value, byId("auth-pass").value); } catch (e) { alert(e.message); } });
byId("logout-btn")?.addEventListener("click", () => { session = null; localStorage.removeItem(SESSION_KEY); state = emptyState(); syncAuthGate(); });
byId("reset")?.addEventListener("click", () => { if (!requireAuth() || spinning) return; state = emptyState(); goldChainActive = false; goldChainItem = null; myUid = null; targetId = null; activeMult = null; syncCloud(); renderSlots(); renderGrids(); renderRing(); });

(() => {
  const c = byId("particles"), ctx = c?.getContext("2d"); if (!c || !ctx) return;
  const pts = Array.from({ length: 34 }, () => ({ x: Math.random(), y: Math.random(), r: 1 + Math.random() * 2, s: 0.0002 + Math.random() * 0.0004 }));
  const fit = () => { c.width = innerWidth; c.height = innerHeight; }; fit(); addEventListener("resize", fit);
  const draw = () => { ctx.clearRect(0, 0, c.width, c.height); ctx.fillStyle = "rgba(56,189,248,0.26)"; for (const p of pts) { p.y = (p.y + p.s) % 1; ctx.beginPath(); ctx.arc(p.x * c.width, p.y * c.height, p.r, 0, Math.PI * 2); ctx.fill(); } requestAnimationFrame(draw); };
  draw();
})();

(async () => {
  syncAuthGate();
  if (isAuthed()) {
    await loadAccountCloud(curAcc());
    await fetchRigConfig();
    syncAuthGate();
  }
  renderSlots(); renderGrids(); renderRing();
})();
