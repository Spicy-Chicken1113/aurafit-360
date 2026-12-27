window.AuraFit = window.AuraFit || {};

(function () {
  function getDisplayName() {
    const { state } = window.AuraFit.Store;
    const session = window.AuraFit.Auth?.getSession();
    return state.profile.displayName || session?.name || session?.email?.split('@')[0] || 'User';
  }

  function renderAvatarInto(el, sizeClass) {
    if (!el) return;
    const avatar = window.AuraFit.Store.state.profile.avatarDataUrl;
    const name = getDisplayName();
    if (avatar) {
      el.innerHTML = `<img src="${avatar}" alt="${name}" style="width:100%;height:100%;object-fit:cover;border-radius:50%;display:block;" />`;
    } else {
      el.textContent = (name || 'U').charAt(0).toUpperCase();
    }
  }

  function syncSidebarAndHeaderAvatar() {
    renderAvatarInto(document.getElementById('userAvatar'));
    renderAvatarInto(document.getElementById('sidebarAvatar'));
    renderAvatarInto(document.getElementById('profileAvatarPreview'));
    const name = getDisplayName();
    const sidebarName = document.getElementById('sidebarUserName');
    const chipName = document.getElementById('userChipName');
    if (sidebarName) sidebarName.textContent = name;
    if (chipName) chipName.textContent = name;
  }

  function renderProfilePage() {
    const { state } = window.AuraFit.Store;
    const session = window.AuraFit.Auth?.getSession();
    const m = window.AuraFit.Metrics.computeMetrics(state.profile);
    const totalReps = (state.workouts || []).reduce((s, w) => s + (w.reps || 0), 0);
    const totalWorkouts = (state.workouts || []).length;
    const waterToday = window.AuraFit.Store.getWaterToday();

    syncSidebarAndHeaderAvatar();

    const nameInput = document.getElementById('profDisplayName');
    const emailEl = document.getElementById('profEmail');
    const bioInput = document.getElementById('profBio');
    const goalSelect = document.getElementById('profGoal');

    if (nameInput) nameInput.value = getDisplayName();
    if (emailEl) emailEl.textContent = session?.email || 'Guest / Local Profile';
    if (bioInput) bioInput.value = state.profile.bio || '';
    if (goalSelect) goalSelect.value = state.profile.goal || 'maintain';

    const sReps = document.getElementById('profStatReps');
    const sWorkouts = document.getElementById('profStatWorkouts');
    const sWater = document.getElementById('profStatWater');
    const sBmi = document.getElementById('profStatBmi');
    if (sReps) sReps.textContent = totalReps;
    if (sWorkouts) sWorkouts.textContent = totalWorkouts;
    if (sWater) sWater.textContent = `${waterToday} / ${m.waterCups} cups`;
    if (sBmi) sBmi.textContent = `${m.bmi} (${m.category})`;
  }

  function handleAvatarUpload(file) {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      window.AuraFit.Store.toast('Please choose a valid image file.');
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      // Resize to a crisp 200x200 square to keep localStorage fast & light
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = 200;
        c.height = 200;
        const ctx = c.getContext('2d');
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;
        ctx.drawImage(img, sx, sy, side, side, 0, 0, 200, 200);
        window.AuraFit.Store.state.profile.avatarDataUrl = c.toDataURL('image/jpeg', 0.8);
        window.AuraFit.Store.save();
        renderProfilePage();
        if (window.AuraFit.Leaderboard) window.AuraFit.Leaderboard.render();
        window.AuraFit.Store.toast('Profile picture updated!');
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  }

  function saveProfileDetails() {
    const { state } = window.AuraFit.Store;
    const nameVal = (document.getElementById('profDisplayName').value || '').trim();
    const bioVal = (document.getElementById('profBio').value || '').trim();
    const goalVal = document.getElementById('profGoal').value || 'maintain';

    if (nameVal) state.profile.displayName = nameVal;
    state.profile.bio = bioVal;
    state.profile.goal = goalVal;
    window.AuraFit.Store.save();

    // Update session display name too
    try {
      const session = JSON.parse(localStorage.getItem('aurafit360_session_v1') || 'null');
      if (session && nameVal) {
        session.name = nameVal;
        localStorage.setItem('aurafit360_session_v1', JSON.stringify(session));
      }
    } catch (_) {}

    renderProfilePage();
    if (window.AuraFit.Leaderboard) window.AuraFit.Leaderboard.render();
    window.AuraFit.Store.toast('Profile saved!');
  }

  function removeAvatar() {
    window.AuraFit.Store.state.profile.avatarDataUrl = null;
    window.AuraFit.Store.save();
    renderProfilePage();
    if (window.AuraFit.Leaderboard) window.AuraFit.Leaderboard.render();
    window.AuraFit.Store.toast('Profile picture removed.');
  }

  function init() {
    renderProfilePage();

    const upload = document.getElementById('inputAvatarUpload');
    if (upload) upload.addEventListener('change', (e) => handleAvatarUpload(e.target.files[0]));

    const btnRemove = document.getElementById('btnRemoveAvatar');
    if (btnRemove) btnRemove.addEventListener('click', removeAvatar);

    const btnSave = document.getElementById('btnSaveProfile');
    if (btnSave) btnSave.addEventListener('click', saveProfileDetails);
  }

  window.AuraFit.Profile = { init, renderProfilePage, syncSidebarAndHeaderAvatar, getDisplayName };
})();
