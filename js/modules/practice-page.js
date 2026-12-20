// Module Trang Luyện tập (Practice Page) - Hỗ trợ Quiz hai chiều, Trắc nghiệm 4 đáp án, thống kê chi tiết, luyện nghe
import { auth, db, updateUserTotalPoints, triggerStreakAction, recordDailyActivity } from '../../firebase-config.js';
import { 
  collection, query, orderBy, getDocs, doc, 
  serverTimestamp, writeBatch
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { showAlert, showConfirm } from '../core/ui-utils.js';
import { normalizeSearch as normalizeText, escapeHtml } from '../core/data-utils.js';

const PART_OF_SPEECH = {
  noun: 'Danh từ', verb: 'Động từ', adjective: 'Tính từ', adverb: 'Trạng từ',
  pronoun: 'Đại từ', preposition: 'Giới từ', conjunction: 'Liên từ',
  interjection: 'Thán từ', 'phrasal verb': 'Cụm động từ', idiom: 'Thành ngữ', other: 'Khác'
};

let allWords = [];
let weakWords = [];
let sessions = [];
let quizState = null;
let allMeanings = [];
let sessionFilter = null;
let defaultSourceId = 'all';
let selectedMode = null;
let selectedMcqTime = 10;
let mcqKeydownHandler = null;

const MCQ_LETTERS = ['A', 'B', 'C', 'D'];

const FLAG_VN_SVG = `
  <svg class="mcq-flag" viewBox="0 0 36 24" aria-hidden="true">
    <rect width="36" height="24" rx="3" fill="#da251d"/>
    <polygon fill="#ffde00" points="18,4.6 19.8,10.1 25.6,10.1 20.9,13.5 22.7,19 18,15.6 13.3,19 15.1,13.5 10.4,10.1 16.2,10.1"/>
  </svg>
`;

const FLAG_US_SVG = `
  <svg class="mcq-flag" viewBox="0 0 36 24" aria-hidden="true">
    <rect width="36" height="24" rx="3" fill="#ffffff"/>
    <g fill="#b22234">
      <rect y="0" width="36" height="1.85"/>
      <rect y="3.7" width="36" height="1.85"/>
      <rect y="7.4" width="36" height="1.85"/>
      <rect y="11.1" width="36" height="1.85"/>
      <rect y="14.8" width="36" height="1.85"/>
      <rect y="18.5" width="36" height="1.85"/>
      <rect y="22.15" width="36" height="1.85"/>
    </g>
    <rect width="15.5" height="12.95" fill="#3c3b6e"/>
    <g fill="#ffffff">
      <circle cx="2.6" cy="2.3" r="0.7"/><circle cx="5.2" cy="2.3" r="0.7"/><circle cx="7.8" cy="2.3" r="0.7"/><circle cx="10.4" cy="2.3" r="0.7"/><circle cx="13" cy="2.3" r="0.7"/>
      <circle cx="3.9" cy="4.4" r="0.7"/><circle cx="6.5" cy="4.4" r="0.7"/><circle cx="9.1" cy="4.4" r="0.7"/><circle cx="11.7" cy="4.4" r="0.7"/>
      <circle cx="2.6" cy="6.5" r="0.7"/><circle cx="5.2" cy="6.5" r="0.7"/><circle cx="7.8" cy="6.5" r="0.7"/><circle cx="10.4" cy="6.5" r="0.7"/><circle cx="13" cy="6.5" r="0.7"/>
      <circle cx="3.9" cy="8.6" r="0.7"/><circle cx="6.5" cy="8.6" r="0.7"/><circle cx="9.1" cy="8.6" r="0.7"/><circle cx="11.7" cy="8.6" r="0.7"/>
      <circle cx="2.6" cy="10.7" r="0.7"/><circle cx="5.2" cy="10.7" r="0.7"/><circle cx="7.8" cy="10.7" r="0.7"/><circle cx="10.4" cy="10.7" r="0.7"/><circle cx="13" cy="10.7" r="0.7"/>
    </g>
  </svg>
`;

function getEnglish(word = {}) {
  return word.english || word.englishWord || '';
}

export async function render() {
  sessionFilter = window.practiceSessionFilter || null;
  window.practiceSessionFilter = null;

  return `
    <div class="page-container animate-enter">
      <div class="page-head-row">
        <div class="page-head-text">
          <h1 class="page-title">Luyện tập</h1>
          <p class="page-subtitle">Chọn chế độ yêu thích và ôn luyện từ vựng ngay trong 1 chạm</p>
        </div>
      </div>
      <div id="practiceConfig"></div>
      <div id="practiceQuizContent"></div>
    </div>
  `;
}

export async function mount() {
  const pageTitleEl = document.getElementById('pageTitle');
  if (pageTitleEl) {
    pageTitleEl.textContent = 'Luyện tập';
  }
  const user = auth.currentUser;
  if (!user) return;

  // Load data
  const sessionsSnap = await getDocs(query(collection(db, 'users', user.uid, 'sessions'), orderBy('createdAt', 'desc')));
  sessions = sessionsSnap.docs.map(d => ({ id: d.id, ...d.data() }));

  const vocabSnap = await getDocs(query(collection(db, 'users', user.uid, 'vocabulary'), orderBy('englishNormalized', 'asc')));
  allWords = vocabSnap.docs
    .map(d => ({ id: d.id, ...d.data() }))
    .filter(w => getEnglish(w) && w.meaning);

  // In-memory weak words calculation: error rate >= 30% and attempted >= 2 times
  weakWords = allWords.filter(w => {
    const stats = w.stats || {};
    const wrong = stats.wrongCount || 0;
    const correct = stats.correctCount || 0;
    const total = stats.totalAnswered || (wrong + correct);
    if (total < 2) return false;
    return (wrong / total) >= 0.3;
  });

  defaultSourceId = resolveSessionFilterId();
  if (window.practicePreset?.source === 'weak' && weakWords.length > 0) {
    defaultSourceId = 'weak';
  }
  window.practicePreset = null;
  allMeanings = [...new Set(allWords.flatMap(w => w.meaning.split(/[;,/|]/).map(m => m.trim())))].filter(Boolean);

  if (!allWords.length) {
    document.getElementById('practiceConfig').innerHTML = `
      <div class="card animate-enter" style="text-align:center; padding:48px;">
        <div style="color:var(--primary); margin-bottom:16px;"><i data-lucide="book-open" width="48" height="48"></i></div>
        <h3>Chưa có từ vựng</h3>
        <p>Vui lòng thêm từ vựng trước khi luyện tập</p>
        <button class="btn btn-primary d-inline-flex align-items-center gap-2 justify-content-center" onclick="window.router?.navigateTo('vocabulary')" style="margin-top:16px;"><i data-lucide="plus" width="18" height="18"></i> Thêm từ vựng</button>
      </div>
    `;
    document.getElementById('practiceQuizContent').innerHTML = '';
    if (window.lucide) lucide.createIcons({ root: document.getElementById('practiceConfig') });
    return;
  }

  showQuizConfig();
}

function showQuizConfig() {
  cleanupMcqRuntime();
  document.body.classList.remove('is-practicing');

  // Cập nhật lại danh sách từ hay sai từ bộ nhớ sau mỗi lượt làm bài
  weakWords = allWords.filter(w => {
    const stats = w.stats || {};
    const wrong = stats.wrongCount || 0;
    const correct = stats.correctCount || 0;
    const total = stats.totalAnswered || (wrong + correct);
    if (total < 2) return false;
    return (wrong / total) >= 0.3;
  });

  const modes = [
    { value: 'quiz', label: 'Quiz Văn bản', icon: 'edit-3', desc: 'Trả lời câu hỏi dịch thuật', color: 'var(--primary)' },
    { value: 'multiple_choice', label: 'Trắc nghiệm 4 đáp án', icon: 'list-checks', desc: 'Chọn 1 trong 4 đáp án có đếm ngược', color: 'var(--mode-mcq)' },
    { value: 'listening', label: 'Listening', icon: 'headphones', desc: 'Nghe và gõ lại tiếng Anh', color: '#7c3aed' },
    { value: 'matchpairs', label: 'Match Pairs', icon: 'shuffle', desc: 'Ghép cặp từ Anh', color: '#e11d48' },
    { value: 'ai_quiz', label: 'AI Quiz', icon: 'sparkles', desc: 'Trắc nghiệm tạo bởi AI', color: '#0ea5e9' }
  ];

  let weakReviewHtml = '';
  if (weakWords.length > 0) {
    weakReviewHtml = `
      <details class="weak-collapse mt-4 animate-enter">
        <summary>
          <span class="d-inline-flex align-items-center gap-2 text-danger">
            <i data-lucide="alert-circle" width="20" height="20"></i>
            Từ vựng hay làm sai cần ôn tập (${weakWords.length} từ)
          </span>
          <span class="d-inline-flex align-items-center gap-2">
            <button type="button" id="quickPracticeWeakBtn" class="btn btn-danger btn-sm d-inline-flex align-items-center gap-1">
              <i data-lucide="zap" width="14" height="14"></i> Ôn ngay
            </button>
            <i data-lucide="chevron-down" width="18" height="18" class="text-muted"></i>
          </span>
        </summary>
        <div class="weak-collapse-body">
          <p class="text-muted small mb-2">Các từ có tỷ lệ trả lời sai từ 30% trở lên (đã làm ít nhất 2 lần).</p>
          <div class="table-responsive" style="max-height: 240px; overflow-y: auto;">
            <table class="table table-sm table-hover m-0" style="min-width: 440px;">
              <thead>
                <tr style="border-bottom: 2px solid var(--line);">
                  <th style="font-size:0.82rem; color:var(--muted); font-weight:700;">Từ tiếng Anh</th>
                  <th style="font-size:0.82rem; color:var(--muted); font-weight:700;">Nghĩa tiếng Việt</th>
                  <th style="font-size:0.82rem; color:var(--muted); font-weight:700; text-align:center;">Tỷ lệ sai</th>
                  <th style="font-size:0.82rem; color:var(--muted); font-weight:700; text-align:center;">Số lượt</th>
                </tr>
              </thead>
              <tbody>
                ${weakWords.map(w => {
                  const wrong = w.stats?.wrongCount || 0;
                  const total = w.stats?.totalAnswered || 0;
                  const rate = total ? Math.round((wrong / total) * 100) : 0;
                  return `
                    <tr style="border-bottom: 1px solid var(--line-soft);">
                      <td class="fw-bold text-danger" style="font-size:0.9rem; padding:8px 4px;">${escapeHtml(getEnglish(w))}</td>
                      <td class="text-muted" style="font-size:0.9rem; padding:8px 4px;">${escapeHtml(w.meaning)}</td>
                      <td class="text-danger fw-bold" style="font-size:0.9rem; text-align:center; padding:8px 4px;">${rate}%</td>
                      <td class="text-muted" style="font-size:0.9rem; text-align:center; padding:8px 4px;">${total}</td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </details>
    `;
  }

  let savedMode = null;
  try { savedMode = localStorage.getItem('practice-last-mode'); } catch (_) {}
  const validModes = modes.map(m => m.value);
  const initialMode = validModes.includes(savedMode)
    ? savedMode
    : (allWords.length >= 4 ? 'multiple_choice' : 'quiz');

  const getMaxForSource = (srcId) => {
    if (srcId === 'weak') return Math.max(1, weakWords.length);
    if (srcId !== 'all') {
      const s = sessions.find(item => item.id === srcId);
      if (s) {
        const list = allWords.filter(w => w.sessionId === srcId || (!w.sessionId && w.sessionName === s.name));
        return Math.max(1, list.length);
      }
    }
    return Math.max(1, allWords.length);
  };
  const initialMax = getMaxForSource(defaultSourceId);

  document.getElementById('practiceConfig').innerHTML = `
    <div class="card animate-enter">
      <div class="d-flex align-items-center justify-content-between gap-2 flex-wrap mb-3">
        <div>
          <h2 class="fs-5 fw-bold m-0 d-flex align-items-center gap-2"><i data-lucide="sparkles" width="20" height="20" class="text-primary"></i> 1. Chọn chế độ luyện tập</h2>
          <p class="text-muted small m-0 mt-1">Ứng dụng tự ghi nhớ chế độ bạn dùng gần nhất để bắt đầu thật nhanh</p>
        </div>
      </div>

      <div class="practice-modes-grid mb-4" id="modeCardsContainer" role="group" aria-label="Chọn chế độ luyện tập">
        ${modes.map((m) => `
          <button type="button" class="mode-option" data-mode="${m.value}" style="--mode-color:${m.color};" aria-pressed="false">
            <span class="mode-check" aria-hidden="true"><i data-lucide="check-circle-2" width="18" height="18"></i></span>
            <span class="mode-icon"><i data-lucide="${m.icon}" width="30" height="30"></i></span>
            <span class="mode-label">${m.label}</span>
            <span class="mode-desc">${m.desc}</span>
          </button>
        `).join('')}
      </div>

      <!-- Khung cấu hình luôn hiển thị gọn gàng ngay bên dưới -->
      <div id="quizOptionsContainer" class="practice-config-panel animate-enter">
        <div class="d-flex align-items-center justify-content-between gap-2 flex-wrap mb-3">
          <h3 class="fs-6 fw-bold m-0 d-flex align-items-center gap-2"><i data-lucide="sliders-horizontal" width="18" height="18" class="text-primary"></i> 2. Tùy chỉnh nhanh</h3>
          <div class="preset-row m-0" id="practicePresetRow">
            <button type="button" class="preset-chip" data-preset="quick10" aria-pressed="false"><i data-lucide="zap" width="14" height="14"></i> Ôn nhanh 10 từ</button>
            ${allWords.length >= 20 ? `<button type="button" class="preset-chip" data-preset="challenge20" aria-pressed="false"><i data-lucide="flame" width="14" height="14"></i> Thử thách 20 từ</button>` : ''}
            ${weakWords.length > 0 ? `<button type="button" class="preset-chip" data-preset="weak" aria-pressed="${defaultSourceId === 'weak' ? 'true' : 'false'}"><i data-lucide="alert-circle" width="14" height="14"></i> Từ hay sai (${weakWords.length})</button>` : ''}
          </div>
        </div>

        <div class="row g-3 mb-4">
          <div class="col-sm-6" id="directionSelectContainer">
            <label class="form-label fw-semibold" for="directionSelect">Loại dịch</label>
            <select id="directionSelect" class="form-select">
              <option value="both">Ngẫu nhiên</option>
              <option value="en-vi">English → Tiếng Việt</option>
              <option value="vi-en">Tiếng Việt → English</option>
            </select>
          </div>
          <div class="col-sm-6" id="sourceSelectContainer">
            <label class="form-label fw-semibold" for="sourceSelect">Nguồn từ</label>
            <select id="sourceSelect" class="form-select">
              <option value="all" ${defaultSourceId === 'all' ? 'selected' : ''}>Tất cả từ vựng (${allWords.length})</option>
              ${weakWords.length ? `<option value="weak" ${defaultSourceId === 'weak' ? 'selected' : ''}>Từ vựng hay làm sai (${weakWords.length})</option>` : ''}
              ${sessions.map(s => `<option value="${s.id}" ${defaultSourceId === s.id ? 'selected' : ''}>${escapeHtml(s.name)}</option>`).join('')}
            </select>
          </div>
          <div class="col-sm-6">
            <label class="form-label fw-semibold" for="wordCountInput">Số câu hỏi</label>
            <input id="wordCountInput" class="form-control" type="number" value="${Math.min(10, initialMax)}" min="1" max="${initialMax}" />
          </div>
          <div class="col-sm-6" id="mcqTimePerQuestionContainer" style="display: none;">
            <label class="form-label fw-semibold">Thời gian mỗi câu</label>
            <div class="seg w-100" id="mcqTimeSeg" role="group" aria-label="Chọn thời gian mỗi câu">
              ${[5, 10, 15].map(sec => `
                <button type="button" class="flex-fill justify-content-center" data-mcq-time="${sec}" aria-pressed="${selectedMcqTime === sec ? 'true' : 'false'}">${sec} giây</button>
              `).join('')}
            </div>
          </div>
        </div>

        <div class="d-flex gap-2 flex-wrap">
          <button id="startQuizBtn" type="button" class="btn btn-primary btn-lg flex-fill d-flex align-items-center justify-content-center gap-2">
            <i data-lucide="play" width="20" height="20"></i> Bắt đầu luyện tập
          </button>
          <button id="cancelBtn" type="button" class="btn btn-outline-secondary">Về Trang chủ</button>
        </div>
      </div>
    </div>
    ${weakReviewHtml}
  `;
  const configEl = document.getElementById('practiceConfig');
  if (configEl) configEl.style.display = 'block';
  document.getElementById('practiceQuizContent').innerHTML = '';
  if (window.lucide) lucide.createIcons({ root: configEl });

  let directionTouched = false;
  const directionSelect = document.getElementById('directionSelect');
  const sourceSelect = document.getElementById('sourceSelect');
  const countInput = document.getElementById('wordCountInput');

  directionSelect?.addEventListener('change', () => {
    directionTouched = true;
  });

  const mcqTimeSeg = document.getElementById('mcqTimeSeg');
  mcqTimeSeg?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-mcq-time]');
    if (!btn) return;
    selectedMcqTime = parseInt(btn.dataset.mcqTime, 10) || 10;
    mcqTimeSeg.querySelectorAll('[data-mcq-time]').forEach((b) => {
      b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
    });
  });

  const applyModeSelection = (newMode) => {
    selectedMode = newMode;
    try { localStorage.setItem('practice-last-mode', newMode); } catch (_) {}

    document.querySelectorAll('#modeCardsContainer .mode-option').forEach((btn) => {
      btn.setAttribute('aria-pressed', btn.dataset.mode === newMode ? 'true' : 'false');
    });

    const directionContainer = document.getElementById('directionSelectContainer');
    const mcqTimeContainer = document.getElementById('mcqTimePerQuestionContainer');
    if (directionContainer) {
      if (newMode === 'quiz' || newMode === 'multiple_choice') {
        directionContainer.style.display = 'block';
        if (newMode === 'multiple_choice' && !directionTouched && directionSelect) {
          directionSelect.value = 'vi-en';
        }
      } else {
        directionContainer.style.display = 'none';
      }
    }
    if (mcqTimeContainer) {
      mcqTimeContainer.style.display = newMode === 'multiple_choice' ? 'block' : 'none';
    }
  };

  document.getElementById('modeCardsContainer')?.addEventListener('click', (e) => {
    const card = e.target.closest('.mode-option');
    if (!card?.dataset.mode) return;
    applyModeSelection(card.dataset.mode);
  });

  const syncCountMax = () => {
    const currentSource = sourceSelect ? sourceSelect.value : 'all';
    const maxVal = getMaxForSource(currentSource);
    if (countInput) {
      countInput.max = maxVal;
      countInput.value = Math.min(Math.max(1, parseInt(countInput.value, 10) || 10), maxVal);
    }
  };

  sourceSelect?.addEventListener('change', () => {
    syncCountMax();
    document.querySelectorAll('#practicePresetRow .preset-chip').forEach((chip) => {
      chip.setAttribute('aria-pressed', chip.dataset.preset === 'weak' && sourceSelect.value === 'weak' ? 'true' : 'false');
    });
  });

  document.getElementById('practicePresetRow')?.addEventListener('click', (e) => {
    const chip = e.target.closest('.preset-chip');
    if (!chip) return;
    const preset = chip.dataset.preset;
    document.querySelectorAll('#practicePresetRow .preset-chip').forEach((b) => {
      b.setAttribute('aria-pressed', b === chip ? 'true' : 'false');
    });

    if (preset === 'weak' && sourceSelect && weakWords.length > 0) {
      sourceSelect.value = 'weak';
      syncCountMax();
      if (countInput) countInput.value = Math.min(15, weakWords.length);
    } else if (preset === 'quick10') {
      if (sourceSelect && sourceSelect.value === 'weak') sourceSelect.value = 'all';
      syncCountMax();
      if (countInput) countInput.value = Math.min(10, getMaxForSource(sourceSelect?.value || 'all'));
    } else if (preset === 'challenge20') {
      if (sourceSelect) sourceSelect.value = 'all';
      syncCountMax();
      if (countInput) countInput.value = Math.min(20, allWords.length);
    }
  });

  document.getElementById('quickPracticeWeakBtn')?.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (sourceSelect && weakWords.length > 0) {
      sourceSelect.value = 'weak';
      syncCountMax();
      if (countInput) countInput.value = Math.min(15, weakWords.length);
      startQuiz();
    }
  });

  applyModeSelection(initialMode);

  document.getElementById('startQuizBtn').addEventListener('click', startQuiz);
  document.getElementById('cancelBtn').addEventListener('click', () => window.router?.navigateTo('dashboard'));
}


async function generateAIQuestions(words, count) {
  const apiKey = window.__APP_CONFIG__?.GEMINI_API_KEY?.trim();
  const MAX_RETRIES = 2;
  const INITIAL_DELAY = 1000; // 1 second

  if (!apiKey) {
    throw new Error('Thiếu GEMINI_API_KEY trong cấu hình. Vui lòng thêm vào file env-config.js.');
  }

  if (apiKey.startsWith('AQ.') || (!apiKey.startsWith('AIzaSy') && apiKey.length < 30)) {
    throw new Error(
      "Khóa GEMINI_API_KEY hiện tại không đúng định dạng của Google AI Studio (Key hợp lệ bắt đầu bằng 'AIzaSy...'). " +
      "Chuỗi '" + apiKey.slice(0, 8) + "...' hiện có là token tạm thời hoặc không hợp lệ. " +
      "Vui lòng truy cập https://aistudio.google.com/apikey để lấy API Key miễn phí và dán vào env-config.js."
    );
  }

  // Format the vocabulary words to feed into the prompt
  const vocabList = words.map((w, idx) => `${idx + 1}. English: "${getEnglish(w)}", Meaning: "${w.meaning}", POS: "${w.partOfSpeech || 'other'}"`).join('\n');

  const promptText = `Bạn là trợ lý AI dạy Tiếng Anh xuất sắc. Hãy tạo ra đúng ${count} câu hỏi trắc nghiệm tiếng Anh (Multiple Choice Questions) dạng trắc nghiệm 4 lựa chọn (A, B, C, D) cho người Việt học tiếng Anh.
Các từ vựng mục tiêu cần kiểm tra PHẢI được chọn từ danh sách sau:
${vocabList}

YÊU CẦU:
1. Mỗi câu hỏi chỉ được kiểm tra đúng một từ vựng mục tiêu trong danh sách trên.
2. Cấu trúc câu hỏi:
- Mỗi câu chỉ kiểm tra 1 từ trong danh sách.
- Chỉ sử dụng dạng hoàn thành câu với chỗ trống (____).
- Độ khó của câu phải tương ứng với độ khó CEFR của từ vựng:
  + Từ dễ => câu đơn giản.
  + Từ khó => ngữ cảnh phức tạp hơn.
3. Cung cấp chính xác 4 phương án lựa chọn trong mảng "options". Các phương án nhiễu phải thực tế. Các phương án nên được đánh dấu hoặc bắt đầu bằng A, B, C, D (ví dụ: ["A. ...", "B. ...", "C. ...", "D. ..."]).
4. Cung cấp "correctOptionIndex" là chỉ số (0, 1, 2, hoặc 3) của phương án đúng trong mảng "options".
5. Cung cấp "explanation" là lời giải thích chi tiết, ngắn gọn bằng Tiếng Việt tại sao phương án đó đúng, dịch nghĩa của câu và từ vựng liên quan.

Bắt buộc trả về kết quả khớp đúng với định dạng Schema JSON được yêu cầu.`;

  const candidateModels = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-1.5-flash'];
  let lastError = null;

  for (const model of candidateModels) {
    for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
      try {
        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            contents: [{
              parts: [{
                text: promptText
              }]
            }],
            generationConfig: {
              responseMimeType: "application/json",
              responseSchema: {
                type: "ARRAY",
                items: {
                  type: "OBJECT",
                  properties: {
                    word: { type: "STRING" },
                    question: { type: "STRING" },
                    options: {
                      type: "ARRAY",
                      items: { type: "STRING" }
                    },
                    correctOptionIndex: { type: "INTEGER", description: "0-indexed correct option in options array (0 to 3)" },
                    explanation: { type: "STRING" }
                  },
                  required: ["word", "question", "options", "correctOptionIndex", "explanation"]
                }
              }
            }
          })
        });

        if (!response.ok) {
          const errText = await response.text();
          
          if (response.status === 401 || response.status === 403) {
            let detailMsg = '';
            try {
              const errJson = JSON.parse(errText);
              detailMsg = errJson.error?.message || '';
            } catch (_) {}
            throw new Error(
              `Lỗi xác thực Gemini API (${response.status}): ${detailMsg || 'Khóa API không hợp lệ hoặc bị từ chối'}. ` +
              `Vui lòng truy cập https://aistudio.google.com/apikey để lấy API Key (bắt đầu bằng 'AIzaSy...') và điền vào env-config.js.`
            );
          }

          if (response.status === 404) {
            // Model not found or not supported in this region/key, break inner loop to try next model
            console.warn(`Model ${model} not available (404). Trying next model...`);
            lastError = new Error(`Model ${model} không hỗ trợ (404).`);
            break;
          }

          if (response.status === 503 && attempt < MAX_RETRIES - 1) {
            const delay = INITIAL_DELAY * Math.pow(2, attempt);
            console.warn(`API temporarily unavailable. Retrying in ${delay}ms... (Attempt ${attempt + 1}/${MAX_RETRIES})`);
            await new Promise(resolve => setTimeout(resolve, delay));
            continue;
          }

          throw new Error(`Gemini API error: ${response.status} - ${errText}`);
        }

        const data = await response.json();
        const candidateText = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!candidateText) {
          throw new Error("Không nhận được dữ liệu hợp lệ từ Gemini AI.");
        }

        const questions = JSON.parse(candidateText);

        // Map questions back to their Firestore word IDs if possible
        return questions.map(q => {
          const matchedWord = words.find(w => getEnglish(w).toLowerCase() === q.word.toLowerCase());
          return {
            id: matchedWord?.id || words[Math.floor(Math.random() * words.length)].id,
            english: q.word,
            meaning: matchedWord?.meaning || q.word,
            direction: 'ai',
            ...q
          };
        });
      } catch (error) {
        lastError = error;
        // Don't retry auth or validation errors
        if (error.message.includes('401') || error.message.includes('403') || error.message.includes('GEMINI_API_KEY')) {
          throw error;
        }
        if (attempt === MAX_RETRIES - 1) {
          console.error(`AI Generation Error on ${model}:`, error);
        }
      }
    }
  }

  throw lastError || new Error("Không thể khởi tạo câu hỏi AI từ Gemini.");
}

