// Module Trang Từ vựng (Vocabulary Page) - Hỗ trợ tra cứu tự động + Loại từ + Thống kê
import { auth, db } from '../../firebase-config.js';
import { 
  collection, query, orderBy, onSnapshot, deleteDoc, doc, 
  addDoc, updateDoc, serverTimestamp, where, limit, getDocs
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { showAlert, showConfirm, showToast } from '../core/ui-utils.js';
import { normalizeSearch, lookupWordDetails, escapeHtml } from '../core/data-utils.js';

const PART_OF_SPEECH = {
  noun: 'Danh từ',
  verb: 'Động từ',
  adjective: 'Tính từ',
  adverb: 'Trạng từ',
  pronoun: 'Đại từ',
  preposition: 'Giới từ',
  conjunction: 'Liên từ',
  interjection: 'Thán từ',
  'phrasal verb': 'Cụm động từ',
  idiom: 'Thành ngữ',
  other: 'Khác'
};

let unsubscribers = [];
let vocabularyData = [];
let sessionsData = [];
let editingWordId = null;
let wordModalInstance = null;
let activeStatusFilter = 'all';
let activeUtterance = null;
let activeSpeakBtn = null;
let speakRequestId = 0;
let speakFallbackTimer = null;

function getEnglish(word = null) {
  return word?.english || word?.englishWord || '';
}

function clearSpeakingState() {
  if (speakFallbackTimer) {
    clearTimeout(speakFallbackTimer);
    speakFallbackTimer = null;
  }
  if (activeSpeakBtn) {
    activeSpeakBtn.classList.remove('is-speaking');
    activeSpeakBtn.setAttribute('aria-pressed', 'false');
    activeSpeakBtn = null;
  }
  activeUtterance = null;
}

function stopSpeaking() {
  speakRequestId += 1;
  clearSpeakingState();
  if ('speechSynthesis' in window) {
    try {
      if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
        window.speechSynthesis.cancel();
      }
    } catch (_) {}
  }
}

