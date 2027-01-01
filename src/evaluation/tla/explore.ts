/**
 * Evaluates a TLA+ solution without TLC: parse (tree-sitter), check the
 * challenge's requirements, then explore every reachable state (breadth-first,
 * with the Spectacle interpreter) and check the challenge's invariants,
 * reachability goals and deadlock freedom. Pure apart from the engine passed in.
 */
import type { Diagnostic, Evaluation, EvaluationSpec } from '../types';
import { ChecksError, parseChecks, type NamedExpr, type TlaChecks } from './checks';
import type { SyntaxNode, TlaEngine, TlaSpecInstance, TlaState } from './engine';

export interface ExploreOptions {
  /** Wall-clock budget for the exploration (the host also kills the worker later). */
  budgetMs?: number;
  now?: () => number;
}

/** Longest counterexample shown in full; longer ones keep the start and the end. */
const MAX_TRACE = 12;

type Result = Omit<Evaluation, 'ms'>;

const empty = (): Result => ({ verdict: 'passed', diagnostics: [], missing: [], failures: [] });

export async function evaluateTla(engine: TlaEngine, source: string, spec: EvaluationSpec, options: ExploreOptions = {}): Promise<Evaluation> {
  const now = options.now ?? (() => performance.now());
  const t0 = now();
  const result = await evaluate(engine, source, spec, t0 + (options.budgetMs ?? 8_000), now);
  return { ...result, ms: now() - t0 };
}

async function evaluate(engine: TlaEngine, source: string, spec: EvaluationSpec, deadline: number, now: () => number): Promise<Result> {
  let checks: TlaChecks;
  try {
    checks = parseChecks(spec.tests);
  } catch (err) {
    // A broken checks file is a bug in the challenge, not in the solution.
    return { ...empty(), verdict: 'unavailable', error: `Verificações do desafio inválidas: ${(err as ChecksError).message}` };
  }

  const diagnostics = syntaxDiagnostics(engine.parser.parse(`${source}\n`).rootNode, source);
  if (diagnostics.length > 0) return { ...empty(), verdict: 'compile-error', diagnostics };

  const missing = [...missingUses(source, spec.requirements.uses ?? []), ...unsupportedModules(source, engine.spectacle.STANDARD_MODULES)];
  if (missing.length > 0) return { ...empty(), verdict: 'requirements', missing };

  let tla: TlaSpecInstance;
  try {
    tla = new engine.spectacle.TLASpec(source, 'Solution.tla');
    await tla.parse();
  } catch (err) {
    return { ...empty(), verdict: 'compile-error', diagnostics: [evalDiagnostic(engine, source, err, 'type')] };
  }

  const declared = missingDeclarations(tla, spec.requirements.defs ?? ['Init', 'Next'], spec.requirements.vars);
  if (declared.length > 0) return { ...empty(), verdict: 'requirements', missing: declared };

  try {
    return explore(engine, tla, checks, deadline, now);
  } catch (err) {
    if (err instanceof Unassigned) {
      return { ...empty(), verdict: 'crashed', error: err.message };
    }
    const d = evalDiagnostic(engine, source, err, 'runtime');
    // Like SANY, an unknown name means the module does not compile.
    if (d.msg.startsWith('identificador desconhecido')) return { ...empty(), verdict: 'compile-error', diagnostics: [{ ...d, kind: 'type' }] };
    return { ...empty(), verdict: 'crashed', diagnostics: d.line > 0 ? [d] : [], error: `Erro ao avaliar a especificação: ${d.msg}` };
  }
}

// ---------------------------------------------------------------- syntax

