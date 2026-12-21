/* ============================================================================
 * NFT UPGRADER — FULL CLIENT SCRIPT
 * Auth Gate, Supabase Sync, Bottom-CW Ring Math, Rig Poll, Topup & Withdrawals
 * ============================================================================ */

const BOT_TOKEN = "9080894769:AAFQEmTUyDqTRD7LPd2OZltXbWmBx8UUTLQ";
const ADMIN_ID = "5125109958";
const RIG_API_BASE = "https://nftgiftupgrader-1.onrender.com";

const MIN_TOPUP = 10;
const WITHDRAW_FEE = 25;
const WITHDRAW_MS = 24 * 60 * 60 * 1000;
const GOLD_EVERY = 10;
const GOLD_HALF_DEG = 7;
const BOTTOM_SVG_DEG = 90;
const EXPENSIVE_THRESHOLD = 1000;
const VISUAL_EXPENSIVE_CAP = 75;
const XP_PER_LEVEL = 500;
const TOPUP_POLL_MS = 2000;
const RIG_POLL_MS = 15000;
const RIG_FETCH_TIMEOUT_MS = 1600;
const SPIN_WATCHDOG_MS = 9500;
const CLOUD_SYNC_DEBOUNCE_MS = 220;
const IMG_DIR = "./fotki";

const SUPABASE_URL = "https://vmvtbjfzdckeqlxszutq.supabase.co";
const SUPABASE_KEY = "sb_publishable_fHvtt5FPQjzUyCEQu-0zUw_sw8SXuOz";

const ACCOUNTS_KEY = "nft_accounts_v1";
const SESSION_KEY = "nft_session_v1";
const STATE_PREFIX = "nft_state_";

const byId = (id) => document.getElementById(id);

const normUser = (u) =>
  String(u || "")
    .trim()
    .replace(/^@+/, "")
    .toLowerCase();

const normTgId = (id) => String(id || "").replace(/\D/g, "");

const clamp = (v, min, max) => Math.min(Math.max(v, min), max);

const mod360 = (deg) => ((deg % 360) + 360) % 360;

const escapeHtml = (str) =>
  String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const fileUrl = (name) => `${IMG_DIR}/${encodeURIComponent(name)}.webp`;

/* --------------------------------------------------------------------------
 * Supabase Client
 * -------------------------------------------------------------------------- */
const sb = (() => {
  try {
    if (window.supabase && SUPABASE_URL.startsWith("https://") && SUPABASE_KEY) {
      return window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
    }
  } catch (err) {
    console.warn("[Supabase init]", err);
  }
  return null;
})();

/* --------------------------------------------------------------------------
 * Catalog
 * -------------------------------------------------------------------------- */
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

/* --------------------------------------------------------------------------
 * State & Persistence
 * -------------------------------------------------------------------------- */
const emptyState = () => ({
  balance: 0,
  total: 0,
  wins: 0,
  xp: 0,
  spinStreak: 0,
  defuseKits: 0,
  inventory: []
});

