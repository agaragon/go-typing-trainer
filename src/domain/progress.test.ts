import { describe, expect, it } from 'vitest';
import { compare, previousComparable, suggestChallenge, summarizeBySource } from './progress';
import { sessionFrom, typeScript } from '../test/factories';
import type { Challenge } from './types';

const fast = typeScript(['abcdefghij'], { step: 50 });
const slow = typeScript(['abcdefghij', '<'], { step: 200 });

describe('progress', () => {
  it('summarizes separately per input source', () => {
    const sessions = [
      sessionFrom(fast, { inputSource: 'physical' }),
      sessionFrom(slow, { inputSource: 'physical' }),
      sessionFrom(slow, { inputSource: 'virtual' }),
    ];
    const [phys, virt] = summarizeBySource(sessions);
    expect(phys?.source).toBe('physical');
    expect(phys?.sessions).toBe(2);
    expect(phys?.bestWpm).toBeCloseTo(sessions[0]!.metrics.wpm);
    expect(virt?.sessions).toBe(1);
    expect(summarizeBySource([])).toEqual([]);
  });

  it('finds the previous session of the same challenge and source', () => {
    const a = sessionFrom(slow, { id: 'a', endedAt: 1 });
    const b = sessionFrom(fast, { id: 'b', endedAt: 2, inputSource: 'virtual' });
    const c = sessionFrom(fast, { id: 'c', endedAt: 3, challengeId: 'other' });
    const d = sessionFrom(fast, { id: 'd', endedAt: 4 });
    expect(previousComparable([a, b, c, d], d)?.id).toBe('a');
    expect(previousComparable([d], d)).toBeUndefined();
    const delta = compare(d, a);
    expect(delta.wpm).toBeGreaterThan(0);
    expect(delta.deletions).toBe(-1);
  });

  it('suggests a challenge exercising the problem characters', () => {
    const ch = (id: string, symbols: string[]): Challenge => ({ id, languageId: 'go', title: id, prompt: '', difficulty: 'easy', symbols, docs: [] });
    const list = [ch('a', ['{', '}']), ch('b', ['<-', '&']), ch('c', ['&', '*'])];
    const problems = [{ char: '&', typed: 4, deleted: 3, errorRate: 0.75 }];
    expect(suggestChallenge(list, problems)?.id).toBe('b');
    expect(suggestChallenge(list, problems, 'b')?.id).toBe('c');
    expect(suggestChallenge(list, [])).toBeUndefined();
  });
});
