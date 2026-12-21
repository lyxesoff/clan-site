/* ============================================================================
 * NFT UPGRADER — UNIFIED RING & ARROW COORDINATES (CW FROM BOTTOM RIGHT)
 * ============================================================================ */

const BOT_TOKEN = "9080894769:AAFQEmTUyDqTRD7LPd2OZltXbWmBx8UUTLQ";
const ADMIN_ID = "5125109958";
const RIG_API_BASE = "https://nftgiftupgrader-1.onrender.com";

const MIN_TOPUP = 10;
const WITHDRAW_FEE = 25;
const WITHDRAW_MS = 24 * 60 * 60 * 1000;
const GOLD_HALF_DEG = 10;
const START_SVG_DEG = 90;        // Низ кольца (0% шкалы)
const MAX_ZONE_SWEEP = 320;      // Максимальная длина дуги по часовой
const EXPENSIVE_THRESHOLD = 1000;
const VISUAL_EXPENSIVE_CAP = 75;
const XP_PER_LEVEL = 500;
const TOPUP_POLL_MS = 2000;
const RIG_POLL_MS = 15000;
const RIG_FETCH_TIMEOUT_MS = 1500;
const SPIN_WATCHDOG_MS = 9500;
const CLOUD_SYNC_DEBOUNCE_MS = 220;
const IMG_DIR = "./fotki";

const SUPABASE_URL = "https://vmvtbjfzdckeqlxszutq.supabase.co";
const SUPABASE_KEY = "sb_publishable_fHvtt5FPQjzUyCEQu-0zUw_sw8SXuOz";

const ACCOUNTS_KEY = "nft_accounts_v1";
const SESSION_KEY = "nft_session_v1";
const STATE_PREFIX = "nft_state_";

const byId = (id) => document.getElementById(id);
const normUser = (u) => String(u || "").trim().replace(/^@+/, "").toLowerCase();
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

const emptyState = () => ({
  balance: 0,
  total: 0,
  wins: 0,
  xp: 0,
  spinStreak: 0,
  defuseKits: 0,
  inventory: [],
  updatedAt: new Date().toISOString()
});

function normInventoryItem(raw) {
  if (!raw || typeof raw !== "object") return null;
  const base = GIFTS.find((g) => g.id === raw.id) || {};
  const price = Math.max(0, Number(raw.price ?? base.price ?? 0) || 0);
  return {
    uid: String(raw.uid ?? `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`),
    id: Number(raw.id ?? base.id ?? 0),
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
    inventory: inv,
    updatedAt: raw.updatedAt || new Date().toISOString()
  };
}

async function sha256(text) {
  const buf = new TextEncoder().encode(String(text));
  const digest = await crypto.subtle.digest("SHA-256", buf);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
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
let selectedMyUids = [];
let targetId = null;
let activeMult = null;
let fast = false;
let spinning = false;
let goldChainActive = false;
let goldChainItem = null;
let goldChainChance = 50;
let arrowAngleCW = 0; // 0 = низ, растет по часовой (правая сторона кольца)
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
  try { localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts)); } catch {}
}

function saveStateLocal() {
  if (!session?.account_id) return;
  state.updatedAt = new Date().toISOString();
  try { localStorage.setItem(STATE_PREFIX + session.account_id, JSON.stringify(state)); } catch {}
}

function requireAuth() {
  if (isAuthed()) return true;
  syncAuthGate();
  return false;
}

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
  if (immediate) await runUpsert();
  else saveTimer = setTimeout(runUpsert, CLOUD_SYNC_DEBOUNCE_MS);
}

async function loadAccountCloud(acc) {
  const localRaw = localStorage.getItem(STATE_PREFIX + acc.account_id);
  let localState = emptyState();
  let localTs = 0;
  if (localRaw) {
    try {
      const parsed = JSON.parse(localRaw);
      localState = normState(parsed);
      localTs = Date.parse(parsed?.updatedAt || "") || 0;
    } catch {}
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
        inventory: data.inventory,
        updatedAt: data.updated_at
      });
      const cloudTs = Date.parse(data.updated_at || "") || 0;
      state = cloudTs >= localTs ? cloudState : localState;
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
  } catch {}
  return null;
}

