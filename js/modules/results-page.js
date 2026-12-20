// Module Trang Kết quả (Results Page) - Tổng quan KPI, Lịch sử làm bài & Từ đã thuộc
import { auth, db } from '../../firebase-config.js';
import { collection, query, orderBy, onSnapshot, limit } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { escapeHtml } from '../core/data-utils.js';

const PART_OF_SPEECH = {
  noun: 'Danh từ', verb: 'Động từ', adjective: 'Tính từ', adverb: 'Trạng từ',
  pronoun: 'Đại từ', preposition: 'Giới từ', conjunction: 'Liên từ',
  interjection: 'Thán từ', 'phrasal verb': 'Cụm động từ', idiom: 'Thành ngữ', other: 'Khác'
};

let unsubscribers = [];
let latestMastered = [];
let latestAttempts = [];
let activeTab = 'all';

function getEnglish(word = {}) {
  return word.english || word.englishWord || '';
}

export async function render() {
  return `
    <div class="page-container animate-enter">
      <div class="page-head-row">
        <div class="page-head-text">
          <h1 class="page-title">Kết quả học tập</h1>
          <p class="page-subtitle">Theo dõi độ chính xác, lịch sử bài làm và những từ đã thuộc vững</p>
        </div>
        <div class="page-head-actions">
          <button type="button" class="btn btn-primary d-inline-flex align-items-center justify-content-center gap-2" id="resultsGoPracticeBtn">
            <i data-lucide="play" width="18" height="18"></i> Luyện tập ngay
          </button>
        </div>
      </div>

      <!-- 4 KPI tổng quan -->
      <div class="results-kpi-grid">
        <div class="results-kpi-card">
          <div class="rk-top"><span>Bài đã hoàn thành</span><i data-lucide="clipboard-check" width="16" height="16" class="text-primary"></i></div>
          <div class="rk-val text-primary" id="resKpiAttempts">0</div>
        </div>
        <div class="results-kpi-card">
          <div class="rk-top"><span>Chính xác trung bình</span><i data-lucide="target" width="16" height="16" class="text-success"></i></div>
          <div class="rk-val text-success" id="resKpiAvgAcc">0%</div>
        </div>
        <div class="results-kpi-card">
          <div class="rk-top"><span>Từ đạt ≥ 80%</span><i data-lucide="award" width="16" height="16" style="color:var(--mode-listening);"></i></div>
          <div class="rk-val" style="color:var(--mode-listening);" id="resKpiMastered">0</div>
        </div>
        <div class="results-kpi-card">
          <div class="rk-top"><span>Điểm cao nhất / bài</span><i data-lucide="flame" width="16" height="16" class="text-warning"></i></div>
          <div class="rk-val text-warning" id="resKpiBestPoints">0đ</div>
        </div>
      </div>

      <!-- Thanh lọc nhanh hiển thị -->
      <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
        <div class="seg" id="resultsViewSeg" role="group" aria-label="Chọn phần hiển thị">
          <button type="button" data-res-tab="all" aria-pressed="true">Tất cả</button>
          <button type="button" data-res-tab="history" aria-pressed="false">Lịch sử bài làm</button>
          <button type="button" data-res-tab="mastered" aria-pressed="false">Từ đã thuộc</button>
        </div>
      </div>

      <div class="stagger-fade">
        <!-- History -->
        <section class="card" id="resultsHistorySection">
          <div class="d-flex justify-content-between align-items-start gap-3 flex-wrap mb-3">
            <div>
              <h2 class="fs-5 fw-bold m-0 d-flex align-items-center gap-2"><i data-lucide="history" width="20" height="20" class="text-primary"></i> Lịch sử bài làm gần đây</h2>
              <div class="text-muted small mt-1">10 bài kiểm tra mới nhất của bạn</div>
            </div>
          </div>
          <div id="historyContainer">
            <div class="empty-state">
              <div class="empty-icon"><i data-lucide="clipboard-list"></i></div>
              <h3>Chưa có bài luyện tập nào</h3>
              <p class="mb-0">Hoàn thành bài đầu tiên để xem thống kê chi tiết tại đây.</p>
            </div>
          </div>
        </section>

        <!-- Mastered words -->
        <section class="card" id="resultsMasteredSection">
          <div class="d-flex justify-content-between align-items-start gap-3 flex-wrap mb-3">
            <div>
              <h2 class="fs-5 fw-bold m-0 d-flex align-items-center gap-2"><i data-lucide="award" width="20" height="20" class="text-success"></i> Từ đã thuộc vững</h2>
              <div class="text-muted small mt-1">Top 20 từ có độ chính xác ≥ 80%</div>
            </div>
          </div>
          <div id="rankingContainer">
            <div class="empty-state">
              <div class="empty-icon"><i data-lucide="bar-chart-2"></i></div>
              <h3>Chưa có từ nào đạt mốc 80%</h3>
              <p class="mb-0">Luyện tập đều mỗi ngày để chinh phục danh sách này nhé.</p>
            </div>
          </div>
        </section>
      </div>
    </div>
  `;
}

