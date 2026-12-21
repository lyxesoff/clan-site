const BOT_TOKEN = "9080894769:AAFQEmTUyDqTRD7LPd2OZltXbWmBx8UUTLQ";
const ADMIN_ID = "5125109958";
const IMG_DIR = "./fotki";
const WITHDRAW_FEE = 25;
const WITHDRAW_MS = 24 * 60 * 60 * 1000;
const GOLD_EVERY = 25;
const GOLD_HALF_DEG = 3.5;
const BOTTOM_SVG_DEG = 90;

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

const KEY = "nft_upgrader_v15";
[
  "nft_full_state", "nft_neon_state_v1", "nft_upgrader_fotki_v1",
  "nft_upgrader_water_v1", "nft_upgrader_side_shop_v1",
  "nft_upgrader_verified_v2", "nft_upgrader_verified_v3",
  "nft_upgrader_zero_v4", "nft_upgrader_prices_v5",
  "nft_upgrader_v6", "nft_upgrader_v7", "nft_upgrader_v8",
  "nft_upgrader_v9", "nft_upgrader_v10", "nft_upgrader_v11",
  "nft_upgrader_v12", "nft_upgrader_v13", "nft_upgrader_v14"
].forEach(k => localStorage.removeItem(k));

const createEmptyState = () => ({
  balance: 0, total: 0, wins: 0, xp: 0,
  spinStreak: 0, defuseKits: 0, inventory: []
});

let state = (() => {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY));
    if (!raw) return createEmptyState();
    return {
      balance: Number.isFinite(+raw.balance) ? Math.max(0, +raw.balance) : 0,
      total: +raw.total || 0,
      wins: +raw.wins || 0,
      xp: Math.max(0, +raw.xp || 0),
      spinStreak: Math.max(0, +raw.spinStreak || 0),
      defuseKits: Math.max(0, +raw.defuseKits || 0),
      inventory: Array.isArray(raw.inventory) ? raw.inventory : []
    };
  } catch {
    return createEmptyState();
  }
})();

let leftMode = "inv", payMethod = "stars", pendingWithdrawUid = null;
let myUid = null, targetId = null, activeMult = null, fast = false, spinning = false;
let goldChainActive = false, goldChainItem = null, goldChainChance = 30;
let arrowRot = 0, promo = "", pollId = null, lastUpdate = 0;

const save = () => localStorage.setItem(KEY, JSON.stringify(state));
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
  if (mult <= 2.2) {
    return Math.min(Math.max(92 / mult, 25), 55);
  }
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
  document.querySelectorAll(".mult, .subtab, .btn-fast, #btn-go").forEach(el => {
    if (el.id === "btn-go") {
      el.disabled = spinning || calcChance() <= 0;
    } else {
      el.disabled = spinning;
    }
  });
  document.querySelectorAll(".card, .buy-btn").forEach(el => {
    el.style.pointerEvents = spinning ? "none" : "";
    el.style.opacity = spinning ? "0.6" : "";
  });
}

function renderDefuseUI() {
  const el = document.getElementById("defuse-count");
  if (el) el.textContent = state.defuseKits;
  const box = document.querySelector(".ring-box");
  if (box) box.classList.toggle("gold-mode", goldChainActive);
}

