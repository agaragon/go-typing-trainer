import type { SessionRecord } from '../domain/types';
import type { HistoryStore } from '../storage/historyStore';
import { fromRemote, mergeSessions, toRemote } from './merge';
import type { RemoteHistory } from './remote';
import { generateSyncKey, isValidSyncKey } from './syncKey';

/**
 * Local-first sync. localStorage stays the source of truth for the UI; the server
 * holds a copy shared by every device that knows the sync key.
 *
 *  - new/edited sessions go to an outbox persisted in localStorage, so nothing is
 *    lost while offline or if the tab closes before the upload;
 *  - sync() = flush the outbox, then pull everything and merge (see merge.ts).
 * Calls are serialised: a sync requested while another runs waits for it.
 */

export const SYNC_STATE_KEY = 'go-typing-trainer:sync';

export type SyncStatus =
  | { state: 'idle' | 'syncing'; pending: number; lastSyncedAt?: number }
  | { state: 'synced'; pending: number; lastSyncedAt: number }
  | { state: 'error'; pending: number; message: string; lastSyncedAt?: number };

interface PersistedState {
  key: string;
  outbox: string[];
  lastSyncedAt?: number;
}

export class SyncService {
  private state: PersistedState;
  private chain: Promise<unknown> = Promise.resolve();
  private listeners = new Set<(s: SyncStatus) => void>();
  private _status: SyncStatus;

  constructor(
    private readonly store: HistoryStore,
    private readonly remote: RemoteHistory,
    private readonly storage: Storage | null,
    private readonly now: () => number = Date.now,
    newKey: () => string = generateSyncKey,
  ) {
    // First run on this device: a new key, and whatever history exists gets uploaded.
    this.state = this.read() ?? { key: newKey(), outbox: this.localSessions().map((s) => s.id) };
    this.save();
    this._status = { state: 'idle', pending: this.state.outbox.length, lastSyncedAt: this.state.lastSyncedAt };
  }

  get key(): string {
    return this.state.key;
  }

  get status(): SyncStatus {
    return this._status;
  }

  subscribe(fn: (s: SyncStatus) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  enqueue(id: string): void {
    if (!this.state.outbox.includes(id)) this.state.outbox.push(id);
    this.save();
    this.emit({ ...this._status, pending: this.state.outbox.length } as SyncStatus);
  }

  /** Joins another device's history: everything local is uploaded under the new key. */
  setKey(key: string): void {
    if (!isValidSyncKey(key) || key === this.state.key) return;
    this.state = { key, outbox: this.localSessions().map((s) => s.id) };
    this.save();
  }

  /** Flush + pull + merge. Resolves with the merged local list (never rejects). */
  sync(): Promise<SessionRecord[]> {
    const run = this.chain.then(() => this.runSync());
    this.chain = run.catch(() => undefined);
    return run;
  }

  /** Deletes the server copy for this key. */
  async clearRemote(): Promise<void> {
    await this.remote.clear(this.state.key);
    this.state.outbox = [];
    this.save();
  }

  private async runSync(): Promise<SessionRecord[]> {
    const pending = this.state.outbox.length;
    this.emit({ state: 'syncing', pending, lastSyncedAt: this.state.lastSyncedAt });
    try {
      await this.flush();
      const remote = (await this.remote.list(this.state.key)).map(fromRemote).filter((s) => s !== null);
      const merged = this.store.replaceAll(mergeSessions(this.localSessions(), remote));
      this.state.lastSyncedAt = this.now();
      this.save();
      this.emit({ state: 'synced', pending: this.state.outbox.length, lastSyncedAt: this.state.lastSyncedAt });
      return merged;
    } catch (err) {
      const message = typeof navigator !== 'undefined' && navigator.onLine === false ? 'sem conexão' : errorMessage(err);
      this.emit({ state: 'error', pending: this.state.outbox.length, message, lastSyncedAt: this.state.lastSyncedAt });
      return this.localSessions();
    }
  }

  private async flush(): Promise<void> {
    const byId = new Map(this.localSessions().map((s) => [s.id, s]));
    for (const id of [...this.state.outbox]) {
      const session = byId.get(id);
      if (session) await this.remote.upsert(this.state.key, toRemote(session));
      this.state.outbox = this.state.outbox.filter((x) => x !== id);
      this.save();
    }
  }

  private localSessions(): SessionRecord[] {
    return this.store.load().sessions;
  }

  private emit(status: SyncStatus): void {
    this._status = status;
    for (const fn of this.listeners) fn(status);
  }

  private read(): PersistedState | null {
    try {
      const raw = this.storage?.getItem(SYNC_STATE_KEY);
      const parsed = raw ? (JSON.parse(raw) as PersistedState) : null;
      if (parsed && isValidSyncKey(parsed.key) && Array.isArray(parsed.outbox)) return parsed;
    } catch {
      /* corrupted sync state: start a new one */
    }
    return null;
  }

  private save(): void {
    try {
      this.storage?.setItem(SYNC_STATE_KEY, JSON.stringify(this.state));
    } catch {
      /* best effort */
    }
  }
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
