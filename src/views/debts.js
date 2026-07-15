import {
  createDebtNote,
  createDebtSession,
  debtTitle,
  nowIso,
  sortByUpdatedDesc,
  summarizeDebts,
} from '../data/models.js';
import { pageHeading } from '../lib/icons.js';
import { loadStore, memberNameMap, updateStore } from '../lib/storage.js';
import { formatVnd, parseAmount } from '../lib/money.js';
import {
  directionBadge,
  escapeHtml,
  formatDateTime,
  on,
  showToast,
  statusBadge,
} from '../lib/ui.js';

/** @type {string | null} */
let editingId = null;

/** @type {'open' | 'paid' | 'all'} */
let filter = 'open';

/** @type {{ title: string, memberIds: string[] }} */
const sessionDraft = { title: '', memberIds: [] };

/** Quick log draft — giữ người/hướng giữa các lần ghi liên tục */
/** @type {{ direction: 'owe'|'owed', member: string, amount: string, note: string }} */
const draft = { direction: 'owe', member: '', amount: '', note: '' };

/** Chip nhanh (VND): 2k–10k */
const QUICK_AMOUNTS = [2000, 3000, 4000, 5000, 10000];

/** Focus ô số tiền sau lần render tiếp theo */
let pendingAmountFocus = false;

/** Reset ephemeral UI after wipe / import */
export function resetDebtsUiState() {
  editingId = null;
  filter = 'open';
  draft.direction = 'owe';
  draft.member = '';
  draft.amount = '';
  draft.note = '';
  pendingAmountFocus = false;
  sessionDraft.title = '';
  sessionDraft.memberIds = [];
}

/**
 * Open a note for edit (history). Navigates to its session when ctx given.
 * @param {string | null} id
 * @param {{ navigate?: (hash: string) => void } | null} [ctx]
 */
export function setEditingDebt(id, ctx = null) {
  editingId = id;
  if (id) {
    const note = loadStore().debtNotes.find((d) => d.id === id);
    if (note) {
      draft.member = note.memberId;
      draft.direction = note.direction === 'owed' ? 'owed' : 'owe';
      draft.amount = String(note.amount);
      draft.note = note.note || '';
      if (ctx?.navigate && note.sessionId) {
        ctx.navigate(`#/debts/${note.sessionId}`);
        return;
      }
    }
  }
  if (ctx?.navigate && !id) ctx.navigate('#/debts');
}

/**
 * @param {ReturnType<typeof loadStore>['debtNotes']} debts
 * @param {string} memberId
 */
function openNetWith(memberId, debts) {
  let bal = 0;
  for (const d of debts) {
    if (d.status !== 'open' || d.memberId !== memberId) continue;
    bal += d.direction === 'owed' ? d.amount : -d.amount;
  }
  return bal;
}

/**
 * @param {HTMLElement} root
 * @param {{ onChange: () => void, navigate: (hash: string) => void }} ctx
 * @param {string | null} [sessionId]
 */
