/**
 * Simple Canvas line charts for Score Deck.
 * All three public charts share one renderer (renderLineChart).
 */

const COLORS = ['#e0b45a', '#7cb87c', '#c97c7c', '#7c9ec9', '#c97cc9', '#c9c97c'];
const FONT = '"Be Vietnam Pro", sans-serif';

/**
 * Live charts to redraw after window resize / device rotation.
 * Keyed by canvas; stale (detached) canvases are pruned on registration and resize.
 * @type {Map<HTMLCanvasElement, () => void>}
 */
const activeCharts = new Map();

/**
 * @param {HTMLCanvasElement} canvas
 * @param {() => void} redraw
 */
function registerChart(canvas, redraw) {
  for (const existing of activeCharts.keys()) {
    if (!existing.isConnected) activeCharts.delete(existing);
  }
  activeCharts.set(canvas, redraw);
}

/** @type {ReturnType<typeof setTimeout> | undefined} */
let resizeTimer;

if (typeof window !== 'undefined') {
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      for (const [canvas, redraw] of activeCharts) {
        if (canvas.isConnected) redraw();
        else activeCharts.delete(canvas);
      }
    }, 150);
  });
}

/**
 * Sizes the backing store to CSS pixels × devicePixelRatio so lines stay
 * crisp on retina screens, then returns a ctx that draws in CSS pixels.
 * @param {HTMLCanvasElement} canvas
 */
function setupCanvas(canvas) {
  const dpr = window.devicePixelRatio || 1;
  // Fall back to width/height attributes when the canvas is hidden (clientWidth = 0).
  const cssW = canvas.clientWidth || canvas.width;
  const cssH = canvas.clientHeight || canvas.height;
  const w = Math.round(cssW * dpr);
  const h = Math.round(cssH * dpr);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w: cssW, h: cssH };
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} w
 * @param {number} h
 */
function drawBackground(ctx, w, h) {
  ctx.clearRect(0, 0, w, h);
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#162218');
  grad.addColorStop(1, '#0f1f16');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
}

/**
 * @param {HTMLCanvasElement} canvas
 * @param {string} text
 */
