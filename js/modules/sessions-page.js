// Module Trang Buổi học (Sessions Page)
import { auth, db, triggerStreakAction } from '../../firebase-config.js';
import { collection, query, orderBy, onSnapshot, addDoc, deleteDoc, doc, serverTimestamp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { showAlert, showConfirm } from '../core/ui-utils.js';
import { normalizeText, normalizeSearch, slugify, escapeHtml } from '../core/data-utils.js';

const SESSION_ACCENTS = ['#2563eb', '#059669', '#7c3aed', '#d97706', '#e11d48', '#0284c7'];

let unsubscribers = [];
let sessions = [];
let vocabulary = [];
let sessionModalInstance = null;

export async function render() {
  return `
    <div class="page-container animate-enter">
      <div class="page-head-row">
        <div class="page-head-text">
          <h1 class="page-title">Buổi học</h1>
          <p class="page-subtitle">Gom nhóm từ vựng theo chủ đề và theo dõi tiến độ thuộc từng buổi</p>
        </div>
        <div class="page-head-actions">
          <button type="button" class="btn btn-primary d-inline-flex align-items-center justify-content-center gap-2" id="createNewSessionBtn">
            <i data-lucide="plus" width="18" height="18"></i> Tạo buổi học mới
          </button>
        </div>
      </div>

      <div class="session-summary-strip">
        <div class="session-summary-pills">
          <span class="session-summary-pill">
            <i data-lucide="layers" width="16" height="16" class="text-primary"></i>
            <span id="sessionTotalCount">0 buổi học</span>
          </span>
          <span class="session-summary-pill">
            <i data-lucide="book-open" width="16" height="16" class="text-success"></i>
            <span id="sessionTotalWords">0 từ vựng</span>
          </span>
        </div>
        <div class="session-search-box">
          <span class="v-search-ico" aria-hidden="true"><i data-lucide="search" width="15" height="15"></i></span>
          <input id="sessionSearchInput" class="form-control" type="search" placeholder="Tìm nhanh buổi học..." aria-label="Tìm buổi học" />
        </div>
      </div>

      <div id="sessionsContainer" class="row g-3 stagger-fade">
        <div class="col-12">
          <div class="card">
            <div class="empty-state">
              <div class="empty-icon"><i data-lucide="layers"></i></div>
              <h3>Đang tải danh sách buổi học...</h3>
            </div>
          </div>
        </div>
      </div>

      <!-- Modal tạo buổi học (Bootstrap) -->
      <div id="sessionModal" class="modal fade" tabindex="-1" style="z-index:1055;">
        <div class="modal-dialog modal-dialog-centered modal-sm">
          <div class="modal-content border-0 shadow p-4" style="border-radius:var(--radius-lg);">
            <div class="d-flex align-items-center justify-content-between mb-3">
              <h2 class="fs-5 fw-bold m-0">Tạo buổi học mới</h2>
              <button type="button" class="btn-close" id="sessionModalCloseX" aria-label="Đóng"></button>
            </div>
            <div class="mb-0">
              <label class="form-label fw-semibold" for="sessionNameInput">Tên buổi học *</label>
              <input id="sessionNameInput" class="form-control" type="text" placeholder="Ví dụ: Buổi 1 - Giao tiếp" />
            </div>
            <div class="d-flex gap-2 justify-content-end mt-4">
              <button type="button" class="btn btn-outline-secondary" id="sessionModalCancelBtn">Hủy</button>
              <button type="button" class="btn btn-primary d-flex align-items-center gap-1" id="sessionModalSaveBtn"><i data-lucide="save" width="18" height="18"></i> Tạo</button>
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
    pageTitleEl.textContent = 'Buổi học';
  }

  sessionModalInstance = new bootstrap.Modal(document.getElementById('sessionModal'), { backdrop: true });

  const openNewModal = () => {
    const input = document.getElementById('sessionNameInput');
    if (input) input.value = '';
    sessionModalInstance?.show();
    setTimeout(() => input?.focus(), 300);
  };

  document.getElementById('createNewSessionBtn')?.addEventListener('click', openNewModal);
  document.getElementById('sessionModalCancelBtn')?.addEventListener('click', () => sessionModalInstance?.hide());
  document.getElementById('sessionModalCloseX')?.addEventListener('click', () => sessionModalInstance?.hide());
  document.getElementById('sessionModalSaveBtn')?.addEventListener('click', createSession);
  document.getElementById('sessionSearchInput')?.addEventListener('input', renderSessions);

  document.getElementById('sessionNameInput')?.addEventListener('keydown', e => {
    if (e.key === 'Enter') createSession();
  });

  document.getElementById('sessionsContainer')?.addEventListener('click', (e) => {
    if (e.target.closest('[data-empty-new-session]')) {
      openNewModal();
      return;
    }
    const delBtn = e.target.closest('.session-delete-btn');
    if (delBtn) {
      deleteSession(delBtn.dataset.id);
      return;
    }
    const studyBtn = e.target.closest('.session-study-btn');
    if (studyBtn) {
      window.practiceSessionFilter = { id: studyBtn.dataset.id, name: studyBtn.dataset.name };
      window.router?.navigateTo('practice');
      return;
    }
    const vocabBtn = e.target.closest('.session-vocab-btn');
    if (vocabBtn) {
      window.vocabSessionFilter = { id: vocabBtn.dataset.id, name: vocabBtn.dataset.name };
      window.router?.navigateTo('vocabulary');
    }
  });

  loadSessions();
  loadVocabulary();

  if (window.pendingPageAction === 'new-session') {
    window.pendingPageAction = null;
    setTimeout(openNewModal, 250);
  }
}

async function createSession() {
  const user = auth.currentUser;
  if (!user) return;

  const name = document.getElementById('sessionNameInput').value.trim();
  if (!name) {
    await showAlert('Vui lòng nhập tên buổi học!', 'Lưu ý');
    return;
  }

  const saveBtn = document.getElementById('sessionModalSaveBtn');
  saveBtn.disabled = true;
  saveBtn.innerHTML = '<i data-lucide="loader" width="18" height="18"></i> Đang tạo...';
  if (window.lucide) lucide.createIcons({ root: saveBtn });

  try {
    await addDoc(collection(db, 'users', user.uid, 'sessions'), {
      name,
      nameLower: normalizeText(name),
      slug: slugify(name),
      createdAt: serverTimestamp(),
    });
    sessionModalInstance.hide();
    try {
      await triggerStreakAction(user.uid);
    } catch (err) {
      console.error('Lỗi khi kích hoạt streak:', err);
    }
  } catch (err) {
    await showAlert('Tạo thất bại: ' + err.message, 'Lỗi');
  } finally {
    saveBtn.disabled = false;
    saveBtn.innerHTML = '<i data-lucide="save" width="18" height="18"></i> Tạo';
    if (window.lucide) lucide.createIcons({ root: saveBtn });
  }
}

async function deleteSession(sessionId) {
  const session = sessions.find(s => s.id === sessionId);
  const count = getWordCount(session);
  if (count > 0) {
    await showAlert(`Buổi "${session?.name || ''}" đang có ${count} từ. Hãy xóa hoặc chuyển các từ trước.`, 'Không thể xóa');
    return;
  }
  if (!(await showConfirm('Bạn có chắc muốn xóa buổi học này không?', 'Xác nhận xóa'))) return;
  const user = auth.currentUser;
  if (!user) return;
  try {
    await deleteDoc(doc(db, 'users', user.uid, 'sessions', sessionId));
  } catch (err) {
    await showAlert('Xóa thất bại: ' + err.message, 'Lỗi');
  }
}

function loadSessions() {
  const user = auth.currentUser;
  if (!user) return;

  const q = query(collection(db, 'users', user.uid, 'sessions'), orderBy('createdAt', 'desc'));
  unsubscribers.push(onSnapshot(q, snapshot => {
    sessions = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
    renderSessions();
  }));
}

function loadVocabulary() {
  const user = auth.currentUser;
  if (!user) return;

  const q = query(collection(db, 'users', user.uid, 'vocabulary'), orderBy('createdAt', 'desc'));
  unsubscribers.push(onSnapshot(q, snapshot => {
    vocabulary = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
    renderSessions();
  }));
}

function getSessionWords(session = {}) {
  return vocabulary.filter(word =>
    word.sessionId === session.id ||
    (!word.sessionId && word.sessionName === session.name)
  );
}

function getWordCount(session = {}) {
  return getSessionWords(session).length;
}

function renderSessions() {
  const container = document.getElementById('sessionsContainer');
  if (!container) return;

  const countEl = document.getElementById('sessionTotalCount');
  const wordsEl = document.getElementById('sessionTotalWords');
  if (countEl) countEl.textContent = `${sessions.length} buổi học`;
  if (wordsEl) wordsEl.textContent = `${vocabulary.length} từ vựng`;

  const keyword = normalizeSearch(document.getElementById('sessionSearchInput')?.value || '');
  const list = keyword
    ? sessions.filter(s => normalizeSearch(s.name).includes(keyword))
    : sessions;

  if (sessions.length === 0) {
    container.innerHTML = `
      <div class="col-12">
        <div class="card">
          <div class="empty-state">
            <div class="empty-icon"><i data-lucide="layers"></i></div>
            <h3>Chưa có buổi học nào</h3>
            <p>Gom 10–20 từ cùng chủ đề vào một buổi học sẽ giúp bạn ghi nhớ và ôn tập hiệu quả hơn.</p>
            <button type="button" class="btn btn-primary d-inline-flex align-items-center gap-2" data-empty-new-session>
              <i data-lucide="plus" width="18" height="18"></i> Tạo buổi học đầu tiên
            </button>
          </div>
        </div>
      </div>
    `;
    if (window.lucide) lucide.createIcons({ root: container });
    return;
  }

  if (list.length === 0) {
    container.innerHTML = `
      <div class="col-12">
        <div class="card">
          <div class="empty-state">
            <div class="empty-icon"><i data-lucide="search-x"></i></div>
            <h3>Không tìm thấy buổi học phù hợp</h3>
            <p class="mb-0">Hãy thử tìm với từ khóa khác nhé.</p>
          </div>
        </div>
      </div>
    `;
    if (window.lucide) lucide.createIcons({ root: container });
    return;
  }

  container.innerHTML = list.map((session, idx) => {
    const words = getSessionWords(session);
    const total = words.length;
    const mastered = words.filter(w => {
      const s = w.stats || {};
      const answered = s.totalAnswered || ((s.correctCount || 0) + (s.wrongCount || 0));
      return s.mastered || (answered >= 2 && (s.accuracy || 0) >= 80);
    }).length;
    const weak = words.filter(w => {
      const s = w.stats || {};
      const wrong = s.wrongCount || 0;
      const answered = s.totalAnswered || (wrong + (s.correctCount || 0));
      return answered >= 2 && (wrong / answered) >= 0.3;
    }).length;
    const pct = total > 0 ? Math.round((mastered / total) * 100) : 0;
    const accent = SESSION_ACCENTS[idx % SESSION_ACCENTS.length];

    return `
      <div class="col-sm-6 col-lg-4">
        <article class="session-card-pro" style="--session-accent:${accent};">
          <div class="session-card-head">
            <h3 class="session-card-title">${escapeHtml(session.name)}</h3>
            <button type="button" class="btn btn-sm btn-outline-danger border-0 session-delete-btn p-1" data-id="${session.id}" title="Xóa buổi học" aria-label="Xóa ${escapeHtml(session.name)}">
              <i data-lucide="trash-2" width="16" height="16"></i>
            </button>
          </div>

          <div class="session-card-metrics">
            <div class="session-word-total">${total}<small>từ</small></div>
            ${weak > 0
              ? `<span class="status-pill is-weak"><i data-lucide="alert-circle" width="12" height="12"></i> ${weak} hay sai</span>`
              : total > 0 && pct === 100
                ? `<span class="status-pill is-good"><i data-lucide="check-circle-2" width="12" height="12"></i> Đã thuộc hết</span>`
                : ''}
          </div>

          <div class="session-progress-box">
            <div class="session-progress-meta">
              <span>Tiến độ thuộc từ</span>
              <span>${mastered}/${total} (${pct}%)</span>
            </div>
            <div class="session-progress-track">
              <div class="session-progress-fill" style="width:${pct}%"></div>
            </div>
          </div>

          <div class="session-card-actions">
            <button type="button" class="btn btn-primary btn-sm flex-fill session-study-btn d-flex align-items-center justify-content-center gap-1" data-id="${session.id}" data-name="${escapeHtml(session.name)}" ${total === 0 ? 'disabled' : ''}>
              <i data-lucide="play" width="15" height="15"></i> Luyện tập
            </button>
            <button type="button" class="btn btn-outline-secondary btn-sm flex-fill session-vocab-btn d-flex align-items-center justify-content-center gap-1" data-id="${session.id}" data-name="${escapeHtml(session.name)}">
              <i data-lucide="book-open" width="15" height="15"></i> Xem từ
            </button>
          </div>
        </article>
      </div>
    `;
  }).join('');

  if (window.lucide) lucide.createIcons({ root: container });
}

// Giải phóng bộ nhớ khi rời trang (unmount)
export function unmount() {
  unsubscribers.forEach(u => u?.());
  unsubscribers = [];
  sessions = [];
  vocabulary = [];
  sessionModalInstance?.dispose?.();
  sessionModalInstance = null;
}
