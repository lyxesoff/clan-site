const BOT_TOKEN = "9080894769:AAFQEmTUyDqTRD7LPd2OZltXbWmBx8UUTLQ";
const ADMIN_ID = "5125109958";
const IMG_DIR = "./fotki";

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

const KEY = "nft_upgrader_prices_v5";
[
  "nft_full_state", "nft_neon_state_v1", "nft_upgrader_fotki_v1",
  "nft_upgrader_water_v1", "nft_upgrader_side_shop_v1",
  "nft_upgrader_verified_v2", "nft_upgrader_verified_v3", "nft_upgrader_zero_v4"
].forEach(k => localStorage.removeItem(k));

const createEmptyState = () => ({ balance: 0, total: 0, wins: 0, inventory: [], history: [] });

let state = (() => {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY));
    if (!raw) return createEmptyState();
    return {
      balance: Number.isFinite(+raw.balance) ? Math.max(0, +raw.balance) : 0,
      total: +raw.total || 0,
      wins: +raw.wins || 0,
      inventory: Array.isArray(raw.inventory) ? raw.inventory : [],
      history: Array.isArray(raw.history) ? raw.history : []
    };
  } catch {
    return createEmptyState();
  }
})();

let leftMode = "inv", payMethod = "stars";
let myUid = null, targetId = null, activeMult = null, fast = false, spinning = false;
let arrowDeg = 180, promo = "", pollId = null, lastUpdate = 0;

const save = () => localStorage.setItem(KEY, JSON.stringify(state));
const addHistory = (title, meta) => {
  state.history.unshift({ title, meta, time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) });
  state.history = state.history.slice(0, 25);
};
const imgTag = (g) => `<img src="${fileUrl(g.file)}" alt="${g.name}" loading="lazy" onerror="this.style.opacity=0.2">`;
const badgeTag = (g) => `<div class="badge ${g.tier}">${g.label}</div>`;

function describeBottomUpArc(cx, cy, r, pct) {
  if (pct <= 0) return "";
  if (pct >= 99.9) return `M ${cx} ${cy - r} A ${r} ${r} 0 1 0 ${cx - 0.01} ${cy - r}`;
  const startDeg = 180;
  const sweepDeg = (pct / 100) * 360;
  const endDeg = startDeg + sweepDeg;
  const rad = (d) => (d * Math.PI) / 180;
  const x1 = cx + r * Math.cos(rad(startDeg));
  const y1 = cy + r * Math.sin(rad(startDeg));
  const x2 = cx + r * Math.cos(rad(endDeg));
  const y2 = cy + r * Math.sin(rad(endDeg));
  return `M ${x1} ${y1} A ${r} ${r} 0 ${sweepDeg > 180 ? 1 : 0} 1 ${x2} ${y2}`;
}

function calcChance() {
  const my = state.inventory.find(x => x.uid === myUid);
  const t = GIFTS.find(x => x.id === targetId);
  if (!my || !t || t.price <= my.price) return 0;
  return Math.min(Math.max((my.price / t.price) * 92, 1), 85);
}

function renderRing() {
  const ch = calcChance();
  document.getElementById("water-fill").style.height = `${ch}%`;
  document.getElementById("win-zone").setAttribute("d", describeBottomUpArc(160, 160, 134, ch));
  const tag = document.getElementById("chance-tag");
  tag.textContent = !ch ? "ВЫБЕРИ ЦЕЛЬ" : ch >= 50 ? "ВЫСОКИЙ ПОТОК" : ch >= 20 ? "СРЕДНИЙ ПОТОК" : "НИЗКИЙ ПОТОК";
  const my = state.inventory.find(x => x.uid === myUid);
  [2, 4, 8, 10].forEach(m => {
    document.getElementById(`m${m}`).textContent = my ? Math.min(Math.max(92 / m, 1), 85).toFixed(1) + "%" : `~${(100 / m).toFixed(1)}%`;
  });
  document.getElementById("btn-go").disabled = !(ch > 0 && !spinning);
}