async function startQuiz() {
  if (!selectedMode) {
    await showAlert('Vui lòng chọn chế độ để bắt đầu', 'Thông báo');
    return;
  }
  const direction = document.getElementById('directionSelect').value;
  const sourceId = document.getElementById('sourceSelect').value;
  const wordCount = parseInt(document.getElementById('wordCountInput').value) || 10;
  const mode = selectedMode || 'quiz';

  const selectedSession = sessions.find(s => s.id === sourceId);
  let words = [];
  if (sourceId === 'all') {
    words = [...allWords];
  } else if (sourceId === 'weak') {
    words = [...weakWords];
  } else {
    words = allWords.filter(w => w.sessionId === sourceId || (!w.sessionId && w.sessionName === selectedSession?.name));
  }
  
  if (words.length < 1) {
    await showAlert('Không có từ vựng trong phạm vi đã chọn', 'Lưu ý');
    return;
  }

  const selectedWords = shuffle(words).slice(0, wordCount);

  if (mode === 'multiple_choice') {
    const sourceLabel = sourceId === 'all'
      ? 'Tất cả từ vựng'
      : sourceId === 'weak'
        ? 'Từ hay làm sai'
        : (selectedSession?.name || 'Từ vựng');

    const mcqQuestions = buildMcqQuestions(selectedWords, words, direction);
    if (!mcqQuestions) {
      await showAlert(
        'Cần tối thiểu 4 từ vựng có nội dung khác nhau trong kho để chơi chế độ Trắc nghiệm 4 đáp án.',
        'Chưa đủ từ vựng'
      );
      return;
    }

    document.getElementById('practiceConfig').style.display = 'none';
    startMultipleChoiceQuiz(mcqQuestions, direction, sourceLabel);
    return;
  }

  if (mode === 'ai_quiz') {
    document.getElementById('practiceConfig').style.display = 'none';
    document.getElementById('practiceQuizContent').innerHTML = `
      <div class="card animate-enter text-center" style="padding: 60px 40px;">
        <div class="spinner-border text-info" role="status" style="width: 4rem; height: 4rem; margin-bottom: 24px; border-width: 0.25em;">
          <span class="visually-hidden">Loading...</span>
        </div>
        <h3 class="fw-bold text-info">Đang khởi tạo câu hỏi AI...</h3>
        <p class="text-muted mt-2">Trợ lý Gemini đang soạn thảo bộ câu hỏi trắc nghiệm đặc biệt dựa trên kho từ vựng của bạn. Vui lòng chờ trong giây lát.</p>
      </div>
    `;

    try {
      const apiKey = window.__APP_CONFIG__?.GEMINI_API_KEY;
      if (!apiKey) {
        throw new Error('Thiếu GEMINI_API_KEY trong cấu hình. Vui lòng thêm vào env-config.js');
      }

      const aiQuestions = await generateAIQuestions(selectedWords, wordCount);
      const initialTime = 5 * aiQuestions.length + (aiQuestions.length * 15);

      quizState = {
        mode,
        direction: 'ai',
        questions: aiQuestions,
        currentIndex: 0,
        score: 0,
        points: 0,
        combo: 0,
        maxCombo: 0,
        timer: initialTime,
        initialTime: initialTime,
        intervalId: null,
        answers: [],
        finished: false,
        paused: false
      };

      renderQuestion();
      quizState.intervalId = setInterval(quizTick, 1000);
    } catch (err) {
      let userMessage = err.message;
      if (err.message.includes('503')) {
        userMessage = 'Dịch vụ Gemini AI hiện đang quá tải. Vui lòng thử lại sau vài phút.';
      } else if (err.message.includes('GEMINI_API_KEY')) {
        userMessage = err.message;
      } else {
        userMessage = `Lỗi khi tạo câu hỏi AI: ${err.message}`;
      }
      await showAlert(userMessage, 'Lỗi hệ thống');
      document.getElementById('practiceConfig').style.display = 'block';
      document.getElementById('practiceQuizContent').innerHTML = '';
    }
    return;
  }

  // Normal modes
  let questions = [];
  if (direction === 'both') {
    selectedWords.forEach(w => {
      questions.push({
        ...w,
        direction: Math.random() < 0.5 ? 'en-vi' : 'vi-en'
      });
    });
  } else {
    selectedWords.forEach(w => {
      questions.push({ ...w, direction });
    });
  }

  questions = shuffle(questions);

  document.getElementById('practiceConfig').style.display = 'none';

  if (mode === 'matchpairs') {
    startMatchPairs(selectedWords);
    return;
  }

  const initialTime = 5*questions.length + (questions.length * 12);

  quizState = {
    mode,
    direction,
    questions,
    currentIndex: 0,
    score: 0,
    points: 0,
    combo: 0,
    maxCombo: 0,
    timer: initialTime,
    initialTime: initialTime,
    intervalId: null,
    answers: [],
    finished: false,
    paused: false
  };

  renderQuestion();
  quizState.intervalId = setInterval(quizTick, 1000);
}