function drawEmpty(canvas, text) {
  const sized = setupCanvas(canvas);
  if (!sized) return;
  const { ctx, w, h } = sized;
  drawBackground(ctx, w, h);
  ctx.fillStyle = 'rgba(149, 173, 150, 0.5)';
  ctx.font = `14px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(text, w / 2, h / 2);
}

/**
 * Traces a smooth curve through the points using monotone cubic interpolation
 * (Fritsch–Carlson). Unlike Catmull-Rom, the curve never overshoots past the
 * actual data values, so peaks stay peaks.
 * @param {CanvasRenderingContext2D} ctx
 * @param {{ x: number, y: number }[]} pts
 */
function traceSmoothPath(ctx, pts) {
  const n = pts.length;
  ctx.moveTo(pts[0].x, pts[0].y);
  if (n < 3) {
    if (n === 2) ctx.lineTo(pts[1].x, pts[1].y);
    return;
  }

  // Secant slopes per interval
  /** @type {number[]} */
  const dxs = [];
  /** @type {number[]} */
  const slopes = [];
  for (let i = 0; i < n - 1; i++) {
    const dx = pts[i + 1].x - pts[i].x || 1e-6;
    dxs.push(dx);
    slopes.push((pts[i + 1].y - pts[i].y) / dx);
  }

  // Tangents: zero at local extremes so the curve can't overshoot
  const tangents = [slopes[0]];
  for (let i = 1; i < n - 1; i++) {
    tangents.push(slopes[i - 1] * slopes[i] <= 0 ? 0 : (slopes[i - 1] + slopes[i]) / 2);
  }
  tangents.push(slopes[n - 2]);

  // Fritsch–Carlson clamp keeps each segment monotone
  for (let i = 0; i < n - 1; i++) {
    if (slopes[i] === 0) {
      tangents[i] = 0;
      tangents[i + 1] = 0;
      continue;
    }
    const a = tangents[i] / slopes[i];
    const b = tangents[i + 1] / slopes[i];
    const s = a * a + b * b;
    if (s > 9) {
      const scale = 3 / Math.sqrt(s);
      tangents[i] = scale * a * slopes[i];
      tangents[i + 1] = scale * b * slopes[i];
    }
  }

  for (let i = 0; i < n - 1; i++) {
    const dx = dxs[i];
    ctx.bezierCurveTo(
      pts[i].x + dx / 3,
      pts[i].y + (tangents[i] * dx) / 3,
      pts[i + 1].x - dx / 3,
      pts[i + 1].y - (tangents[i + 1] * dx) / 3,
      pts[i + 1].x,
      pts[i + 1].y
    );
  }
}

/**
 * @typedef {{ name: string, color: string, values: number[] }} Series
 *
 * @param {HTMLCanvasElement} canvas
 * @param {{
 *   series: Series[],
 *   xs: number[],                 // x position per index (index or timestamp)
 *   formatX?: (x: number) => string, // when set, prints X-axis tick labels
 *   showPoints?: boolean,
 *   legend: 'top' | 'bottom',
 * }} opts
 */
function renderLineChart(canvas, opts) {
  const sized = setupCanvas(canvas);
  if (!sized) return;
  const { ctx, w, h } = sized;
  const { series, xs, formatX, showPoints = false, legend } = opts;

  // Pre-layout wrapped legend rows so padding adapts on narrow mobile screens
  ctx.font = `11px ${FONT}`;
  const legendLeft = padLeftBase();
  const maxLegendW = w - 20 - legendLeft;
  /** @type {{ name: string, color: string, x: number, row: number }[]} */
  const legendItems = [];
  let lx = 0;
  let legendRows = 1;
  for (const s of series) {
    const itemW = ctx.measureText(s.name).width + 26;
    if (lx > 0 && lx + itemW > maxLegendW) {
      lx = 0;
      legendRows += 1;
    }
    legendItems.push({ name: s.name, color: s.color, x: legendLeft + lx, row: legendRows - 1 });
    lx += itemW + 6;
  }

  function padLeftBase() {
    return 50;
  }

  const legendLineH = 16;
  const legendBlockH = legendRows * legendLineH;
  const pad = {
    top: legend === 'top' ? 12 + legendBlockH : 20,
    right: 20,
    bottom: (formatX ? 28 : 12) + (legend === 'bottom' ? legendBlockH + 6 : 6),
    left: legendLeft,
  };
  const cw = w - pad.left - pad.right;
  const ch = h - pad.top - pad.bottom;

  let minY = Infinity;
  let maxY = -Infinity;
  for (const s of series) {
    for (const v of s.values) {
      if (v < minY) minY = v;
      if (v > maxY) maxY = v;
    }
  }
  const range = Math.max(maxY - minY, 1);
  minY -= range * 0.1;
  maxY += range * 0.1;

  const minX = xs[0];
  const maxX = xs[xs.length - 1];
  const spanX = maxX - minX || 1;
  const toX = (x) => pad.left + ((x - minX) / spanX) * cw;
  const toY = (v) => pad.top + ((maxY - v) / (maxY - minY)) * ch;

  drawBackground(ctx, w, h);

  // Y grid + labels
  ctx.strokeStyle = 'rgba(149, 173, 150, 0.2)';
  ctx.lineWidth = 1;
  ctx.font = `10px ${FONT}`;
  ctx.fillStyle = '#95ad96';
  ctx.textAlign = 'right';
  const yTicks = 5;
  for (let i = 0; i <= yTicks; i++) {
    const y = pad.top + (ch * i) / yTicks;
    const val = maxY - ((maxY - minY) * i) / yTicks;
    ctx.beginPath();
    ctx.moveTo(pad.left, y);
    ctx.lineTo(w - pad.right, y);
    ctx.stroke();
    ctx.fillText(Math.round(val).toString(), pad.left - 6, y + 3);
  }

  // Zero line
  if (minY < 0 && maxY > 0) {
    ctx.strokeStyle = 'rgba(224, 180, 90, 0.4)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(pad.left, toY(0));
    ctx.lineTo(w - pad.right, toY(0));
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // X-axis tick labels at real data points (no interpolation between them)
  if (formatX) {
    ctx.textAlign = 'center';
    const count = Math.min(xs.length, 6);
    let lastIdx = -1;
    for (let i = 0; i < count; i++) {
      const idx = Math.round((xs.length - 1) * (i / (count - 1 || 1)));
      if (idx === lastIdx) continue;
      lastIdx = idx;
      ctx.fillText(formatX(xs[idx]), toX(xs[idx]), h - pad.bottom + 15);
    }
  }

  // Lines + points
  for (const s of series) {
    if (s.values.length === 0) continue;
    const pts = s.values.map((v, i) => ({ x: toX(xs[i]), y: toY(v) }));

    ctx.strokeStyle = s.color;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    traceSmoothPath(ctx, pts);
    ctx.stroke();

    if (showPoints) {
      for (const p of pts) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
        ctx.fillStyle = s.color;
        ctx.fill();
        ctx.strokeStyle = '#0f1f16';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
  }

  // Wrapped Legend
  ctx.font = `11px ${FONT}`;
  ctx.textAlign = 'left';
  const legendStartY = legend === 'top' ? 14 : h - legendBlockH + 10;
  for (const item of legendItems) {
    const ly = legendStartY + item.row * legendLineH;
    ctx.fillStyle = item.color;
    ctx.fillRect(item.x, ly - 8, 9, 9);
    ctx.fillStyle = '#eef5ea';
    ctx.fillText(item.name, item.x + 13, ly);
  }
}

/**
 * @param {{ id: string, name: string }[]} members
 * @param {(memberId: string) => number[]} valuesOf
 * @returns {Series[]}
 */
function buildSeries(members, valuesOf) {
  return members.map((m, i) => ({
    name: m.name,
    color: COLORS[i % COLORS.length],
    values: valuesOf(m.id),
  }));
}

/**
 * 1. Score chart within a single session.
 * mode 'total': running total after each round (điểm tổng qua thời gian).
 * mode 'round': raw score of each round.
 * @param {HTMLCanvasElement} canvas
 * @param {any} session
 * @param {any} store
 * @param {'total' | 'round'} [mode]
 */
export function drawSessionScoreChart(canvas, session, store, mode = 'total') {
  registerChart(canvas, () => drawSessionScoreChart(canvas, session, store, mode));
  const rounds = session.rounds || [];
  if (rounds.length === 0) {
    drawEmpty(canvas, 'Chưa có vòng chơi');
    return;
  }
  const members = store.members.filter((m) => session.memberIds.includes(m.id));
  if (members.length === 0) return;

  renderLineChart(canvas, {
    series: buildSeries(members, (id) => {
      let sum = 0;
      return rounds.map((r) => {
        const v = r.scores?.[id] ?? 0;
        return mode === 'total' ? (sum += v) : v;
      });
    }),
    xs: rounds.map((_, i) => i),
    formatX: (x) => `V${x + 1}`,
    showPoints: rounds.length <= 20,
    legend: 'bottom',
  });
}

/** @param {number} t */
function formatDayMonth(t) {
  const d = new Date(t);
  return `${d.getDate()}/${d.getMonth() + 1}`;
}

/**
 * 2. Cumulative score trend across all sessions over time.
 * @param {HTMLCanvasElement} canvas
 * @param {any} store
 * @param {string} [filterMemberId]
 */
export function drawCumulativeScoreChart(canvas, store, filterMemberId = 'all') {
  registerChart(canvas, () => drawCumulativeScoreChart(canvas, store, filterMemberId));
  const sessions = [...(store.scoreSessions || [])].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );
  if (sessions.length === 0) {
    drawEmpty(canvas, 'Chưa có phiên điểm');
    return;
  }

  const memberIdSet = new Set(sessions.flatMap((s) => s.memberIds || []));
  let members = store.members.filter((m) => memberIdSet.has(m.id));
  if (filterMemberId && filterMemberId !== 'all') {
    members = members.filter((m) => m.id === filterMemberId);
  }
  if (members.length === 0) {
    drawEmpty(canvas, 'Không có dữ liệu điểm cho thành viên này');
    return;
  }

  /** @type {Map<string, number[]>} */
  const seriesMap = new Map(members.map((m) => [m.id, []]));
  /** @type {Map<string, number>} */
  const cumulative = new Map(members.map((m) => [m.id, 0]));
  for (const s of sessions) {
    for (const [mid, val] of Object.entries(s.totals || {})) {
      if (cumulative.has(mid)) cumulative.set(mid, cumulative.get(mid) + val);
    }
    for (const m of members) seriesMap.get(m.id).push(cumulative.get(m.id));
  }

  renderLineChart(canvas, {
    series: buildSeries(members, (id) => seriesMap.get(id)),
    xs: sessions.map((s) => new Date(s.createdAt).getTime()),
    formatX: formatDayMonth,
    showPoints: true,
    legend: 'top',
  });
}

/**
 * 3. Open-debt balance per debt session over time.
 * @param {HTMLCanvasElement} canvas
 * @param {any} store
 * @param {string} [filterMemberId]
 */
export function drawDebtTrendChart(canvas, store, filterMemberId = 'all') {
  registerChart(canvas, () => drawDebtTrendChart(canvas, store, filterMemberId));
  const debtSessions = [...(store.debtSessions || [])].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );
  if (debtSessions.length === 0) {
    drawEmpty(canvas, 'Chưa có phiên nợ');
    return;
  }

  const memberIdSet = new Set(debtSessions.flatMap((s) => s.memberIds || []));
  let members = store.members.filter((m) => memberIdSet.has(m.id));
  if (filterMemberId && filterMemberId !== 'all') {
    members = members.filter((m) => m.id === filterMemberId);
  }
  if (members.length === 0) {
    drawEmpty(canvas, 'Không có dữ liệu nợ cho thành viên này');
    return;
  }

  // One pass over all notes instead of filtering per session × member.
  /** @type {Map<string, Map<string, number>>} sessionId -> memberId -> net */
  const netBySession = new Map();
  for (const d of store.debtNotes) {
    if (d.status !== 'open') continue;
    let perMember = netBySession.get(d.sessionId);
    if (!perMember) {
      perMember = new Map();
      netBySession.set(d.sessionId, perMember);
    }
    const delta = d.direction === 'owed' ? d.amount : -d.amount;
    perMember.set(d.memberId, (perMember.get(d.memberId) || 0) + delta);
  }

  renderLineChart(canvas, {
    series: buildSeries(members, (id) =>
      debtSessions.map((s) => netBySession.get(s.id)?.get(id) || 0)
    ),
    xs: debtSessions.map((s) => new Date(s.createdAt).getTime()),
    formatX: formatDayMonth,
    showPoints: true,
    legend: 'top',
  });
}

/**
 * 4. Member summary bar chart comparing total score and open net debt balance.
 * @param {HTMLCanvasElement} canvas
 * @param {any} store
 * @param {string} [filterMemberId]
 */
export function drawMemberSummaryBarChart(canvas, store, filterMemberId = 'all') {
  registerChart(canvas, () => drawMemberSummaryBarChart(canvas, store, filterMemberId));
  let members = store.members || [];
  if (filterMemberId && filterMemberId !== 'all') {
    members = members.filter((m) => m.id === filterMemberId);
  }
  if (members.length === 0) {
    drawEmpty(canvas, 'Chưa có dữ liệu thành viên');
    return;
  }

  const sized = setupCanvas(canvas);
  if (!sized) return;
  const { ctx, w, h } = sized;

  // Aggregate scores and open debts in single passes: O(S + D) instead of O(M * (S + D)).
  /** @type {Map<string, number>} */
  const scoreByMember = new Map();
  for (const s of store.scoreSessions || []) {
    if (!s.totals) continue;
    for (const [mid, val] of Object.entries(s.totals)) {
      scoreByMember.set(mid, (scoreByMember.get(mid) || 0) + val);
    }
  }
  /** @type {Map<string, number>} */
  const debtByMember = new Map();
  for (const d of store.debtNotes || []) {
    if (d.status !== 'open') continue;
    const delta = d.direction === 'owed' ? d.amount : -d.amount;
    debtByMember.set(d.memberId, (debtByMember.get(d.memberId) || 0) + delta);
  }

  const data = members.map((m) => ({
    name: m.name,
    scoreSum: scoreByMember.get(m.id) || 0,
    debtNet: debtByMember.get(m.id) || 0,
  }));

  drawBackground(ctx, w, h);

  const pad = { top: 35, right: 20, bottom: 35, left: 20 };
  const cw = w - pad.left - pad.right;
  const ch = h - pad.top - pad.bottom;

  const barCount = data.length;
  if (barCount === 0) return;

  const groupWidth = cw / barCount;
  const barWidth = Math.min(Math.max(groupWidth * 0.28, 14), 28);
  const zeroY = pad.top + ch / 2;

  let maxScore = Math.max(...data.map((d) => Math.abs(d.scoreSum)), 10);
  let maxDebt = Math.max(...data.map((d) => Math.abs(d.debtNet / 1000)), 10);

  // Baseline
  ctx.strokeStyle = 'rgba(224, 180, 90, 0.4)';
  ctx.setLineDash([3, 3]);
  ctx.beginPath();
  ctx.moveTo(pad.left, zeroY);
  ctx.lineTo(w - pad.right, zeroY);
  ctx.stroke();
  ctx.setLineDash([]);

  data.forEach((d, i) => {
    const cx = pad.left + groupWidth * i + groupWidth / 2;

    // Score bar
    const scoreH = (d.scoreSum / maxScore) * (ch / 2.5);
    ctx.fillStyle = d.scoreSum >= 0 ? '#7cb87c' : '#c97c7c';
    const scoreY = scoreH >= 0 ? zeroY - scoreH : zeroY;
    ctx.fillRect(cx - barWidth - 2, scoreY, barWidth, Math.max(Math.abs(scoreH), 2));

    // Score label on top/bottom of bar
    ctx.font = `10px ${FONT}`;
    ctx.fillStyle = d.scoreSum >= 0 ? '#7cb87c' : '#c97c7c';
    ctx.textAlign = 'center';
    ctx.fillText(`${d.scoreSum > 0 ? '+' : ''}${d.scoreSum}`, cx - barWidth / 2 - 2, scoreH >= 0 ? scoreY - 4 : scoreY + Math.abs(scoreH) + 12);

    // Debt net bar (in 1000s for scale)
    const debtScaled = d.debtNet / 1000;
    const debtH = (debtScaled / maxDebt) * (ch / 2.5);
    ctx.fillStyle = d.debtNet >= 0 ? '#e0b45a' : '#7c9ec9';
    const debtY = debtH >= 0 ? zeroY - debtH : zeroY;
    ctx.fillRect(cx + 2, debtY, barWidth, Math.max(Math.abs(debtH), 2));

    // Debt label
    ctx.fillStyle = d.debtNet >= 0 ? '#e0b45a' : '#7c9ec9';
    const debtText = d.debtNet === 0 ? '0' : `${d.debtNet > 0 ? '+' : ''}${Math.round(debtScaled)}k`;
    ctx.fillText(debtText, cx + barWidth / 2 + 2, debtH >= 0 ? debtY - 4 : debtY + Math.abs(debtH) + 12);

    // Member Name
    ctx.font = `bold 11px ${FONT}`;
    ctx.fillStyle = '#eef5ea';
    ctx.fillText(d.name, cx, h - 8);
  });

  // Legend at top
  ctx.font = `11px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#7cb87c';
  ctx.fillRect(pad.left + 10, 10, 10, 10);
  ctx.fillStyle = '#eef5ea';
  ctx.fillText('Điểm tích lũy', pad.left + 25, 18);

  ctx.fillStyle = '#e0b45a';
  ctx.fillRect(pad.left + 130, 10, 10, 10);
  ctx.fillStyle = '#eef5ea';
  ctx.fillText('Dư nợ ròng (k VNĐ)', pad.left + 145, 18);
}
