const BOT_TOKEN = "9080894769:AAFQEmTUyDqTRD7LPd2OZltXbWmBx8UUTLQ";
const ADMIN_ID = "5125109958";

const GIFTS = [
  { id: 1, name: "Heart Locket", price: 15, img: "https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f49d.svg" },
  { id: 2, name: "Gift Box", price: 25, img: "https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f381.svg" },
  { id: 3, name: "Plush Bear", price: 50, img: "https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f9f8.svg" },
  { id: 4, name: "Party Popper", price: 100, img: "https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f389.svg" },
  { id: 5, name: "Ice Crystal", price: 180, img: "https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/2744.svg" },
  { id: 6, name: "Star Trophy", price: 320, img: "https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f3c6.svg" },
  { id: 7, name: "Sharp Tongue", price: 480, img: "https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f445.svg" },
  { id: 8, name: "Big Year", price: 750, img: "https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f386.svg" },
  { id: 9, name: "Neko Helmet", price: 1200, img: "https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1fa96.svg" },
  { id: 10, name: "Diamond Gem", price: 2200, img: "https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f48e.svg" },
  { id: 11, name: "Durov Crown", price: 4500, img: "https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f451.svg" }
];

const KEY = "nft_neon_state_v1";
let state = JSON.parse(localStorage.getItem(KEY)) || {
  balance: 500,
  total: 0,
  wins: 0,
  inventory: [
    { uid: 1, ...GIFTS[0] },
    { uid: 2, ...GIFTS[1] },
    { uid: 3, ...GIFTS[2] },
    { uid: 4, ...GIFTS[3] }
  ]
};

let myUid = null;
let targetId = null;
let activeMult = null;
let instant = false;
let spinning = false;
let pointerDeg = 0;
let promo = "";
let pollId = null;
let lastUpdate = 0;

const CIRC = 2 * Math.PI * 106; // ~666

function save() { localStorage.setItem(KEY, JSON.stringify(state)); }

function calcChance() {
  const my = state.inventory.find(x => x.uid === myUid);
  const t = GIFTS.find(x => x.id === targetId);
  if (!my || !t || t.price <= my.price) return 0;
  return Math.min(Math.max((my.price / t.price) * 92, 1), 85);
}

function renderRing() {
  const ch = calcChance();
  const offset = CIRC - (ch / 100) * CIRC;
  const prog = document.getElementById("ring-progress");
  prog.style.strokeDasharray = CIRC;
  prog.style.strokeDashoffset = offset;

  document.getElementById("chance-text").textContent = ch.toFixed(2) + "%";
  const badge = document.getElementById("chance-badge");
  if (!ch) badge.textContent = "ОБЕРИ ЦІЛЬ";
  else if (ch >= 50) badge.textContent = "ВИСОКИЙ ШАНС";
  else if (ch >= 20) badge.textContent = "СЕРЕДНІЙ ШАНС";
  else badge.textContent = "НИЗЬКИЙ ШАНС";

  [2, 4, 8, 10].forEach(m => {
    const my = state.inventory.find(x => x.uid === myUid);
    const est = my ? Math.min(Math.max((92 / m), 1), 85).toFixed(1) + "%" : `~${(100 / m).toFixed(1)}%`;
    document.getElementById(`m-${m}`).textContent = est;
  });

  document.getElementById("btn-upgrade").disabled = !(ch > 0 && !spinning);
}

function renderSlots() {
  const my = state.inventory.find(x => x.uid === myUid);
  const t = GIFTS.find(x => x.id === targetId);

  document.getElementById("slot-my-body").innerHTML = my
    ? `<img src="${my.img}"><div class="slot-name">${my.name}</div><div class="slot-price">${my.price} ⭐</div>`
    : `<div class="slot-plus">+</div><div class="slot-hint">Вибери зліва</div>`;

  document.getElementById("slot-target-body").innerHTML = t
    ? `<img src="${t.img}"><div class="slot-name">${t.name}</div><div class="slot-price">${t.price} ⭐</div>`
    : `<div class="slot-plus">+</div><div class="slot-hint">Вибери справа</div>`;
}