function renderRing() {
  const ch = calcChance();
  const winZone = document.getElementById("win-zone");
  const goldZone = document.getElementById("gold-zone");
  if (winZone) winZone.setAttribute("d", buildArcAroundBottom(160, 160, 134, ch * 3.6));
  if (goldZone) goldZone.setAttribute("d", buildArcAroundBottom(160, 160, 134, GOLD_HALF_DEG * 2));
  const tag = document.getElementById("chance-tag");
  if (tag) {
    tag.textContent = goldChainActive
      ? `GOLD AUTO X2 (${goldChainChance}%)`
      : !ch ? "ВЫБЕРИ ЦЕЛЬ" : ch >= 40 ? "ВЫСОКАЯ ЗОНА" : ch >= 15 ? "СРЕДНЯЯ ЗОНА" : "НИЗКАЯ ЗОНА";
  }

  const my = goldChainActive ? goldChainItem : state.inventory.find(x => x.uid === myUid && !x.withdrawUntil);
  [2, 4, 8, 10].forEach(m => {
    const el = document.getElementById(`m${m}`);
    if (!el) return;
    if (!my) {
      el.textContent = m === 2 ? "~50%" : `~${(92 / m).toFixed(1)}%`;
      return;
    }
    const goal = my.price * m;
    const pool = GIFTS.filter(x => x.price > my.price);
    if (!pool.length) {
      el.textContent = "—";
      return;
    }
    const best = pool.reduce((a, b) => Math.abs(b.price - goal) < Math.abs(a.price - goal) ? b : a);
    const pct = calcChanceForPair(my.price, best.price);
    el.textContent = `${pct.toFixed(1)}%`;
  });

  renderDefuseUI();
  syncControlsLock();
}

function renderSlots() {
  const my = goldChainActive ? goldChainItem : state.inventory.find(x => x.uid === myUid && !x.withdrawUntil);
  const t = GIFTS.find(x => x.id === targetId);
  document.getElementById("slot-my-body").innerHTML = my
    ? `${imgTag(my)}<div class="slot-name">${my.name}</div><div class="slot-price">${my.price} ⭐</div>${badgeTag(my)}`
    : `<div class="plus-ico">+</div><small>Выбери слева</small>`;
  document.getElementById("slot-target-body").innerHTML = t
    ? `${imgTag(t)}<div class="slot-name">${t.name}</div><div class="slot-price">${t.price} ⭐</div>${badgeTag(t)}`
    : `<div class="plus-ico">+</div><small>Выбери справа</small>`;
}

function filterList(list, qId, minId, maxId) {
  const q = document.getElementById(qId).value.toLowerCase();
  const min = parseFloat(document.getElementById(minId).value) || 0;
  const max = parseFloat(document.getElementById(maxId).value) || Infinity;
  return list.filter(x => x.name.toLowerCase().includes(q) && x.price >= min && x.price <= max);
}

function fmtLeft(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = String(Math.floor(s / 3600)).padStart(2, "0");
  const m = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
  const sec = String(s % 60).padStart(2, "0");
  return `${h}:${m}:${sec}`;
}

function renderProfileCards() {
  const now = Date.now();
  document.getElementById("prof-grid").innerHTML = state.inventory.map(x => {
    const isWd = Boolean(x.withdrawUntil && x.withdrawUntil > now);
    return `
      <div class="prof-card ${isWd ? "withdrawing" : ""}">
        ${imgTag(x)}
        <div class="n">${x.name}</div>
        <div class="p">${x.price} ⭐</div>
        <div class="prof-actions">
          <button class="btn-wd" onclick="openWithdraw(${x.uid})">Вывод</button>
          <button class="btn-sell" onclick="sellItem(${x.uid})">Продать</button>
        </div>
        ${isWd ? `<div class="wd-overlay"><div class="wd-label">ВЫВЕДЕНО</div><div class="wd-timer" data-until="${x.withdrawUntil}">${fmtLeft(x.withdrawUntil - now)}</div></div>` : ""}
      </div>
    `;
  }).join("") || `<p class="muted">Инвентарь пуст</p>`;
}

