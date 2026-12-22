import { sortByUpdatedDesc, sumDebtTotals } from '../data/models.js';
import { pageHeading } from '../lib/icons.js';
import {
  clearStore,
  downloadBackup,
  importStore,
  loadStore,
  memberNameMap,
  parseImportJson,
  updateStore,
} from '../lib/storage.js';
import { formatVnd } from '../lib/money.js';
import { escapeHtml, formatDateTime, on, showToast } from '../lib/ui.js';
import { resetScoresUiState, setEditingScoreSession } from './scores.js';
import {
  drawCumulativeScoreChart,
  drawDebtTrendChart,
  drawMemberSummaryBarChart,
} from '../lib/charts.js';
import { resetDebtsUiState, setEditingDebt } from './debts.js';
import { resetMembersUiState } from './members.js';

/** @type {'scores' | 'debts'} */
let tab = 'scores';
let filterMemberId = 'all';
let chartsOpen = false;

/** Reset ephemeral UI after wipe / import */
export function resetHistoryUiState() {
  tab = 'scores';
  filterMemberId = 'all';
  chartsOpen = false;
}

function resetAllUiState() {
  resetScoresUiState();
  resetDebtsUiState();
  resetMembersUiState();
  resetHistoryUiState();
}

/**
 * @param {HTMLElement} root
 * @param {{ onChange: () => void, navigate: (hash: string) => void }} ctx
 */
