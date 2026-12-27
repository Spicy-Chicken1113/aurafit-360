# AuraFit 360

A zero-build, privacy-first wellness web app that combines:

1. **360° Body Scanner & Composition Stats** — Enter your height & weight (Metric or Imperial) and provide 4 views (Front `0°`, Right `90°`, Back `180°`, Left `270°`) via live guided camera, a 360° video (auto-extracts 4 frames), or uploaded photos. Calculates BMI, estimated body fat %, lean/fat mass, BMR, TDEE, healthy weight range, ideal body weight, estimated WHtR, and includes an interactive 360° orbit viewer.
2. **Symptoms & Relief Guide** — Pick or type symptoms, severity, and duration to get practical, non-diagnostic relief steps, lifestyle/posture checks, hydration correlations, and recovery exercises.
3. **Food, Water & Smart Habit Coach** — Track cups of water against your personalized daily goal and log meals to receive macro estimates and actionable healthy habit suggestions.
4. **Live Camera Exercise Verifier** — Real-time motion-zone verification confirms you actually performed **Jumping Jacks**, **Bodyweight Squats**, **High Knees**, or **Shoulder Arm Raises**, complete with rep counter, confidence bar, audio chimes/voice cues, and a built-in **Demo Simulation** mode.

## Quick Start

### Option A — Localhost server (recommended for camera access)
Run in PowerShell:
```powershell
powershell -ExecutionPolicy Bypass -File .\start-server.ps1
```
Then open `http://localhost:8080` in Chrome or Edge.

### Option B — Open directly
Double-click `index.html` to open it in your browser. All features work locally using `localStorage` (note: some browsers require `http://localhost` for webcam permissions).

## Optional Gemini API Upgrade

AuraFit 360 works out of the box in **Smart Local Mode**. Click the status pill in the top-right corner to add a Google Gemini API key (`gemini-helium`, `gemini-4-neon`, or `gemini-3.5-flash-lite`) for live multimodal 360° vision analysis, AI symptom relief, and meal macro estimation. Your key is stored only in your browser's `localStorage`.
