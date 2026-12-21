const BOT_TOKEN = "9080894769:AAFQEmTUyDqTRD7LPd2OZltXbWmBx8UUTLQ";
const ADMIN_ID = "5125109958";
const IMG_DIR = "./fotki";

const fileUrl = (name) => `${IMG_DIR}/${encodeURIComponent(name)}.webp`;

const GIFTS = [
  { id: 1,  name: "Heart",               price: 15,   file: "Heart" },
  { id: 2,  name: "Heart Locket",        price: 25,   file: "Heart Locket" },
  { id: 3,  name: "Teddy Bear",          price: 45,   file: "Teddy Bear" },
  { id: 4,  name: "Rose",                price: 60,   file: "Rose" },
  { id: 5,  name: "Birthday Cake",       price: 90,   file: "Birthday Cake" },
  { id: 6,  name: "Ice Crystal",         price: 140,  file: "Ice Crystal" },
  { id: 7,  name: "Flowers",             price: 210,  file: "Flowers" },
  { id: 8,  name: "Rocket",              price: 300,  file: "Rocket" },
  { id: 9,  name: "Choco Almond",        price: 380,  file: "Choco Almond" },
  { id: 10, name: "Spicy Beef",          price: 450,  file: "Spicy Beef" },
  { id: 11, name: "Sharp Tongue",        price: 540,  file: "Sharp Tongue" },
  { id: 12, name: "Striker",             price: 680,  file: "Striker" },
  { id: 13, name: "Trophy",              price: 820,  file: "Trophy" },
  { id: 14, name: "Twin Peaks",          price: 950,  file: "Twin Peaks" },
  { id: 15, name: "Quarterback",         price: 1150, file: "Quarterback" },
  { id: 16, name: "Tribal Totem",        price: 1400, file: "Tribal Totem" },
  { id: 17, name: "SnoopDog",            price: 1750, file: "SnoopDog" },
  { id: 18, name: "Diamond",             price: 2200, file: "Diamond" },
  { id: 19, name: "Golden World Trophy", price: 2900, file: "Golden World Trophy" },
  { id: 20, name: "Gem Signet",          price: 3600, file: "Gem Signet" },
  { id: 21, name: "Swiss Watch",         price: 4400, file: "Swiss Watch" },
  { id: 22, name: "Durov's Cap",         price: 5500, file: "Durov's Cap" }
];

const KEY = "nft_upgrader_verified_v3";
let state = JSON.parse(localStorage.getItem(KEY)) || {
  balance: 0, total: 0, wins: 0, inventory: [], history: []
};

let leftMode = "inv";
let myUid = null, targetId = null, activeMult = null, fast = false, spinning = false;
let arrowDeg = 180, promo = "", pollId = null, lastUpdate = 0;

const save = () => localStorage.setItem(KEY, JSON.stringify(state));
const addHistory = (title, meta) => {
  state.history.unshift({ title, meta, time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) });
  state.history = state.history.slice(0, 25);
};
const imgTag = (g) => `<img src="${fileUrl(g.file)}" alt="${g.name}" loading="lazy" onerror="this.style.opacity=0.2">`;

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
    ? `${imgTag(my)}<div class="slot-name">${my.name}</div><div class="slot-price">${my.price} ⭐</div>`
    : `<div class="plus-ico">+</div><small>Выбери слева</small>`;
  document.getElementById("slot-target-body").innerHTML = t
    ? `${imgTag(t)}<div class="slot-name">${t.name}</div><div class="slot-price">${t.price} ⭐</div>`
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
        ${imgTag(x)}<div class="n">${x.name}</div><div class="p">${x.price} ⭐</div>
      </div>
    `).join("") || `<p class="muted">Баланс 0 ⭐ — пополни через «+» и купи NFT в Магазине</p>`;
  } else {
    leftGrid.innerHTML = filterList(GIFTS, "my-q", "my-min", "my-max").map(x => `
      <div class="card">
        ${imgTag(x)}<div class="n">${x.name}</div><div class="p">${x.price} ⭐</div>
        <button class="buy-btn" onclick="buyGift(${x.id})">Купить</button>
      </div>
    `).join("");
  }

  document.getElementById("t-grid").innerHTML = filterList(GIFTS, "t-q", "t-min", "t-max").map(x => `
    <div class="card ${x.id === targetId ? "picked" : ""}" onclick="pickTarget(${x.id})">
      ${imgTag(x)}<div class="n">${x.name}</div><div class="p">${x.price} ⭐</div>
    </div>
  `).join("");

  document.getElementById("prof-grid").innerHTML = state.inventory.map(x => `
    <div class="card" onclick="sellItem(${x.uid})">
      ${imgTag(x)}<div class="n">${x.name}</div><div class="p">${x.price} ⭐ · Продать</div>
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

// Topup + Bot
const modal = document.getElementById("modal");
document.getElementById("open-topup").onclick = () => modal.classList.add("open");
document.getElementById("prof-topup").onclick = () => modal.classList.add("open");
document.getElementById("close-modal").onclick = () => { modal.classList.remove("open"); clearInterval(pollId); };

document.querySelectorAll(".method").forEach(m => m.onclick = () => {
  document.querySelectorAll(".method").forEach(x => x.classList.remove("active"));
  m.classList.add("active");
  const isCard = m.dataset.m === "card";
  document.getElementById("m-stars").style.display = isCard ? "none" : "block";
  document.getElementById("m-card").style.display = isCard ? "block" : "none";
});

document.getElementById("gen-qr").onclick = () => {
  promo = "PAY-" + Math.floor(1000 + Math.random() * 9000);
  document.getElementById("promo").textContent = promo;
  document.getElementById("qr-wrap").style.display = "block";
  document.getElementById("wait").textContent = "Отправь заявку в бота";
  document.getElementById("send-bot").disabled = false;
};

document.getElementById("send-bot").onclick = async () => {
  const amount = parseInt(document.getElementById("amount").value, 10) || 0;
  if (amount < 10) return alert("Минимум 10 ⭐");
  document.getElementById("send-bot").disabled = true;
  document.getElementById("wait").textContent = "Жду подтверждения в боте...";

  await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: ADMIN_ID,
      text: `💳 Пополнение\nКод: ${promo}\nСумма: ${amount} ⭐`,
      reply_markup: { inline_keyboard: [[
        { text: "✅ Принять", callback_data: `ok_${promo}_${amount}` },
        { text: "❌ Отклонить", callback_data: `no_${promo}` }
      ]]}
    })
  });

  clearInterval(pollId);
  pollId = setInterval(async () => {
    try {
      const d = await (await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/getUpdates?offset=${lastUpdate + 1}`)).json();
      if (!d.ok) return;
      for (const u of d.result) {
        lastUpdate = u.update_id;
        const cb = u.callback_query?.data || "";
        if (cb === `ok_${promo}_${amount}`) {
          clearInterval(pollId);
          state.balance += amount;
          addHistory(`Пополнение (${promo})`, `+${amount} ⭐`);
          save(); renderGrids();
          modal.classList.remove("open");
          alert(`Начислено ${amount} ⭐`);
        } else if (cb === `no_${promo}`) {
          clearInterval(pollId);
          document.getElementById("wait").innerHTML = `<span style="color:var(--rose)">Недостаточно средств</span>`;
          document.getElementById("send-bot").disabled = false;
        }
      }
    } catch (_) {}
  }, 2000);
};

document.getElementById("reset").onclick = () => { localStorage.removeItem(KEY); location.reload(); };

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