export function renderHistory(root, ctx) {
  const store = loadStore();
  const names = memberNameMap(store.members);
  const nameOf = (id) => names.get(id) || '?';
  const allSessions = sortByUpdatedDesc(store.scoreSessions);
  const allDebtSessions = sortByUpdatedDesc(store.debtSessions || []);

  const sessions = allSessions.filter((s) => {
    if (filterMemberId === 'all') return true;
    return (s.memberIds || []).includes(filterMemberId);
  });

  const debtSessions = allDebtSessions.filter((s) => {
    if (filterMemberId === 'all') return true;
    return (s.memberIds || []).includes(filterMemberId);
  });

  /** @type {Map<string, typeof store.debtNotes>} Notes grouped once instead of filtering per session */
  const notesBySession = new Map();
  for (const d of store.debtNotes) {
    const list = notesBySession.get(d.sessionId);
    if (list) list.push(d);
    else notesBySession.set(d.sessionId, [d]);
  }

  root.innerHTML = `
    <section class="panel">
      ${pageHeading('history', 'Lịch sử')}
      <p class="muted">Xem lại, lọc theo thành viên, xem biểu đồ hoặc dọn dữ liệu máy này.</p>

      <div class="history-filter-row">
        <label class="history-filter-label">
          <span>Lọc theo thành viên:</span>
          <select id="history-member-filter" class="history-filter-select">
            <option value="all" ${filterMemberId === 'all' ? 'selected' : ''}>Tất cả thành viên (${store.members.length})</option>
            ${store.members
              .map(
                (m) =>
                  `<option value="${m.id}" ${filterMemberId === m.id ? 'selected' : ''}>${escapeHtml(m.name)}</option>`
              )
              .join('')}
          </select>
        </label>
      </div>

      <div class="tabs" role="tablist" aria-label="Loại lịch sử">
        <button type="button" class="tab ${tab === 'scores' ? 'is-active' : ''}" role="tab" aria-selected="${tab === 'scores'}" aria-controls="history-panel" id="tab-scores" data-tab="scores">Phiên điểm (${sessions.length})</button>
        <button type="button" class="tab ${tab === 'debts' ? 'is-active' : ''}" role="tab" aria-selected="${tab === 'debts'}" aria-controls="history-panel" id="tab-debts" data-tab="debts">Phiên nợ (${debtSessions.length})</button>
      </div>

      <div class="tab-panel" id="history-panel" role="tabpanel" aria-labelledby="${tab === 'scores' ? 'tab-scores' : 'tab-debts'}">
        ${
          tab === 'scores'
            ? sessions.length === 0
              ? `<p class="empty">Chưa có phiên điểm${filterMemberId !== 'all' ? ' của thành viên này' : ''}. <a class="inline-link" href="#/scores">Tạo phiên mới</a></p>`
              : `<ul class="list">${sessions
                  .map((s) => {
                    const playerNames = s.memberIds.map((id) => nameOf(id)).join(', ');
                    const totals = s.memberIds
                      .map((id) => `${nameOf(id)}: ${s.totals?.[id] ?? 0}`)
                      .join(' · ');
                    return `
                    <li class="list-item list-item--stack" data-score-id="${s.id}">
                      <div>
                        <div class="list-item__name">${escapeHtml(s.title || 'Phiên không tên')}</div>
                        <div class="muted small">${formatDateTime(s.updatedAt)} · ${escapeHtml(playerNames)}</div>
                        <div class="muted small">${escapeHtml(totals)}</div>
                      </div>
                      <div class="list-item__actions">
                        <button type="button" class="btn btn-ghost" data-action="open-score">Chi tiết</button>
                        <button type="button" class="btn btn-danger" data-action="del-score">Xóa</button>
                      </div>
                    </li>`;
                  })
                  .join('')}</ul>`
            : debtSessions.length === 0
              ? `<p class="empty">Chưa có phiên nợ${filterMemberId !== 'all' ? ' của thành viên này' : ''}. <a class="inline-link" href="#/debts">Tạo phiên nợ</a></p>`
              : `<ul class="list">${debtSessions
                  .map((s) => {
                    const notes = notesBySession.get(s.id) || [];
                    const { myOwe, theyOwe, openCount: openN } = sumDebtTotals(notes);
                    const playerNames = s.memberIds.map((id) => nameOf(id)).join(', ');
                    return `
                    <li class="list-item list-item--stack" data-debt-session-id="${s.id}">
                      <div>
                        <div class="list-item__name">${escapeHtml(s.title || 'Phiên không tên')}</div>
                        <div class="muted small">${formatDateTime(s.updatedAt)} · ${escapeHtml(playerNames)}</div>
                        <div class="muted small">${notes.length} giao dịch · ${openN} còn nợ · tôi nợ ${formatVnd(myOwe)} · được nợ ${formatVnd(theyOwe)}</div>
                      </div>
                      <div class="list-item__actions">
                        <button type="button" class="btn btn-ghost" data-action="open-debt">Chi tiết</button>
                        <button type="button" class="btn btn-danger" data-action="del-debt">Xóa</button>
                      </div>
                    </li>`;
                  })
                  .join('')}</ul>`
        }
      </div>

      <details class="chart-card history-charts" id="history-charts-details" ${chartsOpen ? 'open' : ''}>
        <summary>Biểu đồ tổng kết &amp; xu hướng</summary>
        <h3 class="subhead">Tổng kết thành viên</h3>
        <canvas id="member-summary-chart" class="history-chart-canvas" width="600" height="220"></canvas>

        <h3 class="subhead">Xu hướng điểm tích lũy</h3>
        <canvas id="score-trend" class="history-chart-canvas" width="600" height="220"></canvas>

        <h3 class="subhead">Xu hướng nợ tích lũy</h3>
        <canvas id="debt-trend" class="history-chart-canvas" width="600" height="220"></canvas>
      </details>

      <div class="data-tools">
        <h3 class="subhead">Dữ liệu máy này</h3>
        <p class="muted small">Export trước khi đổi máy hoặc xoá sạch.</p>
        <div class="btn-row wrap">
          <button type="button" class="btn btn-primary" id="export-btn">Export JSON</button>
          <label class="btn btn-ghost file-btn">
            Import JSON
            <input type="file" id="import-file" accept="application/json,.json" hidden />
          </label>
          <button type="button" class="btn btn-danger" id="wipe-btn">Xóa toàn bộ data</button>
        </div>
      </div>
    </section>
  `;

  root.querySelector('#history-member-filter')?.addEventListener('change', (e) => {
    filterMemberId = /** @type {HTMLSelectElement} */ (e.target).value;
    ctx.onChange();
  });

  on(root, 'click', '[data-tab]', (_e, btn) => {
    tab = /** @type {'scores'|'debts'} */ (btn.getAttribute('data-tab'));
    ctx.onChange();
  });

  on(root, 'click', '#history-panel button[data-action]', (_e, btn) => {
    const action = btn.getAttribute('data-action');
    const scoreId = btn.closest('[data-score-id]')?.getAttribute('data-score-id');
    const debtSessionId = btn
      .closest('[data-debt-session-id]')
      ?.getAttribute('data-debt-session-id');

    if (action === 'open-score' && scoreId) {
      ctx.navigate(`#/scores/${scoreId}`);
      return;
    }
    if (action === 'del-score' && scoreId) {
      if (!confirm('Xóa phiên điểm này?')) return;
      const { ok } = updateStore((s) => {
        s.scoreSessions = s.scoreSessions.filter((x) => x.id !== scoreId);
      });
      if (!ok) return;
      showToast('Đã xóa phiên.');
      ctx.onChange();
      return;
    }
    if (action === 'open-debt' && debtSessionId) {
      setEditingDebt(null);
      ctx.navigate(`#/debts/${debtSessionId}`);
      return;
    }
    if (action === 'del-debt' && debtSessionId) {
      if (!confirm('Xóa phiên nợ và toàn bộ giao dịch trong phiên?')) return;
      const { ok } = updateStore((s) => {
        s.debtSessions = (s.debtSessions || []).filter((x) => x.id !== debtSessionId);
        s.debtNotes = s.debtNotes.filter((x) => x.sessionId !== debtSessionId);
      });
      if (!ok) return;
      showToast('Đã xóa phiên nợ.');
      ctx.onChange();
    }
  });

  const drawAllCharts = () => {
    const summaryCanvas = /** @type {HTMLCanvasElement | null} */ (
      root.querySelector('#member-summary-chart')
    );
    if (summaryCanvas) drawMemberSummaryBarChart(summaryCanvas, store, filterMemberId);

    const scoreCanvas = /** @type {HTMLCanvasElement | null} */ (root.querySelector('#score-trend'));
    if (scoreCanvas) drawCumulativeScoreChart(scoreCanvas, store, filterMemberId);

    const debtCanvas = /** @type {HTMLCanvasElement | null} */ (root.querySelector('#debt-trend'));
    if (debtCanvas) drawDebtTrendChart(debtCanvas, store, filterMemberId);
  };

  const chartsDetails = /** @type {HTMLDetailsElement | null} */ (
    root.querySelector('#history-charts-details')
  );
  if (chartsOpen) drawAllCharts();
  chartsDetails?.addEventListener('toggle', () => {
    chartsOpen = chartsDetails.open;
    if (chartsOpen) drawAllCharts();
  });

  root.querySelector('#export-btn')?.addEventListener('click', () => {
    downloadBackup();
    showToast('Đã tải file backup.');
  });

  root.querySelector('#import-file')?.addEventListener('change', async (e) => {
    const input = /** @type {HTMLInputElement} */ (e.target);
    const file = input.files?.[0];
    if (!file) return;
    const text = await file.text();
    const result = parseImportJson(text);
    if (!result.ok) {
      showToast(result.error, 'err');
      input.value = '';
      return;
    }
    if (!confirm('Import sẽ GHI ĐÈ toàn bộ data hiện tại. Tiếp tục?')) {
      input.value = '';
      return;
    }
    const saved = importStore(result.store);
    if (!saved.ok) {
      input.value = '';
      return;
    }
    resetAllUiState();
    setEditingScoreSession(null);
    setEditingDebt(null);
    if (result.warnings.length) {
      showToast(`Đã import — bỏ qua ${result.warnings.join(', ')}.`, 'err');
    } else {
      showToast('Đã import data.');
    }
    input.value = '';
    ctx.navigate('#/history');
  });

  root.querySelector('#wipe-btn')?.addEventListener('click', () => {
    if (!confirm('XOÁ TOÀN BỘ thành viên, phiên điểm và ghi nợ trên máy này?')) return;
    if (!confirm('Xác nhận lần nữa — không hoàn tác được trừ khi bạn đã export.')) return;
    clearStore();
    resetAllUiState();
    setEditingScoreSession(null);
    setEditingDebt(null);
    showToast('Đã xoá toàn bộ data.');
    ctx.navigate('#/members');
  });
}