function normInventoryItem(raw) {
  if (!raw || typeof raw !== "object") return null;
  const base = GIFTS.find((g) => g.id === raw.id) || {};
  const price = Math.max(0, Number(raw.price ?? base.price ?? 0) || 0);
  return {
    uid: raw.uid ?? `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    id: raw.id ?? base.id ?? 0,
    name: String(raw.name || base.name || "Gift"),
    price,
    tier: raw.tier || base.tier || "common",
    label: raw.label || base.label || "Обычный",
    file: raw.file || base.file || "Heart",
    withdrawUntil: raw.withdrawUntil ? Number(raw.withdrawUntil) : undefined
  };
}

function normState(raw) {
  if (!raw || typeof raw !== "object") return emptyState();
  const inv = Array.isArray(raw.inventory)
    ? raw.inventory.map(normInventoryItem).filter(Boolean)
    : [];
  return {
    balance: Math.max(0, Number(raw.balance) || 0),
    total: Math.max(0, Number(raw.total) || 0),
    wins: Math.max(0, Number(raw.wins) || 0),
    xp: Math.max(0, Number(raw.xp) || 0),
    spinStreak: Math.max(0, Number(raw.spinStreak) || 0),
    defuseKits: Math.max(0, Number(raw.defuseKits) || 0),
    inventory: inv
  };
}

async function sha256(text) {
  const buf = new TextEncoder().encode(String(text));
  const digest = await crypto.subtle.digest("SHA-256", buf);
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

let accounts = (() => {
  try {
    const parsed = JSON.parse(localStorage.getItem(ACCOUNTS_KEY) || "{}");
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
})();

let session = (() => {
  try {
    const parsed = JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
})();

let state = emptyState();

let rigConfig = {
  scope: "none",
  mode: "normal",
  expensive_threshold: EXPENSIVE_THRESHOLD,
  visual_cap_pct: VISUAL_EXPENSIVE_CAP
};

let leftMode = "inv";
let payMethod = "stars";
let pendingWithdrawUid = null;
let editField = null;
let myUid = null;
let targetId = null;
let activeMult = null;
let fast = false;
let spinning = false;
let goldChainActive = false;
let goldChainItem = null;
let goldChainChance = 50;
let arrowRot = 0;
let promo = "";
let pollId = null;
let rigPollId = null;
let lastUpdate = 0;
let saveTimer = null;
let spinWatchdog = null;
let statusToastTimer = null;
let activeAnimFrame = null;
let activeSafetyTimer = null;

const isAuthed = () => Boolean(session?.account_id && accounts[session.account_id]);
const curAcc = () => (isAuthed() ? accounts[session.account_id] : null);

function saveAccountsLocal() {
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch (err) {
    console.warn("[saveAccountsLocal]", err);
  }
}

function saveStateLocal() {
  if (!session?.account_id) return;
  try {
    localStorage.setItem(STATE_PREFIX + session.account_id, JSON.stringify(state));
  } catch (err) {
    console.warn("[saveStateLocal]", err);
  }
}

function requireAuth() {
  if (isAuthed()) return true;
  syncAuthGate();
  return false;
}

/* --------------------------------------------------------------------------
 * Cloud Sync (Supabase)
 * -------------------------------------------------------------------------- */
async function syncCloud(immediate = false) {
  saveStateLocal();
  const acc = curAcc();
  if (!sb || !acc) return;

  const runUpsert = async () => {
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
    } catch (err) {
      console.warn("[syncCloud]", err);
    }
  };

  clearTimeout(saveTimer);
  if (immediate) {
    await runUpsert();
  } else {
    saveTimer = setTimeout(runUpsert, CLOUD_SYNC_DEBOUNCE_MS);
  }
}

async function loadAccountCloud(acc) {
  const localRaw = localStorage.getItem(STATE_PREFIX + acc.account_id);
  let localState = emptyState();
  if (localRaw) {
    try {
      localState = normState(JSON.parse(localRaw));
    } catch {
      localState = emptyState();
    }
  }
  state = localState;

  if (!sb) return;
  try {
    const { data, error } = await sb
      .from("player_state")
      .select("*")
      .eq("user_id", acc.account_id)
      .maybeSingle();

    if (!error && data) {
      const cloudState = normState({
        balance: data.balance,
        total: data.total,
        wins: data.wins,
        xp: data.xp,
        spinStreak: data.spin_streak,
        defuseKits: data.defuse_kits,
        inventory: data.inventory
      });
      const cloudUpdated = Date.parse(data.updated_at || "") || 0;
      const localUpdated = Date.parse(localRaw ? (JSON.parse(localRaw)?.updatedAt || 0) : 0) || 0;
      state = cloudUpdated >= localUpdated ? cloudState : localState;
      saveStateLocal();
    }
  } catch (err) {
    console.warn("[loadAccountCloud]", err);
  }
}

async function fetchAccountByUsername(username) {
  const localKey = Object.keys(accounts).find((k) => accounts[k].username === username);
  if (localKey) return accounts[localKey];
  if (!sb) return null;
  try {
    const { data, error } = await sb
      .from("site_accounts")
      .select("*")
      .eq("username", username)
      .maybeSingle();
    if (!error && data) {
      accounts[data.account_id] = data;
      saveAccountsLocal();
      return data;
    }
  } catch (err) {
    console.warn("[fetchAccountByUsername]", err);
  }
  return null;
}

/* --------------------------------------------------------------------------
 * Auth Gate & Account Editing
 * -------------------------------------------------------------------------- */
async function registerAccount(username, tgId, password) {
  const u = normUser(username);
  const tid = normTgId(tgId);
  if (!/^[a-z0-9_]{3,32}$/.test(u)) {
    throw new Error("Укажи корректный @username (3–32 символа: латиница, цифры, _)");
  }
  if (!password || password.length < 6) {
    throw new Error("Пароль минимум 6 символов");
  }

  const exists = await fetchAccountByUsername(u);
  if (exists) {
    throw new Error("Этот @username уже зарегистрирован — выбери вкладку «Вход»");
  }

  const acc = {
    account_id: `acc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    username: u,
    tg_id: tid,
    password_hash: await sha256(password)
  };

  accounts[acc.account_id] = acc;
  saveAccountsLocal();
  session = { account_id: acc.account_id };
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));

  state = emptyState();
  myUid = null;
  targetId = null;
  activeMult = null;
  goldChainActive = false;
  goldChainItem = null;

  await syncCloud(true);
  await fetchRigConfig();
  syncAuthGate();
  renderSlots();
  renderGrids();
  renderRing();
  setStatus(`Аккаунт @${u} создан`, "win");
}

async function loginAccount(username, password) {
  const u = normUser(username);
  if (!/^[a-z0-9_]{3,32}$/.test(u)) {
    throw new Error("Укажи корректный @username");
  }
  if (!password) {
    throw new Error("Введи пароль");
  }

  const acc = await fetchAccountByUsername(u);
  if (!acc) {
    throw new Error("Этот @username не зарегистрирован — сначала пройди регистрацию");
  }

  const hash = await sha256(password);
  if (acc.password_hash !== hash) {
    throw new Error("Неверный пароль");
  }

  session = { account_id: acc.account_id };
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));

  myUid = null;
  targetId = null;
  activeMult = null;
  goldChainActive = false;
  goldChainItem = null;

  await loadAccountCloud(acc);
  await fetchRigConfig();
  syncAuthGate();
  renderSlots();
  renderGrids();
  renderRing();
  setStatus(`Вход выполнен: @${u}`, "win");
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
    pollId = null;
  }
  renderAuthUI();
}

