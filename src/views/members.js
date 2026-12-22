import { createMember } from '../data/models.js';
import { pageHeading } from '../lib/icons.js';
import { loadStore, memberIsUsed, updateStore } from '../lib/storage.js';
import { escapeHtml, focusFirst, on, onResetUi, showToast } from '../lib/ui.js';

/** @type {string | null} */
let editingMemberId = null;

/** Reset ephemeral UI after wipe / import */
export function resetMembersUiState() {
  editingMemberId = null;
}

onResetUi(resetMembersUiState);

/**
 * @param {HTMLElement} root
 * @param {{ onChange: () => void }} ctx
 */
export function renderMembers(root, ctx) {
  const store = loadStore();
  const members = [...store.members].sort((a, b) =>
    a.name.localeCompare(b.name, 'vi', { sensitivity: 'base' })
  );

  root.innerHTML = `
    <section class="panel">
      ${pageHeading('members', 'Thành viên')}
      <p class="muted">Danh sách dùng chung cho điểm bài và sổ nợ.</p>
      <div class="layout-split">
        <div class="layout-split__aside">
          <form id="member-form" class="row-form">
            <label class="grow">
              <span class="sr-only">Tên thành viên</span>
              <input name="name" type="text" placeholder="Tên thành viên" autocomplete="off" maxlength="40" required />
            </label>
            <button type="submit" class="btn btn-primary">Thêm</button>
          </form>
          <p id="member-error" class="form-error" hidden></p>
          ${
            members.length >= 2
              ? `<p class="muted small tip">Đủ người rồi — <a class="inline-link" href="#/scores">tạo phiên điểm</a> hoặc <a class="inline-link" href="#/debts">tạo phiên nợ</a>.</p>`
              : members.length === 1
                ? `<p class="muted small tip">Thêm thêm ít nhất 1 người nữa để tạo phiên điểm.</p>`
                : ''
          }
        </div>
        <div class="layout-split__main">
          <h3 class="subhead">Danh sách (${members.length})</h3>
          <ul class="list" id="member-list">
            ${
              members.length === 0
                ? `<li class="empty">Chưa có thành viên. Thêm tên để bắt đầu.</li>`
                : members
                    .map((m) => {
                      if (editingMemberId === m.id) {
                        return `
                <li class="list-item list-item--edit" data-id="${m.id}">
                  <form class="row-form edit-form" data-edit-form>
                    <label class="grow">
                      <span class="sr-only">Tên mới</span>
                      <input name="name" type="text" value="${escapeHtml(m.name)}" maxlength="40" required />
                    </label>
                    <button type="submit" class="btn btn-primary">Lưu</button>
                    <button type="button" class="btn btn-ghost" data-action="cancel">Huỷ</button>
                  </form>
                </li>`;
                      }
                      return `
                <li class="list-item" data-id="${m.id}">
                  <span class="list-item__name">${escapeHtml(m.name)}</span>
                  <div class="list-item__actions">
                    <button type="button" class="btn btn-ghost" data-action="edit">Sửa</button>
                    <button type="button" class="btn btn-danger" data-action="delete">Xóa</button>
                  </div>
                </li>`;
                    })
                    .join('')
            }
          </ul>
        </div>
      </div>
    </section>
  `;

  const form = /** @type {HTMLFormElement} */ (root.querySelector('#member-form'));
  const errEl = /** @type {HTMLElement} */ (root.querySelector('#member-error'));

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = String(new FormData(form).get('name') || '').trim();
    if (!name) {
      errEl.hidden = false;
      errEl.textContent = 'Tên không được để trống.';
      return;
    }
    const s = loadStore();
    if (s.members.some((m) => m.name.toLowerCase() === name.toLowerCase())) {
      errEl.hidden = false;
      errEl.textContent = 'Tên đã tồn tại.';
      return;
    }
    errEl.hidden = true;
    const { ok } = updateStore((store) => {
      store.members.push(createMember(name));
    });
    if (!ok) return;
    form.reset();
    showToast('Đã thêm thành viên.');
    ctx.onChange();
    queueMicrotask(() => focusFirst(root, '#member-form input[name="name"]'));
  });

  root.querySelector('[data-edit-form]')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const editForm = /** @type {HTMLFormElement} */ (e.target);
    const id = editForm.closest('li[data-id]')?.getAttribute('data-id');
    if (!id) return;
    const name = String(new FormData(editForm).get('name') || '').trim();
    if (!name) {
      showToast('Tên không được để trống.', 'err');
      return;
    }
    if (loadStore().members.some((m) => m.id !== id && m.name.toLowerCase() === name.toLowerCase())) {
      showToast('Tên đã tồn tại.', 'err');
      return;
    }
    const { ok } = updateStore((store) => {
      const member = store.members.find((m) => m.id === id);
      if (member) member.name = name;
    });
    if (!ok) return;
    editingMemberId = null;
    showToast('Đã cập nhật tên.');
    ctx.onChange();
  });

  on(root, 'click', '#member-list button[data-action]', (_e, btn) => {
    const li = btn.closest('li[data-id]');
    const id = li?.getAttribute('data-id');
    if (!id) return;
    const action = btn.getAttribute('data-action');
    const s = loadStore();
    const member = s.members.find((m) => m.id === id);
    if (!member) return;

    if (action === 'cancel') {
      editingMemberId = null;
      ctx.onChange();
      return;
    }
    if (action === 'edit') {
      editingMemberId = id;
      ctx.onChange();
      queueMicrotask(() => focusFirst(root, '[data-edit-form] input[name="name"]'));
      return;
    }
    if (action === 'delete') {
      if (memberIsUsed(s, id)) {
        showToast('Không xóa được: thành viên đang dùng trong phiên hoặc nợ.', 'err');
        return;
      }
      if (!confirm(`Xóa thành viên “${member.name}”?`)) return;
      const { ok } = updateStore((store) => {
        store.members = store.members.filter((m) => m.id !== id);
      });
      if (!ok) return;
      if (editingMemberId === id) editingMemberId = null;
      showToast('Đã xóa thành viên.');
      ctx.onChange();
    }
  });
}
