const vnd = new Intl.NumberFormat('vi-VN');

/** @param {number} amount */
export function formatVnd(amount) {
  return `${vnd.format(amount)} ₫`;
}

/**
 * Parse amount input: strip dots/spaces, allow digits only.
 * @param {string} raw
 * @returns {number | null}
 */
export function parseAmount(raw) {
  const cleaned = String(raw).replace(/[^\d]/g, '');
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}
