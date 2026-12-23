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
  const uid = raw?.uid || `item_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 7)}`; const withdrawUntil = Number(raw?.withdrawUntil \vert{}\vert{} raw?.withdraw_until \vert{}\vert{} 0); const catalogMatch = GIFTS.find(g => g.id === raw?.id \vert{}\vert{} g.name === raw?.name); const tier = raw?.tier \vert{}\vert{} catalogMatch?.tier \vert{}\vert{} "Обычный"; return { uid, id: raw?.id \vert{}\vert{} catalogMatch?.id \vert{}\vert{} "gift", name: raw?.name \vert{}\vert{} catalogMatch?.name \vert{}\vert{} "Gift", price: Number(raw?.price ?? catalogMatch?.price ?? 0), tier, file: raw?.file \vert{}\vert{} catalogMatch?.file \vert{}\vert{} "Heart.webp", withdrawUntil }; }  function normalizeInventory(list) { if (!Array.isArray(list)) return []; return list.map((item, i) => normalizeInvItem(item, i)); }  function isNftItem(item) { const tier = String(item?.tier \vert{}\vert{} "").toLowerCase(); if (tier.includes("nft")) return true; const match = GIFTS.find(g => g.id === item?.id \vert{}\vert{} g.name === item?.name); return String(match?.tier \vert{}\vert{} "").toLowerCase().includes("nft"); }  function isItemWithdrawn(item) { return Number(item?.withdrawUntil \vert{}\vert{} 0) > Date.now(); }  function formatCooldown(msLeft) { const totalSec = Math.max(0, Math.floor(msLeft / 1000)); const days = Math.floor(totalSec / 86400); const hours = Math.floor((totalSec \% 86400) / 3600); const mins = Math.floor((totalSec \% 3600) / 60); const secs = totalSec \% 60; const pad = (n) => String(n).padStart(2, "0"); return days > 0 ? `${days}д ${pad(hours)}:${pad(mins)}:${pad(secs)}` : `${pad(hours)}:${pad(mins)}:${pad(secs)}`;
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
  el.className = `toast-center ${type} show`; clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.classList.remove("show"); }, duration); }  function setShopButtonsDisabled(disabled) { document.querySelectorAll("#shop-grid button, #inventory-grid button, .profile-inv-grid button").forEach((btn) => { btn.disabled = disabled; }); }  function sbHeaders(extra = {}) { return { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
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
    const url = `${SUPABASE_URL}/rest/v1/profiles?or=(tg_id.eq.${qId},username.ilike
