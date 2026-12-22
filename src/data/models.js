import { createId } from '../lib/id.js';

/** @returns {string} */
export function nowIso() {
  return new Date().toISOString();
}

/**
 * @template {{ updatedAt?: string, createdAt?: string }} T
 * @param {T[]} items
 * @returns {T[]}
 */
export function sortByUpdatedDesc(items) {
  // ISO 8601 UTC timestamps sort lexicographically — no Date allocation needed.
  return [...items].sort((a, b) => {
    const ta = a.updatedAt || a.createdAt || '';
    const tb = b.updatedAt || b.createdAt || '';
    return tb < ta ? -1 : tb > ta ? 1 : 0;
  });
}

export const DEFAULT_CUSTOM_CHIPS = [2000, 5000, 10000, 20000, 50000, 100000];

/** @returns {{ appMeta: { version: number }, members: any[], scoreSessions: any[], debtSessions: any[], debtNotes: any[], customChips: number[] }} */
export function emptyStore() {
  return {
    appMeta: { version: 3 },
    members: [],
    scoreSessions: [],
    debtSessions: [],
    debtNotes: [],
    customChips: [...DEFAULT_CUSTOM_CHIPS],
  };
}

/**
 * @param {{ scores?: Record<string, number> }[]} rounds
 * @param {string[]} memberIds
 */
export function calcTotals(rounds, memberIds) {
  /** @type {Record<string, number>} */
  const totals = {};
  for (const id of memberIds) totals[id] = 0;
  for (const round of rounds) {
    for (const id of memberIds) {
      const v = round.scores?.[id];
      totals[id] += typeof v === 'number' && Number.isFinite(v) ? v : 0;
    }
  }
  return totals;
}

/** @param {unknown} value */
function clone(value) {
  if (typeof structuredClone === 'function') return structuredClone(value);
  return JSON.parse(JSON.stringify(value));
}

/**
 * @param {{ title?: string, memberIds: string[], rounds?: { scores: Record<string, number> }[] }} input
 */
export function createScoreSession(input) {
  const now = nowIso();
  const memberIds = [...input.memberIds];
  const rounds = input.rounds ? clone(input.rounds) : [];
  return {
    id: createId(),
    title: (input.title || '').trim(),
    memberIds,
    rounds,
    totals: calcTotals(rounds, memberIds),
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * @param {{ title?: string, memberIds: string[], stakePreset?: string }} input
 */
export function createDebtSession(input) {
  const now = nowIso();
  return {
    id: createId(),
    title: (input.title || '').trim(),
    memberIds: [...input.memberIds],
    stakePreset: typeof input.stakePreset === 'string' ? input.stakePreset : '2-4k',
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * @param {{ sessionId: string, memberId: string, direction: 'owe'|'owed', amount: number, note?: string, status?: 'open'|'paid' }} input
 */
export function createDebtNote(input) {
  const now = nowIso();
  return {
    id: createId(),
    sessionId: input.sessionId,
    memberId: input.memberId,
    direction: input.direction === 'owed' ? 'owed' : 'owe',
    amount: input.amount,
    note: (input.note || '').trim(),
    status: input.status === 'paid' ? 'paid' : 'open',
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * @param {Record<string, unknown>} raw
 */
export function normalizeDebtNote(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const amount = Number(raw.amount);
  if (!Number.isFinite(amount) || amount <= 0) return null;

  let memberId = typeof raw.memberId === 'string' ? raw.memberId : '';
  let direction = raw.direction === 'owed' ? 'owed' : raw.direction === 'owe' ? 'owe' : '';

  if (!memberId && typeof raw.fromMemberId === 'string' && typeof raw.toMemberId === 'string') {
    memberId = raw.toMemberId;
    direction = 'owe';
  }

  if (!memberId || !direction) return null;

  return {
    id: typeof raw.id === 'string' ? raw.id : createId(),
    sessionId: typeof raw.sessionId === 'string' ? raw.sessionId : '',
    memberId,
    direction,
    amount: Math.round(amount),
    note: typeof raw.note === 'string' ? raw.note : '',
    status: raw.status === 'paid' ? 'paid' : 'open',
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : nowIso(),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : nowIso(),
  };
}

/**
 * @param {unknown} raw
 */
export function normalizeDebtSession(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (typeof raw.id !== 'string') return null;
  const memberIds = Array.isArray(raw.memberIds)
    ? raw.memberIds.filter((id) => typeof id === 'string')
    : [];
  if (memberIds.length < 1) return null;
  return {
    id: raw.id,
    title: typeof raw.title === 'string' ? raw.title : '',
    memberIds,
    stakePreset: typeof raw.stakePreset === 'string' ? raw.stakePreset : '2-4k',
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : nowIso(),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : nowIso(),
  };
}

/**
 * @param {{ memberId: string, direction: 'owe'|'owed' }} d
 * @param {(id: string) => string} nameOf
 */
export function debtTitle(d, nameOf) {
  const name = nameOf(d.memberId);
  return d.direction === 'owed' ? `${name} nợ tôi` : `Tôi nợ ${name}`;
}

/**
 * Lightweight totals-only summary (no per-member map or sort).
 * @param {{ status: string, direction: string, amount: number }[]} debts
 */
export function sumDebtTotals(debts) {
  let myOwe = 0;
  let theyOwe = 0;
  let openCount = 0;
  for (const d of debts) {
    if (d.status !== 'open') continue;
    openCount += 1;
    if (d.direction === 'owed') theyOwe += d.amount;
    else myOwe += d.amount;
  }
  return { myOwe, theyOwe, openCount };
}

/**
 * @param {{ status: string, direction: string, amount: number, memberId: string }[]} debts
 * @param {{ id: string, name: string }[]} members
 */
export function summarizeDebts(debts, members) {
  let myOwe = 0;
  let theyOwe = 0;
  /** @type {Record<string, number>} */
  const net = Object.fromEntries(members.map((m) => [m.id, 0]));

  for (const d of debts) {
    if (d.status !== 'open') continue;
    if (d.direction === 'owed') {
      theyOwe += d.amount;
      if (d.memberId in net) net[d.memberId] += d.amount;
    } else {
      myOwe += d.amount;
      if (d.memberId in net) net[d.memberId] -= d.amount;
    }
  }

  const perPerson = members
    .map((m) => ({ id: m.id, name: m.name, bal: net[m.id] || 0 }))
    .filter((r) => r.bal !== 0)
    .sort((a, b) => b.bal - a.bal);

  return { myOwe, theyOwe, perPerson };
}

/**
 * @param {string} name
 */
export function createMember(name) {
  return {
    id: createId(),
    name: name.trim(),
    createdAt: nowIso(),
  };
}