function resolveSessionFilterId() {
  if (!sessionFilter) return 'all';

  const requestedId = typeof sessionFilter === 'object' ? sessionFilter.id : null;
  const requestedName = typeof sessionFilter === 'object' ? sessionFilter.name : sessionFilter;
  const matchedSession = sessions.find(s => s.id === requestedId || s.name === requestedName);
  return matchedSession?.id || 'all';
}

function renderQuestion() {
  if (quizState.finished) {
    showResults();
    return;
  }

  const q = quizState.questions[quizState.currentIndex];
  const progress = Math.round((quizState.currentIndex / quizState.questions.length) * 100);
  const isEnVi = q.direction === 'en-vi';
  const isListening = quizState.mode === 'listening';
  const isAI = quizState.mode === 'ai_quiz';
  const english = getEnglish(q);

  const label = isAI
    ? 'Câu hỏi trắc nghiệm AI'
    : isListening
      ? 'Nghe và gõ lại từ tiếng Anh'
      : (isEnVi ? 'Dịch sang tiếng Việt' : 'Dịch sang tiếng Anh');

  const prompt = isEnVi ? english : q.meaning;
  const promptDisplay = isAI
    ? `<div style="font-size:1.35rem; font-weight:700; color:var(--primary); margin-bottom:16px; text-align:left; line-height:1.4;">${q.question}</div>`
    : isListening
      ? `<div style="color:var(--primary); margin-bottom:8px;"><i data-lucide="headphones" width="48" height="48"></i></div>
         <div style="font-size:1rem; color:var(--muted);">Hãy nghe và gõ lại đúng từ tiếng Anh</div>`
      : `<div style="font-size:2rem; font-weight:700; color:var(--primary); margin-bottom:16px;">${prompt}</div>
         ${!isEnVi ? '' : `<div style="font-size:0.9rem; color:var(--muted);">Loại từ: <strong>${PART_OF_SPEECH[q.partOfSpeech] || q.partOfSpeech}</strong></div>`}`;

  let scoreBadgeHtml = '';
  if (quizState.mode === 'quiz' || quizState.mode === 'listening' || quizState.mode === 'ai_quiz') {
    scoreBadgeHtml = `
      <div class="d-flex gap-2 align-items-center flex-wrap">
        <span class="badge bg-success-subtle text-success-emphasis d-inline-flex align-items-center gap-1"><i data-lucide="check" width="12" height="12"></i> ${quizState.score} đúng</span>
        <span class="badge bg-warning-subtle text-warning-emphasis d-inline-flex align-items-center gap-1"><i data-lucide="zap" width="12" height="12"></i> x${quizState.combo}</span>
        <span class="badge bg-danger-subtle text-danger-emphasis d-inline-flex align-items-center gap-1"><i data-lucide="award" width="12" height="12"></i> ${quizState.points}đ</span>
      </div>
    `;
  } else {
    scoreBadgeHtml = `
      <span class="badge bg-success-subtle text-success-emphasis d-inline-flex align-items-center gap-1"><i data-lucide="check" width="12" height="12"></i> ${quizState.score} đúng</span>
    `;
  }

  document.body.classList.add('is-practicing');

  let html = `
    <div class="card animate-enter">
      <div class="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
        <div class="d-inline-flex align-items-center gap-2">
          <button type="button" id="stdQuizExitBtn" class="mcq-icon-btn is-exit" title="Thoát về cấu hình" aria-label="Thoát về cấu hình">
            <i data-lucide="x" width="18" height="18"></i>
          </button>
          <span class="mcq-progress-pill">Câu ${quizState.currentIndex + 1}/${quizState.questions.length}</span>
        </div>
        <div class="d-flex gap-2 align-items-center flex-wrap">
          <span id="quizTimerLabel" class="badge bg-primary-subtle text-primary fw-bold" style="font-size:0.85rem; font-variant-numeric:tabular-nums; display:inline-flex; align-items:center; gap:4px;"><i data-lucide="timer" width="14" height="14"></i>${Math.max(0, quizState.timer).toFixed(1)}s</span>
          ${scoreBadgeHtml}
        </div>
      </div>
      <div class="match-timer-bar" style="margin-bottom: 20px;">
        <div id="quizTimerFill" class="match-timer-fill" style="width:${Math.min(100, Math.max(0, (quizState.timer / quizState.initialTime) * 100))}%"></div>
      </div>

      <div class="practice-card text-center mb-4">
        <div class="text-muted small mb-2">${label}</div>
        ${promptDisplay}
      </div>
  `;

  if (isListening) {
    html += `
      <div class="text-center mb-4">
        <button id="speakBtn" class="btn btn-primary btn-lg px-5 d-inline-flex align-items-center gap-2"><i data-lucide="volume-2"></i> Nghe lại</button>
      </div>
    `;
  }

  if (isAI) {
    html += `
      <div class="row g-3 mb-3" id="aiOptionsContainer">
        ${q.options.map((opt, idx) => `
          <div class="col-sm-6">
            <button class="btn btn-outline-primary w-100 ai-option-btn text-start p-3 fw-semibold border-2" data-index="${idx}" style="transition: all 0.2s ease; border-radius:14px; min-height:64px; line-height:1.35;">
              ${opt}
            </button>
          </div>
        `).join('')}
      </div>
      <div id="feedback"></div>
    `;
  } else {
    html += `
      <div class="mb-3">
        <textarea id="answerInput" class="form-control" style="min-height:60px; resize:none;" placeholder="${isListening ? 'Gõ từ tiếng Anh bạn vừa nghe...' : (isEnVi ? 'Nhập từ/cụm tiếng Việt...' : 'Nhập từ tiếng Anh...')}"></textarea>
        <div id="inputWarning" class="small text-danger mt-1" style="display:none;"><i data-lucide="alert-triangle" width="14" height="14"></i> Hãy nhập câu trả lời trước khi kiểm tra.</div>
      </div>
      <div class="d-flex gap-2">
        <button id="submitBtn" class="btn btn-primary flex-fill d-flex align-items-center justify-content-center gap-2"><i data-lucide="check-circle" width="18" height="18"></i> Kiểm tra</button>
      </div>
      <div id="feedback"></div>
    `;
  }

  document.getElementById('practiceQuizContent').innerHTML = html;
  if (window.lucide) lucide.createIcons({ root: document.getElementById('practiceQuizContent') });

  document.getElementById('stdQuizExitBtn')?.addEventListener('click', async () => {
    if (!quizState) { showQuizConfig(); return; }
    if (quizState.answers.length > 0 && !quizState.finished) {
      const prevPaused = quizState.paused;
      quizState.paused = true;
      const confirmed = await showConfirm(
        'Bạn đang làm bài dở. Thoát bây giờ sẽ không lưu kết quả lượt này?',
        'Thoát bài luyện tập',
        { confirmText: 'Thoát', cancelText: 'Tiếp tục làm' }
      );
      if (!confirmed) {
        if (quizState) quizState.paused = prevPaused;
        return;
      }
    }
    if (quizState?.intervalId) {
      clearInterval(quizState.intervalId);
      quizState.intervalId = null;
    }
    window.speechSynthesis?.cancel();
    quizState = null;
    showQuizConfig();
  });

  if (isAI) {
    document.querySelectorAll('.ai-option-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const selectedIdx = parseInt(btn.dataset.index);
        checkAIOption(selectedIdx);
      });
    });
  } else {
    document.getElementById('submitBtn').addEventListener('click', checkAnswer);
    document.getElementById('speakBtn')?.addEventListener('click', () => speakWord(english));

    if (isListening) {
      setTimeout(() => speakWord(english), 500);
    }

    setTimeout(() => document.getElementById('answerInput').focus(), 100);
  }
}

