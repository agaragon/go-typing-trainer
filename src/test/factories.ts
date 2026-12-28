import type { InputEvent, InputSource, SessionRecord } from '../domain/types';
import { computeCharStats, computeMetrics } from '../domain/metrics';

/**
 * Builds an event stream from a compact script, one entry per keystroke:
 *   "abc"  → three inserts at the end of the document
 *   "<"    → Backspace at the end
 * Every keystroke is `step` ms after the previous one.
 */
export function typeScript(script: (string | '<')[], { step = 100, source = 'physical' as InputSource, t0 = 0 } = {}): InputEvent[] {
  const events: InputEvent[] = [];
  let doc = '';
  let t = t0;
  for (const part of script) {
    if (part === '<') {
      const text = doc.slice(-1);
      events.push({ kind: 'delete', t, text, pos: Math.max(0, doc.length - 1), direction: 'backward', source });
      doc = doc.slice(0, -1);
      t += step;
      continue;
    }
    for (const ch of part) {
      events.push({ kind: 'insert', t, text: ch, pos: doc.length, source });
      doc += ch;
      t += step;
    }
  }
  return events;
}

export function sessionFrom(events: InputEvent[], overrides: Partial<SessionRecord> = {}): SessionRecord {
  return {
    id: Math.random().toString(36).slice(2),
    languageId: 'go',
    challengeId: 'go-fizzbuzz',
    startedAt: 1_000,
    endedAt: 2_000,
    inputSource: 'physical',
    layoutId: 'us-ansi',
    metrics: computeMetrics(events),
    charStats: computeCharStats(events),
    ...overrides,
  };
}

/** In-memory Storage with an optional byte quota, for persistence tests. */
export class MemoryStorage implements Storage {
  private map = new Map<string, string>();
  constructor(private quota = Infinity) {}
  get length() {
    return this.map.size;
  }
  clear() {
    this.map.clear();
  }
  getItem(key: string) {
    return this.map.has(key) ? this.map.get(key)! : null;
  }
  key(i: number) {
    return [...this.map.keys()][i] ?? null;
  }
  removeItem(key: string) {
    this.map.delete(key);
  }
  setItem(key: string, value: string) {
    const size = [...this.map.entries()].filter(([k]) => k !== key).reduce((a, [, v]) => a + v.length, 0) + value.length;
    if (size > this.quota) throw new DOMException('full', 'QuotaExceededError');
    this.map.set(key, value);
  }
}
