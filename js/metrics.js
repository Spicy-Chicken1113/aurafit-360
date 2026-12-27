window.AuraFit = window.AuraFit || {};

(function () {
  function clamp(n, min, max) {
    return Math.max(min, Math.min(max, n));
  }

  function computeMetrics(profile) {
    const hCm = clamp(Number(profile.heightCm) || 175, 100, 240);
    const wKg = clamp(Number(profile.weightKg) || 69, 25, 300);
    const age = clamp(Number(profile.age) || 28, 13, 110);
    const sex = profile.sex || 'male';
    const activity = Number(profile.activity) || 1.375;

    const hM = hCm / 100;
    const bmi = wKg / (hM * hM);

    let category = 'Healthy';
    let badgeClass = 'badge-good';
    if (bmi < 18.5) { category = 'Underweight'; badgeClass = 'badge-info'; }
    else if (bmi < 25) { category = 'Healthy'; badgeClass = 'badge-good'; }
    else if (bmi < 30) { category = 'Overweight'; badgeClass = 'badge-warn'; }
    else { category = 'Obese'; badgeClass = 'badge-risk'; }

    // Healthy weight range for height
    const healthyMinKg = 18.5 * hM * hM;
    const healthyMaxKg = 24.9 * hM * hM;

    // Ponderal index (kg / m^3)
    const ponderal = wKg / (hM * hM * hM);

    // Deurenberg formula for estimated body fat %
    const sexFactor = sex === 'male' ? 1 : sex === 'female' ? 0 : 0.5;
    const bodyFatPct = clamp((1.20 * bmi) + (0.23 * age) - (10.8 * sexFactor) - 5.4, 5, 52);

    // Lean mass & fat mass
    const fatMassKg = wKg * (bodyFatPct / 100);
    const leanMassKg = wKg - fatMassKg;

    // Mifflin-St Jeor BMR
    const bmrBase = (10 * wKg) + (6.25 * hCm) - (5 * age);
    const bmr = sex === 'male' ? bmrBase + 5 : sex === 'female' ? bmrBase - 161 : bmrBase - 78;
    const tdee = Math.round(bmr * activity);

    // Devine Ideal Body Weight
    const heightIn = hCm / 2.54;
    const over60 = Math.max(0, heightIn - 60);
    const ibwKg = sex === 'male' ? 50 + 2.3 * over60 : sex === 'female' ? 45.5 + 2.3 * over60 : 47.7 + 2.3 * over60;

    // Estimated waist-to-height ratio (anthropometric approximation before visual scan)
    const estWhtr = clamp(0.41 + (bmi - 18.5) * 0.012, 0.36, 0.72);

    // Water goal: ~35 ml per kg, rounded to 250 ml cups
    const waterMl = Math.round((wKg * 35) / 50) * 50;
    const waterCups = clamp(Math.round(waterMl / 250), 6, 18);

    // Daily macro targets based on TDEE
    const proteinGoalG = Math.round(wKg * 1.6);
    const fatGoalG = Math.round((tdee * 0.27) / 9);
    const carbGoalG = Math.max(80, Math.round((tdee - (proteinGoalG * 4 + fatGoalG * 9)) / 4));

    // Scale marker position (BMI 15 -> 0%, 35 -> 100%)
    const scalePct = clamp(((bmi - 15) / 20) * 100, 2, 98);

    // Body shape heuristic
    let bodyShape = 'Balanced / Athletic';
    if (bmi < 18.5) bodyShape = 'Lean / Ectomorph';
    else if (bmi >= 25 && bmi < 29) bodyShape = 'Sturdy / Mesomorph-Endomorph';
    else if (bmi >= 29) bodyShape = 'Solid / Endomorph';
    else if (sex === 'male' && bodyFatPct < 17) bodyShape = 'V-Taper / Athletic';
    else if (sex === 'female' && bodyFatPct < 24) bodyShape = 'Toned / Hourglass';

    return {
      heightCm: hCm,
      weightKg: wKg,
      age,
      sex,
      bmi: Number(bmi.toFixed(1)),
      category,
      badgeClass,
      healthyMinKg: Number(healthyMinKg.toFixed(1)),
      healthyMaxKg: Number(healthyMaxKg.toFixed(1)),
      ponderal: Number(ponderal.toFixed(1)),
      bodyFatPct: Number(bodyFatPct.toFixed(1)),
      fatMassKg: Number(fatMassKg.toFixed(1)),
      leanMassKg: Number(leanMassKg.toFixed(1)),
      bmr: Math.round(bmr),
      tdee,
      ibwKg: Number(ibwKg.toFixed(1)),
      estWhtr: Number(estWhtr.toFixed(2)),
      waterMl,
      waterCups,
      proteinGoalG,
      carbGoalG,
      fatGoalG,
      scalePct,
      bodyShape
    };
  }

  window.AuraFit.Metrics = { computeMetrics };
})();
