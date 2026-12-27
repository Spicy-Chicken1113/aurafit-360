window.AuraFit = window.AuraFit || {};

(function () {
  function switchTab(tabId) {
    document.querySelectorAll('.nav-tab').forEach(btn => {
      const active = btn.dataset.tab === tabId;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    document.querySelectorAll('.tab-panel').forEach(panel => {
      panel.classList.toggle('active', panel.id === 'tab-' + tabId);
    });
    if (tabId !== 'exercise' && window.AuraFit.Exercise) {
      window.AuraFit.Exercise.stopActive();
    }
    const sb = document.getElementById('appSidebar');
    const bd = document.getElementById('sidebarBackdrop');
    if (sb) sb.classList.remove('open');
    if (bd) bd.classList.remove('show');
    if (tabId === 'overview') refreshOverview();
    if (tabId === 'profile' && window.AuraFit.Profile) window.AuraFit.Profile.renderProfilePage();
    if (tabId === 'leaderboard' && window.AuraFit.Leaderboard) window.AuraFit.Leaderboard.render();
  }

  function updateThemeButton() {
    const theme = window.AuraFit.Store.state.settings.theme || 'dark';
    const icon = document.getElementById('themeIcon');
    const guestIcon = document.getElementById('guestThemeIcon');
    const label = document.getElementById('themeLabel');
    if (icon) icon.textContent = theme === 'light' ? '☾' : '☀';
    if (guestIcon) guestIcon.textContent = theme === 'light' ? '☾' : '☀';
    if (label) {
      label.textContent = window.AuraFit.I18n
        ? window.AuraFit.I18n.t(theme === 'light' ? 'theme_dark' : 'theme_light')
        : (theme === 'light' ? 'Dark' : 'Light');
    }
  }

  function applyTheme(theme) {
    const target = theme === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', target);
    window.AuraFit.Store.state.settings.theme = target;
    window.AuraFit.Store.save();
    updateThemeButton();
    refreshOverview();
  }

  function updateAiStatusBadge() {
    const dot = document.getElementById('aiStatusDot');
    const label = document.getElementById('aiStatusLabel');
    const t = window.AuraFit.I18n ? window.AuraFit.I18n.t : (k) => k;
    if (window.AuraFit.Gemini.isConfigured()) {
      dot.classList.add('connected');
      label.textContent = t('ai_connected');
    } else {
      dot.classList.remove('connected');
      label.textContent = t('ai_local');
    }
  }

  function refreshOverview() {
    const { state } = window.AuraFit.Store;
    const m = window.AuraFit.Metrics.computeMetrics(state.profile);
    const waterCups = window.AuraFit.Store.getWaterToday();
    const meals = window.AuraFit.Store.getMealsToday();
    const calToday = meals.reduce((s, x) => s + (x.cal || 0), 0);
    const workoutsToday = window.AuraFit.Store.getWorkoutsToday();
    const repsToday = workoutsToday.reduce((s, w) => s + (w.reps || 0), 0);

    // BMI Ring (circumference 2*pi*74 = 465)
    document.getElementById('overviewBmiValue').textContent = m.bmi.toFixed(1);
    const catEl = document.getElementById('overviewBmiCat');
    catEl.textContent = m.category;
    catEl.className = 'badge ' + m.badgeClass;

    const arc = document.getElementById('overviewBmiArc');
    const pct = Math.max(0.08, Math.min(1, (m.bmi - 14) / 22));
    arc.style.strokeDashoffset = String(Math.round(465 * (1 - pct)));
    arc.style.stroke = m.category === 'Healthy' ? '#3d8b80' : m.category === 'Underweight' ? '#4b7ea3' : m.category === 'Overweight' ? '#b58335' : '#a85662';

    // KPI Cards
    const bf = state.lastBodyAnalysis?.bodyFatPct || m.bodyFatPct;
    document.getElementById('kpiBodyFat').textContent = bf + '%';
    document.getElementById('kpiBodyShape').textContent = state.lastBodyAnalysis?.bodyShape || m.bodyShape;

    document.getElementById('kpiWaterCups').textContent = waterCups;
    document.getElementById('kpiWaterGoal').textContent = m.waterCups;
    document.getElementById('kpiWaterTargetTag').textContent = 'Target ' + m.waterCups + ' cups';
    document.getElementById('kpiWaterBar').style.width = Math.min(100, (waterCups / m.waterCups) * 100) + '%';

    document.getElementById('kpiCalories').textContent = calToday.toLocaleString();
    document.getElementById('kpiTdeeTag').textContent = 'TDEE ' + m.tdee.toLocaleString();
    document.getElementById('kpiCalBar').style.width = Math.min(100, (calToday / m.tdee) * 100) + '%';

    document.getElementById('kpiRepsToday').textContent = repsToday;
    document.getElementById('kpiWorkoutTime').textContent = workoutsToday.length + ' verified session(s)';

    // Habits preview
    const habitsWrap = document.getElementById('overviewHabits');
    if (window.AuraFit.Nutrition) {
      const { habits } = window.AuraFit.Nutrition.computeHabitSuggestions();
      habitsWrap.innerHTML = habits.slice(0, 3).map(h => `
        <div class="habit-item ${h.cls}">
          <strong>${h.title}</strong>
          <p>${h.text}</p>
        </div>
      `).join('');
    }

    // Timeline preview
    const tl = document.getElementById('overviewTimeline');
    if (!state.timeline.length) {
      tl.innerHTML = `<div class="empty-state"><p class="tiny">No activity logged yet. Try a 360° scan, log a cup of water, or test Jumping Jacks in Exercise Cam!</p></div>`;
    } else {
      tl.innerHTML = state.timeline.slice(0, 5).map(item => `
        <div class="timeline-item">
          <strong>${item.title}</strong>
          <div class="meal-item-meta">${item.detail} • ${item.time}</div>
        </div>
      `).join('');
    }
  }

  function initSettingsModal() {
    const modal = document.getElementById('settingsModal');
    const keyInput = document.getElementById('inputGeminiKey');
    const modelInput = document.getElementById('inputGeminiModel');

    document.getElementById('btnOpenSettings').addEventListener('click', () => {
      keyInput.value = window.AuraFit.Store.state.settings.geminiApiKey || '';
      modelInput.value = window.AuraFit.Store.state.settings.geminiModel || 'gemini-helium';
      modal.classList.remove('hidden');
    });

    document.getElementById('btnCloseSettings').addEventListener('click', () => modal.classList.add('hidden'));
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.classList.add('hidden');
    });

    document.getElementById('btnSaveSettings').addEventListener('click', () => {
      window.AuraFit.Store.state.settings.geminiApiKey = keyInput.value.trim();
      window.AuraFit.Store.state.settings.geminiModel = modelInput.value;
      window.AuraFit.Store.save();
      updateAiStatusBadge();
      modal.classList.add('hidden');
      window.AuraFit.Store.toast(window.AuraFit.Gemini.isConfigured() ? 'Gemini AI connected!' : 'Saved Smart Local Mode.');
    });

    document.getElementById('btnClearGeminiKey').addEventListener('click', () => {
      window.AuraFit.Store.state.settings.geminiApiKey = '';
      keyInput.value = '';
      window.AuraFit.Store.save();
      updateAiStatusBadge();
      window.AuraFit.Store.toast('Gemini key removed. Running in Smart Local Mode.');
    });
  }

  function init() {
    document.querySelectorAll('.nav-tab').forEach(btn => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });
    document.querySelectorAll('[data-jump]').forEach(btn => {
      btn.addEventListener('click', () => switchTab(btn.dataset.jump));
    });

    if (window.AuraFit.Auth) window.AuraFit.Auth.init();
    initSettingsModal();
    applyTheme(window.AuraFit.Store.state.settings.theme || 'dark');

    const themeBtn = document.getElementById('btnToggleTheme');
    const guestThemeBtn = document.getElementById('btnGuestTheme');
    const toggleThemeFn = () => {
      const current = window.AuraFit.Store.state.settings.theme || 'dark';
      applyTheme(current === 'dark' ? 'light' : 'dark');
    };
    if (themeBtn) themeBtn.addEventListener('click', toggleThemeFn);
    if (guestThemeBtn) guestThemeBtn.addEventListener('click', toggleThemeFn);

    const langSelect = document.getElementById('langSelect');
    const guestLangSelect = document.getElementById('guestLangSelect');
    const savedLang = window.AuraFit.Store.state.settings.lang || 'en';
    const onLangChange = (e) => {
      const nextLang = e.target.value;
      window.AuraFit.Store.state.settings.lang = nextLang;
      window.AuraFit.Store.save();
      if (window.AuraFit.I18n) window.AuraFit.I18n.applyLanguage(nextLang);
    };
    if (langSelect) { langSelect.value = savedLang; langSelect.addEventListener('change', onLangChange); }
    if (guestLangSelect) { guestLangSelect.value = savedLang; guestLangSelect.addEventListener('change', onLangChange); }
    if (window.AuraFit.I18n) window.AuraFit.I18n.applyLanguage(savedLang);

    const mobileBtn = document.getElementById('btnMobileMenu');
    const backdrop = document.getElementById('sidebarBackdrop');
    const sidebar = document.getElementById('appSidebar');
    if (mobileBtn && sidebar && backdrop) {
      mobileBtn.addEventListener('click', () => {
        sidebar.classList.toggle('open');
        backdrop.classList.toggle('show');
      });
      backdrop.addEventListener('click', () => {
        sidebar.classList.remove('open');
        backdrop.classList.remove('show');
      });
    }

    updateAiStatusBadge();

    window.AuraFit.Scanner.init();
    window.AuraFit.Symptoms.init();
    window.AuraFit.Nutrition.init();
    window.AuraFit.Exercise.init();
    if (window.AuraFit.Profile) window.AuraFit.Profile.init();
    if (window.AuraFit.Leaderboard) window.AuraFit.Leaderboard.init();
    refreshOverview();
  }

  window.AuraFit.App = { init, switchTab, refreshOverview, applyTheme, updateThemeButton, updateAiStatusBadge };

  document.addEventListener('DOMContentLoaded', init);
})();