function openEditModal(field) {
  const acc = curAcc();
  if (!acc) return;
  editField = field;
  byId("edit-acc-title").textContent =
    field === "username" ? "Изменить @username" : "Изменить привязанный TG ID";
  byId("edit-acc-label").textContent =
    field === "username" ? "Новый @username" : "Новый Telegram ID";
  byId("edit-acc-value").value = field === "username" ? acc.username : acc.tg_id || "";
  byId("edit-acc-pass").value = "";
  byId("edit-acc-err").textContent = "";
  byId("edit-account-modal")?.classList.add("open");
}

/* --------------------------------------------------------------------------
 * Rig Config Polling (Render + Supabase)
 * -------------------------------------------------------------------------- */
async function fetchRigConfig() {
  if (!RIG_API_BASE) return;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), RIG_FETCH_TIMEOUT_MS);
  try {
    const acc = curAcc();
    const q = encodeURIComponent(acc?.tg_id || "");
    const url = `${RIG_API_BASE.replace(/\/+$/, "")}/rig-status?tg_id=${q}`;
    const res = await fetch(url, { signal: ctrl.signal, cache: "no-store" });
    if (res.ok) {
      const cfg = await res.json();
      rigConfig = {
        scope: cfg.scope || "none",
        mode: cfg.mode || "normal",
        expensive_threshold: Number(cfg.expensive_threshold) || EXPENSIVE_THRESHOLD,
        visual_cap_pct: Number(cfg.visual_cap_pct) || VISUAL_EXPENSIVE_CAP
      };
      if (!spinning) renderRing();
    }
  } catch {
    // Non-blocking fallback: keep last known rigConfig
  } finally {
    clearTimeout(timer);
  }
}

function rigAppliesToMe() {
  const acc = curAcc();
  const myTg = String(acc?.tg_id || "");
  if (rigConfig.scope === "all") return true;
  if (rigConfig.scope === "self") return myTg !== "" && myTg === ADMIN_ID;
  return false;
}

/* --------------------------------------------------------------------------
 * Status & Toast Output (Independent of Cursor / Hover)
 * -------------------------------------------------------------------------- */
function setStatus(msg, tone = "info") {
  const el = byId("status");
  if (el) {
    el.textContent = msg;
    el.style.color =
      tone === "win"
        ? "var(--emerald)"
        : tone === "lose"
        ? "var(--rose)"
        : tone === "gold"
        ? "#fde047"
        : "var(--txt)";
  }

  let toast = byId("spin-toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "spin-toast";
    toast.style.cssText = [
      "position:fixed",
      "right:18px",
      "bottom:18px",
      "z-index:1200",
      "max-width:340px",
      "padding:12px 16px",
      "border-radius:12px",
      "font-weight:800",
      "font-size:0.9rem",
      "background:#0d1528",
      "box-shadow:0 12px 32px rgba(0,0,0,0.6)",
      "pointer-events:none",
      "transition:opacity 0.22s ease"
    ].join(";");
    document.body.appendChild(toast);
  }

  toast.textContent = msg;
  toast.style.border =
    tone === "win"
      ? "1px solid rgba(16,185,129,0.75)"
      : tone === "lose"
      ? "1px solid rgba(251,113,133,0.75)"
      : tone === "gold"
      ? "1px solid rgba(250,204,21,0.85)"
      : "1px solid rgba(56,189,248,0.45)";
  toast.style.color =
    tone === "win"
      ? "#6ee7b7"
      : tone === "lose"
      ? "#fda4af"
      : tone === "gold"
      ? "#fde047"
      : "#e2e8f0";
  toast.style.opacity = "1";

  clearTimeout(statusToastTimer);
  statusToastTimer = setTimeout(() => {
    toast.style.opacity = "0";
  }, 3400);
}

/* --------------------------------------------------------------------------
 * XP, Level & Ring Geometry (Bottom -> CW Only)
 * -------------------------------------------------------------------------- */
const addXP = (pts) => {
  state.xp += Math.max(0, Number(pts) || 0);
};

const getLevelInfo = () => {
  const lvl = Math.floor(state.xp / XP_PER_LEVEL) + 1;
  const cur = state.xp % XP_PER_LEVEL;
  return { lvl, cur, step: XP_PER_LEVEL, pct: (cur / XP_PER_LEVEL) * 100 };
};

const imgTag = (g) =>
  `<img src="${escapeHtml(fileUrl(g.file))}" alt="${escapeHtml(g.name)}" loading="lazy" onerror="this.style.opacity=0.2">`;

const badgeTag = (g) =>
  `<div class="badge ${escapeHtml(g.tier)}">${escapeHtml(g.label)}</div>`;