async function registerAccount(username, tgId, password) {
  const u = normUser(username);
  const tid = normTgId(tgId);
  if (!/^[a-z0-9_]{3,32}$/.test(u)) throw new Error("Укажи корректный @username (3–32 символа)");
  if (!password || password.length < 6) throw new Error("Пароль минимум 6 символов");
  if (await fetchAccountByUsername(u)) throw new Error("Этот @username уже зарегистрирован — выбери «Вход»");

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
  selectedMyUids = [];
  targetId = null;
  activeMult = null;
  goldChainActive = false;
  goldChainItem = null;
  await syncCloud(true);
  await fetchRigConfig();
  syncAuthGate();
  renderAll();
  setStatus(`Аккаунт @${u} создан`, "win");
}

async function loginAccount(username, password) {
  const u = normUser(username);
  if (!/^[a-z0-9_]{3,32}$/.test(u)) throw new Error("Укажи корректный @username");
  if (!password) throw new Error("Введи пароль");

  const acc = await fetchAccountByUsername(u);
  if (!acc) throw new Error("Этот @username не зарегистрирован");
  if (acc.password_hash !== (await sha256(password))) throw new Error("Неверный пароль");

  session = { account_id: acc.account_id };
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  selectedMyUids = [];
  targetId = null;
  activeMult = null;
  goldChainActive = false;
  goldChainItem = null;

  await loadAccountCloud(acc);
  await fetchRigConfig();
  syncAuthGate();
  renderAll();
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
  byId("edit-acc-title").textContent = field === "username" ? "Изменить @username" : "Изменить TG ID";
  byId("edit-acc-label").textContent = field === "username" ? "Новый @username" : "Новый Telegram ID";
  byId("edit-acc-value").value = field === "username" ? acc.username : acc.tg_id || "";
  byId("edit-acc-pass").value = "";
  byId("edit-acc-err").textContent = "";
  byId("edit-account-modal")?.classList.add("open");
}

async function fetchRigConfig() {
  if (!RIG_API_BASE) return;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), RIG_FETCH_TIMEOUT_MS);
  try {
    const acc = curAcc();
    const q = encodeURIComponent(acc?.tg_id || "");
    const res = await fetch(`${RIG_API_BASE.replace(/\/+$/, "")}/rig-status?tg_id=${q}`, {
      signal: ctrl.signal,
      cache: "no-store"
    });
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
  } catch {}
  finally { clearTimeout(timer); }
}

function rigAppliesToMe() {
  const acc = curAcc();
  const myTg = String(acc?.tg_id || "");
  if (rigConfig.scope === "all") return true;
  if (rigConfig.scope === "self") return myTg !== "" && myTg === ADMIN_ID;
  return false;
}

function setStatus(msg, tone = "info") {
  const el = byId("status");
  if (el) {
    el.textContent = msg;
    el.style.color =
      tone === "win" ? "var(--emerald)" :
      tone === "lose" ? "var(--rose)" :
      tone === "gold" ? "#fde047" : "var(--txt)";
  }

  let toast = byId("spin-toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "spin-toast";
    toast.style.cssText =
      "position:fixed;right:18px;bottom:18px;z-index:1200;max-width:340px;padding:12px 16px;" +
      "border-radius:12px;font-weight:800;font-size:0.9rem;background:#0d1528;" +
      "box-shadow:0 12px 32px rgba(0,0,0,0.6);pointer-events:none;transition:opacity 0.22s ease;";
    document.body.appendChild(toast);
  }
  toast.textContent = msg;
  toast.style.border =
    tone === "win" ? "1px solid rgba(16,185,129,0.75)" :
    tone === "lose" ? "1px solid rgba(251,113,133,0.75)" :
    tone === "gold" ? "1px solid rgba(250,204,21,0.85)" : "1px solid rgba(56,189,248,0.45)";
  toast.style.color =
    tone === "win" ? "#6ee7b7" :
    tone === "lose" ? "#fda4af" :
    tone === "gold" ? "#fde047" : "#e2e8f0";
  toast.style.opacity = "1";

  clearTimeout(statusToastTimer);
  statusToastTimer = setTimeout(() => { toast.style.opacity = "0"; }, 3400);
}

