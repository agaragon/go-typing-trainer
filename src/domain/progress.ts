import type { Challenge, InputSource, SessionRecord } from './types';
import type { ProblemChar } from './heatmap';

export interface SourceSummary {
  source: InputSource;
  sessions: number;
  bestWpm: number;
  avgWpm: number;
  avgAccuracy: number;
}

/**
 * Statistics are kept separate per input source: typing on a phone is
 * structurally slower, so mixing both would make neither number meaningful.
 */
export function summarizeBySource(sessions: readonly SessionRecord[]): SourceSummary[] {
  const sources: InputSource[] = ['physical', 'virtual'];
  return sources
    .map((source) => {
      const list = sessions.filter((s) => s.inputSource === source);
      const n = list.length;
      return {
        source,
        sessions: n,
        bestWpm: n ? Math.max(...list.map((s) => s.metrics.wpm)) : 0,
        avgWpm: n ? avg(list.map((s) => s.metrics.wpm)) : 0,
        avgAccuracy: n ? avg(list.map((s) => s.metrics.accuracy)) : 0,
      };
    })
    .filter((s) => s.sessions > 0);
}

/** Most recent earlier session of the same challenge, language and input source. */
export function previousComparable(
  sessions: readonly SessionRecord[],
  current: SessionRecord,
): SessionRecord | undefined {
  return sessions
    .filter(
      (s) =>
        s.id !== current.id &&
        s.challengeId === current.challengeId &&
        s.languageId === current.languageId &&
        s.inputSource === current.inputSource &&
        s.endedAt <= current.endedAt,
    )
    .sort((a, b) => b.endedAt - a.endedAt)[0];
}

export interface Delta {
  wpm: number;
  accuracy: number;
  deletions: number;
}

export function compare(current: SessionRecord, previous: SessionRecord): Delta {
  return {
    wpm: current.metrics.wpm - previous.metrics.wpm,
    accuracy: current.metrics.accuracy - previous.metrics.accuracy,
    deletions: current.metrics.deletions - previous.metrics.deletions,
  };
}

/**
 * Suggests the challenge that exercises the user's problem characters the most,
 * skipping the one just practised. Falls back to undefined when there is no signal.
 */
export function suggestChallenge(
  challenges: readonly Challenge[],
  problems: readonly ProblemChar[],
  excludeId?: string,
): Challenge | undefined {
  if (problems.length === 0) return undefined;
  let best: Challenge | undefined;
  let bestScore = 0;
  for (const c of challenges) {
    if (c.id === excludeId) continue;
    const text = c.symbols.join('');
    const s = problems.reduce((acc, p) => acc + (text.includes(p.char) ? p.errorRate + 0.01 : 0), 0);
    if (s > bestScore) {
      best = c;
      bestScore = s;
    }
  }
  return best;
}

function avg(xs: number[]): number {
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}
