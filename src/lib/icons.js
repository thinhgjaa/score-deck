/** Shared inline SVG icons (currentColor). */

const PATHS = {
  members:
    'M12 12a4 4 0 1 0-4-4 4 4 0 0 0 4 4Zm0 2c-4 0-8 2-8 4.5V20h16v-1.5C20 16 16 14 12 14Z',
  scores:
    'M4 4h7v7H4Zm9 0h7v7h-7ZM4 13h7v7H4Zm9 3h3v1h-2v2h-1v-2h-2v-1h2v-2h1Zm4 0h3v1h-3Zm0 3h3v1h-3Z',
  debts:
    'M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2Zm1 15h-2v-2h2Zm0-4h-2V7h2Z',
  history:
    'M13 3a9 9 0 1 0 8.94 8H20a7 7 0 1 1-2.05-4.95L15 9h6V3l-2.2 2.2A8.96 8.96 0 0 0 13 3Zm-1 4v6l4.5 2.7.8-1.3-3.8-2.25V7Z',
  session:
    'M3 5h18v2H3Zm2 4h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2Zm2 3v2h4v-2Zm6 0v2h4v-2Zm-6 4v2h10v-2Z',
};

/**
 * @param {keyof typeof PATHS} name
 * @param {string} [className]
 */
export function iconSvg(name, className = 'page-ico') {
  const d = PATHS[name];
  if (!d) return '';
  return `<svg class="${className}" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="${d}"/></svg>`;
}

/**
 * @param {keyof typeof PATHS} name
 * @param {string} title
 */
export function pageHeading(name, title) {
  return `
    <div class="page-title">
      <span class="page-title__icon" aria-hidden="true">${iconSvg(name)}</span>
      <h2 tabindex="-1">${title}</h2>
    </div>`;
}

export const PAGE_TITLES = {
  members: 'Thành viên · Score Deck',
  scores: 'Điểm bài · Score Deck',
  debts: 'Nợ tiền · Score Deck',
  history: 'Lịch sử · Score Deck',
};