export async function mount() {
  const pageTitleEl = document.getElementById('pageTitle');
  if (pageTitleEl) {
    pageTitleEl.textContent = 'Kết quả';
  }
  activeTab = 'all';

  document.getElementById('resultsGoPracticeBtn')?.addEventListener('click', () => {
    window.router?.navigateTo('practice');
  });

  document.getElementById('resultsViewSeg')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-res-tab]');
    if (!btn) return;
    activeTab = btn.dataset.resTab || 'all';
    document.querySelectorAll('#resultsViewSeg [data-res-tab]').forEach(b => {
      b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
    });
    const histSec = document.getElementById('resultsHistorySection');
    const mastSec = document.getElementById('resultsMasteredSection');
    if (histSec) histSec.hidden = activeTab === 'mastered';
    if (mastSec) mastSec.hidden = activeTab === 'history';
  });

  loadRanking();
  loadHistory();
}

function updateSummaryKpis() {
  const totalAttempts = latestAttempts.length;
  const avgAcc = totalAttempts
    ? Math.round(latestAttempts.reduce((acc, a) => {
        const total = a.totalQuestions || a.total || 0;
        const correct = a.correctAnswers || a.correct || 0;
        const pct = a.scorePercent ?? a.percent ?? Math.round((correct / Math.max(total, 1)) * 100);
        return acc + pct;
      }, 0) / totalAttempts)
    : 0;
  const bestPoints = latestAttempts.reduce((max, a) => Math.max(max, Number(a.points || 0)), 0);

  const setText = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  setText('resKpiAttempts', String(totalAttempts));
  setText('resKpiAvgAcc', `${avgAcc}%`);
  setText('resKpiMastered', String(latestMastered.length));
  setText('resKpiBestPoints', `${bestPoints}đ`);
}

function getModeMeta(mode) {
  if (mode === 'multiple_choice') return { icon: 'list-checks', label: 'Trắc nghiệm 4 đáp án' };
  if (mode === 'listening') return { icon: 'headphones', label: 'Listening' };
  if (mode === 'matchpairs') return { icon: 'shuffle', label: 'Match Pairs' };
  if (mode === 'ai_quiz') return { icon: 'sparkles', label: 'AI Quiz' };
  return { icon: 'edit-3', label: 'Quiz Văn bản' };
}

function getDirectionLabel(direction) {
  if (direction === 'en-vi') return 'EN → VI';
  if (direction === 'vi-en') return 'VI → EN';
  if (direction === 'ai') return '<span class="text-info d-inline-flex align-items-center gap-1"><i data-lucide="sparkles" width="12" height="12"></i> AI</span>';
  return '<span class="d-inline-flex align-items-center gap-1"><i data-lucide="arrow-left-right" width="13" height="13"></i> Ngẫu nhiên</span>';
}