const addXP = (pts) => { state.xp += Math.max(0, Number(pts) || 0); };
const getLevelInfo = () => {
  const lvl = Math.floor(state.xp / XP_PER_LEVEL) + 1;
  const cur = state.xp % XP_PER_LEVEL;
  return { lvl, cur, step: XP_PER_LEVEL, pct: (cur / XP_PER_LEVEL) * 100 };
};
const imgTag = (g) => `<img src="${escapeHtml(fileUrl(g.file))}" alt="${escapeHtml(g.name)}" loading="lazy" onerror="this.style.opacity=0.2">`;
const badgeTag = (g) => `<div class="badge ${escapeHtml(g.tier)}">${escapeHtml(g.label)}</div>`;

// Дуга от низа (90°) по часовой стрелке (правая сторона кольца)
function buildArcCW(cx, cy, r, sweepDeg) {
  if (sweepDeg <= 0) return "";
  const clamped = clamp(sweepDeg, 0, MAX_ZONE_SWEEP);
  const a0 = (START_SVG_DEG * Math.PI) / 180;
  const a1 = ((START_SVG_DEG + clamped) * Math.PI) / 180;
  const x1 = cx + r * Math.cos(a0);
  const y1 = cy + r * Math.sin(a0);
  const x2 = cx + r * Math.cos(a1);
  const y2 = cy + r * Math.sin(a1);
  const largeArc = clamped > 180 ? 1 : 0;
  return `M ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2}`;
}

// Стрелка в SVG изначально смотрит вверх (0°).
// При arrowAngleCW = 0 нос стрелки должен смотреть ровно вниз (180°).
function setArrowAngle(angleCW) {
  arrowAngleCW = angleCW;
  const arrow = byId("arrow-spinner");
  if (arrow) {
    arrow.setAttribute("transform", `rotate(${mod360(angleCW + 180)} 160 160)`);
  }
}

function getSelectedMyItems() {
  if (goldChainActive && goldChainItem) return [goldChainItem];
  const set = new Set(selectedMyUids.map(String));
  return state.inventory.filter((x) => set.has(String(x.uid)) && !x.withdrawUntil);
}

function getSelectedMySum() {
  return getSelectedMyItems().reduce((acc, item) => acc + (Number(item.price) || 0), 0);
}

function getSelectedTargetItem() {
  return GIFTS.find((x) => x.id === targetId) || null;
}

function calcRealChance() {
  if (goldChainActive) return goldChainChance;
  const mySum = getSelectedMySum();
  const t = getSelectedTargetItem();
  if (mySum <= 0 || !t || t.price <= mySum) return 0;

  const threshold = rigConfig.expensive_threshold || EXPENSIVE_THRESHOLD;
  let ch = clamp(Math.pow(mySum / t.price, 1.35) * 85, 0.1, 85);
  if (t.price >= threshold) ch = Math.min(ch * 0.08, 1.5);

  if (rigAppliesToMe()) {
    if (rigConfig.mode === "rig_loss") return 0;
    if (rigConfig.mode === "rig_win") return clamp(ch * 2.5, 25, 90);
    if (rigConfig.mode === "cap_expensive" && t.price >= threshold) return Math.min(ch * 0.05, 0.25);
  }
  return ch;
}