function checkAIOption(selectedIdx) {
  if (quizState.finished) return;
  
  const q = quizState.questions[quizState.currentIndex];
  const correct = selectedIdx === q.correctOptionIndex;
  
  // Disable all options immediately to prevent double clicking
  document.querySelectorAll('.ai-option-btn').forEach(btn => {
    btn.disabled = true;
    const idx = parseInt(btn.dataset.index);
    if (idx === q.correctOptionIndex) {
      btn.className = 'btn btn-success w-100 ai-option-btn text-start p-3 fw-semibold border-2 text-white';
    } else if (idx === selectedIdx) {
      btn.className = 'btn btn-danger w-100 ai-option-btn text-start p-3 fw-semibold border-2 text-white';
    } else {
      btn.className = 'btn btn-outline-secondary w-100 ai-option-btn text-start p-3 fw-semibold border-2';
      btn.style.opacity = '0.5';
    }
  });

  if (correct) {
    quizState.score++;
    quizState.combo++;
    if (quizState.combo > quizState.maxCombo) {
      quizState.maxCombo = quizState.combo;
    }
    const points = 5 + (quizState.combo - 1) * 2;
    quizState.points += points;
    quizState.timer += 0.5; // Award time for correct answer
    updateQuizTimer();
  } else {
    quizState.combo = 0;
    quizState.timer -= 1.0; // Subtract time for wrong answer
    if (quizState.timer < 0) quizState.timer = 0;
    updateQuizTimer();
    if (quizState.timer <= 0) {
      endQuiz();
      return;
    }
  }

  quizState.answers.push({
    wordId: q.id,
    english: q.english || getEnglish(q),
    meaning: q.meaning,
    direction: 'ai',
    userAnswer: q.options[selectedIdx],
    correct,
    correctAnswers: q.options[q.correctOptionIndex]
  });

  let title = correct ? '<i data-lucide="check-circle" width="16" height="16"></i> Chính xác!' : '<i data-lucide="x-circle" width="16" height="16"></i> Sai rồi!';
  const pointsAwarded = 5 + (quizState.combo - 1) * 2;
  title += correct 
    ? ` <span class="badge bg-warning text-dark ms-2" style="font-size:0.8rem; vertical-align:middle;">+${pointsAwarded}đ (Combo x${quizState.combo})</span>`
    : ` <span class="badge bg-danger text-white ms-2" style="font-size:0.8rem; vertical-align:middle;">Mất combo</span>`;

  showFeedback(correct ? 'success' : 'error', title, q.explanation);
}

function checkAnswer() {
  const q = quizState.questions[quizState.currentIndex];
  const userAnswer = normalizeText(document.getElementById('answerInput').value);
  const isEnVi = q.direction === 'en-vi';
  const isListening = quizState.mode === 'listening';
  const isGamified = quizState.mode === 'quiz' || quizState.mode === 'listening';

  if (!userAnswer) {
    // Hiển thị cảnh báo trực tiếp mà không vô hiệu hóa đầu vào để người dùng vẫn có thể tiếp tục nhập liệu
    const warning = document.getElementById('inputWarning');
    const input = document.getElementById('answerInput');
    if (warning) warning.style.display = 'block';
    if (input) {
      input.style.borderColor = 'var(--danger)';
      input.focus();
      input.addEventListener('input', () => {
        warning.style.display = 'none';
        input.style.borderColor = '';
      }, { once: true });
    }
    return;
  }

  // Chế độ Listening: câu trả lời đúng luôn luôn là chính từ tiếng Anh đó (nghe chép chính tả)
  const acceptedAnswers = isListening
    ? [normalizeText(getEnglish(q))]
    : isEnVi
      ? q.meaning.split(/[;,/|]/).map(normalizeText).filter(Boolean)
      : [normalizeText(getEnglish(q))];

  const correct = acceptedAnswers.includes(userAnswer);

  if (correct) {
    quizState.score++;
    if (isGamified) {
      quizState.combo++;
      if (quizState.combo > quizState.maxCombo) {
        quizState.maxCombo = quizState.combo;
      }
      const points = 5 + (quizState.combo - 1) * 2;
      quizState.points += points;

      // Add time for correct answer (+0.3s)
      quizState.timer += 0.3;
      updateQuizTimer();
    }
  } else {
    if (isGamified) {
      quizState.combo = 0;

      // Subtract time for wrong answer (-0.7s)
      quizState.timer -= 0.7;
      if (quizState.timer < 0) quizState.timer = 0;
      updateQuizTimer();
      if (quizState.timer <= 0) {
        endQuiz();
        return;
      }
    }
  }

  quizState.answers.push({
    wordId: q.id,
    english: getEnglish(q),
    meaning: q.meaning,
    direction: q.direction,
    userAnswer: document.getElementById('answerInput').value.trim(),
    correct,
    correctAnswers: isListening ? getEnglish(q) : acceptedAnswers.map(a => denormalizeText(a, isEnVi)).join(' / ')
  });

  let title = correct ? '<i data-lucide="check-circle" width="16" height="16"></i> Chính xác!' : '<i data-lucide="x-circle" width="16" height="16"></i> Sai rồi!';
  if (isGamified) {
    if (correct) {
      const points = 5 + (quizState.combo - 1) * 2;
      title += ` <span class="badge bg-warning text-dark ms-2" style="font-size:0.8rem; vertical-align:middle;">+${points}đ (Combo x${quizState.combo})</span>`;
    } else {
      title += ` <span class="badge bg-danger text-white ms-2" style="font-size:0.8rem; vertical-align:middle;">Mất combo</span>`;
    }
  }

  // Luôn hiển thị từ tiếng Anh và nghĩa đầy đủ sau khi kiểm tra xong (listening & quiz)
  const msg = correct
    ? `"${getEnglish(q)}" — nghĩa là: "${q.meaning}"`
    : isListening
      ? `Từ đúng: <strong>${getEnglish(q)}</strong> — nghĩa là: "${q.meaning}"`
      : `Đáp án đúng: "<strong>${quizState.answers[quizState.currentIndex].correctAnswers}</strong>" — "${isEnVi ? q.meaning : getEnglish(q)}"`;

  showFeedback(correct ? 'success' : 'error', title, msg);
}

function denormalizeText(text, isViet) {
  if (!isViet) return text.split(' ')[0];
  return text.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}

function showFeedback(type, title, msg) {
  if (quizState) quizState.paused = true;

  const submitBtn = document.getElementById('submitBtn');
  const skipBtn = document.getElementById('skipBtn');
  const answerInput = document.getElementById('answerInput');
  
  if (answerInput) answerInput.disabled = true;
  if (submitBtn) submitBtn.disabled = true;
  if (skipBtn) skipBtn.disabled = true;

  const borderColor = type === 'success' ? 'var(--success)' : type === 'error' ? 'var(--danger)' : 'var(--warning)';
  const bgColor = type === 'success' ? 'var(--success-bg)' : type === 'error' ? 'var(--danger-bg)' : 'var(--warning-bg)';
  const textColor = type === 'success' ? 'var(--success)' : type === 'error' ? 'var(--danger)' : 'var(--warning)';

  document.getElementById('feedback').innerHTML = `
    <div style="margin-top:20px; padding:16px; background:${bgColor}; border-radius:12px; border-left:4px solid ${borderColor};">
      <div style="font-weight:700; color:${textColor}; margin-bottom:6px;">${title}</div>
      <div style="color:${textColor}; font-size:0.95rem;">${msg}</div>
      <button id="nextBtn" class="btn btn-primary" style="width:100%; margin-top:12px;">
        ${quizState.currentIndex === quizState.questions.length - 1 ? '<i data-lucide="flag" width="16" height="16"></i> Xem kết quả' : 'Câu tiếp theo →'}
      </button>
    </div>
  `;

  if (window.lucide) lucide.createIcons({ root: document.getElementById('feedback') });

  document.getElementById('nextBtn').addEventListener('click', () => nextQuestion(quizState.answers[quizState.currentIndex]));
}