function loadRanking() {
  const user = auth.currentUser;
  if (!user) return;

  const q = query(
    collection(db, 'users', user.uid, 'vocabulary'),
    orderBy('stats.accuracy', 'desc'),
    limit(20)
  );

  unsubscribers.push(onSnapshot(q, snapshot => {
    latestMastered = snapshot.docs
      .map(d => ({ id: d.id, ...d.data() }))
      .filter(w => (w.stats?.accuracy || 0) >= 80 && (w.stats?.totalAnswered || 0) > 0);

    updateSummaryKpis();

    const container = document.getElementById('rankingContainer');
    if (!container) return;

    if (latestMastered.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon"><i data-lucide="bar-chart-2"></i></div>
          <h3>Chưa có từ nào đạt mốc 80%</h3>
          <p>Hãy luyện tập vài lượt để các từ quen thuộc xuất hiện tại đây.</p>
          <button type="button" class="btn btn-primary btn-sm" onclick="window.router?.navigateTo('practice')">Luyện tập ngay</button>
        </div>
      `;
      if (window.lucide) lucide.createIcons({ root: container });
      return;
    }

    const desktopHtml = `
      <div class="results-table-desktop table-wrap">
        <table class="table table-hover align-middle mb-0" style="min-width:520px;">
          <thead class="table-light">
            <tr>
              <th class="small text-muted text-uppercase">#</th>
              <th class="small text-muted text-uppercase">Từ tiếng Anh</th>
              <th class="small text-muted text-uppercase">Loại từ</th>
              <th class="small text-muted text-uppercase">Nghĩa</th>
              <th class="small text-muted text-uppercase">Độ chính xác</th>
              <th class="small text-muted text-uppercase">Số lần</th>
            </tr>
          </thead>
          <tbody>
            ${latestMastered.map((w, i) => {
              const acc = w.stats?.accuracy || 0;
              const cnt = w.stats?.totalAnswered || 0;
              return `
                <tr>
                  <td class="text-muted fw-bold">${i + 1}</td>
                  <td class="fw-bold">${escapeHtml(getEnglish(w))}</td>
                  <td><span class="pos-chip">${escapeHtml(PART_OF_SPEECH[w.partOfSpeech] || w.partOfSpeech || '-')}</span></td>
                  <td>${escapeHtml(w.meaning || '')}</td>
                  <td><span class="status-pill is-good">${acc}%</span></td>
                  <td class="text-muted fw-semibold">${cnt}</td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;

    const mobileHtml = `
      <div class="results-mobile-list">
        ${latestMastered.map((w, i) => {
          const acc = w.stats?.accuracy || 0;
          const cnt = w.stats?.totalAnswered || 0;
          return `
            <div class="results-mobile-card">
              <div class="d-flex justify-content-between align-items-center gap-2 mb-1">
                <span class="fw-bold">#${i + 1} · ${escapeHtml(getEnglish(w))}</span>
                <span class="status-pill is-good">${acc}% · ${cnt} lượt</span>
              </div>
              <div class="small text-muted">${escapeHtml(w.meaning || '')}</div>
            </div>
          `;
        }).join('')}
      </div>
    `;

    container.innerHTML = desktopHtml + mobileHtml;
    if (window.lucide) lucide.createIcons({ root: container });
  }));
}

function loadHistory() {
  const user = auth.currentUser;
  if (!user) return;

  const q = query(
    collection(db, 'users', user.uid, 'quizAttempts'),
    orderBy('createdAt', 'desc'),
    limit(10)
  );

  unsubscribers.push(onSnapshot(q, snapshot => {
    latestAttempts = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
    updateSummaryKpis();

    const container = document.getElementById('historyContainer');
    if (!container) return;

    if (latestAttempts.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon"><i data-lucide="clipboard-list"></i></div>
          <h3>Chưa có bài quiz nào</h3>
          <p>Bắt đầu một bài luyện tập ngắn để theo dõi tiến bộ của bạn.</p>
          <button type="button" class="btn btn-primary btn-sm" onclick="window.router?.navigateTo('practice')">Bắt đầu luyện tập</button>
        </div>
      `;
      if (window.lucide) lucide.createIcons({ root: container });
      return;
    }

    const desktopHtml = `
      <div class="results-table-desktop table-wrap">
        <table class="table table-hover align-middle mb-0" style="min-width:620px;">
          <thead class="table-light">
            <tr>
              <th class="small text-muted text-uppercase">Ngày làm</th>
              <th class="small text-muted text-uppercase">Chế độ</th>
              <th class="small text-muted text-uppercase">Chiều dịch</th>
              <th class="small text-muted text-uppercase">Đúng / Tổng</th>
              <th class="small text-muted text-uppercase">Điểm</th>
              <th class="small text-muted text-uppercase">Kết quả</th>
            </tr>
          </thead>
          <tbody>
            ${latestAttempts.map(d => {
              const date = d.createdAt?.toDate?.() || new Date();
              const totalQuestions = d.totalQuestions || d.total || 0;
              const correctAnswers = d.correctAnswers || d.correct || 0;
              const scorePercent = d.scorePercent ?? d.percent ?? Math.round((correctAnswers / Math.max(totalQuestions, 1)) * 100);
              const pillCls = scorePercent >= 80 ? 'is-good' : scorePercent >= 60 ? 'is-mid' : 'is-weak';
              const modeMeta = getModeMeta(d.mode);
              const directionLabel = getDirectionLabel(d.direction || d.directionMode);

              return `
                <tr>
                  <td class="small text-muted">${date.toLocaleString('vi-VN')}</td>
                  <td><span class="badge bg-primary-subtle text-primary-emphasis d-inline-flex align-items-center gap-1"><i data-lucide="${modeMeta.icon}" width="14" height="14"></i> ${modeMeta.label}</span></td>
                  <td class="small">${directionLabel}</td>
                  <td class="fw-semibold">${correctAnswers}/${totalQuestions}</td>
                  <td class="fw-bold text-primary">${d.points ? `+${d.points}đ` : '--'}</td>
                  <td><span class="status-pill ${pillCls}">${scorePercent}%</span></td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;

    const mobileHtml = `
      <div class="results-mobile-list">
        ${latestAttempts.map(d => {
          const date = d.createdAt?.toDate?.() || new Date();
          const totalQuestions = d.totalQuestions || d.total || 0;
          const correctAnswers = d.correctAnswers || d.correct || 0;
          const scorePercent = d.scorePercent ?? d.percent ?? Math.round((correctAnswers / Math.max(totalQuestions, 1)) * 100);
          const pillCls = scorePercent >= 80 ? 'is-good' : scorePercent >= 60 ? 'is-mid' : 'is-weak';
          const modeMeta = getModeMeta(d.mode);

          return `
            <div class="results-mobile-card">
              <div class="d-flex justify-content-between align-items-center gap-2 mb-2">
                <span class="badge bg-primary-subtle text-primary-emphasis d-inline-flex align-items-center gap-1"><i data-lucide="${modeMeta.icon}" width="13" height="13"></i> ${modeMeta.label}</span>
                <span class="status-pill ${pillCls}">${scorePercent}%</span>
              </div>
              <div class="d-flex justify-content-between align-items-center small">
                <span class="fw-semibold">Đúng ${correctAnswers}/${totalQuestions}${d.points ? ` · +${d.points}đ` : ''}</span>
                <span class="text-muted">${date.toLocaleDateString('vi-VN')}</span>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;

    container.innerHTML = desktopHtml + mobileHtml;
    if (window.lucide) lucide.createIcons({ root: container });
  }));
}

// Giải phóng bộ nhớ khi rời trang (unmount)
export function unmount() {
  unsubscribers.forEach(u => u?.());
  unsubscribers = [];
  latestMastered = [];
  latestAttempts = [];
}
