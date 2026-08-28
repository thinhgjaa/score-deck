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
import { formatLiveNumber, formatVnd, parseAmount, parseAmountDetails } from '../lib/money.js';
import {
  directionBadge,
  escapeHtml,
  formatDateTime,
  on,
  showToast,
  statusBadge,
} from '../lib/ui.js';

/** Các mức cược ván bài phổ biến */
export const STAKE_PRESETS = [
  { id: '1-2k', label: '1k - 2k', base: 1000, chips: [1000, 2000, 4000, 6000, 8000, 10000, 20000] },
  { id: '2-4k', label: '2k - 4k', base: 2000, chips: [2000, 4000, 8000, 12000, 16000, 20000, 40000] },
  { id: '5-10k', label: '5k - 10k', base: 5000, chips: [5000, 10000, 20000, 30000, 50000, 100000, 200000] },
  { id: '10-20k', label: '10k - 20k', base: 10000, chips: [10000, 20000, 40000, 60000, 100000, 200000, 400000] },
  { id: '20-40k', label: '20k - 40k', base: 20000, chips: [20000, 40000, 80000, 120000, 200000, 400000, 800000] },
  { id: '50-100k', label: '50k - 100k', base: 50000, chips: [50000, 100000, 200000, 300000, 500000, 1000000, 2000000] },
  { id: 'default', label: 'Tự do', base: 0, chips: [2000, 5000, 10000, 20000, 50000, 100000] },
];

/** Format hiển thị chip gọn: 1k, 4k, 500k, 1M... */
export function formatChipLabel(amount) {
  if (amount >= 1000000) {
    const m = amount / 1000000;
    return `${m % 1 === 0 ? m : m.toFixed(1)}M`;
  }
  if (amount >= 1000) {
    const k = amount / 1000;
    return `${k % 1 === 0 ? k : k.toFixed(1)}k`;
  }
  return `${amount}đ`;
}

/** Format giá trị điền vào ô nhập khi bấm chip: 3k -> "3" để đồng bộ với gõ tay */
export function formatChipInputVal(amount) {
  if (amount > 0 && amount % 1000 === 0 && amount < 1000000) {
    return String(amount / 1000);
  }
  return formatLiveNumber(amount);
}

/** Load danh sách chip tùy chỉnh từ localStorage */
export function loadCustomChips() {
  try {
    const raw = localStorage.getItem('score-deck:custom-chips');
    if (!raw) return [2000, 5000, 10000, 20000, 50000, 100000];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.map(Number).filter((n) => Number.isFinite(n) && n > 0);
    }
  } catch {
    /* fallback */
  }
  return [2000, 5000, 10000, 20000, 50000, 100000];
}

/** Lưu danh sách chip tùy chỉnh vào localStorage */
export function saveCustomChips(chips) {
  try {
    localStorage.setItem('score-deck:custom-chips', JSON.stringify(chips));
  } catch {
    /* fallback */
  }
}

/** @type {string | null} */
let editingId = null;

/** @type {'open' | 'paid' | 'all'} */
let filter = 'open';

/** Toggle hiện/ẩn form tùy chỉnh chip */
let isEditingCustomChips = false;

/** @type {{ title: string, memberIds: string[], stakePreset: string }} */
const sessionDraft = { title: '', memberIds: [], stakePreset: '2-4k' };

/** Quick log draft — giữ người/hướng giữa các lần ghi liên tục */
/** @type {{ direction: 'owe'|'owed', member: string, amount: string, note: string }} */
const draft = { direction: 'owe', member: '', amount: '', note: '' };

/** Focus ô số tiền sau lần render tiếp theo */
let pendingAmountFocus = false;

