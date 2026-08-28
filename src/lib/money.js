const vnd = new Intl.NumberFormat('vi-VN');

/** @param {number} amount */
export function formatVnd(amount) {
  return `${vnd.format(amount)} ₫`;
}

/**
 * Format live number string with thousand separators, retaining leading minus sign if present.
 * e.g. 2000 -> 2.000, -2000 -> -2.000
 * @param {string | number} raw
 * @returns {string}
 */
export function formatLiveNumber(raw) {
  if (raw === null || raw === undefined) return '';
  const str = String(raw).trim();
  if (!str) return '';
  const isNeg = str.startsWith('-');
  const digits = str.replace(/[^\d]/g, '');
  if (!digits) return isNeg ? '-' : '';
  const num = Number(digits);
  if (!Number.isFinite(num)) return '';
  const formatted = vnd.format(num);
  return isNeg ? `-${formatted}` : formatted;
}

/**
 * Detailed parser that extracts absolute amount and detects whether minus sign was present.
 * @param {string | number} raw
 * @returns {{ amount: number, isNegative: boolean } | null}
 */
export function parseAmountDetails(raw) {
  if (raw === null || raw === undefined) return null;
  let str = String(raw).trim().toLowerCase();
  if (!str) return null;

  const isNegative = str.startsWith('-') || str.includes('-');
  str = str.replace(/-/g, '').trim();
  if (!str) return null;

  let amount = 0;
  if (str.endsWith('k')) {
    const numStr = str.slice(0, -1).replace(/\./g, '').replace(',', '.');
    const n = Number(numStr);
    if (Number.isFinite(n) && n > 0) amount = Math.round(n * 1000);
  } else if (str.endsWith('m')) {
    const numStr = str.slice(0, -1).replace(/\./g, '').replace(',', '.');
    const n = Number(numStr);
    if (Number.isFinite(n) && n > 0) amount = Math.round(n * 1000000);
  } else {
    const normalizedDecimal = str.replace(',', '.');
    if (/^\d+[\.,]\d+$/.test(str) && Number(normalizedDecimal) < 1000) {
      const n = Number(normalizedDecimal);
      if (Number.isFinite(n) && n > 0) amount = Math.round(n * 1000);
    } else {
      const cleaned = str.replace(/[^\d]/g, '');
      if (cleaned) {
        let n = Number(cleaned);
        if (Number.isFinite(n) && n > 0) {
          if (n < 1000) n = n * 1000;
          amount = n;
        }
      }
    }
  }

  if (amount <= 0) return null;
  return { amount, isNegative };
}

/**
 * Parse amount input: returns positive number magnitude.
 * @param {string | number} raw
 * @returns {number | null}
 */
export function parseAmount(raw) {
  const details = parseAmountDetails(raw);
  return details ? details.amount : null;
}