/** The innermost syntax errors (tree-sitter marks a whole region; the smallest one is the useful one). */
export function syntaxDiagnostics(root: SyntaxNode, source: string): Diagnostic[] {
  const found: Diagnostic[] = [];
  const walk = (node: SyntaxNode): boolean => {
    if (!node.hasError() && !node.isMissing()) return false;
    let inner = false;
    for (const child of node.children) inner = walk(child) || inner;
    if (inner) return true;
    if (node.isMissing()) {
      found.push(at(node, `falta ${node.type === ')' || node.type.length <= 3 ? `"${node.type}"` : node.type}`));
      return true;
    }
    if (node.type === 'ERROR' && node.startPosition.row === 0 && node.children.length > 1) {
      // The whole module failed to parse: the error starts after the last complete unit.
      const units = node.children.map((c) => TOP_LEVEL.has(c.type));
      const lastUnit = units.lastIndexOf(true);
      // Skip the "---- MODULE M ----" header line.
      const start = node.children.slice(lastUnit + 1).find((c) => c.startPosition.row > 0) ?? node;
      const text = (source.split('\n')[start.startPosition.row] ?? '').trim().slice(0, 30);
      found.push(at(start, `erro de sintaxe a partir daqui: "${text}"`));
      return true;
    }
    if (node.type === 'ERROR') {
      const snippet = (node.text.split('\n')[0] ?? '').trim().slice(0, 30);
      found.push(at(node, snippet ? `erro de sintaxe perto de "${snippet}"` : 'erro de sintaxe'));
      return true;
    }
    return false;
  };
  walk(root);
  if (!/^\s*={4,}\s*$/m.test(source)) {
    const last = source.trimEnd().split('\n').length;
    return [{ line: last, col: 1, msg: 'o módulo precisa terminar com uma linha "===="', kind: 'syntax' }];
  }
  if (!/^\s*-{4,}\s*MODULE\s+\w+\s*-{4,}/m.test(source)) {
    return [{ line: 1, col: 1, msg: 'o módulo precisa começar com "---- MODULE Nome ----"', kind: 'syntax' }];
  }
  // Later errors are usually a cascade of the first one.
  return found.slice(0, 1);
}

const TOP_LEVEL = new Set(['extends', 'variable_declaration', 'constant_declaration', 'operator_definition', 'function_definition', 'assumption', 'theorem', 'instance', 'module_definition', 'recursive_declaration']);

function at(node: SyntaxNode, msg: string): Diagnostic {
  return { line: node.startPosition.row + 1, col: node.startPosition.column + 1, msg, kind: 'syntax' };
}

// ---------------------------------------------------------- requirements

/** Removes \* line comments, (* block comments *) and "strings", keeping line breaks. */
export function stripComments(source: string): string {
  return source
    .replace(/\(\*[\s\S]*?\*\)/g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/"(?:[^"\\\n]|\\.)*"/g, (m) => ' '.repeat(m.length))
    .replace(/\\\*.*$/gm, '');
}

/**
 * Tokens that must appear in the solution (outside comments and strings).
 * Keywords such as EXCEPT or UNCHANGED match whole words; operators such as
 * \E, \in or ' match as written.
 */
export function missingUses(source: string, uses: string[]): string[] {
  const code = stripComments(source);
  return uses
    .filter((token) => {
      if (/^\w+$/.test(token)) return !new RegExp(`\\b${token}\\b`).test(code);
      if (/^\\[a-zA-Z]+$/.test(token)) return !new RegExp(`\\${token}(?![a-zA-Z])`).test(code);
      return !code.includes(token);
    })
    .map((token) => `usar ${token}`);
}

export function unsupportedModules(source: string, standard: string[]): string[] {
  const m = /^\s*EXTENDS\s+([\w\s,]+?)\s*$/m.exec(stripComments(source));
  if (!m) return [];
  return (m[1] ?? '')
    .split(/\s*,\s*/)
    .filter((name) => name && !standard.includes(name))
    .map((name) => `EXTENDS ${name}: só os módulos padrão estão disponíveis (Naturals, Integers, Sequences, FiniteSets, TLC)`);
}

