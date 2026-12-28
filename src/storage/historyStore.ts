import type { CharStats, SessionMetrics, SessionRecord, StoredEvaluation } from '../domain/types';

/**
 * Persistence of the session history in Web Storage (localStorage by default).
 *
 * Envelope: { version, sessions }. Each session stores final metrics and
 * per-character counts — not the raw event stream — which keeps a session at
 * ~1–2 KB and still allows re-aggregating the heatmap for any keyboard layout.
 */

export const STORAGE_KEY = 'go-typing-trainer:history';
export const SCHEMA_VERSION = 2;
export const MAX_SESSIONS = 1000;

export type LoadStatus = 'ok' | 'empty' | 'corrupt' | 'partial' | 'unsupported' | 'unavailable';

export interface LoadResult {
  sessions: SessionRecord[];
  status: LoadStatus;
  /** Number of invalid sessions dropped (status "partial"). */
  dropped: number;
  /** Where the unreadable data was backed up, when status is "corrupt". */
  backupKey?: string;
}

interface Envelope {
  version: number;
  sessions: unknown[];
}

export function isSessionRecord(x: unknown): x is SessionRecord {
  const s = x as SessionRecord;
  return (
    !!s &&
    typeof s === 'object' &&
    typeof s.id === 'string' &&
    typeof s.languageId === 'string' &&
    typeof s.challengeId === 'string' &&
    typeof s.startedAt === 'number' &&
    typeof s.endedAt === 'number' &&
    (s.inputSource === 'physical' || s.inputSource === 'virtual') &&
    typeof s.layoutId === 'string' &&
    (s.updatedAt === undefined || typeof s.updatedAt === 'number') &&
    (s.code === undefined || typeof s.code === 'string') &&
    (s.evaluation === undefined || isStoredEvaluation(s.evaluation)) &&
    isMetrics(s.metrics) &&
    isCharStats(s.charStats)
  );
}

const VERDICTS = ['passed', 'failed', 'compile-error', 'requirements', 'timeout', 'crashed'];

function isStoredEvaluation(e: StoredEvaluation): boolean {
  return !!e && VERDICTS.includes(e.verdict) && Array.isArray(e.messages) && e.messages.every((m) => typeof m === 'string');
}

function isMetrics(m: SessionMetrics | undefined): boolean {
  if (!m || typeof m !== 'object') return false;
  const keys: (keyof SessionMetrics)[] = ['keystrokes', 'typedChars', 'deletions', 'deletedChars', 'accuracy', 'elapsedMs', 'activeMs', 'cpm', 'wpm'];
  return keys.every((k) => typeof m[k] === 'number' && Number.isFinite(m[k]));
}

function isCharStats(c: CharStats | undefined): boolean {
  const isCounts = (r: unknown) =>
    !!r && typeof r === 'object' && Object.values(r as object).every((v) => typeof v === 'number');
  return !!c && isCounts(c.typed) && isCounts(c.deleted) && typeof c.backspace === 'number' && typeof c.del === 'number';
}

/**
 * Upgrades older envelopes. v1 (before languages existed) had no `languageId` and
 * no `layoutId`; every v1 session was a Go session on a US keyboard.
 */
export function migrate(data: Envelope): Envelope {
  let env = data;
  if (env.version === 1) {
    env = {
      version: 2,
      sessions: env.sessions.map((s) => ({ languageId: 'go', layoutId: 'us-ansi', ...(s as object) })),
    };
  }
  return env;
}

export class HistoryStore {
  constructor(
    private readonly storage: Storage | null = safeLocalStorage(),
    private readonly now: () => number = Date.now,
  ) {}

