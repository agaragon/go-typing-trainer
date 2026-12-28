import type { CharStats, InputEvent, SessionMetrics } from './types';

export interface MetricsOptions {
  /** Gaps between events longer than this are capped (pauses, app in background). */
  idleCapMs: number;
  /**
   * A deleted character is a "late" correction when more than this many characters
   * were typed after it and before it was deleted.
   */
  lateAfterChars: number;
  /** Penalty weight of a late correction (an immediate one weighs 1). */
  lateWeight: number;
}

export const DEFAULT_METRICS_OPTIONS: MetricsOptions = {
  idleCapMs: 5_000,
  lateAfterChars: 3,
  lateWeight: 1.5,
};

interface DocChar {
  ch: string;
  /** Ordinal of the insertion that produced the character (0-based). */
  ordinal: number;
}

/**
 * Sum of the gaps between consecutive events, each capped at `idleCapMs`.
 * Long pauses therefore count as at most `idleCapMs` of "thinking time".
 */
export function activeTime(timestamps: readonly number[], idleCapMs: number): number {
  let total = 0;
  for (let i = 1; i < timestamps.length; i++) {
    const gap = timestamps[i]! - timestamps[i - 1]!;
    total += Math.min(Math.max(gap, 0), idleCapMs);
  }
  return total;
}

/**
 * Accuracy without a reference solution.
 *
 *   errors   = immediate + lateWeight × late + emptyDeletes
 *   accuracy = clamp(1 − errors / typedChars, 0, 1)
 *
 * Every removed character is assumed to have been a mistake. An empty session is
 * neutral (1); a session with only deletions is 0.
 */
export function accuracyFrom(
  typedChars: number,
  immediate: number,
  late: number,
  emptyDeletes: number,
  lateWeight: number,
): number {
  const errors = immediate + late * lateWeight + emptyDeletes;
  if (typedChars === 0) return errors === 0 ? 1 : 0;
  return Math.min(1, Math.max(0, 1 - errors / typedChars));
}

export function computeMetrics(
  events: readonly InputEvent[],
  options: Partial<MetricsOptions> = {},
): SessionMetrics {
  const opts = { ...DEFAULT_METRICS_OPTIONS, ...options };
  const doc: DocChar[] = [];
  let insertions = 0;
  let typedChars = 0;
  let deletions = 0;
  let deletedChars = 0;
  let immediate = 0;
  let late = 0;
  let emptyDeletes = 0;

  for (const ev of events) {
    if (ev.kind === 'insert') {
      const pos = clamp(ev.pos, 0, doc.length);
      const chars = [...ev.text].map((ch) => ({ ch, ordinal: insertions++ }));
      doc.splice(pos, 0, ...chars);
      typedChars += chars.length;
      continue;
    }

    deletions++;
    const length = [...ev.text].length;
    if (length === 0) {
      emptyDeletes++;
      continue;
    }
    const pos = clamp(ev.pos, 0, doc.length);
    const removed = doc.splice(pos, length);
    deletedChars += length;
    for (let i = 0; i < length; i++) {
      const info = removed[i];
      // Unknown provenance (capture out of sync) is treated as immediate.
      const typedAfter = info ? insertions - info.ordinal - 1 : 0;
      if (typedAfter > opts.lateAfterChars) late++;
      else immediate++;
    }
  }

  const timestamps = events.map((e) => e.t);
  const elapsedMs = timestamps.length > 1 ? timestamps.at(-1)! - timestamps[0]! : 0;
  const activeMs = activeTime(timestamps, opts.idleCapMs);
  const netChars = Math.max(0, typedChars - deletedChars);
  const cpm = activeMs > 0 ? netChars / (activeMs / 60_000) : 0;

  return {
    keystrokes: typedChars + deletions,
    typedChars,
    deletions,
    deletedChars,
    immediateCorrections: immediate,
    lateCorrections: late,
    accuracy: accuracyFrom(typedChars, immediate, late, emptyDeletes, opts.lateWeight),
    elapsedMs,
    activeMs,
    cpm,
    wpm: cpm / 5,
    finalLength: doc.length,
  };
}

export function emptyCharStats(): CharStats {
  return { typed: {}, deleted: {}, backspace: 0, del: 0 };
}

/** Per-character counts of what was typed and deleted. */
export function computeCharStats(events: readonly InputEvent[]): CharStats {
  const stats = emptyCharStats();
  for (const ev of events) {
    const bucket = ev.kind === 'insert' ? stats.typed : stats.deleted;
    for (const ch of ev.text) bucket[ch] = (bucket[ch] ?? 0) + 1;
    if (ev.kind === 'delete') {
      if (ev.direction === 'backward') stats.backspace++;
      else stats.del++;
    }
  }
  return stats;
}

export function mergeCharStats(all: readonly CharStats[]): CharStats {
  const out = emptyCharStats();
  for (const s of all) {
    addCounts(out.typed, s.typed);
    addCounts(out.deleted, s.deleted);
    out.backspace += s.backspace;
    out.del += s.del;
  }
  return out;
}

function addCounts(target: Record<string, number>, source: Record<string, number>): void {
  for (const [k, v] of Object.entries(source)) target[k] = (target[k] ?? 0) + v;
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}
