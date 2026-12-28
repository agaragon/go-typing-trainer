import { describe, expect, it } from 'vitest';
import { accuracyFrom, activeTime, computeCharStats, computeMetrics, mergeCharStats } from './metrics';
import type { InputEvent } from './types';
import { typeScript } from '../test/factories';

describe('computeMetrics', () => {
  it('handles a session with no events', () => {
    const m = computeMetrics([]);
    expect(m).toMatchObject({ keystrokes: 0, typedChars: 0, deletions: 0, accuracy: 1, elapsedMs: 0, activeMs: 0, cpm: 0, wpm: 0, finalLength: 0 });
  });

  it('handles a session without deletions', () => {
    // 10 chars, 100 ms apart → 900 ms active
    const m = computeMetrics(typeScript(['x := 1 + 2']));
    expect(m.keystrokes).toBe(10);
    expect(m.deletions).toBe(0);
    expect(m.accuracy).toBe(1);
    expect(m.elapsedMs).toBe(900);
    expect(m.cpm).toBeCloseTo(10 / (0.9 / 60));
    expect(m.wpm).toBeCloseTo(m.cpm / 5);
    expect(m.finalLength).toBe(10);
  });

  it('handles a session with only deletions (nothing to delete)', () => {
    const events: InputEvent[] = [0, 100, 200].map((t) => ({ kind: 'delete', t, text: '', pos: 0, direction: 'backward', source: 'virtual' }));
    const m = computeMetrics(events);
    expect(m.keystrokes).toBe(3);
    expect(m.deletions).toBe(3);
    expect(m.deletedChars).toBe(0);
    expect(m.accuracy).toBe(0);
    expect(m.cpm).toBe(0);
  });

  it('counts immediate corrections', () => {
    // "fnu" ← ← "unc" : the two deleted chars were typed just before
    const m = computeMetrics(typeScript(['fnu', '<', '<', 'unc']));
    expect(m.typedChars).toBe(6);
    expect(m.deletions).toBe(2);
    expect(m.deletedChars).toBe(2);
    expect(m.immediateCorrections).toBe(2);
    expect(m.lateCorrections).toBe(0);
    expect(m.accuracy).toBeCloseTo(1 - 2 / 6);
    expect(m.finalLength).toBe(4);
  });

  it('weighs late corrections more than immediate ones', () => {
    // a deletion in the middle of the text, of a char typed long before
    const events: InputEvent[] = [
      ...typeScript(['abcdefgh']),
      { kind: 'delete', t: 900, text: 'b', pos: 1, direction: 'backward', source: 'physical' },
    ];
    const m = computeMetrics(events);
    expect(m.lateCorrections).toBe(1);
    expect(m.immediateCorrections).toBe(0);
    expect(m.accuracy).toBeCloseTo(1 - 1.5 / 8);
  });

  it('caps idle gaps when computing active time', () => {
    const events = [...typeScript(['ab']), ...typeScript(['cd'], { t0: 60_000 })];
    const m = computeMetrics(events, { idleCapMs: 2_000 });
    expect(m.elapsedMs).toBe(60_100);
    expect(m.activeMs).toBe(100 + 2_000 + 100);
  });

  it('counts multi-character deletions per character', () => {
    const events: InputEvent[] = [...typeScript(['hello']), { kind: 'delete', t: 600, text: 'hello', pos: 0, direction: 'backward', source: 'physical' }];
    const m = computeMetrics(events);
    expect(m.deletions).toBe(1);
    expect(m.deletedChars).toBe(5);
    expect(m.accuracy).toBe(0);
  });

  it('survives out-of-range positions from an out-of-sync capture', () => {
    const events: InputEvent[] = [
      { kind: 'insert', t: 0, text: 'a', pos: 99, source: 'physical' },
      { kind: 'delete', t: 10, text: 'zz', pos: 99, direction: 'forward', source: 'physical' },
    ];
    const m = computeMetrics(events);
    expect(m.deletedChars).toBe(2);
    expect(m.immediateCorrections).toBe(2);
    expect(m.finalLength).toBe(1);
  });

  it('never reports negative speed', () => {
    const events: InputEvent[] = [
      { kind: 'insert', t: 0, text: 'a', pos: 0, source: 'physical' },
      { kind: 'delete', t: 100, text: 'abc', pos: 0, direction: 'backward', source: 'physical' },
    ];
    expect(computeMetrics(events).cpm).toBe(0);
  });
});

describe('helpers', () => {
  it('activeTime ignores negative gaps', () => {
    expect(activeTime([0, 100, 50, 150], 1000)).toBe(200);
    expect(activeTime([], 1000)).toBe(0);
  });

  it('accuracyFrom clamps to [0, 1]', () => {
    expect(accuracyFrom(2, 0, 5, 0, 1.5)).toBe(0);
    expect(accuracyFrom(0, 0, 0, 0, 1.5)).toBe(1);
  });

  it('computes and merges per-character stats', () => {
    const a = computeCharStats([
      ...typeScript(['{{', '<']),
      { kind: 'delete', t: 1, text: '', pos: 1, direction: 'forward', source: 'physical' },
    ]);
    expect(a).toEqual({ typed: { '{': 2 }, deleted: { '{': 1 }, backspace: 1, del: 1 });
    const merged = mergeCharStats([a, a]);
    expect(merged).toEqual({ typed: { '{': 4 }, deleted: { '{': 2 }, backspace: 2, del: 2 });
  });
});