export function renderDebts(root, ctx, sessionId = null) {
  const store = loadStore();
  const sessions = store.debtSessions || [];
  const editingSessionId =
    sessionId && sessions.some((s) => s.id === sessionId) ? sessionId : null;

  if (sessionId && !editingSessionId) {
    // Legacy deep-link: /#/debts/:noteId
    const note = store.debtNotes.find((d) => d.id === sessionId);
    if (note?.sessionId && sessions.some((s) => s.id === note.sessionId)) {
      setEditingDebt(note.id);
      ctx.navigate(`#/debts/${note.sessionId}`);
      return;
    }
    ctx.navigate('#/debts');
    return;
  }

  const session = editingSessionId ? sessions.find((s) => s.id === editingSessionId) : null;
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
  const recent = sortByUpdatedDesc(store.debtSessions || []);

  /** @type {Map<string, typeof store.debtNotes>} Notes grouped once instead of filtering per session */
  const notesBySession = new Map();
  for (const d of store.debtNotes) {
    const list = notesBySession.get(d.sessionId);
    if (list) list.push(d);
    else notesBySession.set(d.sessionId, [d]);
  }

  root.innerHTML = `
    <section class="panel">
      ${pageHeading('debts', 'Nợ tiền')}
      <p class="muted">Tạo phiên chơi, chọn người rồi ghi nợ dần từng giao dịch.</p>
      <div class="layout-split">
        <div class="layout-split__aside">
          ${
            store.members.length < 1
              ? `<p class="callout">Cần ít nhất 1 thành viên. <a class="inline-link" href="#/members">Thêm thành viên</a></p>`
              : `
          <form id="new-debt-session" class="stack-form">
            <label>
              Tiêu đề (tuỳ chọn)
              <input name="title" type="text" placeholder="VD: Tối thứ 6" maxlength="60" value="${escapeHtml(sessionDraft.title)}" />
            </label>
            <fieldset>
              <legend>Chọn người trong phiên (≥ 1)</legend>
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
            <p id="debt-session-error" class="form-error" hidden></p>
            <button type="submit" class="btn btn-primary btn-block">Tạo phiên nợ</button>
          </form>`
          }
        </div>
        <div class="layout-split__main">
          <h3 class="subhead">Phiên gần đây</h3>
          <ul class="list">
            ${
              recent.length === 0
                ? `<li class="empty">Chưa có phiên nợ. Tạo phiên bên trái để bắt đầu ghi.</li>`
                : recent
                    .map((s) => {
                      const notes = notesBySession.get(s.id) || [];
                      const openN = notes.filter((d) => d.status === 'open').length;
                      const { myOwe, theyOwe } = summarizeDebts(notes, store.members);
                      const playerNames = s.memberIds.map((id) => names.get(id) || '?').join(', ');
                      return `
                  <li class="list-item list-item--stack">
                    <div>
                      <div class="list-item__name">${escapeHtml(s.title || 'Phiên không tên')}</div>
                      <div class="muted small">${formatDateTime(s.updatedAt)} · ${escapeHtml(playerNames)}</div>
                      <div class="muted small">${openN} còn nợ · tôi nợ ${formatVnd(myOwe)} · được nợ ${formatVnd(theyOwe)}</div>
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

  const form = /** @type {HTMLFormElement | null} */ (root.querySelector('#new-debt-session'));

  form?.addEventListener('input', (e) => {
    const t = /** @type {HTMLElement} */ (e.target);
    if (t instanceof HTMLInputElement && t.name === 'title') sessionDraft.title = t.value;
  });

  form?.addEventListener('change', (e) => {
    const t = /** @type {HTMLElement} */ (e.target);
    if (t instanceof HTMLInputElement && t.type === 'checkbox') {
      const fd = new FormData(/** @type {HTMLFormElement} */ (form));
      sessionDraft.memberIds = fd.getAll('member').map(String);
    }
  });

  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(/** @type {HTMLFormElement} */ (form));
    sessionDraft.title = String(fd.get('title') || '');
    sessionDraft.memberIds = fd.getAll('member').map(String);
    const err = /** @type {HTMLElement | null} */ (root.querySelector('#debt-session-error'));
    if (sessionDraft.memberIds.length < 1) {
      if (err) {
        err.hidden = false;
        err.textContent = 'Chọn ít nhất 1 thành viên.';
      }
      return;
    }
    const session = createDebtSession({
      title: sessionDraft.title,
      memberIds: sessionDraft.memberIds,
    });
    const { ok } = updateStore((s) => {
      if (!s.debtSessions) s.debtSessions = [];
      s.debtSessions.push(session);
    });
    if (!ok) return;
    sessionDraft.title = '';
    sessionDraft.memberIds = [];
    showToast('Đã tạo phiên nợ.');
    ctx.navigate(`#/debts/${session.id}`);
  });

  on(root, 'click', '[data-open]', (_e, btn) => {
    const id = btn.getAttribute('data-open');
    if (!id) return;
    editingId = null;
    draft.member = '';
    draft.amount = '';
    draft.note = '';
    ctx.navigate(`#/debts/${id}`);
  });
}