/** Reset ephemeral UI after wipe / import */
export function resetDebtsUiState() {
  editingId = null;
  filter = 'open';
  isEditingCustomChips = false;
  draft.direction = 'owe';
  draft.member = '';
  draft.amount = '';
  draft.note = '';
  pendingAmountFocus = false;
  sessionDraft.title = '';
  sessionDraft.memberIds = [];
  sessionDraft.stakePreset = '2-4k';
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
      draft.amount = formatLiveNumber(note.amount);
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
      <p class="muted">Tạo phiên chơi linh động số tiền, chọn người rồi ghi nợ nhanh.</p>
      <div class="layout-split">
        <div class="layout-split__aside">
          ${
            store.members.length < 1
              ? `<p class="callout">Cần ít nhất 1 thành viên. <a class="inline-link" href="#/members">Thêm thành viên</a></p>`
              : `
          <form id="new-debt-session" class="stack-form">
            <label>
              Tiêu đề (tuỳ chọn)
              <input name="title" type="text" placeholder="VD: Tối thứ 6 - 2k 4k" maxlength="60" value="${escapeHtml(sessionDraft.title)}" />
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
                      const totalNet = theyOwe - myOwe;
                      const totalNetTxt = totalNet === 0 ? 'hòa (0 ₫)' : totalNet > 0 ? `+${formatVnd(totalNet)}` : formatVnd(totalNet);
                      return `
                  <li class="list-item list-item--stack">
                    <div>
                      <div class="list-item__name">${escapeHtml(s.title || 'Phiên không tên')}</div>
                      <div class="muted small">${formatDateTime(s.updatedAt)} · ${escapeHtml(playerNames)}</div>
                      <div class="muted small">${openN} còn nợ · tôi nợ ${formatVnd(myOwe)} · được nợ ${formatVnd(theyOwe)} · dư: <strong>${escapeHtml(totalNetTxt)}</strong></div>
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
      stakePreset: sessionDraft.stakePreset,
    });
    const { ok } = updateStore((s) => {
      if (!s.debtSessions) s.debtSessions = [];
      s.debtSessions.push(session);
    });
    if (!ok) return;
    sessionDraft.title = '';
    sessionDraft.memberIds = [];
    sessionDraft.stakePreset = '2-4k';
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

  const currentChips = loadCustomChips();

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
  const amountDisplay = editing ? formatLiveNumber(editing.amount) : draft.amount;
  const noteDisplay = editing ? editing.note || '' : draft.note;

  const netBalance = theyOwe - myOwe;
  const netCls = netBalance > 0 ? 'net-pos' : netBalance < 0 ? 'net-neg' : 'net-zero';
  const netLabel = netBalance === 0 ? '0 ₫' : netBalance > 0 ? `+${formatVnd(netBalance)}` : formatVnd(netBalance);

  root.innerHTML = `
    <section class="panel debt-panel">
      <div class="panel-header panel-header--row">
        <button type="button" class="btn btn-ghost" id="back-debt-sessions">← Danh sách</button>
        <div class="btn-row">
          <button type="button" class="btn btn-ghost btn-sm" id="rename-debt-session">Đổi tên</button>
          <button type="button" class="btn btn-danger btn-sm" id="delete-debt-session">Xóa phiên</button>
        </div>
      </div>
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
        <div class="summary-chip ${netCls}">
          <span class="summary-chip__label">Tổng dư</span>
          <strong>${netLabel}</strong>
        </div>
      </div>

      ${
        members.length === 0
          ? `<p class="callout">Phiên không còn thành viên hợp lệ.</p>`
          : `
      <div class="section-head-row">
        <h3 class="subhead">Người trong phiên</h3>
        <div class="add-member-wrap" id="add-member-section">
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
      </div>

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

        <input type="hidden" name="direction" value="${dir}" />

        <div class="chips-row-wrap">
          <div class="chips-row-label pos-label">
            <span>Họ nợ tôi (+) · Ghi nhanh 1 chạm:</span>
            <button type="button" class="link-btn" id="toggle-custom-chips">
              ${isEditingCustomChips ? 'Xong' : '⚙️ Chỉnh chip'}
            </button>
          </div>
          <div class="amount-chips" aria-label="Họ nợ tôi">
            ${currentChips
              .map(
                (n) => `
              <div class="chip-item">
                <button type="button" class="chip chip-pos" data-direct-chip="${n}" data-dir="owed" ${selectedId ? '' : 'disabled'}>+${formatChipLabel(n)}</button>
                ${isEditingCustomChips ? `<button type="button" class="chip-del-badge" data-del-custom-chip="${n}">×</button>` : ''}
              </div>`
              )
              .join('')}
          </div>
        </div>

        <div class="chips-row-wrap">
          <div class="chips-row-label neg-label">
            <span>Tôi nợ họ (-) · Ghi nhanh 1 chạm:</span>
          </div>
          <div class="amount-chips" aria-label="Tôi nợ họ">
            ${currentChips
              .map(
                (n) => `
              <div class="chip-item">
                <button type="button" class="chip chip-neg" data-direct-chip="${n}" data-dir="owe" ${selectedId ? '' : 'disabled'}>-${formatChipLabel(n)}</button>
                ${isEditingCustomChips ? `<button type="button" class="chip-del-badge" data-del-custom-chip="${n}">×</button>` : ''}
              </div>`
              )
              .join('')}
            <button type="button" class="chip chip-clear" data-chip="0" ${selectedId ? '' : 'disabled'}>Xóa số</button>
          </div>
        </div>

        ${
          isEditingCustomChips
            ? `
        <div class="add-chip-inline">
          <input id="new-chip-val" type="text" placeholder="Thêm chip (vd: 3k, 15k...)" />
          <button type="button" class="btn btn-primary btn-xs" id="btn-add-chip">+ Thêm</button>
          <button type="button" class="btn btn-ghost btn-xs" id="reset-custom-chips">Khôi phục</button>
        </div>`
            : ''
        }

        <label class="amount-field">
          <span>Số tiền (VND) <em class="muted small">(Gõ 2 -> 2.000, 20 -> 20.000)</em></span>
          <div class="amount-input-wrap">
            <button type="button" class="sign-toggle-btn ${dir === 'owed' ? 'sign-pos' : 'sign-neg'}" id="sign-toggle-btn" title="Đổi giữa (+) Họ nợ tôi và (-) Tôi nợ họ" ${selectedId ? '' : 'disabled'}>
              ${dir === 'owed' ? '+' : '-'}
            </button>
            <input name="amount" type="text" inputmode="numeric" placeholder="VD: Gõ 2 (tự thành 2.000) hoặc 20" required value="${escapeHtml(amountDisplay)}" ${selectedId ? '' : 'disabled'} />
            <span class="amount-suffix">.000 ₫</span>
          </div>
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
                .map((d) => {
                  const isOwed = d.direction === 'owed';
                  const sign = isOwed ? '+' : '-';
                  const colorCls = isOwed ? 'score-pos' : 'score-neg';
                  return `
              <li class="list-item list-item--stack" data-id="${d.id}">
                <div class="list-item__main">
                  <div class="list-item__name">${escapeHtml(debtTitle(d, nameOf))}</div>
                  <div class="amount ${colorCls}">${sign}${formatVnd(d.amount)}</div>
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
              </li>`;
                })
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

  const syncActiveChipHighlight = () => {
    const val = amountInput?.value.trim() || '';
    const parsed = parseAmount(val);
    const dir = draft.direction;

    root.querySelectorAll('[data-direct-chip]').forEach((el) => {
      const chipVal = Number(el.getAttribute('data-direct-chip'));
      const chipDir = el.getAttribute('data-dir');
      if (parsed && chipVal === parsed && chipDir === dir) {
        el.classList.add('is-active');
      } else {
        el.classList.remove('is-active');
      }
    });
  };

  const syncSignBtnUI = () => {
    const btn = /** @type {HTMLButtonElement | null} */ (root.querySelector('#sign-toggle-btn'));
    if (!btn) return;
    const isOwed = draft.direction === 'owed';
    btn.textContent = isOwed ? '+' : '-';
    btn.className = `sign-toggle-btn ${isOwed ? 'sign-pos' : 'sign-neg'}`;
    syncActiveChipHighlight();
  };

  root.querySelector('#sign-toggle-btn')?.addEventListener('click', () => {
    if (!selectedId) return;
    const nextDir = draft.direction === 'owed' ? 'owe' : 'owed';
    draft.direction = nextDir;
    const hiddenDir = /** @type {HTMLInputElement | null} */ (
      form?.querySelector('input[name="direction"]')
    );
    if (hiddenDir) hiddenDir.value = nextDir;
    syncSignBtnUI();
  });

  const updateSuffixVisibility = () => {
    if (!amountInput) return;
    const suffixEl = /** @type {HTMLElement | null} */ (root.querySelector('.amount-suffix'));
    if (!suffixEl) return;
    const val = amountInput.value.trim();
    if (!val) {
      suffixEl.style.display = 'block';
      return;
    }
    const digits = val.replace(/[^\d]/g, '');
    const num = Number(digits);
    if ((num >= 1000 && val.includes('.')) || val.toLowerCase().endsWith('k') || val.toLowerCase().endsWith('m')) {
      suffixEl.style.display = 'none';
    } else {
      suffixEl.style.display = 'block';
    }
  };

  updateSuffixVisibility();
  syncActiveChipHighlight();

  form?.addEventListener('change', syncDraftFromForm);

  // Tự động chèn dấu chấm phân cách hàng nghìn & tự chọn hướng khi gõ dấu (-) hoặc (+)
  amountInput?.addEventListener('input', (e) => {
    syncDraftFromForm();
    const t = /** @type {HTMLInputElement} */ (e.target);
    let val = t.value;

    if (val.includes('-') || val.includes('+')) {
      const isNeg = val.includes('-');
      const targetDir = isNeg ? 'owe' : 'owed';
      draft.direction = targetDir;
      const hiddenDir = /** @type {HTMLInputElement | null} */ (
        form?.querySelector('input[name="direction"]')
      );
      if (hiddenDir) hiddenDir.value = targetDir;
      syncSignBtnUI();

      val = val.replace(/[-+]/g, '');
      t.value = val;
    } else {
      const details = parseAmountDetails(val);
      if (details) {
        const targetDir = details.isNegative ? 'owe' : 'owed';
        draft.direction = targetDir;
        const hiddenDir = /** @type {HTMLInputElement | null} */ (
          form?.querySelector('input[name="direction"]')
        );
        if (hiddenDir) hiddenDir.value = targetDir;
        syncSignBtnUI();
      }
    }

    if (val.toLowerCase().endsWith('k') || val.toLowerCase().endsWith('m')) {
      if (!editingId) draft.amount = val;
      updateSuffixVisibility();
      return;
    }

    const pos = t.selectionStart;
    const oldLen = val.length;
    const formatted = formatLiveNumber(val);

    if (formatted !== val && formatted !== '') {
      t.value = formatted;
      const newLen = formatted.length;
      if (pos !== null) {
        const nextPos = Math.max(0, pos + (newLen - oldLen));
        try {
          t.setSelectionRange(nextPos, nextPos);
        } catch {
          /* ignore */
        }
      }
    }
    if (!editingId) draft.amount = t.value;
    updateSuffixVisibility();
    syncActiveChipHighlight();
  });

  if (pendingAmountFocus && amountInput) {
    pendingAmountFocus = false;
    queueMicrotask(() => {
      amountInput.focus();
      try {
        amountInput.select();
      } catch {
        /* ignore */
      }
    });
  }

  amountInput?.addEventListener('blur', () => {
    const details = parseAmountDetails(amountInput.value);
    if (details) {
      amountInput.value = formatChipInputVal(details.amount);
      if (!editingId) draft.amount = amountInput.value;
    }
    updateSuffixVisibility();
    syncActiveChipHighlight();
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

  on(root, 'click', '[data-set-stake]', (_e, btn) => {
    const stakeId = btn.getAttribute('data-set-stake');
    if (!stakeId) return;
    const p = STAKE_PRESETS.find((x) => x.id === stakeId);
    if (!p) return;
    syncDraftFromForm();
    const { ok } = updateStore((s) => {
      const sess = (s.debtSessions || []).find((x) => x.id === session.id);
      if (sess) {
        sess.stakePreset = stakeId;
        sess.updatedAt = nowIso();
      }
    });
    if (!ok) return;
    showToast(`Mức cược: ${p.label}`);
    ctx.onChange();
  });

  root.querySelector('#toggle-custom-chips')?.addEventListener('click', () => {
    isEditingCustomChips = !isEditingCustomChips;
    ctx.onChange();
  });

  const handleAddChip = () => {
    const input = /** @type {HTMLInputElement | null} */ (root.querySelector('#new-chip-val'));
    if (!input) return;
    const val = input.value.trim();
    const parsed = parseAmount(val);
    if (parsed === null || parsed <= 0) {
      showToast('Nhập mệnh giá chip hợp lệ (vd: 3k hoặc 15000).', 'err');
      return;
    }
    const current = loadCustomChips();
    if (current.includes(parsed)) {
      showToast('Chip này đã có trong danh sách.', 'err');
      return;
    }
    const updated = [...current, parsed].sort((a, b) => a - b);
    saveCustomChips(updated);
    showToast(`Đã thêm chip ${formatChipLabel(parsed)}.`);
    ctx.onChange();
  };

  root.querySelector('#btn-add-chip')?.addEventListener('click', handleAddChip);

  root.querySelector('#new-chip-val')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddChip();
    }
  });

  on(root, 'click', '[data-del-custom-chip]', (_e, btn) => {
    const val = Number(btn.getAttribute('data-del-custom-chip'));
    if (!val) return;
    const current = loadCustomChips();
    if (current.length <= 1) {
      showToast('Giữ lại ít nhất 1 chip.', 'err');
      return;
    }
    const updated = current.filter((x) => x !== val);
    saveCustomChips(updated);
    showToast(`Đã xóa chip ${formatChipLabel(val)}.`);
    ctx.onChange();
  });

  root.querySelector('#reset-custom-chips')?.addEventListener('click', () => {
    if (!confirm('Khôi phục danh sách chip mặc định (2k, 5k, 10k, 20k, 50k, 100k)?')) return;
    saveCustomChips([2000, 5000, 10000, 20000, 50000, 100000]);
    showToast('Đã khôi phục danh sách chip mặc định.');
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

  on(root, 'click', '[data-direct-chip]', (_e, btn) => {
    if (!selectedId || !amountInput) return;
    const n = Number(btn.getAttribute('data-direct-chip'));
    const dirVal = btn.getAttribute('data-dir');
    if (!n || n <= 0) return;

    const targetDir = dirVal === 'owed' ? 'owed' : 'owe';
    const isDirectionChange = draft.direction !== targetDir;
    draft.direction = targetDir;

    const hiddenDir = /** @type {HTMLInputElement | null} */ (
      form?.querySelector('input[name="direction"]')
    );
    if (hiddenDir) hiddenDir.value = targetDir;
    syncSignBtnUI();

    const current = parseAmount(amountInput.value) || 0;
    const next = isDirectionChange || current <= 0 ? n : current + n;
    amountInput.value = formatChipInputVal(next);
    if (!editingId) draft.amount = amountInput.value;
    updateSuffixVisibility();
    syncActiveChipHighlight();
  });

  on(root, 'click', '[data-chip]', (_e, btn) => {
    if (!selectedId || !amountInput) return;
    const n = Number(btn.getAttribute('data-chip'));
    if (n === 0) {
      amountInput.value = '';
      if (!editingId) draft.amount = '';
      updateSuffixVisibility();
      syncActiveChipHighlight();
      amountInput.focus();
      return;
    }
    const current = parseAmount(amountInput.value) || 0;
    const next = current > 0 ? current + n : n;
    amountInput.value = formatChipInputVal(next);
    if (!editingId) draft.amount = amountInput.value;
    updateSuffixVisibility();
    syncActiveChipHighlight();
  });

  on(root, 'click', '[data-mult]', (_e, btn) => {
    if (!selectedId || !amountInput) return;
    const m = Number(btn.getAttribute('data-mult'));
    if (!m || m <= 0) return;
    const current = parseAmount(amountInput.value);
    let next = 0;
    if (current && current > 0) {
      next = current * m;
    } else {
      next = 2000 * m;
    }
    amountInput.value = formatChipInputVal(next);
    if (!editingId) draft.amount = amountInput.value;
    updateSuffixVisibility();
    syncActiveChipHighlight();
    amountInput.focus();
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

    const direction = draft.direction === 'owed' ? 'owed' : 'owe';
    const amount = parseAmount(String(amountInput?.value || ''));
    const noteEl = /** @type {HTMLInputElement | null} */ (form?.querySelector('input[name="note"]'));
    const note = String(noteEl?.value || '').trim();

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
