import { auth, db, getRank, RANKS } from '../../firebase-config.js';
import { doc, onSnapshot, collection, getDocs } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

let unsubscriber = null;

export async function render() {
  return `
    <div class="page-container animate-enter">
      <div class="page-head-row">
        <div class="page-head-text">
          <h1 class="page-title"><i data-lucide="award" width="28" height="28" class="text-warning"></i> Xếp hạng cá nhân</h1>
          <p class="page-subtitle">Theo dõi cấp bậc học tập tuần này, phân bổ điểm 5 chế độ và lộ trình thăng hạng</p>
        </div>
        <div class="page-head-actions">
          <button type="button" class="btn btn-primary d-inline-flex align-items-center justify-content-center gap-2" id="rankGoPracticeBtn">
            <i data-lucide="flame" width="18" height="18"></i> Tích thêm điểm
          </button>
        </div>
      </div>

      <div class="row g-4">
        <!-- Cột trái: Rank hiện tại & tiến độ -->
        <div class="col-lg-7">
          <div class="card h-100 d-flex flex-column justify-content-between" id="rankMainCard" style="min-height: 360px;">
            <div class="text-center p-5 my-auto">
              <div class="spinner-border text-primary" role="status"></div>
              <p class="mt-2 text-muted mb-0">Đang tải thông tin rank của bạn...</p>
            </div>
          </div>
        </div>

        <!-- Cột phải: Đếm ngược reset & Phân bổ 5 chế độ -->
        <div class="col-lg-5">
          <div class="card h-100" id="rankStatsCard" style="min-height: 360px;">
            <div class="text-center p-5 my-auto">
              <div class="spinner-border text-primary" role="status"></div>
              <p class="mt-2 text-muted mb-0">Đang tải thống kê...</p>
            </div>
          </div>
        </div>
      </div>

      <!-- Lộ trình 7 cấp bậc Rank trực quan -->
      <div class="card mt-4">
        <div class="mb-3">
          <h2 class="fs-5 fw-bold m-0 d-flex align-items-center gap-2"><i data-lucide="trophy" width="20" height="20" class="text-warning"></i> Lộ trình 7 cấp bậc Rank</h2>
          <p class="text-muted small mt-1 mb-0">Hệ thống gồm 7 bậc từ Iron đến Chromium. Sau mỗi tuần, 1/3 điểm số sẽ được giữ lại sang chu kỳ mới.</p>
        </div>
        <div class="rank-ladder-grid" id="rankLadderGrid"></div>
      </div>
    </div>
  `;
}

export async function mount() {
  const pageTitleEl = document.getElementById('pageTitle');
  if (pageTitleEl) {
    pageTitleEl.textContent = 'Xếp hạng';
  }
  document.getElementById('rankGoPracticeBtn')?.addEventListener('click', () => {
    window.router?.navigateTo('practice');
  });
  loadPersonalRank();
}