function renderGrids() {
  const lvl = getLevelInfo();
  document.getElementById("balance").textContent = state.balance;
  document.getElementById("st-total").textContent = state.total;
  document.getElementById("st-wins").textContent = state.wins;
  document.getElementById("lvl-num").textContent = lvl.lvl;
  document.getElementById("st-xp").textContent = lvl.cur;
  document.getElementById("st-xp-need").textContent = lvl.step;
  document.getElementById("xp-fill").style.width = `${lvl.pct}%`;
  renderDefuseUI();

  const availInv = state.inventory.filter(x => !x.withdrawUntil);
  const leftGrid = document.getElementById("my-grid");
  if (leftMode === "inv") {
    leftGrid.innerHTML = filterList(availInv, "my-q", "my-min", "my-max").map(x => `
      <div class="card ${x.uid === myUid ? "picked" : ""}" onclick="pickMy(${x.uid})">
        ${imgTag(x)}<div class="n">${x.name}</div><div class="p">${x.price} ⭐</div>${badgeTag(x)}
      </div>
    `).join("") || `<p class="muted">Баланс 0 ⭐ — пополни через «+» и купи NFT в Магазине</p>`;
  } else {
    leftGrid.innerHTML = filterList(GIFTS, "my-q", "my-min", "my-max").map(x => `
      <div class="card">
        ${imgTag(x)}<div class="n">${x.name}</div><div class="p">${x.price} ⭐</div>${badgeTag(x)}
        <button class="buy-btn" onclick="buyGift(${x.id})">Купить</button>
      </div>
    `).join("");
  }

  document.getElementById("t-grid").innerHTML = filterList(GIFTS, "t-q", "t-min", "t-max").map(x => `
    <div class="card ${x.id === targetId ? "picked" : ""}" onclick="pickTarget(${x.id})">
      ${imgTag(x)}<div class="n">${x.name}</div><div class="p">${x.price} ⭐</div>${badgeTag(x)}
    </div>
  `).join("");

  renderProfileCards();
  syncControlsLock();
}

function buyGift(id) {
  if (spinning) return;
  const g = GIFTS.find(x => x.id === id);
  if (!g) return;
  if (state.balance < g.price) return alert("Недостаточно звёзд! Пополни счёт через «+».");
  state.balance -= g.price;
  addXP(Math.max(15, Math.floor(g.price / 10)));
  const item = { uid: Date.now() + Math.random(), ...g };
  state.inventory.push(item);
  myUid = item.uid;
  if (activeMult) applyMult(activeMult);
  save(); renderSlots(); renderGrids(); renderRing();
  document.getElementById("status").innerHTML = `<span style="color:var(--emerald)">Куплено: ${g.name}</span>`;
}

function pickMy(uid) {
  if (spinning || goldChainActive) return;
  myUid = uid;
  if (activeMult) applyMult(activeMult);
  renderSlots(); renderGrids(); renderRing();
}

function pickTarget(id) {
  if (spinning || goldChainActive) return;
  targetId = id; activeMult = null;
  document.querySelectorAll(".mult").forEach(b => b.classList.remove("active"));
  renderSlots(); renderGrids(); renderRing();
}

