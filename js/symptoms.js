window.AuraFit = window.AuraFit || {};

(function () {
  const KNOWLEDGE_BASE = {
    'Lower back pain': {
      immediate: [
        'Take a 5-minute gentle walk or stand up to decompress your lumbar spine.',
        'Try the Cat-Cow stretch and Child’s Pose for 60 seconds each.',
        'Apply a warm compress for 15 minutes to relax tight lower-back muscles.'
      ],
      lifestyle: [
        'Keep your monitor at eye level and support your lower back curve when sitting.',
        'Strengthen your core and glutes 3x/week to offload lumbar pressure.'
      ],
      nutrition: [
        'Stay hydrated—intervertebral discs rely on water to stay cushioned.',
        'Include anti-inflammatory foods like berries, leafy greens, and omega-3 fish.'
      ],
      exerciseLink: 'squats',
      exerciseLabel: 'Open Gentle Squats / Mobility'
    },
    'Neck & shoulder tension': {
      immediate: [
        'Perform 10 slow chin tucks and 10 shoulder rolls backward.',
        'Hold a gentle side-neck stretch for 25 seconds per side (no bouncing).',
        'Drop your shoulders away from your ears and exhale slowly for 3 breaths.'
      ],
      lifestyle: [
        'Follow the 30-2 rule: reset posture and shrug shoulders every 30 minutes.',
        'Check pillow height so your neck stays neutral during sleep.'
      ],
      nutrition: [
        'Magnesium-rich foods (almonds, spinach, pumpkin seeds) aid muscle relaxation.',
        'Drink a glass of water—dehydration amplifies muscle tightness.'
      ],
      exerciseLink: 'arm_raises',
      exerciseLabel: 'Start Verified Arm Raises'
    },
    'Fatigue / low energy': {
      immediate: [
        'Drink 1–2 cups of cool water right now and step into natural daylight for 5 minutes.',
        'Do 15–20 light Jumping Jacks to boost blood flow and oxygen delivery.'
      ],
      lifestyle: [
        'Protect a consistent 7–9 hour sleep window and avoid screens 45 minutes before bed.',
        'Take a short 20-minute movement break after lunch instead of more caffeine.'
      ],
      nutrition: [
        'Pair complex carbs with 20g+ protein to prevent afternoon blood-sugar crashes.',
        'Check iron & B-vitamin intake (eggs, beans, lean meats, leafy greens).'
      ],
      exerciseLink: 'jumping_jacks',
      exerciseLabel: 'Boost Energy: Jumping Jacks'
    },
    'Headache': {
      immediate: [
        'Drink 2 cups of water immediately—mild dehydration is a leading headache trigger.',
        'Dim bright screens and rest your eyes on an object 20 feet away for 2 minutes.',
        'Apply a cool cloth to your forehead or a warm pack to the base of your skull.'
      ],
      lifestyle: [
        'Check jaw clenching and neck tension from looking down at your phone.',
        'Keep regular meal and sleep times to stabilize energy levels.'
      ],
      nutrition: [
        'Limit skipped meals, excess sodium, and sudden caffeine changes.',
        'Electrolyte-rich foods like bananas, coconut water, and leafy greens help.'
      ]
    },
    'Poor sleep': {
      immediate: [
        'Lower room lights and avoid bright blue light for the next hour.',
        'Practice 4-7-8 breathing: inhale 4s, hold 7s, exhale 8s for 4 cycles.'
      ],
      lifestyle: [
        'Keep your bedroom cool (18–20°C / 65–68°F) and wake up at the same time daily.',
        'Finish intense workouts at least 2–3 hours before bedtime.'
      ],
      nutrition: [
        'Avoid caffeine after 2 PM and heavy meals within 2–3 hours of sleep.',
        'Warm herbal tea (chamomile) or a small magnesium-rich snack can help wind down.'
      ]
    },
    'Bloating / digestion': {
      immediate: [
        'Take a relaxed 10-minute walk to stimulate healthy gut motility.',
        'Sip warm peppermint or ginger tea slowly.'
      ],
      lifestyle: [
        'Eat slower and chew thoroughly to reduce swallowed air.',
        'Track meals that consistently trigger discomfort in the Food & Water tab.'
      ],
      nutrition: [
        'Cut back on carbonated drinks and high-sodium packaged foods today.',
        'Add soluble fiber gradually (oats, chia, berries) paired with plenty of water.'
      ]
    },
    'Muscle soreness': {
      immediate: [
        'Do 5 minutes of light active recovery (easy walking or gentle arm raises).',
        'Use a warm shower or gentle stretching on the sore muscle group.'
      ],
      lifestyle: [
        'Give intensely trained muscles 48 hours of recovery before hitting them hard again.',
        'Prioritize sleep—most muscle repair happens overnight.'
      ],
      nutrition: [
        'Hit your daily protein target to speed muscle fiber repair.',
        'Rehydrate well with water and potassium-rich foods (banana, sweet potato).'
      ]
    },
    'Eye strain': {
      immediate: [
        'Use the 20-20-20 rule: every 20 minutes, look 20 feet away for 20 seconds.',
        'Blink consciously 10–15 times slowly to re-wet dry eyes.'
      ],
      lifestyle: [
        'Increase font size slightly and position screens at arm’s length.',
        'Reduce screen glare and match brightness to ambient room light.'
      ],
      nutrition: [
        'Stay hydrated and include leafy greens, carrots, and omega-3s.'
      ]
    },
    'Stress / anxiety': {
      immediate: [
        'Do 5 cycles of box breathing: inhale 4s, hold 4s, exhale 4s, hold 4s.',
        'Unclench your jaw, drop your shoulders, and step outside for 3 minutes.'
      ],
      lifestyle: [
        'Short bursts of cardio (even 20 jumping jacks) help burn off stress hormones.',
        'Write down the top 1–2 next actions to offload mental clutter.'
      ],
      nutrition: [
        'Go easy on extra caffeine and high-sugar drinks when feeling wired.',
        'Drink water and choose steady whole-food meals.'
      ],
      exerciseLink: 'jumping_jacks',
      exerciseLabel: 'Quick Reset: Jumping Jacks'
    },
    'Knee / joint stiffness': {
      immediate: [
        'Perform 10 gentle seated leg extensions or slow bodyweight half-squats.',
        'Avoid staying locked in one sitting position for more than 45 minutes.'
      ],
      lifestyle: [
        'Maintain strong quads, hips, and calves to stabilize knee tracking.',
        'Warm up for 3 minutes before higher-impact jumps.'
      ],
      nutrition: [
        'Keep up daily hydration and omega-3 intake to support joint lubrication.'
      ]
    }
  };

  function getSelectedSymptoms() {
    return Array.from(document.querySelectorAll('#symptomChips .chip.active')).map(c => c.dataset.symptom);
  }

  function renderReliefPlan(plan, sourceLabel) {
    document.getElementById('symptomSourceBadge').textContent = sourceLabel;
    const container = document.getElementById('symptomResults');

    const blocks = [];
    if (plan.correlation) {
      blocks.push(`<div class="relief-block"><h4>Context From Your Profile Today</h4><p class="tiny muted">${plan.correlation}</p></div>`);
    }
    if (plan.immediate?.length) {
      blocks.push(`<div class="relief-block"><h4>Immediate Relief (Next 15 Minutes)</h4><ul>${plan.immediate.map(i => `<li>${i}</li>`).join('')}</ul></div>`);
    }
    if (plan.lifestyle?.length) {
      blocks.push(`<div class="relief-block"><h4>Daily Prevention &amp; Posture</h4><ul>${plan.lifestyle.map(i => `<li>${i}</li>`).join('')}</ul></div>`);
    }
    if (plan.nutrition?.length) {
      blocks.push(`<div class="relief-block"><h4>Hydration &amp; Nutrition Support</h4><ul>${plan.nutrition.map(i => `<li>${i}</li>`).join('')}</ul></div>`);
    }
    if (plan.redFlags?.length) {
      blocks.push(`<div class="relief-block" style="border-color: rgba(251,113,133,0.4)"><h4 style="color: #fb7185;">When to Seek Medical Care</h4><ul>${plan.redFlags.map(i => `<li>${i}</li>`).join('')}</ul></div>`);
    }
    if (plan.exerciseLink) {
      blocks.push(`<button class="btn btn-secondary btn-block" id="btnSymptomJumpEx" data-ex="${plan.exerciseLink}">⚡ ${plan.exerciseLabel || 'Try Guided Recovery Exercise'}</button>`);
    }

    container.innerHTML = blocks.join('');

    const jumpBtn = document.getElementById('btnSymptomJumpEx');
    if (jumpBtn) {
      jumpBtn.addEventListener('click', () => {
        window.AuraFit.App.switchTab('exercise');
        if (window.AuraFit.Exercise) window.AuraFit.Exercise.selectExercise(jumpBtn.dataset.ex);
      });
    }
  }

  async function analyzeSymptoms() {
    const selected = getSelectedSymptoms();
    const customText = document.getElementById('inputSymptomText').value.trim();
    const severity = document.getElementById('inputSeverity').value;
    const duration = document.getElementById('inputDuration').value;

    if (!selected.length && !customText) {
      window.AuraFit.Store.toast('Please select at least one symptom or type how you feel.');
      return;
    }

    const btn = document.getElementById('btnAnalyzeSymptoms');
    btn.disabled = true;
    btn.textContent = 'Building Relief Plan...';

    const { state } = window.AuraFit.Store;
    const m = window.AuraFit.Metrics.computeMetrics(state.profile);
    const waterCups = window.AuraFit.Store.getWaterToday();
    const meals = window.AuraFit.Store.getMealsToday();
    const summaryLabel = [...selected, customText].filter(Boolean).join(', ');

    let plan = null;
    let source = 'Smart Relief Engine';

    if (window.AuraFit.Gemini.isConfigured()) {
      try {
        const prompt = `You are a supportive wellness assistant (NOT a doctor; do not diagnose).
User symptoms: ${summaryLabel}
Severity: ${severity}, Duration: ${duration}
User stats: BMI ${m.bmi} (${m.category}), Water today: ${waterCups}/${m.waterCups} cups, Meals logged today: ${meals.length}.
Return strictly JSON:
{
  "correlation": string (1-2 sentences connecting hydration/activity/BMI if relevant),
  "immediate": [string, string, string],
  "lifestyle": [string, string, string],
  "nutrition": [string, string],
  "redFlags": [string, string]
}`;
        plan = await window.AuraFit.Gemini.callGemini(prompt, [], true);
        source = 'Gemini Wellness AI';
      } catch (e) {
        window.AuraFit.Store.toast('Gemini unavailable. Showing curated local relief plan.');
      }
    }

    if (!plan) {
      const immediate = new Set();
      const lifestyle = new Set();
      const nutrition = new Set();
      let exerciseLink = null;
      let exerciseLabel = null;

      selected.forEach(s => {
        const entry = KNOWLEDGE_BASE[s];
        if (!entry) return;
        (entry.immediate || []).forEach(x => immediate.add(x));
        (entry.lifestyle || []).forEach(x => lifestyle.add(x));
        (entry.nutrition || []).forEach(x => nutrition.add(x));
        if (!exerciseLink && entry.exerciseLink) {
          exerciseLink = entry.exerciseLink;
          exerciseLabel = entry.exerciseLabel;
        }
      });

      if (!immediate.size) {
        immediate.add('Pause intense activity, drink 1–2 cups of water, and take 5 slow deep breaths.');
        immediate.add('Note when the discomfort started and whether posture, sleep, or meals made it better or worse.');
        lifestyle.add('Maintain consistent sleep (7–9 hrs) and gentle daily movement.');
        nutrition.add('Choose balanced whole foods with lean protein, fiber, and steady hydration.');
      }

      let correlation = `You have logged ${waterCups} of ${m.waterCups} target water cups and ${meals.length} meal(s) today.`;
      if (waterCups < Math.ceil(m.waterCups * 0.5)) {
        correlation += ' Low hydration today may be contributing to fatigue, headaches, or muscle tightness—drink 1–2 cups now.';
      }
      if (severity === 'severe' || duration === 'weeks') {
        correlation += ' Because this is marked severe or ongoing, consider checking in with a healthcare professional.';
      }

      plan = {
        correlation,
        immediate: Array.from(immediate).slice(0, 5),
        lifestyle: Array.from(lifestyle).slice(0, 4),
        nutrition: Array.from(nutrition).slice(0, 4),
        redFlags: [
          'Pain that is sudden, sharp, worsening rapidly, or accompanied by fever, numbness, or dizziness.',
          'Symptoms lasting more than 2 weeks without improvement or interfering with daily sleep and movement.'
        ],
        exerciseLink,
        exerciseLabel
      };
    }

    state.symptomsHistory.unshift({ label: summaryLabel, severity, duration, date: window.AuraFit.Store.todayKey() });
    state.symptomsHistory = state.symptomsHistory.slice(0, 10);
    window.AuraFit.Store.addTimeline('symptom', 'Symptom Relief Plan', summaryLabel.slice(0, 46));
    window.AuraFit.Store.save();

    btn.disabled = false;
    btn.textContent = 'Get Relief Plan & Healthy Suggestions';
    renderReliefPlan(plan, source);
    window.AuraFit.App.refreshOverview();
  }

  function init() {
    document.querySelectorAll('#symptomChips .chip').forEach(chip => {
      chip.addEventListener('click', () => chip.classList.toggle('active'));
    });
    document.getElementById('btnAnalyzeSymptoms').addEventListener('click', analyzeSymptoms);
  }

  window.AuraFit.Symptoms = { init };
})();
