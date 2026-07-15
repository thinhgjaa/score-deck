import Toastify from 'toastify-js';
import 'toastify-js/src/toastify.css';

const dateFmt = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'short',
  timeStyle: 'short',
});

/** @param {string} message @param {'ok'|'err'} [kind] */
export function showToast(message, kind = 'ok') {
  const isErr = kind === 'err';
  Toastify({
    text: message,
    duration: 2800,
    gravity: 'bottom',
    position: 'center',
    stopOnFocus: true,
    close: false,
    className: isErr ? 'toastify-score-deck toastify-score-deck--err' : 'toastify-score-deck toastify-score-deck--ok',
    style: {
      background: isErr
        ? 'linear-gradient(135deg, #5a2a24 0%, #3d1a16 100%)'
        : 'linear-gradient(135deg, #1e3d2c 0%, #142820 100%)',
      color: isErr ? '#ffc9c0' : '#eef5ea',
      border: isErr ? '1px solid rgba(239, 138, 120, 0.45)' : '1px solid rgba(224, 180, 90, 0.4)',
      borderRadius: '14px',
      boxShadow: '0 14px 32px rgba(0, 0, 0, 0.35)',
      fontFamily: "'Be Vietnam Pro', system-ui, sans-serif",
      fontWeight: '600',
      fontSize: '0.92rem',
      padding: '0.85rem 1.15rem',
      maxWidth: 'min(92vw, 360px)',
    },
  }).showToast();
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
  return `<span class="badge ${owed ? 'badge-owed' : 'badge-owe'}">${owed ? 'Họ nợ tôi' : 'Tôi nợ'}</span>`;
}
