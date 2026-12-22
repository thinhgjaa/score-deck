import { calcTotals, createScoreSession, nowIso, sortByUpdatedDesc } from '../data/models.js';
import { pageHeading } from '../lib/icons.js';
import { loadStore, memberNameMap, updateStore } from '../lib/storage.js';
import {
  copyText,
  escapeHtml,
  focusFirst,
  formatDateTime,
  on,
  onResetUi,
  showToast,
  wireScoreEnterNav,
} from '../lib/ui.js';

/** @type {Promise<typeof import('../lib/charts.js')> | null} */
let chartsModPromise = null;
function loadCharts() {
  if (!chartsModPromise) chartsModPromise = import('../lib/charts.js');
  return chartsModPromise;
}

/** @type {number | null} */
let editingRoundIdx = null;

/** @type {string | null} */
let roundEditSessionId = null;

/** Inline rename in session editor */
let renamingTitle = false;

/** @type {'all' | 'step'} */
let entryMode = 'all';

/** @type {'total' | 'round'} Chế độ biểu đồ trong phiên */
let chartMode = 'total';

/** Index người đang nhập khi mode = step */
let stepIndex = 0;

/** Draft điểm theo từng người khi nhập lần lượt */
/** @type {Record<string, string>} */
let stepDraft = {};

/** @type {{ title: string, memberIds: string[] }} */
const sessionDraft = { title: '', memberIds: [] };

function resetStepDraft(memberIds, seedScores = null) {
  stepIndex = 0;
  stepDraft = {};
  for (const id of memberIds) {
    if (seedScores && typeof seedScores[id] === 'number') {
      stepDraft[id] = String(seedScores[id]);
    } else {
      stepDraft[id] = '';
    }
  }
}

function resetRoundEditState(sessionId) {
  if (roundEditSessionId !== sessionId) {
    editingRoundIdx = null;
    renamingTitle = false;
    stepIndex = 0;
    stepDraft = {};
    roundEditSessionId = sessionId;
  }
}

/** Reset ephemeral UI after wipe / import */
export function resetScoresUiState() {
  editingRoundIdx = null;
  roundEditSessionId = null;
  renamingTitle = false;
  entryMode = 'all';
  chartMode = 'total';
  stepIndex = 0;
  stepDraft = {};
  sessionDraft.title = '';
  sessionDraft.memberIds = [];
}

onResetUi(resetScoresUiState);

/**
 * Kept for history wipe/import — opens by navigating `#/scores/:id`.
 * @param {string | null} id
 * @param {{ navigate?: (hash: string) => void } | null} [ctx]
 */
export function setEditingScoreSession(id, ctx = null) {
  editingRoundIdx = null;
  renamingTitle = false;
  stepIndex = 0;
  stepDraft = {};
  if (ctx?.navigate) {
    ctx.navigate(id ? `#/scores/${id}` : '#/scores');
  }
}

/**
 * @param {HTMLElement} root
 * @param {{ onChange: () => void, navigate: (hash: string) => void }} ctx
 * @param {string | null} [sessionId]
 */
export function renderScores(root, ctx, sessionId = null) {
  const store = loadStore();
  const editingId =
    sessionId && store.scoreSessions.some((s) => s.id === sessionId) ? sessionId : null;

  if (sessionId && !editingId) {
    ctx.navigate('#/scores');
    return;
  }

  resetRoundEditState(editingId);
  const session = editingId ? store.scoreSessions.find((s) => s.id === editingId) : null;
  if (session) renderEditor(root, store, session, ctx);
  else renderList(root, store, ctx);
}

/**
 * @param {HTMLElement} root
 * @param {ReturnType<typeof loadStore>} store
 * @param {{ onChange: () => void, navigate: (hash: string) => void }} ctx
 */