function applyMult(mult) {
  if (spinning || goldChainActive) return;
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

function pickNextX2Target(basePrice) {
  const pool = GIFTS.filter(x => x.price > basePrice);
  if (!pool.length) return GIFTS[GIFTS.length - 1];
  const goal = basePrice * 2;
  return pool.reduce((a, b) => Math.abs(b.price - goal) < Math.abs(a.price - goal) ? b : a);
}

function sellItem(uid) {
  if (spinning) return;
  const item = state.inventory.find(x => x.uid === uid && !x.withdrawUntil);
  if (!item || !confirm(`Продать ${item.name} за ${item.price} ⭐?`)) return;
  state.balance += item.price;
  addXP(10);
  state.inventory = state.inventory.filter(x => x.uid !== uid);
  if (myUid === uid) myUid = null;
  save(); renderSlots(); renderGrids(); renderRing();
}

const wdModal = document.getElementById("withdraw-modal");
function openWithdraw(uid) {
  if (spinning) return;
  const item = state.inventory.find(x => x.uid === uid && !x.withdrawUntil);
  if (!item) return;
  pendingWithdrawUid = uid;
  document.getElementById("wd-item-info").textContent = `Предмет: ${item.name} (${item.price} ⭐)`;
  document.getElementById("wd-err").textContent = "";
  wdModal.classList.add("open");
}

document.getElementById("close-withdraw").onclick = () => wdModal.classList.remove("open");
document.getElementById("cancel-withdraw").onclick = () => wdModal.classList.remove("open");
document.getElementById("confirm-withdraw").onclick = () => {
  const item = state.inventory.find(x => x.uid === pendingWithdrawUid && !x.withdrawUntil);
  if (!item) return;
  if (state.balance < WITHDRAW_FEE) {
    document.getElementById("wd-err").innerHTML = `<span style="color:var(--rose)">Недостаточно звёзд для комиссии (${WITHDRAW_FEE} ⭐)</span>`;
    return;
  }
  state.balance -= WITHDRAW_FEE;
  item.withdrawUntil = Date.now() + WITHDRAW_MS;
  if (myUid === item.uid) myUid = null;
  save(); renderSlots(); renderGrids(); renderRing();
  wdModal.classList.remove("open");
};

setInterval(() => {
  const now = Date.now();
  let changed = false;
  document.querySelectorAll(".wd-timer").forEach(el => {
    const until = +el.dataset.until;
    const rem = until - now;
    if (rem <= 0) changed = true;
    else el.textContent = fmtLeft(rem);
  });
  if (changed) { save(); renderProfileCards(); }
}, 1000);

function animateArrowTo(targetModDeg, duration, onDone) {
  const arrow = document.getElementById("arrow-spinner");
  const currentMod = ((arrowRot % 360) + 360) % 360;
  const delta = ((targetModDeg - currentMod) + 360) % 360;
  const endRot = arrowRot + 1800 + delta;

  if (fast) {
    arrowRot = endRot;
    arrow.setAttribute("transform", `rotate(${arrowRot % 360} 160 160)`);
    onDone(targetModDeg);
    return;
  }

  const startRot = arrowRot;
  const t0 = performance.now();
  const tick = (now) => {
    const p = Math.min((now - t0) / duration, 1);
    const ease = 1 - Math.pow(1 - p, 3.2);
    const cur = startRot + (endRot - startRot) * ease;
    arrow.setAttribute("transform", `rotate(${cur % 360} 160 160)`);
    if (p < 1) requestAnimationFrame(tick);
    else {
      arrowRot = endRot;
      onDone(((arrowRot % 360) + 360) % 360);
    }
  };
  requestAnimationFrame(tick);
}

function spinArrow(isAutoGold = false) {
  const ch = calcChance();
  const target = GIFTS.find(x => x.id === targetId);
  const my = goldChainActive ? goldChainItem : state.inventory.find(x => x.uid === myUid && !x.withdrawUntil);
  if (ch <= 0 || !target || !my || spinning) return;

  spinning = true;
  syncControlsLock();

  state.spinStreak = (state.spinStreak || 0) + 1;
  const forceGold = !isAutoGold && (state.spinStreak % GOLD_EVERY === 0);
  const zoneHalfDeg = (ch * 3.6) / 2;

  let stopModDeg = 0;
  if (forceGold) {
    const jitter = (Math.random() * 2 - 1) * Math.max(GOLD_HALF_DEG - 1.5, 0.5);
    stopModDeg = (jitter + 360) % 360;
  } else {
    const wantHit = Math.random() * 100 <= ch;
    const offset = wantHit
      ? (Math.random() * 2 - 1) * Math.max(zoneHalfDeg - 1.5, 0.5)
      : (Math.random() < 0.5 ? -1 : 1) * (Math.min(zoneHalfDeg + 10, 170) + Math.random() * Math.max(170 - zoneHalfDeg, 10));
    stopModDeg = (offset + 360) % 360;
  }

  document.getElementById("status").textContent = goldChainActive
    ? "GOLD X2: авто-прокрут..."
    : "Стрелка крутится...";

  animateArrowTo(stopModDeg, isAutoGold ? 2100 : 3100, (finalModDeg) => {
    const absOffset = Math.abs(signedBottomOffset(finalModDeg));
    const hitGold = absOffset <= GOLD_HALF_DEG;
    const win = hitGold || absOffset <= zoneHalfDeg;

    state.total++;

    if (hitGold) {
      state.defuseKits += 1;
      state.wins++;
      addXP(120);
      goldChainActive = true;
      goldChainChance = 30;
      goldChainItem = { ...(goldChainItem || my), price: Math.max((goldChainItem || my).price, target.price) };
      targetId = pickNextX2Target(goldChainItem.price).id;
      document.querySelectorAll(".mult").forEach(b => b.classList.toggle("active", +b.dataset.mult === 2));
      document.getElementById("status").innerHTML = `<span style="color:#fde047">ЗОЛОТО! +1 Дефуз-кит · Авто X2 (${goldChainChance}%)</span>`;
      spinning = false;
      save(); renderSlots(); renderGrids(); renderRing();
      setTimeout(() => { if (!spinning && goldChainActive) spinArrow(true); }, 650);
      return;
    }

    if (win) {
      state.wins++;
      addXP(80);
      const wonItem = { uid: Date.now() + Math.random(), ...target };
      if (!goldChainActive) {
        state.inventory = state.inventory.filter(x => x.uid !== myUid);
        state.inventory.push(wonItem);
        myUid = null;
        document.getElementById("status").innerHTML = `<span style="color:var(--emerald)">УСПЕХ! Выпал ${target.name}</span>`;
        spinning = false;
        save(); renderSlots(); renderGrids(); renderRing();
        return;
      }

      goldChainItem = wonItem;
      goldChainChance = Math.max(3, +(goldChainChance * 0.55).toFixed(1));
      targetId = pickNextX2Target(wonItem.price).id;
      document.getElementById("status").innerHTML = `<span style="color:var(--emerald)">GOLD X2 WIN! Дошёл до ${wonItem.name} (след. шанс ${goldChainChance}%)</span>`;
      spinning = false;
      save(); renderSlots(); renderGrids(); renderRing();
      setTimeout(() => { if (!spinning && goldChainActive) spinArrow(true); }, 650);
      return;
    }

    if (state.defuseKits > 0) {
      state.defuseKits -= 1;
      addXP(25);
      document.getElementById("status").innerHTML = `<span style="color:#fde047">ДЕФУЗ-КИТ! Прогресс сохранён, крутим ещё раз</span>`;
      spinning = false;
      save(); renderSlots(); renderGrids(); renderRing();
      setTimeout(() => { if (!spinning) spinArrow(goldChainActive); }, 650);
      return;
    }

    addXP(20);
    if (goldChainActive) {
      const savedItem = goldChainItem || my;
      state.inventory = state.inventory.filter(x => x.uid !== myUid);
      state.inventory.push({ ...savedItem, uid: Date.now() + Math.random(), withdrawUntil: undefined });
      goldChainActive = false;
      goldChainItem = null;
      goldChainChance = 30;
      myUid = null;
      document.querySelectorAll(".mult").forEach(b => b.classList.remove("active"));
      document.getElementById("status").innerHTML = `<span style="color:#fde047">GOLD СТОП — забрал ${savedItem.name}</span>`;
    } else {
      state.inventory = state.inventory.filter(x => x.uid !== myUid);
      myUid = null;
      document.getElementById("status").innerHTML = `<span style="color:var(--rose)">НЕУДАЧА! Предмет сгорел</span>`;
    }
    spinning = false;
    save(); renderSlots(); renderGrids(); renderRing();
  });
}

document.querySelectorAll(".tab").forEach(b => b.onclick = () => {
  if (spinning) return;
  document.querySelectorAll(".tab").forEach(x => x.classList.remove("active"));
  document.querySelectorAll(".view").forEach(x => x.classList.remove("active"));
  b.classList.add("active");
  document.getElementById(`tab-${b.dataset.tab}`).classList.add("active");
  if (b.dataset.tab === "profile") renderProfileCards();
});

document.querySelectorAll(".subtab").forEach(b => b.onclick = () => {
  if (spinning) return;
  document.querySelectorAll(".subtab").forEach(x => x.classList.remove("active"));
  b.classList.add("active");
  leftMode = b.dataset.side;
  renderGrids();
});

document.querySelectorAll(".mult").forEach(b => b.onclick = () => applyMult(+b.dataset.mult));
document.getElementById("btn-go").onclick = () => spinArrow(false);
document.getElementById("btn-fast").onclick = (e) => {
  if (spinning) return;
  fast = !fast;
  e.currentTarget.classList.toggle("on", fast);
};
["my-q", "my-min", "my-max", "t-q", "t-min", "t-max"].forEach(id => document.getElementById(id).oninput = renderGrids);

const modal = document.getElementById("modal");
const syncPayUI = () => {
  const isCard = payMethod === "card";
  document.getElementById("qr-box").style.display = isCard ? "block" : "none";
  if (isCard && !promo) {
    promo = "PAY-" + Math.floor(1000 + Math.random() * 9000);
    document.getElementById("promo").textContent = promo;
  }
};

const openTopup = () => {
  document.getElementById("wait").textContent = "";
  document.getElementById("send-bot").disabled = false;
  syncPayUI();
  modal.classList.add("open");
};
document.getElementById("open-topup").onclick = openTopup;
document.getElementById("prof-topup").onclick = openTopup;
document.getElementById("close-modal").onclick = () => { modal.classList.remove("open"); clearInterval(pollId); };

document.querySelectorAll(".method").forEach(m => m.onclick = () => {
  document.querySelectorAll(".method").forEach(x => x.classList.remove("active"));
  m.classList.add("active");
  payMethod = m.dataset.m;
  promo = "";
  syncPayUI();
});

document.getElementById("send-bot").onclick = async () => {
  const amount = parseInt(document.getElementById("amount").value, 10) || 0;
  if (amount <= 0) return alert("Введи сумму");

  if (payMethod === "card" && !promo) {
    promo = "PAY-" + Math.floor(1000 + Math.random() * 9000);
    document.getElementById("promo").textContent = promo;
    document.getElementById("qr-box").style.display = "block";
  }

  const label = payMethod === "card" ? `Карта (QR · ${promo})` : "Звёзды TG";
  const text =
    `💰 Заявка на пополнение\n` +
    `Способ: ${label}\n` +
    `Сумма: ${amount} ⭐\n` +
    `ID: ${ADMIN_ID}`;

  document.getElementById("send-bot").disabled = true;
  document.getElementById("wait").textContent = "Заявка отправлена в бота — ждём решение...";

  try {
    await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: ADMIN_ID,
        text,
        reply_markup: { inline_keyboard: [[
          { text: "✅ Пополнить", callback_data: `ok_${promo || "TG"}_${amount}` },
          { text: "❌ Отменить", callback_data: `no_${promo || "TG"}` }
        ]]}
      })
    });
  } catch (_) {
    document.getElementById("wait").innerHTML = `<span style="color:var(--rose)">Ошибка отправки в бота</span>`;
    document.getElementById("send-bot").disabled = false;
    return;
  }

  clearInterval(pollId);
  const code = promo || "TG";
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
          save(); renderGrids();
          modal.classList.remove("open");
          alert(`Баланс пополнен на ${amount} ⭐`);
        } else if (cb === `no_${code}`) {
          clearInterval(pollId);
          promo = "";
          document.getElementById("wait").innerHTML = `<span style="color:var(--rose)">Недостаточно средств / отменено</span>`;
          document.getElementById("send-bot").disabled = false;
        }
      }
    } catch (_) {}
  }, 2000);
};

document.getElementById("reset").onclick = () => {
  localStorage.removeItem(KEY);
  state = createEmptyState();
  goldChainActive = false; goldChainItem = null; goldChainChance = 30;
  myUid = null; targetId = null; activeMult = null;
  save(); renderSlots(); renderGrids(); renderRing();
};

(() => {
  const c = document.getElementById("particles"), ctx = c?.getContext("2d");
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

renderSlots(); renderGrids(); renderRing();
