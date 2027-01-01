// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { EvaluationSpec } from '../types';
import { evaluateTla, missingUses, stripComments, unprime, unsupportedModules } from './explore';
import { nodeEngine } from './nodeEngine';

const JUGS = String.raw`---- MODULE Jugs ----
EXTENDS Naturals
VARIABLES small, big
Min(m, n) == IF m < n THEN m ELSE n
Init == small = 0 /\ big = 0
FillSmall == small' = 3 /\ big' = big
FillBig == big' = 5 /\ small' = small
EmptySmall == small' = 0 /\ big' = big
EmptyBig == big' = 0 /\ small' = small
SmallToBig == LET poured == Min(big + small, 5) - big
              IN /\ big' = big + poured
                 /\ small' = small - poured
BigToSmall == LET poured == Min(big + small, 3) - small
              IN /\ big' = big - poured
                 /\ small' = small + poured
Next == \/ FillSmall \/ FillBig \/ EmptySmall \/ EmptyBig \/ SmallToBig \/ BigToSmall
====`;

const CHECKS = String.raw`INVARIANT TypeOK
  /\ small \in 0..3
  /\ big \in 0..5
REACHABLE FourLitres
  big = 4
`;

const spec: EvaluationSpec = { requirements: { vars: ['small', 'big'] }, tests: CHECKS };
const run = async (source: string, s: Partial<EvaluationSpec> = {}) => evaluateTla(await nodeEngine(), source, { ...spec, ...s });
const counter = (next: string, extra = '') => `---- MODULE C ----\nEXTENDS Naturals\nVARIABLE x\n${extra}Init == x = 0\nNext == ${next}\n====\n`;
const xSpec = (tests: string, requirements = {}) => ({ requirements: { vars: ['x'], ...requirements }, tests });