function nextQuestion(answer) {
  if (quizState.currentIndex >= quizState.questions.length - 1) {
    quizState.finished = true;
    renderQuestion();
  } else {
    quizState.currentIndex++;
    if (quizState) quizState.paused = false;
    renderQuestion();
  }
}

function quizTick() {
  if (!quizState || quizState.finished || quizState.paused) return;
  quizState.timer--;
  updateQuizTimer();
  if (quizState.timer <= 0) {
    endQuiz();
  }
}

function updateQuizTimer() {
  const fill = document.getElementById('quizTimerFill');
  const label = document.getElementById('quizTimerLabel');
  if (fill) fill.style.width = `${Math.min(100, Math.max(0, (quizState.timer / quizState.initialTime) * 100))}%`;
  if (label) label.textContent = `${Math.max(0, quizState.timer).toFixed(1)}s`;
}

function endQuiz() {
  if (!quizState) return;
  quizState.finished = true;
  if (quizState.intervalId) {
    clearInterval(quizState.intervalId);
    quizState.intervalId = null;
  }
  showResults();
}

async function showResults() {
  cleanupMcqRuntime();
  document.body.classList.remove('is-practicing');

  if (quizState && quizState.intervalId) {
    clearInterval(quizState.intervalId);
    quizState.intervalId = null;
  }
  if (quizState) {
    quizState.finished = true;
  }

  const total = quizState.answers.length;
  const correct = quizState.answers.filter(a => a.correct).length;
  const percent = total > 0 ? Math.round((correct / total) * 100) : 0;
  const isGamifiedMode = ['quiz', 'listening', 'ai_quiz', 'multiple_choice'].includes(quizState.mode);
  const isMcq = quizState.mode === 'multiple_choice';
  const avgResponseSec = isMcq && total > 0
    ? Number(((quizState.totalResponseMs || 0) / total / 1000).toFixed(1))
    : null;
  const emoji = percent >= 80 ? '<i data-lucide="award" width="64" height="64"></i>' : percent >= 60 ? '<i data-lucide="thumbs-up" width="64" height="64"></i>' : percent >= 40 ? '<i data-lucide="minus" width="64" height="64"></i>' : '<i data-lucide="frown" width="64" height="64"></i>';

  // Lưu kết quả vào Firestore bằng cơ chế Write Batch
  const user = auth.currentUser;
  if (user) {
    try {
      const batch = writeBatch(db);
      
      // Lưu thông tin lượt làm quiz
      const attemptRef = doc(collection(db, 'users', user.uid, 'quizAttempts'));
      const attemptData = {
        direction: quizState.direction,
        mode: quizState.mode,
        totalQuestions: total,
        correctAnswers: correct,
        scorePercent: percent,
        answers: quizState.answers,
        createdAt: serverTimestamp()
      };
      if (isGamifiedMode) {
        attemptData.points = quizState.points || 0;
        attemptData.maxCombo = quizState.maxCombo || 0;
      }
      if (isMcq) {
        attemptData.timePerQuestion = quizState.timePerQuestion || selectedMcqTime;
        attemptData.avgResponseSec = avgResponseSec ?? 0;
      }
      batch.set(attemptRef, attemptData);

      // Cập nhật số liệu thống kê chi tiết của từng từ vựng
      const statsByWord = new Map();
      quizState.answers.forEach(a => {
        if (!statsByWord.has(a.wordId)) {
          statsByWord.set(a.wordId, { correct: 0, wrong: 0 });
        }
        const s = statsByWord.get(a.wordId);
        if (a.correct) s.correct++;
        else s.wrong++;
      });

      for (const [wordId, delta] of statsByWord.entries()) {
        const word = allWords.find(w => w.id === wordId);
        if (!word) continue;

        const newStats = {
          correctCount: (word.stats?.correctCount || 0) + delta.correct,
          wrongCount: (word.stats?.wrongCount || 0) + delta.wrong,
        };
        newStats.totalAnswered = newStats.correctCount + newStats.wrongCount;
        newStats.accuracy = newStats.totalAnswered ? Math.round((newStats.correctCount / newStats.totalAnswered) * 100) : 0;
        newStats.mastery = Math.min(100, Math.round((newStats.correctCount / 30) * 100));
        newStats.mastered = newStats.correctCount >= 30;

        // Cập nhật luôn bản sao trong bộ nhớ để lần luyện ngay sau đó có số liệu mới
        word.stats = newStats;

        batch.update(doc(db, 'users', user.uid, 'vocabulary', wordId), { stats: newStats, updatedAt: serverTimestamp() });
      }

      await batch.commit();
      await enforceQuizHistoryLimit(user.uid);
      try {
        await updateUserTotalPoints(user.uid);
      } catch (err) {
        console.error('Lỗi khi cập nhật điểm rank:', err);
      }
      try {
        await triggerStreakAction(user.uid);
      } catch (err) {
        console.error('Lỗi khi kích hoạt streak:', err);
      }
      try {
        await recordDailyActivity(user.uid, total);
      } catch (err) {
        console.error('Lỗi khi ghi nhận hoạt động ngày:', err);
      }
    } catch (err) {
      console.error('Save error:', err);
    }
  }

  let scoreDisplayHtml = '';
  if (isGamifiedMode) {
    scoreDisplayHtml = `
      <div class="match-stats-grid mb-3">
        <div class="match-stat">
          <div class="match-stat-value text-primary">${correct}/${total}</div>
          <div class="match-stat-label">Số câu đúng</div>
        </div>
        <div class="match-stat">
          <div class="match-stat-value text-success">${percent}%</div>
          <div class="match-stat-label">Chính xác</div>
        </div>
        <div class="match-stat">
          <div class="match-stat-value text-warning">${quizState.maxCombo || 0}</div>
          <div class="match-stat-label">Combo cao nhất</div>
        </div>
        <div class="match-stat">
          <div class="match-stat-value text-danger">${quizState.points || 0}</div>
          <div class="match-stat-label">Điểm số</div>
        </div>
      </div>
      ${isMcq && avgResponseSec !== null ? `
        <div class="d-flex justify-content-center mb-4">
          <span class="badge bg-primary-subtle text-primary-emphasis d-inline-flex align-items-center gap-1">
            <i data-lucide="timer" width="14" height="14"></i>
            Trung bình ${avgResponseSec}s/câu · Giới hạn ${quizState.timePerQuestion}s/câu
          </span>
        </div>
      ` : '<div class="mb-4"></div>'}
    `;
  } else {
    scoreDisplayHtml = `
      <div class="stat-count" style="font-size:3rem; margin:16px 0;">${correct}/${total}</div>
      <div class="text-muted mb-4 fs-5">${percent}% chính xác</div>
    `;
  }

  document.getElementById('practiceQuizContent').innerHTML = `
    <div class="card text-center border-0 animate-enter">
      <div class="float-animate" style="font-size:4rem; margin-bottom:12px;">${emoji}</div>
      <h2 class="m-0 mb-3">${percent >= 80 ? 'Xuất sắc!' : percent >= 60 ? 'Tốt lắm!' : percent >= 40 ? 'Cố gắng thêm!' : 'Cần ôn luyện!'}</h2>
      ${scoreDisplayHtml}

      <div class="card text-start mb-4">
        <h3 class="m-0 mb-3">Chi tiết kết quả</h3>
        <div class="stagger-fade" style="max-height:280px; overflow-y:auto;">
          ${quizState.answers.map((a, index) => `
            <div class="d-flex align-items-start gap-2 p-2 mb-2 rounded-3" style="background:var(--surface-soft); border-left:4px solid ${a.correct ? 'var(--success)' : 'var(--danger)'};">
              <div class="text-muted small fw-bold" style="min-width:32px;">#${index + 1}</div>
              <div class="flex-grow-1">
                <div class="fw-bold small d-flex align-items-center justify-content-between gap-2 flex-wrap">
                  <span class="d-inline-flex align-items-center gap-1">${a.correct ? '<i data-lucide="check" width="14" height="14"></i>' : '<i data-lucide="x" width="14" height="14"></i>'} ${escapeHtml(a.english)}</span>
                  ${typeof a.responseMs === 'number' ? `<span class="text-muted" style="font-size:0.75rem; font-variant-numeric:tabular-nums;">${(a.responseMs / 1000).toFixed(1)}s</span>` : ''}
                </div>
                <div class="small">
                  ${a.correct
                    ? `<i data-lucide="check" width="14" height="14"></i> Đúng — ${escapeHtml(a.meaning || a.correctAnswers || '')}`
                    : a.timedOut
                      ? `<i data-lucide="clock" width="14" height="14"></i> Hết giờ — Đáp án: <strong>${escapeHtml(a.correctAnswers || '')}</strong>`
                      : `<i data-lucide="x" width="14" height="14"></i> Sai${a.userAnswer ? ` (Chọn: ${escapeHtml(a.userAnswer)})` : ''} — Đáp án: <strong>${escapeHtml(a.correctAnswers || '')}</strong>`}
                </div>
              </div>
            </div>
          `).join('')}
        </div>
      </div>

      <div class="d-flex gap-2 justify-content-center flex-wrap">
        <button id="restartPracticeBtn" class="btn btn-outline-secondary d-inline-flex align-items-center gap-1"><i data-lucide="rotate-ccw" width="18" height="18"></i> Làm lại</button>
        <button class="btn btn-outline-primary d-inline-flex align-items-center gap-1" onclick="window.router?.navigateTo('results')"><i data-lucide="bar-chart-2" width="18" height="18"></i> Xem lịch sử</button>
        <button class="btn btn-primary d-inline-flex align-items-center gap-1" onclick="window.router?.navigateTo('dashboard')"><i data-lucide="home" width="18" height="18"></i> Trang chủ</button>
      </div>
    </div>
  `;
  if (window.lucide) lucide.createIcons({ root: document.getElementById('practiceQuizContent') });

  document.getElementById('restartPracticeBtn')?.addEventListener('click', () => {
    quizState = null;
    showQuizConfig();
  });
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

async function speakWord(word, silent = false) {
  if (!word) return;
  if (!('speechSynthesis' in window)) {
    if (!silent) showAlert('Trình duyệt không hỗ trợ text-to-speech', 'Lỗi');
    return;
  }
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(word);
  u.lang = 'en-US';
  u.rate = 0.9;
  window.speechSynthesis.speak(u);
}

// ── Trắc nghiệm 4 đáp án (Multiple Choice có đếm ngược từng câu) ─────────
function cleanupMcqRuntime() {
  if (quizState?.rafId) {
    cancelAnimationFrame(quizState.rafId);
    quizState.rafId = null;
  }
  if (quizState?.autoAdvanceId) {
    clearTimeout(quizState.autoAdvanceId);
    quizState.autoAdvanceId = null;
  }
  if (mcqKeydownHandler) {
    window.removeEventListener('keydown', mcqKeydownHandler);
    mcqKeydownHandler = null;
  }
}

function buildMcqQuestions(selectedWords, sourceWords, direction) {
  const built = [];

  for (const word of selectedWords) {
    const qDir = direction === 'both'
      ? (Math.random() < 0.5 ? 'en-vi' : 'vi-en')
      : direction;
    const isViEn = qDir === 'vi-en';
    const correctText = (isViEn ? getEnglish(word) : word.meaning || '').trim();
    const correctNorm = normalizeText(correctText);
    if (!correctText) continue;

    const usedNorms = new Set([correctNorm]);
    const distractors = [];

    const samePos = (w) => Boolean(word.partOfSpeech && w.partOfSpeech && w.partOfSpeech === word.partOfSpeech);
    const candidatePools = [
      sourceWords.filter(w => w.id !== word.id && samePos(w)),
      sourceWords.filter(w => w.id !== word.id),
      allWords.filter(w => w.id !== word.id && samePos(w)),
      allWords.filter(w => w.id !== word.id)
    ];

    for (const pool of candidatePools) {
      if (distractors.length >= 3) break;
      for (const cand of shuffle(pool)) {
        if (distractors.length >= 3) break;
        const candText = (isViEn ? getEnglish(cand) : cand.meaning || '').trim();
        const candNorm = normalizeText(candText);
        if (!candText || usedNorms.has(candNorm)) continue;
        usedNorms.add(candNorm);
        distractors.push({ text: candText, isCorrect: false });
      }
    }

    if (distractors.length < 3) {
      return null;
    }

    const options = shuffle([
      { text: correctText, isCorrect: true },
      ...distractors
    ]);
    const correctIndex = options.findIndex(o => o.isCorrect);

    built.push({
      ...word,
      direction: qDir,
      options,
      correctIndex,
      correctText
    });
  }

  return built.length > 0 ? shuffle(built) : null;
}

function startMultipleChoiceQuiz(questions, direction, sourceLabel) {
  cleanupMcqRuntime();
  document.body.classList.add('is-practicing');

  quizState = {
    mode: 'multiple_choice',
    direction,
    sourceLabel,
    questions,
    currentIndex: 0,
    score: 0,
    points: 0,
    combo: 0,
    maxCombo: 0,
    timePerQuestion: selectedMcqTime || 10,
    questionStartedAt: 0,
    questionDeadline: 0,
    questionLocked: false,
    rafId: null,
    autoAdvanceId: null,
    autoSpeak: true,
    totalResponseMs: 0,
    answers: [],
    finished: false
  };

  attachMcqKeyboard();
  renderMcqQuestion();
}

function attachMcqKeyboard() {
  if (mcqKeydownHandler) {
    window.removeEventListener('keydown', mcqKeydownHandler);
  }
  mcqKeydownHandler = (e) => {
    if (!quizState || quizState.mode !== 'multiple_choice' || quizState.finished) return;
    if (document.querySelector('.modal.show')) return;
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    const key = e.key.toLowerCase();
    if (!quizState.questionLocked) {
      const idxMap = { a: 0, '1': 0, b: 1, '2': 1, c: 2, '3': 2, d: 3, '4': 3 };
      if (key in idxMap) {
        e.preventDefault();
        handleMcqSelect(idxMap[key]);
      }
    } else if (key === 'enter' || key === ' ') {
      e.preventDefault();
      advanceMcqQuestion();
    }
  };
  window.addEventListener('keydown', mcqKeydownHandler);
}

function renderMcqQuestion() {
  if (!quizState || quizState.finished) {
    showResults();
    return;
  }

  if (quizState.rafId) {
    cancelAnimationFrame(quizState.rafId);
    quizState.rafId = null;
  }
  if (quizState.autoAdvanceId) {
    clearTimeout(quizState.autoAdvanceId);
    quizState.autoAdvanceId = null;
  }
  quizState.questionLocked = false;

  const q = quizState.questions[quizState.currentIndex];
  const isViEn = q.direction === 'vi-en';
  const english = getEnglish(q);
  const promptText = isViEn ? q.meaning : english;
  const fromFlag = isViEn ? FLAG_VN_SVG : FLAG_US_SVG;
  const toFlag = isViEn ? FLAG_US_SVG : FLAG_VN_SVG;
  const posLabel = PART_OF_SPEECH[q.partOfSpeech] || q.partOfSpeech || '';

  const html = `
    <div class="mcq-stage animate-enter">
      <div class="mcq-hud">
        <div class="mcq-hud-left">
          <button type="button" id="mcqExitBtn" class="mcq-icon-btn is-exit" title="Thoát về cấu hình" aria-label="Thoát về cấu hình">
            <i data-lucide="x" width="18" height="18"></i>
          </button>
          <span class="mcq-progress-pill">Câu ${quizState.currentIndex + 1}/${quizState.questions.length}</span>
        </div>
        <div class="mcq-hud-right">
          <span class="badge bg-success-subtle text-success-emphasis d-inline-flex align-items-center gap-1">
            <i data-lucide="check" width="12" height="12"></i> <span id="mcqScoreText">${quizState.score}</span>
          </span>
          <span class="badge bg-warning-subtle text-warning-emphasis d-inline-flex align-items-center gap-1">
            <i data-lucide="zap" width="12" height="12"></i> x<span id="mcqComboText">${quizState.combo}</span>
          </span>
          <span class="badge bg-danger-subtle text-danger-emphasis d-inline-flex align-items-center gap-1">
            <i data-lucide="award" width="12" height="12"></i> <span id="mcqPointsText">${quizState.points}</span>đ
          </span>
          <button type="button" id="mcqAudioToggleBtn" class="mcq-icon-btn ${quizState.autoSpeak ? '' : 'is-muted'}" title="${quizState.autoSpeak ? 'Tắt tự động phát âm' : 'Bật tự động phát âm'}" aria-label="${quizState.autoSpeak ? 'Tắt tự động phát âm' : 'Bật tự động phát âm'}">
            <i data-lucide="${quizState.autoSpeak ? 'volume-2' : 'volume-x'}" width="16" height="16"></i>
          </button>
        </div>
      </div>

      <div class="mcq-header-center">
        <div class="mcq-topic-pill">${escapeHtml(quizState.sourceLabel || 'TỪ VỰNG')}</div>
        <div class="mcq-direction-row" aria-label="${isViEn ? 'Tiếng Việt sang Tiếng Anh' : 'Tiếng Anh sang Tiếng Việt'}">
          ${fromFlag}
          <span class="mcq-direction-arrow"><i data-lucide="arrow-right" width="22" height="22"></i></span>
          ${toFlag}
        </div>
      </div>

      <div class="mcq-prompt-card">
        <div class="mcq-prompt-word">${escapeHtml(promptText)}</div>
        ${!isViEn ? `
          <div class="mcq-prompt-meta">
            ${posLabel ? `<span class="pos-chip">${escapeHtml(posLabel)}</span>` : ''}
            ${q.phonetic ? `<span>${escapeHtml(q.phonetic)}</span>` : ''}
            <button type="button" id="mcqPromptSpeakBtn" class="mcq-prompt-speak" aria-label="Nghe phát âm">
              <i data-lucide="volume-2" width="14" height="14"></i> Nghe
            </button>
          </div>
        ` : (posLabel ? `<div class="mcq-prompt-meta"><span class="pos-chip">${escapeHtml(posLabel)}</span></div>` : '')}
      </div>

      <div class="mcq-timer-wrap" aria-label="Thời gian còn lại">
        <div class="mcq-timer-track">
          <div id="mcqTimerFill" class="mcq-timer-fill" style="width:100%"></div>
        </div>
        <div id="mcqTimerText" class="mcq-timer-text">${quizState.timePerQuestion.toFixed(1)}s</div>
      </div>

      <div class="mcq-options" id="mcqOptionsList" role="group" aria-label="4 lựa chọn đáp án">
        ${q.options.map((opt, idx) => `
          <button type="button" class="mcq-option" data-mcq-index="${idx}">
            <span class="mcq-option-letter">${MCQ_LETTERS[idx]}</span>
            <span class="mcq-option-text">${escapeHtml(opt.text)}</span>
            <span class="mcq-option-status" aria-hidden="true"></span>
          </button>
        `).join('')}
      </div>

      <div class="mcq-feedback-slot" id="mcqFeedbackSlot" aria-live="polite"></div>

      <div class="quiz-shortcuts">
        <span><kbd class="kbd">A</kbd>–<kbd class="kbd">D</kbd> hoặc <kbd class="kbd">1</kbd>–<kbd class="kbd">4</kbd> chọn đáp án</span>
        <span><kbd class="kbd">Space</kbd> chuyển nhanh</span>
      </div>
    </div>
  `;

  const container = document.getElementById('practiceQuizContent');
  container.innerHTML = html;
  if (window.lucide) lucide.createIcons({ root: container });

  document.getElementById('mcqExitBtn')?.addEventListener('click', exitMcqQuiz);
  document.getElementById('mcqPromptSpeakBtn')?.addEventListener('click', () => speakWord(english, true));
  document.getElementById('mcqAudioToggleBtn')?.addEventListener('click', () => {
    if (!quizState) return;
    quizState.autoSpeak = !quizState.autoSpeak;
    const btn = document.getElementById('mcqAudioToggleBtn');
    if (btn) {
      btn.classList.toggle('is-muted', !quizState.autoSpeak);
      btn.title = quizState.autoSpeak ? 'Tắt tự động phát âm' : 'Bật tự động phát âm';
      btn.setAttribute('aria-label', btn.title);
      btn.innerHTML = `<i data-lucide="${quizState.autoSpeak ? 'volume-2' : 'volume-x'}" width="16" height="16"></i>`;
      if (window.lucide) lucide.createIcons({ root: btn });
    }
  });

  document.getElementById('mcqOptionsList')?.addEventListener('click', (e) => {
    const btn = e.target.closest('.mcq-option');
    if (!btn || btn.disabled) return;
    handleMcqSelect(parseInt(btn.dataset.mcqIndex, 10));
  });

  startMcqQuestionTimer();
}

function startMcqQuestionTimer() {
  if (!quizState || quizState.finished) return;
  const durationMs = quizState.timePerQuestion * 1000;
  quizState.questionStartedAt = performance.now();
  quizState.questionDeadline = quizState.questionStartedAt + durationMs;

  const tick = (now) => {
    if (!quizState || quizState.finished || quizState.questionLocked) return;
    const remainingMs = Math.max(0, quizState.questionDeadline - now);
    const ratio = remainingMs / durationMs;
    const pct = Math.min(100, Math.max(0, ratio * 100));

    const fillEl = document.getElementById('mcqTimerFill');
    const textEl = document.getElementById('mcqTimerText');
    if (fillEl) {
      fillEl.style.width = `${pct}%`;
      fillEl.classList.toggle('is-danger', ratio <= 0.25);
      fillEl.classList.toggle('is-warn', ratio > 0.25 && ratio <= 0.45);
    }
    if (textEl) {
      textEl.textContent = `${(remainingMs / 1000).toFixed(1)}s`;
      textEl.classList.toggle('is-danger', ratio <= 0.25);
      textEl.classList.toggle('is-warn', ratio > 0.25 && ratio <= 0.45);
    }

    if (remainingMs <= 0) {
      handleMcqTimeout();
      return;
    }
    quizState.rafId = requestAnimationFrame(tick);
  };

  quizState.rafId = requestAnimationFrame(tick);
}

function applyMcqOptionStyles(correctIdx, selectedIdx) {
  const buttons = document.querySelectorAll('#mcqOptionsList .mcq-option');
  buttons.forEach((btn) => {
    btn.disabled = true;
    const idx = parseInt(btn.dataset.mcqIndex, 10);
    const statusEl = btn.querySelector('.mcq-option-status');
    if (idx === correctIdx) {
      btn.classList.add('is-correct');
      if (statusEl) statusEl.innerHTML = '<i data-lucide="check-circle-2" width="20" height="20"></i>';
    } else if (idx === selectedIdx) {
      btn.classList.add('is-wrong');
      if (statusEl) statusEl.innerHTML = '<i data-lucide="x-circle" width="20" height="20"></i>';
    } else {
      btn.classList.add('is-dim');
    }
  });
  const listEl = document.getElementById('mcqOptionsList');
  if (window.lucide && listEl) lucide.createIcons({ root: listEl });
}

function updateMcqHudCounters() {
  const scoreEl = document.getElementById('mcqScoreText');
  const comboEl = document.getElementById('mcqComboText');
  const pointsEl = document.getElementById('mcqPointsText');
  if (scoreEl) scoreEl.textContent = quizState.score;
  if (comboEl) comboEl.textContent = quizState.combo;
  if (pointsEl) pointsEl.textContent = quizState.points;
}

function renderMcqInlineFeedback(variant, messageHtml) {
  const slot = document.getElementById('mcqFeedbackSlot');
  if (!slot) return;
  const isLast = quizState.currentIndex >= quizState.questions.length - 1;
  slot.innerHTML = `
    <div class="mcq-feedback-bar ${variant}">
      <div class="mcq-feedback-main">${messageHtml}</div>
      <button type="button" id="mcqQuickNextBtn" class="mcq-next-inline">${isLast ? 'Xem kết quả' : 'Tiếp theo →'}</button>
    </div>
  `;
  if (window.lucide) lucide.createIcons({ root: slot });
  document.getElementById('mcqQuickNextBtn')?.addEventListener('click', advanceMcqQuestion);
}

function handleMcqSelect(selectedIdx) {
  if (!quizState || quizState.finished || quizState.questionLocked) return;
  const q = quizState.questions[quizState.currentIndex];
  if (!q || selectedIdx < 0 || selectedIdx >= q.options.length) return;

  quizState.questionLocked = true;
  if (quizState.rafId) {
    cancelAnimationFrame(quizState.rafId);
    quizState.rafId = null;
  }

  const elapsedMs = Math.min(
    quizState.timePerQuestion * 1000,
    Math.max(0, performance.now() - quizState.questionStartedAt)
  );
  quizState.totalResponseMs += elapsedMs;

  const correct = selectedIdx === q.correctIndex;
  const english = getEnglish(q);
  let pointsAwarded = 0;

  if (correct) {
    quizState.score++;
    quizState.combo++;
    if (quizState.combo > quizState.maxCombo) quizState.maxCombo = quizState.combo;
    pointsAwarded = 5 + (quizState.combo - 1) * 2;
    quizState.points += pointsAwarded;
  } else {
    quizState.combo = 0;
  }

  updateMcqHudCounters();
  applyMcqOptionStyles(q.correctIndex, selectedIdx);

  quizState.answers.push({
    wordId: q.id,
    english,
    meaning: q.meaning,
    direction: q.direction,
    userAnswer: q.options[selectedIdx].text,
    correct,
    timedOut: false,
    responseMs: Math.round(elapsedMs),
    correctAnswers: q.correctText
  });

  if (quizState.autoSpeak) {
    speakWord(english, true);
  }

  if (correct) {
    renderMcqInlineFeedback(
      'is-success',
      `<i data-lucide="check-circle" width="18" height="18"></i> Chính xác! <span>+${pointsAwarded}đ · Combo x${quizState.combo}</span>`
    );
  } else {
    renderMcqInlineFeedback(
      'is-error',
      `<i data-lucide="x-circle" width="18" height="18"></i> Sai rồi! Đáp án: <span>${escapeHtml(q.correctText)}</span>`
    );
  }

  quizState.autoAdvanceId = setTimeout(advanceMcqQuestion, 1200);
}

function handleMcqTimeout() {
  if (!quizState || quizState.finished || quizState.questionLocked) return;
  const q = quizState.questions[quizState.currentIndex];
  if (!q) return;

  quizState.questionLocked = true;
  if (quizState.rafId) {
    cancelAnimationFrame(quizState.rafId);
    quizState.rafId = null;
  }

  const fullMs = quizState.timePerQuestion * 1000;
  quizState.totalResponseMs += fullMs;
  quizState.combo = 0;
  updateMcqHudCounters();
  applyMcqOptionStyles(q.correctIndex, -1);

  const english = getEnglish(q);
  quizState.answers.push({
    wordId: q.id,
    english,
    meaning: q.meaning,
    direction: q.direction,
    userAnswer: 'Hết giờ',
    correct: false,
    timedOut: true,
    responseMs: fullMs,
    correctAnswers: q.correctText
  });

  if (quizState.autoSpeak) {
    speakWord(english, true);
  }

  renderMcqInlineFeedback(
    'is-timeout',
    `<i data-lucide="clock" width="18" height="18"></i> Hết giờ! Đáp án: <span>${escapeHtml(q.correctText)}</span>`
  );

  quizState.autoAdvanceId = setTimeout(advanceMcqQuestion, 1400);
}

function advanceMcqQuestion() {
  if (!quizState || quizState.finished) return;
  if (quizState.autoAdvanceId) {
    clearTimeout(quizState.autoAdvanceId);
    quizState.autoAdvanceId = null;
  }
  if (quizState.currentIndex >= quizState.questions.length - 1) {
    quizState.finished = true;
    showResults();
  } else {
    quizState.currentIndex++;
    renderMcqQuestion();
  }
}

async function exitMcqQuiz() {
  if (!quizState) {
    showQuizConfig();
    return;
  }
  if (quizState.answers.length > 0 && !quizState.finished) {
    const wasLocked = quizState.questionLocked;
    const remainingMs = wasLocked ? 0 : Math.max(0, quizState.questionDeadline - performance.now());
    if (quizState.rafId) {
      cancelAnimationFrame(quizState.rafId);
      quizState.rafId = null;
    }
    if (quizState.autoAdvanceId) {
      clearTimeout(quizState.autoAdvanceId);
      quizState.autoAdvanceId = null;
    }

    const confirmed = await showConfirm(
      'Bạn đang làm bài dở. Thoát bây giờ sẽ không lưu kết quả lượt này?',
      'Thoát bài luyện tập',
      { confirmText: 'Thoát', cancelText: 'Tiếp tục làm' }
    );
    if (!confirmed) {
      if (!quizState || quizState.finished) return;
      if (wasLocked) {
        quizState.autoAdvanceId = setTimeout(advanceMcqQuestion, 900);
      } else if (remainingMs > 0) {
        const durationMs = quizState.timePerQuestion * 1000;
        const alreadyElapsed = Math.max(0, durationMs - remainingMs);
        quizState.questionStartedAt = performance.now() - alreadyElapsed;
        quizState.questionDeadline = performance.now() + remainingMs;
        const resumeTick = (now) => {
          if (!quizState || quizState.finished || quizState.questionLocked) return;
          const left = Math.max(0, quizState.questionDeadline - now);
          const ratio = left / durationMs;
          const fillEl = document.getElementById('mcqTimerFill');
          const textEl = document.getElementById('mcqTimerText');
          if (fillEl) {
            fillEl.style.width = `${Math.min(100, Math.max(0, ratio * 100))}%`;
            fillEl.classList.toggle('is-danger', ratio <= 0.25);
            fillEl.classList.toggle('is-warn', ratio > 0.25 && ratio <= 0.45);
          }
          if (textEl) {
            textEl.textContent = `${(left / 1000).toFixed(1)}s`;
            textEl.classList.toggle('is-danger', ratio <= 0.25);
            textEl.classList.toggle('is-warn', ratio > 0.25 && ratio <= 0.45);
          }
          if (left <= 0) {
            handleMcqTimeout();
            return;
          }
          quizState.rafId = requestAnimationFrame(resumeTick);
        };
        quizState.rafId = requestAnimationFrame(resumeTick);
      } else {
        handleMcqTimeout();
      }
      return;
    }
  }
  cleanupMcqRuntime();
  window.speechSynthesis?.cancel();
  quizState = null;
  showQuizConfig();
}

// ── Match Pairs ──────────────────────────────────────────────
const MATCH_PAIRS_COUNT = 6;

let matchState = null;

function startMatchPairs(words) {
  const allWords = shuffle([...words]);
  const active = allWords.slice(0, MATCH_PAIRS_COUNT);
  const pool = allWords.slice(MATCH_PAIRS_COUNT);

  // Tạo và trộn riêng hai cột ban đầu (chỉ trộn duy nhất 1 lần khi bắt đầu)
  const leftTiles = shuffle(active.map(w => ({ id: w.id, text: getEnglish(w), state: 'active' })));
  const rightTiles = shuffle(active.map(w => ({ id: w.id, text: w.meaning, state: 'active' })));

  const initialTime = 5 + (words.length * 2.5);

  matchState = {
    pool,
    leftTiles,
    rightTiles,
    timer: initialTime,
    initialTime: initialTime,
    totalPairs: words.length,
    matched: 0,
    attempts: 0,
    combo: 0,
    maxCombo: 0,
    score: 0,
    selected: [],
    pendingMatches: [], // Bộ đệm lưu các cặp ghép đúng chờ thay thế (đủ 2 cặp mới đổi)
    locked: false,
    intervalId: null,
    finished: false
  };

  renderMatchBoard(true); // Tham số true biểu thị lượt render đầu tiên
  matchState.intervalId = setInterval(matchTick, 1000);
}

function matchTick() {
  if (!matchState || matchState.finished || matchState.locked) return;
  matchState.timer--;
  updateMatchTimer();
  if (matchState.timer <= 0) {
    endMatchPairs();
  }
}

function updateMatchTimer() {
  const fill = document.getElementById('matchTimerFill');
  const label = document.getElementById('matchTimerLabel');
  if (fill) fill.style.width = `${Math.min(100, Math.max(0, (matchState.timer / matchState.initialTime) * 100))}%`;
  if (label) label.textContent = `${Math.max(0, matchState.timer).toFixed(1)}s`;
}

function renderTileHTML(t, index, side, isFirstRender) {
  if (t.state === 'empty') {
    return `<div class="match-tile-empty" style="height: 52px; margin-bottom: 8px; opacity: 0; pointer-events: none;"></div>`;
  }

  // Thêm class matched để tạo hiệu ứng ẩn mờ nếu thẻ đã được ghép đúng
  const matchedClass = t.state === 'matched' ? 'matched' : '';
  const animClass = t.state === 'spawning' ? 'animate-spawn-tile' : (isFirstRender ? 'animate-spawn-tile' : '');
  
  return `
    <button class="match-tile ${matchedClass} ${animClass}" data-pair="${t.id}" data-side="${side}" data-index="${index}" style="margin-bottom: 8px;" ${t.state === 'matched' ? 'disabled' : ''}>
      ${t.text}
    </button>
  `;
}

function renderMatchBoard(isFirstRender = false) {
  const html = `
    <div class="match-container animate-enter">
      <div class="match-header">
        <h2 class="match-title"><i data-lucide="shuffle" width="22" height="22"></i> Match Pairs</h2>
        <div class="match-stats-row">
          <div class="match-badge badge-correct"><i data-lucide="check" width="14" height="14"></i> <span id="matchStatsMatched">${matchState.matched}</span></div>
          <div class="match-badge badge-timer" id="matchComboBadge"><i data-lucide="zap" width="14" height="14"></i> <span id="matchCombo">${matchState.combo}</span></div>
          <div class="match-badge badge-timer" id="matchTimerLabel">${Math.max(0, matchState.timer).toFixed(1)}s</div>
        </div>
      </div>
      <div class="match-timer-bar">
        <div id="matchTimerFill" class="match-timer-fill" style="width:${Math.min(100, Math.max(0, (matchState.timer / matchState.initialTime) * 100))}%"></div>
      </div>
      <div class="match-board">
        <div class="match-column">
          <div class="match-column-title">English</div>
          ${matchState.leftTiles.map((t, idx) => renderTileHTML(t, idx, 'left', isFirstRender)).join('')}
        </div>
        <div class="match-column">
          <div class="match-column-title">Tiếng Việt</div>
          ${matchState.rightTiles.map((t, idx) => renderTileHTML(t, idx, 'right', isFirstRender)).join('')}
        </div>
      </div>
    </div>
  `;

  document.getElementById('practiceQuizContent').innerHTML = html;
  if (window.lucide) lucide.createIcons({ root: document.getElementById('practiceQuizContent') });

  document.getElementById('stdQuizExitBtn')?.addEventListener('click', async () => {
    if (!quizState) { showQuizConfig(); return; }
    if (quizState.answers.length > 0 && !quizState.finished) {
      const prevPaused = quizState.paused;
      quizState.paused = true;
      const confirmed = await showConfirm(
        'Bạn đang làm bài dở. Thoát bây giờ sẽ không lưu kết quả lượt này?',
        'Thoát bài luyện tập',
        { confirmText: 'Thoát', cancelText: 'Tiếp tục làm' }
      );
      if (!confirmed) {
        if (quizState) quizState.paused = prevPaused;
        return;
      }
    }
    if (quizState?.intervalId) {
      clearInterval(quizState.intervalId);
      quizState.intervalId = null;
    }
    window.speechSynthesis?.cancel();
    quizState = null;
    showQuizConfig();
  });

  const board = document.querySelector('.match-board');
  if (board) {
    // Phản hồi tức thì ngay khi nhấn chuột/chạm (pointerdown) để không bị trễ hay trượt click khi di chuột nhanh
    board.addEventListener('pointerdown', (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      const tile = e.target.closest('.match-tile');
      if (!tile || tile.disabled) return;
      e.preventDefault();
      onMatchTileClick(tile);
    });
    // Hỗ trợ bàn phím (Enter / Space phát sinh click với e.detail === 0)
    board.addEventListener('click', (e) => {
      if (e.detail !== 0) return;
      const tile = e.target.closest('.match-tile');
      if (tile && !tile.disabled) onMatchTileClick(tile);
    });
    board.addEventListener('animationend', (e) => {
      if (e.target.classList?.contains('animate-spawn-tile')) {
        e.target.classList.remove('animate-spawn-tile');
      }
    });
  }

  // Sau khi hiển thị, đổi tất cả trạng thái 'spawning' về 'active' để tránh chạy lại animation
  matchState.leftTiles.forEach(t => { if (t.state === 'spawning') t.state = 'active'; });
  matchState.rightTiles.forEach(t => { if (t.state === 'spawning') t.state = 'active'; });
}

function onMatchTileClick(el) {
  if (!matchState || matchState.finished || matchState.locked) return;
  if (el.disabled || el.classList.contains('matched') || el.classList.contains('match-correct')) return;

  // Nếu thẻ đang có hiệu ứng báo sai từ lượt trước, xóa ngay để phản hồi tức thì
  if (el.classList.contains('wrong')) {
    el.classList.remove('wrong');
  }

  // Nhấn lại chính thẻ đang chọn -> bỏ chọn
  if (el.classList.contains('selected')) {
    el.classList.remove('selected');
    matchState.selected = matchState.selected.filter(item => item !== el);
    return;
  }

  const side = el.dataset.side;

  // Đang chọn 1 thẻ ở cùng cột -> chuyển ngay sang thẻ mới chỉ với 1 lần nhấn
  const sameSideIdx = matchState.selected.findIndex(item => item.dataset.side === side);
  if (sameSideIdx !== -1) {
    document.querySelectorAll(`.match-tile.selected[data-side="${side}"]`).forEach(t => {
      t.classList.remove('selected');
    });
    el.classList.add('selected');
    matchState.selected[sameSideIdx] = el;
    return;
  }

  el.classList.add('selected');
  matchState.selected.push(el);

  if (matchState.selected.length === 2) {
    checkMatchPair();
  }
}

function checkMatchPair() {
  const [a, b] = matchState.selected;
  const match = a.dataset.pair === b.dataset.pair;

  matchState.attempts++;

  if (match) {
    matchState.matched++;
    matchState.combo++;
    if (matchState.combo > matchState.maxCombo) matchState.maxCombo = matchState.combo;
    const points = 5 + (matchState.combo - 1) * 2;
    matchState.score += points;

    matchState.timer += 0.3;
    updateMatchTimer();

    // Trước tiên áp dụng class match-correct để tạo hiệu ứng nhấp nháy xanh lá (pop)
    a.classList.remove('selected');
    b.classList.remove('selected');
    a.classList.add('match-correct');
    b.classList.add('match-correct');

    const matchedEl = document.getElementById('matchStatsMatched');
    if (matchedEl) matchedEl.textContent = matchState.matched;
    const comboEl = document.getElementById('matchCombo');
    if (comboEl) comboEl.textContent = matchState.combo;

    // Xác định chỉ số slot của 2 thẻ vừa được ghép đúng
    const leftEl = a.dataset.side === 'left' ? a : b;
    const rightEl = a.dataset.side === 'right' ? a : b;
    const leftIdx = parseInt(leftEl.dataset.index);
    const rightIdx = parseInt(rightEl.dataset.index);

    // Cập nhật trạng thái trong bộ nhớ thành 'matched' (để giữ ẩn khi vẽ lại bảng)
    matchState.leftTiles[leftIdx].state = 'matched';
    matchState.rightTiles[rightIdx].state = 'matched';

    // Giải phóng lựa chọn ngay lập tức để người dùng chọn cặp tiếp theo không bị khựng
    matchState.selected = [];
    matchState.locked = false;

    // Sau khi hiệu ứng pop chạy xong, chuyển sang trạng thái ẩn mờ (matched)
    setTimeout(() => {
      a.classList.remove('match-correct');
      b.classList.remove('match-correct');
      a.classList.add('matched');
      b.classList.add('matched');
      a.disabled = true;
      b.disabled = true;
    }, 320);

    // Kiểm tra xem tất cả các ô hiện tại đã được ghép đúng chưa
    const activeCount = matchState.leftTiles.filter(t => t.state === 'active' || t.state === 'spawning').length;
    if (activeCount === 0) {
      matchState.locked = true; // Tạm dừng đồng hồ & khóa trong lúc nạp bảng mới
      setTimeout(() => {
        if (matchState.pool.length > 0) {
          replaceEntireBoard();
        } else {
          endMatchPairs();
        }
      }, 360);
    }
  } else {
    matchState.combo = 0;
    const comboEl = document.getElementById('matchCombo');
    if (comboEl) comboEl.textContent = '0';

    // Mở khóa ngay để người dùng có thể bấm chọn lại lập tức mà không phải chờ 500ms
    a.classList.remove('selected');
    b.classList.remove('selected');
    a.classList.add('wrong');
    b.classList.add('wrong');
    matchState.selected = [];
    matchState.locked = false;

    matchState.timer -= 0.7;
    if (matchState.timer < 0) matchState.timer = 0;
    updateMatchTimer();
    if (matchState.timer <= 0) {
      endMatchPairs();
      return;
    }

    setTimeout(() => {
      a.classList.remove('wrong');
      b.classList.remove('wrong');
    }, 320);
  }
}

function replaceEntireBoard() {
  if (matchState.finished) return;

  const nextCount = Math.min(MATCH_PAIRS_COUNT, matchState.pool.length);
  const active = matchState.pool.slice(0, nextCount);
  matchState.pool = matchState.pool.slice(nextCount);

  // Tạo và trộn lại hai cột cho lượt tiếp theo
  matchState.leftTiles = shuffle(active.map(w => ({ id: w.id, text: getEnglish(w), state: 'spawning' })));
  matchState.rightTiles = shuffle(active.map(w => ({ id: w.id, text: w.meaning, state: 'spawning' })));

  matchState.selected = [];
  matchState.locked = false;

  renderMatchBoard();
}

// Giới hạn lịch sử lưu tối đa 10 lượt làm gần nhất trong Firestore
async function enforceQuizHistoryLimit(userId) {
  try {
    const q = query(
      collection(db, 'users', userId, 'quizAttempts'),
      orderBy('createdAt', 'desc')
    );
    const snap = await getDocs(q);
    if (snap.size > 10) {
      const batch = writeBatch(db);
      for (let i = 10; i < snap.docs.length; i++) {
        batch.delete(snap.docs[i].ref);
      }
      await batch.commit();
    }
  } catch (err) {
    console.error('Lỗi khi giới hạn số lượng lịch sử:', err);
  }
}

// Lưu lịch sử chế độ Match Pairs vào Firestore
async function saveMatchPairsAttempt(userId, total, correct, percent, points, maxCombo) {
  try {
    const batch = writeBatch(db);
    const attemptRef = doc(collection(db, 'users', userId, 'quizAttempts'));
    batch.set(attemptRef, {
      direction: 'both',
      mode: 'matchpairs',
      totalQuestions: total,
      correctAnswers: correct,
      scorePercent: percent,
      points: points || 0,
      maxCombo: maxCombo || 0,
      createdAt: serverTimestamp()
    });
    await batch.commit();
    await enforceQuizHistoryLimit(userId);
    try {
      await updateUserTotalPoints(userId);
    } catch (err) {
      console.error('Lỗi khi cập nhật điểm rank:', err);
    }
    try {
      await triggerStreakAction(userId);
    } catch (err) {
      console.error('Lỗi khi kích hoạt streak:', err);
    }
  } catch (err) {
    console.error('Lỗi khi lưu kết quả ghép cặp:', err);
  }
}

function endMatchPairs() {
  matchState.finished = true;
  if (matchState.intervalId) {
    clearInterval(matchState.intervalId);
    matchState.intervalId = null;
  }

  const totalPairs = matchState.totalPairs || 1;
  const accuracy = Math.round((matchState.matched / totalPairs) * 100);

  const user = auth.currentUser;
  if (user) {
    saveMatchPairsAttempt(user.uid, totalPairs, matchState.matched, accuracy, matchState.score, matchState.maxCombo);
  }

  let emojiIcon = 'trophy';
  let title = 'Xuất sắc!';
  if (accuracy < 50) { emojiIcon = 'book-open'; title = 'Cần luyện thêm!'; }
  else if (accuracy < 75) { emojiIcon = 'thumbs-up'; title = 'Khá tốt!'; }

  document.getElementById('practiceQuizContent').innerHTML = `
    <div class="match-result-overlay animate-enter">
      <div class="card text-center border-0 result-card">
        <div class="float-animate" style="color:var(--text); margin-bottom:12px;">
          <i data-lucide="${emojiIcon}" width="64" height="64"></i>
        </div>
        <h2 class="m-0">${title}</h2>
        <p class="text-muted mb-4">Kết quả Match Pairs</p>

        <div class="match-stats-grid">
          <div class="match-stat">
            <div class="match-stat-value text-primary">${matchState.matched}/${totalPairs}</div>
            <div class="match-stat-label">Cặp đã ghép</div>
          </div>
          <div class="match-stat">
            <div class="match-stat-value text-success">${accuracy}%</div>
            <div class="match-stat-label">Độ chính xác</div>
          </div>
          <div class="match-stat">
            <div class="match-stat-value text-warning">${matchState.maxCombo}</div>
            <div class="match-stat-label">Combo cao nhất</div>
          </div>
          <div class="match-stat">
            <div class="match-stat-value text-danger">${matchState.score}</div>
            <div class="match-stat-label">Điểm số</div>
          </div>
        </div>

        <div class="d-flex gap-2 justify-content-center flex-wrap" style="margin-top:24px;">
          <button class="btn btn-outline-secondary d-inline-flex align-items-center gap-1" onclick="location.reload()"><i data-lucide="rotate-ccw" width="18" height="18"></i> Làm lại</button>
          <button class="btn btn-primary d-inline-flex align-items-center gap-1" onclick="window.router?.navigateTo('dashboard')"><i data-lucide="home" width="18" height="18"></i> Trang chủ</button>
        </div>
      </div>
    </div>
  `;
  if (window.lucide) lucide.createIcons({ root: document.getElementById('practiceQuizContent') });
}

// Giải phóng bộ nhớ và dừng âm thanh khi rời trang (unmount)
export function unmount() {
  cleanupMcqRuntime();
  document.body.classList.remove('is-practicing');

  if (quizState?.intervalId) {
    clearInterval(quizState.intervalId);
    quizState.intervalId = null;
  }
  if (matchState?.intervalId) {
    clearInterval(matchState.intervalId);
    matchState.intervalId = null;
  }
  window.speechSynthesis?.cancel();
  quizState = null;
  matchState = null;

  const config = document.getElementById('practiceConfig');
  if (config) config.style.display = 'block';
  const content = document.getElementById('practiceQuizContent');
  if (content) content.innerHTML = '';
}