  load(): LoadResult {
    if (!this.storage) return { sessions: [], status: 'unavailable', dropped: 0 };
    const raw = this.storage.getItem(STORAGE_KEY);
    if (raw === null) return { sessions: [], status: 'empty', dropped: 0 };

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return this.quarantine(raw);
    }
    // Pre-envelope format: a bare array of v1 sessions.
    if (Array.isArray(parsed)) parsed = { version: 1, sessions: parsed };
    const env = parsed as Envelope;
    if (!env || typeof env !== 'object' || typeof env.version !== 'number' || !Array.isArray(env.sessions)) {
      return this.quarantine(raw);
    }
    if (env.version > SCHEMA_VERSION) {
      // Written by a newer app version: never overwrite it.
      return { sessions: [], status: 'unsupported', dropped: 0 };
    }
    const migrated = migrate(env);
    const sessions = migrated.sessions.filter(isSessionRecord);
    const dropped = migrated.sessions.length - sessions.length;
    if (dropped > 0 || migrated.version !== env.version) this.write(sessions);
    return { sessions, status: dropped > 0 ? 'partial' : 'ok', dropped };
  }

  /** Appends a session and returns the full list that was persisted. */
  add(session: SessionRecord): SessionRecord[] {
    const current = this.readable();
    const sessions = [...current, session].slice(-MAX_SESSIONS);
    return this.write(sessions);
  }

  update(id: string, patch: Partial<Pick<SessionRecord, 'inputSource' | 'evaluation'>>): SessionRecord[] {
    const sessions = this.readable().map((s) => (s.id === id ? { ...s, ...patch, updatedAt: this.now() } : s));
    return this.write(sessions);
  }

  /** Replaces the whole list (used after merging with the synced copy). */
  replaceAll(sessions: SessionRecord[]): SessionRecord[] {
    this.readable(); // refuses to overwrite data from a newer app version
    return this.write([...sessions].sort((a, b) => a.endedAt - b.endedAt).slice(-MAX_SESSIONS));
  }

  clear(): void {
    this.storage?.removeItem(STORAGE_KEY);
  }

  exportJson(): string {
    return JSON.stringify({ version: SCHEMA_VERSION, exportedAt: this.now(), sessions: this.readable() }, null, 2);
  }

  private readable(): SessionRecord[] {
    const res = this.load();
    if (res.status === 'unsupported') throw new Error('History was written by a newer version of the app.');
    return res.sessions;
  }

  /**
   * Writes the envelope; on quota errors drops the oldest 10% and retries, so a
   * full storage degrades the history instead of losing the new session.
   */
  private write(sessions: SessionRecord[]): SessionRecord[] {
    if (!this.storage) return sessions;
    let list = sessions;
    for (;;) {
      try {
        this.storage.setItem(STORAGE_KEY, JSON.stringify({ version: SCHEMA_VERSION, sessions: list }));
        return list;
      } catch (err) {
        if (!isQuotaError(err) || list.length <= 1) throw err;
        list = list.slice(Math.max(1, Math.floor(list.length * 0.1)));
      }
    }
  }

  private quarantine(raw: string): LoadResult {
    const backupKey = `${STORAGE_KEY}:corrupt:${this.now()}`;
    try {
      this.storage?.setItem(backupKey, raw);
    } catch {
      /* no room for the backup: nothing else we can do */
    }
    this.storage?.removeItem(STORAGE_KEY);
    return { sessions: [], status: 'corrupt', dropped: 0, backupKey };
  }
}

export function isQuotaError(err: unknown): boolean {
  return err instanceof DOMException && (err.name === 'QuotaExceededError' || err.code === 22);
}

function safeLocalStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null; // e.g. storage disabled by privacy settings
  }
}

/** Small key/value preferences (layout, theme). Failures fall back to defaults. */
export class PreferencesStore {
  static readonly KEY = 'go-typing-trainer:prefs';
  constructor(private readonly storage: Storage | null = safeLocalStorage()) {}

  get<T extends object>(defaults: T): T {
    try {
      const raw = this.storage?.getItem(PreferencesStore.KEY);
      const parsed = raw ? (JSON.parse(raw) as Partial<T>) : {};
      return { ...defaults, ...(parsed && typeof parsed === 'object' ? parsed : {}) };
    } catch {
      return defaults;
    }
  }

  set<T extends object>(value: T): void {
    try {
      this.storage?.setItem(PreferencesStore.KEY, JSON.stringify(value));
    } catch {
      /* preferences are best effort */
    }
  }
}
