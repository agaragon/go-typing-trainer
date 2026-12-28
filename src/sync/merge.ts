import type { SessionRecord } from '../domain/types';

/** Shape stored on the server (see convex/schema.ts). */
export interface RemoteSession extends Omit<SessionRecord, 'charStats' | 'updatedAt'> {
  updatedAt: number;
  charStats: string;
}

const version = (s: SessionRecord) => s.updatedAt ?? s.endedAt;

/**
 * Union by id. Sessions are append-only, so the only possible conflict is an edit
 * (input source corrected) on two devices: the newest edit wins, ties keep local.
 */
export function mergeSessions(local: readonly SessionRecord[], remote: readonly SessionRecord[]): SessionRecord[] {
  const byId = new Map(local.map((s) => [s.id, s]));
  for (const r of remote) {
    const l = byId.get(r.id);
    if (!l || version(r) > version(l)) byId.set(r.id, r);
  }
  return [...byId.values()].sort((a, b) => a.endedAt - b.endedAt);
}

export function toRemote(s: SessionRecord): RemoteSession {
  return {
    id: s.id,
    languageId: s.languageId,
    challengeId: s.challengeId,
    startedAt: s.startedAt,
    endedAt: s.endedAt,
    updatedAt: version(s),
    inputSource: s.inputSource,
    layoutId: s.layoutId,
    metrics: { ...s.metrics },
    charStats: JSON.stringify(s.charStats),
    // Optional fields are omitted (not sent as undefined) so Convex validation passes.
    ...(s.code !== undefined && { code: s.code }),
    ...(s.evaluation !== undefined && { evaluation: { verdict: s.evaluation.verdict, messages: [...s.evaluation.messages] } }),
  };
}

/** Returns null for a remote row that cannot be decoded (it is then ignored). */
export function fromRemote(r: RemoteSession): SessionRecord | null {
  try {
    const { charStats, ...rest } = r;
    return { ...rest, charStats: JSON.parse(charStats) };
  } catch {
    return null;
  }
}
