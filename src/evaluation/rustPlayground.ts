import type { CodeEvaluator, Diagnostic, Evaluation, EvaluationSpec } from './types';

/**
 * Rust evaluator. Unlike Go, Rust cannot be compiled in the browser (there is
 * no rustc for WebAssembly that a phone could download), so the solution and
 * the challenge's tests are sent to the official Rust Playground, which runs
 * `cargo test`. Everything here except PlaygroundEvaluator.evaluate is pure.
 */

export const PLAYGROUND_URL = 'https://play.rust-lang.org/execute';
const VIA = 'pelo Rust Playground';

/** What /execute answers; `error` comes alone (with HTTP 500) when the run timed out. */
export interface PlaygroundReply {
  success?: boolean;
  exitDetail?: string;
  stdout?: string;
  stderr?: string;
  error?: string;
}

export interface Program {
  code: string;
  /** Lines 1..solutionLines are the user's; the tests come after. */
  solutionLines: number;
}

/** The tests file is a `#[cfg(test)] mod checks { use super::*; ... }` appended to the solution. */
export function buildProgram(solution: string, tests: string): Program {
  const body = solution.replace(/\s+$/, '');
  return { code: `${body}\n\n${tests}`, solutionLines: body.split('\n').length };
}

export function requestBody(code: string): string {
  return JSON.stringify({ channel: 'stable', mode: 'debug', edition: '2024', crateType: 'lib', tests: true, backtrace: false, code });
}

/** Removes comments and string/char literals so that requirements only match code. */
export function stripCommentsAndStrings(src: string): string {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/\/\/[^\n]*/g, ' ')
    .replace(/r(#*)"[\s\S]*?"\1/g, '""')
    .replace(/"(?:\\[\s\S]|[^"\\])*"/g, '""')
    .replace(/'(?:\\.|[^'\\\n])'/g, "' '");
}

/**
 * Constructs the prompt asks for, checked textually (there is no Rust parser in
 * the browser). Words match whole words ("for" does not match "format!"); other
 * tokens ("?", "'a", ".entry(") match anywhere in the code.
 */
export function missingUses(source: string, uses: readonly string[]): string[] {
  const code = stripCommentsAndStrings(source);
  return uses
    .filter((u) => {
      const word = /^\w+$/.test(u);
      return word ? !new RegExp(`\\b${u}\\b`).test(code) : !code.includes(u);
    })
    .map((u) => `A solução precisa usar \`${u}\`, como pede o enunciado.`);
}

interface CompilerError {
  line: number;
  col: number;
  msg: string;
}

/** `error[E0308]: mismatched types` + ` --> src/lib.rs:4:5` + the first `^^^ label`. */
function compilerErrors(stderr: string): CompilerError[] {
  const out: CompilerError[] = [];
  const re = /^error(?:\[(E\d+)\])?: (.+)\n\s*--> [^\n]*?:(\d+):(\d+)\n((?:[ \t]*(?:\d+ )?\|[^\n]*\n?)*)/gm;
  for (const m of stderr.matchAll(re)) {
    const snippet = m[5] ?? '';
    // The primary label (^^^) says what is wrong; secondary ones (---) give context.
    const label = (/\^+ ([^\n]+)/.exec(snippet) ?? /-+ ([^\n]+)/.exec(snippet))?.[1]?.trim();
    const title = m[1] ? `${m[1]}: ${m[2]}` : m[2]!;
    out.push({ line: Number(m[3]), col: Number(m[4]), msg: label ? `${title} (${label})` : title });
  }
  return out;
}

interface Panic {
  test: string;
  file: string;
  line: number;
  col: number;
  message: string;
}

/** Panics of the test threads; a panic in a thread the solution spawned only matters if it fails a test. */
function panics(stdout: string): Panic[] {
  const re = /thread '([^']+)'(?: \(\d+\))? panicked at ([^\n]+?):(\d+):(\d+):\n([\s\S]*?)(?=\nnote: |\n\n|\n?$)/g;
  return [...stdout.matchAll(re)].filter((m) => m[1]!.startsWith('checks::')).map((m) => ({
    test: m[1]!.replace(/^checks::/, ''),
    file: m[2]!,
    line: Number(m[3]),
    col: Number(m[4]),
    message: m[5]!.trim(),
  }));
}

/** "assertion `left == right` failed: ctx\n left: 1\n right: 2" → "ctx: obtido 1, esperado 2". */
export function describeAssertion(message: string, test: string): string {
  const eq = /^assertion `left (==|!=) right` failed(?:: ([\s\S]*?))?\n\s*left: ([\s\S]*?)\n\s*right: ([\s\S]*)$/.exec(message);
  if (eq) {
    const [, op, ctx, left, right] = eq;
    const what = ctx?.trim() || `teste ${test}`;
    return op === '==' ? `${what}: obtido ${left!.trim()}, esperado ${right!.trim()}` : `${what}: não deveria ser ${right!.trim()}`;
  }
  return message.replace(/^assertion failed: /, `teste ${test}: falhou `).replace(/\s*\n\s*/g, ' ');
}

const isProgramFile = (file: string) => !file.startsWith('/') && !file.includes('rustc');

