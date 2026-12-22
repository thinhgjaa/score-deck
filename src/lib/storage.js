import {
  calcTotals,
  createDebtSession,
  DEFAULT_CUSTOM_CHIPS,
  emptyStore,
  normalizeDebtNote,
  normalizeDebtSession,
} from '../data/models.js';

export const STORAGE_KEY = 'score-deck:v1';
const LEGACY_CHIPS_KEY = 'score-deck:custom-chips';

/** @type {ReturnType<typeof emptyStore> | null} */
let cache = null;

/** @type {Set<() => void>} */
const listeners = new Set();

function isArray(v) {
  return Array.isArray(v);
}

/** @param {unknown} value */
function clone(value) {
  if (typeof structuredClone === 'function') return structuredClone(value);
  return JSON.parse(JSON.stringify(value));
}

/**
 * @param {unknown} data
 * @returns {boolean}
 */
export function isValidStore(data) {
  if (!data || typeof data !== 'object') return false;
  const d = /** @type {Record<string, unknown>} */ (data);
  return isArray(d.members) && isArray(d.scoreSessions) && isArray(d.debtNotes);
}

/**
 * @param {unknown} m
 */
function normalizeMember(m) {
  if (!m || typeof m !== 'object') return null;
  if (typeof m.id !== 'string' || typeof m.name !== 'string' || !m.name.trim()) return null;
  return {
    id: m.id,
    name: m.name.trim(),
    createdAt: typeof m.createdAt === 'string' ? m.createdAt : new Date().toISOString(),
  };
}

/**
 * @param {unknown} raw
 * @param {string[]} memberIds
 */
function normalizeRound(raw, memberIds) {
  if (!raw || typeof raw !== 'object') return null;
  const src =
    /** @type {{ scores?: Record<string, unknown> }} */ (raw).scores &&
    typeof /** @type {{ scores?: unknown }} */ (raw).scores === 'object'
      ? /** @type {{ scores: Record<string, unknown> }} */ (raw).scores
      : {};
  /** @type {Record<string, number>} */
  const scores = {};
  for (const id of memberIds) {
    const v = Number(src[id]);
    scores[id] = Number.isFinite(v) && Number.isInteger(v) ? v : 0;
  }
  return { scores };
}

/**
 * @param {unknown} s
 */
function normalizeSession(s) {
  if (!s || typeof s !== 'object') return null;
  if (typeof s.id !== 'string') return null;
  const memberIds = Array.isArray(s.memberIds)
    ? s.memberIds.filter((id) => typeof id === 'string')
    : [];
  if (memberIds.length < 2) return null;
  const rounds = Array.isArray(s.rounds)
    ? s.rounds.map((r) => normalizeRound(r, memberIds)).filter(Boolean)
    : [];
  return {
    id: s.id,
    title: typeof s.title === 'string' ? s.title : '',
    memberIds,
    rounds,
    totals: calcTotals(rounds, memberIds),
    createdAt: typeof s.createdAt === 'string' ? s.createdAt : new Date().toISOString(),
    updatedAt: typeof s.updatedAt === 'string' ? s.updatedAt : new Date().toISOString(),
  };
}

function normalizeCustomChips(raw) {
  if (Array.isArray(raw)) {
    const valid = [...new Set(raw.map(Number).filter((n) => Number.isFinite(n) && n > 0))].sort(
      (a, b) => a - b
    );
    if (valid.length > 0) return valid;
  }
  try {
    const legacy = localStorage.getItem(LEGACY_CHIPS_KEY);
    if (legacy) {
      const parsed = JSON.parse(legacy);
      if (Array.isArray(parsed)) {
        const valid = [
          ...new Set(parsed.map(Number).filter((n) => Number.isFinite(n) && n > 0)),
        ].sort((a, b) => a - b);
        if (valid.length > 0) return valid;
      }
    }
  } catch {
    /* ignore */
  }
  return [...DEFAULT_CUSTOM_CHIPS];
}

/** @returns {ReturnType<typeof emptyStore>} */
function hydrateFromParsed(parsed) {
  const members = parsed.members.map(normalizeMember).filter(Boolean);
  const scoreSessions = parsed.scoreSessions.map(normalizeSession).filter(Boolean);
  let debtSessions = Array.isArray(parsed.debtSessions)
    ? parsed.debtSessions.map(normalizeDebtSession).filter(Boolean)
    : [];
  let debtNotes = parsed.debtNotes.map(normalizeDebtNote).filter(Boolean);

  const sessionIds = new Set(debtSessions.map((s) => s.id));
  const orphans = debtNotes.filter((d) => !d.sessionId || !sessionIds.has(d.sessionId));
  if (orphans.length) {
    const memberIds = [...new Set(orphans.map((d) => d.memberId))];
    const fallbackIds =
      memberIds.length > 0 ? memberIds : members.slice(0, 1).map((m) => m.id);
    if (fallbackIds.length >= 1) {
      const legacy = createDebtSession({
        title: 'Nợ cũ',
        memberIds: fallbackIds,
      });
      debtSessions = [legacy, ...debtSessions];
      const lid = legacy.id;
      debtNotes = debtNotes.map((d) =>
        !d.sessionId || !sessionIds.has(d.sessionId) ? { ...d, sessionId: lid } : d
      );
    }
  }

  return {
    appMeta: { version: 3, ...(parsed.appMeta || {}) },
    members,
    scoreSessions,
    debtSessions,
    debtNotes,
    customChips: normalizeCustomChips(parsed.customChips),
  };
}

