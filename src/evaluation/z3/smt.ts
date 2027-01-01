/**
 * Evaluates an SMT-LIB solution with Z3 without a reference answer to compare
 * against. The challenge's checks run after the solution, in the same context:
 *
 *   EXPECT sat                   ; the solution's own last (check-sat) answer
 *   CHECK SumIsTen               ; must be unsat: no model of the solution
 *     (assert (not (= (+ x y) 10)))   violates the property
 *
 * "Find a solution" challenges check that every model of the user's
 * constraints satisfies the specification (user ⇒ spec); "define a function"
 * challenges check equivalence with a reference for all inputs. PROVE blocks
 * run after (reset-assertions): only the solution's declarations and
 * definitions remain, so an (assert false) cannot make them pass vacuously.
 *
 *   PROVE SameAsReference
 *     (declare-const n Int)
 *     (assert (not (= (abs2 n) (ite (< n 0) (- n) n))))
 *
 * Pure: the solver is passed in as `run(program) → output`.
 */
import type { Evaluation, EvaluationSpec } from '../types';

export interface SmtCheck {
  name: string;
  body: string;
  /** CHECK: with the solution's assertions; PROVE: definitions only. */
  withAssertions: boolean;
}

export interface SmtChecks {
  expect: 'sat' | 'unsat';
  checks: SmtCheck[];
}

export class SmtChecksError extends Error {}

export function parseSmtChecks(text: string): SmtChecks {
  const out: SmtChecks = { expect: 'sat', checks: [] };
  let current: { name: string; body: string[]; withAssertions: boolean } | null = null;
  const flush = () => {
    if (!current) return;
    const body = current.body.map((l) => l.trim()).filter(Boolean);
    if (body.length === 0) throw new SmtChecksError(`${current.name}: corpo vazio`);
    out.checks.push({ name: current.name, body: body.join('\n'), withAssertions: current.withAssertions });
    current = null;
  };
  text.split('\n').forEach((raw, i) => {
    const line = raw.replace(/;.*$/, '').trimEnd();
    if (line.trim() === '') return;
    if (/^\s/.test(line)) {
      if (!current) throw new SmtChecksError(`linha ${i + 1}: comando fora de um CHECK/PROVE`);
      current.body.push(line);
      return;
    }
    flush();
    const [keyword = '', arg = '', ...rest] = line.trim().split(/\s+/);
    if (keyword === 'EXPECT' && (arg === 'sat' || arg === 'unsat') && rest.length === 0) out.expect = arg;
    else if ((keyword === 'CHECK' || keyword === 'PROVE') && /^\w+$/.test(arg) && rest.length === 0) current = { name: arg, body: [], withAssertions: keyword === 'CHECK' };
    else throw new SmtChecksError(`linha ${i + 1}: não reconhecida: ${line.trim()}`);
  });
  flush();
  if (out.checks.length === 0) throw new SmtChecksError('nenhum CHECK/PROVE');
  return out;
}

export const USER_END = '@@user-end';
const CHECK_MARK = '@@check ';

/**
 * The program sent to Z3: the solution, then each check between push/pop with
 * a marker; CHECK blocks first, then (reset-assertions) and the PROVE blocks.
 */
export function buildProgram(source: string, checks: SmtChecks): string {
  const parts = [source.trimEnd(), `(echo "${USER_END}")`];
  const block = (c: SmtCheck) => parts.push(`(echo "${CHECK_MARK}${c.name}")`, '(push)', c.body, '(check-sat)', '(get-model)', '(pop)');
  checks.checks.filter((c) => c.withAssertions).forEach(block);
  const proofs = checks.checks.filter((c) => !c.withAssertions);
  if (proofs.length > 0) parts.push('(reset-assertions)');
  proofs.forEach(block);
  return parts.join('\n');
}

/** Removes ; comments and "strings", keeping line breaks and columns. */
export function stripSmtComments(source: string): string {
  return source.replace(/"(?:[^"]|"")*"/g, (m) => m.replace(/[^\n]/g, ' ')).replace(/;.*$/gm, '');
}

/** Tokens that must appear (outside comments and strings); symbols such as declare-fun match whole. */
export function missingSmtUses(source: string, uses: string[]): string[] {
  const code = stripSmtComments(source);
  return uses
    .filter((t) => !new RegExp(`(^|[\\s()])${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=$|[\\s()])`, 'm').test(code))
    .map((t) => `usar ${t}`);
}

type Result = Omit<Evaluation, 'ms'>;
const empty = (): Result => ({ verdict: 'passed', diagnostics: [], missing: [], failures: [] });

const ANSWER = /^(sat|unsat|unknown)$/;
const ERROR = /^\(error "(?:line (\d+) column (\d+): )?(.*)"\)$/;
const NO_MODEL = /model is not available/;

