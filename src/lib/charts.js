/**
 * Simple Canvas line charts for Score Deck.
 * All three public charts share one renderer (renderLineChart).
 */

const COLORS = ['#e0b45a', '#7cb87c', '#c97c7c', '#7c9ec9', '#c97cc9', '#c9c97c'];
const FONT = '"Be Vietnam Pro", sans-serif';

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
 * Traces a smooth curve through the points (Catmull-Rom converted to cubic
 * Bézier). Falls back to a straight line when there are only 2 points.
 * @param {CanvasRenderingContext2D} ctx
 * @param {{ x: number, y: number }[]} pts
 */
function traceSmoothPath(ctx, pts) {
  ctx.moveTo(pts[0].x, pts[0].y);
  if (pts.length === 2) {
    ctx.lineTo(pts[1].x, pts[1].y);
    return;
  }
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] || p2;
    ctx.bezierCurveTo(
      p1.x + (p2.x - p0.x) / 6,
      p1.y + (p2.y - p0.y) / 6,
      p2.x - (p3.x - p1.x) / 6,
      p2.y - (p3.y - p1.y) / 6,
      p2.x,
      p2.y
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

  const pad = {
    top: legend === 'top' ? 26 : 20,
    right: 20,
    bottom: (formatX ? 36 : 16) + (legend === 'bottom' ? 14 : 0),
    left: 50,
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

  // Legend
  ctx.font = `11px ${FONT}`;
  ctx.textAlign = 'left';
  let legendX = pad.left;
  const legendY = legend === 'top' ? 14 : h - 4;
  for (const s of series) {
    ctx.fillStyle = s.color;
    ctx.fillRect(legendX, legendY - 8, 9, 9);
    ctx.fillStyle = '#eef5ea';
    ctx.fillText(s.name, legendX + 13, legendY);
    legendX += ctx.measureText(s.name).width + 32;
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
 */
export function drawCumulativeScoreChart(canvas, store) {
  const sessions = [...(store.scoreSessions || [])].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );
  if (sessions.length === 0) {
    drawEmpty(canvas, 'Chưa có phiên điểm');
    return;
  }

  const memberIdSet = new Set(sessions.flatMap((s) => s.memberIds || []));
  const members = store.members.filter((m) => memberIdSet.has(m.id));
  if (members.length === 0) return;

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
 */
export function drawDebtTrendChart(canvas, store) {
  const debtSessions = [...(store.debtSessions || [])].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );
  if (debtSessions.length === 0) {
    drawEmpty(canvas, 'Chưa có phiên nợ');
    return;
  }

  const memberIdSet = new Set(debtSessions.flatMap((s) => s.memberIds || []));
  const members = store.members.filter((m) => memberIdSet.has(m.id));
  if (members.length === 0) return;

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