/**
 * @param {HTMLElement} root
 * @param {ReturnType<typeof loadStore>} store
 * @param {typeof store.debtSessions[0]} session
 * @param {{ onChange: () => void, navigate: (hash: string) => void }} ctx
 */
function renderEditor(root, store, session, ctx) {
  const names = memberNameMap(store.members);
  const nameOf = (id) => names.get(id) || '?';
  const sessionNotes = store.debtNotes.filter((d) => d.sessionId === session.id);
  const editing = editingId ? sessionNotes.find((d) => d.id === editingId) : null;
  if (editingId && !editing) editingId = null;

  const allDebts = sortByUpdatedDesc(sessionNotes);
  const debts = filter === 'all' ? allDebts : allDebts.filter((d) => d.status === filter);
  const openCount = allDebts.filter((d) => d.status === 'open').length;
  const paidCount = allDebts.filter((d) => d.status === 'paid').length;
  const { myOwe, theyOwe } = summarizeDebts(sessionNotes, store.members);

  const members = store.members
    .filter((m) => session.memberIds.includes(m.id))
    .sort((a, b) => a.name.localeCompare(b.name, 'vi', { sensitivity: 'base' }));

  if (!draft.member && members.length === 1) draft.member = members[0].id;
  if (draft.member && !session.memberIds.includes(draft.member)) draft.member = '';

  // Open balance per member in one pass instead of scanning notes per person
  /** @type {Map<string, number>} */
  const netByMember = new Map();
  for (const d of sessionNotes) {
    if (d.status !== 'open') continue;
    const delta = d.direction === 'owed' ? d.amount : -d.amount;
    netByMember.set(d.memberId, (netByMember.get(d.memberId) || 0) + delta);
  }
  const netOf = (id) => netByMember.get(id) || 0;

  const selectedId = editing?.memberId || draft.member;
  const selectedName = selectedId ? nameOf(selectedId) : '';
  const selectedNet = selectedId ? netOf(selectedId) : 0;
  const dir = editing?.direction || draft.direction;
  const amountDisplay = editing ? String(editing.amount) : draft.amount;
  const noteDisplay = editing ? editing.note || '' : draft.note;

  root.innerHTML = `
    <section class="panel debt-panel">
      <div class="panel-header panel-header--row">
        <button type="button" class="btn btn-ghost" id="back-debt-sessions">← Danh sách</button>
        <div class="btn-row">
          <button type="button" class="btn btn-ghost btn-sm" id="rename-debt-session">Đổi tên</button>
          <button type="button" class="btn btn-danger btn-sm" id="delete-debt-session">Xóa phiên</button>
        </div>
      </div>
      ${pageHeading('debts', escapeHtml(session.title || 'Phiên không tên'))}
      <p class="muted small">${formatDateTime(session.createdAt)} · ${members.length} người · ${sessionNotes.length} giao dịch</p>

      <div class="summary-row">
        <div class="summary-chip net-neg">
          <span class="summary-chip__label">Tôi đang nợ</span>
          <strong>${formatVnd(myOwe)}</strong>
        </div>
        <div class="summary-chip net-pos">
          <span class="summary-chip__label">Được nợ lại</span>
          <strong>${formatVnd(theyOwe)}</strong>
        </div>
      </div>

      ${members.length === 0
          ? `<p class="callout">Phiên không còn thành viên hợp lệ.</p>`
          : `
      <h3 class="subhead">Người trong phiên</h3>
      <div class="person-grid" role="group" aria-label="Chọn người">
        ${members
          .map((m) => {
            const net = netOf(m.id);
            const active = selectedId === m.id ? 'is-active' : '';
            const netCls = net > 0 ? 'net-pos' : net < 0 ? 'net-neg' : 'net-zero';
            const netLabel =
              net === 0 ? 'Hòa' : net > 0 ? `+${formatVnd(net)}` : formatVnd(net);
            return `
            <button type="button" class="person-chip ${active}" data-pick-person="${m.id}" aria-pressed="${selectedId === m.id}">
              <span class="person-chip__name">${escapeHtml(m.name)}</span>
              <span class="person-chip__net ${netCls}">${netLabel}</span>
            </button>`;
          })
          .join('')}
      </div>

      <div class="add-member-row" id="add-member-section">
        <button type="button" class="btn btn-ghost btn-sm" id="add-member-toggle">+ Thêm người</button>
        <div id="add-member-dropdown" class="add-member-dropdown" hidden>
          <p class="muted small add-member-hint">Chọn người để thêm vào phiên:</p>
          ${
            store.members.filter((m) => !session.memberIds.includes(m.id)).length === 0
              ? `<p class="muted small">Tất cả thành viên đã ở trong phiên.</p>`
              : `<div class="add-member-list">
                  ${store.members
                    .filter((m) => !session.memberIds.includes(m.id))
                    .map(
                      (m) =>
                        `<button type="button" class="add-member-item" data-add-member="${m.id}">${escapeHtml(m.name)}</button>`
                    )
                    .join('')}
                </div>`
          }
        </div>
      </div>

      <form id="debt-quick" class="debt-composer ${selectedId ? 'is-ready' : ''}">
        <div class="debt-composer__head">
          <div>
            <div class="debt-composer__title">
              ${
                editing
                  ? 'Sửa giao dịch'
                  : selectedId
                    ? `Ghi với ${escapeHtml(selectedName)}`
                    : 'Chọn người để ghi'
              }
            </div>
            ${
              selectedId && !editing
                ? `<div class="muted small">Số dư phiên: ${
                    selectedNet === 0
                      ? 'hòa'
                      : selectedNet > 0
                        ? `${escapeHtml(selectedName)} đang nợ tôi ${formatVnd(selectedNet)}`
                        : `tôi nợ ${escapeHtml(selectedName)} ${formatVnd(Math.abs(selectedNet))}`
                  }</div>`
                : ''
            }
          </div>
          ${
            selectedId && selectedNet !== 0 && !editing
              ? `<button type="button" class="btn btn-ghost btn-sm" id="settle-btn">Tất toán</button>`
              : ''
          }
        </div>

        <div class="direction-toggle" role="radiogroup" aria-label="Loại nợ">
          <label class="direction-opt">
            <input type="radio" name="direction" value="owe" ${dir === 'owe' ? 'checked' : ''} ${selectedId ? '' : 'disabled'} />
            <span>Tôi nợ họ</span>
          </label>
          <label class="direction-opt">
            <input type="radio" name="direction" value="owed" ${dir === 'owed' ? 'checked' : ''} ${selectedId ? '' : 'disabled'} />
            <span>Họ nợ tôi</span>
          </label>
        </div>

        <div class="amount-chips" aria-label="Số nhanh">
          ${QUICK_AMOUNTS.map(
            (n) =>
              `<button type="button" class="chip" data-chip="${n}" ${selectedId ? '' : 'disabled'}>${n / 1000}k</button>`
          ).join('')}
          <button type="button" class="chip chip-clear" data-chip="0" ${selectedId ? '' : 'disabled'}>Xóa số</button>
        </div>

        <label class="amount-field">
          Số tiền (VND)
          <input name="amount" type="text" inputmode="numeric" placeholder="5.000" required value="${escapeHtml(amountDisplay)}" ${selectedId ? '' : 'disabled'} />
        </label>

        <details class="note-details" ${noteDisplay ? 'open' : ''}>
          <summary>Ghi chú (tuỳ chọn)</summary>
          <input name="note" type="text" placeholder="VD: thiếu tiền lẻ ván 3" maxlength="120" value="${escapeHtml(noteDisplay)}" ${selectedId ? '' : 'disabled'} />
        </details>

        <p id="debt-error" class="form-error" hidden></p>

        <div class="btn-row">
          <button type="submit" class="btn btn-primary btn-block" ${selectedId ? '' : 'disabled'}>
            ${editing ? 'Xác nhận sửa' : 'Ghi giao dịch'}
          </button>
          ${editing ? `<button type="button" class="btn btn-ghost" id="cancel-edit">Huỷ</button>` : ''}
        </div>
      </form>`
      }

      <div class="tabs" role="tablist" aria-label="Lọc giao dịch">
        <button type="button" class="tab ${filter === 'open' ? 'is-active' : ''}" role="tab" aria-selected="${filter === 'open'}" data-filter="open">Còn nợ (${openCount})</button>
        <button type="button" class="tab ${filter === 'paid' ? 'is-active' : ''}" role="tab" aria-selected="${filter === 'paid'}" data-filter="paid">Đã trả (${paidCount})</button>
        <button type="button" class="tab ${filter === 'all' ? 'is-active' : ''}" role="tab" aria-selected="${filter === 'all'}" data-filter="all">Tất cả</button>
      </div>

      <ul class="list" id="debt-list">
        ${
          debts.length === 0
            ? `<li class="empty">Chưa có giao dịch${filter === 'open' ? ' còn nợ' : ''} trong phiên.</li>`
            : debts
                .map(
                  (d) => `
              <li class="list-item list-item--stack" data-id="${d.id}">
                <div class="list-item__main">
                  <div class="list-item__name">${escapeHtml(debtTitle(d, nameOf))}</div>
                  <div class="amount">${formatVnd(d.amount)}</div>
                  <div class="muted small">
                    ${directionBadge(d.direction)}
                    ${statusBadge(d.status)}
                    ${formatDateTime(d.updatedAt)}
                    ${d.note ? ` · ${escapeHtml(d.note)}` : ''}
                  </div>
                </div>
                <div class="list-item__actions">
                  <button type="button" class="btn btn-ghost" data-action="edit">Sửa</button>
                  <button type="button" class="btn btn-ghost" data-action="toggle">
                    ${d.status === 'paid' ? 'Mở lại' : 'Đã trả'}
                  </button>
                  <button type="button" class="btn btn-danger" data-action="delete">Xóa</button>
                </div>
              </li>`
                )
                .join('')
        }
      </ul>
    </section>
  `;

  const form = /** @type {HTMLFormElement | null} */ (root.querySelector('#debt-quick'));
  const amountInput = /** @type {HTMLInputElement | null} */ (
    root.querySelector('#debt-quick input[name="amount"]')
  );

  const syncDraftFromForm = () => {
    if (!form || editingId) return;
    const fd = new FormData(form);
    draft.direction = fd.get('direction') === 'owed' ? 'owed' : 'owe';
    draft.amount = String(fd.get('amount') || '');
    draft.note = String(fd.get('note') || '');
  };

  form?.addEventListener('change', syncDraftFromForm);
  form?.addEventListener('input', syncDraftFromForm);

  if (pendingAmountFocus && amountInput) {
    pendingAmountFocus = false;
    queueMicrotask(() => amountInput.focus());
  }

  amountInput?.addEventListener('blur', () => {
    const n = parseAmount(amountInput.value);
    if (n !== null && n > 0) {
      amountInput.value = formatVnd(n).replace(' ₫', '');
      if (!editingId) draft.amount = amountInput.value;
    }
  });

  root.querySelector('#back-debt-sessions')?.addEventListener('click', () => {
    editingId = null;
    ctx.navigate('#/debts');
  });

  root.querySelector('#rename-debt-session')?.addEventListener('click', () => {
    const next = prompt('Tên phiên nợ', session.title || '');
    if (next === null) return;
    const title = next.trim();
    const { ok } = updateStore((s) => {
      const target = (s.debtSessions || []).find((x) => x.id === session.id);
      if (!target) return;
      target.title = title;
      target.updatedAt = nowIso();
    });
    if (!ok) return;
    showToast(title ? 'Đã đổi tên phiên.' : 'Đã bỏ tên phiên.');
    ctx.onChange();
  });

  root.querySelector('#delete-debt-session')?.addEventListener('click', () => {
    const label = session.title || 'Phiên không tên';
    if (!confirm(`Xóa “${label}” và toàn bộ giao dịch trong phiên?`)) return;
    const { ok } = updateStore((s) => {
      s.debtSessions = (s.debtSessions || []).filter((x) => x.id !== session.id);
      s.debtNotes = s.debtNotes.filter((d) => d.sessionId !== session.id);
    });
    if (!ok) return;
    editingId = null;
    showToast('Đã xóa phiên nợ.');
    ctx.navigate('#/debts');
  });

  on(root, 'click', '[data-pick-person]', (_e, btn) => {
    const id = btn.getAttribute('data-pick-person');
    if (!id) return;
    editingId = null;
    draft.member = id;
    pendingAmountFocus = true;
    ctx.onChange();
  });

  root.querySelector('#add-member-toggle')?.addEventListener('click', () => {
    const dropdown = root.querySelector('#add-member-dropdown');
    if (!dropdown) return;
    const hidden = dropdown.hidden;
    dropdown.hidden = !hidden;
  });

  on(root, 'click', '[data-add-member]', (_e, btn) => {
    const id = btn.getAttribute('data-add-member');
    if (!id) return;
    const name = nameOf(id);
    const { ok } = updateStore((s) => {
      const sess = (s.debtSessions || []).find((x) => x.id === session.id);
      if (!sess || sess.memberIds.includes(id)) return;
      sess.memberIds.push(id);
      sess.updatedAt = nowIso();
    });
    if (!ok) return;
    const dropdown = root.querySelector('#add-member-dropdown');
    if (dropdown) dropdown.hidden = true;
    showToast(`Đã thêm ${name} vào phiên.`);
    ctx.onChange();
  });

  on(root, 'click', '[data-chip]', (_e, btn) => {
    if (!selectedId || !amountInput) return;
    const n = Number(btn.getAttribute('data-chip'));
    if (n === 0) {
      amountInput.value = '';
      if (!editingId) draft.amount = '';
      amountInput.focus();
      return;
    }
    const current = parseAmount(amountInput.value) || 0;
    const next = current > 0 ? current + n : n;
    amountInput.value = formatVnd(next).replace(' ₫', '');
    if (!editingId) draft.amount = amountInput.value;
  });

  on(root, 'click', '[data-filter]', (_e, btn) => {
    syncDraftFromForm();
    filter = /** @type {'open'|'paid'|'all'} */ (btn.getAttribute('data-filter'));
    ctx.onChange();
  });

  root.querySelector('#cancel-edit')?.addEventListener('click', () => {
    editingId = null;
    ctx.onChange();
  });

  root.querySelector('#settle-btn')?.addEventListener('click', () => {
    if (!selectedId) return;
    const name = nameOf(selectedId);
    const net = openNetWith(selectedId, loadStore().debtNotes.filter((d) => d.sessionId === session.id));
    if (net === 0) return;
    const msg =
      net > 0
        ? `Tất toán với ${name}? Họ đang nợ bạn ${formatVnd(net)} — đánh dấu hết giao dịch mở trong phiên.`
        : `Tất toán với ${name}? Bạn đang nợ họ ${formatVnd(Math.abs(net))} — đánh dấu hết giao dịch mở trong phiên.`;
    if (!confirm(msg)) return;
    const { ok } = updateStore((s) => {
      const now = nowIso();
      for (const d of s.debtNotes) {
        if (d.sessionId === session.id && d.memberId === selectedId && d.status === 'open') {
          d.status = 'paid';
          d.updatedAt = now;
        }
      }
      const target = (s.debtSessions || []).find((x) => x.id === session.id);
      if (target) target.updatedAt = now;
    });
    if (!ok) return;
    showToast(`Đã tất toán với ${name}.`);
    ctx.onChange();
  });

  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    const err = /** @type {HTMLElement | null} */ (root.querySelector('#debt-error'));
    const fail = (msg) => {
      if (err) {
        err.hidden = false;
        err.textContent = msg;
      }
    };

    if (!selectedId) return fail('Chọn người trước.');

    const fd = new FormData(form);
    const direction = fd.get('direction') === 'owed' ? 'owed' : 'owe';
    const amount = parseAmount(String(fd.get('amount') || ''));
    const note = String(fd.get('note') || '').trim();

    if (amount === null || amount <= 0) return fail('Nhập số tiền hợp lệ.');

    if (editingId) {
      if (!confirm('Xác nhận sửa giao dịch này?')) return;
      const { ok } = updateStore((s) => {
        const target = s.debtNotes.find((d) => d.id === editingId);
        if (!target) return;
        target.memberId = selectedId;
        target.direction = direction;
        target.amount = amount;
        target.note = note;
        target.updatedAt = nowIso();
        const sess = (s.debtSessions || []).find((x) => x.id === session.id);
        if (sess) sess.updatedAt = nowIso();
      });
      if (!ok) return;
      editingId = null;
      draft.direction = direction;
      draft.member = selectedId;
      draft.amount = '';
      draft.note = '';
      showToast('Đã sửa giao dịch.');
      ctx.onChange();
      return;
    }

    const { ok } = updateStore((s) => {
      s.debtNotes.push(
        createDebtNote({
          sessionId: session.id,
          memberId: selectedId,
          direction,
          amount,
          note,
        })
      );
      const sess = (s.debtSessions || []).find((x) => x.id === session.id);
      if (sess) sess.updatedAt = nowIso();
    });
    if (!ok) return;
    draft.member = selectedId;
    draft.direction = direction;
    draft.amount = '';
    draft.note = '';
    showToast(
      direction === 'owe'
        ? `Đã ghi: tôi nợ ${nameOf(selectedId)} ${formatVnd(amount)}`
        : `Đã ghi: ${nameOf(selectedId)} nợ tôi ${formatVnd(amount)}`
    );
    pendingAmountFocus = true;
    ctx.onChange();
  });

  on(root, 'click', '#debt-list button[data-action]', (_e, btn) => {
    const id = btn.closest('[data-id]')?.getAttribute('data-id');
    if (!id) return;
    const action = btn.getAttribute('data-action');

    if (action === 'edit') {
      setEditingDebt(id);
      pendingAmountFocus = true;
      ctx.onChange();
      queueMicrotask(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
      return;
    }

    if (action === 'toggle') {
      /** @type {'open'|'paid'|null} */
      let next = null;
      const { ok } = updateStore((s) => {
        const d = s.debtNotes.find((x) => x.id === id);
        if (!d) return;
        d.status = d.status === 'paid' ? 'open' : 'paid';
        d.updatedAt = nowIso();
        next = d.status;
        const sess = (s.debtSessions || []).find((x) => x.id === session.id);
        if (sess) sess.updatedAt = nowIso();
      });
      if (!ok) return;
      showToast(next === 'paid' ? 'Đã trả xong giao dịch.' : 'Đã mở lại giao dịch.');
      ctx.onChange();
      return;
    }

    if (action === 'delete') {
      if (!confirm('Xóa giao dịch này?')) return;
      const { ok } = updateStore((s) => {
        s.debtNotes = s.debtNotes.filter((d) => d.id !== id);
        const sess = (s.debtSessions || []).find((x) => x.id === session.id);
        if (sess) sess.updatedAt = nowIso();
      });
      if (!ok) return;
      if (editingId === id) editingId = null;
      showToast('Đã xóa giao dịch.');
      ctx.onChange();
    }
  });
}