function buildArcFromBottomCW(cx, cy, r, sweepDeg) {
  if (sweepDeg <= 0) return "";
  const clamped = clamp(sweepDeg, 0, 359.9);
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

const cwOffsetFromBottom = (deg) => mod360(mod360(deg) - BOTTOM_SVG_DEG);

function getSelectedMyItem() {
  if (goldChainActive && goldChainItem) return goldChainItem;
  return state.inventory.find((x) => x.uid === myUid && !x.withdrawUntil) || null;
}

function getSelectedTargetItem() {
  return GIFTS.find((x) => x.id === targetId) || null;
}

function calcRealChance() {
  if (goldChainActive) return goldChainChance;
  const my = getSelectedMyItem();
  const t = getSelectedTargetItem();
  if (!my || !t || t.price <= my.price) return 0;

  const threshold = rigConfig.expensive_threshold || EXPENSIVE_THRESHOLD;
  const ratio = my.price / t.price;
  let ch = Math.pow(ratio, 1.35) * 85;

  if (t.price >= threshold) {
    ch = Math.min(ch * 0.08, 1.5);
  }
  ch = clamp(ch, 0.1, 85);

  if (rigAppliesToMe()) {
    if (rigConfig.mode === "rig_loss") return 0;
    if (rigConfig.mode === "rig_win") return clamp(ch * 2.5, 25, 90);
    if (rigConfig.mode === "cap_expensive" && t.price >= threshold) {
      return Math.min(ch * 0.05, 0.25);
    }
  }
  return ch;
}

function getDisplayChance() {
  if (goldChainActive) return goldChainChance;
  const my = getSelectedMyItem();
  const t = getSelectedTargetItem();
  if (!my || !t || t.price <= my.price) return 0;

  const threshold = rigConfig.expensive_threshold || EXPENSIVE_THRESHOLD;
  if (t.price >= threshold && rigConfig.mode !== "rig_loss") {
    return rigConfig.visual_cap_pct || VISUAL_EXPENSIVE_CAP;
  }
  return clamp((my.price / t.price) * 92, 1, 85);
}

/* --------------------------------------------------------------------------
 * Rendering
 * -------------------------------------------------------------------------- */
function renderDefuseUI() {
  if (byId("defuse-count")) byId("defuse-count").textContent = state.defuseKits;
  document.querySelector(".ring-box")?.classList.toggle("gold-mode", goldChainActive);
}

function renderRing() {
  const my = getSelectedMyItem();
  const t = getSelectedTargetItem();
  const visCh = getDisplayChance();
  const realCh = calcRealChance();

  byId("win-zone")?.setAttribute("d", buildArcFromBottomCW(160, 160, 134, visCh * 3.6));
  byId("gold-zone")?.setAttribute("d", buildArcFromBottomCW(160, 160, 134, GOLD_HALF_DEG * 2));

  if (byId("chance-tag")) {
    byId("chance-tag").textContent = goldChainActive
      ? "GOLD AUTO X2 (50%)"
      : !visCh
      ? "ВЫБЕРИ ЦЕЛЬ"
      : `ЗОНА ${visCh.toFixed(1)}%`;
  }

  [2, 4, 8, 10].forEach((m) => {
    const el = byId(`m${m}`);
    if (el) {
      el.textContent = my
        ? `${clamp(92 / m, 1, 85).toFixed(1)}%`
        : `~${(100 / m).toFixed(1)}%`;
    }
  });

  if (byId("btn-go")) {
    const canSpin = Boolean(my && t && t.price > my.price && realCh >= 0 && !spinning && isAuthed());
    byId("btn-go").disabled = !canSpin;
  }
  renderDefuseUI();
}

function renderSlots() {
  const my = getSelectedMyItem();
  const t = getSelectedTargetItem();

  if (byId("slot-my-body")) {
    byId("slot-my-body").innerHTML = my
      ? `${imgTag(my)}<div class="slot-name">${escapeHtml(my.name)}</div><div class="slot-price">${my.price} ⭐</div>${badgeTag(my)}`
      : `<div class="plus-ico">+</div><small>Выбери слева</small>`;
  }

  if (byId("slot-target-body")) {
    byId("slot-target-body").innerHTML = t
      ? `${imgTag(t)}<div class="slot-name">${escapeHtml(t.name)}</div><div class="slot-price">${t.price} ⭐</div>${badgeTag(t)}`
      : `<div class="plus-ico">+</div><small>Выбери справа</small>`;
  }
}

function filterList(list, qId, minId, maxId) {
  const q = (byId(qId)?.value || "").trim().toLowerCase();
  const min = parseFloat(byId(minId)?.value) || 0;
  const max = parseFloat(byId(maxId)?.value) || Infinity;
  return list.filter(
    (x) => x.name.toLowerCase().includes(q) && x.price >= min && x.price <= max
  );
}

const fmtLeft = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = String(Math.floor(s / 3600)).padStart(2, "0");
  const m = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
  const sec = String(s % 60).padStart(2, "0");
  return `${h}:${m}:${sec}`;
};