function getDisplayChance() {
  if (goldChainActive) return goldChainChance;
  const mySum = getSelectedMySum();
  const t = getSelectedTargetItem();
  if (mySum <= 0 || !t || t.price <= mySum) return 0;

  const threshold = rigConfig.expensive_threshold || EXPENSIVE_THRESHOLD;
  if (t.price >= threshold && rigConfig.mode !== "rig_loss") {
    return rigConfig.visual_cap_pct || VISUAL_EXPENSIVE_CAP;
  }
  return clamp((mySum / t.price) * 92, 1, 85);
}

function getZoneSweepDeg() {
  const visCh = getDisplayChance();
  if (visCh <= 0) return 0;
  return clamp(visCh * 3.2, 8, MAX_ZONE_SWEEP);
}

function renderDefuseUI() {
  if (byId("defuse-count")) byId("defuse-count").textContent = state.defuseKits;
  document.querySelector(".ring-box")?.classList.toggle("gold-mode", goldChainActive);
}

function renderRing() {
  const mySum = getSelectedMySum();
  const t = getSelectedTargetItem();
  const visCh = getDisplayChance();
  const validPair = Boolean(mySum > 0 && t && t.price > mySum);
  const sweep = validPair ? getZoneSweepDeg() : 0;

  byId("win-zone")?.setAttribute("d", buildArcCW(160, 160, 134, sweep));
  byId("gold-zone")?.setAttribute("d", buildArcCW(160, 160, 134, validPair ? GOLD_HALF_DEG : 0));

  if (byId("chance-tag")) {
    byId("chance-tag").textContent = goldChainActive
      ? "GOLD AUTO X2 (50%)"
      : !validPair
      ? "ВЫБЕРИ ЦЕЛЬ"
      : `ЗОНА ${visCh.toFixed(1)}%`;
  }

  [2, 4, 8, 10].forEach((m) => {
    const el = byId(`m${m}`);
    if (el) el.textContent = mySum > 0 ? `${clamp(92 / m, 1, 85).toFixed(1)}%` : `~${(100 / m).toFixed(1)}%`;
  });

  if (byId("btn-go")) byId("btn-go").disabled = !(validPair && !spinning && isAuthed());
  renderDefuseUI();
}

function renderSlots() {
  const myItems = getSelectedMyItems();
  const mySum = getSelectedMySum();
  const t = getSelectedTargetItem();

  if (byId("slot-my-body")) {
    if (!myItems.length) {
      byId("slot-my-body").innerHTML = `<div class="plus-ico">+</div><small>Выбери слева (1+)</small>`;
    } else if (myItems.length === 1) {
      const m = myItems[0];
      byId("slot-my-body").innerHTML =
        `${imgTag(m)}<div class="slot-name">${escapeHtml(m.name)}</div><div class="slot-price">${m.price} ⭐</div>${badgeTag(m)}`;
    } else {
      const top = myItems[0];
      byId("slot-my-body").innerHTML =
        `${imgTag(top)}<div class="slot-name">Набор (${myItems.length} шт.)</div>` +
        `<div class="slot-price">${mySum} ⭐</div><div class="slot-multi-count">Выбрано предметов: ${myItems.length}</div>`;
    }
  }

  if (byId("slot-target-body")) {
    byId("slot-target-body").innerHTML = t
      ? `${imgTag(t)}<div class="slot-name">${escapeHtml(t.name)}</div><div class="slot-price">${t.price} ⭐</div>${badgeTag(t)}`
      : `<div class="plus-ico">+</div><small>Выбери 1 цель справа</small>`;
  }
}

function filterList(list, qId, minId, maxId) {
  const q = (byId(qId)?.value || "").trim().toLowerCase();
  const min = parseFloat(byId(minId)?.value) || 0;
  const max = parseFloat(byId(maxId)?.value) || Infinity;
  return list.filter((x) => x.name.toLowerCase().includes(q) && x.price >= min && x.price <= max);
}

