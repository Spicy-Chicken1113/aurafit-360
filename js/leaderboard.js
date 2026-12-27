window.AuraFit = window.AuraFit || {};

(function () {
  const SAMPLE_PEERS = [
    { id: 'peer_1', name: 'Mina Park', totalReps: 185, workouts: 9, waterToday: 8, isSample: true },
    { id: 'peer_2', name: 'Alex Rivera', totalReps: 140, workouts: 7, waterToday: 7, isSample: true },
    { id: 'peer_3', name: 'Kenji Sato', totalReps: 95, workouts: 5, waterToday: 6, isSample: true },
    { id: 'peer_4', name: 'Emma Chen', totalReps: 60, workouts: 3, waterToday: 5, isSample: true }
  ];

  let currentMetric = 'reps'; // 'reps' | 'workouts' | 'water'

  function gatherEntries() {
    const today = window.AuraFit.Store.todayKey();
    const session = window.AuraFit.Auth?.getSession();
    const myEmail = session?.email?.toLowerCase() || '';
    const entries = [];

    // Add all local accounts created in this browser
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
          isMe,
          isSample: false
        });
      });
    } catch (_) {}

    // Ensure current guest/active user is shown if no account match
    if (!entries.some(e => e.isMe)) {
      const st = window.AuraFit.Store.state;
      const workouts = st.workouts || [];
      entries.push({
        id: 'current_user',
        name: window.AuraFit.Profile?.getDisplayName() || 'You',
        avatar: st.profile?.avatarDataUrl || null,
        totalReps: workouts.reduce((s, w) => s + (w.reps || 0), 0),
        workouts: workouts.length,
        waterToday: window.AuraFit.Store.getWaterToday(),
        isMe: true,
        isSample: false
      });
    }

    // Add sample community peers so the board is motivating on day 1
    SAMPLE_PEERS.forEach(p => entries.push(Object.assign({}, p, { avatar: null, isMe: false })));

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
    const entries = gatherEntries();

    const myRankEl = document.getElementById('lbMyRank');
    const myIndex = entries.findIndex(e => e.isMe);
    if (myRankEl) myRankEl.textContent = myIndex >= 0 ? '#' + (myIndex + 1) : '—';

    list.innerHTML = entries.map((e, i) => {
      const rank = i + 1;
      const score = currentMetric === 'workouts'
        ? `${e.workouts} workout${e.workouts === 1 ? '' : 's'}`
        : currentMetric === 'water'
          ? `${e.waterToday} cup${e.waterToday === 1 ? '' : 's'} today`
          : `${e.totalReps} reps`;
      const avatarHtml = e.avatar
        ? `<img src="${e.avatar}" alt="${e.name}" style="width:100%;height:100%;object-fit:cover;border-radius:50%;" />`
        : (e.name || 'U').charAt(0).toUpperCase();

      return `
        <div class="lb-row ${e.isMe ? 'lb-me' : ''}">
          <div class="lb-rank">${rank}</div>
          <div class="lb-avatar">${avatarHtml}</div>
          <div class="lb-info">
            <strong>${e.name} ${e.isMe ? '<span class="badge badge-good">You</span>' : (e.isSample ? '<span class="badge">Sample</span>' : '')}</strong>
            <div class="meal-item-meta">${e.totalReps} reps • ${e.workouts} sessions • ${e.waterToday} cups today</div>
          </div>
          <div class="lb-score">${score}</div>
        </div>
      `;
    }).join('');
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
