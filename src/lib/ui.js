let timer = 0;

const dateFmt = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'short',
  timeStyle: 'short',
});

/** @param {string} message @param {'ok'|'err'} [kind] */
export function showToast(message, kind = 'ok') {
  const el = document.getElementById('toast');
  if (!el) return;
  el.hidden = false;
  el.textContent = '';
  // Force SR announcement on repeated same message
  requestAnimationFrame(() => {
    el.textContent = message;
  });
  el.classList.toggle('toast--err', kind === 'err');
  el.classList.toggle('toast--ok', kind === 'ok');
  clearTimeout(timer);
  timer = window.setTimeout(() => {
    el.hidden = true;
  }, 2800);
}

/** @param {string} iso */
export function formatDateTime(iso) {
  try {
    return dateFmt.format(new Date(iso));
  } catch {
    return iso;
  }
}

/** @param {string} str */
export function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * @param {HTMLElement} root
 * @param {string} event
 * @param {string} selector
 * @param {(e: Event, el: HTMLElement) => void} handler
 */
export function on(root, event, selector, handler) {
  root.addEventListener(event, (e) => {
    const el = /** @type {HTMLElement | null} */ (
      /** @type {HTMLElement} */ (e.target).closest(selector)
    );
    if (!el || !root.contains(el)) return;
    handler(e, el);
  });
}

/**
 * Enter moves to next field; on last field submits the form.
 * @param {HTMLFormElement} form
 * @param {string} [inputSelector]
 */
export function wireScoreEnterNav(form, inputSelector = 'input[type="number"]') {
  const inputs = [...form.querySelectorAll(inputSelector)];
  inputs.forEach((input, i) => {
    input.addEventListener('focus', () => {
      /** @type {HTMLInputElement} */ (input).select();
    });
    input.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      const next = inputs[i + 1];
      if (next) {
        /** @type {HTMLInputElement} */ (next).focus();
        return;
      }
      form.requestSubmit();
    });
  });
}

/** @param {HTMLElement} root @param {string} [selector] */
export function focusFirst(root, selector = 'input:not([type="hidden"]), select, textarea, button') {
  const el = /** @type {HTMLElement | null} */ (root.querySelector(selector));
  if (el && 'focus' in el) /** @type {HTMLElement} */ (el).focus();
}

/** @param {'open'|'paid'} status */
export function statusBadge(status) {
  const paid = status === 'paid';
  return `<span class="badge ${paid ? 'badge-paid' : 'badge-open'}">${paid ? 'Đã trả' : 'Còn nợ'}</span>`;
}

/** @param {'owe'|'owed'} direction */
export function directionBadge(direction) {
  const owed = direction === 'owed';
  return `<span class="badge ${owed ? 'badge-owed' : 'badge-owe'}">${owed ? 'Họ nợ tôi' : 'Tôi nợ'}</span>`;
}
