window.AuraFit = window.AuraFit || {};

(function () {
  let currentMetric = 'reps'; // 'reps' | 'workouts' | 'water'

  function gatherEntries() {
    const today = window.AuraFit.Store.todayKey();
    const session = window.AuraFit.Auth?.getSession();
    const myEmail = session?.email?.toLowerCase() || '';
    const entries = [];

    // Show ONLY real accounts registered in this browser (no fake/sample users)
    try {
      const accounts = JSON.parse(localStorage.getItem('aurafit360_accounts_v1') || '{}');
      Object.values(accounts).forEach(acc => {
        const isMe = myEmail && acc.email.toLowerCase() === myEmail;
        let data = null;
        try {
          data = isMe ? window.AuraFit.Store.state : JSON.parse(localStorage.getItem(acc.storageKey) || 'null');
        } catch (_) {}
        const workouts = data?.workouts || [];
        const totalReps = workouts.reduce((s, w) => s + (w.reps || 0), 0);
        const waterToday = (data?.waterByDate && data.waterByDate[today]) || 0;
        entries.push({
          id: acc.email,
          name: (data?.profile?.displayName) || acc.name || acc.email.split('@')[0],
          avatar: data?.profile?.avatarDataUrl || null,
          totalReps,
          workouts: workouts.length,
          waterToday,
          isMe
        });
      });
    } catch (_) {}

    entries.sort((a, b) => {
      if (currentMetric === 'workouts') return b.workouts - a.workouts;
      if (currentMetric === 'water') return b.waterToday - a.waterToday;
      return b.totalReps - a.totalReps;
    });

    return entries;
  }

  function render() {
    const list = document.getElementById('leaderboardList');
    if (!list) return;
    const t = window.AuraFit.I18n ? window.AuraFit.I18n.t : (k) => k;
    const entries = gatherEntries();

    const myRankEl = document.getElementById('lbMyRank');
    const myIndex = entries.findIndex(e => e.isMe);
    if (myRankEl) myRankEl.textContent = myIndex >= 0 ? '#' + (myIndex + 1) : '—';

    if (!entries.length) {
      list.innerHTML = `<div class="empty-state"><p class="tiny muted">${t('lb_empty') || 'No registered users yet. Sign up to appear on the leaderboard!'}</p></div>`;
      return;
    }

    const rowsHtml = entries.map((e, i) => {
      const rank = i + 1;
      const score = currentMetric === 'workouts'
        ? `${e.workouts} ${t('lb_unit_workouts') || 'workouts'}`
        : currentMetric === 'water'
          ? `${e.waterToday} ${t('lb_unit_cups') || 'cups'}`
          : `${e.totalReps} ${t('lb_unit_reps') || 'reps'}`;
      const avatarHtml = e.avatar
        ? `<img src="${e.avatar}" alt="${e.name}" style="width:100%;height:100%;object-fit:cover;border-radius:50%;" />`
        : (e.name || 'U').charAt(0).toUpperCase();

      return `
        <div class="lb-row ${e.isMe ? 'lb-me' : ''}">
          <div class="lb-rank">${rank}</div>
          <div class="lb-avatar">${avatarHtml}</div>
          <div class="lb-info">
            <strong>${e.name} ${e.isMe ? `<span class="badge badge-good">${t('lb_you') || 'You'}</span>` : ''}</strong>
            <div class="meal-item-meta">${e.totalReps} ${t('lb_unit_reps') || 'reps'} • ${e.workouts} ${t('lb_unit_workouts') || 'workouts'} • ${e.waterToday} ${t('lb_unit_cups') || 'cups'}</div>
          </div>
          <div class="lb-score">${score}</div>
        </div>
      `;
    }).join('');

    const hintHtml = entries.length === 1
      ? `<p class="tiny muted mt-12" style="text-align:center;">${t('lb_real_note') || 'Showing real registered accounts stored in this browser. Sign up another account to compare progress!'}</p>`
      : '';

    list.innerHTML = rowsHtml + hintHtml;
  }

  function init() {
    document.querySelectorAll('.lb-filter-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.lb-filter-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentMetric = btn.dataset.lbMetric;
        render();
      });
    });
    render();
  }

  window.AuraFit.Leaderboard = { init, render };
})();
