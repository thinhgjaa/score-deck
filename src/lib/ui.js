const dateFmt = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'short',
  timeStyle: 'short',
});

const TOAST_DURATION_MS = 2800;

/** @type {HTMLElement | null} */
let toastStack = null;

function getToastStack() {
  if (!toastStack || !toastStack.isConnected) {
    toastStack = document.createElement('div');
    toastStack.className = 'toast-stack';
    document.body.appendChild(toastStack);
  }
  return toastStack;
}

/** @param {string} message @param {'ok'|'err'} [kind] */
export function showToast(message, kind = 'ok') {
  const el = document.createElement('div');
  el.className = `app-toast ${kind === 'err' ? 'app-toast--err' : 'app-toast--ok'}`;
  el.setAttribute('role', 'status');
  el.textContent = message;
  getToastStack().appendChild(el);

  // Two frames so the entry transition runs from the initial hidden state
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('is-visible')));

  let dismissed = false;
  const dismiss = () => {
    if (dismissed) return;
    dismissed = true;
    el.classList.remove('is-visible');
    el.addEventListener('transitionend', () => el.remove(), { once: true });
    setTimeout(() => el.remove(), 400); // safety net (reduced motion: no transitionend)
  };

  /** @type {ReturnType<typeof setTimeout>} */
  let timer = setTimeout(dismiss, TOAST_DURATION_MS);
  // Hover pauses auto-dismiss (same behavior as toastify's stopOnFocus)
  el.addEventListener('mouseenter', () => clearTimeout(timer));
  el.addEventListener('mouseleave', () => {
    timer = setTimeout(dismiss, TOAST_DURATION_MS);
  });
  el.addEventListener('click', dismiss);
}

/** @param {string} iso */
export function formatDateTime(iso) {
  try {
    return dateFmt.format(new Date(iso));
  } catch {
    return iso;
  }
}

const ESCAPE_RE = /[&<>"]/g;
/** @type {Record<string, string>} */
const ESCAPE_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };

/** @param {string} str */
export function escapeHtml(str) {
  return String(str).replace(ESCAPE_RE, (c) => ESCAPE_MAP[c]);
}

/** @type {WeakMap<HTMLElement, AbortController>} */
const delegatedControllers = new WeakMap();

/**
 * Drops all delegated listeners previously attached to `root` via `on()`.
 * Call once per render of a persistent root element, otherwise listeners
 * accumulate across re-renders.
 * @param {HTMLElement} root
 */
export function resetDelegated(root) {
  delegatedControllers.get(root)?.abort();
  delegatedControllers.set(root, new AbortController());
}

/**
 * @param {HTMLElement} root
 * @param {string} event
 * @param {string} selector
 * @param {(e: Event, el: HTMLElement) => void} handler
 */
export function on(root, event, selector, handler) {
  const controller = delegatedControllers.get(root);
  root.addEventListener(
    event,
    (e) => {
      const el = /** @type {HTMLElement | null} */ (
        /** @type {HTMLElement} */ (e.target).closest(selector)
      );
      if (!el || !root.contains(el)) return;
      handler(e, el);
    },
    controller ? { signal: controller.signal } : undefined
  );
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
  return `<span class="badge ${owed ? 'badge-owed' : 'badge-owe'}">${owed ? 'Họ nợ tôi' : 'Tôi nợ họ'}</span>`;
}