function writeDisk(store) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    return { ok: true };
  } catch (err) {
    const msg =
      err && typeof err === 'object' && 'name' in err && err.name === 'QuotaExceededError'
        ? 'Bộ nhớ máy đầy — không lưu được. Hãy export rồi xóa bớt data.'
        : 'Không lưu được dữ liệu trên máy này (có thể đang chặn localStorage).';
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('score-deck:storage-error', { detail: msg }));
    }
    return { ok: false, error: msg };
  }
}

/** @returns {{ store: ReturnType<typeof emptyStore>, needsWrite: boolean }} */
function readDisk() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { store: emptyStore(), needsWrite: false };
    const parsed = JSON.parse(raw);
    if (!isValidStore(parsed)) return { store: emptyStore(), needsWrite: false };
    const hydrated = hydrateFromParsed(parsed);
    const versionBumped = !parsed.appMeta || parsed.appMeta.version !== hydrated.appMeta.version;
    const repairedSessions =
      !Array.isArray(parsed.debtSessions) ||
      hydrated.debtSessions.length !== parsed.debtSessions.length;
    return { store: hydrated, needsWrite: versionBumped || repairedSessions };
  } catch {
    return { store: emptyStore(), needsWrite: false };
  }
}

function notify() {
  listeners.forEach((fn) => {
    try {
      fn();
    } catch {
      /* ignore */
    }
  });
}

/** @param {() => void} fn */
export function subscribeStore(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** @returns {ReturnType<typeof emptyStore>} */
export function loadStore() {
  if (!cache) {
    const { store, needsWrite } = readDisk();
    cache = store;
    if (needsWrite) writeDisk(cache);
  }
  return cache;
}

export function invalidateCache() {
  cache = null;
}

/**
 * Only updates cache when write succeeds.
 * @param {ReturnType<typeof emptyStore>} store
 */
export function saveStore(store) {
  const result = writeDisk(store);
  if (result.ok) cache = store;
  return result;
}

/**
 * Mutates a clone; rolls back if disk write fails (cache stays pristine).
 * @param {(store: ReturnType<typeof emptyStore>) => void} mutator
 */
export function updateStore(mutator) {
  const current = loadStore();
  const next = clone(current);
  mutator(next);
  const result = writeDisk(next);
  if (!result.ok) {
    return { store: current, ok: false };
  }
  cache = next;
  return { store: next, ok: true };
}

export function clearStore() {
  try {
    localStorage.removeItem(LEGACY_CHIPS_KEY);
  } catch {
    /* ignore */
  }
  const store = emptyStore();
  saveStore(store);
  return store;
}

/** @returns {string} */
export function exportStoreJson() {
  return JSON.stringify(loadStore(), null, 2);
}

/**
 * @param {string} jsonText
 * @returns {{ ok: true, store: ReturnType<typeof emptyStore>, warnings: string[] } | { ok: false, error: string }}
 */
export function parseImportJson(jsonText) {
  try {
    const parsed = JSON.parse(jsonText);
    if (!isValidStore(parsed)) {
      return { ok: false, error: 'File không đúng định dạng Score Deck.' };
    }
    const rawMembers = parsed.members.length;
    const rawSessions = parsed.scoreSessions.length;
    const rawDebtSessions = Array.isArray(parsed.debtSessions) ? parsed.debtSessions.length : 0;
    const rawDebts = parsed.debtNotes.length;
    const store = hydrateFromParsed(parsed);
    /** @type {string[]} */
    const warnings = [];
    const dropM = rawMembers - store.members.length;
    const dropS = rawSessions - store.scoreSessions.length;
    const dropDs = rawDebtSessions > 0 ? rawDebtSessions - store.debtSessions.length : 0;
    const dropD = rawDebts - store.debtNotes.length;
    if (dropM > 0) warnings.push(`${dropM} thành viên`);
    if (dropS > 0) warnings.push(`${dropS} phiên điểm`);
    if (dropDs > 0) warnings.push(`${dropDs} phiên nợ`);
    if (dropD > 0) warnings.push(`${dropD} ghi nợ`);
    return { ok: true, store, warnings };
  } catch {
    return { ok: false, error: 'Không đọc được file JSON.' };
  }
}

/** @param {ReturnType<typeof emptyStore>} store */
export function importStore(store) {
  const result = saveStore(store);
  if (result.ok) notify();
  return result;
}

export function downloadBackup() {
  const json = exportStoreJson();
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `score-deck-backup-${date}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * @param {ReturnType<typeof emptyStore>} store
 * @param {string} memberId
 */
export function memberIsUsed(store, memberId) {
  const inScores = store.scoreSessions.some((s) => s.memberIds?.includes(memberId));
  const inDebtSessions = (store.debtSessions || []).some((s) => s.memberIds?.includes(memberId));
  const inDebts = store.debtNotes.some((d) => d.memberId === memberId);
  return inScores || inDebtSessions || inDebts;
}

/**
 * @param {{ id: string, name: string }[]} members
 * @returns {Map<string, string>}
 */
export function memberNameMap(members) {
  return new Map(members.map((m) => [m.id, m.name]));
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== STORAGE_KEY) return;
    invalidateCache();
    notify();
  });
}
