import type { RemoteSession } from '../sync/merge';
import type { RemoteHistory } from '../sync/remote';

/** In-memory server with the same semantics as convex/sessions.ts. */
export class FakeRemote implements RemoteHistory {
  data = new Map<string, Map<string, RemoteSession>>();
  failing = false;
  calls: string[] = [];

  private bucket(key: string) {
    let b = this.data.get(key);
    if (!b) this.data.set(key, (b = new Map()));
    return b;
  }

  async list(key: string) {
    this.calls.push('list');
    if (this.failing) throw new Error('network down');
    return [...this.bucket(key).values()];
  }

  async upsert(key: string, s: RemoteSession) {
    this.calls.push(`upsert:${s.id}`);
    if (this.failing) throw new Error('network down');
    const b = this.bucket(key);
    const existing = b.get(s.id);
    if (!existing || existing.updatedAt < s.updatedAt) b.set(s.id, s);
  }

  async clear(key: string) {
    if (this.failing) throw new Error('network down');
    this.data.delete(key);
  }
}
