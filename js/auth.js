window.AuraFit = window.AuraFit || {};

(function () {
  const ACCOUNTS_KEY = 'aurafit360_accounts_v1';
  const SESSION_KEY = 'aurafit360_session_v1';

  function loadAccounts() {
    try {
      return JSON.parse(localStorage.getItem(ACCOUNTS_KEY) || '{}');
    } catch (_) {
      return {};
    }
  }

  function saveAccounts(accounts) {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  }

  function getSession() {
    try {
      return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
    } catch (_) {
      return null;
    }
  }

  function saveSession(session) {
    if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else localStorage.removeItem(SESSION_KEY);
  }

  async function hashPassword(password, salt) {
    const data = new TextEncoder().encode(salt + ':' + password);
    if (window.crypto && window.crypto.subtle) {
      const digest = await window.crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, '0')).join('');
    }
    // Simple deterministic fallback if subtle crypto is unavailable on file://
    let h = 2166136261;
    for (let i = 0; i < data.length; i++) {
      h ^= data[i];
      h = Math.imul(h, 16777619);
    }
    return 'fb_' + (h >>> 0).toString(16);
  }

  function randomSalt() {
    const arr = new Uint8Array(12);
    if (window.crypto && window.crypto.getRandomValues) {
      window.crypto.getRandomValues(arr);
    } else {
      for (let i = 0; i < arr.length; i++) arr[i] = Math.floor(Math.random() * 256);
    }
    return Array.from(arr).map(b => b.toString(16).padStart(2, '0')).join('');
  }

  function getUserStorageKey(email) {
    return 'aurafit360_user_' + btoa(unescape(encodeURIComponent(email.toLowerCase()))).replace(/[^a-zA-Z0-9]/g, '').slice(0, 24);
  }

  let authMode = 'login'; // 'login' | 'signup'

  function applyAuthGate() {
    const session = getSession();
    const loggedIn = Boolean(session && session.email);
    const landing = document.getElementById('landingView');
    const panels = document.querySelectorAll('.tab-panel');

    document.body.classList.toggle('has-sidebar', loggedIn);
    document.body.classList.toggle('no-sidebar', !loggedIn);

    if (loggedIn) {
      if (landing) landing.classList.add('hidden');
      const activeTab = document.querySelector('.nav-tab.active')?.dataset.tab || 'overview';
      panels.forEach(p => p.classList.toggle('active', p.id === 'tab-' + activeTab));
    } else {
      if (window.AuraFit.Exercise?.stopActive) window.AuraFit.Exercise.stopActive();
      const sb = document.getElementById('appSidebar');
      const bd = document.getElementById('sidebarBackdrop');
      if (sb) sb.classList.remove('open');
      if (bd) bd.classList.remove('show');
      if (landing) landing.classList.remove('hidden');
      panels.forEach(p => p.classList.remove('active'));
    }
  }

  function updateHeader() {
    const session = getSession();
    const t = window.AuraFit.I18n ? window.AuraFit.I18n.t : (k) => k;
    const btnOpen = document.getElementById('btnOpenAuth');
    const userChip = document.getElementById('userChip');
    const userNameEl = document.getElementById('userChipName');
    const userAvatar = document.getElementById('userAvatar');
    const btnLogout = document.getElementById('btnLogout');

    if (session && session.email) {
      if (btnOpen) btnOpen.classList.add('hidden');
      if (userChip) userChip.classList.remove('hidden');
      if (userNameEl) userNameEl.textContent = session.name || session.email.split('@')[0];
      if (userAvatar) userAvatar.textContent = (session.name || session.email).charAt(0).toUpperCase();
      if (btnLogout) btnLogout.textContent = t('btn_logout') || 'Log out';
    } else {
      if (btnOpen) {
        btnOpen.classList.remove('hidden');
        btnOpen.textContent = t('btn_login') || 'Log in';
      }
      if (userChip) userChip.classList.add('hidden');
    }
    applyAuthGate();
  }

  function setAuthMode(mode) {
    authMode = mode;
    const t = window.AuraFit.I18n ? window.AuraFit.I18n.t : (k) => k;
    document.querySelectorAll('.auth-tab').forEach(tab => {
      tab.classList.toggle('active', tab.dataset.authMode === mode);
    });
    const nameField = document.getElementById('authNameField');
    const submitBtn = document.getElementById('btnAuthSubmit');
    const errorEl = document.getElementById('authError');
    if (nameField) nameField.classList.toggle('hidden', mode !== 'signup');
    if (submitBtn) submitBtn.textContent = mode === 'signup' ? (t('auth_signup') || 'Create Account') : (t('auth_login') || 'Log In');
    if (errorEl) { errorEl.textContent = ''; errorEl.classList.add('hidden'); }
  }

  function showError(msg) {
    const el = document.getElementById('authError');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
  }

  function refreshAllViewsAfterAuth() {
    if (window.AuraFit.App) {
      window.AuraFit.App.applyTheme(window.AuraFit.Store.state.settings.theme || 'dark');
      if (window.AuraFit.I18n) window.AuraFit.I18n.applyLanguage(window.AuraFit.Store.state.settings.lang || 'en');
      window.AuraFit.App.updateAiStatusBadge();
    }
    if (window.AuraFit.Scanner) window.AuraFit.Scanner.syncAll && window.AuraFit.Scanner.syncAll();
    if (window.AuraFit.Nutrition) window.AuraFit.Nutrition.renderAll();
    if (window.AuraFit.Exercise) window.AuraFit.Exercise.renderHistory && window.AuraFit.Exercise.renderHistory();
    if (window.AuraFit.Profile) window.AuraFit.Profile.renderProfilePage();
    if (window.AuraFit.Leaderboard) window.AuraFit.Leaderboard.render();
    if (window.AuraFit.App) window.AuraFit.App.refreshOverview();
    updateHeader();
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const email = (document.getElementById('authEmail').value || '').trim().toLowerCase();
    const password = document.getElementById('authPassword').value || '';
    const name = (document.getElementById('authName').value || '').trim();

    if (!email || !email.includes('@')) {
      showError('Please enter a valid email address.');
      return;
    }
    if (password.length < 4) {
      showError('Password must be at least 4 characters.');
      return;
    }

    const accounts = loadAccounts();

    if (authMode === 'signup') {
      if (!name) {
        showError('Please enter your name.');
        return;
      }
      if (accounts[email]) {
        showError('An account with this email already exists. Switch to Log In.');
        return;
      }
      const salt = randomSalt();
      const hash = await hashPassword(password, salt);
      const storageKey = getUserStorageKey(email);
      accounts[email] = {
        name,
        email,
        salt,
        hash,
        storageKey,
        createdAt: new Date().toISOString()
      };
      saveAccounts(accounts);
      saveSession({ name, email, storageKey });
      window.AuraFit.Store.switchStorageKey(storageKey);
      document.getElementById('authModal').classList.add('hidden');
      window.AuraFit.Store.toast('Account created! Signed in as ' + name + '.');
      refreshAllViewsAfterAuth();
    } else {
      const acc = accounts[email];
      if (!acc) {
        showError('No account found for that email. Please Sign Up first.');
        return;
      }
      const hash = await hashPassword(password, acc.salt);
      if (hash !== acc.hash) {
        showError('Incorrect password. Please try again.');
        return;
      }
      saveSession({ name: acc.name, email: acc.email, storageKey: acc.storageKey });
      window.AuraFit.Store.switchStorageKey(acc.storageKey);
      document.getElementById('authModal').classList.add('hidden');
      window.AuraFit.Store.toast('Welcome back, ' + acc.name + '!');
      refreshAllViewsAfterAuth();
    }
  }

  function logout() {
    saveSession(null);
    window.AuraFit.Store.switchStorageKey('aurafit360_state_v1');
    updateHeader();
    refreshAllViewsAfterAuth();
    window.AuraFit.Store.toast('You have been logged out (switched to Guest mode).');
  }

  function openModal(mode) {
    setAuthMode(mode || 'login');
    document.getElementById('authEmail').value = '';
    document.getElementById('authPassword').value = '';
    document.getElementById('authName').value = '';
    document.getElementById('authModal').classList.remove('hidden');
  }

  function init() {
    const session = getSession();
    if (session && session.storageKey) {
      window.AuraFit.Store.switchStorageKey(session.storageKey);
    }

    const btnOpen = document.getElementById('btnOpenAuth');
    if (btnOpen) btnOpen.addEventListener('click', () => openModal('login'));

    const btnLandingLogin = document.getElementById('btnLandingLogin');
    if (btnLandingLogin) btnLandingLogin.addEventListener('click', () => openModal('login'));

    const btnLandingSignup = document.getElementById('btnLandingSignup');
    if (btnLandingSignup) btnLandingSignup.addEventListener('click', () => openModal('signup'));

    const btnLogout = document.getElementById('btnLogout');
    if (btnLogout) btnLogout.addEventListener('click', logout);

    const btnClose = document.getElementById('btnCloseAuth');
    if (btnClose) btnClose.addEventListener('click', () => document.getElementById('authModal').classList.add('hidden'));

    const modal = document.getElementById('authModal');
    if (modal) {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.classList.add('hidden');
      });
    }

    document.querySelectorAll('.auth-tab').forEach(tab => {
      tab.addEventListener('click', () => setAuthMode(tab.dataset.authMode));
    });

    const form = document.getElementById('authForm');
    if (form) form.addEventListener('submit', handleSubmit);

    updateHeader();
  }

  window.AuraFit.Auth = { init, getSession, logout, openModal, updateHeader, applyAuthGate };
})();
