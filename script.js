const USERS_KEY = "nft_upgrader_users";
const SESSION_KEY = "nft_upgrader_current_user_id";

let currentEditField = null; // 'username' | 'tgId'

function getUsers() {
  try {
    return JSON.parse(localStorage.getItem(USERS_KEY)) || [];
  } catch {
    return [];
  }
}

function saveUsers(users) {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

function getCurrentUser() {
  const id = localStorage.getItem(SESSION_KEY);
  if (!id) return null;
  return getUsers().find(u => u.id === id) || null;
}

function showError(elId, msg) {
  const el = document.getElementById(elId);
  el.textContent = msg;
  el.classList.remove("hidden");
}

function hideError(elId) {
  const el = document.getElementById(elId);
  el.textContent = "";
  el.classList.add("hidden");
}

function normalizeUsername(val) {
  return val.trim().replace(/^@+/, "");
}

function switchAuthTab(tab) {
  hideError("auth-error");
  const isLogin = tab === "login";
  document.getElementById("tab-login-btn").classList.toggle("active", isLogin);
  document.getElementById("tab-reg-btn").classList.toggle("active", !isLogin);
  document.getElementById("login-form").classList.toggle("hidden", !isLogin);
  document.getElementById("register-form").classList.toggle("hidden", isLogin);
}

// РЕГИСТРАЦИЯ
function handleRegister(e) {
  e.preventDefault();
  hideError("auth-error");

  const username = normalizeUsername(document.getElementById("reg-username").value);
  const tgId = document.getElementById("reg-tgid").value.trim();
  const password = document.getElementById("reg-password").value;

  if (username.length < 3) {
    return showError("auth-error", "Username должен быть минимум 3 символа.");
  }
  if (!/^\d{5,15}$/.test(tgId)) {
    return showError("auth-error", "Telegram ID должен состоять только из цифр (5–15 символов).");
  }
  if (password.length < 4) {
    return showError("auth-error", "Пароль минимум 4 символа.");
  }

  const users = getUsers();
  const lower = username.toLowerCase();

  if (users.some(u => u.username.toLowerCase() === lower)) {
    return showError("auth-error", "Такой Username уже занят.");
  }
  if (users.some(u => u.tgId === tgId)) {
    return showError("auth-error", "Этот Telegram ID уже зарегистрирован.");
  }

  const newUser = {
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
    username,
    tgId,
    password,
    balance: 0
  };

  users.push(newUser);
  saveUsers(users);
  localStorage.setItem(SESSION_KEY, newUser.id);
  renderApp();
}

// ВХОД (по username ИЛИ tgId + пароль)
function handleLogin(e) {
  e.preventDefault();
  hideError("auth-error");

  const rawId = document.getElementById("login-identifier").value.trim();
  const password = document.getElementById("login-password").value;
  const cleanUser = normalizeUsername(rawId).toLowerCase();

  const users = getUsers();
  const user = users.find(
    u => u.username.toLowerCase() === cleanUser || u.tgId === rawId
  );

  if (!user) {
    return showError("auth-error", "Аккаунт с таким Username или Telegram ID не найден.");
  }
  if (user.password !== password) {
    return showError("auth-error", "Неверный пароль.");
  }

  localStorage.setItem(SESSION_KEY, user.id);
  renderApp();
}

function logout() {
  localStorage.removeItem(SESSION_KEY);
  document.getElementById("login-form").reset();
  document.getElementById("register-form").reset();
  renderApp();
}

// ВКЛАДКИ
function switchPage(page) {
  const isUpgrader = page === "upgrader";
  document.getElementById("nav-upgrader").classList.toggle("active", isUpgrader);
  document.getElementById("nav-profile").classList.toggle("active", !isUpgrader);
  document.getElementById("page-upgrader").classList.toggle("hidden", !isUpgrader);
  document.getElementById("page-profile").classList.toggle("hidden", isUpgrader);
}

// СМЕНА USERNAME / TG ID С ПОДТВЕРЖДЕНИЕМ ПАРОЛЯ
function openEditModal(field) {
  currentEditField = field;
  hideError("edit-error");

  const user = getCurrentUser();
  if (!user) return;

  const title = document.getElementById("edit-modal-title");
  const input = document.getElementById("edit-new-value");
  const passInput = document.getElementById("edit-confirm-pass");

  passInput.value = "";
  if (field === "username") {
    title.textContent = "Изменить Username";
    input.placeholder = "Новый Username";
    input.value = user.username;
    input.removeAttribute("inputmode");
  } else {
    title.textContent = "Изменить Telegram ID";
    input.placeholder = "Новый Telegram ID (цифры)";
    input.value = user.tgId;
    input.setAttribute("inputmode", "numeric");
  }

  document.getElementById("edit-modal").classList.remove("hidden");
}

function closeEditModal() {
  document.getElementById("edit-modal").classList.add("hidden");
  currentEditField = null;
}

function handleEditSubmit(e) {
  e.preventDefault();
  hideError("edit-error");

  const users = getUsers();
  const idx = users.findIndex(u => u.id === localStorage.getItem(SESSION_KEY));
  if (idx === -1) return;

  const user = users[idx];
  const newValueRaw = document.getElementById("edit-new-value").value.trim();
  const confirmPass = document.getElementById("edit-confirm-pass").value;

  if (confirmPass !== user.password) {
    return showError("edit-error", "Неверный пароль от аккаунта.");
  }

  if (currentEditField === "username") {
    const newUsername = normalizeUsername(newValueRaw);
    if (newUsername.length < 3) {
      return showError("edit-error", "Username должен быть минимум 3 символа.");
    }
    const taken = users.some(
      (u, i) => i !== idx && u.username.toLowerCase() === newUsername.toLowerCase()
    );
    if (taken) {
      return showError("edit-error", "Такой Username уже занят.");
    }
    user.username = newUsername;
  } else if (currentEditField === "tgId") {
    if (!/^\d{5,15}$/.test(newValueRaw)) {
      return showError("edit-error", "Telegram ID должен содержать только цифры (5–15 символов).");
    }
    const taken = users.some((u, i) => i !== idx && u.tgId === newValueRaw);
    if (taken) {
      return showError("edit-error", "Этот Telegram ID уже занят.");
    }
    user.tgId = newValueRaw;
  }

  users[idx] = user;
  saveUsers(users);
  closeEditModal();
  renderApp();
}

// МОДАЛКА ПОПОЛНЕНИЯ
function openTopupModal() {
  document.getElementById("topup-modal").classList.remove("hidden");
}

function closeTopupModal() {
  document.getElementById("topup-modal").classList.add("hidden");
}

// РЕНДЕР
function renderApp() {
  const user = getCurrentUser();
  const authScreen = document.getElementById("auth-screen");
  const appScreen = document.getElementById("app-screen");

  if (!user) {
    authScreen.classList.remove("hidden");
    appScreen.classList.add("hidden");
    return;
  }

  authScreen.classList.add("hidden");
  appScreen.classList.remove("hidden");

  document.getElementById("header-nick").textContent = "@" + user.username;
  document.getElementById("header-balance").textContent = user.balance;
  document.getElementById("profile-username").textContent = "@" + user.username;
  document.getElementById("profile-tgid").textContent = user.tgId;
  document.getElementById("profile-balance").textContent = user.balance;
}

renderApp();