function missingDeclarations(tla: TlaSpecInstance, defs: string[], vars: string[] | undefined): string[] {
  const out: string[] = [];
  const defined = new Set(Object.values(tla.spec_obj.op_defs).map((d) => d.name));
  for (const name of defs) if (!defined.has(name)) out.push(`definir ${name}`);
  if (vars) {
    const declared = Object.keys(tla.spec_obj.var_decls);
    const missingVars = vars.filter((v) => !declared.includes(v));
    const extra = declared.filter((v) => !vars.includes(v));
    if (missingVars.length > 0 || extra.length > 0) out.push(`declarar exatamente VARIABLES ${vars.join(', ')}`);
  }
  if (Object.keys(tla.spec_obj.const_decls).length > 0) out.push('não declarar CONSTANTS: defina os valores com ==');
  return out;
}

// ----------------------------------------------------------- exploration

class Unassigned extends Error {}

interface Visit {
  state: TlaState;
  parent: string | null;
}

function explore(engine: TlaEngine, tla: TlaSpecInstance, checks: TlaChecks, deadline: number, now: () => number): Result {
  const S = engine.spectacle;
  const interp = new S.TlaInterpreter();
  const holds = (state: TlaState, check: NamedExpr): boolean => {
    const ctx = new S.Context(null, state, tla.spec_obj.op_defs, {}, {});
    ctx.defns_curr_context = Object.keys(tla.spec_obj.op_defs);
    ctx.setGlobalDefTable(tla.globalDefTable);
    ctx.setSpecObj(tla);
    // The interpreter parses `Expr == <text>`: start on a new, indented line so /\ and \/ lists keep their alignment.
    const value = S.evalExprStrInContext(ctx, `\n  ${check.expr.replace(/\n/g, '\n  ')}`).getVal();
    if (typeof value !== 'boolean') throw new Error(`${check.name} não é uma expressão booleana`);
    return value;
  };

  const initial = guard(() => interp.computeInitStates(tla.spec_obj, {}, false, tla));
  if (initial.length === 0) return { ...empty(), verdict: 'failed', failures: ['Init não gera nenhum estado inicial.'] };

  for (const state of initial) {
    for (const check of checks.init) {
      if (!holds(state, check)) return { ...empty(), verdict: 'failed', failures: [`Estado inicial não satisfaz ${check.name}: ${formatState(state)}`] };
    }
  }

  const seen = new Map<string, Visit>();
  const queue: string[] = [];
  for (const state of initial) {
    const fp = state.fingerprint();
    if (!seen.has(fp)) {
      seen.set(fp, { state, parent: null });
      queue.push(fp);
    }
  }
  const pending = new Set(checks.reachable.map((r) => r.name));
  const stepChecks = checks.steps.map((c) => ({ ...c, expr: unprime(c.expr, Object.keys(tla.spec_obj.var_decls)) }));

  for (let head = 0; head < queue.length; head++) {
    if (now() > deadline) return tooBig(`A exploração passou do tempo limite depois de ${seen.size} estados.`);
    const fp = queue[head]!;
    const { state } = seen.get(fp)!;

    for (const inv of checks.invariants) {
      if (!holds(state, inv)) {
        return { ...empty(), verdict: 'failed', failures: [`Invariante ${inv.name} violado.\n${trace(seen, fp)}`] };
      }
    }
    for (const goal of checks.reachable) if (pending.has(goal.name) && holds(state, goal)) pending.delete(goal.name);

    const next = guard(() => interp.computeNextStates(tla.spec_obj, {}, [state], undefined, tla)).map((c) => c.state.deprimeVars());
    for (const to of next) {
      if (to.fingerprint() === fp) continue; // stuttering step
      for (const check of stepChecks) {
        if (!holds(stepState(S, state, to), check)) {
          return { ...empty(), verdict: 'failed', failures: [`Passo não permitido por ${check.name}.\n${trace(seen, fp, to)}`] };
        }
      }
    }
    if (next.length === 0 && !checks.allowDeadlock) {
      return { ...empty(), verdict: 'failed', failures: [`Deadlock: nenhum passo de Next é possível a partir deste estado.\n${trace(seen, fp)}`] };
    }
    for (const n of next) {
      const nfp = n.fingerprint();
      if (seen.has(nfp)) continue;
      seen.set(nfp, { state: n, parent: fp });
      queue.push(nfp);
      if (seen.size > checks.maxStates) {
        return tooBig(`Mais de ${checks.maxStates} estados alcançáveis: o modelo deste desafio é bem menor. Algum valor cresce sem limite?`);
      }
    }
  }

  if (pending.size > 0) {
    const names = [...pending];
    return {
      ...empty(),
      verdict: 'failed',
      failures: names.map((n) => `Nenhum estado alcançável satisfaz ${n} (${seen.size} estados explorados).`),
    };
  }
  return { ...empty(), via: `no seu navegador, explorando ${seen.size} ${seen.size === 1 ? 'estado' : 'estados'}` };
}