/** Turns Z3's output for buildProgram(...) into a verdict. */
export function interpret(output: string, checks: SmtChecks): Result {
  const lines = output.split('\n').map((l) => l.trim());
  const end = lines.indexOf(USER_END);
  const userPart = end >= 0 ? lines.slice(0, end) : lines;

  // (get-model) after unsat is harmless: Z3 just says there is no model.
  const errors = userPart.map((l) => ERROR.exec(l)).filter((m): m is RegExpExecArray => m !== null && !NO_MODEL.test(m[3]!));
  if (errors.length > 0) {
    return {
      ...empty(),
      verdict: 'compile-error',
      diagnostics: errors.slice(0, 5).map((m) => ({ line: Number(m[1] ?? 0), col: Number(m[2] ?? 0) + 1, msg: translate(m[3]!), kind: 'syntax' as const })),
    };
  }
  if (end < 0) return { ...empty(), verdict: 'requirements', missing: ['não usar (exit) nem (reset): as verificações rodam depois da sua solução'] };

  const answers = userPart.filter((l) => ANSWER.test(l));
  const last = answers.at(-1);
  if (!last) return { ...empty(), verdict: 'requirements', missing: ['usar (check-sat)'] };
  if (last === 'unknown') return { ...empty(), verdict: 'timeout', error: 'O Z3 não conseguiu decidir a sua última (check-sat) dentro do tempo limite (respondeu unknown).' };
  if (last !== checks.expect) {
    const why = checks.expect === 'sat' ? 'suas restrições não têm solução: confira se alguma contradiz as outras' : 'o Z3 encontrou um modelo, então a propriedade não foi provada';
    return { ...empty(), verdict: 'failed', failures: [`Esperado ${checks.expect}, mas a sua (check-sat) respondeu ${last}: ${why}.`] };
  }

  const missing: string[] = [];
  const failures: string[] = [];
  for (const check of checks.checks) {
    const start = lines.indexOf(`${CHECK_MARK}${check.name}`);
    if (start < 0) return { ...empty(), verdict: 'unavailable', error: `Verificação ${check.name} não rodou.` };
    const next = lines.findIndex((l, i) => i > start && l.startsWith(CHECK_MARK));
    const block = lines.slice(start + 1, next < 0 ? undefined : next);
    const err = block.map((l) => ERROR.exec(l)).find((m) => m && !NO_MODEL.test(m[3]!));
    if (err) {
      missing.push(translate(err[3]!));
      continue;
    }
    const answer = block.find((l) => ANSWER.test(l));
    if (answer === 'unknown') return { ...empty(), verdict: 'timeout', error: `O Z3 não conseguiu decidir a verificação ${check.name} dentro do tempo limite.` };
    if (answer === 'sat') {
      // PROVE blocks quantify over their own name__ constants: show only those, without the suffix.
      const model = formatModel(block.slice(block.indexOf('sat') + 1).join('\n'), !check.withAssertions);
      failures.push(`${check.name} não vale: ${model ? `contraexemplo: ${model}` : 'existe um contraexemplo'}.`);
    } else if (answer !== 'unsat') {
      return { ...empty(), verdict: 'unavailable', error: `Resposta inesperada do Z3 na verificação ${check.name}.` };
    }
  }
  if (missing.length > 0) return { ...empty(), verdict: 'requirements', missing: [...new Set(missing)] };
  if (failures.length > 0) return { ...empty(), verdict: 'failed', failures };
  return empty();
}

/** "(define-fun x () Int 8)" blocks → "x = 8, y = 2" (constants only). With onlyProbes, just the name__ ones, shown as name. */
export function formatModel(model: string, onlyProbes = false): string {
  const flat = model.replace(/\s+/g, ' ');
  const out: string[] = [];
  const re = /\(define-fun (\|[^|]*\||[^\s()]+) \(([^)]*)\) (\([^)]*\)|[^\s()]+) /g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(flat))) {
    const name = m[1]!;
    let depth = 0;
    let i = re.lastIndex;
    const start = i;
    for (; i < flat.length; i++) {
      if (flat[i] === '(') depth++;
      else if (flat[i] === ')') {
        if (depth === 0) break;
        depth--;
      }
    }
    const value = flat.slice(start, i).trim();
    if (m[2]!.trim() === '' && (!onlyProbes || name.endsWith('__'))) {
      out.push(`${onlyProbes ? name.slice(0, -2) : name} = ${value.length > 60 ? `${value.slice(0, 57)}…` : value}`);
    }
    re.lastIndex = i;
  }
  return out.sort().join(', ');
}

function translate(msg: string): string {
  const unknown = /^unknown (constant|function\/constant|function|sort) (.+?)( \(.*)?$/.exec(msg);
  if (unknown) return `declarar ${unknown[2]} (o Z3 não encontrou "${unknown[2]}")`;
  return msg.replace(/\\"/g, '"');
}

export interface SmtRunner {
  run(program: string): Promise<string>;
}

export async function evaluateSmt(runner: SmtRunner, source: string, spec: EvaluationSpec, now: () => number = () => performance.now()): Promise<Evaluation> {
  const t0 = now();
  let checks: SmtChecks;
  try {
    checks = parseSmtChecks(spec.tests);
  } catch (err) {
    return { ...empty(), verdict: 'unavailable', error: `Verificações do desafio inválidas: ${(err as Error).message}`, ms: now() - t0 };
  }
  const missing = missingSmtUses(source, spec.requirements.uses ?? []);
  if (missing.length > 0) return { ...empty(), verdict: 'requirements', missing, ms: now() - t0 };
  const output = await runner.run(buildProgram(source, checks));
  return { ...interpret(output, checks), ms: now() - t0 };
}