function renderList(root, store, ctx) {
  const names = memberNameMap(store.members);
  const recent = sortByUpdatedDesc(store.scoreSessions);

  root.innerHTML = `
    <section class="panel">
      ${pageHeading('scores', 'Điểm bài')}
      <p class="muted">Tạo phiên chơi, nhập điểm từng vòng.</p>
      <div class="layout-split">
        <div class="layout-split__aside">
          ${
            store.members.length < 2
              ? `<p class="callout">Cần ít nhất 2 thành viên. <a class="inline-link" href="#/members">Thêm thành viên</a></p>`
              : `
          <form id="new-session" class="stack-form">
            <label>
              Tiêu đề (tuỳ chọn)
              <input name="title" type="text" placeholder="VD: Tối thứ 6" maxlength="60" value="${escapeHtml(sessionDraft.title)}" />
            </label>
            <fieldset>
              <legend>Chọn người chơi (≥ 2)</legend>
              <div class="check-grid">
                ${store.members
                  .map((m) => {
                    const checked = sessionDraft.memberIds.includes(m.id) ? 'checked' : '';
                    return `
                  <label class="check">
                    <input type="checkbox" name="member" value="${m.id}" ${checked} />
                    <span>${escapeHtml(m.name)}</span>
                  </label>`;
                  })
                  .join('')}
              </div>
            </fieldset>
            <p id="score-error" class="form-error" hidden></p>
            <button type="submit" class="btn btn-primary btn-block">Tạo phiên</button>
          </form>`
          }
        </div>
        <div class="layout-split__main">
          <h3 class="subhead">Phiên gần đây</h3>
          <ul class="list" id="session-list">
            ${
              recent.length === 0
                ? `<li class="empty">Chưa có phiên nào. <a class="inline-link" href="#/members">Thêm thành viên</a> rồi tạo phiên bên trái.</li>`
                : recent
                    .map((s) => {
                      const playerNames = s.memberIds.map((id) => names.get(id) || '?').join(', ');
                      const title = s.title || 'Phiên không tên';
                      const lead = [...s.memberIds]
                        .map((id) => ({ id, t: s.totals?.[id] ?? 0 }))
                        .sort((a, b) => b.t - a.t)[0];
                      const leadTxt = lead
                        ? ` · dẫn: ${names.get(lead.id) || '?'}: ${lead.t}`
                        : '';
                      return `
                  <li class="list-item">
                    <div>
                      <div class="list-item__name">${escapeHtml(title)}</div>
                      <div class="muted small">${formatDateTime(s.updatedAt)} · ${escapeHtml(playerNames)}${escapeHtml(leadTxt)}</div>
                    </div>
                    <button type="button" class="btn btn-ghost" data-open="${s.id}">Mở</button>
                  </li>`;
                    })
                    .join('')
            }
          </ul>
        </div>
      </div>
    </section>
  `;

  const form = /** @type {HTMLFormElement | null} */ (root.querySelector('#new-session'));

  form?.addEventListener('input', (e) => {
    const t = /** @type {HTMLElement} */ (e.target);
    if (t instanceof HTMLInputElement && t.name === 'title') {
      sessionDraft.title = t.value;
    }
  });

  form?.addEventListener('change', (e) => {
    const t = /** @type {HTMLElement} */ (e.target);
    if (t instanceof HTMLInputElement && (t.name === 'member' || t.type === 'checkbox')) {
      const fd = new FormData(/** @type {HTMLFormElement} */ (form));
      sessionDraft.memberIds = fd.getAll('member').map(String);
      // Không re-render — giữ focus / trạng thái checkbox trên mobile
    }
  });

  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(/** @type {HTMLFormElement} */ (form));
    sessionDraft.title = String(fd.get('title') || '');
    sessionDraft.memberIds = fd.getAll('member').map(String);
    const err = /** @type {HTMLElement | null} */ (root.querySelector('#score-error'));
    if (sessionDraft.memberIds.length < 2) {
      if (err) {
        err.hidden = false;
        err.textContent = 'Chọn ít nhất 2 thành viên.';
      }
      return;
    }
    const session = createScoreSession({
      title: sessionDraft.title,
      memberIds: sessionDraft.memberIds,
      rounds: [],
    });
    const { ok } = updateStore((s) => {
      s.scoreSessions.push(session);
    });
    if (!ok) return;
    sessionDraft.title = '';
    sessionDraft.memberIds = [];
    showToast('Đã tạo phiên.');
    ctx.navigate(`#/scores/${session.id}`);
  });

  on(root, 'click', '[data-open]', (_e, btn) => {
    const id = btn.getAttribute('data-open');
    if (!id) return;
    editingRoundIdx = null;
    renamingTitle = false;
    ctx.navigate(`#/scores/${id}`);
  });
}