function renderGrids() {
  document.getElementById("balance").textContent = state.balance;
  document.getElementById("st-total").textContent = state.total;
  document.getElementById("st-wins").textContent = state.wins;

  const mq = document.getElementById("my-q").value.toLowerCase();
  const mMin = parseFloat(document.getElementById("my-min").value) || 0;
  const mMax = parseFloat(document.getElementById("my-max").value) || Infinity;

  const myList = state.inventory.filter(x => x.name.toLowerCase().includes(mq) && x.price >= mMin && x.price <= mMax);
  document.getElementById("my-grid").innerHTML = myList.map(x => `
    <div class="card ${x.uid === myUid ? "picked" : ""}" onclick="pickMy(${x.uid})">
      <img src="${x.img}" alt="${x.name}">
      <div class="n">${x.name}</div>
      <div class="p">${x.price} ⭐</div>
    </div>
  `).join("") || `<p class="sub">Пусто</p>`;

  const tq = document.getElementById("target-q").value.toLowerCase();
  const tMin = parseFloat(document.getElementById("target-min").value) || 0;
  const tMax = parseFloat(document.getElementById("target-max").value) || Infinity;

  const tList = GIFTS.filter(x => x.name.toLowerCase().includes(tq) && x.price >= tMin && x.price <= tMax);
  document.getElementById("target-grid").innerHTML = tList.map(x => `
    <div class="card ${x.id === targetId ? "picked" : ""}" onclick="pickTarget(${x.id})">
      <img src="${x.img}" alt="${x.name}">
      <div class="n">${x.name}</div>
      <div class="p">${x.price} ⭐</div>
    </div>
  `).join("");

  document.getElementById("profile-grid").innerHTML = state.inventory.map(x => `
    <div class="card" onclick="sellGift(${x.uid})">
      <img src="${x.img}" alt="${x.name}">
      <div class="n">${x.name}</div>
      <div class="p">${x.price} ⭐ · Продати</div>
    </div>
  `).join("") || `<p class="sub">Немає предметів</p>`;
}

function pickMy(uid) {
  if (spinning) return;
  myUid = uid;
  if (activeMult) applyMult(activeMult);
  renderSlots(); renderGrids(); renderRing();
}

function pickTarget(id) {
  if (spinning) return;
  targetId = id;
  activeMult = null;
  document.querySelectorAll(".mult-btn").forEach(b => b.classList.remove("active"));
  renderSlots(); renderGrids(); renderRing();
}

function applyMult(mult) {
  const my = state.inventory.find(x => x.uid === myUid);
  if (!my) return alert("Спочатку вибери свій NFT зліва!");
  activeMult = mult;
  document.querySelectorAll(".mult-btn").forEach(b => b.classList.toggle("active", +b.dataset.mult === mult));
  const goal = my.price * mult;
  const candidates = GIFTS.filter(x => x.price > my.price);
  if (!candidates.length) return;
  const best = candidates.reduce((a, b) => Math.abs(b.price - goal) < Math.abs(a.price - goal) ? b : a);
  targetId = best.id;
  renderSlots(); renderGrids(); renderRing();
}

function sellGift(uid) {
  const item = state.inventory.find(x => x.uid === uid);
  if (!item || !confirm(`Продати ${item.name} за ${item.price} ⭐?`)) return;
  state.balance += item.price;
  state.inventory = state.inventory.filter(x => x.uid !== uid);
  if (myUid === uid) myUid = null;
  save(); renderSlots(); renderGrids(); renderRing();
}

function spinUpgrade() {
  const ch = calcChance();
  const target = GIFTS.find(x => x.id === targetId);
  if (ch <= 0 || !target || spinning) return;

  spinning = true;
  document.getElementById("btn-upgrade").disabled = true;
  document.getElementById("status-line").textContent = "Крутимо...";

  const roll = Math.random() * 100;
  const win = roll <= ch;
  const stopDeg = (roll / 100) * 360;
  const pointer = document.getElementById("pointer-group");

  const finish = () => {
    state.total++;
    state.inventory = state.inventory.filter(x => x.uid !== myUid);
    if (win) {
      state.wins++;
      state.inventory.push({ uid: Date.now(), ...target });
      document.getElementById("status-line").innerHTML = `<span style="color:var(--ok)">УСПІХ! Отримано ${target.name}</span>`;
    } else {
      document.getElementById("status-line").innerHTML = `<span style="color:var(--bad)">НЕУДАЧА! Предмет згорів</span>`;
    }
    myUid = null;
    spinning = false;
    save(); renderSlots(); renderGrids(); renderRing();
  };

  if (instant) {
    pointerDeg = stopDeg;
    pointer.setAttribute("transform", `rotate(${pointerDeg} 130 130)`);
    finish();
    return;
  }

  const startDeg = pointerDeg % 360;
  const targetDeg = pointerDeg + 1440 + ((stopDeg - startDeg + 360) % 360);
  const startTime = performance.now();
  const dur = 2600;

  const frame = (now) => {
    const p = Math.min((now - startTime) / dur, 1);
    const ease = 1 - Math.pow(1 - p, 3);
    const cur = startDeg + (targetDeg - startDeg) * ease;
    pointer.setAttribute("transform", `rotate(${cur % 360} 130 130)`);
    if (p < 1) requestAnimationFrame(frame);
    else { pointerDeg = targetDeg % 360; finish(); }
  };
  requestAnimationFrame(frame);
}