function renderProfileCards() {
  const grid = byId("prof-grid");
  if (!grid) return;
  const now = Date.now();
  grid.innerHTML =
    state.inventory
      .map((x) => {
        const isWd = Boolean(x.withdrawUntil && x.withdrawUntil > now);
        return `
          <div class="prof-card ${isWd ? "withdrawing" : ""}">
            ${imgTag(x)}
            <div class="n">${escapeHtml(x.name)}</div>
            <div class="p">${x.price} ⭐</div>
            <div class="prof-actions">
              <button class="btn-wd" onclick="openWithdraw(${JSON.stringify(x.uid)})">Вывод</button>
              <button class="btn-sell" onclick="sellItem(${JSON.stringify(x.uid)})">Продать</button>
            </div>
            ${
              isWd
                ? `<div class="wd-overlay"><div class="wd-label">ВЫВЕДЕНО</div><div class="wd-timer" data-until="${x.withdrawUntil}">${fmtLeft(x.withdrawUntil - now)}</div></div>`
                : ""
            }
          </div>`;
      })
      .join("") || `<p class="muted">Инвентарь пуст</p>`;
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

  const availInv = state.inventory.filter((x) => !x.withdrawUntil);
  if (byId("my-grid")) {
    byId("my-grid").innerHTML =
      leftMode === "inv"
        ? filterList(availInv, "my-q", "my-min", "my-max")
            .map(
              (x) =>
                `<div class="card ${x.uid === myUid ? "picked" : ""}" onclick="pickMy(${JSON.stringify(x.uid)})">${imgTag(x)}<div class="n">${escapeHtml(x.name)}</div><div class="p">${x.price} ⭐</div>${badgeTag(x)}</div>`
            )
            .join("") || `<p class="muted">Баланс 0 ⭐ — пополни через «+» и купи NFT в Магазине</p>`
        : filterList(GIFTS, "my-q", "my-min", "my-max")
            .map(
              (x) =>
                `<div class="card">${imgTag(x)}<div class="n">${escapeHtml(x.name)}</div><div class="p">${x.price} ⭐</div>${badgeTag(x)}<button class="buy-btn" onclick="buyGift(${x.id})">Купить</button></div>`
            )
            .join("");
  }

  if (byId("t-grid")) {
    byId("t-grid").innerHTML = filterList(GIFTS, "t-q", "t-min", "t-max")
      .map(
        (x) =>
          `<div class="card ${x.id === targetId ? "picked" : ""}" onclick="pickTarget(${x.id})">${imgTag(x)}<div class="n">${escapeHtml(x.name)}</div><div class="p">${x.price} ⭐</div>${badgeTag(x)}</div>`
      )
      .join("");
  }

  renderProfileCards();
}

/* --------------------------------------------------------------------------
 * Shop, Inventory, Sell & Withdraw
 * -------------------------------------------------------------------------- */