/**
 * @param {HTMLElement} root
 * @param {ReturnType<typeof loadStore>} store
 * @param {typeof store.scoreSessions[0]} session
 * @param {{ onChange: () => void, navigate: (hash: string) => void }} ctx
 */
function renderEditor(root, store, session, ctx) {
  const names = memberNameMap(store.members);
  const nameOf = (id) => names.get(id) || '?';
  const lastRoundIdx = session.rounds.length > 0 ? session.rounds.length - 1 : -1;
  const isEditingRound =
    editingRoundIdx !== null &&
    editingRoundIdx >= 0 &&
    editingRoundIdx < session.rounds.length;
  const editRound = isEditingRound ? session.rounds[editingRoundIdx] : null;

  const ranked = [...session.memberIds]
    .map((id) => ({ id, total: session.totals?.[id] ?? 0 }))
    .sort((a, b) => b.total - a.total);

  const rankChips = ranked
    .map(
      (r, i) => `
      <div class="rank-chip ${i === 0 ? 'is-lead' : ''}">
        <span class="rank-chip__name">${escapeHtml(nameOf(r.id))}</span>
        <span class="rank-chip__score">${r.total}</span>
      </div>`
    )
    .join('');

  const headerCols = session.memberIds
    .map((id) => `<th>${escapeHtml(nameOf(id))}</th>`)
    .join('');

  const roundRows = [...session.rounds]
    .map((round, idx) => ({ round, idx }))
    .reverse()
    .map(({ round, idx }) => {
      const cells = session.memberIds
        .map((id) => {
          const v = round.scores?.[id] ?? 0;
          const cls = v > 0 ? 'score-pos' : v < 0 ? 'score-neg' : '';
          return `<td class="${cls}">${v}</td>`;
        })
        .join('');
      const isLast = idx === lastRoundIdx;
      const isActiveEdit = isEditingRound && editingRoundIdx === idx;
      return `
        <tr class="${isActiveEdit ? 'is-editing-round' : ''}">
          <td class="round-label">V${idx + 1}${isLast ? ' · mới' : ''}</td>
          ${cells}
          <td class="round-actions">
            ${
              isLast
                ? `<button type="button" class="btn btn-ghost btn-sm" data-edit-round="${idx}">${isActiveEdit ? 'Đang sửa' : 'Sửa'}</button>`
                : ''
            }
            <button type="button" class="btn btn-danger btn-sm" data-del-round="${idx}">Xóa</button>
          </td>
        </tr>`;
    })
    .join('');

  const totalCells = session.memberIds
    .map((id) => {
      const v = session.totals?.[id] ?? 0;
      const cls = v > 0 ? 'score-pos' : v < 0 ? 'score-neg' : '';
      return `<td class="${cls}">${v}</td>`;
    })
    .join('');

  // Seed step draft when entering editor / starting edit if empty
  if (Object.keys(stepDraft).length === 0 || !session.memberIds.every((id) => id in stepDraft)) {
    resetStepDraft(session.memberIds, editRound?.scores || null);
  }
  if (stepIndex >= session.memberIds.length) stepIndex = session.memberIds.length - 1;
  if (stepIndex < 0) stepIndex = 0;

  const inputCells = session.memberIds
    .map((id) => {
      const value = editRound
        ? (editRound.scores?.[id] ?? 0)
        : stepDraft[id] !== undefined && stepDraft[id] !== ''
          ? stepDraft[id]
          : '';
      return `
      <label class="score-input">
        <span>${escapeHtml(nameOf(id))}</span>
        <input type="number" name="score-${id}" step="1" inputmode="numeric" placeholder="0" value="${escapeHtml(String(value))}" />
      </label>`;
    })
    .join('');

  const stepMemberId = session.memberIds[stepIndex];
  const stepValue =
    stepDraft[stepMemberId] !== undefined && stepDraft[stepMemberId] !== ''
      ? stepDraft[stepMemberId]
      : editRound
        ? String(editRound.scores?.[stepMemberId] ?? '')
        : '';
  const isLastStep = stepIndex === session.memberIds.length - 1;
  const stepDots = session.memberIds
    .map((id, i) => {
      const filled = stepDraft[id] !== undefined && stepDraft[id] !== '';
      return `<span class="step-dot ${i === stepIndex ? 'is-current' : ''} ${filled ? 'is-filled' : ''}" title="${escapeHtml(nameOf(id))}"></span>`;
    })
    .join('');
  const stepPreview = session.memberIds
    .map((id, i) => {
      const raw = stepDraft[id];
      const shown = raw !== undefined && raw !== '' ? raw : '·';
      return `<span class="step-preview__item ${i === stepIndex ? 'is-current' : ''}">${escapeHtml(nameOf(id))}: <strong>${escapeHtml(String(shown))}</strong></span>`;
    })
    .join('');

  const allModeBody = `
            <p class="muted small tip">Enter để chuyển ô / lưu. Ô trống = 0. Không lưu nếu tất cả là 0.</p>
            <div class="score-inputs">${inputCells}</div>`;

  const stepModeBody = `
            <p class="muted small tip">Nhập lần lượt từng người · ${stepIndex + 1}/${session.memberIds.length}</p>
            <div class="step-dots" aria-hidden="true">${stepDots}</div>
            <div class="step-card">
              <div class="step-card__name">${escapeHtml(nameOf(stepMemberId))}</div>
              <label class="step-card__input">
                <span class="sr-only">Điểm ${escapeHtml(nameOf(stepMemberId))}</span>
                <input type="number" name="score-step" step="1" inputmode="numeric" placeholder="0" value="${escapeHtml(String(stepValue))}" />
              </label>
            </div>
            <div class="step-preview muted small">${stepPreview}</div>`;

  const titleBlock = renamingTitle
    ? `
      <form id="rename-form" class="row-form session-rename">
        <label class="grow">
          <span class="sr-only">Tên phiên</span>
          <input name="title" type="text" maxlength="60" placeholder="Phiên không tên" value="${escapeHtml(session.title || '')}" />
        </label>
        <button type="submit" class="btn btn-primary btn-sm">Lưu</button>
        <button type="button" class="btn btn-ghost btn-sm" id="cancel-rename">Huỷ</button>
      </form>`
    : pageHeading('session', escapeHtml(session.title || 'Phiên không tên'));

  root.innerHTML = `
    <section class="panel">
      <div class="panel-header panel-header--row">
        <button type="button" class="btn btn-ghost" id="back-sessions">← Danh sách</button>
        <div class="btn-row">
          <button type="button" class="btn btn-ghost btn-sm" id="copy-score-summary">Copy tổng kết</button>
          ${renamingTitle ? '' : `<button type="button" class="btn btn-ghost btn-sm" id="rename-session">Đổi tên</button>`}
          <button type="button" class="btn btn-danger btn-sm" id="delete-session">Xóa phiên</button>
        </div>
      </div>
      ${titleBlock}
      <p class="muted small">${formatDateTime(session.createdAt)} · ${session.rounds.length} vòng</p>

      <div class="rank-strip" aria-label="Tổng điểm">${rankChips}</div>

      <details class="chart-card" ${session.rounds.length ? 'open' : ''}>
        <summary>Biểu đồ xu hướng trong phiên</summary>
        <div class="tabs chart-mode-tabs" role="tablist" aria-label="Kiểu biểu đồ">
          <button type="button" class="tab ${chartMode === 'total' ? 'is-active' : ''}" role="tab" aria-selected="${chartMode === 'total'}" data-chart-mode="total">Điểm tổng</button>
          <button type="button" class="tab ${chartMode === 'round' ? 'is-active' : ''}" role="tab" aria-selected="${chartMode === 'round'}" data-chart-mode="round">Từng vòng</button>
        </div>
        <canvas id="session-score-chart" width="640" height="240" aria-label="Biểu đồ điểm tổng qua các vòng"></canvas>
      </details>

      <div class="layout-split">
        <div class="layout-split__aside">
          <form id="round-form" class="stack-form score-entry ${isEditingRound ? 'score-entry--edit' : ''}">
            <h3 class="subhead">${isEditingRound ? `Sửa vòng ${editingRoundIdx + 1}` : 'Thêm vòng'}</h3>
            <div class="tabs entry-mode-tabs" role="tablist" aria-label="Cách nhập điểm">
              <button type="button" class="tab ${entryMode === 'all' ? 'is-active' : ''}" role="tab" aria-selected="${entryMode === 'all'}" data-entry-mode="all">Tất cả</button>
              <button type="button" class="tab ${entryMode === 'step' ? 'is-active' : ''}" role="tab" aria-selected="${entryMode === 'step'}" data-entry-mode="step">Từng người</button>
            </div>
            ${entryMode === 'step' ? stepModeBody : allModeBody}
            <p id="round-error" class="form-error" hidden></p>
            <div class="btn-row">
              ${
                entryMode === 'step' && stepIndex > 0
                  ? `<button type="button" class="btn btn-ghost" id="step-prev">← Người trước</button>`
                  : ''
              }
              ${
                entryMode === 'step' && !isLastStep
                  ? `<button type="button" class="btn btn-primary ${stepIndex === 0 ? 'btn-block' : ''}" id="step-next">Tiếp →</button>`
                  : `<button type="submit" class="btn btn-primary ${isEditingRound || entryMode === 'all' || stepIndex === 0 ? (isEditingRound ? '' : 'btn-block') : ''}">
                ${isEditingRound ? 'Xác nhận sửa' : 'Thêm vòng &amp; lưu'}
              </button>`
              }
              ${
                isEditingRound
                  ? `<button type="button" class="btn btn-ghost" id="cancel-edit-round">Huỷ</button>`
                  : ''
              }
            </div>
          </form>
        </div>
        <div class="layout-split__main">
          <div class="table-wrap">
            <table class="score-table">
              <thead>
                <tr>
                  <th></th>
                  ${headerCols}
                  <th></th>
                </tr>
              </thead>
              <tbody>
                ${
                  roundRows ||
                  `<tr><td colspan="${session.memberIds.length + 2}" class="empty">Chưa có vòng nào.</td></tr>`
                }
              </tbody>
              ${
                session.rounds.length
                  ? `<tfoot>
                      <tr class="score-totals">
                        <th scope="row">Tổng</th>
                        ${totalCells}
                        <td></td>
                      </tr>
                    </tfoot>`
                  : ''
              }
            </table>
          </div>
        </div>
      </div>
    </section>
  `;

  const roundForm = /** @type {HTMLFormElement | null} */ (root.querySelector('#round-form'));
  const errEl = /** @type {HTMLElement | null} */ (root.querySelector('#round-error'));
  const fail = (msg) => {
    if (errEl) {
      errEl.hidden = false;
      errEl.textContent = msg;
    }
  };

  const canvas = /** @type {HTMLCanvasElement | null} */ (root.querySelector('#session-score-chart'));
  if (canvas) {
    const details = canvas.closest('details');
    const redrawChart = async () => {
      const { drawSessionScoreChart } = await loadCharts();
      if (canvas.isConnected) drawSessionScoreChart(canvas, session, store, chartMode);
    };
    if (details?.open) redrawChart();
    // Canvas can't be measured while <details> is closed — redraw when opened.
    details?.addEventListener('toggle', () => {
      if (details.open) redrawChart();
    });
    // Switch total/per-round in place — no full re-render, keeps form state.
    on(root, 'click', '[data-chart-mode]', (_e, btn) => {
      const mode = btn.getAttribute('data-chart-mode');
      if (mode !== 'total' && mode !== 'round') return;
      chartMode = mode;
      root.querySelectorAll('[data-chart-mode]').forEach((b) => {
        const active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', String(active));
      });
      redrawChart();
    });
  }

  /** @param {string} raw */
  function parseScoreRaw(raw) {
    const t = String(raw ?? '').trim();
    if (t === '') return { ok: true, value: 0, empty: true };
    const n = Number(t);
    if (!Number.isFinite(n) || !Number.isInteger(n)) return { ok: false, value: 0, empty: false };
    return { ok: true, value: n, empty: false };
  }

  /** Read current visible field into stepDraft */
  function captureStepCurrent() {
    if (!roundForm || entryMode !== 'step') return true;
    const input = /** @type {HTMLInputElement | null} */ (roundForm.querySelector('input[name="score-step"]'));
    const raw = input?.value ?? '';
    const parsed = parseScoreRaw(raw);
    if (!parsed.ok) {
      fail('Điểm phải là số nguyên hợp lệ.');
      return false;
    }
    stepDraft[stepMemberId] = parsed.empty ? '' : String(parsed.value);
    return true;
  }

  /** @returns {Record<string, number> | null} */
  function collectScoresFromForm() {
    if (!roundForm) return null;
    /** @type {Record<string, number>} */
    const scores = {};

    if (entryMode === 'step') {
      if (!captureStepCurrent()) return null;
      for (const id of session.memberIds) {
        const parsed = parseScoreRaw(stepDraft[id] ?? '');
        if (!parsed.ok) {
          fail('Điểm phải là số nguyên hợp lệ.');
          return null;
        }
        scores[id] = parsed.value;
      }
    } else {
      const fd = new FormData(roundForm);
      for (const id of session.memberIds) {
        const parsed = parseScoreRaw(String(fd.get(`score-${id}`) ?? ''));
        if (!parsed.ok) {
          fail('Điểm phải là số nguyên hợp lệ.');
          return null;
        }
        scores[id] = parsed.value;
        stepDraft[id] = parsed.empty ? '' : String(parsed.value);
      }
    }

    if (session.memberIds.every((id) => scores[id] === 0)) {
      fail('Không lưu vòng toàn 0 — nhập điểm ít nhất một người.');
      return null;
    }
    return scores;
  }

  /**
   * @param {Record<string, number>} scores
   */
  function saveScores(scores) {
    if (isEditingRound && editingRoundIdx !== null) {
      const roundNo = editingRoundIdx + 1;
      if (!confirm(`Xác nhận sửa điểm vòng ${roundNo}?`)) return;
      const { ok } = updateStore((s) => {
        const target = s.scoreSessions.find((x) => x.id === session.id);
        if (!target || !target.rounds[editingRoundIdx]) return;
        target.rounds[editingRoundIdx] = { scores };
        target.totals = calcTotals(target.rounds, target.memberIds);
        target.updatedAt = nowIso();
      });
      if (!ok) return;
      editingRoundIdx = null;
      resetStepDraft(session.memberIds);
      showToast(`Đã sửa vòng ${roundNo}.`);
      ctx.onChange();
      return;
    }

    const { ok } = updateStore((s) => {
      const target = s.scoreSessions.find((x) => x.id === session.id);
      if (!target) return;
      target.rounds.push({ scores });
      target.totals = calcTotals(target.rounds, target.memberIds);
      target.updatedAt = nowIso();
    });
    if (!ok) return;
    resetStepDraft(session.memberIds);
    showToast('Đã thêm vòng.');
    ctx.onChange();
  }

  if (roundForm && !renamingTitle) {
    if (entryMode === 'all') {
      wireScoreEnterNav(roundForm);
      queueMicrotask(() => focusFirst(roundForm, 'input[type="number"]'));
    } else {
      const stepInput = /** @type {HTMLInputElement | null} */ (
        roundForm.querySelector('input[name="score-step"]')
      );
      queueMicrotask(() => {
        stepInput?.focus();
        stepInput?.select();
      });
      stepInput?.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        if (isLastStep) {
          roundForm.requestSubmit();
          return;
        }
        if (!captureStepCurrent()) return;
        stepIndex += 1;
        ctx.onChange();
      });
    }
  }

  on(root, 'click', '[data-entry-mode]', (_e, btn) => {
    const mode = btn.getAttribute('data-entry-mode');
    if (mode !== 'all' && mode !== 'step') return;
    if (entryMode === 'step') captureStepCurrent();
    else if (roundForm) {
      // sync all → step draft
      const fd = new FormData(roundForm);
      for (const id of session.memberIds) {
        stepDraft[id] = String(fd.get(`score-${id}`) ?? '').trim();
      }
    }
    entryMode = mode;
    if (mode === 'step') stepIndex = 0;
    ctx.onChange();
  });

  root.querySelector('#step-next')?.addEventListener('click', () => {
    if (!captureStepCurrent()) return;
    if (stepIndex < session.memberIds.length - 1) {
      stepIndex += 1;
      ctx.onChange();
    }
  });

  root.querySelector('#step-prev')?.addEventListener('click', () => {
    if (!captureStepCurrent()) return;
    if (stepIndex > 0) {
      stepIndex -= 1;
      ctx.onChange();
    }
  });

  if (renamingTitle) {
    queueMicrotask(() => focusFirst(root, '#rename-form input[name="title"]'));
    root.querySelector('#rename-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(/** @type {HTMLFormElement} */ (e.target));
      const title = String(fd.get('title') || '').trim();
      const { ok } = updateStore((s) => {
        const target = s.scoreSessions.find((x) => x.id === session.id);
        if (!target) return;
        target.title = title;
        target.updatedAt = nowIso();
      });
      if (!ok) return;
      renamingTitle = false;
      showToast(title ? 'Đã đổi tên phiên.' : 'Đã bỏ tên phiên.');
      ctx.onChange();
    });
    root.querySelector('#cancel-rename')?.addEventListener('click', () => {
      renamingTitle = false;
      ctx.onChange();
    });
  }

  root.querySelector('#back-sessions')?.addEventListener('click', () => {
    editingRoundIdx = null;
    renamingTitle = false;
    resetStepDraft(session.memberIds);
    ctx.navigate('#/scores');
  });

  root.querySelector('#copy-score-summary')?.addEventListener('click', async () => {
    const title = session.title || 'Phiên không tên';
    const lines = [
      `🃏 Điểm bài: ${title} (${session.rounds.length} vòng)`,
      ...ranked.map((r, i) => `${i + 1}. ${nameOf(r.id)}: ${r.total > 0 ? `+${r.total}` : r.total}`),
    ];
    const ok = await copyText(lines.join('\n'));
    showToast(ok ? 'Đã copy bảng điểm!' : 'Không copy được.', ok ? 'ok' : 'err');
  });

  root.querySelector('#rename-session')?.addEventListener('click', () => {
    renamingTitle = true;
    ctx.onChange();
  });

  root.querySelector('#delete-session')?.addEventListener('click', () => {
    const label = session.title || 'Phiên không tên';
    if (!confirm(`Xóa “${label}” và toàn bộ vòng điểm?`)) return;
    const { ok } = updateStore((s) => {
      s.scoreSessions = s.scoreSessions.filter((x) => x.id !== session.id);
    });
    if (!ok) return;
    editingRoundIdx = null;
    renamingTitle = false;
    showToast('Đã xóa phiên.');
    ctx.navigate('#/scores');
  });

  root.querySelector('#cancel-edit-round')?.addEventListener('click', () => {
    editingRoundIdx = null;
    resetStepDraft(session.memberIds);
    ctx.onChange();
  });

  on(root, 'click', '[data-edit-round]', (_e, btn) => {
    const idx = Number(btn.getAttribute('data-edit-round'));
    if (idx !== lastRoundIdx) {
      showToast('Chỉ sửa được vòng vừa rồi.', 'err');
      return;
    }
    editingRoundIdx = idx;
    const round = session.rounds[idx];
    resetStepDraft(session.memberIds, round?.scores || null);
    ctx.onChange();
  });

  on(root, 'click', '[data-del-round]', (_e, btn) => {
    const idx = Number(btn.getAttribute('data-del-round'));
    if (!confirm(`Xóa vòng ${idx + 1}?`)) return;
    const { ok } = updateStore((s) => {
      const target = s.scoreSessions.find((x) => x.id === session.id);
      if (!target) return;
      target.rounds.splice(idx, 1);
      target.totals = calcTotals(target.rounds, target.memberIds);
      target.updatedAt = nowIso();
    });
    if (!ok) return;
    if (editingRoundIdx === idx) editingRoundIdx = null;
    else if (editingRoundIdx !== null && editingRoundIdx > idx) editingRoundIdx -= 1;
    resetStepDraft(session.memberIds);
    showToast('Đã xóa vòng.');
    ctx.onChange();
  });

  roundForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const scores = collectScoresFromForm();
    if (!scores) return;
    saveScores(scores);
  });
}