describe('evaluateTla', () => {
  it('passes a correct spec and says how many states it explored', async () => {
    const e = await run(JUGS);
    expect(e.verdict).toBe('passed');
    expect(e.via).toBe('no seu navegador, explorando 16 estados');
    expect(e.ms).toBeGreaterThanOrEqual(0);
  });

  it('shows the shortest counterexample for a violated invariant', async () => {
    const e = await run(JUGS, { tests: 'INVARIANT NotFour\n  big /= 4\n' });
    expect(e.verdict).toBe('failed');
    expect(e.failures[0]).toBe(
      [
        'Invariante NotFour violado.',
        'Contraexemplo (7 estados):',
        '1. small = 0, big = 0',
        '2. small = 0, big = 5',
        '3. small = 3, big = 2',
        '4. small = 0, big = 2',
        '5. small = 2, big = 0',
        '6. small = 2, big = 5',
        '7. small = 3, big = 4',
      ].join('\n'),
    );
  });

  it('marks the forbidden step of a STEP check, and ignores stuttering', async () => {
    const e = await run(JUGS, { tests: "STEP SmallJumps\n  big' - big <= 3\n" });
    expect(e.failures[0]).toBe('Passo não permitido por SmallJumps.\nContraexemplo (2 estados):\n1. small = 0, big = 0\n2. small = 0, big = 5   ← passo proibido');
    const stutter = await run(counter("x' = x"), xSpec("STEP Grows\n  x' > x\n"));
    expect(stutter.verdict).toBe('passed');
  });

  it('checks initial states, reachability and deadlock', async () => {
    expect((await run(counter("x' = IF x = 2 THEN 0 ELSE x + 1"), xSpec('INIT One\n  x = 1\n'))).failures[0]).toBe('Estado inicial não satisfaz One: x = 0');
    const unreachable = await run(counter("x' = IF x = 2 THEN 0 ELSE x + 1"), xSpec('REACHABLE Three\n  x = 3\n'));
    expect(unreachable.failures).toEqual(['Nenhum estado alcançável satisfaz Three (3 estados explorados).']);
    const stuck = await run(counter("x < 2 /\\ x' = x + 1"), xSpec('INVARIANT T\n  TRUE\n'));
    expect(stuck.verdict).toBe('failed');
    expect(stuck.failures[0]).toMatch(/^Deadlock: .*\nContraexemplo \(3 estados\):\n1\. x = 0\n2\. x = 1\n3\. x = 2$/);
    expect((await run(counter("x < 2 /\\ x' = x + 1"), xSpec('ALLOW_DEADLOCK\n'))).verdict).toBe('passed');
    expect((await run(counter("x' = x", 'Empty == {}\n').replace('Init == x = 0', 'Init == x \\in Empty'), xSpec(''))).failures).toEqual([
      'Init não gera nenhum estado inicial.',
    ]);
  });

  it('gives up on models that are too big', async () => {
    const e = await run(counter("x' = x + 1"), xSpec('MAX_STATES 50\n'));
    expect(e.verdict).toBe('timeout');
    expect(e.error).toMatch(/^Mais de 50 estados/);
    let t = 0;
    const slow = await evaluateTla(await nodeEngine(), counter("x' = x + 1"), xSpec(''), { budgetMs: 10, now: () => (t += 1) });
    expect(slow.verdict).toBe('timeout');
    expect(slow.error).toMatch(/tempo limite/);
  });

  it('reports syntax errors with their position', async () => {
    const broken = await run(counter("x' = x +"), xSpec(''));
    expect(broken.verdict).toBe('compile-error');
    expect(broken.diagnostics).toEqual([{ line: 5, col: 1, msg: `erro de sintaxe a partir daqui: "Next == x' = x +"`, kind: 'syntax' }]);
    const paren = await run(JUGS.replace('Min(big + small, 5) - big', 'Min(big + small, 5 - big'));
    expect(paren.diagnostics).toHaveLength(1);
    expect(paren.diagnostics[0]!.line).toBe(11);
    expect((await run(JUGS.replace('====', ''))).diagnostics[0]!.msg).toMatch(/terminar com uma linha "===="/);
    expect((await run(JUGS.replace('---- MODULE Jugs ----', 'MODULE Jugs'))).diagnostics[0]!.msg).toMatch(/começar com "---- MODULE Nome ----"/);
  });

  it('treats unknown names as a compile error, like SANY', async () => {
    const e = await run(JUGS.replace("big' = 0 /\\ small' = small", "big' = 0 /\\ small' = smal"));
    expect(e.verdict).toBe('compile-error');
    expect(e.diagnostics).toEqual([{ line: 9, col: 34, msg: 'identificador desconhecido: smal', kind: 'type' }]);
  });

  it('explains a step that forgets a variable', async () => {
    const e = await run(JUGS.replace("big' = 0 /\\ small' = small", "big' = 0"));
    expect(e.verdict).toBe('crashed');
    expect(e.error).toMatch(/UNCHANGED/);
  });

  it('reports other evaluation errors as crashes', async () => {
    const e = await run(counter("x' = x"), xSpec('INVARIANT NotBool\n  x + 1\n'));
    expect(e.verdict).toBe('crashed');
    expect(e.error).toBe('Erro ao avaliar a especificação: NotBool não é uma expressão booleana');
  });

  it('checks the requirements before exploring', async () => {
    expect((await run(JUGS, { requirements: { vars: ['small'] } })).missing).toEqual(['declarar exatamente VARIABLES small']);
    expect((await run(JUGS, { requirements: { defs: ['Init', 'Next', 'TypeOK'] } })).missing).toEqual(['definir TypeOK']);
    expect((await run(JUGS, { requirements: { uses: ['UNCHANGED', 'LET'] } })).missing).toEqual(['usar UNCHANGED']);
    expect((await run(JUGS.replace('EXTENDS Naturals', 'EXTENDS Naturals, Folds'))).missing[0]).toMatch(/^EXTENDS Folds: só os módulos padrão/);
    const constants = await run(counter("x' = x", 'CONSTANT N\n'), xSpec(''));
    expect(constants.verdict).toBe('requirements');
    expect(constants.missing).toEqual(['não declarar CONSTANTS: defina os valores com ==']);
  });

  it('is unavailable when the challenge checks are broken', async () => {
    const e = await run(JUGS, { tests: 'PROPERTY Live\n' });
    expect(e.verdict).toBe('unavailable');
    expect(e.error).toMatch(/^Verificações do desafio inválidas/);
  });
});

describe('text helpers', () => {
  it('strips comments and strings', () => {
    expect(stripComments('a \\* UNCHANGED\n(* EXCEPT\n *) b "CHOOSE" c')).toBe('a \n         \n    b          c');
  });

  it('matches keywords as words and operators as written', () => {
    const src = 'Next == \\E v \\in S : x\' = [x EXCEPT ![1] = v] \\* UNCHANGED';
    expect(missingUses(src, ['EXCEPT', 'UNCHANGED', '\\E', '\\A', '\\in', "'", 'EXCEPTION'])).toEqual(['usar UNCHANGED', 'usar \\A', 'usar EXCEPTION']);
    expect(missingUses('x \\intersect y', ['\\in'])).toEqual(['usar \\in']);
  });

  it('lists non-standard modules only', () => {
    expect(unsupportedModules('EXTENDS Naturals, Sequences', ['Naturals', 'Sequences'])).toEqual([]);
    expect(unsupportedModules('no extends here', [])).toEqual([]);
  });

  it('rewrites primed variables for STEP checks', () => {
    expect(unprime("x' = x + 1 /\\ xs' = xs /\\ porta'.aberta", ['x', 'porta'])).toBe("x__next = x + 1 /\\ xs' = xs /\\ porta__next.aberta");
  });
});
