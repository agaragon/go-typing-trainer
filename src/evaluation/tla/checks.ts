/**
 * The checks file of a TLA+ challenge (src/data/challenges/tla-tests/<id>.cfg),
 * loosely modelled on a TLC .cfg file:
 *
 *   \* comment
 *   INIT Empty                  \* holds in every initial state
 *     x = 0
 *   INVARIANT TypeOK            \* holds in every reachable state
 *     /\ small \in 0..3
 *     /\ big \in 0..5
 *   REACHABLE FourLitres        \* some reachable state satisfies it
 *     big = 4
 *   STEP OnlyPours              \* holds in every step that changes a variable
 *     small' + big' <= small + big \/ small' \in {0, 3} \/ big' \in {0, 5}
 *   ALLOW_DEADLOCK              \* states without successors are fine
 *   MAX_STATES 500              \* exploration limit (default 2000)
 *
 * The body of INIT/INVARIANT/REACHABLE/STEP is the indented block below the header; it is
 * dedented, so alignment-sensitive /\ and \/ lists keep their layout.
 */
export interface NamedExpr {
  name: string;
  expr: string;
}

export interface TlaChecks {
  init: NamedExpr[];
  invariants: NamedExpr[];
  reachable: NamedExpr[];
  /** Action predicates over x and x', checked on every non-stuttering step. */
  steps: NamedExpr[];
  allowDeadlock: boolean;
  maxStates: number;
}

export const DEFAULT_MAX_STATES = 2000;

export class ChecksError extends Error {}

export function parseChecks(text: string): TlaChecks {
  const checks: TlaChecks = { init: [], invariants: [], reachable: [], steps: [], allowDeadlock: false, maxStates: DEFAULT_MAX_STATES };
  const lines = text.split('\n').map((l) => l.replace(/\\\*.*$/, '').trimEnd());
  let current: { kind: 'init' | 'invariants' | 'reachable' | 'steps'; name: string; body: string[] } | null = null;
  const flush = () => {
    if (!current) return;
    const body = current.body.filter((l) => l.trim() !== '');
    if (body.length === 0) throw new ChecksError(`${current.name}: expressão vazia`);
    const indent = Math.min(...body.map((l) => l.length - l.trimStart().length));
    checks[current.kind].push({ name: current.name, expr: body.map((l) => l.slice(indent)).join('\n') });
    current = null;
  };
  lines.forEach((line, i) => {
    if (line.trim() === '') return;
    if (/^\s/.test(line)) {
      if (!current) throw new ChecksError(`linha ${i + 1}: expressão fora de INIT/INVARIANT/REACHABLE/STEP`);
      current.body.push(line);
      return;
    }
    flush();
    const [keyword = '', ...rest] = line.trim().split(/\s+/);
    const arg = rest[0] ?? '';
    const kinds = { INIT: 'init', INVARIANT: 'invariants', REACHABLE: 'reachable', STEP: 'steps' } as const;
    if (keyword in kinds) {
      if (rest.length !== 1 || !/^\w+$/.test(arg)) throw new ChecksError(`linha ${i + 1}: ${keyword} precisa de um nome`);
      current = { kind: kinds[keyword as keyof typeof kinds], name: arg, body: [] };
    } else if (keyword === 'ALLOW_DEADLOCK' && rest.length === 0) {
      checks.allowDeadlock = true;
    } else if (keyword === 'MAX_STATES' && rest.length === 1 && /^\d+$/.test(arg)) {
      checks.maxStates = Number(arg);
    } else {
      throw new ChecksError(`linha ${i + 1}: não reconhecida: ${line.trim()}`);
    }
  });
  flush();
  return checks;
}