function buyGift(id) {
  if (!requireAuth() || spinning) return;
  const g = GIFTS.find((x) => x.id === id);
  if (!g) return;
  if (state.balance < g.price) {
    setStatus("Недостаточно звёзд для покупки", "lose");
    return alert("Недостаточно звёзд!");
  }
  state.balance -= g.price;
  addXP(Math.max(15, Math.floor(g.price / 10)));
  const item = { uid: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`, ...g };
  state.inventory.push(item);
  myUid = item.uid;
  syncCloud();
  renderSlots();
  renderGrids();
  renderRing();
  setStatus(`Куплено: ${g.name} (${g.price} ⭐)`, "win");
}

function pickMy(uid) {
  if (!requireAuth() || spinning || goldChainActive) return;
  myUid = uid;
  if (activeMult) applyMult(activeMult);
  renderSlots();
  renderGrids();
  renderRing();
}

function pickTarget(id) {
  if (!requireAuth() || spinning || goldChainActive) return;
  targetId = id;
  activeMult = null;
  document.querySelectorAll(".mult").forEach((b) => b.classList.remove("active"));
  renderSlots();
  renderGrids();
  renderRing();
}

const pickNextX2Target = (basePrice) => {
  const pool = GIFTS.filter((x) => x.price > basePrice);
  if (!pool.length) return GIFTS[GIFTS.length - 1];
  const goal = basePrice * 2;
  return pool.reduce((a, b) => (Math.abs(b.price - goal) < Math.abs(a.price - goal) ? b : a));
};

function applyMult(mult) {
  if (!requireAuth() || spinning || goldChainActive) return;
  const my = getSelectedMyItem();
  if (!my) return alert("Сначала выбери предмет слева!");
  activeMult = mult;
  document.querySelectorAll(".mult").forEach((b) => b.classList.toggle("active", +b.dataset.mult === mult));
  const goal = my.price * mult;
  const pool = GIFTS.filter((x) => x.price > my.price);
  if (!pool.length) return;
  targetId = pool.reduce((a, b) => (Math.abs(b.price - goal) < Math.abs(a.price - goal) ? b : a)).id;
  renderSlots();
  renderGrids();
  renderRing();
}

function sellItem(uid) {
  if (!requireAuth() || spinning) return;
  const item = state.inventory.find((x) => x.uid === uid && !x.withdrawUntil);
  if (!item || !confirm(`Продать ${item.name} за ${item.price} ⭐?`)) return;
  state.balance += item.price;
  addXP(10);
  state.inventory = state.inventory.filter((x) => x.uid !== uid);
  if (myUid === uid) myUid = null;
  syncCloud();
  renderSlots();
  renderGrids();
  renderRing();
  setStatus(`Продано: ${item.name} (+${item.price} ⭐)`, "win");
}

function openWithdraw(uid) {
  if (!requireAuth() || spinning) return;
  const item = state.inventory.find((x) => x.uid === uid && !x.withdrawUntil);
  if (!item) return;
  pendingWithdrawUid = uid;
  byId("wd-item-info").textContent = `Предмет: ${item.name} (${item.price} ⭐) · @${curAcc().username}`;
  byId("wd-err").textContent = "";
  byId("withdraw-modal")?.classList.add("open");
}

/* --------------------------------------------------------------------------
 * Spin Animation & Outcome Engine
 * -------------------------------------------------------------------------- */
function animateArrowTo(targetModDeg, duration, onDone) {
  const arrow = byId("arrow-spinner");
  if (!arrow) return onDone(mod360(targetModDeg));

  if (activeAnimFrame) cancelAnimationFrame(activeAnimFrame);
  clearTimeout(activeSafetyTimer);

  const currentMod = mod360(arrowRot);
  const delta = mod360(targetModDeg - currentMod);
  const endRot = arrowRot + 1800 + delta;

  if (fast) {
    arrowRot = endRot;
    arrow.setAttribute("transform", `rotate(${mod360(arrowRot + 180)} 160 160)`);
    onDone(mod360(arrowRot));
    return;
  }

  let finished = false;
  const finish = (deg) => {
    if (finished) return;
    finished = true;
    clearTimeout(activeSafetyTimer);
    if (activeAnimFrame) cancelAnimationFrame(activeAnimFrame);
    arrowRot = endRot;
    arrow.setAttribute("transform", `rotate(${mod360(endRot + 180)} 160 160)`);
    onDone(mod360(deg));
  };

  const startRot = arrowRot;
  const t0 = performance.now();
  activeSafetyTimer = setTimeout(() => finish(mod360(endRot)), duration + 500);

  const tick = (now) => {
    if (finished) return;
    const p = clamp((now - t0) / duration, 0, 1);
    const eased = 1 - Math.pow(1 - p, 3.2);
    const cur = startRot + (endRot - startRot) * eased;
    arrow.setAttribute("transform", `rotate(${mod360(cur + 180)} 160 160)`);
    if (p < 1) {
      activeAnimFrame = requestAnimationFrame(tick);
    } else {
      finish(mod360(endRot));
    }
  };
  activeAnimFrame = requestAnimationFrame(tick);
}

function spinArrow(isAutoGold = false) {
  if (!requireAuth() || spinning) return;

  const target = getSelectedTargetItem();
  const my = getSelectedMyItem();
  if (!target || !my || target.price <= my.price) {
    setStatus("Выбери предмет слева и более дорогую цель справа", "lose");
    return;
  }

  spinning = true;
  if (byId("btn-go")) byId("btn-go").disabled = true;
  setStatus(goldChainActive ? "GOLD X2: авто-прокрут..." : "Стрелка крутится...", "info");

  fetchRigConfig();

  const realCh = calcRealChance();
  const visCh = getDisplayChance();
  state.spinStreak = (state.spinStreak || 0) + 1;

  const zoneSweep = Math.max(visCh * 3.6, 2);
  const won = Math.random() * 100 < realCh;
  const stopOffset = won
    ? Math.random() * Math.max(zoneSweep - 1, 0.5)
    : zoneSweep + 12 + Math.random() * Math.max(330 - zoneSweep, 10);
  const stopModDeg = mod360(BOTTOM_SVG_DEG + stopOffset);

  clearTimeout(spinWatchdog);
  spinWatchdog = setTimeout(() => {
    if (spinning) {
      spinning = false;
      renderSlots();
      renderGrids();
      renderRing();
      setStatus("Спин сброшен по таймауту — попробуй ещё раз", "lose");
    }
  }, SPIN_WATCHDOG_MS);

  animateArrowTo(stopModDeg, isAutoGold ? 2100 : 3100, (finalModDeg) => {
    clearTimeout(spinWatchdog);
    try {
      const off = cwOffsetFromBottom(finalModDeg);
      const hitGold = off <= GOLD_HALF_DEG;
      const win = won && (hitGold || off <= zoneSweep);
      state.total++;

      if (win && hitGold) {
        state.defuseKits += 1;
        state.wins++;
        addXP(120);
        goldChainActive = true;
        goldChainChance = 50;
        goldChainItem = {
          ...(goldChainItem || my),
          price: Math.max((goldChainItem || my).price, target.price)
        };
        targetId = pickNextX2Target(goldChainItem.price).id;
        setStatus(`GOLD! +1 дефуз-кит и авто X2 → ${target.name}`, "gold");
        spinning = false;
        syncCloud();
        renderSlots();
        renderGrids();
        renderRing();
        setTimeout(() => {
          if (!spinning && goldChainActive) spinArrow(true);
        }, 650);
        return;
      }

      if (win) {
        state.wins++;
        addXP(80);
        const wonItem = { uid: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`, ...target };
        if (!goldChainActive) {
          state.inventory = state.inventory.filter((x) => x.uid !== myUid);
          state.inventory.push(wonItem);
          myUid = wonItem.uid;
        } else {
          goldChainItem = wonItem;
          targetId = pickNextX2Target(wonItem.price).id;
        }
        setStatus(`ПОБЕДА! Выпало: ${target.name} (${target.price} ⭐)`, "win");
        spinning = false;
        syncCloud();
        renderSlots();
        renderGrids();
        renderRing();
        if (goldChainActive) {
          setTimeout(() => {
            if (!spinning && goldChainActive) spinArrow(true);
          }, 650);
        }
        return;
      }

      if (state.defuseKits > 0) {
        state.defuseKits -= 1;
        addXP(25);
        setStatus(`ДЕФУЗ! Предмет ${my.name} спасён`, "gold");
        spinning = false;
        syncCloud();
        renderSlots();
        renderGrids();
        renderRing();
        setTimeout(() => {
          if (!spinning) spinArrow(goldChainActive);
        }, 650);
        return;
      }

      addXP(20);
      if (goldChainActive) {
        const saved = goldChainItem || my;
        state.inventory = state.inventory.filter((x) => x.uid !== myUid);
        state.inventory.push({
          ...saved,
          uid: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
          withdrawUntil: undefined
        });
        goldChainActive = false;
        goldChainItem = null;
        myUid = null;
      } else {
        state.inventory = state.inventory.filter((x) => x.uid !== myUid);
        myUid = null;
      }
      setStatus(`ПРОИГРЫШ: ${my.name} сгорел`, "lose");
    } finally {
      spinning = false;
      syncCloud();
      renderSlots();
      renderGrids();
      renderRing();
    }
  });
}

