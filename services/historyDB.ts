/**
 * History DB Service — IndexedDB-based session persistence for ICoMa.
 * Stores analysis sessions (config, texts, results, AI analysis) for recall and comparison.
 */
import { openDB, DBSchema, IDBPDatabase } from 'idb';
import { AnalysisConfig, AnalysisResult } from '../types';
import type { Reviews } from './review';

// ── Schema ──────────────────────────────────────────────────────────
export interface HistorySession {
  id?: number;                     // auto-incremented
  timestamp: number;               // Date.now()
  label: string;                   // user-editable session name
  witnessAlphaName: string;        // custom name for Source Text
  witnessBetaName: string;         // custom name for Target Text
  sourceText: string;
  targetText: string;
  config: AnalysisConfig;
  /** Absent for very long witnesses: the collation is re-run on restore (seconds) instead of
   *  storing tens of megabytes of tokens and matches. */
  result?: AnalysisResult;
  /** Summary kept when the result itself is not stored. */
  summary?: { matches: number; meanSimilarity: number; tokensA: number; tokensB: number };
  aiAnalysis?: any;                // AI Intertextuality results (JSON)
  /** The scholar's review of the matches (accept / uncertain / reject, notes). */
  reviews?: Reviews;
  /** The review counts tokens without the reference labels of the witnesses (since 3.10). */
  reviewsLabelFree?: boolean;
  /** … and without the paragraph marks ○ at the start or end of lines (since 3.14.12; only where the
   *  witnesses have such marks). */
  reviewsMarkFree?: boolean;
  /** Saved by the reader (Save), not after every collation: its result is never given up (3.13.1). */
  kept?: boolean;
  /** The result was given up to keep the history small; loading collates again (3.13.1). */
  resultDropped?: boolean;
}

/**
 * What the History list shows of a session. The list is read in small batches and keeps only
 * these fields, so opening it does not hold every stored text and result in memory (3.13.1).
 */
export interface HistoryEntry {
  id: number;
  timestamp: number;
  label: string;
  witnessAlphaName: string;
  witnessBetaName: string;
  algorithm: string;
  matches: number;
  meanSimilarity: number;
  /** Characters of both witnesses. */
  chars: number;
  /** The result is stored; otherwise loading the session collates again. */
  stored: boolean;
  /** Matches with a verdict or a note in the review saved with the session. */
  reviewed: number;
  kept: boolean;
}

interface ICoMaDB extends DBSchema {
  sessions: {
    key: number;
    value: HistorySession;
    indexes: {
      'by-timestamp': number;
      'by-label': string;
    };
  };
}

// ── Database ────────────────────────────────────────────────────────
const DB_NAME = 'icoma-history';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<ICoMaDB>> | null = null;

function getDB(): Promise<IDBPDatabase<ICoMaDB>> {
  if (!dbPromise) {
    dbPromise = openDB<ICoMaDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        const store = db.createObjectStore('sessions', {
          keyPath: 'id',
          autoIncrement: true,
        });
        store.createIndex('by-timestamp', 'timestamp');
        store.createIndex('by-label', 'label');
      },
    });
  }
  return dbPromise;
}

// ── CRUD Operations ─────────────────────────────────────────────────

/** Save a new session. Returns the auto-generated ID. */
export async function saveSession(session: Omit<HistorySession, 'id'>): Promise<number> {
  const db = await getDB();
  return db.add('sessions', session as HistorySession);
}

/** Get all sessions, newest first. */
export async function getAllSessions(): Promise<HistorySession[]> {
  const db = await getDB();
  const all = await db.getAllFromIndex('sessions', 'by-timestamp');
  return all.reverse(); // newest first
}

/** Get a single session by ID. */
export async function getSession(id: number): Promise<HistorySession | undefined> {
  const db = await getDB();
  return db.get('sessions', id);
}

/** Update an existing session (e.g. rename label). */
export async function updateSession(session: HistorySession): Promise<void> {
  const db = await getDB();
  await db.put('sessions', session);
}

/** Delete a session by ID. */
export async function deleteSession(id: number): Promise<void> {
  const db = await getDB();
  await db.delete('sessions', id);
}

/** Delete all sessions. */
export async function clearAllSessions(): Promise<void> {
  const db = await getDB();
  await db.clear('sessions');
}

/** Count total sessions. */
export async function countSessions(): Promise<number> {
  const db = await getDB();
  return db.count('sessions');
}

// ── A history that stays light (3.13.1) ─────────────────────────────

const tokensOf = (r: AnalysisResult | undefined): number => (r ? (r.tokensA?.length ?? 0) + (r.tokensB?.length ?? 0) : 0);