/** Turns a Playground (or local `cargo test`) reply into a verdict. Pure. */
export function interpret(reply: PlaygroundReply, solutionLines: number, ms: number): Evaluation {
  const base = { diagnostics: [] as Diagnostic[], missing: [] as string[], failures: [] as string[], ms, via: VIA };
  if (reply.error !== undefined) {
    if (/timed out|deadline/i.test(reply.error)) {
      return { ...base, verdict: 'timeout', error: 'Tempo esgotado: laço infinito ou espera que nunca termina (o Rust Playground interrompe em cerca de 10 s).' };
    }
    return { ...base, verdict: 'unavailable', error: `O Rust Playground não conseguiu avaliar: ${reply.error}` };
  }
  const stdout = reply.stdout ?? '';
  const stderr = reply.stderr ?? '';
  const ranTests = /running \d+ tests?/.test(stdout);

  if (!ranTests && !reply.success && /^error/m.test(stderr)) {
    const errors = compilerErrors(stderr);
    const inSolution = errors.filter((e) => e.line <= solutionLines);
    if (errors.length > 0 && inSolution.length === 0) {
      // The solution compiles on its own; the tests don't compile against it:
      // a missing function, a different name or signature.
      return {
        ...base,
        verdict: 'requirements',
        missing: errors.map((e) => `Os testes não compilam com a sua solução; confira nomes e assinaturas pedidos no enunciado. ${e.msg}`),
      };
    }
    return {
      ...base,
      verdict: 'compile-error',
      diagnostics: inSolution.map((e) => ({ line: e.line, col: e.col, msg: e.msg, kind: 'type' as const })),
      ...(errors.length === 0 && { error: stderr.split('\n').find((l) => l.startsWith('error')) ?? 'Não compila.' }),
    };
  }

  if (reply.success && ranTests) return { ...base, verdict: 'passed' };

  const found = panics(stdout);
  const crash = found.find((p) => !(isProgramFile(p.file) && p.line > solutionLines));
  if (crash) {
    const inSolution = isProgramFile(crash.file) && crash.line <= solutionLines;
    const msg = `panic: ${crash.message.replace(/\s*\n\s*/g, ' ')}`;
    return {
      ...base,
      verdict: 'crashed',
      diagnostics: inSolution ? [{ line: crash.line, col: crash.col, msg, kind: 'runtime' }] : [],
      ...(!inSolution && { error: `${msg} (no teste ${crash.test})` }),
    };
  }
  if (found.length > 0) return { ...base, verdict: 'failed', failures: found.map((p) => describeAssertion(p.message, p.test)) };
  if (/overflowed its stack/.test(stderr + stdout)) {
    return { ...base, verdict: 'crashed', error: 'Estouro de pilha: recursão sem fim?' };
  }
  return { ...base, verdict: 'crashed', error: `O programa abortou: ${reply.exitDetail ?? 'motivo desconhecido'}.` };
}

export interface PlaygroundEvaluatorOptions {
  fetch?: typeof fetch;
  url?: string;
  /** Network limit; the Playground itself stops runs after about 10 s. */
  timeoutMs?: number;
  now?: () => number;
}

export class PlaygroundEvaluator implements CodeEvaluator {
  readonly notice = 'Ao finalizar, sua solução é enviada ao Rust Playground (play.rust-lang.org), que compila e roda os testes. Precisa de internet.';
  private readonly fetch: typeof fetch;
  private readonly url: string;
  private readonly timeoutMs: number;
  private readonly now: () => number;

  constructor(options: PlaygroundEvaluatorOptions = {}) {
    this.fetch = options.fetch ?? ((...args) => globalThis.fetch(...args));
    this.url = options.url ?? PLAYGROUND_URL;
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.now = options.now ?? (() => performance.now());
  }

  warmUp(): void {
    /* nothing to download */
  }

  async evaluate(source: string, spec: EvaluationSpec): Promise<Evaluation> {
    const t0 = this.now();
    const unavailable = (error: string): Evaluation => ({
      verdict: 'unavailable', diagnostics: [], missing: [], failures: [], error, ms: this.now() - t0, via: VIA,
    });
    const missing = missingUses(source, spec.requirements.uses ?? []);
    if (missing.length > 0) {
      return { verdict: 'requirements', diagnostics: [], missing, failures: [], ms: this.now() - t0, via: 'no seu navegador' };
    }
    const program = buildProgram(source, spec.tests);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    let res: Response;
    try {
      res = await this.fetch(this.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: requestBody(program.code),
        signal: controller.signal,
      });
    } catch {
      return unavailable('Não foi possível falar com o Rust Playground. Verifique a conexão e tente de novo.');
    } finally {
      clearTimeout(timer);
    }
    if (res.status === 429) return unavailable('O Rust Playground recusou por excesso de pedidos. Tente de novo em alguns minutos.');
    let reply: PlaygroundReply;
    try {
      reply = (await res.json()) as PlaygroundReply;
    } catch {
      return unavailable(`Resposta inesperada do Rust Playground (HTTP ${res.status}).`);
    }
    return interpret(reply, program.solutionLines, this.now() - t0);
  }
}
