import { describe, expect, it } from 'vitest';
import { decide, needsRun, toStored } from './verdict';
import type { CheckResult } from './types';

const compiled: CheckResult = { compiles: true, diagnostics: [], funcs: {}, missing: [], passed: true };

describe('decide', () => {
  it('stops at compile errors and unmet requirements', () => {
    const broken: CheckResult = { ...compiled, compiles: false, passed: false, diagnostics: [{ line: 4, col: 2, msg: 'declared and not used: x', kind: 'type' }] };
    expect(decide(broken, null, 1).verdict).toBe('compile-error');
    expect(needsRun(broken)).toBe(false);
    const missing = { ...compiled, passed: false, missing: ['função Reverse não encontrada'] };
    expect(decide(missing, null, 1)).toMatchObject({ verdict: 'requirements', missing: ['função Reverse não encontrada'] });
    expect(needsRun(missing)).toBe(false);
  });

  it('maps every run outcome', () => {
    expect(needsRun(compiled)).toBe(true);
    expect(decide(compiled, null, 1).verdict).toBe('unavailable');
    expect(decide(compiled, { kind: 'timeout' }, 1).verdict).toBe('timeout');
    expect(decide(compiled, { kind: 'exited' }, 1).verdict).toBe('crashed');
    expect(decide(compiled, { kind: 'result', result: { ok: false, failures: [], error: 'panic: boom' } }, 1)).toMatchObject({ verdict: 'crashed', error: 'panic: boom' });
    expect(decide(compiled, { kind: 'result', result: { ok: false, failures: ['Sum() = 1'] } }, 1)).toMatchObject({ verdict: 'failed', failures: ['Sum() = 1'] });
    expect(decide(compiled, { kind: 'result', result: { ok: true, failures: [] } }, 7)).toMatchObject({ verdict: 'passed', ms: 7 });
  });
});

describe('toStored', () => {
  it('keeps a bounded summary and drops unavailable results', () => {
    const e = decide(
      { ...compiled, compiles: false, diagnostics: [{ line: 1, col: 2, msg: 'x'.repeat(400), kind: 'syntax' }] },
      null,
      1,
    );
    const stored = toStored(e)!;
    expect(stored.verdict).toBe('compile-error');
    expect(stored.messages[0]).toHaveLength(300);
    const many = decide(compiled, { kind: 'result', result: { ok: false, failures: Array.from({ length: 9 }, (_, i) => `f${i}`) } }, 1);
    expect(toStored(many)!.messages).toEqual(['f0', 'f1', 'f2', 'f3', 'f4']);
    expect(toStored(decide(compiled, { kind: 'timeout' }, 1))!.messages[0]).toMatch(/Tempo esgotado/);
    expect(toStored(decide(compiled, null, 1))).toBeNull();
  });
});