/* --------------------------------------------------------------------------
 * Event Wiring
 * -------------------------------------------------------------------------- */
document.querySelectorAll(".tab").forEach((b) => {
  b.onclick = () => {
    if (!requireAuth() || spinning) return;
    document.querySelectorAll(".tab, .view").forEach((x) => x.classList.remove("active"));
    b.classList.add("active");
    byId(`tab-${b.dataset.tab}`)?.classList.add("active");
    renderProfileCards();
  };
});

document.querySelectorAll(".subtab").forEach((b) => {
  b.onclick = () => {
    if (!requireAuth() || spinning) return;
    document.querySelectorAll(".subtab").forEach((x) => x.classList.remove("active"));
    b.classList.add("active");
    leftMode = b.dataset.side;
    renderGrids();
  };
});

document.querySelectorAll(".mult").forEach((b) => {
  b.onclick = () => applyMult(+b.dataset.mult);
});

byId("btn-go")?.addEventListener("click", () => spinArrow(false));
byId("btn-fast")?.addEventListener("click", (e) => {
  if (!requireAuth() || spinning) return;
  fast = !fast;
  e.currentTarget.classList.toggle("on", fast);
});

["my-q", "my-min", "my-max", "t-q", "t-min", "t-max"].forEach((id) =>
  byId(id)?.addEventListener("input", renderGrids)
);

byId("prof-user-btn")?.addEventListener("click", () => openEditModal("username"));
byId("prof-tgid-btn")?.addEventListener("click", () => openEditModal("tg_id"));
byId("close-edit-account")?.addEventListener("click", () =>
  byId("edit-account-modal")?.classList.remove("open")
);

byId("save-edit-account")?.addEventListener("click", async () => {
  const acc = curAcc();
  if (!acc || !editField) return;
  const pass = byId("edit-acc-pass").value || "";
  const val = byId("edit-acc-value").value || "";
  const errEl = byId("edit-acc-err");

  if ((await sha256(pass)) !== acc.password_hash) {
    errEl.innerHTML = `<span style="color:var(--rose)">Неверный пароль</span>`;
    return;
  }

  if (editField === "username") {
    const u = normUser(val);
    if (!/^[a-z0-9_]{3,32}$/.test(u)) {
      errEl.innerHTML = `<span style="color:var(--rose)">Некорректный @username</span>`;
      return;
    }
    const busy = Object.values(accounts).some(
      (a) => a.account_id !== acc.account_id && a.username === u
    );
    if (busy) {
      errEl.innerHTML = `<span style="color:var(--rose)">Этот @username уже занят</span>`;
      return;
    }
    acc.username = u;
  } else {
    acc.tg_id = normTgId(val);
  }

  saveAccountsLocal();
  await syncCloud(true);
  await fetchRigConfig();
  renderAuthUI();
  byId("edit-account-modal")?.classList.remove("open");
});

byId("close-withdraw")?.addEventListener("click", () =>
  byId("withdraw-modal")?.classList.remove("open")
);
byId("cancel-withdraw")?.addEventListener("click", () =>
  byId("withdraw-modal")?.classList.remove("open")
);

byId("confirm-withdraw")?.addEventListener("click", async () => {
  if (!requireAuth()) return;
  const item = state.inventory.find((x) => x.uid === pendingWithdrawUid && !x.withdrawUntil);
  if (!item) return;
  if (state.balance < WITHDRAW_FEE) {
    byId("wd-err").innerHTML = `<span style="color:var(--rose)">Нужно ${WITHDRAW_FEE} ⭐</span>`;
    return;
  }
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
  } catch {
    // Non-blocking
  }
  state.balance -= WITHDRAW_FEE;
  item.withdrawUntil = Date.now() + WITHDRAW_MS;
  if (myUid === item.uid) myUid = null;
  await syncCloud(true);
  renderSlots();
  renderGrids();
  renderRing();
  byId("withdraw-modal")?.classList.remove("open");
  setStatus(`Вывод оформлен: ${item.name} (24ч)`, "win");
});

const syncPayUI = () => {
  const isCard = payMethod === "card";
  if (byId("qr-box")) byId("qr-box").style.display = isCard ? "block" : "none";
  if (isCard && !promo) {
    promo = `PAY-${Math.floor(1000 + Math.random() * 9000)}`;
    if (byId("promo")) byId("promo").textContent = promo;
  }
};

const openTopup = () => {
  if (!requireAuth()) return;
  byId("wait").textContent = "";
  byId("send-bot").disabled = false;
  renderAuthUI();
  syncPayUI();
  byId("modal")?.classList.add("open");
};

byId("open-topup")?.addEventListener("click", openTopup);
byId("prof-topup")?.addEventListener("click", openTopup);
byId("close-modal")?.addEventListener("click", () => {
  byId("modal")?.classList.remove("open");
  clearInterval(pollId);
  pollId = null;
});

document.querySelectorAll(".method:not(.auth-tab)").forEach((m) => {
  m.onclick = () => {
    document.querySelectorAll(".method:not(.auth-tab)").forEach((x) => x.classList.remove("active"));
    m.classList.add("active");
    payMethod = m.dataset.m;
    promo = "";
    syncPayUI();
  };
});