export function entryOf(s: HistorySession): HistoryEntry {
  return {
    id: s.id ?? 0,
    timestamp: s.timestamp,
    label: s.label,
    witnessAlphaName: s.witnessAlphaName,
    witnessBetaName: s.witnessBetaName,
    algorithm: s.config?.algorithm ?? '',
    matches: s.result?.matches.length ?? s.summary?.matches ?? 0,
    meanSimilarity: s.result?.stats.meanSimilarity ?? s.summary?.meanSimilarity ?? 0,
    chars: (s.sourceText?.length ?? 0) + (s.targetText?.length ?? 0),
    stored: !!s.result,
    reviewed: s.reviews ? Object.values(s.reviews).filter(r => r && (r.v || r.note)).length : 0,
    kept: !!s.kept,
  };
}

const BATCH = 16;

/**
 * The sessions as the History list shows them, newest first. Records are read sixteen at a
 * time and reduced to their entries at once, so only one batch of texts and results is in
 * memory while the list is read.
 */
export async function listSessions(): Promise<HistoryEntry[]> {
  const db = await getDB();
  const out: HistoryEntry[] = [];
  let after: number | null = null;
  for (;;) {
    const range: IDBKeyRange | null = after === null ? null : IDBKeyRange.lowerBound(after, true);
    const batch = await db.getAll('sessions', range, BATCH);
    for (const s of batch) out.push(entryOf(s));
    if (batch.length < BATCH) break;
    after = batch[batch.length - 1].id!;
  }
  return out.sort((x, y) => y.timestamp - x.timestamp || y.id - x.id);
}

/** Give a session another name without reading it into the page. */
export async function renameSession(id: number, label: string): Promise<void> {
  const db = await getDB();
  const tx = db.transaction('sessions', 'readwrite');
  const s = await tx.store.get(id);
  if (s) await tx.store.put({ ...s, label });
  await tx.done;
}

/**
 * Results stored in the history, counted in tokens of both witnesses: the newest sessions keep
 * theirs up to this sum (four to six comparisons of the complete examples, 30,000 to 46,500 tokens
 * each, or hundreds of short ones). The result of one such comparison takes 3.5 to 5.5 MB.
 */
export const RESULT_BUDGET = 200_000;

/** The session without its result: texts, names, settings, review and a summary stay. */
export function withoutResult(s: HistorySession): HistorySession {
  const r = s.result;
  if (!r) return s;
  const { result: _drop, ...rest } = s;
  void _drop;
  return {
    ...rest,
    summary: s.summary ?? { matches: r.matches.length, meanSimilarity: r.stats.meanSimilarity, tokensA: r.tokensA.length, tokensB: r.tokensB.length },
    // a review counts tokens as the collation it was made on did: keep how that was
    ...(s.reviews && r.stats.engine?.labels ? { reviewsLabelFree: true } : {}),
    ...(s.reviews && r.stats.engine?.marks ? { reviewsMarkFree: true } : {}),
    resultDropped: true,
  };
}

/**
 * Keep the history small: walking from the newest session to the oldest, results are kept until
 * `budget` tokens are used, and the older ones are given up (loading such a session collates its
 * texts again, as for very long witnesses). Sessions saved by the reader and sessions that carry
 * a review keep their results and are not counted. Returns how many results were given up.
 *
 * New sessions are added at the newest end, so once the budget is spent, a session whose result
 * an earlier walk gave up marks the place beyond which every result has been given up already:
 * the walk stops there instead of reading the whole history again.
 */
export async function pruneResults(budget = RESULT_BUDGET): Promise<number> {
  const db = await getDB();
  const tx = db.transaction('sessions', 'readwrite');
  let used = 0;
  let full = false;
  let dropped = 0;
  let cursor = await tx.store.openCursor(null, 'prev');
  while (cursor) {
    const s = cursor.value;
    if (full && s.resultDropped && budget > 0) break;
    if (s.result && !s.kept && !(s.reviews && Object.keys(s.reviews).length)) {
      const n = tokensOf(s.result);
      if (!full && used + n <= budget) used += n;
      else {
        full = true;
        await cursor.update(withoutResult(s));
        dropped++;
      }
    }
    cursor = await cursor.continue();
  }
  await tx.done;
  return dropped;
}

const isQuota = (e: unknown) => {
  const name = (e as { name?: string })?.name ?? '';
  return name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED' || /quota/i.test(String((e as Error)?.message ?? ''));
};

/**
 * Save a session and keep the history within its budget. When the browser's storage is full,
 * the results of the other sessions (but those saved by the reader or reviewed) are given up and
 * the session is saved once more, without its own result if need be.
 */
export async function saveSessionBounded(session: Omit<HistorySession, 'id'>): Promise<number> {
  let id: number;
  try {
    id = await saveSession(session);
  } catch (e) {
    if (!isQuota(e)) throw e;
    await pruneResults(0);
    try {
      id = await saveSession(session);
    } catch (e2) {
      if (!isQuota(e2) || !session.result) throw e2;
      id = await saveSession(withoutResult(session as HistorySession));
    }
  }
  try {
    await pruneResults();
  } catch (e) {
    console.warn('[ICoMa] history: could not give up old results', e);
  }
  return id;
}