function getPreferredEnglishVoice() {
  if (!('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  if (!voices.length) return null;

  const enUSVoices = voices.filter((v) => /^en[-_]US$/i.test(v.lang));
  const enVoices = voices.filter((v) => /^en\b/i.test(v.lang));
  const pool = enUSVoices.length ? enUSVoices : enVoices;
  if (!pool.length) return null;

  return (
    pool.find((v) => /google us english|natural|aria|jenny|samantha/i.test(v.name)) ||
    pool.find((v) => /en[-_]US/i.test(v.lang)) ||
    pool[0]
  );
}

function speakWord(rawText, btn = null) {
  const text = String(rawText || '').trim();
  if (!text) return;

  if (!('speechSynthesis' in window)) {
    showToast('Trình duyệt của bạn không hỗ trợ phát âm tự động.', 'warning');
    return;
  }

  stopSpeaking();
  const requestId = speakRequestId;

  const utterance = new SpeechSynthesisUtterance(text);
  const voice = getPreferredEnglishVoice();
  if (voice) {
    utterance.voice = voice;
    utterance.lang = voice.lang;
  } else {
    utterance.lang = 'en-US';
  }
  utterance.rate = 0.9;

  activeUtterance = utterance;
  if (btn) {
    activeSpeakBtn = btn;
    btn.classList.add('is-speaking');
    btn.setAttribute('aria-pressed', 'true');
  }

  const finish = () => {
    if (requestId !== speakRequestId) return;
    clearSpeakingState();
  };

  utterance.onend = finish;
  utterance.onerror = (event) => {
    if (requestId !== speakRequestId) return;
    clearSpeakingState();
    if (event?.error && event.error !== 'canceled' && event.error !== 'interrupted') {
      showToast('Không thể phát âm từ này lúc này.', 'warning');
    }
  };

  const fallbackMs = Math.min(12000, Math.max(4000, text.length * 250));
  speakFallbackTimer = setTimeout(finish, fallbackMs);

  try {
    if (window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
    }
    window.speechSynthesis.speak(utterance);
  } catch (err) {
    console.error('Speech synthesis error:', err);
    finish();
    showToast('Không thể phát âm từ này lúc này.', 'warning');
  }
}

export async function render() {
  return `
    <div class="page-container animate-enter">
      <div class="page-head-row">
        <div class="page-head-text">
          <h1 class="page-title">Từ vựng</h1>
          <p class="page-subtitle">Quản lý kho từ, tra cứu phát âm và theo dõi độ thành thạo</p>
        </div>
        <div class="page-head-actions">
          <button type="button" class="btn btn-primary d-inline-flex align-items-center justify-content-center gap-2" id="addNewWordBtn">
            <i data-lucide="plus" width="18" height="18"></i> Thêm từ mới
          </button>
        </div>
      </div>

      <!-- Dải thẻ KPI lọc nhanh theo trạng thái -->
      <div class="vocab-kpi-row" id="vocabKpiRow" role="group" aria-label="Lọc nhanh theo trạng thái học">
        <button type="button" class="vocab-kpi-chip" data-status-filter="all" aria-pressed="true" style="--chip-color: var(--primary);">
          <span class="vocab-kpi-icon"><i data-lucide="library" width="20" height="20"></i></span>
          <div>
            <div class="vocab-kpi-val" id="kpiTotalWords">0</div>
            <div class="vocab-kpi-lbl">Tất cả từ</div>
          </div>
        </button>
        <button type="button" class="vocab-kpi-chip" data-status-filter="mastered" aria-pressed="false" style="--chip-color: var(--success);">
          <span class="vocab-kpi-icon"><i data-lucide="check-circle-2" width="20" height="20"></i></span>
          <div>
            <div class="vocab-kpi-val" id="kpiMasteredWords">0</div>
            <div class="vocab-kpi-lbl">Đã thuộc (≥80%)</div>
          </div>
        </button>
        <button type="button" class="vocab-kpi-chip" data-status-filter="weak" aria-pressed="false" style="--chip-color: var(--danger);">
          <span class="vocab-kpi-icon"><i data-lucide="alert-circle" width="20" height="20"></i></span>
          <div>
            <div class="vocab-kpi-val" id="kpiWeakWords">0</div>
            <div class="vocab-kpi-lbl">Hay làm sai</div>
          </div>
        </button>
        <button type="button" class="vocab-kpi-chip" data-status-filter="new" aria-pressed="false" style="--chip-color: var(--mode-listening);">
          <span class="vocab-kpi-icon"><i data-lucide="sparkles" width="20" height="20"></i></span>
          <div>
            <div class="vocab-kpi-val" id="kpiNewWords">0</div>
            <div class="vocab-kpi-lbl">Chưa ôn / Mới</div>
          </div>
        </button>
      </div>

      <div class="card">
        <div class="vocab-toolbar-pro">
          <div class="vocab-search-wrap">
            <span class="v-search-ico" aria-hidden="true"><i data-lucide="search" width="16" height="16"></i></span>
            <input id="wordSearchInput" class="form-control" type="search" placeholder="Tìm từ tiếng Anh, nghĩa, phiên âm, buổi học..." aria-label="Tìm kiếm từ vựng" />
          </div>
          <select id="wordFilterSession" class="form-select" aria-label="Lọc theo buổi học">
            <option value="all">Tất cả buổi học</option>
          </select>
          <select id="wordFilterPos" class="form-select" aria-label="Lọc theo loại từ">
            <option value="all">Tất cả loại từ</option>
            ${Object.entries(PART_OF_SPEECH).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}
          </select>
          <select id="wordSortSelect" class="form-select" aria-label="Sắp xếp danh sách">
            <option value="az">Sắp xếp: A → Z</option>
            <option value="recent">Mới thêm gần đây</option>
            <option value="weak">Hay sai nhất trước</option>
          </select>
        </div>

        <div class="vocab-filter-meta">
          <span id="vocabFilterSummary">Đang tải danh sách từ vựng...</span>
          <button type="button" id="clearVocabFiltersBtn" class="btn btn-sm btn-outline-secondary d-none align-items-center gap-1">
            <i data-lucide="rotate-ccw" width="14" height="14"></i> Xóa bộ lọc
          </button>
        </div>

        <div id="wordTableContainer">
          <div class="empty-state">
            <div class="empty-icon"><i data-lucide="book-open"></i></div>
            <h3>Đang tải từ vựng...</h3>
          </div>
        </div>
      </div>

      <!-- Modal Thêm/Sửa từ (Bootstrap) -->
      <div id="wordModal" class="modal fade" tabindex="-1" style="z-index:1055;">
        <div class="modal-dialog modal-dialog-centered">
          <div class="modal-content p-4 border-0 shadow" style="border-radius:var(--radius-lg);">
            <div class="d-flex align-items-center justify-content-between mb-3">
              <h2 class="fs-4 fw-bold m-0" id="wordModalTitle">Thêm từ vựng mới</h2>
              <button type="button" class="btn-close" id="wordModalCloseX" aria-label="Đóng"></button>
            </div>
            
            <div class="d-flex gap-2 mb-3">
              <div class="flex-grow-1">
                <label class="form-label fw-semibold" for="modalEnglishWord">Từ tiếng Anh *</label>
                <input id="modalEnglishWord" class="form-control" type="text" placeholder="apple" />
              </div>
              <button id="lookupBtn" type="button" class="btn btn-outline-primary align-self-end d-flex align-items-center gap-1" style="min-height:42px;"><i data-lucide="search" width="18" height="18"></i> Tra nhanh</button>
            </div>

            <div id="lookupStatus" class="alert alert-info py-2 px-3 small d-none"></div>

            <div class="row g-2 mb-3">
              <div class="col-6">
                <label class="form-label fw-semibold small" for="modalPhonetic">Phiên âm</label>
                <input id="modalPhonetic" class="form-control" type="text" placeholder="/ˈæp.əl/" />
              </div>
              <div class="col-6">
                <label class="form-label fw-semibold small" for="modalPartOfSpeech">Loại từ</label>
                <select id="modalPartOfSpeech" class="form-select">
                  <option value="">-- Chọn --</option>
                  ${Object.entries(PART_OF_SPEECH).map(([k,v]) => `<option value="${k}">${v}</option>`).join('')}
                </select>
              </div>
            </div>

            <div class="mb-3">
              <label class="form-label fw-semibold" for="modalMeaning">Nghĩa tiếng Việt *</label>
              <input id="modalMeaning" class="form-control" type="text" placeholder="quả táo; hình tròn..." />
            </div>

            <div class="mb-3">
              <label class="form-label fw-semibold" for="modalSession">Buổi học *</label>
              <select id="modalSession" class="form-select">
                <option value="">-- Chọn buổi học --</option>
              </select>
            </div>

            <div class="d-flex gap-2 justify-content-end mt-4">
              <button type="button" class="btn btn-outline-secondary" id="wordModalCancelBtn">Hủy</button>
              <button type="button" class="btn btn-primary d-flex align-items-center gap-1" id="wordModalSaveBtn"><i data-lucide="save" width="18" height="18"></i> Lưu từ</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}

export async function mount() {
  const pageTitleEl = document.getElementById('pageTitle');
  if (pageTitleEl) {
    pageTitleEl.textContent = 'Từ vựng';
  }

  activeStatusFilter = 'all';

  document.getElementById('addNewWordBtn')?.addEventListener('click', () => openWordModal());
  document.getElementById('wordModalCancelBtn')?.addEventListener('click', closeWordModal);
  document.getElementById('wordModalCloseX')?.addEventListener('click', closeWordModal);
  document.getElementById('wordModalSaveBtn')?.addEventListener('click', saveWord);
  document.getElementById('lookupBtn')?.addEventListener('click', lookupWord);
  
  const modalEnglishInput = document.getElementById('modalEnglishWord');
  if (modalEnglishInput) {
    modalEnglishInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        lookupWord();
      }
    });
  }

  document.getElementById('wordSearchInput')?.addEventListener('input', filterTable);
  document.getElementById('wordFilterSession')?.addEventListener('change', filterTable);
  document.getElementById('wordFilterPos')?.addEventListener('change', filterTable);
  document.getElementById('wordSortSelect')?.addEventListener('change', filterTable);

  document.getElementById('vocabKpiRow')?.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-status-filter]');
    if (!chip) return;
    activeStatusFilter = chip.dataset.statusFilter || 'all';
    document.querySelectorAll('#vocabKpiRow [data-status-filter]').forEach((btn) => {
      btn.setAttribute('aria-pressed', btn === chip ? 'true' : 'false');
    });
    filterTable();
  });

  document.getElementById('clearVocabFiltersBtn')?.addEventListener('click', () => {
    activeStatusFilter = 'all';
    document.querySelectorAll('#vocabKpiRow [data-status-filter]').forEach((btn) => {
      btn.setAttribute('aria-pressed', btn.dataset.statusFilter === 'all' ? 'true' : 'false');
    });
    const searchEl = document.getElementById('wordSearchInput');
    const sessEl = document.getElementById('wordFilterSession');
    const posEl = document.getElementById('wordFilterPos');
    const sortEl = document.getElementById('wordSortSelect');
    if (searchEl) searchEl.value = '';
    if (sessEl) sessEl.value = 'all';
    if (posEl) posEl.value = 'all';
    if (sortEl) sortEl.value = 'az';
    filterTable();
  });

  // Ủy quyền sự kiện cho bảng Desktop và thẻ Mobile
  document.getElementById('wordTableContainer')?.addEventListener('click', (e) => {
    const speakBtn = e.target.closest('.word-speak-btn');
    if (speakBtn) {
      const word = vocabularyData.find(w => w.id === speakBtn.dataset.id);
      if (word) speakWord(getEnglish(word), speakBtn);
      return;
    }
    const editBtn = e.target.closest('.word-edit-btn');
    if (editBtn) {
      const word = vocabularyData.find(w => w.id === editBtn.dataset.id);
      if (word) openWordModal(word);
      return;
    }
    const deleteBtn = e.target.closest('.word-delete-btn');
    if (deleteBtn) {
      deleteWord(deleteBtn.dataset.id);
      return;
    }
    if (e.target.closest('[data-empty-add-word]')) {
      openWordModal();
    }
  });

  if (window.vocabSearchQuery) {
    document.getElementById('wordSearchInput').value = window.vocabSearchQuery;
    window.vocabSearchQuery = null;
  }

  if ('speechSynthesis' in window) {
    window.speechSynthesis.getVoices();
  }

  loadSessions();
  loadVocabulary();

  // Tự mở modal thêm từ nếu người dùng đi từ nút "Thêm từ mới" trên Trang chủ
  if (window.pendingPageAction === 'add-word') {
    window.pendingPageAction = null;
    setTimeout(() => openWordModal(), 250);
  }
}

// ─── Tra cứu từ điển và Dịch thuật API ──────────────────────────────────────────

async function lookupWord() {
  const englishInput = document.getElementById('modalEnglishWord');
  const english = englishInput.value.trim();
  if (!english) {
    await showAlert('Vui lòng nhập từ tiếng Anh', 'Lưu ý');
    return;
  }

  const lookupBtn = document.getElementById('lookupBtn');
  const statusEl = document.getElementById('lookupStatus');
  statusEl.classList.remove('d-none');
  statusEl.style.display = 'block';
  statusEl.className = 'alert alert-info py-2 px-3 small d-flex align-items-center gap-1';
  statusEl.innerHTML = '<span class="spinner-border spinner-border-sm me-1" role="status" aria-hidden="true"></span> ⏳ Đang tra cứu từ vựng...';

  const originalBtnContent = lookupBtn.innerHTML;
  lookupBtn.disabled = true;
  lookupBtn.innerHTML = '<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span>';

  try {
    const details = await lookupWordDetails(english);

    if (details && (details.meaning || details.phonetic || details.partOfSpeech)) {
      if (details.meaning) {
        document.getElementById('modalMeaning').value = details.meaning;
      }
      if (details.phonetic) {
        document.getElementById('modalPhonetic').value = details.phonetic;
      }
      if (details.partOfSpeech && PART_OF_SPEECH[details.partOfSpeech]) {
        document.getElementById('modalPartOfSpeech').value = details.partOfSpeech;
      }

      statusEl.className = 'alert alert-success py-2 px-3 small d-flex align-items-center gap-1';
      statusEl.innerHTML = '<i data-lucide="check-circle" width="14" height="14"></i> Tra cứu thành công!';
      if (window.lucide) lucide.createIcons({ root: statusEl });

      setTimeout(() => {
        statusEl.classList.add('d-none');
        statusEl.style.display = 'none';
      }, 2000);
    } else {
      statusEl.className = 'alert alert-warning py-2 px-3 small d-flex align-items-center gap-1';
      statusEl.innerHTML = '<i data-lucide="alert-circle" width="14" height="14"></i> Không tìm thấy nghĩa tự động. Vui lòng tự nhập nghĩa.';
      if (window.lucide) lucide.createIcons({ root: statusEl });
    }
  } catch (err) {
    statusEl.className = 'alert alert-warning py-2 px-3 small d-flex align-items-center gap-1';
    statusEl.innerHTML = `<i data-lucide="alert-circle" width="14" height="14"></i> Không thể tải dữ liệu tự động (${err.message || 'Lỗi mạng'}). Vui lòng tự nhập.`;
    if (window.lucide) lucide.createIcons({ root: statusEl });
  } finally {
    lookupBtn.disabled = false;
    lookupBtn.innerHTML = originalBtnContent;
    if (window.lucide) lucide.createIcons({ root: lookupBtn });
  }
}

function openWordModal(word = null) {
  editingWordId = word?.id || null;
  document.getElementById('wordModalTitle').textContent = word ? 'Sửa từ vựng' : 'Thêm từ vựng mới';
  document.getElementById('modalEnglishWord').value = getEnglish(word);
  document.getElementById('modalPhonetic').value = word?.phonetic || '';
  document.getElementById('modalMeaning').value = word?.meaning || '';
  document.getElementById('modalPartOfSpeech').value = word?.partOfSpeech || '';
  
  const statusEl = document.getElementById('lookupStatus');
  if (statusEl) {
    statusEl.classList.add('d-none');
    statusEl.style.display = 'none';
  }

  const sessionSelect = document.getElementById('modalSession');
  sessionSelect.innerHTML = '<option value="">-- Chọn buổi học --</option>' +
    sessionsData.map(s => `<option value="${s.id}" ${word?.sessionId === s.id ? 'selected' : ''}>${escapeHtml(s.name)}</option>`).join('');

  if (!wordModalInstance) {
    wordModalInstance = new bootstrap.Modal(document.getElementById('wordModal'), { backdrop: true });
  }
  wordModalInstance.show();
  setTimeout(() => document.getElementById('modalEnglishWord').focus(), 300);
}

function closeWordModal() {
  if (wordModalInstance) wordModalInstance.hide();
  editingWordId = null;
}

async function saveWord() {
  const user = auth.currentUser;
  if (!user) return;

  const english = document.getElementById('modalEnglishWord').value.trim();
  const phonetic = document.getElementById('modalPhonetic').value.trim();
  const meaning = document.getElementById('modalMeaning').value.trim();
  const partOfSpeech = document.getElementById('modalPartOfSpeech').value;
  const sessionId = document.getElementById('modalSession').value;

  // Bắt buộc chọn buổi học
  if (!sessionId) {
    await showAlert('Vui lòng chọn buổi học trước khi lưu!', 'Lưu ý');
    document.getElementById('modalSession').focus();
    return;
  }

  if (!english || !meaning) {
    await showAlert('Vui lòng điền Từ tiếng Anh và Nghĩa!', 'Lưu ý');
    return;
  }

  const englishKey = normalizeSearch(english);
  const duplicateWord = vocabularyData.find(w =>
    w.id !== editingWordId && normalizeSearch(getEnglish(w)) === englishKey
  );
  if (duplicateWord) {
    await showAlert(`Từ "${english}" đã tồn tại trong danh sách.`, 'Lưu ý');
    return;
  }

  const duplicateQuery = query(
    collection(db, 'users', user.uid, 'vocabulary'),
    where('englishNormalized', '==', english.toLowerCase()),
    limit(5)
  );
  const duplicateSnapshot = await getDocs(duplicateQuery);
  const duplicateRemote = duplicateSnapshot.docs.find(d => d.id !== editingWordId);
  if (duplicateRemote) {
    await showAlert(`Từ "${english}" đã tồn tại trong danh sách.`, 'Lưu ý');
    return;
  }

  const saveBtn = document.getElementById('wordModalSaveBtn');
  saveBtn.disabled = true;

  const sessionName = sessionId ? sessionsData.find(s => s.id === sessionId)?.name || '' : '';

  const data = {
    english,
    englishWord: english,
    englishNormalized: english.toLowerCase(),
    phonetic,
    meaning,
    partOfSpeech,
    sessionId: sessionId || null,
    sessionName: sessionName || 'Chưa xác định',
    updatedAt: serverTimestamp(),
  };

  try {
    if (editingWordId) {
      // Chế độ sửa: lưu xong đóng modal
      await updateDoc(doc(db, 'users', user.uid, 'vocabulary', editingWordId), data);
      closeWordModal();
    } else {
      // Chế độ thêm mới: lưu xong giữ modal, clear input, giữ buổi học
      data.createdAt = serverTimestamp();
      data.stats = { correctCount: 0, wrongCount: 0, totalAnswered: 0, accuracy: 0, mastery: 0, mastered: false };
      await addDoc(collection(db, 'users', user.uid, 'vocabulary'), data);

      // Clear các trường nhập nhưng giữ nguyên buổi học đã chọn
      document.getElementById('modalEnglishWord').value = '';
      document.getElementById('modalPhonetic').value = '';
      document.getElementById('modalMeaning').value = '';
      document.getElementById('modalPartOfSpeech').value = '';
      document.getElementById('lookupStatus').style.display = 'none';

      // Hiển thị thông báo thành công
      showSaveSuccessToast(english);

      // Focus lại ô nhập từ mới
      document.getElementById('modalEnglishWord').focus();
    }
  } catch (err) {
    console.error(err);
    await showAlert('Lưu thất bại: ' + err.message, 'Lỗi');
  } finally {
    saveBtn.disabled = false;
  }
}

function showSaveSuccessToast(word) {
  showToast(`Đã lưu "${word}" thành công!`, 'success');
}

async function deleteWord(wordId) {
  if (!(await showConfirm('Xóa từ này?', 'Xác nhận xóa'))) return;
  const user = auth.currentUser;
  if (!user) return;
  try {
    await deleteDoc(doc(db, 'users', user.uid, 'vocabulary', wordId));
  } catch (err) {
    await showAlert('Xóa thất bại: ' + err.message, 'Lỗi');
  }
}

function loadSessions() {
  const user = auth.currentUser;
  if (!user) return;
  const q = query(collection(db, 'users', user.uid, 'sessions'), orderBy('createdAt', 'desc'));
  unsubscribers.push(onSnapshot(q, snapshot => {
    sessionsData = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
    const filterSelect = document.getElementById('wordFilterSession');
    if (filterSelect) {
      const requestedFilter = window.vocabSessionFilter;
      window.vocabSessionFilter = null;
      const requestedId = typeof requestedFilter === 'object' ? requestedFilter.id : requestedFilter;
      const requestedName = typeof requestedFilter === 'object' ? requestedFilter.name : requestedFilter;
      const current = requestedFilter
        ? sessionsData.find(s => s.id === requestedId || s.name === requestedName)?.id || filterSelect.value
        : filterSelect.value;
      filterSelect.innerHTML = '<option value="all">Tất cả buổi học</option>' +
        sessionsData.map(s => `<option value="${s.id}" ${current === s.id ? 'selected' : ''}>${escapeHtml(s.name)}</option>`).join('');
      filterSelect.value = sessionsData.some(s => s.id === current) ? current : 'all';
    }
    filterTable();
  }));
}

function getWordCategory(word = {}) {
  const s = word.stats || {};
  const wrong = s.wrongCount || 0;
  const correct = s.correctCount || 0;
  const total = s.totalAnswered || (wrong + correct);
  const acc = total > 0 ? (s.accuracy ?? Math.round((correct / total) * 100)) : 0;
  if (total === 0) return { key: 'new', total, acc, wrongRate: 0 };
  const wrongRate = wrong / total;
  if (s.mastered || (total >= 2 && acc >= 80)) return { key: 'mastered', total, acc, wrongRate };
  if (total >= 2 && wrongRate >= 0.3) return { key: 'weak', total, acc, wrongRate };
  return { key: 'learning', total, acc, wrongRate };
}

function updateVocabKpis() {
  let mastered = 0;
  let weak = 0;
  let fresh = 0;
  vocabularyData.forEach((w) => {
    const cat = getWordCategory(w);
    if (cat.key === 'mastered') mastered++;
    else if (cat.key === 'weak') weak++;
    else if (cat.key === 'new') fresh++;
  });
  const setText = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = String(val);
  };
  setText('kpiTotalWords', vocabularyData.length);
  setText('kpiMasteredWords', mastered);
  setText('kpiWeakWords', weak);
  setText('kpiNewWords', fresh);
}

function loadVocabulary() {
  const user = auth.currentUser;
  if (!user) return;

  const vocabQuery = query(
    collection(db, 'users', user.uid, 'vocabulary'),
    orderBy('englishNormalized', 'asc')
  );

  unsubscribers.push(onSnapshot(vocabQuery, (snapshot) => {
    vocabularyData = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
    updateVocabKpis();
    filterTable();
  }));
}

function filterTable() {
  const search = normalizeSearch(document.getElementById('wordSearchInput')?.value || '');
  const sessionId = document.getElementById('wordFilterSession')?.value || 'all';
  const posFilter = document.getElementById('wordFilterPos')?.value || 'all';
  const sortBy = document.getElementById('wordSortSelect')?.value || 'az';
  const sessionName = sessionsData.find(s => s.id === sessionId)?.name || '';

  const filtered = vocabularyData.filter(w => {
    const matchSession = sessionId === 'all' || w.sessionId === sessionId || (!w.sessionId && w.sessionName === sessionName);
    const matchPos = posFilter === 'all' || (w.partOfSpeech || 'other') === posFilter;
    const cat = getWordCategory(w);
    const matchStatus = activeStatusFilter === 'all' || cat.key === activeStatusFilter;
    const bag = normalizeSearch([
      getEnglish(w),
      w.meaning,
      w.phonetic,
      w.sessionName,
      PART_OF_SPEECH[w.partOfSpeech] || w.partOfSpeech
    ].join(' '));
    const matchSearch = !search || bag.includes(search);
    return matchSession && matchPos && matchStatus && matchSearch;
  });

  if (sortBy === 'recent') {
    filtered.sort((a, b) => {
      const ta = a.createdAt?.toMillis?.() || 0;
      const tb = b.createdAt?.toMillis?.() || 0;
      return tb - ta;
    });
  } else if (sortBy === 'weak') {
    filtered.sort((a, b) => {
      const ca = getWordCategory(a);
      const cb = getWordCategory(b);
      return cb.wrongRate - ca.wrongRate || cb.total - ca.total;
    });
  } else {
    filtered.sort((a, b) => getEnglish(a).localeCompare(getEnglish(b)));
  }

  const hasFilters = Boolean(search || sessionId !== 'all' || posFilter !== 'all' || activeStatusFilter !== 'all');
  const summaryEl = document.getElementById('vocabFilterSummary');
  if (summaryEl) {
    summaryEl.textContent = vocabularyData.length
      ? `Hiển thị ${filtered.length} / ${vocabularyData.length} từ vựng`
      : 'Chưa có từ vựng nào trong kho';
  }
  const clearBtn = document.getElementById('clearVocabFiltersBtn');
  if (clearBtn) {
    clearBtn.classList.toggle('d-none', !hasFilters);
    clearBtn.classList.toggle('d-inline-flex', hasFilters);
  }

  renderTable(filtered, sessionId === 'all');
}

function renderMasteryVisual(word) {
  const cat = getWordCategory(word);
  if (cat.total === 0) {
    return `<span class="status-pill is-new"><i data-lucide="sparkles" width="12" height="12"></i> Mới</span>`;
  }
  const toneClass = cat.acc >= 80 ? 'text-success' : cat.acc >= 60 ? 'text-warning' : 'text-danger';
  const barClass = cat.acc >= 80 ? '' : cat.acc >= 60 ? 'is-mid' : 'is-low';
  return `
    <div class="mastery-cell">
      <div class="mastery-cell-top">
        <span class="${toneClass}">${cat.acc}%</span>
        <span class="text-muted fw-normal" style="font-size:0.74rem;">${cat.total} lượt</span>
      </div>
      <div class="mini-bar ${barClass}" style="width:100%"><span style="width:${cat.acc}%"></span></div>
    </div>
  `;
}

function renderTable(data, showSessionTag = true) {
  const container = document.getElementById('wordTableContainer');
  if (!container) return;

  if (data.length === 0) {
    const isCompletelyEmpty = vocabularyData.length === 0;
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon"><i data-lucide="${isCompletelyEmpty ? 'book-open' : 'search-x'}"></i></div>
        <h3>${isCompletelyEmpty ? 'Chưa có từ vựng nào' : 'Không tìm thấy từ phù hợp'}</h3>
        <p>${isCompletelyEmpty ? 'Thêm từ đầu tiên — ứng dụng sẽ tự tra nghĩa, phiên âm và loại từ giúp bạn.' : 'Hãy thử đổi từ khóa tìm kiếm hoặc bấm "Xóa bộ lọc" ở trên.'}</p>
        ${isCompletelyEmpty ? `<button type="button" class="btn btn-primary d-inline-flex align-items-center gap-2" data-empty-add-word><i data-lucide="plus" width="18" height="18"></i> Thêm từ đầu tiên</button>` : ''}
      </div>
    `;
    if (window.lucide) lucide.createIcons({ root: container });
    return;
  }

  const desktopTableHtml = `
    <div class="vocab-table-view table-wrap">
      <table class="table table-hover align-middle mb-0" style="min-width:620px;">
        <thead class="table-light">
          <tr>
            <th class="small text-muted text-uppercase">Từ tiếng Anh</th>
            <th class="small text-muted text-uppercase">Loại từ</th>
            <th class="small text-muted text-uppercase">Nghĩa tiếng Việt</th>
            <th class="small text-muted text-uppercase">Độ thành thạo</th>
            <th class="small text-muted text-uppercase text-end">Thao tác</th>
          </tr>
        </thead>
        <tbody>
          ${data.map(word => {
            const english = getEnglish(word);
            const posLabel = PART_OF_SPEECH[word.partOfSpeech] || word.partOfSpeech || '';
            return `
              <tr>
                <td>
                  <div class="d-flex align-items-center gap-2">
                    <button type="button" class="btn btn-sm border-0 word-speak-btn speak-btn" data-id="${word.id}" title="Nghe phát âm" aria-label="Nghe phát âm ${escapeHtml(english)}" aria-pressed="false">
                      <i data-lucide="volume-2" width="16" height="16"></i>
                    </button>
                    <div>
                      <div class="fw-bold">${escapeHtml(english)}</div>
                      <div class="vocab-word-sub">
                        ${word.phonetic ? `<span class="text-muted small">${escapeHtml(word.phonetic)}</span>` : ''}
                        ${showSessionTag && word.sessionName ? `<span class="session-tag-mini">${escapeHtml(word.sessionName)}</span>` : ''}
                      </div>
                    </div>
                  </div>
                </td>
                <td>${posLabel ? `<span class="pos-chip">${escapeHtml(posLabel)}</span>` : '<span class="text-muted small">-</span>'}</td>
                <td>${escapeHtml(word.meaning || '')}</td>
                <td>${renderMasteryVisual(word)}</td>
                <td class="text-nowrap text-end">
                  <div class="vocab-actions">
                    <button type="button" class="btn btn-sm btn-outline-secondary border-0 word-edit-btn" data-id="${word.id}" title="Sửa" aria-label="Sửa ${escapeHtml(english)}"><i data-lucide="pencil" width="16" height="16"></i></button>
                    <button type="button" class="btn btn-sm btn-outline-danger border-0 word-delete-btn" data-id="${word.id}" title="Xóa" aria-label="Xóa ${escapeHtml(english)}"><i data-lucide="trash-2" width="16" height="16"></i></button>
                  </div>
                </td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    </div>
  `;

  const mobileCardsHtml = `
    <div class="vocab-cards">
      ${data.map(word => {
        const english = getEnglish(word);
        const posLabel = PART_OF_SPEECH[word.partOfSpeech] || word.partOfSpeech || '';
        return `
          <article class="vocab-card">
            <div class="vc-top">
              <div style="min-width:0; flex:1;">
                <div class="vc-en">${escapeHtml(english)}</div>
                ${word.phonetic ? `<div class="vc-phonetic">${escapeHtml(word.phonetic)}</div>` : ''}
              </div>
              <button type="button" class="btn btn-sm border-0 word-speak-btn speak-btn" data-id="${word.id}" title="Nghe phát âm" aria-label="Nghe phát âm ${escapeHtml(english)}" aria-pressed="false">
                <i data-lucide="volume-2" width="18" height="18"></i>
              </button>
            </div>
            <div class="vc-meaning">${escapeHtml(word.meaning || '')}</div>
            <div class="vc-meta mb-2">
              ${posLabel ? `<span class="pos-chip">${escapeHtml(posLabel)}</span>` : ''}
              ${showSessionTag && word.sessionName ? `<span class="session-tag-mini">${escapeHtml(word.sessionName)}</span>` : ''}
            </div>
            <div class="vc-footer">
              <div>${renderMasteryVisual(word)}</div>
              <div class="vocab-actions">
                <button type="button" class="btn btn-sm btn-outline-secondary border-0 word-edit-btn" data-id="${word.id}" title="Sửa" aria-label="Sửa ${escapeHtml(english)}"><i data-lucide="pencil" width="16" height="16"></i></button>
                <button type="button" class="btn btn-sm btn-outline-danger border-0 word-delete-btn" data-id="${word.id}" title="Xóa" aria-label="Xóa ${escapeHtml(english)}"><i data-lucide="trash-2" width="16" height="16"></i></button>
              </div>
            </div>
          </article>
        `;
      }).join('')}
    </div>
  `;

  container.innerHTML = desktopTableHtml + mobileCardsHtml;
  if (window.lucide) lucide.createIcons({ root: container });
}

// Giải phóng bộ nhớ khi rời trang (unmount)
export function unmount() {
  stopSpeaking();
  unsubscribers.forEach(u => u?.());
  unsubscribers = [];
  vocabularyData = [];
  sessionsData = [];
  editingWordId = null;
  activeStatusFilter = 'all';
  wordModalInstance?.dispose?.();
  wordModalInstance = null;
}