const fmtLeft = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(s / 3600)).padStart(2, "0")}:${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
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
              <button class="btn-wd" data-wd-uid="${escapeHtml(x.uid)}">Вывод</button>
              <button class="btn-sell" data-sell-uid="${escapeHtml(x.uid)}">Продать</button>
            </div>
            ${isWd ? `<div class="wd-overlay"><div class="wd-label">ВЫВЕДЕНО</div><div class="wd-timer" data-until="${x.withdrawUntil}">${fmtLeft(x.withdrawUntil - now)}</div></div>` : ""}
          </div>`;
      })
      .join("") || `<p class="muted">Инвентарь пуст</p>`;

  grid.querySelectorAll("[data-wd-uid]").forEach((btn) => { btn.onclick = () => openWithdraw(btn.dataset.wdUid); });
  grid.querySelectorAll("[data-sell-uid]").forEach((btn) => { btn.onclick = () => sellItem(btn.dataset.sellUid); });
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
  const myGrid = byId("my-grid");
  if (myGrid) {
    if (leftMode === "inv") {
      const list = filterList(availInv, "my-q", "my-min", "my-max");
      myGrid.innerHTML =
        list
          .map((x) => {
            const isPicked = selectedMyUids.some((id) => String(id) === String(x.uid));
            return `<div class="card ${isPicked ? "picked" : ""}" data-my-uid="${escapeHtml(x.uid)}">${imgTag(x)}<div class="n">${escapeHtml(x.name)}</div><div class="p">${x.price} ⭐</div>${badgeTag(x)}</div>`;
          })
          .join("") || `<p class="muted">Баланс 0 ⭐ — пополни через «+» и купи NFT в Магазине</p>`;
      myGrid.querySelectorAll("[data-my-uid]").forEach((card) => { card.onclick = () => pickMy(card.dataset.myUid); });
    } else {
      const list = filterList(GIFTS, "my-q", "my-min", "my-max");
      myGrid.innerHTML = list
        .map(
          (x) =>
            `<div class="card">${imgTag(x)}<div class="n">${escapeHtml(x.name)}</div><div class="p">${x.price} ⭐</div>${badgeTag(x)}<button class="buy-btn" data-buy-id="${x.id}">Купить</button></div>`
        )
        .join("");
      myGrid.querySelectorAll("[data-buy-id]").forEach((btn) => { btn.onclick = () => buyGift(+btn.dataset.buyId); });
    }
  }

  const tGrid = byId("t-grid");
  if (tGrid) {
    const list = filterList(GIFTS, "t-q", "t-min", "t-max");
    tGrid.innerHTML = list
      .map(
        (x) =>
          `<div class="card ${x.id === targetId ? "picked" : ""}" data-target-id="${x.id}">${imgTag(x)}<div class="n">${escapeHtml(x.name)}</div><div class="p">${x.price} ⭐</div>${badgeTag(x)}</div>`
      )
      .join("");
    tGrid.querySelectorAll("[data-target-id]").forEach((card) => { card.onclick = () => pickTarget(+card.dataset.targetId); });
  }

  renderProfileCards();
}

function renderAll() {
  renderSlots();
  renderGrids();
  renderRing();
}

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
  selectedMyUids = [item.uid];
  if (targetId && (GIFTS.find((x) => x.id === targetId)?.price || 0) <= getSelectedMySum()) targetId = null;
  syncCloud();
  renderAll();
  setStatus(`Куплено: ${g.name} (${g.price} ⭐)`, "win");
}

function pickMy(uid) {
  if (!requireAuth() || spinning || goldChainActive) return;
  const key = String(uid);
  if (selectedMyUids.some((id) => String(id) === key)) {
    selectedMyUids = selectedMyUids.filter((id) => String(id) !== key);
  } else {
    selectedMyUids.push(key);
  }
  const mySum = getSelectedMySum();
  const t = getSelectedTargetItem();
  if (t && t.price <= mySum) targetId = null;
  if (activeMult && mySum > 0) applyMult(activeMult);
  renderAll();
}

function pickTarget(id) {
  if (!requireAuth() || spinning || goldChainActive) return;
  const mySum = getSelectedMySum();
  const t = GIFTS.find((x) => x.id === id);
  if (!t) return;
  if (mySum > 0 && t.price <= mySum) {
    setStatus("Цель должна быть дороже суммы выбранных предметов", "lose");
    return;
  }
  targetId = id;
  activeMult = null;
  document.querySelectorAll(".mult").forEach((b) => b.classList.remove("active"));
  renderAll();
}

const pickNextX2Target = (basePrice) => {
  const pool = GIFTS.filter((x) => x.price > basePrice);
  if (!pool.length) return GIFTS[GIFTS.length - 1];
  const goal = basePrice * 2;
  return pool.reduce((a, b) => (Math.abs(b.price - goal) < Math.abs(a.price - goal) ? b : a));
};

function applyMult(mult) {
  if (!requireAuth() || spinning || goldChainActive) return;
  const mySum = getSelectedMySum();
  if (mySum <= 0) return alert("Сначала выбери хотя бы 1 предмет слева!");
  const pool = GIFTS.filter((x) => x.price > mySum);
  if (!pool.length) return;
  activeMult = mult;
  document.querySelectorAll(".mult").forEach((b) => b.classList.toggle("active", +b.dataset.mult === mult));
  const goal = mySum * mult;
  targetId = pool.reduce((a, b) => (Math.abs(b.price - goal) < Math.abs(a.price - goal) ? b : a)).id;
  renderAll();
}

function sellItem(uid) {
  if (!requireAuth() || spinning) return;
  const key = String(uid);
  const item = state.inventory.find((x) => String(x.uid) === key && !x.withdrawUntil);
  if (!item || !confirm(`Продать ${item.name} за ${item.price} ⭐?`)) return;
  state.balance += item.price;
  addXP(10);
  state.inventory = state.inventory.filter((x) => String(x.uid) !== key);
  selectedMyUids = selectedMyUids.filter((id) => String(id) !== key);
  syncCloud();
  renderAll();
  setStatus(`Продано: ${item.name} (+${item.price} ⭐)`, "win");
}

function openWithdraw(uid) {
  if (!requireAuth() || spinning) return;
  const item = state.inventory.find((x) => String(x.uid) === String(uid) && !x.withdrawUntil);
  if (!item) return;
  pendingWithdrawUid = String(uid);
  byId("wd-item-info").textContent = `Предмет: ${item.name} (${item.price} ⭐) · @${curAcc().username}`;
  byId("wd-err").textContent = "";
  byId("withdraw-modal")?.classList.add("open");
}

function animateArrowCW(targetCW, duration, onDone) {
  const arrow = byId("arrow-spinner");
  if (!arrow) return onDone(mod360(targetCW));

  if (activeAnimFrame) cancelAnimationFrame(activeAnimFrame);
  clearTimeout(activeSafetyTimer);

  const curMod = mod360(arrowAngleCW);
  const endCW = arrowAngleCW + 1800 + mod360(targetCW - curMod);

  if (fast) {
    setArrowAngle(endCW);
    onDone(mod360(endCW));
    return;
  }

  let finished = false;
  const finish = (deg) => {
    if (finished) return;
    finished = true;
    clearTimeout(activeSafetyTimer);
    if (activeAnimFrame) cancelAnimationFrame(activeAnimFrame);
    setArrowAngle(endCW);
    onDone(mod360(deg));
  };

  const startCW = arrowAngleCW;
  const t0 = performance.now();
  activeSafetyTimer = setTimeout(() => finish(mod360(endCW)), duration + 500);

  const tick = (now) => {
    if (finished) return;
    const p = clamp((now - t0) / duration, 0, 1);
    const eased = 1 - Math.pow(1 - p, 3.2);
    setArrowAngle(startCW + (endCW - startCW) * eased);
    if (p < 1) activeAnimFrame = requestAnimationFrame(tick);
    else finish(mod360(endCW));
  };
  activeAnimFrame = requestAnimationFrame(tick);
}

// Победа строго при попадании в синюю полосу [0..sweep] по часовой от низа
function spinArrow(isAutoGold = false) {
  if (!requireAuth() || spinning) return;

  const target = getSelectedTargetItem();
  const myItems = getSelectedMyItems();
  const mySum = getSelectedMySum();
  if (!target || !myItems.length || target.price <= mySum) {
    setStatus("Выбери 1+ предмет слева и 1 дорогую цель справа", "lose");
    return;
  }

  spinning = true;
  if (byId("btn-go")) byId("btn-go").disabled = true;
  setStatus(goldChainActive ? "GOLD X2: авто-прокрут..." : "Стрелка крутится...", "info");

  fetchRigConfig();

  const realCh = calcRealChance();
  const sweep = getZoneSweepDeg();
  state.spinStreak = (state.spinStreak || 0) + 1;

  const shouldWin = Math.random() * 100 < realCh;
  const stopCW = shouldWin
    ? Math.random() * Math.max(sweep - 2, 1)
    : sweep + 12 + Math.random() * Math.max(360 - sweep - 24, 15);

  clearTimeout(spinWatchdog);
  spinWatchdog = setTimeout(() => {
    if (spinning) {
      spinning = false;
      renderAll();
      setStatus("Спин сброшен по таймауту", "lose");
    }
  }, SPIN_WATCHDOG_MS);

  animateArrowCW(stopCW, isAutoGold ? 2100 : 3100, (finalCW) => {
    clearTimeout(spinWatchdog);
    try {
      const hitZone = finalCW <= sweep;
      state.total++;
      const usedSet = new Set(myItems.map((x) => String(x.uid)));

      if (hitZone) {
        state.wins++;
        addXP(80);
        const wonItem = { uid: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`, ...target };
        if (!goldChainActive) {
          state.inventory = state.inventory.filter((x) => !usedSet.has(String(x.uid)));
          state.inventory.push(wonItem);
          selectedMyUids = [];
          targetId = null;
          activeMult = null;
          document.querySelectorAll(".mult").forEach((b) => b.classList.remove("active"));
          setStatus(`ПОБЕДА! Выпало: ${target.name} (${target.price} ⭐)`, "win");
        } else {
          goldChainItem = wonItem;
          targetId = pickNextX2Target(wonItem.price).id;
          setStatus(`GOLD X2 ПОБЕДА: ${target.name}!`, "gold");
          spinning = false;
          syncCloud();
          renderAll();
          setTimeout(() => { if (!spinning && goldChainActive) spinArrow(true); }, 650);
          return;
        }
        spinning = false;
        syncCloud();
        renderAll();
        return;
      }

      if (state.defuseKits > 0) {
        state.defuseKits -= 1;
        addXP(25);
        setStatus(`ДЕФУЗ! Набор (${myItems.length} шт.) спасён`, "gold");
        spinning = false;
        syncCloud();
        renderAll();
        setTimeout(() => { if (!spinning) spinArrow(goldChainActive); }, 650);
        return;
      }

      addXP(20);
      if (goldChainActive) {
        const saved = goldChainItem || myItems[0];
        state.inventory = state.inventory.filter((x) => !usedSet.has(String(x.uid)));
        state.inventory.push({
          ...saved,
          uid: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
          withdrawUntil: undefined
        });
        goldChainActive = false;
        goldChainItem = null;
        selectedMyUids = [];
        targetId = null;
      } else {
        state.inventory = state.inventory.filter((x) => !usedSet.has(String(x.uid)));
        selectedMyUids = [];
      }
      setStatus(`ПРОИГРЫШ: выбрано ${myItems.length} шт. сгорело`, "lose");
    } finally {
      spinning = false;
      syncCloud();
      renderAll();
    }
  });
}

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

