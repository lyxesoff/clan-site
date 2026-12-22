(() => {
  const STORAGE_KEY = 'gift_upgrader_single_v1';
  const CATALOG = [
    { id: 'star15', name: 'Mini Star', price: 15 },
    { id: 'star25', name: 'Frost Gift', price: 25 },
    { id: 'neko', name: 'Neko Helmet', price: 45 },
    { id: 'ice', name: 'Ice Crystal', price: 80 },
    { id: 'tongue', name: 'Sharp Tongue', price: 140 },
    { id: 'bigyear', name: 'Big Year', price: 260 },
  ];

  const uid = () => `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

  function loadDB() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch {}
    return { users: {}, currentUser: null };
  }

  function saveDB() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  }

  function createUser(username, password) {
    return {
      username,
      password,
      balance: 100,
      referrals: 0,
      usedPromos: [],
      inventory: [
        { uid: uid(), itemId: 'star15' },
        { uid: uid(), itemId: 'star25' },
        { uid: uid(), itemId: 'neko' },
      ],
      history: [],
    };
  }

  let db = loadDB();
  let selectedFromUid = null;
  let selectedTargetId = CATALOG[2].id;
  let authMode = 'login';
  let wheelAngle = 0;
  let isSpinning = false;

  const wheelEl = document.getElementById('wheel');
  const getUser = () => (db.currentUser ? db.users[db.currentUser] : null);
  const getItem = (id) => CATALOG.find((x) => x.id === id);

  function pushHistory(user, text) {
    user.history.unshift({ id: uid(), text, at: new Date().toLocaleString('ru-RU') });
    user.history = user.history.slice(0, 40);
  }

  function calcChance(fromPrice, toPrice) {
    if (!fromPrice || !toPrice || toPrice <= fromPrice) return 0;
    return Math.max(2, Math.min(85, Math.round((fromPrice / toPrice) * 100 * 0.85 * 10) / 10));
  }

  function setWheelSector(chance) {
    const pct = Math.max(1, Math.min(95, Number(chance) || 1));
    const winDeg = (pct / 100) * 360;
    wheelEl.style.background = `conic-gradient(#22c55e 0deg ${winDeg}deg, #1f293d ${winDeg}deg 360deg)`;
    return winDeg;
  }

  function angleUnderPointer(rot) {
    const norm = ((rot % 360) + 360) % 360;
    return (360 - norm) % 360;
  }

  function spinWheel(chance, duration = 4000) {
    return new Promise((resolve) => {
      if (isSpinning) return;
      isSpinning = true;

      const winDeg = setWheelSector(chance);
      const pad = Math.min(2, winDeg * 0.08);
      const willWin = Math.random() * 100 < chance;

      const targetPointerDeg = willWin
        ? pad + Math.random() * Math.max(0.1, winDeg - pad * 2)
        : (winDeg + pad) + Math.random() * Math.max(0.1, (360 - winDeg) - pad * 2);

      const currentPointerDeg = angleUnderPointer(wheelAngle);
      const delta = (currentPointerDeg - targetPointerDeg + 360) % 360;
      const start = wheelAngle;
      const end = start + 6 * 360 + delta;
      const t0 = performance.now();

      function frame(now) {
        const p = Math.min(1, (now - t0) / duration);
        const ease = 1 - Math.pow(1 - p, 3);
        const cur = start + (end - start) * ease;
        wheelEl.style.transform = `rotate(${cur}deg)`;
        if (p < 1) {
          requestAnimationFrame(frame);
        } else {
          wheelAngle = end % 360;
          wheelEl.style.transform = `rotate(${wheelAngle}deg)`;
          const finalPointerDeg = angleUnderPointer(wheelAngle);
          isSpinning = false;
          resolve({ win: finalPointerDeg < winDeg });
        }
      }
      requestAnimationFrame(frame);
    });
  }

  function renderAll() {
    const user = getUser();
    document.getElementById('authOpenBtn').textContent = user ? `@${user.username}` : 'Войти';
    document.getElementById('balanceView').textContent = `${user ? user.balance : 0} ★`;
    renderUpgrade(user);
    renderInventory(user);
    renderWithdraw(user);
    renderProfile(user);
  }

  function renderUpgrade(user) {
    const fromEl = document.getElementById('fromItems');
    const targetEl = document.getElementById('targetItems');
    const spinBtn = document.getElementById('spinBtn');
    const infoEl = document.getElementById('upgradeInfo');

    fromEl.innerHTML = '';
    const inv = user ? user.inventory : [];
    if (!inv.length) {
      fromEl.innerHTML = '<div class="muted">Нет предметов</div>';
      selectedFromUid = null;
    } else {
      if (!inv.some((x) => x.uid === selectedFromUid)) selectedFromUid = inv[0].uid;
      inv.forEach((slot) => {
        const item = getItem(slot.itemId);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `item-card ${slot.uid === selectedFromUid ? 'selected' : ''}`;
        btn.innerHTML = `<div class="item-name">${item.name}</div><div class="item-price">${item.price} ★</div>`;
        btn.onclick = () => { selectedFromUid = slot.uid; renderUpgrade(user); };
        fromEl.appendChild(btn);
      });
    }

    targetEl.innerHTML = '';
    CATALOG.forEach((item) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `item-card ${item.id === selectedTargetId ? 'selected' : ''}`;
      btn.innerHTML = `<div class="item-name">${item.name}</div><div class="item-price">${item.price} ★</div>`;
      btn.onclick = () => { selectedTargetId = item.id; renderUpgrade(user); };
      targetEl.appendChild(btn);
    });

    const fromSlot = inv.find((x) => x.uid === selectedFromUid);
    const fromItem = fromSlot ? getItem(fromSlot.itemId) : null;
    const targetItem = getItem(selectedTargetId);
    const chance = fromItem && targetItem ? calcChance(fromItem.price, targetItem.price) : 0;

    setWheelSector(chance || 1);
    document.getElementById('chanceView').textContent = `${chance}%`;
    document.getElementById('multView').textContent =
      fromItem && targetItem ? `x${(targetItem.price / fromItem.price).toFixed(2)}` : 'x0.00';

    if (!user) {
      infoEl.textContent = 'Войди в аккаунт, чтобы крутить';
      spinBtn.disabled = true;
    } else if (!fromItem || chance === 0) {
      infoEl.textContent = 'Выбери цель дороже текущего предмета';
      spinBtn.disabled = true;
    } else {
      infoEl.textContent = `${fromItem.name} (${fromItem.price} ★) → ${targetItem.name} (${targetItem.price} ★)`;
      spinBtn.disabled = isSpinning;
    }
  }

  function renderInventory(user) {
    const grid = document.getElementById('inventoryGrid');
    grid.innerHTML = '';
    if (!user || !user.inventory.length) {
      grid.innerHTML = '<div class="muted">Инвентарь пуст</div>';
      return;
    }
    user.inventory.forEach((slot) => {
      const item = getItem(slot.itemId);
      const sellPrice = Math.max(1, Math.floor(item.price * 0.8));
      const card = document.createElement('div');
      card.className = 'item-card';
      card.innerHTML = `
        <div class="item-name">${item.name}</div>
        <div class="item-price">${item.price} ★</div>
        <button type="button" class="btn btn-sm mt full-w">Слить за ${sellPrice} ★</button>
      `;
      card.querySelector('button').onclick = () => {
        user.inventory = user.inventory.filter((x) => x.uid !== slot.uid);
        user.balance += sellPrice;
        pushHistory(user, `Слив: ${item.name} (+${sellPrice} ★)`);
        saveDB();
        renderAll();
      };
      grid.appendChild(card);
    });
  }

  function renderWithdraw(user) {
    const sel = document.getElementById('withdrawItemSelect');
    const hist = document.getElementById('historyList');
    sel.innerHTML = '';
    if (!user) {
      hist.innerHTML = '<div class="muted">Войди в аккаунт</div>';
      return;
    }
    user.inventory.forEach((slot) => {
      const item = getItem(slot.itemId);
      const opt = document.createElement('option');
      opt.value = slot.uid;
      opt.textContent = `${item.name} (${item.price} ★)`;
      sel.appendChild(opt);
    });
    hist.innerHTML = user.history.length
      ? user.history.map((h) => `<div class="history-item"><div>${h.text}</div><div class="muted">${h.at}</div></div>`).join('')
      : '<div class="muted">Операций пока нет</div>';
  }

  function renderProfile(user) {
    const el = document.getElementById('profileStats');
    if (!user) {
      el.innerHTML = '<div class="muted">Вы не вошли в аккаунт</div>';
      return;
    }
    el.innerHTML = `
      <div><b>Аккаунт:</b> @${user.username}</div>
      <div><b>Баланс:</b> ${user.balance} ★</div>
      <div><b>Рефералы:</b> ${user.referrals}</div>
      <div><b>Предметов:</b> ${user.inventory.length}</div>
    `;
  }

  document.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.onclick = () => {
      document.querySelectorAll('.nav-btn').forEach((b) => b.classList.remove('active'));
      document.querySelectorAll('.tab').forEach((t) => t.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(`tab-${btn.dataset.tab}`).classList.add('active');
    };
  });

  document.getElementById('spinBtn').onclick = async () => {
    const user = getUser();
    if (!user || isSpinning) return;
    const fromSlot = user.inventory.find((x) => x.uid === selectedFromUid);
    const fromItem = fromSlot ? getItem(fromSlot.itemId) : null;
    const targetItem = getItem(selectedTargetId);
    if (!fromItem || !targetItem) return;

    const chance = calcChance(fromItem.price, targetItem.price);
    user.inventory = user.inventory.filter((x) => x.uid !== fromSlot.uid);
    selectedFromUid = null;
    saveDB();
    renderAll();

    const resBox = document.getElementById('spinResult');
    resBox.textContent = 'Крутится...';
    resBox.className = 'result-box';

    const { win } = await spinWheel(chance, 4000);
    if (win) {
      user.inventory.push({ uid: uid(), itemId: targetItem.id });
      pushHistory(user, `WIN: ${fromItem.name} → ${targetItem.name} (${chance}%)`);
      resBox.textContent = `ВЫИГРЫШ: ${targetItem.name}`;
      resBox.className = 'result-box win';
    } else {
      pushHistory(user, `LOSE: сгорел ${fromItem.name} (${chance}%)`);
      resBox.textContent = `ПРОИГРЫШ: ${fromItem.name} сгорел`;
      resBox.className = 'result-box lose';
    }
    saveDB();
    renderAll();
  };

  document.getElementById('sellAllBtn').onclick = () => {
    const user = getUser();
    if (!user || !user.inventory.length) return;
    const total = user.inventory.reduce((sum, s) => sum + Math.max(1, Math.floor(getItem(s.itemId).price * 0.8)), 0);
    const count = user.inventory.length;
    user.inventory = [];
    user.balance += total;
    pushHistory(user, `Слив всего (${count} шт.): +${total} ★`);
    saveDB();
    renderAll();
  };

  document.getElementById('withdrawForm').onsubmit = (e) => {
    e.preventDefault();
    const user = getUser();
    const msg = document.getElementById('withdrawMsg');
    if (!user) return (msg.textContent = 'Сначала войди в аккаунт');
    const slot = user.inventory.find((x) => x.uid === document.getElementById('withdrawItemSelect').value);
    if (!slot) return (msg.textContent = 'Выбери предмет');
    const item = getItem(slot.itemId);
    const bypass = document.getElementById('devBypassRules').checked;
    if (!bypass && (item.price < 43 || user.referrals < 4)) {
      msg.textContent = 'Нужно от 43 ★ и 4 реферала';
      msg.className = 'result-box lose';
      return;
    }
    const dest = document.getElementById('withdrawDest').value.trim();
    user.inventory = user.inventory.filter((x) => x.uid !== slot.uid);
    pushHistory(user, `Вывод: ${item.name} → ${dest}`);
    msg.textContent = `Заявка на вывод ${item.name} отправлена`;
    msg.className = 'result-box win';
    saveDB();
    renderAll();
  };

  document.getElementById('topup50Btn').onclick = () => {
    const user = getUser();
    if (!user) return;
    user.balance += 50;
    pushHistory(user, 'Тест пополнение: +50 ★');
    saveDB();
    renderAll();
  };

  document.getElementById('addRefBtn').onclick = () => {
    const user = getUser();
    if (!user) return;
    user.referrals += 1;
    saveDB();
    renderAll();
  };

  document.getElementById('promoBtn').onclick = () => {
    const user = getUser();
    const msg = document.getElementById('promoMsg');
    if (!user) return (msg.textContent = 'Сначала войди');
    const code = document.getElementById('promoInput').value.trim().toUpperCase();
    if (code !== 'START50') return (msg.textContent = 'Неверный промокод');
    if (user.usedPromos.includes(code)) return (msg.textContent = 'Уже активирован');
    user.usedPromos.push(code);
    user.balance += 50;
    pushHistory(user, 'Промокод START50: +50 ★');
    msg.textContent = 'Активировано +50 ★';
    msg.className = 'result-box win';
    saveDB();
    renderAll();
  };

  const modal = document.getElementById('authModal');
  document.getElementById('authOpenBtn').onclick = () => {
    document.getElementById('authError').textContent = '';
    modal.classList.remove('hidden');
  };
  document.getElementById('authCloseBtn').onclick = () => modal.classList.add('hidden');
  document.getElementById('modeLoginBtn').onclick = () => {
    authMode = 'login';
    document.getElementById('authTitle').textContent = 'Вход';
    document.getElementById('modeLoginBtn').classList.add('active');
    document.getElementById('modeRegisterBtn').classList.remove('active');
  };
  document.getElementById('modeRegisterBtn').onclick = () => {
    authMode = 'register';
    document.getElementById('authTitle').textContent = 'Регистрация';
    document.getElementById('modeRegisterBtn').classList.add('active');
    document.getElementById('modeLoginBtn').classList.remove('active');
  };
  document.getElementById('authForm').onsubmit = (e) => {
    e.preventDefault();
    const username = document.getElementById('authUser').value.trim().toLowerCase();
    const password = document.getElementById('authPass').value;
    const err = document.getElementById('authError');
    if (password.length < 4) return (err.textContent = 'Пароль от 4 символов');
    if (authMode === 'register') {
      if (db.users[username]) return (err.textContent = 'Такой логин уже есть');
      db.users[username] = createUser(username, password);
      db.currentUser = username;
    } else {
      const u = db.users[username];
      if (!u || u.password !== password) return (err.textContent = 'Неверный логин или пароль');
      db.currentUser = username;
    }
    saveDB();
    modal.classList.add('hidden');
    renderAll();
  };
  document.getElementById('logoutBtn').onclick = () => {
    db.currentUser = null;
    saveDB();
    renderAll();
  };

  renderAll();
})();
