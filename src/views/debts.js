import {
  createDebtNote,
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

/** Quick log draft — giữ người/hướng giữa các lần ghi liên tục */
/** @type {{ direction: 'owe'|'owed', member: string, amount: string, note: string }} */
const draft = { direction: 'owe', member: '', amount: '', note: '' };

/** Chip gợi ý lúc chơi (VND) */
const QUICK_AMOUNTS = [10000, 20000, 50000, 100000, 200000, 500000];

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
}

/** @param {string | null} id */
export function setEditingDebt(id) {
  editingId = id;
  if (id) {
    const note = loadStore().debtNotes.find((d) => d.id === id);
    if (note) {
      draft.member = note.memberId;
      draft.direction = note.direction === 'owed' ? 'owed' : 'owe';
      draft.amount = String(note.amount);
      draft.note = note.note || '';
    }
  }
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
 * @param {string | null} [debtId]
 */
export function renderDebts(root, ctx, debtId = null) {
  const store = loadStore();

  if (debtId) {
    const exists = store.debtNotes.some((d) => d.id === debtId);
    if (!exists) {
      ctx.navigate('#/debts');
      return;
    }
    if (editingId !== debtId) setEditingDebt(debtId);
  }

  const editing = editingId ? store.debtNotes.find((d) => d.id === editingId) : null;
  const names = memberNameMap(store.members);
  const nameOf = (id) => names.get(id) || '?';

  const allDebts = sortByUpdatedDesc(store.debtNotes);
  const debts = filter === 'all' ? allDebts : allDebts.filter((d) => d.status === filter);
  const openCount = allDebts.filter((d) => d.status === 'open').length;
  const paidCount = allDebts.filter((d) => d.status === 'paid').length;
  const { myOwe, theyOwe } = summarizeDebts(store.debtNotes, store.members);

  const members = [...store.members].sort((a, b) =>
    a.name.localeCompare(b.name, 'vi', { sensitivity: 'base' })
  );

  if (!draft.member && members.length === 1) draft.member = members[0].id;

  const selectedId = editing?.memberId || draft.member;
  const selectedName = selectedId ? nameOf(selectedId) : '';
  const selectedNet = selectedId ? openNetWith(selectedId, store.debtNotes) : 0;
  const dir = editing?.direction || draft.direction;

  const amountDisplay = editing ? String(editing.amount) : draft.amount;
  const noteDisplay = editing ? editing.note || '' : draft.note;

  root.innerHTML = `
    <section class="panel debt-panel">
      ${pageHeading('debts', 'Nợ tiền')}
      <p class="muted">Ghi nhanh khi thiếu tiền lẻ — nhiều giao dịch liên tục với từng người.</p>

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

      ${
        members.length === 0
          ? `<p class="callout">Thêm thành viên trước — <a class="inline-link" href="#/members">sang tab Thành viên</a>, rồi quay lại ghi nợ lúc chơi.</p>`
          : `
      <h3 class="subhead">Chọn người</h3>
      <div class="person-grid" role="group" aria-label="Chọn người">
        ${members
          .map((m) => {
            const net = openNetWith(m.id, store.debtNotes);
            const active = selectedId === m.id ? 'is-active' : '';
            const netCls = net > 0 ? 'net-pos' : net < 0 ? 'net-neg' : 'net-zero';
            const netLabel =
              net === 0
                ? 'Hòa'
                : net > 0
                  ? `+${formatVnd(net)}`
                  : formatVnd(net);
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
                  ? `Sửa giao dịch`
                  : selectedId
                    ? `Ghi với ${escapeHtml(selectedName)}`
                    : 'Chọn người để ghi'
              }
            </div>
            ${
              selectedId && !editing
                ? `<div class="muted small">Số dư: ${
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
              `<button type="button" class="chip" data-chip="${n}" ${selectedId ? '' : 'disabled'}>${formatVnd(n).replace(' ₫', '')}</button>`
          ).join('')}
          <button type="button" class="chip chip-clear" data-chip="0" ${selectedId ? '' : 'disabled'}>Xóa số</button>
        </div>

        <label class="amount-field">
          Số tiền (VND)
          <input name="amount" type="text" inputmode="numeric" placeholder="50.000" required value="${escapeHtml(amountDisplay)}" ${selectedId ? '' : 'disabled'} />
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
            ? `<li class="empty">Chưa có giao dịch${filter === 'open' ? ' còn nợ' : ''}.</li>`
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
  const noteInput = /** @type {HTMLInputElement | null} */ (
    root.querySelector('#debt-quick input[name="note"]')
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

  on(root, 'click', '[data-pick-person]', (_e, btn) => {
    const id = btn.getAttribute('data-pick-person');
    if (!id) return;
    editingId = null;
    draft.member = id;
    pendingAmountFocus = true;
    ctx.navigate('#/debts');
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
    // Chạm chip: nếu đang trống thì gán; nếu đã có số thì cộng thêm (ghi liên tục trong một lần nhập)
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
    ctx.navigate('#/debts');
  });

  root.querySelector('#settle-btn')?.addEventListener('click', () => {
    if (!selectedId) return;
    const name = nameOf(selectedId);
    const net = openNetWith(selectedId, loadStore().debtNotes);
    if (net === 0) return;
    const msg =
      net > 0
        ? `Tất toán với ${name}? Họ đang nợ bạn ${formatVnd(net)} — đánh dấu hết giao dịch mở.`
        : `Tất toán với ${name}? Bạn đang nợ họ ${formatVnd(Math.abs(net))} — đánh dấu hết giao dịch mở.`;
    if (!confirm(msg)) return;
    const { ok } = updateStore((s) => {
      const now = nowIso();
      for (const d of s.debtNotes) {
        if (d.memberId === selectedId && d.status === 'open') {
          d.status = 'paid';
          d.updatedAt = now;
        }
      }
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
      });
      if (!ok) return;
      editingId = null;
      draft.direction = direction;
      draft.member = selectedId;
      draft.amount = '';
      draft.note = '';
      showToast('Đã sửa giao dịch.');
      ctx.navigate('#/debts');
      return;
    }

    const { ok } = updateStore((s) => {
      s.debtNotes.push(
        createDebtNote({ memberId: selectedId, direction, amount, note })
      );
    });
    if (!ok) return;
    // Giữ người + hướng để ghi tiếp; chỉ xóa số tiền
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
      ctx.navigate(`#/debts/${id}`);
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
      });
      if (!ok) return;
      if (editingId === id) editingId = null;
      showToast('Đã xóa giao dịch.');
      ctx.navigate('#/debts');
    }
  });
}