// TABS & FILTERS
document.querySelectorAll(".tab").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach(b => b.classList.remove("active"));
    document.querySelectorAll(".tab-view").forEach(v => v.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById(`tab-${btn.dataset.tab}`).classList.add("active");
  });
});
document.querySelectorAll(".mult-btn").forEach(b => b.addEventListener("click", () => applyMult(+b.dataset.mult)));
document.getElementById("btn-upgrade").addEventListener("click", spinUpgrade);
document.getElementById("btn-instant").addEventListener("click", e => {
  instant = !instant;
  e.currentTarget.classList.toggle("on", instant);
});
["my-q", "my-min", "my-max", "target-q", "target-min", "target-max"].forEach(id => {
  document.getElementById(id).addEventListener("input", renderGrids);
});

// TOPUP + BOT
const modal = document.getElementById("topup-modal");
document.getElementById("open-topup").onclick = () => modal.classList.add("open");
document.getElementById("profile-topup").onclick = () => modal.classList.add("open");
document.getElementById("close-topup").onclick = () => { modal.classList.remove("open"); clearInterval(pollId); };

document.querySelectorAll(".method").forEach(m => {
  m.onclick = () => {
    document.querySelectorAll(".method").forEach(x => x.classList.remove("active"));
    m.classList.add("active");
    const isCard = m.dataset.method === "card";
    document.getElementById("box-stars").style.display = isCard ? "none" : "block";
    document.getElementById("box-card").style.display = isCard ? "block" : "none";
  };
});

document.getElementById("gen-qr").onclick = () => {
  promo = "PAY-" + Math.floor(1000 + Math.random() * 9000);
  document.getElementById("promo-text").textContent = promo;
  document.getElementById("qr-panel").style.display = "block";
  document.getElementById("wait-text").textContent = "Натисни «Оплатив» — запит піде в бота";
  document.getElementById("send-bot").disabled = false;
};

document.getElementById("send-bot").onclick = async () => {
  const amount = parseInt(document.getElementById("topup-amount").value, 10) || 0;
  if (amount < 10) return alert("Мінімум 10 ⭐");

  document.getElementById("send-bot").disabled = true;
  document.getElementById("wait-text").textContent = "Чекаю підтвердження у боті...";

  await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: ADMIN_ID,
      text: `💳 Запит на поповнення\nКод: ${promo}\nСума: ${amount} ⭐`,
      reply_markup: {
        inline_keyboard: [[
          { text: "✅ Прийняти", callback_data: `ok_${promo}_${amount}` },
          { text: "❌ Відхилити", callback_data: `no_${promo}` }
        ]]
      }
    })
  });

  clearInterval(pollId);
  pollId = setInterval(async () => {
    try {
      const r = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/getUpdates?offset=${lastUpdate + 1}`);
      const d = await r.json();
      if (!d.ok) return;
      for (const u of d.result) {
        lastUpdate = u.update_id;
        const data = u.callback_query?.data || "";
        if (data === `ok_${promo}_${amount}`) {
          clearInterval(pollId);
          state.balance += amount;
          save(); renderGrids();
          modal.classList.remove("open");
          alert(`Зараховано ${amount} ⭐`);
        } else if (data === `no_${promo}`) {
          clearInterval(pollId);
          document.getElementById("wait-text").innerHTML = `<span style="color:var(--bad)">Недостатньо коштів</span>`;
          document.getElementById("send-bot").disabled = false;
        }
      }
    } catch (_) {}
  }, 2000);
};

document.getElementById("reset-state").onclick = () => {
  localStorage.removeItem(KEY);
  location.reload();
};

// PARTICLES
(() => {
  const c = document.getElementById("bg-particles");
  const ctx = c.getContext("2d");
  const dots = Array.from({ length: 42 }, () => ({
    x: Math.random(), y: Math.random(), r: 1 + Math.random() * 2, s: 0.0002 + Math.random() * 0.0004
  }));
  const resize = () => { c.width = innerWidth; c.height = innerHeight; };
  resize(); addEventListener("resize", resize);
  const draw = () => {
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.fillStyle = "rgba(0, 245, 212, 0.35)";
    for (const d of dots) {
      d.y = (d.y + d.s) % 1;
      ctx.beginPath();
      ctx.arc(d.x * c.width, d.y * c.height, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
    requestAnimationFrame(draw);
  };
  draw();
})();

renderSlots();
renderGrids();
renderRing();
