import { describe, expect, it } from 'vitest';
import { DEFAULT_MAX_STATES, parseChecks } from './checks';

describe('parseChecks', () => {
  it('reads every kind of check, with dedented multi-line bodies', () => {
    const c = parseChecks(String.raw`\* comentário
INIT Zero
  x = 0
INVARIANT TypeOK        \* no fim da linha também
    /\ x \in 0..3
    /\ y \in BOOLEAN

REACHABLE Three
  x = 3
STEP Grows
  x' > x
ALLOW_DEADLOCK
MAX_STATES 10
`);
    expect(c).toEqual({
      init: [{ name: 'Zero', expr: 'x = 0' }],
      invariants: [{ name: 'TypeOK', expr: '/\\ x \\in 0..3\n/\\ y \\in BOOLEAN' }],
      reachable: [{ name: 'Three', expr: 'x = 3' }],
      steps: [{ name: 'Grows', expr: "x' > x" }],
      allowDeadlock: true,
      maxStates: 10,
    });
  });

  it('has defaults', () => {
    expect(parseChecks('')).toEqual({ init: [], invariants: [], reachable: [], steps: [], allowDeadlock: false, maxStates: DEFAULT_MAX_STATES });
  });

  it('rejects malformed files', () => {
    expect(() => parseChecks('  x = 1')).toThrow(/fora de INIT/);
    expect(() => parseChecks('INVARIANT\n  x')).toThrow(/precisa de um nome/);
    expect(() => parseChecks('INVARIANT A B\n  x')).toThrow(/precisa de um nome/);
    expect(() => parseChecks('INVARIANT Empty\nREACHABLE R\n  x')).toThrow(/Empty: expressão vazia/);
    expect(() => parseChecks('MAX_STATES lots')).toThrow(/não reconhecida/);
    expect(() => parseChecks('PROPERTY Live')).toThrow(/linha 1: não reconhecida: PROPERTY Live/);
  });
});