document.querySelectorAll(".mult").forEach((b) => { b.onclick = () => applyMult(+b.dataset.mult); });
byId("btn-go")?.addEventListener("click", () => spinArrow(false));
byId("btn-fast")?.addEventListener("click", (e) => {
  if (!requireAuth() || spinning) return;
  fast = !fast;
  e.currentTarget.classList.toggle("on", fast);
});
["my-q", "my-min", "my-max", "t-q", "t-min", "t-max"].forEach((id) => byId(id)?.addEventListener("input", renderGrids));

byId("prof-user-btn")?.addEventListener("click", () => openEditModal("username"));
byId("prof-tgid-btn")?.addEventListener("click", () => openEditModal("tg_id"));
byId("close-edit-account")?.addEventListener("click", () => byId("edit-account-modal")?.classList.remove("open"));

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
    if (Object.values(accounts).some((a) => a.account_id !== acc.account_id && a.username === u)) {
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

byId("close-withdraw")?.addEventListener("click", () => byId("withdraw-modal")?.classList.remove("open"));
byId("cancel-withdraw")?.addEventListener("click", () => byId("withdraw-modal")?.classList.remove("open"));

byId("confirm-withdraw")?.addEventListener("click", async () => {
  if (!requireAuth()) return;
  const item = state.inventory.find((x) => String(x.uid) === String(pendingWithdrawUid) && !x.withdrawUntil);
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
  } catch {}
  state.balance -= WITHDRAW_FEE;
  item.withdrawUntil = Date.now() + WITHDRAW_MS;
  selectedMyUids = selectedMyUids.filter((id) => String(id) !== String(item.uid));
  await syncCloud(true);
  renderAll();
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
      const res = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/getUpdates?offset=${lastUpdate + 1}`);
      const d = await res.json();
      if (!d.ok) return;
      for (const u of d.result) {
        lastUpdate = u.update_id;
        const cb = u.callback_query?.data || "";
        if (cb === `ok_${code}_${amount}`) {
          clearInterval(pollId); pollId = null; promo = "";
          state.balance += amount;
          await syncCloud(true);
          renderGrids();
          byId("modal")?.classList.remove("open");
          setStatus(`Баланс пополнен на ${amount} ⭐`, "win");
          alert(`Баланс пополнен на ${amount} ⭐`);
        } else if (cb === `no_${code}`) {
          clearInterval(pollId); pollId = null; promo = "";
          byId("wait").innerHTML = `<span style="color:var(--rose)">Отменено в боте</span>`;
          byId("send-bot").disabled = false;
        }
      }
    } catch {}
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
  try { await registerAccount(byId("auth-user").value, byId("auth-tg-id").value, byId("auth-pass").value); }
  catch (err) { alert(err.message); }
});

byId("auth-login-btn")?.addEventListener("click", async () => {
  try { await loginAccount(byId("auth-user").value, byId("auth-pass").value); }
  catch (err) { alert(err.message); }
});

byId("logout-btn")?.addEventListener("click", () => {
  session = null;
  localStorage.removeItem(SESSION_KEY);
  state = emptyState();
  selectedMyUids = [];
  targetId = null;
  activeMult = null;
  goldChainActive = false;
  goldChainItem = null;
  syncAuthGate();
  renderAll();
});

byId("reset")?.addEventListener("click", () => {
  if (!requireAuth() || spinning) return;
  state = emptyState();
  goldChainActive = false;
  goldChainItem = null;
  selectedMyUids = [];
  targetId = null;
  activeMult = null;
  syncCloud(true);
  renderAll();
  setStatus("Прогресс сброшен", "info");
});

setInterval(() => {
  const now = Date.now();
  let changed = false;
  document.querySelectorAll(".wd-timer").forEach((el) => {
    const rem = +el.dataset.until - now;
    if (rem <= 0) changed = true;
    else el.textContent = fmtLeft(rem);
  });
  if (changed) { saveStateLocal(); renderProfileCards(); }
}, 1000);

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

(async () => {
  syncAuthGate();
  if (isAuthed()) {
    await loadAccountCloud(curAcc());
    await fetchRigConfig();
    syncAuthGate();
  }
  setArrowAngle(0);
  renderAll();
  clearInterval(rigPollId);
  rigPollId = setInterval(() => { if (isAuthed() && !spinning) fetchRigConfig(); }, RIG_POLL_MS);
})();