function renderSlots() {
  const my = state.inventory.find(x => x.uid === myUid);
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

function renderHistory() {
  const el = document.getElementById("history-list");
  el.innerHTML = state.history.length
    ? state.history.map(h => `<div class="hist-row"><div><b>${h.title}</b> · <span>${h.meta}</span></div><span>${h.time}</span></div>`).join("")
    : `<p class="muted">Операций пока нет</p>`;
}

function renderGrids() {
  document.getElementById("balance").textContent = state.balance;
  document.getElementById("st-total").textContent = state.total;
  document.getElementById("st-wins").textContent = state.wins;

  const leftGrid = document.getElementById("my-grid");
  if (leftMode === "inv") {
    leftGrid.innerHTML = filterList(state.inventory, "my-q", "my-min", "my-max").map(x => `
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

  document.getElementById("prof-grid").innerHTML = state.inventory.map(x => `
    <div class="card" onclick="sellItem(${x.uid})">
      ${imgTag(x)}<div class="n">${x.name}</div><div class="p">${x.price} ⭐ · Продать</div>${badgeTag(x)}
    </div>
  `).join("") || `<p class="muted">Инвентарь пуст</p>`;

  renderHistory();
}

function buyGift(id) {
  const g = GIFTS.find(x => x.id === id);
  if (!g) return;
  if (state.balance < g.price) return alert("Недостаточно звёзд! Пополни счёт через «+».");
  state.balance -= g.price;
  const item = { uid: Date.now() + Math.random(), ...g };
  state.inventory.push(item);
  myUid = item.uid;
  addHistory(`Покупка: ${g.name}`, `-${g.price} ⭐`);
  save(); renderSlots(); renderGrids(); renderRing();
  document.getElementById("status").innerHTML = `<span style="color:var(--emerald)">Куплено: ${g.name}</span>`;
}

function pickMy(uid) {
  if (spinning) return;
  myUid = uid;
  if (activeMult) applyMult(activeMult);
  renderSlots(); renderGrids(); renderRing();
}

function pickTarget(id) {
  if (spinning) return;
  targetId = id; activeMult = null;
  document.querySelectorAll(".mult").forEach(b => b.classList.remove("active"));
  renderSlots(); renderGrids(); renderRing();
}

function applyMult(mult) {
  const my = state.inventory.find(x => x.uid === myUid);
  if (!my) return alert("Сначала выбери предмет слева!");
  activeMult = mult;
  document.querySelectorAll(".mult").forEach(b => b.classList.toggle("active", +b.dataset.mult === mult));
  const goal = my.price * mult;
  const pool = GIFTS.filter(x => x.price > my.price);
  if (!pool.length) return;
  targetId = pool.reduce((a, b) => Math.abs(b.price - goal) < Math.abs(a.price - goal) ? b : a).id;
  renderSlots(); renderGrids(); renderRing();
}

function sellItem(uid) {
  const item = state.inventory.find(x => x.uid === uid);
  if (!item || !confirm(`Продать ${item.name} за ${item.price} ⭐?`)) return;
  state.balance += item.price;
  state.inventory = state.inventory.filter(x => x.uid !== uid);
  if (myUid === uid) myUid = null;
  addHistory(`Продажа: ${item.name}`, `+${item.price} ⭐`);
  save(); renderSlots(); renderGrids(); renderRing();
}

function spinArrow() {
  const ch = calcChance();
  const target = GIFTS.find(x => x.id === targetId);
  const my = state.inventory.find(x => x.uid === myUid);
  if (ch <= 0 || !target || !my || spinning) return;

  spinning = true;
  document.getElementById("btn-go").disabled = true;
  document.getElementById("status").textContent = "Стрелка крутится...";

  const roll = Math.random() * 100;
  const win = roll <= ch;
  const stopDeg = 180 + (roll / 100) * 360;
  const arrow = document.getElementById("arrow-spinner");

  const done = () => {
    state.total++;
    state.inventory = state.inventory.filter(x => x.uid !== myUid);
    if (win) {
      state.wins++;
      state.inventory.push({ uid: Date.now() + Math.random(), ...target });
      addHistory(`Апгрейд WIN: ${my.name} → ${target.name}`, `${ch.toFixed(1)}%`);
      document.getElementById("status").innerHTML = `<span style="color:var(--emerald)">УСПЕХ! Выпал ${target.name}</span>`;
    } else {
      addHistory(`Апгрейд FAIL: ${my.name} → ${target.name}`, `${ch.toFixed(1)}%`);
      document.getElementById("status").innerHTML = `<span style="color:var(--rose)">НЕУДАЧА! Предмет сгорел</span>`;
    }
    myUid = null; spinning = false;
    save(); renderSlots(); renderGrids(); renderRing();
  };

  if (fast) {
    arrowDeg = stopDeg % 360;
    arrow.setAttribute("transform", `rotate(${arrowDeg} 160 160)`);
    done(); return;
  }

  const start = arrowDeg % 360;
  const end = arrowDeg + 1800 + ((stopDeg - start + 360) % 360);
  const t0 = performance.now(), dur = 3100;

  const tick = (now) => {
    const p = Math.min((now - t0) / dur, 1);
    const ease = 1 - Math.pow(1 - p, 3.2);
    const cur = start + (end - start) * ease;
    arrow.setAttribute("transform", `rotate(${cur % 360} 160 160)`);
    if (p < 1) requestAnimationFrame(tick);
    else { arrowDeg = end % 360; done(); }
  };
  requestAnimationFrame(tick);
}

// UI
document.querySelectorAll(".tab").forEach(b => b.onclick = () => {
  document.querySelectorAll(".tab").forEach(x => x.classList.remove("active"));
  document.querySelectorAll(".view").forEach(x => x.classList.remove("active"));
  b.classList.add("active");
  document.getElementById(`tab-${b.dataset.tab}`).classList.add("active");
});

document.querySelectorAll(".subtab").forEach(b => b.onclick = () => {
  document.querySelectorAll(".subtab").forEach(x => x.classList.remove("active"));
  b.classList.add("active");
  leftMode = b.dataset.side;
  renderGrids();
});

document.querySelectorAll(".mult").forEach(b => b.onclick = () => applyMult(+b.dataset.mult));
document.getElementById("btn-go").onclick = spinArrow;
document.getElementById("btn-fast").onclick = (e) => { fast = !fast; e.currentTarget.classList.toggle("on", fast); };
["my-q", "my-min", "my-max", "t-q", "t-min", "t-max"].forEach(id => document.getElementById(id).oninput = renderGrids);

// Topup -> сразу шлёт заявку в бота (и для звёзд, и для карты)
const modal = document.getElementById("modal");
const syncPayUI = () => {
  const isCard = payMethod === "card";
  document.getElementById("qr-box").style.display = isCard ? "block" : "none";
  if (isCard && !promo) {
    promo = "PAY-" + Math.floor(1000 + Math.random() * 9000);
    document.getElementById("promo").textContent = promo;
  }
};

document.getElementById("open-topup").onclick = () => {
  document.getElementById("wait").textContent = "";
  document.getElementById("send-bot").disabled = false;
  syncPayUI();
  modal.classList.add("open");
};
document.getElementById("prof-topup").onclick = document.getElementById("open-topup").onclick;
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
          addHistory(`Пополнение (${label})`, `+${amount} ⭐`);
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
  myUid = null; targetId = null; activeMult = null;
  save(); renderSlots(); renderGrids(); renderRing();
};

(() => {
  const c = document.getElementById("particles"), ctx = c.getContext("2d");
  const pts = Array.from({ length: 34 }, () => ({ x: Math.random(), y: Math.random(), r: 1 + Math.random() * 2, s: 0.0002 + Math.random() * 0.0004 }));
  const fit = () => { c.width = innerWidth; c.height = innerHeight; };
  fit(); addEventListener("resize", fit);
  const draw = () => {
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.fillStyle = "rgba(34,211,238,0.28)";
    for (const p of pts) { p.y = (p.y + p.s) % 1; ctx.beginPath(); ctx.arc(p.x * c.width, p.y * c.height, p.r, 0, Math.PI * 2); ctx.fill(); }
    requestAnimationFrame(draw);
  };
  draw();
})();

renderSlots(); renderGrids(); renderRing();