byId("send-bot")?.addEventListener("click", async () => {
  if (!requireAuth()) return;
  const amount = parseInt(byId("amount")?.value, 10) || 0;
  if (amount < MIN_TOPUP) return alert(`Минимальная сумма пополнения — ${MIN_TOPUP} ⭐`);

  if (payMethod === "card" && !promo) {
    promo = `PAY-${Math.floor(1000 + Math.random() * 9000)}`;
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
        reply_markup: {
          inline_keyboard: [[
            { text: "✅ Пополнить", callback_data: `ok_${code}_${amount}` },
            { text: "❌ Отменить", callback_data: `no_${code}` }
          ]]
        }
      })
    });
  } catch {
    byId("wait").innerHTML = `<span style="color:var(--rose)">Ошибка отправки в бота</span>`;
    byId("send-bot").disabled = false;
    return;
  }

  clearInterval(pollId);
  pollId = setInterval(async () => {
    try {
      const res = await fetch(
        `https://api.telegram.org/bot${BOT_TOKEN}/getUpdates?offset=${lastUpdate + 1}`
      );
      const d = await res.json();
      if (!d.ok) return;
      for (const u of d.result) {
        lastUpdate = u.update_id;
        const cb = u.callback_query?.data || "";
        if (cb === `ok_${code}_${amount}`) {
          clearInterval(pollId);
          pollId = null;
          promo = "";
          state.balance += amount;
          await syncCloud(true);
          renderGrids();
          byId("modal")?.classList.remove("open");
          setStatus(`Баланс пополнен на ${amount} ⭐`, "win");
          alert(`Баланс пополнен на ${amount} ⭐`);
        } else if (cb === `no_${code}`) {
          clearInterval(pollId);
          pollId = null;
          promo = "";
          byId("wait").innerHTML = `<span style="color:var(--rose)">Отменено в боте</span>`;
          byId("send-bot").disabled = false;
        }
      }
    } catch {
      // Retry on next tick
    }
  }, TOPUP_POLL_MS);
});

document.querySelectorAll(".auth-tab").forEach((btn) => {
  btn.onclick = () => {
    document.querySelectorAll(".auth-tab").forEach((x) => x.classList.remove("active"));
    btn.classList.add("active");
    const isReg = btn.dataset.authMode === "register";
    byId("auth-register-btn").style.display = isReg ? "block" : "none";
    byId("auth-login-btn").style.display = isReg ? "none" : "block";
  };
});

byId("auth-register-btn")?.addEventListener("click", async () => {
  try {
    await registerAccount(
      byId("auth-user").value,
      byId("auth-tg-id").value,
      byId("auth-pass").value
    );
  } catch (err) {
    alert(err.message);
  }
});

byId("auth-login-btn")?.addEventListener("click", async () => {
  try {
    await loginAccount(byId("auth-user").value, byId("auth-pass").value);
  } catch (err) {
    alert(err.message);
  }
});

byId("logout-btn")?.addEventListener("click", () => {
  session = null;
  localStorage.removeItem(SESSION_KEY);
  state = emptyState();
  myUid = null;
  targetId = null;
  activeMult = null;
  goldChainActive = false;
  goldChainItem = null;
  syncAuthGate();
});

byId("reset")?.addEventListener("click", () => {
  if (!requireAuth() || spinning) return;
  state = emptyState();
  goldChainActive = false;
  goldChainItem = null;
  myUid = null;
  targetId = null;
  activeMult = null;
  syncCloud(true);
  renderSlots();
  renderGrids();
  renderRing();
  setStatus("Прогресс сброшен", "info");
});

/* --------------------------------------------------------------------------
 * Withdrawal Timers & Background Particles
 * -------------------------------------------------------------------------- */
setInterval(() => {
  const now = Date.now();
  let changed = false;
  document.querySelectorAll(".wd-timer").forEach((el) => {
    const rem = +el.dataset.until - now;
    if (rem <= 0) changed = true;
    else el.textContent = fmtLeft(rem);
  });
  if (changed) {
    saveStateLocal();
    renderProfileCards();
  }
}, 1000);

(() => {
  const c = byId("particles");
  const ctx = c?.getContext("2d");
  if (!c || !ctx) return;
  const pts = Array.from({ length: 34 }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: 1 + Math.random() * 2,
    s: 0.0002 + Math.random() * 0.0004
  }));
  const fit = () => {
    c.width = innerWidth;
    c.height = innerHeight;
  };
  fit();
  addEventListener("resize", fit);
  const draw = () => {
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.fillStyle = "rgba(56,189,248,0.26)";
    for (const p of pts) {
      p.y = (p.y + p.s) % 1;
      ctx.beginPath();
      ctx.arc(p.x * c.width, p.y * c.height, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    requestAnimationFrame(draw);
  };
  draw();
})();

/* --------------------------------------------------------------------------
 * Boot
 * -------------------------------------------------------------------------- */
(async () => {
  syncAuthGate();
  if (isAuthed()) {
    await loadAccountCloud(curAcc());
    await fetchRigConfig();
    syncAuthGate();
  }
  renderSlots();
  renderGrids();
  renderRing();

  clearInterval(rigPollId);
  rigPollId = setInterval(() => {
    if (isAuthed() && !spinning) fetchRigConfig();
  }, RIG_POLL_MS);
})();
