// @vitest-environment node
/**
 * Checks every TLA+ challenge against its reference solutions with the same
 * evaluator the app runs in its Web Worker (src/evaluation/tla/explore.ts).
 *
 * tla-eval/testdata/<challenge id>/<kind>_<name>.tla, where kind says the
 * expected verdict: ok → passed, wrong → failed, cerr → compile-error,
 * req → requirements, crash → crashed, hang → timeout.
 * Every challenge needs at least one ok and one wrong solution.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Requirements, Verdict } from '../src/domain/types';
import { evaluateTla } from '../src/evaluation/tla/explore';
import { nodeEngine } from '../src/evaluation/tla/nodeEngine';

const ROOT = join(__dirname, '..');
const challenges = JSON.parse(readFileSync(join(ROOT, 'src/data/challenges/tla.json'), 'utf8')) as { id: string; requirements?: Requirements }[];
const EXPECTED: Record<string, Verdict> = {
  ok: 'passed',
  wrong: 'failed',
  cerr: 'compile-error',
  req: 'requirements',
  crash: 'crashed',
  hang: 'timeout',
};

describe.each(challenges)('$id', (challenge) => {
  const tests = readFileSync(join(ROOT, 'src/data/challenges/tla-tests', `${challenge.id}.cfg`), 'utf8');
  const files = readdirSync(join(__dirname, 'testdata', challenge.id)).filter((f) => f.endsWith('.tla'));

  it('has correct and wrong reference solutions', () => {
    const kinds = files.map((f) => f.split(/[_.]/)[0]);
    expect(kinds).toContain('ok');
    expect(kinds).toContain('wrong');
  });

  it.each(files)('%s', async (file) => {
    const kind = file.split(/[_.]/)[0]!;
    expect(EXPECTED[kind], `prefixo desconhecido em ${file}`).toBeDefined();
    const source = readFileSync(join(__dirname, 'testdata', challenge.id, file), 'utf8');
    const result = await evaluateTla(await nodeEngine(), source, { requirements: challenge.requirements ?? {}, tests });
    const detail = [result.error, ...result.failures, ...result.missing, ...result.diagnostics.map((d) => `${d.line}:${d.col} ${d.msg}`)].join(' | ');
    expect(result.verdict, detail).toBe(EXPECTED[kind]);
  });
});
