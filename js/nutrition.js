window.AuraFit = window.AuraFit || {};

(function () {
  const FOOD_DB = [
    { kw: ['egg', 'omelet', 'omelette'], cal: 155, p: 13, c: 1, f: 11, tag: 'protein' },
    { kw: ['chicken', 'turkey'], cal: 220, p: 32, c: 0, f: 8, tag: 'protein' },
    { kw: ['salmon', 'tuna', 'fish'], cal: 240, p: 28, c: 0, f: 14, tag: 'healthy_fat' },
    { kw: ['yogurt', 'greek yogurt'], cal: 130, p: 15, c: 9, f: 3, tag: 'protein' },
    { kw: ['rice', 'bowl'], cal: 210, p: 4, c: 45, f: 1, tag: 'carb' },
    { kw: ['oatmeal', 'oats'], cal: 180, p: 6, c: 32, f: 3, tag: 'fiber' },
    { kw: ['toast', 'bread', 'bagel'], cal: 140, p: 5, c: 26, f: 2, tag: 'carb' },
    { kw: ['salad', 'broccoli', 'spinach', 'greens', 'veggie', 'vegetable'], cal: 75, p: 4, c: 12, f: 1, tag: 'fiber' },
    { kw: ['avocado', 'olive oil', 'almond', 'nuts'], cal: 160, p: 3, c: 6, f: 14, tag: 'healthy_fat' },
    { kw: ['banana', 'apple', 'berries', 'fruit'], cal: 95, p: 1, c: 24, f: 0, tag: 'fiber' },
    { kw: ['ramen', 'instant noodle', 'noodles'], cal: 460, p: 10, c: 62, f: 19, tag: 'sodium' },
    { kw: ['soda', 'cola', 'energy drink', 'milkshake', 'boba'], cal: 190, p: 0, c: 48, f: 0, tag: 'sugar' },
    { kw: ['pizza', 'burger', 'fries'], cal: 520, p: 20, c: 54, f: 24, tag: 'sodium' },
    { kw: ['coffee', 'espresso', 'latte'], cal: 60, p: 2, c: 6, f: 2, tag: 'caffeine' },
    { kw: ['pasta', 'spaghetti'], cal: 310, p: 11, c: 58, f: 3, tag: 'carb' },
    { kw: ['protein shake', 'whey'], cal: 160, p: 28, c: 6, f: 2, tag: 'protein' }
  ];

  function parseFoodLocal(text, portion) {
    const lower = text.toLowerCase();
    let cal = 0, p = 0, c = 0, f = 0;
    const flags = new Set();
    let matched = 0;

    FOOD_DB.forEach(item => {
      if (item.kw.some(k => lower.includes(k))) {
        cal += item.cal;
        p += item.p;
        c += item.c;
        f += item.f;
        flags.add(item.tag);
        matched++;
      }
    });

    if (matched === 0) {
      cal = 320; p = 14; c = 38; f = 11;
    }

    return {
      cal: Math.round(cal * portion),
      protein: Math.round(p * portion),
      carbs: Math.round(c * portion),
      fat: Math.round(f * portion),
      flags: Array.from(flags)
    };
  }

  function renderWater() {
    const { state } = window.AuraFit.Store;
    const m = window.AuraFit.Metrics.computeMetrics(state.profile);
    const cups = window.AuraFit.Store.getWaterToday();
    const goal = m.waterCups;
    const pct = Math.min(100, Math.round((cups / goal) * 100));

    document.getElementById('waterFill').style.height = pct + '%';
    document.getElementById('waterCupsBig').textContent = cups;
    document.getElementById('waterGoalBig').textContent = goal;
    document.getElementById('waterMlText').textContent = (cups * 250).toLocaleString() + ' / ' + (goal * 250).toLocaleString() + ' ml';

    const badge = document.getElementById('waterStatusBadge');
    const advice = document.getElementById('waterAdviceLine');
    if (cups >= goal) {
      badge.textContent = 'Goal Reached! 🎉';
      badge.className = 'badge badge-good';
      advice.textContent = 'Great hydration today! Keep sipping lightly if you exercise.';
    } else if (cups >= Math.ceil(goal * 0.6)) {
      badge.textContent = 'On Track';
      badge.className = 'badge badge-info';
      advice.textContent = `Only ${goal - cups} cup(s) left to reach your personalized ${goal}-cup target.`;
    } else {
      badge.textContent = 'Needs Water';
      badge.className = 'badge badge-warn';
      advice.textContent = `Try drinking 1 cup now—you are ${goal - cups} cup(s) below your daily goal.`;
    }

    const grid = document.getElementById('waterCupsGrid');
    const totalSlots = Math.max(goal, cups);
    let html = '';
    for (let i = 1; i <= totalSlots; i++) {
      html += `<button class="cup-dot ${i <= cups ? 'filled' : ''}" data-cup="${i}" title="Set to ${i} cup(s)">💧</button>`;
    }
    grid.innerHTML = html;
    grid.querySelectorAll('.cup-dot').forEach(btn => {
      btn.addEventListener('click', () => {
        window.AuraFit.Store.setWaterToday(Number(btn.dataset.cup));
        renderAll();
      });
    });
  }

  function computeHabitSuggestions() {
    const { state } = window.AuraFit.Store;
    const m = window.AuraFit.Metrics.computeMetrics(state.profile);
    const cups = window.AuraFit.Store.getWaterToday();
    const meals = window.AuraFit.Store.getMealsToday();
    const workoutsToday = window.AuraFit.Store.getWorkoutsToday();
    const totals = meals.reduce((acc, item) => ({
      cal: acc.cal + item.cal,
      protein: acc.protein + item.protein,
      carbs: acc.carbs + item.carbs,
      fat: acc.fat + item.fat,
      flags: acc.flags.concat(item.flags || [])
    }), { cal: 0, protein: 0, carbs: 0, fat: 0, flags: [] });

    const habits = [];

    if (cups < Math.ceil(m.waterCups * 0.5)) {
      habits.push({
        cls: 'water',
        title: `Hydration Boost: Drink ${Math.max(2, Math.ceil((m.waterCups - cups) / 2))} cups next`,
        text: `You logged ${cups}/${m.waterCups} cups. Better hydration reduces headaches, boosts focus, and keeps your energy steady.`
      });
    } else if (cups >= m.waterCups) {
      habits.push({
        cls: '',
        title: 'Hydration Streak Unlocked',
        text: `You hit your personalized ${m.waterCups}-cup water goal! Maintain this steady pacing tomorrow.`
      });
    }

    if (totals.flags.includes('sodium')) {
      habits.push({
        cls: 'warn',
        title: 'Balance High-Sodium Meals',
        text: 'You logged a saltier meal today. Add an extra cup of water and potassium-rich produce (banana, spinach, or avocado) to balance fluids.'
      });
    }

    if (totals.flags.includes('sugar')) {
      habits.push({
        cls: 'warn',
        title: 'Smart Drink Swap',
        text: 'Swap sugary drinks for sparkling water with lemon or unsweetened tea to avoid energy crashes later today.'
      });
    }

    if (meals.length > 0 && totals.protein < m.proteinGoalG * 0.65) {
      habits.push({
        cls: '',
        title: `Add More Protein (${totals.protein}g / ${m.proteinGoalG}g)`,
        text: 'Try Greek yogurt, eggs, tofu, beans, or chicken in your next meal to support lean muscle recovery and satiety.'
      });
    }

    if (meals.length > 0 && !totals.flags.includes('fiber')) {
      habits.push({
        cls: '',
        title: 'Add a Fiber & Color Boost',
        text: 'Include berries, oats, broccoli, or leafy greens with your next meal for smoother digestion and lasting fullness.'
      });
    }

    if (workoutsToday.length === 0) {
      habits.push({
        cls: 'water',
        title: 'Quick 2-Minute Movement Habit',
        text: 'No camera-verified exercise logged today yet. Knock out 20 Jumping Jacks in the Exercise Cam tab to wake up your circulation!'
      });
    } else {
      const totalReps = workoutsToday.reduce((s, w) => s + (w.reps || 0), 0);
      habits.push({
        cls: '',
        title: `Active Today: ${totalReps} Verified Reps`,
        text: 'Awesome job moving your body! Refuel with water and a balanced protein snack.'
      });
    }

    if (habits.length < 2) {
      habits.push({
        cls: '',
        title: 'Consistent Meal Timing',
        text: 'Log your breakfast, lunch, dinner, and water intake to unlock sharper personalized habit recommendations.'
      });
    }

    return { habits, totals, m };
  }

  function renderMealsAndMacros() {
    const { habits, totals, m } = computeHabitSuggestions();
    const meals = window.AuraFit.Store.getMealsToday();

    document.getElementById('macroCal').textContent = `${totals.cal.toLocaleString()} / ${m.tdee.toLocaleString()}`;
    document.getElementById('macroProt').textContent = `${totals.protein}g / ${m.proteinGoalG}g`;
    document.getElementById('macroCarb').textContent = `${totals.carbs}g / ${m.carbGoalG}g`;
    document.getElementById('macroFat').textContent = `${totals.fat}g / ${m.fatGoalG}g`;

    document.getElementById('barCal').style.width = Math.min(100, (totals.cal / m.tdee) * 100) + '%';
    document.getElementById('barProt').style.width = Math.min(100, (totals.protein / m.proteinGoalG) * 100) + '%';
    document.getElementById('barCarb').style.width = Math.min(100, (totals.carbs / m.carbGoalG) * 100) + '%';
    document.getElementById('barFat').style.width = Math.min(100, (totals.fat / m.fatGoalG) * 100) + '%';

    const listEl = document.getElementById('mealLogList');
    if (!meals.length) {
      listEl.innerHTML = `<div class="empty-state"><p class="tiny">No meals logged today yet. Enter what you ate above to get macro estimates and habit suggestions!</p></div>`;
    } else {
      listEl.innerHTML = meals.map(meal => `
        <div class="meal-item">
          <div>
            <strong>${meal.text}</strong>
            <div class="meal-item-meta">${meal.type} • ${meal.time} • <b>${meal.cal} kcal</b> (P ${meal.protein}g / C ${meal.carbs}g / F ${meal.fat}g)</div>
          </div>
          <button class="btn btn-ghost btn-sm" data-del-meal="${meal.id}" title="Delete meal">✕</button>
        </div>
      `).join('');

      listEl.querySelectorAll('[data-del-meal]').forEach(btn => {
        btn.addEventListener('click', () => {
          window.AuraFit.Store.removeMealToday(Number(btn.dataset.delMeal));
          renderAll();
        });
      });
    }

    const habitEl = document.getElementById('habitSuggestionsList');
    habitEl.innerHTML = habits.map(h => `
      <div class="habit-item ${h.cls}">
        <strong>${h.title}</strong>
        <p>${h.text}</p>
      </div>
    `).join('');
  }

  async function logMeal() {
    const input = document.getElementById('inputFoodText');
    const text = input.value.trim();
    if (!text) {
      window.AuraFit.Store.toast('Enter what you ate first.');
      return;
    }

    const type = document.getElementById('inputMealType').value;
    const portion = Number(document.getElementById('inputPortion').value) || 1;
    const btn = document.getElementById('btnLogMeal');
    btn.disabled = true;
    btn.textContent = 'Analyzing meal...';

    let est = null;
    if (window.AuraFit.Gemini.isConfigured()) {
      try {
        const prompt = `Estimate macros for this meal: "${text}" (portion multiplier: ${portion}).
Return strictly JSON:
{"cal": number, "protein": number, "carbs": number, "fat": number, "flags": [any of "protein","fiber","healthy_fat","sodium","sugar","caffeine"]}`;
        est = await window.AuraFit.Gemini.callGemini(prompt, [], true);
      } catch (_) {}
    }

    if (!est) est = parseFoodLocal(text, portion);

    const meal = {
      id: Date.now(),
      text,
      type,
      cal: Math.round(Number(est.cal) || 250),
      protein: Math.round(Number(est.protein) || 12),
      carbs: Math.round(Number(est.carbs) || 30),
      fat: Math.round(Number(est.fat) || 9),
      flags: Array.isArray(est.flags) ? est.flags : [],
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    window.AuraFit.Store.addMealToday(meal);
    window.AuraFit.Store.addTimeline('meal', `Logged ${type}`, `${text.slice(0, 38)} (${meal.cal} kcal)`);
    input.value = '';
    btn.disabled = false;
    btn.textContent = 'Log Food & Analyze Habits';
    renderAll();
    window.AuraFit.Store.toast(`Logged ${meal.cal} kcal & updated your habit advice!`);
  }

  function renderAll() {
    renderWater();
    renderMealsAndMacros();
    if (window.AuraFit.App) window.AuraFit.App.refreshOverview();
  }

  function init() {
    renderAll();

    document.getElementById('btnAddWater').addEventListener('click', () => {
      const c = window.AuraFit.Store.getWaterToday() + 1;
      window.AuraFit.Store.setWaterToday(c);
      window.AuraFit.Store.addTimeline('water', 'Drank Water', `${c} cup(s) logged today`);
      renderAll();
      window.AuraFit.Store.toast(`💧 Water logged! Total: ${c} cup(s)`);
    });

    document.getElementById('btnAddTwoWater').addEventListener('click', () => {
      const c = window.AuraFit.Store.getWaterToday() + 2;
      window.AuraFit.Store.setWaterToday(c);
      window.AuraFit.Store.addTimeline('water', 'Drank Water Bottle', `${c} cup(s) logged today`);
      renderAll();
      window.AuraFit.Store.toast(`💧 +2 cups logged! Total: ${c} cup(s)`);
    });

    document.getElementById('btnSubWater').addEventListener('click', () => {
      window.AuraFit.Store.setWaterToday(window.AuraFit.Store.getWaterToday() - 1);
      renderAll();
    });

    document.querySelectorAll('.quick-meals .chip').forEach(chip => {
      chip.addEventListener('click', () => {
        document.getElementById('inputFoodText').value = chip.dataset.meal;
      });
    });

    document.getElementById('btnLogMeal').addEventListener('click', logMeal);
    document.getElementById('btnRefreshHabits').addEventListener('click', () => {
      renderMealsAndMacros();
      window.AuraFit.Store.toast('Habit suggestions refreshed!');
    });

    document.getElementById('btnResetTodayLogs').addEventListener('click', () => {
      window.AuraFit.Store.clearTodayLogs();
      renderAll();
      window.AuraFit.Store.toast('Today’s food and water logs cleared.');
    });
  }

  window.AuraFit.Nutrition = { init, renderAll, computeHabitSuggestions };
})();
