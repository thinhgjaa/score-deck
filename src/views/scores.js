import { calcTotals, createScoreSession, nowIso, sortByUpdatedDesc } from '../data/models.js';
import { pageHeading } from '../lib/icons.js';
import { loadStore, memberNameMap, updateStore } from '../lib/storage.js';
import {
  escapeHtml,
  focusFirst,
  formatDateTime,
  on,
  showToast,
  wireScoreEnterNav,
} from '../lib/ui.js';

/** @type {number | null} */
let editingRoundIdx = null;

/** @type {string | null} */
let roundEditSessionId = null;

/** Inline rename in session editor */
let renamingTitle = false;

/** @type {{ title: string, memberIds: string[] }} */
const sessionDraft = { title: '', memberIds: [] };

function resetRoundEditState(sessionId) {
  if (roundEditSessionId !== sessionId) {
    editingRoundIdx = null;
    renamingTitle = false;
    roundEditSessionId = sessionId;
  }
}

/** Reset ephemeral UI after wipe / import */
export function resetScoresUiState() {
  editingRoundIdx = null;
  roundEditSessionId = null;
  renamingTitle = false;
  sessionDraft.title = '';
  sessionDraft.memberIds = [];
}

/**
 * Kept for history wipe/import — opens by navigating `#/scores/:id`.
 * @param {string | null} id
 * @param {{ navigate?: (hash: string) => void } | null} [ctx]
 */
export function setEditingScoreSession(id, ctx = null) {
  editingRoundIdx = null;
  renamingTitle = false;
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

  const inputCells = session.memberIds
    .map((id) => {
      const value = editRound ? (editRound.scores?.[id] ?? 0) : '';
      return `
      <label class="score-input">
        <span>${escapeHtml(nameOf(id))}</span>
        <input type="number" name="score-${id}" step="1" inputmode="numeric" placeholder="0" value="${value}" />
      </label>`;
    })
    .join('');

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
          ${renamingTitle ? '' : `<button type="button" class="btn btn-ghost btn-sm" id="rename-session">Đổi tên</button>`}
          <button type="button" class="btn btn-danger btn-sm" id="delete-session">Xóa phiên</button>
        </div>
      </div>
      ${titleBlock}
      <p class="muted small">${formatDateTime(session.createdAt)} · ${session.rounds.length} vòng</p>

      <div class="rank-strip" aria-label="Tổng điểm">${rankChips}</div>

      <div class="layout-split">
        <div class="layout-split__aside">
          <form id="round-form" class="stack-form score-entry ${isEditingRound ? 'score-entry--edit' : ''}">
            <h3 class="subhead">${isEditingRound ? `Sửa vòng ${editingRoundIdx + 1}` : 'Thêm vòng'}</h3>
            <p class="muted small tip">Enter để chuyển ô / lưu. Ô trống = 0. Không lưu nếu tất cả là 0.</p>
            <div class="score-inputs">${inputCells}</div>
            <p id="round-error" class="form-error" hidden></p>
            <div class="btn-row">
              <button type="submit" class="btn btn-primary ${isEditingRound ? '' : 'btn-block'}">
                ${isEditingRound ? 'Xác nhận sửa' : 'Thêm vòng &amp; lưu'}
              </button>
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
  if (roundForm && !renamingTitle) {
    wireScoreEnterNav(roundForm);
    queueMicrotask(() => focusFirst(roundForm, 'input[type="number"]'));
  }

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
    ctx.navigate('#/scores');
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
    ctx.onChange();
  });

  on(root, 'click', '[data-edit-round]', (_e, btn) => {
    const idx = Number(btn.getAttribute('data-edit-round'));
    if (idx !== lastRoundIdx) {
      showToast('Chỉ sửa được vòng vừa rồi.', 'err');
      return;
    }
    editingRoundIdx = idx;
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
    showToast('Đã xóa vòng.');
    ctx.onChange();
  });

  roundForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const form = /** @type {HTMLFormElement} */ (e.target);
    const fd = new FormData(form);
    /** @type {Record<string, number>} */
    const scores = {};
    const err = /** @type {HTMLElement | null} */ (root.querySelector('#round-error'));
    const fail = (msg) => {
      if (err) {
        err.hidden = false;
        err.textContent = msg;
      }
    };

    for (const id of session.memberIds) {
      const raw = String(fd.get(`score-${id}`) ?? '').trim();
      if (raw === '') {
        scores[id] = 0;
        continue;
      }
      const n = Number(raw);
      if (!Number.isFinite(n) || !Number.isInteger(n)) {
        return fail('Điểm phải là số nguyên hợp lệ.');
      }
      scores[id] = n;
    }

    if (session.memberIds.every((id) => scores[id] === 0)) {
      return fail('Không lưu vòng toàn 0 — nhập điểm ít nhất một người.');
    }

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
    showToast('Đã thêm vòng.');
    ctx.onChange();
  });
}
