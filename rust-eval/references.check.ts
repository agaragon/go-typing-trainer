/**
 * Checks every Rust challenge against its reference solutions, with the local
 * rustc instead of the Playground, using the same program builder and the same
 * interpreter of the test output as the app (src/evaluation/rustPlayground.ts).
 *
 * rust-eval/testdata/<challenge id>/<kind>_<name>.rs, where kind says the
 * expected verdict: ok → passed, wrong → failed, cerr → compile-error,
 * badsig/req → requirements, panic → crashed, hang → timeout.
 * Every challenge needs at least one ok and one wrong solution.
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { buildProgram, interpret, missingUses, type PlaygroundReply } from '../src/evaluation/rustPlayground';
import type { Verdict } from '../src/domain/types';

const ROOT = join(__dirname, '..');
const challenges = JSON.parse(readFileSync(join(ROOT, 'src/data/challenges/rust.json'), 'utf8')) as {
  id: string;
  requirements?: { uses?: string[] };
}[];
const EXPECTED: Record<string, Verdict> = {
  ok: 'passed',
  wrong: 'failed',
  cerr: 'compile-error',
  badsig: 'requirements',
  req: 'requirements',
  panic: 'crashed',
  hang: 'timeout',
};
const work = mkdtempSync(join(tmpdir(), 'rust-refs-'));
afterAll(() => rmSync(work, { recursive: true, force: true }));

/** Same steps as PlaygroundEvaluator.evaluate, with `cargo test` replaced by rustc --test. */
function judge(source: string, tests: string, uses: string[], name: string): Verdict {
  if (missingUses(source, uses).length > 0) return 'requirements';
  const program = buildProgram(source, tests);
  const dir = mkdtempSync(join(work, `${name}-`));
  writeFileSync(join(dir, 'lib.rs'), program.code);
  const build = spawnSync('rustc', ['--edition', '2024', '--test', '-o', 'tests', 'lib.rs'], { cwd: dir, encoding: 'utf8' });
  let reply: PlaygroundReply;
  if (build.status !== 0) {
    reply = { success: false, stdout: '', stderr: build.stderr };
  } else {
    const run = spawnSync(join(dir, 'tests'), ['--test-threads=1'], { cwd: dir, encoding: 'utf8', timeout: 5_000 });
    reply =
      run.error && (run.error as NodeJS.ErrnoException).code === 'ETIMEDOUT'
        ? { error: 'The operation timed out: deadline has elapsed' }
        : { success: run.status === 0, stdout: run.stdout, stderr: run.stderr, exitDetail: `status ${run.status ?? run.signal}` };
  }
  return interpret(reply, program.solutionLines, 0).verdict;
}

describe.each(challenges)('$id', (challenge) => {
  const tests = readFileSync(join(ROOT, 'src/data/challenges/rust-tests', `${challenge.id}.rs`), 'utf8');
  const files = readdirSync(join(__dirname, 'testdata', challenge.id)).filter((f) => f.endsWith('.rs'));

  it('has correct and wrong reference solutions', () => {
    expect(files.some((f) => f.startsWith('ok_'))).toBe(true);
    expect(files.some((f) => f.startsWith('wrong_'))).toBe(true);
  });

  it.each(files)('%s', (file) => {
    const kind = file.split('_')[0]!;
    expect(EXPECTED[kind], `prefixo desconhecido em ${file}`).toBeDefined();
    const source = readFileSync(join(__dirname, 'testdata', challenge.id, file), 'utf8');
    expect(judge(source, tests, challenge.requirements?.uses ?? [], file.replace(/\W/g, '_'))).toBe(EXPECTED[kind]);
  });
});
