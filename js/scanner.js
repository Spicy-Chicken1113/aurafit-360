window.AuraFit = window.AuraFit || {};

(function () {
  const ANGLES = [
    { key: 'front', label: 'Front', deg: '0°', prompt: 'Stand centered — Front View (0°)' },
    { key: 'right', label: 'Right Side', deg: '90°', prompt: 'Turn right — Right Side View (90°)' },
    { key: 'back', label: 'Back', deg: '180°', prompt: 'Turn around — Back View (180°)' },
    { key: 'left', label: 'Left Side', deg: '270°', prompt: 'Turn left — Left Side View (270°)' }
  ];

  let scanStream = null;
  let currentCamAngleIdx = 0;
  let autoSpinTimer = null;
  let isCapturing = false;

  function renderSilhouetteSvg(bmi, angleKey) {
    const scaleX = Math.max(0.76, Math.min(1.42, 0.78 + (bmi - 17) * 0.036));
    const isSide = angleKey === 'right' || angleKey === 'left';
    const torsoW = isSide ? 24 * scaleX : 40 * scaleX;
    const shoulderW = isSide ? 28 * scaleX : 54 * scaleX;
    const waistW = isSide ? 22 * (scaleX * 1.04) : 36 * scaleX;
    const cx = 110;
    const headShift = isSide ? (angleKey === 'right' ? 6 : -6) : 0;

    return `
      <svg viewBox="0 0 220 260" width="220" height="250" aria-label="360 Body Proportion Silhouette">
        <defs>
          <linearGradient id="bodyGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#3d8b80" stop-opacity="0.9"/>
            <stop offset="100%" stop-color="#4b7ea3" stop-opacity="0.7"/>
          </linearGradient>
        </defs>
        <ellipse cx="${cx}" cy="238" rx="68" ry="12" fill="none" stroke="rgba(61,139,128,0.4)" stroke-width="1.5" stroke-dasharray="4 4"/>
        <circle cx="${cx + headShift}" cy="40" r="21" fill="rgba(61,139,128,0.12)" stroke="url(#bodyGrad)" stroke-width="2.2"/>
        <path d="
          M ${cx - shoulderW / 2} 78
          Q ${cx} 65 ${cx + shoulderW / 2} 78
          L ${cx + waistW / 2} 135
          L ${cx + torsoW / 2} 165
          L ${cx + torsoW * 0.42} 228
          L ${cx + 8} 228
          L ${cx} 170
          L ${cx - 8} 228
          L ${cx - torsoW * 0.42} 228
          L ${cx - torsoW / 2} 165
          L ${cx - waistW / 2} 135
          Z"
          fill="rgba(75,126,163,0.12)" stroke="url(#bodyGrad)" stroke-width="2.2" stroke-linejoin="round"/>
        ${!isSide ? `
          <line x1="${cx - shoulderW / 2}" y1="78" x2="${cx - shoulderW / 2 - 14}" y2="148" stroke="url(#bodyGrad)" stroke-width="4" stroke-linecap="round"/>
          <line x1="${cx + shoulderW / 2}" y1="78" x2="${cx + shoulderW / 2 + 14}" y2="148" stroke="url(#bodyGrad)" stroke-width="4" stroke-linecap="round"/>
        ` : `
          <line x1="${cx}" y1="84" x2="${cx + headShift}" y2="146" stroke="url(#bodyGrad)" stroke-width="4" stroke-linecap="round"/>
        `}
        <text x="${cx}" y="254" fill="#94a3b8" font-size="11" text-anchor="middle" font-family="Inter, sans-serif">
          ${angleKey.toUpperCase()} • BMI ${bmi.toFixed(1)}
        </text>
      </svg>
    `;
  }

  function readProfileInputs() {
    const { state } = window.AuraFit.Store;
    const isMetric = state.unit === 'metric';
    let heightCm = Number(document.getElementById('inputHeightCm').value) || 175;
    let weightVal = Number(document.getElementById('inputWeight').value) || 69;

    if (!isMetric) {
      const ft = Number(document.getElementById('inputHeightFt').value) || 5;
      const inch = Number(document.getElementById('inputHeightIn').value) || 9;
      heightCm = (ft * 12 + inch) * 2.54;
      weightVal = weightVal * 0.45359237;
    }

    state.profile.heightCm = Math.round(heightCm * 10) / 10;
    state.profile.weightKg = Math.round(weightVal * 10) / 10;
    state.profile.age = Number(document.getElementById('inputAge').value) || 28;
    state.profile.sex = document.getElementById('inputSex').value || 'male';
    state.profile.activity = Number(document.getElementById('inputActivity').value) || 1.375;
    window.AuraFit.Store.save();
  }

  function syncInputsFromState() {
    const { state } = window.AuraFit.Store;
    const isMetric = state.unit === 'metric';
    document.getElementById('heightMetricWrap').classList.toggle('hidden', !isMetric);
    document.getElementById('heightImperialWrap').classList.toggle('hidden', isMetric);
    document.getElementById('labelWeight').textContent = isMetric ? 'Weight (kg)' : 'Weight (lb)';

    if (isMetric) {
      document.getElementById('inputHeightCm').value = state.profile.heightCm;
      document.getElementById('inputWeight').value = state.profile.weightKg;
    } else {
      const totalIn = Math.round(state.profile.heightCm / 2.54);
      document.getElementById('inputHeightFt').value = Math.floor(totalIn / 12);
      document.getElementById('inputHeightIn').value = totalIn % 12;
      document.getElementById('inputWeight').value = Math.round(state.profile.weightKg / 0.45359237 * 10) / 10;
    }

    document.getElementById('inputAge').value = state.profile.age;
    document.getElementById('inputSex').value = state.profile.sex;
    document.getElementById('inputActivity').value = String(state.profile.activity);
  }

  function renderAngleSlots() {
    const { scans } = window.AuraFit.Store.state;
    const slots = document.querySelectorAll('#angleSlots .angle-slot');
    let filled = 0;
    slots.forEach((slot, idx) => {
      const key = slot.dataset.angle;
      const img = scans[key];
      if (img) {
        filled++;
        slot.classList.add('filled');
        slot.innerHTML = `<img src="${img}" alt="${ANGLES[idx].label} body view" /><span class="slot-label">${ANGLES[idx].label}</span>`;
      } else {
        slot.classList.remove('filled');
        slot.innerHTML = `<span class="slot-label">${ANGLES[idx].label}</span><span class="slot-hint">${ANGLES[idx].deg}</span>`;
      }
    });
    document.getElementById('scanCountBadge').textContent = filled + ' / 4 angles';
  }

  function renderOrbit(idx) {
    const slider = document.getElementById('orbitSlider');
    slider.value = String(idx);
    const angle = ANGLES[idx] || ANGLES[0];
    document.getElementById('orbitAngleBadge').textContent = angle.deg + ' ' + angle.label;
    const display = document.getElementById('orbitDisplay');
    const img = window.AuraFit.Store.state.scans[angle.key];
    const m = window.AuraFit.Metrics.computeMetrics(window.AuraFit.Store.state.profile);

    if (img) {
      display.innerHTML = `<img src="${img}" alt="${angle.label} captured view" />`;
    } else {
      display.innerHTML = renderSilhouetteSvg(m.bmi, angle.key);
    }
  }

  function renderStats() {
    const { state } = window.AuraFit.Store;
    const m = window.AuraFit.Metrics.computeMetrics(state.profile);
    const analysis = state.lastBodyAnalysis;
    const isMetric = state.unit === 'metric';
    const wDisp = (kg) => isMetric ? kg + ' kg' : (kg * 2.20462).toFixed(1) + ' lb';

    const grid = document.getElementById('bodyStatsGrid');
    grid.innerHTML = `
      <div class="stat-tile"><span>BMI</span><strong>${m.bmi}</strong><small>${m.category}</small></div>
      <div class="stat-tile"><span>Est. Body Fat</span><strong>${analysis?.bodyFatPct ? analysis.bodyFatPct + '%' : m.bodyFatPct + '%'}</strong><small>${analysis?.source || 'Deurenberg formula'}</small></div>
      <div class="stat-tile"><span>Lean / Fat Mass</span><strong>${wDisp(m.leanMassKg)}</strong><small>Fat: ${wDisp(m.fatMassKg)}</small></div>
      <div class="stat-tile"><span>BMR (Rest)</span><strong>${m.bmr} kcal</strong><small>TDEE: ${m.tdee} kcal</small></div>
      <div class="stat-tile"><span>Healthy Range</span><strong>${wDisp(m.healthyMinKg)}</strong><small>to ${wDisp(m.healthyMaxKg)}</small></div>
      <div class="stat-tile"><span>Ideal / WHtR</span><strong>${wDisp(m.ibwKg)}</strong><small>Est. WHtR: ${m.estWhtr}</small></div>
    `;

    document.getElementById('bmiScaleMarker').style.left = m.scalePct + '%';

    const textEl = document.getElementById('bodyAnalysisText');
    const tipsEl = document.getElementById('bodyAnalysisTips');
    if (analysis) {
      textEl.textContent = analysis.summary;
      tipsEl.innerHTML = (analysis.tips || []).map(t => `<li>${t}</li>`).join('');
    }
  }

  async function startScanCamera() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      window.AuraFit.Store.toast('Camera not supported in this browser. Try uploading a video or photos.');
      return;
    }
    try {
      scanStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: 640, height: 480 } });
      const video = document.getElementById('scanVideo');
      video.srcObject = scanStream;
      document.getElementById('scanCamBox').classList.remove('hidden');
      const { scans } = window.AuraFit.Store.state;
      currentCamAngleIdx = ANGLES.findIndex(a => !scans[a.key]);
      if (currentCamAngleIdx < 0) currentCamAngleIdx = 0;
      document.getElementById('camAnglePrompt').textContent = ANGLES[currentCamAngleIdx].prompt;
    } catch (e) {
      window.AuraFit.Store.toast('Camera permission denied or unavailable. Upload photos/video instead.');
    }
  }

  function stopScanCamera() {
    if (scanStream) {
      scanStream.getTracks().forEach(t => t.stop());
      scanStream = null;
    }
    document.getElementById('scanCamBox').classList.add('hidden');
  }

  function captureVideoFrame() {
    if (!scanStream || isCapturing) return;
    isCapturing = true;
    const countdownEl = document.getElementById('scanCountdown');
    countdownEl.classList.remove('hidden');
    let sec = 3;
    countdownEl.textContent = sec;

    const timer = setInterval(() => {
      sec--;
      if (sec > 0) {
        countdownEl.textContent = sec;
      } else {
        clearInterval(timer);
        countdownEl.classList.add('hidden');
        const video = document.getElementById('scanVideo');
        const canvas = document.createElement('canvas');
        canvas.width = 480;
        canvas.height = 640;
        const ctx = canvas.getContext('2d');
        const vw = video.videoWidth || 640;
        const vh = video.videoHeight || 480;
        const cropW = Math.min(vw, vh * 0.75);
        const sx = (vw - cropW) / 2;
        ctx.save();
        ctx.translate(canvas.width, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(video, sx, 0, cropW, vh, 0, 0, canvas.width, canvas.height);
        ctx.restore();

        const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
        const angleKey = ANGLES[currentCamAngleIdx].key;
        window.AuraFit.Store.state.scans[angleKey] = dataUrl;
        window.AuraFit.Store.save();
        renderAngleSlots();
        renderOrbit(currentCamAngleIdx);
        window.AuraFit.Store.toast('Captured ' + ANGLES[currentCamAngleIdx].label + ' view!');

        currentCamAngleIdx++;
        if (currentCamAngleIdx >= ANGLES.length) {
          stopScanCamera();
          window.AuraFit.Store.toast('All 4 angles captured! Click Analyze 360° Body.');
        } else {
          document.getElementById('camAnglePrompt').textContent = ANGLES[currentCamAngleIdx].prompt;
        }
        isCapturing = false;
      }
    }, 900);
  }

  function handleVideoUpload(file) {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.src = url;
    video.muted = true;
    video.playsInline = true;

    video.addEventListener('loadedmetadata', async () => {
      const duration = video.duration || 4;
      const times = [0.08, 0.33, 0.58, 0.83].map(r => Math.min(duration - 0.1, duration * r));
      const canvas = document.createElement('canvas');
      canvas.width = 420;
      canvas.height = 560;
      const ctx = canvas.getContext('2d');

      for (let i = 0; i < ANGLES.length; i++) {
        await new Promise(resolve => {
          video.onseeked = () => {
            const vw = video.videoWidth || 640;
            const vh = video.videoHeight || 480;
            const cropW = Math.min(vw, vh * 0.75);
            const sx = (vw - cropW) / 2;
            ctx.drawImage(video, sx, 0, cropW, vh, 0, 0, canvas.width, canvas.height);
            window.AuraFit.Store.state.scans[ANGLES[i].key] = canvas.toDataURL('image/jpeg', 0.72);
            resolve();
          };
          video.currentTime = Math.max(0, times[i]);
        });
      }
      URL.revokeObjectURL(url);
      window.AuraFit.Store.save();
      renderAngleSlots();
      renderOrbit(0);
      window.AuraFit.Store.toast('Extracted 4 angles (0°/90°/180°/270°) from your 360° video!');
    });
  }

  function handlePhotosUpload(files) {
    if (!files || !files.length) return;
    const list = Array.from(files).slice(0, 4);
    list.forEach((file, idx) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const key = ANGLES[idx].key;
        window.AuraFit.Store.state.scans[key] = e.target.result;
        window.AuraFit.Store.save();
        renderAngleSlots();
        renderOrbit(idx);
      };
      reader.readAsDataURL(file);
    });
    window.AuraFit.Store.toast('Uploaded ' + list.length + ' body view(s)!');
  }

  async function analyzeBody() {
    readProfileInputs();
    const { state } = window.AuraFit.Store;
    const m = window.AuraFit.Metrics.computeMetrics(state.profile);
    const images = ANGLES.map(a => state.scans[a.key]).filter(Boolean);
    const btn = document.getElementById('btnAnalyzeBody');
    btn.disabled = true;
    btn.textContent = 'Analyzing 360° Body...';

    let result = null;
    if (window.AuraFit.Gemini.isConfigured() && images.length > 0) {
      try {
        const prompt = `You are a fitness & posture coach (not a doctor). Analyze these ${images.length} body angle photos (Front/Right/Back/Left) along with Height: ${m.heightCm} cm, Weight: ${m.weightKg} kg, Age: ${m.age}, Sex: ${m.sex}, Calculated BMI: ${m.bmi} (${m.category}).
Return strictly JSON with keys:
{
  "bodyFatPct": number (realistic estimate rounded to 1 decimal),
  "bodyShape": string (short label like "Balanced / Athletic"),
  "postureNotes": string (1-2 sentences on posture/alignment observed),
  "summary": string (2-3 encouraging, practical sentences),
  "tips": [string, string, string, string] (4 actionable tips for posture, body composition, and health)
}`;
        const ai = await window.AuraFit.Gemini.callGemini(prompt, images, true);
        result = {
          bodyFatPct: Number(ai.bodyFatPct) || m.bodyFatPct,
          bodyShape: ai.bodyShape || m.bodyShape,
          summary: (ai.postureNotes ? ai.postureNotes + ' ' : '') + (ai.summary || ''),
          tips: Array.isArray(ai.tips) ? ai.tips : [],
          source: 'Gemini Vision + BMI'
        };
      } catch (e) {
        window.AuraFit.Store.toast('Gemini unavailable (' + e.message + '). Using Smart Local Analysis.');
      }
    }

    if (!result) {
      const scanNote = images.length > 0
        ? `Processed ${images.length} uploaded angle view(s) alongside your anthropometric profile. `
        : `Computed from your height (${m.heightCm} cm) and weight (${m.weightKg} kg). Add 360° views + optional Gemini key for visual posture analysis. `;

      const tips = [];
      if (m.bmi < 18.5) {
        tips.push(`Aim for a gentle calorie surplus (~${m.tdee + 300} kcal/day) rich in protein (${m.proteinGoalG}g/day) and strength training.`);
      } else if (m.bmi >= 25) {
        tips.push(`A sustainable deficit (~${Math.max(1300, m.tdee - 350)} kcal/day) paired with daily walking and jumping jacks supports healthy fat loss.`);
      } else {
        tips.push(`Maintain your healthy BMI (${m.bmi}) around ${m.tdee} kcal/day with ${m.proteinGoalG}g protein to preserve lean muscle mass.`);
      }
      tips.push(`Hydration target: drink ${m.waterCups} cups (${m.waterMl} ml) daily to support recovery and metabolic health.`);
      tips.push('Posture check: keep ears aligned over shoulders and perform 15 shoulder arm raises every 2 hours of desk work.');
      tips.push('Cardio habit: 3–4 short sets of verified Jumping Jacks or High Knees boost circulation and core stability.');

      result = {
        bodyFatPct: m.bodyFatPct,
        bodyShape: m.bodyShape,
        summary: `${scanNote}Your BMI is ${m.bmi} (${m.category}) with an estimated ${m.bodyFatPct}% body fat (${m.leanMassKg} kg lean mass) and a ${m.bodyShape} build.`,
        tips,
        source: images.length > 0 ? 'Local 360° + Formula' : 'Deurenberg Formula'
      };
    }

    state.lastBodyAnalysis = result;
    window.AuraFit.Store.addTimeline('scan', '360° Body Analysis', `BMI ${m.bmi} (${m.category}) • Est. ${result.bodyFatPct}% BF`);
    window.AuraFit.Store.save();

    btn.disabled = false;
    btn.textContent = 'Analyze 360° Body & Compute Stats';
    renderStats();
    window.AuraFit.App.refreshOverview();
    window.AuraFit.Store.toast('360° body stats updated!');
  }

  function init() {
    syncInputsFromState();
    renderAngleSlots();
    renderOrbit(0);
    renderStats();

    document.querySelectorAll('.unit-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.unit-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        window.AuraFit.Store.state.unit = btn.dataset.unit;
        window.AuraFit.Store.save();
        syncInputsFromState();
        renderStats();
      });
    });

    ['inputHeightCm', 'inputHeightFt', 'inputHeightIn', 'inputWeight', 'inputAge', 'inputSex', 'inputActivity'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('change', () => {
        readProfileInputs();
        renderStats();
        renderOrbit(Number(document.getElementById('orbitSlider').value) || 0);
        window.AuraFit.App.refreshOverview();
      });
    });

    document.getElementById('btnStartScanCam').addEventListener('click', startScanCamera);
    document.getElementById('btnStopScanCam').addEventListener('click', stopScanCamera);
    document.getElementById('btnCaptureGuided').addEventListener('click', captureVideoFrame);
    document.getElementById('inputVideo360').addEventListener('change', e => handleVideoUpload(e.target.files[0]));
    document.getElementById('inputPhotos360').addEventListener('change', e => handlePhotosUpload(e.target.files));
    document.getElementById('btnClearScans').addEventListener('click', () => {
      window.AuraFit.Store.state.scans = { front: null, right: null, back: null, left: null };
      window.AuraFit.Store.save();
      renderAngleSlots();
      renderOrbit(0);
      window.AuraFit.Store.toast('360° views cleared.');
    });

    document.getElementById('orbitSlider').addEventListener('input', e => renderOrbit(Number(e.target.value)));
    document.getElementById('btnAutoRotate').addEventListener('click', (e) => {
      if (autoSpinTimer) {
        clearInterval(autoSpinTimer);
        autoSpinTimer = null;
        e.target.textContent = 'Auto-Spin';
      } else {
        e.target.textContent = 'Stop Spin';
        autoSpinTimer = setInterval(() => {
          const next = (Number(document.getElementById('orbitSlider').value) + 1) % 4;
          renderOrbit(next);
        }, 900);
      }
    });

    document.querySelectorAll('#angleSlots .angle-slot').forEach((slot, idx) => {
      slot.addEventListener('click', () => renderOrbit(idx));
    });

    document.getElementById('btnAnalyzeBody').addEventListener('click', analyzeBody);
  }

  function syncAll() {
    syncInputsFromState();
    renderAngleSlots();
    renderOrbit(Number(document.getElementById('orbitSlider').value) || 0);
    renderStats();
  }

  window.AuraFit.Scanner = { init, renderStats, syncAll };
})();
