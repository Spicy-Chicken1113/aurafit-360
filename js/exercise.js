window.AuraFit = window.AuraFit || {};

(function () {
  const EXERCISES = {
    jumping_jacks: {
      name: 'Jumping Jacks',
      kcalPerRep: 0.22,
      tip: 'Raise both arms overhead while jumping your feet out wide, then return to start.',
      openLabel: 'ARMS UP / WIDE',
      closedLabel: 'FEET TOGETHER'
    },
    squats: {
      name: 'Bodyweight Squats',
      kcalPerRep: 0.34,
      tip: 'Lower your hips back and down keeping your chest tall, then drive up to standing.',
      openLabel: 'BOTTOM / LOW',
      closedLabel: 'STANDING UP'
    },
    high_knees: {
      name: 'High Knees',
      kcalPerRep: 0.19,
      tip: 'Drive alternating knees up toward hip height with a brisk, upright posture.',
      openLabel: 'KNEE LIFTED',
      closedLabel: 'DOWN'
    },
    arm_raises: {
      name: 'Shoulder Arm Raises',
      kcalPerRep: 0.12,
      tip: 'Slowly lift both arms out to your sides until overhead, then lower with control.',
      openLabel: 'ARMS OVERHEAD',
      closedLabel: 'ARMS DOWN'
    },
    lunges: {
      name: 'Alternating Lunges',
      kcalPerRep: 0.36,
      tip: 'Step forward, lower your back knee toward the floor with torso upright, then push back up.',
      openLabel: 'LUNGE LOW',
      closedLabel: 'STANDING'
    },
    push_ups: {
      name: 'Push-Ups',
      kcalPerRep: 0.42,
      tip: 'Keep your body in a straight line, lower chest toward the floor, and press back up.',
      openLabel: 'CHEST LOW',
      closedLabel: 'ARMS EXTENDED'
    },
    side_crunches: {
      name: 'Standing Side Crunches',
      kcalPerRep: 0.18,
      tip: 'Place hands behind your head and crunch elbow toward your lifted side knee.',
      openLabel: 'CRUNCHED',
      closedLabel: 'CENTERED'
    },
    torso_twists: {
      name: 'Torso Twists',
      kcalPerRep: 0.14,
      tip: 'Keep hips facing forward and rotate your shoulders smoothly left and right.',
      openLabel: 'TWISTED',
      closedLabel: 'CENTER'
    }
  };

  let currentEx = 'jumping_jacks';
  let repCount = 0;
  let repGoal = 20;
  let phase = 'CLOSED'; // CLOSED -> OPEN -> CLOSED (+1 rep)
  let runningMode = null; // 'camera' | 'demo' | null
  let stream = null;
  let rafId = null;
  let startTime = 0;
  let timerInterval = null;
  let lastRepTime = 0;
  let peakConfidence = 0;
  let demoPhase = 0;

  // Offscreen CV motion tracker state
  const procCanvas = document.createElement('canvas');
  procCanvas.width = 96;
  procCanvas.height = 72;
  const procCtx = procCanvas.getContext('2d', { willReadFrequently: true });
  let prevFrame = null;
  let smoothEnergy = { upper: 0, lower: 0, center: 0, total: 0 };
  let openHoldFrames = 0;

  function playChime(freq = 660) {
    const mode = document.getElementById('inputVoiceCue').value;
    if (mode === 'off') return;
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.35, ctx.currentTime + 0.12);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.2);
    } catch (_) {}
  }

  function speak(text) {
    const mode = document.getElementById('inputVoiceCue').value;
    if (mode !== 'on' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.rate = 1.15;
      window.speechSynthesis.speak(u);
    } catch (_) {}
  }

  function formatTime(sec) {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return m + ':' + s;
  }

  function updateHud(feedback, confidencePct) {
    const ex = EXERCISES[currentEx];
    document.getElementById('exRepCount').textContent = repCount;
    document.getElementById('exGoalDisplay').textContent = '/ ' + repGoal + ' goal';
    document.getElementById('exExerciseBadge').textContent = ex.name;

    const phasePill = document.getElementById('exPhasePill');
    phasePill.textContent = 'PHASE: ' + (phase === 'OPEN' ? ex.openLabel : (runningMode ? ex.closedLabel : 'IDLE'));
    phasePill.classList.toggle('open', phase === 'OPEN');

    if (feedback) {
      document.getElementById('exFeedbackBanner').textContent = feedback;
    }

    const conf = Math.max(0, Math.min(100, Math.round(confidencePct)));
    document.getElementById('exConfidencePct').textContent = conf + '%';
    document.getElementById('exConfidenceBar').style.width = conf + '%';

    const kcal = (repCount * ex.kcalPerRep).toFixed(1);
    document.getElementById('exCalories').textContent = kcal + ' kcal';
    if (repCount > 0) {
      const formScore = Math.min(99, Math.max(78, Math.round(80 + (peakConfidence * 18))));
      document.getElementById('exFormScore').textContent = formScore + '%';
      document.getElementById('btnSaveWorkout').classList.remove('hidden');
    } else {
      document.getElementById('exFormScore').textContent = '—';
      document.getElementById('btnSaveWorkout').classList.add('hidden');
    }
  }

  function registerRep() {
    const now = Date.now();
    if (now - lastRepTime < 450) return;
    lastRepTime = now;
    repCount++;
    playChime(repCount >= repGoal ? 880 : 620);
    if (repCount === repGoal) {
      speak('Goal reached! Awesome work!');
      updateHud(`🎉 Goal reached! ${repCount} verified ${EXERCISES[currentEx].name} completed!`, 95);
    } else {
      if (repCount % 5 === 0 || repCount <= 3) speak(String(repCount));
      updateHud(`✓ Rep ${repCount} verified! Keep the rhythm going.`, 92);
    }
  }

  function computeMotionZones(video) {
    const w = procCanvas.width;
    const h = procCanvas.height;
    procCtx.drawImage(video, 0, 0, w, h);
    const frame = procCtx.getImageData(0, 0, w, h).data;
    if (!prevFrame) {
      prevFrame = new Uint8ClampedArray(frame);
      return { upper: 0, lower: 0, center: 0, total: 0 };
    }

    let upperDiff = 0, upperCnt = 0;
    let lowerDiff = 0, lowerCnt = 0;
    let centerDiff = 0, centerCnt = 0;

    for (let y = 0; y < h; y += 2) {
      for (let x = 0; x < w; x += 2) {
        const i = (y * w + x) * 4;
        const d = (
          Math.abs(frame[i] - prevFrame[i]) +
          Math.abs(frame[i + 1] - prevFrame[i + 1]) +
          Math.abs(frame[i + 2] - prevFrame[i + 2])
        ) / 3;
        const active = d > 20 ? d : 0;

        if (y < h * 0.45 && (x < w * 0.35 || x > w * 0.65)) {
          upperDiff += active; upperCnt++;
        }
        if (y >= h * 0.55) {
          lowerDiff += active; lowerCnt++;
        }
        if (y >= h * 0.2 && y <= h * 0.8 && x >= w * 0.3 && x <= w * 0.7) {
          centerDiff += active; centerCnt++;
        }
      }
    }

    prevFrame.set(frame);
    const upper = Math.min(1, (upperDiff / Math.max(1, upperCnt)) / 28);
    const lower = Math.min(1, (lowerDiff / Math.max(1, lowerCnt)) / 28);
    const center = Math.min(1, (centerDiff / Math.max(1, centerCnt)) / 26);
    const total = Math.min(1, (upper * 0.4 + lower * 0.35 + center * 0.25) * 1.4);

    smoothEnergy.upper = smoothEnergy.upper * 0.55 + upper * 0.45;
    smoothEnergy.lower = smoothEnergy.lower * 0.55 + lower * 0.45;
    smoothEnergy.center = smoothEnergy.center * 0.55 + center * 0.45;
    smoothEnergy.total = smoothEnergy.total * 0.55 + total * 0.45;
    return smoothEnergy;
  }

  function drawOverlayZones(ctx, w, h, energy) {
    ctx.clearRect(0, 0, w, h);

    // Subtle framing guide box
    ctx.strokeStyle = energy.total > 0.25 ? 'rgba(90, 158, 128, 0.85)' : 'rgba(96, 148, 140, 0.5)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.strokeRect(w * 0.18, h * 0.08, w * 0.64, h * 0.84);
    ctx.setLineDash([]);

    // Active motion zones for arms and legs (muted tones)
    const upperAlpha = Math.min(0.32, energy.upper * 0.45);
    const lowerAlpha = Math.min(0.32, energy.lower * 0.45);

    ctx.fillStyle = `rgba(61, 139, 128, ${upperAlpha})`;
    ctx.fillRect(0, 0, w * 0.35, h * 0.45);
    ctx.fillRect(w * 0.65, 0, w * 0.35, h * 0.45);

    ctx.fillStyle = `rgba(75, 126, 163, ${lowerAlpha})`;
    ctx.fillRect(w * 0.12, h * 0.55, w * 0.76, h * 0.45);

    // Labels
    ctx.font = 'bold 12px Inter, sans-serif';
    ctx.fillStyle = 'rgba(226,232,240,0.85)';
    ctx.fillText('ARM ZONE', 16, 62);
    ctx.fillText('ARM ZONE', w - 88, 62);
    ctx.fillText('STANCE / LEG ZONE', w * 0.5 - 64, h - 68);
  }

  function drawDemoStickFigure(ctx, w, h, t) {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#07111f';
    ctx.fillRect(0, 0, w, h);

    // Grid floor
    ctx.strokeStyle = 'rgba(56,189,248,0.12)';
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 40) {
      ctx.beginPath(); ctx.moveTo(x, h * 0.78); ctx.lineTo(x, h); ctx.stroke();
    }

    const cx = w / 2;
    const cycle = (Math.sin(t) + 1) / 2; // 0 (closed) .. 1 (open)
    let hipY = h * 0.52;
    let shoulderY = h * 0.31;
    let headY = h * 0.21;
    let armAngle = -0.3 + cycle * 1.9;
    let legSpread = 16 + cycle * 48;
    let leftKneeLift = 0;
    let rightKneeLift = 0;

    if (currentEx === 'squats') {
      hipY = h * 0.50 + cycle * 52;
      shoulderY = h * 0.29 + cycle * 48;
      headY = h * 0.19 + cycle * 46;
      armAngle = 0.2 + cycle * 0.9;
      legSpread = 30;
    } else if (currentEx === 'high_knees') {
      armAngle = 0.15;
      legSpread = 22;
      if (Math.sin(t) >= 0) leftKneeLift = cycle * 46;
      else rightKneeLift = (1 - cycle) * 46;
    } else if (currentEx === 'arm_raises') {
      legSpread = 20;
      armAngle = -0.35 + cycle * 1.85;
    } else if (currentEx === 'lunges') {
      hipY = h * 0.50 + cycle * 44;
      shoulderY = h * 0.29 + cycle * 44;
      headY = h * 0.19 + cycle * 44;
      legSpread = 24 + cycle * 32;
      armAngle = 0.05 + cycle * 0.2;
    } else if (currentEx === 'push_ups') {
      const base = h * 0.62 - (1 - cycle) * 38;
      shoulderY = base;
      headY = base - 22;
      hipY = base + 12;
      armAngle = -0.7 + cycle * 0.5;
      legSpread = 52;
    } else if (currentEx === 'side_crunches') {
      armAngle = 1.05;
      legSpread = 22;
      if (Math.sin(t) >= 0) leftKneeLift = cycle * 44;
      else rightKneeLift = (1 - cycle) * 44;
    } else if (currentEx === 'torso_twists') {
      armAngle = 0.1;
      legSpread = 28;
    }

    const isOpen = cycle > 0.7;
    const strokeCol = isOpen ? '#6eb392' : '#8cbab2';
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.shadowBlur = 0;

    // Head
    ctx.beginPath(); ctx.arc(cx, headY, 20, 0, Math.PI * 2); ctx.stroke();
    // Torso
    ctx.beginPath(); ctx.moveTo(cx, shoulderY); ctx.lineTo(cx, hipY); ctx.stroke();

    // Arms
    const armLen = 64;
    const ax = Math.cos(armAngle) * armLen;
    const ay = Math.sin(armAngle) * armLen;
    ctx.beginPath();
    ctx.moveTo(cx - ax, shoulderY - ay + 12);
    ctx.lineTo(cx, shoulderY);
    ctx.lineTo(cx + ax, shoulderY - ay + 12);
    ctx.stroke();

    // Legs
    ctx.beginPath();
    ctx.moveTo(cx, hipY);
    ctx.lineTo(cx - legSpread, h * 0.78 - leftKneeLift);
    ctx.moveTo(cx, hipY);
    ctx.lineTo(cx + legSpread, h * 0.78 - rightKneeLift);
    ctx.stroke();

    ctx.shadowBlur = 0;

    return cycle;
  }

  function stepCameraLoop() {
    if (runningMode !== 'camera') return;
    const video = document.getElementById('exVideo');
    const canvas = document.getElementById('exCanvas');
    const ctx = canvas.getContext('2d');

    if (video.readyState >= 2) {
      if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
        canvas.width = video.videoWidth || 640;
        canvas.height = video.videoHeight || 480;
      }
      const energy = computeMotionZones(video);
      drawOverlayZones(ctx, canvas.width, canvas.height, energy);

      // Exercise-specific motion energy verification
      let activeSignal = energy.total;
      if (currentEx === 'jumping_jacks') {
        activeSignal = (energy.upper * 0.55) + (energy.lower * 0.45);
      } else if (currentEx === 'squats') {
        activeSignal = (energy.center * 0.6) + (energy.lower * 0.4);
      } else if (currentEx === 'high_knees') {
        activeSignal = energy.lower;
      } else if (currentEx === 'arm_raises') {
        activeSignal = energy.upper;
      } else if (currentEx === 'lunges') {
        activeSignal = (energy.lower * 0.6) + (energy.center * 0.4);
      } else if (currentEx === 'push_ups') {
        activeSignal = (energy.center * 0.7) + (energy.upper * 0.3);
      } else if (currentEx === 'side_crunches' || currentEx === 'torso_twists') {
        activeSignal = (energy.upper * 0.5) + (energy.center * 0.5);
      }

      peakConfidence = Math.max(peakConfidence, activeSignal);

      if (phase === 'CLOSED' && activeSignal > 0.34) {
        openHoldFrames++;
        if (openHoldFrames >= 2) {
          phase = 'OPEN';
          openHoldFrames = 0;
          updateHud(`Detected ${EXERCISES[currentEx].openLabel}! Return to complete rep.`, activeSignal * 100);
        }
      } else if (phase === 'OPEN' && activeSignal < 0.22) {
        phase = 'CLOSED';
        registerRep();
      } else {
        updateHud(null, activeSignal * 100);
      }
    }

    rafId = requestAnimationFrame(stepCameraLoop);
  }

  function stepDemoLoop() {
    if (runningMode !== 'demo') return;
    const canvas = document.getElementById('exCanvas');
    const ctx = canvas.getContext('2d');
    if (canvas.width !== 640) {
      canvas.width = 640;
      canvas.height = 480;
    }

    demoPhase += 0.095;
    const cycle = drawDemoStickFigure(ctx, canvas.width, canvas.height, demoPhase);
    peakConfidence = 0.94;

    if (phase === 'CLOSED' && cycle > 0.78) {
      phase = 'OPEN';
      updateHud(`Demo: ${EXERCISES[currentEx].openLabel} detected!`, 90);
    } else if (phase === 'OPEN' && cycle < 0.22) {
      phase = 'CLOSED';
      registerRep();
    } else {
      updateHud(null, 35 + cycle * 60);
    }

    rafId = requestAnimationFrame(stepDemoLoop);
  }

  function stopActive() {
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    if (timerInterval) { clearInterval(timerInterval); timerInterval = null; }
    if (stream) {
      stream.getTracks().forEach(t => t.stop());
      stream = null;
    }
    prevFrame = null;
    runningMode = null;
    document.getElementById('btnStartExCam').textContent = '📷 Start Camera Verification';
    document.getElementById('btnDemoEx').textContent = '▶ Demo Simulation';
  }

  function startTimer() {
    startTime = Date.now();
    timerInterval = setInterval(() => {
      const elapsed = Math.floor((Date.now() - startTime) / 1000);
      document.getElementById('exTimer').textContent = formatTime(elapsed);
    }, 1000);
  }

  async function toggleCamera() {
    if (runningMode === 'camera') {
      stopActive();
      document.getElementById('exVerifiedPill').textContent = '⏸ Paused';
      document.getElementById('poseEngineBadge').textContent = 'Engine: Paused';
      return;
    }
    stopActive();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      window.AuraFit.Store.toast('Camera unavailable here. Click Demo Simulation to preview!');
      return;
    }
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: 640, height: 480 } });
      const video = document.getElementById('exVideo');
      video.srcObject = stream;
      runningMode = 'camera';
      phase = 'CLOSED';
      document.getElementById('btnStartExCam').textContent = '⏹ Stop Camera';
      document.getElementById('exVerifiedPill').textContent = '✓ Live CV Tracking';
      document.getElementById('poseEngineBadge').textContent = 'Engine: Live Motion Zones';
      updateHud(`Camera live! Perform ${EXERCISES[currentEx].name} inside the guide box.`, 20);
      startTimer();
      stepCameraLoop();
    } catch (e) {
      window.AuraFit.Store.toast('Camera access blocked. Try Demo Simulation or open via localhost.');
    }
  }

  function toggleDemo() {
    if (runningMode === 'demo') {
      stopActive();
      document.getElementById('exVerifiedPill').textContent = '✓ Waiting for camera';
      document.getElementById('poseEngineBadge').textContent = 'Engine: Ready';
      return;
    }
    stopActive();
    runningMode = 'demo';
    phase = 'CLOSED';
    demoPhase = 0;
    document.getElementById('btnDemoEx').textContent = '⏹ Stop Demo';
    document.getElementById('exVerifiedPill').textContent = '▶ Demo Verification Active';
    document.getElementById('poseEngineBadge').textContent = 'Engine: Demo Simulator';
    updateHud(`Simulating ${EXERCISES[currentEx].name} rep verification state machine...`, 50);
    startTimer();
    stepDemoLoop();
  }

  function selectExercise(exKey) {
    if (!EXERCISES[exKey]) return;
    currentEx = exKey;
    document.querySelectorAll('#exerciseSelector .ex-option').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.exercise === exKey);
    });
    document.getElementById('exCoachTip').textContent = 'Tip: ' + EXERCISES[exKey].tip;
    phase = 'CLOSED';
    updateHud(`Selected ${EXERCISES[exKey].name}. Ready to verify your reps!`, 0);
  }

  function renderHistory() {
    const list = document.getElementById('workoutHistoryList');
    const clearBtn = document.getElementById('btnClearWorkouts');
    const items = window.AuraFit.Store.state.workouts.slice(0, 12);
    if (clearBtn) clearBtn.classList.toggle('hidden', items.length === 0);
    if (!items.length) {
      list.innerHTML = `<p class="tiny muted">No verified workouts saved yet. Complete a set and click Save Workout!</p>`;
      return;
    }
    list.innerHTML = items.map(w => `
      <div class="workout-item" style="display:flex;justify-content:space-between;align-items:center;gap:10px;">
        <div>
          <strong>${w.name} — ${w.reps} reps</strong>
          <div class="meal-item-meta">${w.date} • ${w.duration} • ${w.kcal} kcal • ${w.mode}</div>
        </div>
        <button class="btn btn-ghost btn-sm" data-del-workout="${w.id}" title="Erase this workout">✕</button>
      </div>
    `).join('');

    list.querySelectorAll('[data-del-workout]').forEach(btn => {
      btn.addEventListener('click', () => {
        window.AuraFit.Store.removeWorkout(btn.dataset.delWorkout);
        renderHistory();
        if (window.AuraFit.App) window.AuraFit.App.refreshOverview();
        if (window.AuraFit.Nutrition) window.AuraFit.Nutrition.renderAll();
        window.AuraFit.Store.toast('Exercise log entry erased.');
      });
    });
  }

  function saveWorkout() {
    if (repCount <= 0) return;
    const ex = EXERCISES[currentEx];
    const duration = document.getElementById('exTimer').textContent;
    const kcal = (repCount * ex.kcalPerRep).toFixed(1);
    const modeLabel = runningMode === 'camera' ? 'Camera Verified' : 'Demo Verified';
    window.AuraFit.Store.addWorkout({
      exercise: currentEx,
      name: ex.name,
      reps: repCount,
      duration,
      kcal,
      mode: modeLabel
    });
    window.AuraFit.Store.addTimeline('workout', ex.name, `${repCount} verified reps (${kcal} kcal)`);
    window.AuraFit.Store.toast(`Saved ${repCount} ${ex.name} reps!`);
    renderHistory();
    if (window.AuraFit.App) window.AuraFit.App.refreshOverview();
    if (window.AuraFit.Nutrition) window.AuraFit.Nutrition.renderAll();
  }

  function resetSet() {
    repCount = 0;
    phase = 'CLOSED';
    peakConfidence = 0;
    document.getElementById('exTimer').textContent = '00:00';
    if (runningMode) startTime = Date.now();
    updateHud('Set reset. Ready for rep 1!', 0);
  }

  function init() {
    renderHistory();
    updateHud(null, 0);

    document.querySelectorAll('#exerciseSelector .ex-option').forEach(btn => {
      btn.addEventListener('click', () => selectExercise(btn.dataset.exercise));
    });

    document.getElementById('inputRepGoal').addEventListener('change', (e) => {
      repGoal = Math.max(5, Math.min(200, Number(e.target.value) || 20));
      updateHud(null, Number(document.getElementById('exConfidencePct').textContent.replace('%', '')) || 0);
    });

    document.getElementById('btnStartExCam').addEventListener('click', toggleCamera);
    document.getElementById('btnDemoEx').addEventListener('click', toggleDemo);
    document.getElementById('btnResetEx').addEventListener('click', resetSet);
    document.getElementById('btnSaveWorkout').addEventListener('click', saveWorkout);
    const clearBtn = document.getElementById('btnClearWorkouts');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        window.AuraFit.Store.clearWorkouts();
        renderHistory();
        if (window.AuraFit.App) window.AuraFit.App.refreshOverview();
        if (window.AuraFit.Nutrition) window.AuraFit.Nutrition.renderAll();
        window.AuraFit.Store.toast('All exercise logs cleared.');
      });
    }
  }

  window.AuraFit.Exercise = { init, selectExercise, stopActive, renderHistory };
})();
