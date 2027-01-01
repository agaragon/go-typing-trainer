import { describe, expect, it } from 'vitest';
import { SmtChecksError, buildProgram, evaluateSmt, formatModel, interpret, missingSmtUses, parseSmtChecks, stripSmtComments } from './smt';

const checks = parseSmtChecks('EXPECT sat\nCHECK A ; comment\n  (assert (not (= x 1)))\nPROVE B\n  (assert false)\n');

describe('parseSmtChecks', () => {
  it('reads EXPECT, CHECK and PROVE blocks', () => {
    expect(checks).toEqual({
      expect: 'sat',
      checks: [
        { name: 'A', body: '(assert (not (= x 1)))', withAssertions: true },
        { name: 'B', body: '(assert false)', withAssertions: false },
      ],
    });
    expect(parseSmtChecks('EXPECT unsat\nCHECK A\n  (assert true)').expect).toBe('unsat');
  });

  it('rejects broken checks', () => {
    expect(() => parseSmtChecks('  (assert true)')).toThrow(SmtChecksError);
    expect(() => parseSmtChecks('CHECK A\nCHECK B\n  (assert true)')).toThrow(/corpo vazio/);
    expect(() => parseSmtChecks('EXPECT maybe')).toThrow(/não reconhecida/);
    expect(() => parseSmtChecks('EXPECT sat')).toThrow(/nenhum/);
  });
});

describe('buildProgram', () => {
  it('runs CHECK blocks, then resets assertions for PROVE blocks', () => {
    const p = buildProgram('(check-sat)\n', checks);
    expect(p.indexOf('@@check A')).toBeLessThan(p.indexOf('(reset-assertions)'));
    expect(p.indexOf('(reset-assertions)')).toBeLessThan(p.indexOf('@@check B'));
    expect(buildProgram('x', { expect: 'sat', checks: [checks.checks[0]!] })).not.toContain('reset-assertions');
  });
});

describe('helpers', () => {
  it('ignores comments and strings when looking for required tokens', () => {
    expect(stripSmtComments('(echo "forall") ; forall\n(x)')).not.toContain('forall');
    expect(missingSmtUses('(assert (forall ((x Int)) true))', ['forall', 'distinct'])).toEqual(['usar distinct']);
    expect(missingSmtUses('; distinct\n(assert (distinct-ish a))', ['distinct'])).toEqual(['usar distinct']);
  });

  it('formats constants of a model and skips functions', () => {
    expect(formatModel('(\n (define-fun y () Int\n 2)\n (define-fun x () Int (- 1))\n (define-fun f ((a Int)) Int a)\n)')).toBe('x = (- 1), y = 2');
    expect(formatModel('')).toBe('');
    expect(formatModel('((define-fun x () Int 0) (define-fun x__ () Int 3))', true)).toBe('x = 3');
  });
});

describe('interpret', () => {
  const out = (...lines: string[]) => lines.join('\n');

  it('passes when the answer matches and every check is unsat', () => {
    expect(interpret(out('sat', '@@user-end', '@@check A', 'unsat', '(error "line 9 column 1: model is not available")', '@@check B', 'unsat'), checks).verdict).toBe('passed');
  });

  it('reports syntax errors with line and column, translated', () => {
    const r = interpret(out('(error "line 2 column 4: unknown constant z")', 'sat', '@@user-end'), checks);
    expect(r.verdict).toBe('compile-error');
    expect(r.diagnostics[0]).toMatchObject({ line: 2, col: 5, msg: expect.stringContaining('declarar z') });
  });

  it('needs (check-sat) and no (exit)', () => {
    expect(interpret(out('@@user-end'), checks).missing).toEqual(['usar (check-sat)']);
    expect(interpret(out('sat'), checks).missing[0]).toMatch(/exit/);
  });

  it('fails on the wrong answer, and times out on unknown', () => {
    expect(interpret(out('unsat', '@@user-end'), checks).failures[0]).toMatch(/Esperado sat/);
    expect(interpret(out('sat', '@@user-end'), { expect: 'unsat', checks: [] }).failures[0]).toMatch(/encontrou um modelo/);
    expect(interpret(out('unknown', '@@user-end'), checks).verdict).toBe('timeout');
    expect(interpret(out('sat', '@@user-end', '@@check A', 'unknown'), checks).verdict).toBe('timeout');
  });

  it('shows a counterexample for a failed check', () => {
    const r = interpret(out('sat', '@@user-end', '@@check A', 'sat', '(', '(define-fun x () Int', '2)', ')', '@@check B', 'unsat'), checks);
    expect(r.failures).toEqual(['A não vale: contraexemplo: x = 2.']);
  });

  it('treats an error inside a check as an unmet requirement (a missing name)', () => {
    const r = interpret(out('sat', '@@user-end', '@@check A', '(error "line 9 column 3: unknown function/constant abs2")', 'sat', '@@check B', 'unsat'), checks);
    expect(r.verdict).toBe('requirements');
    expect(r.missing[0]).toMatch(/declarar abs2/);
  });

  it('is unavailable when a check did not run or answered oddly', () => {
    expect(interpret(out('sat', '@@user-end'), checks).verdict).toBe('unavailable');
    expect(interpret(out('sat', '@@user-end', '@@check A', 'huh', '@@check B', 'unsat'), checks).verdict).toBe('unavailable');
  });
});

describe('evaluateSmt', () => {
  const spec = { requirements: { uses: ['assert'] }, tests: 'CHECK A\n  (assert false)\n' };
  const runner = (output: string) => ({ run: async () => output });

  it('checks requirements before running Z3, and broken checks make it unavailable', async () => {
    expect((await evaluateSmt(runner(''), '(check-sat)', spec)).missing).toEqual(['usar assert']);
    expect((await evaluateSmt(runner(''), '(assert true)', { requirements: {}, tests: '' })).verdict).toBe('unavailable');
  });

  it('interprets the solver output', async () => {
    const r = await evaluateSmt(runner('sat\n@@user-end\n@@check A\nunsat\n'), '(assert true)(check-sat)', spec, () => 0);
    expect(r).toMatchObject({ verdict: 'passed', ms: 0 });
  });
});
