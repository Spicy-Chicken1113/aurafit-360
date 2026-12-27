window.AuraFit = window.AuraFit || {};

(function () {
  let activeStorageKey = 'aurafit360_state_v1';

  function todayKey() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function defaultState() {
    return {
      unit: 'metric',
      profile: {
        heightCm: 175,
        weightKg: 69,
        age: 28,
        sex: 'male',
        activity: 1.375
      },
      scans: {
        front: null,
        right: null,
        back: null,
        left: null
      },
      lastBodyAnalysis: null,
      waterByDate: {},
      mealsByDate: {},
      symptomsHistory: [],
      workouts: [],
      timeline: [],
      settings: {
        geminiApiKey: '',
        geminiModel: 'gemini-helium',
        theme: 'dark',
        lang: 'en'
      }
    };
  }

  function load(key) {
    try {
      const raw = localStorage.getItem(key || activeStorageKey);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      return Object.assign(defaultState(), parsed, {
        profile: Object.assign(defaultState().profile, parsed.profile || {}),
        scans: Object.assign(defaultState().scans, parsed.scans || {}),
        settings: Object.assign(defaultState().settings, parsed.settings || {})
      });
    } catch (e) {
      return defaultState();
    }
  }

  const state = load(activeStorageKey);

  function switchStorageKey(newKey) {
    activeStorageKey = newKey || 'aurafit360_state_v1';
    const next = load(activeStorageKey);
    Object.keys(state).forEach(k => delete state[k]);
    Object.assign(state, next);
  }

  function save() {
    try {
      localStorage.setItem(activeStorageKey, JSON.stringify(state));
    } catch (e) {
      // If images exceed localStorage quota, save state without raw base64 scans
      try {
        const light = Object.assign({}, state, {
          scans: { front: null, right: null, back: null, left: null }
        });
        localStorage.setItem(activeStorageKey, JSON.stringify(light));
      } catch (_) {}
    }
  }

  function addTimeline(type, title, detail) {
    state.timeline.unshift({
      id: Date.now() + Math.random(),
      type,
      title,
      detail,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    });
    state.timeline = state.timeline.slice(0, 12);
    save();
  }

  function getWaterToday() {
    return state.waterByDate[todayKey()] || 0;
  }

  function setWaterToday(cups) {
    state.waterByDate[todayKey()] = Math.max(0, Math.min(30, cups));
    save();
  }

  function getMealsToday() {
    return state.mealsByDate[todayKey()] || [];
  }

  function addMealToday(meal) {
    const k = todayKey();
    if (!state.mealsByDate[k]) state.mealsByDate[k] = [];
    state.mealsByDate[k].unshift(meal);
    save();
  }

  function removeMealToday(id) {
    const k = todayKey();
    state.mealsByDate[k] = (state.mealsByDate[k] || []).filter(m => m.id !== id);
    save();
  }

  function clearTodayLogs() {
    const k = todayKey();
    state.waterByDate[k] = 0;
    state.mealsByDate[k] = [];
    save();
  }

  function getWorkoutsToday() {
    const k = todayKey();
    return state.workouts.filter(w => w.date === k);
  }

  function addWorkout(workout) {
    state.workouts.unshift(Object.assign({ date: todayKey(), id: Date.now() }, workout));
    state.workouts = state.workouts.slice(0, 30);
    save();
  }

  function removeWorkout(id) {
    state.workouts = state.workouts.filter(w => String(w.id) !== String(id));
    save();
  }

  function clearWorkouts() {
    state.workouts = [];
    save();
  }

  function toast(msg) {
    const wrap = document.getElementById('toastContainer');
    if (!wrap) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.25s ease';
      setTimeout(() => el.remove(), 260);
    }, 3200);
  }

  window.AuraFit.Store = {
    state,
    save,
    switchStorageKey,
    todayKey,
    addTimeline,
    getWaterToday,
    setWaterToday,
    getMealsToday,
    addMealToday,
    removeMealToday,
    clearTodayLogs,
    getWorkoutsToday,
    addWorkout,
    removeWorkout,
    clearWorkouts,
    toast
  };
})();
