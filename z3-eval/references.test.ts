// @vitest-environment node
/**
 * Checks every Z3 challenge against its reference solutions with the real Z3
 * (z3-solver in Node) and the same evaluation logic as the app
 * (src/evaluation/z3/smt.ts).
 *
 * z3-eval/testdata/<challenge id>/<kind>_<name>.smt2, where kind says the
 * expected verdict: ok → passed, wrong → failed, cerr → compile-error,
 * req → requirements, hang → timeout.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import type { Requirements, Verdict } from '../src/domain/types';
import { evaluateSmt } from '../src/evaluation/z3/smt';
import { nodeZ3, stopNodeZ3 } from '../src/evaluation/z3/nodeZ3';

const ROOT = join(__dirname, '..');
const challenges = JSON.parse(readFileSync(join(ROOT, 'src/data/challenges/z3.json'), 'utf8')) as { id: string; requirements?: Requirements }[];
const EXPECTED: Record<string, Verdict> = { ok: 'passed', wrong: 'failed', cerr: 'compile-error', req: 'requirements', hang: 'timeout' };
const z3 = nodeZ3();
afterAll(stopNodeZ3);

describe.each(challenges)('$id', (challenge) => {
  const tests = readFileSync(join(ROOT, 'src/data/challenges/z3-tests', `${challenge.id}.cfg`), 'utf8');
  const files = readdirSync(join(__dirname, 'testdata', challenge.id)).filter((f) => f.endsWith('.smt2'));

  it('has correct and wrong reference solutions', () => {
    const kinds = files.map((f) => f.split(/[_.]/)[0]);
    expect(kinds).toContain('ok');
    expect(kinds).toContain('wrong');
  });

  it.each(files)('%s', async (file) => {
    const kind = file.split(/[_.]/)[0]!;
    expect(EXPECTED[kind], `prefixo desconhecido em ${file}`).toBeDefined();
    const source = readFileSync(join(__dirname, 'testdata', challenge.id, file), 'utf8');
    const result = await evaluateSmt(z3, source, { requirements: challenge.requirements ?? {}, tests });
    const detail = [result.error, ...result.failures, ...result.missing, ...result.diagnostics.map((d) => `${d.line}:${d.col} ${d.msg}`)].join(' | ');
    expect(result.verdict, detail).toBe(EXPECTED[kind]);
  });
});