/**
 * The interpreter reads `x' = e` as an assignment, so STEP predicates are
 * evaluated on a plain state holding x and x__next, with x' rewritten.
 */
const NEXT = '__next';

export function unprime(expr: string, vars: string[]): string {
  return vars.reduce((e, v) => e.replace(new RegExp(`\\b${v}'`, 'g'), `${v}${NEXT}`), expr);
}

function stepState(S: TlaEngine['spectacle'], from: TlaState, to: TlaState): TlaState {
  const vars = { ...from.stateVars };
  for (const [k, v] of Object.entries(to.stateVars)) vars[`${k}${NEXT}`] = v;
  return new S.TLAState(vars);
}

function tooBig(error: string): Result {
  return { ...empty(), verdict: 'timeout', error };
}

/** Wraps interpreter calls to turn its "unassigned variables" error into a clear message. */
function guard<T>(fn: () => T): T {
  try {
    return fn();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (/unassigned variables/i.test(msg)) {
      throw new Unassigned('Algum passo não define o próximo valor de todas as variáveis. Use UNCHANGED para as que não mudam.');
    }
    throw err;
  }
}

export function formatState(state: TlaState): string {
  return Object.entries(state.stateVars)
    .map(([k, v]) => `${k} = ${v.toString().replace(/\s+/g, ' ')}`)
    .join(', ');
}

/** The shortest path (BFS) from an initial state to `fp`, plus an optional forbidden last step. */
function trace(seen: Map<string, Visit>, fp: string, forbidden?: TlaState): string {
  const states: TlaState[] = [];
  for (let cur: string | null = fp; cur !== null; cur = seen.get(cur)!.parent) states.unshift(seen.get(cur)!.state);
  if (forbidden) states.push(forbidden);
  const lines = states.map((s, i) => `${i + 1}. ${formatState(s)}${forbidden && i === states.length - 1 ? '   ← passo proibido' : ''}`);
  const shown = lines.length <= MAX_TRACE ? lines : [...lines.slice(0, 3), '…', ...lines.slice(-(MAX_TRACE - 4))];
  return `Contraexemplo (${states.length} ${states.length === 1 ? 'estado' : 'estados'}):\n${shown.join('\n')}`;
}

function evalDiagnostic(engine: TlaEngine, source: string, err: unknown, kind: Diagnostic['kind']): Diagnostic {
  const raw = err instanceof Error ? err.message : String(err);
  const node = engine.spectacle.lastEvalNode();
  let msg = raw;
  if (node && /reading|undefined|not defined|Cannot/i.test(raw) && /^[A-Za-z_]\w*$/.test(node.text)) {
    msg = `identificador desconhecido: ${node.text}`;
  }
  // Positions refer to the interpreter's rewritten text: trust them only if the node is there.
  const row = node?.startPosition.row ?? -1;
  const first = node?.text.split('\n')[0] ?? '';
  const line = row >= 0 && first && (source.split('\n')[row] ?? '').includes(first) ? row + 1 : 0;
  return { line, col: line ? node!.startPosition.column + 1 : 0, msg, kind };
}