function loadPersonalRank() {
  const user = auth.currentUser;
  if (!user) return;

  const userRef = doc(db, 'users', user.uid);

  unsubscriber = onSnapshot(userRef, async (docSnap) => {
    const mainCard = document.getElementById('rankMainCard');
    const statsCard = document.getElementById('rankStatsCard');
    const ladderGrid = document.getElementById('rankLadderGrid');
    if (!mainCard || !statsCard) return;

    const userData = docSnap.exists() ? docSnap.data() : {};
    const totalPoints = userData.totalPoints || 0;
    const rankPeriodStartAt = userData.rankPeriodStartAt;

    const rank = getRank(totalPoints);
    window.updateRankTheme?.(rank, totalPoints);
    const currentRankIdx = RANKS.findIndex(r => r.name === rank.name);
    const nextRank = currentRankIdx + 1 < RANKS.length ? RANKS[currentRankIdx + 1] : null;

    let progressPercent = 100;
    let progressText = 'Bạn đang ở cấp bậc cao nhất!';
    if (nextRank) {
      const range = nextRank.min - rank.min;
      const gained = totalPoints - rank.min;
      progressPercent = Math.min(100, Math.max(0, (gained / range) * 100));
      progressText = `Cần thêm ${nextRank.min - totalPoints}đ để lên hạng ${nextRank.name}`;
    }

    let timeLeftStr = 'Chưa bắt đầu chu kỳ';
    let nextResetDateStr = '--/--/----';
    const carryOverEstimate = Math.round(totalPoints / 3);

    if (rankPeriodStartAt) {
      const periodTime = rankPeriodStartAt.toDate
        ? rankPeriodStartAt.toDate().getTime()
        : new Date(rankPeriodStartAt).getTime();

      const resetDate = new Date(periodTime);
      resetDate.setDate(resetDate.getDate() + 7);
      resetDate.setHours(0, 0, 0, 0);

      nextResetDateStr = resetDate.toLocaleDateString('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });

      const timeLeftMs = resetDate.getTime() - Date.now();
      if (timeLeftMs > 0) {
        const days = Math.floor(timeLeftMs / (24 * 60 * 60 * 1000));
        const hours = Math.floor((timeLeftMs % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000));
        timeLeftStr = `${days} ngày ${hours} giờ`;
      } else {
        timeLeftStr = 'Chu kỳ đã kết thúc · Sắp reset';
      }
    }

    // Tổng hợp điểm đủ cả 5 chế độ luyện tập
    const modePoints = {
      multiple_choice: 0,
      quiz: 0,
      matchpairs: 0,
      listening: 0,
      ai_quiz: 0
    };
    let highestCombo = 0;

    try {
      const snap = await getDocs(collection(db, 'users', user.uid, 'quizAttempts'));
      snap.forEach(d => {
        const data = d.data();
        const pts = Number(data.points || 0);
        if (data.mode in modePoints) {
          modePoints[data.mode] += pts;
        }
        if (data.maxCombo && data.maxCombo > highestCombo) {
          highestCombo = data.maxCombo;
        }
      });
    } catch (err) {
      console.error('Lỗi load attempts:', err);
    }

    mainCard.innerHTML = `
      <div class="text-center my-auto py-2">
        <div class="small fw-bold text-uppercase text-muted mb-3" style="letter-spacing:0.08em;">Cấp bậc hiện tại</div>
        <div class="rank-emblem" style="--rank-color:${rank.color}; background:${rank.color}1a; border:3px solid ${rank.color};">
          <i data-lucide="${rank.icon}" width="52" height="52" style="color:${rank.color};"></i>
        </div>
        <h2 class="fw-extrabold text-uppercase m-0" style="color:${rank.color}; font-size:2rem; letter-spacing:0.04em;">${rank.name}</h2>
        <div class="mt-2 fw-extrabold" style="font-size:2.35rem; line-height:1.1; font-variant-numeric:tabular-nums;">
          ${totalPoints} <span class="fs-6 fw-semibold text-muted">điểm</span>
        </div>
      </div>

      <div class="mt-4">
        <div class="d-flex justify-content-between align-items-center mb-2 small fw-bold">
          <span class="text-muted">${rank.name} (${rank.min}đ)</span>
          <span style="color:${nextRank ? nextRank.color : rank.color};">${nextRank ? `${nextRank.name} (${nextRank.min}đ)` : 'Hạng tối đa'}</span>
        </div>
        <div class="match-timer-bar" style="height:12px; margin-bottom:8px;">
          <div class="match-timer-fill" style="width:${progressPercent}%; background:linear-gradient(90deg, ${rank.color}, ${nextRank ? nextRank.color : rank.color});"></div>
        </div>
        <div class="text-center text-muted small fw-semibold">${progressText}</div>

        <div class="d-flex align-items-center justify-content-between gap-2 mt-4 pt-3 border-top">
          <div class="small">
            <div class="fw-bold">Đổi màu giao diện theo Rank</div>
            <div class="text-muted" style="font-size:0.8rem;">Tắt để giữ tông màu xanh dương mặc định</div>
          </div>
          <div class="form-check form-switch m-0">
            <input class="form-check-input" type="checkbox" role="switch" id="leaderboardRankThemeSwitch" aria-label="Đổi màu giao diện theo Rank" style="width:2.6em; height:1.35em; cursor:pointer;" ${(window.getRankThemePreference?.() ?? 'on') === 'on' ? 'checked' : ''} />
          </div>
        </div>
      </div>
    `;

    const breakdownItems = [
      { icon: 'list-checks', label: 'Trắc nghiệm 4 đáp án', val: `${modePoints.multiple_choice}đ`, color: 'var(--mode-mcq)' },
      { icon: 'edit-3', label: 'Quiz Văn bản', val: `${modePoints.quiz}đ`, color: 'var(--mode-quiz)' },
      { icon: 'shuffle', label: 'Match Pairs', val: `${modePoints.matchpairs}đ`, color: 'var(--mode-match)' },
      { icon: 'headphones', label: 'Listening', val: `${modePoints.listening}đ`, color: 'var(--mode-listening)' },
      { icon: 'sparkles', label: 'AI Quiz', val: `${modePoints.ai_quiz}đ`, color: 'var(--mode-ai)' }
    ];

    statsCard.innerHTML = `
      <h3 class="fs-6 fw-bold mb-3 d-flex align-items-center gap-2"><i data-lucide="bar-chart-3" width="18" height="18" class="text-primary"></i> Chu kỳ tuần & Phân bổ điểm</h3>

      <div class="row g-2 mb-3">
        <div class="col-6">
          <div class="p-3 rounded-4 border h-100" style="background:var(--tint-blue);">
            <div class="text-muted small fw-semibold mb-1">Reset tuần sau</div>
            <div class="fw-bold text-primary" style="font-size:0.98rem;">${timeLeftStr}</div>
            <div class="text-muted" style="font-size:0.72rem;">${nextResetDateStr}</div>
          </div>
        </div>
        <div class="col-6">
          <div class="p-3 rounded-4 border h-100" style="background:var(--tint-green);">
            <div class="text-muted small fw-semibold mb-1">Điểm bảo lưu (1/3)</div>
            <div class="fw-bold text-success" style="font-size:1.05rem;">~ ${carryOverEstimate}đ</div>
            <div class="text-muted" style="font-size:0.72rem;">Combo đỉnh: x${highestCombo}</div>
          </div>
        </div>
      </div>

      <div class="small">
        ${breakdownItems.map(item => `
          <div class="score-breakdown-row">
            <span class="d-inline-flex align-items-center gap-2 fw-semibold">
              <i data-lucide="${item.icon}" width="15" height="15" style="color:${item.color};"></i>
              ${item.label}
            </span>
            <span class="fw-bold" style="font-variant-numeric:tabular-nums;">${item.val}</span>
          </div>
        `).join('')}
      </div>
    `;

    if (ladderGrid) {
      ladderGrid.innerHTML = RANKS.map((r, idx) => {
        const isCurrent = idx === currentRankIdx;
        const isPassed = idx < currentRankIdx;
        const stateCls = isCurrent ? 'is-current' : isPassed ? 'is-passed' : 'is-locked';
        const stateTag = isCurrent
          ? `<span class="status-pill is-good rank-tier-badge">Hiện tại</span>`
          : isPassed
            ? `<span class="rank-tier-badge text-success" title="Đã vượt qua"><i data-lucide="check-circle-2" width="16" height="16"></i></span>`
            : `<span class="rank-tier-badge text-muted" title="Chưa mở khóa"><i data-lucide="lock" width="14" height="14"></i></span>`;

        return `
          <div class="rank-tier-card ${stateCls}" style="--tier-color:${r.color};">
            ${stateTag}
            <div class="rank-tier-icon">
              <i data-lucide="${r.icon}" width="24" height="24"></i>
            </div>
            <div class="fw-bold" style="color:${r.color};">${r.name}</div>
            <div class="small text-muted mt-1" style="font-variant-numeric:tabular-nums;">
              ${r.min}đ${r.max === Infinity ? '+' : ` – ${r.max}đ`}
            </div>
          </div>
        `;
      }).join('');
    }

    const rankThemeSwitch = document.getElementById('leaderboardRankThemeSwitch');
    rankThemeSwitch?.addEventListener('change', () => {
      window.setRankThemePreference?.(rankThemeSwitch.checked ? 'on' : 'off', { notify: true });
    });

    if (window.lucide) lucide.createIcons({ root: document.getElementById('pageContent') });
  });
}

export function unmount() {
  if (unsubscriber) {
    unsubscriber();
    unsubscriber = null;
  }
}
