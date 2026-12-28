import type { CheckResult, CodeEvaluator, Evaluation, EvaluationSpec, RunOutcome, RunResult } from './types';
import { decide, needsRun } from './verdict';

/** The subset of Worker used here (lets tests inject a fake). */
export interface WorkerLike {
  postMessage(message: unknown): void;
  terminate(): void;
  onmessage: ((event: MessageEvent) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
}

type Reply = { id: number; result?: unknown; exited?: boolean; error?: string };

export interface WorkerEvaluatorOptions {
  createWorker: () => WorkerLike;
  /** Time limit for one test run (the static check has its own generous limit). */
  timeoutMs?: number;
  now?: () => number;
}

class Timeout extends Error {}
class Exited extends Error {}

/**
 * Runs the Go evaluator (public/wasm/eval-worker.js) in a Web Worker.
 *
 * - Requests are serialised: one evaluation at a time.
 * - A run that exceeds the time limit (infinite loop) terminates the worker;
 *   a Go runtime abort (deadlock) makes the worker exit. Either way the next
 *   request gets a fresh worker, so the page never freezes.
 * - If the module cannot be loaded (offline on first use, no build), the
 *   verdict is "unavailable" and nothing is stored.
 */
export class WorkerEvaluator implements CodeEvaluator {
  private worker: WorkerLike | null = null;
  private nextId = 1;
  private chain: Promise<unknown> = Promise.resolve();
  private readonly timeoutMs: number;
  private readonly now: () => number;

  constructor(private readonly options: WorkerEvaluatorOptions) {
    this.timeoutMs = options.timeoutMs ?? 5_000;
    this.now = options.now ?? (() => performance.now());
  }

  warmUp(): void {
    this.ensureWorker();
  }

  evaluate(source: string, spec: EvaluationSpec): Promise<Evaluation> {
    const job = this.chain.then(() => this.runEvaluation(source, spec));
    this.chain = job.catch(() => undefined);
    return job;
  }

  private async runEvaluation(source: string, spec: EvaluationSpec): Promise<Evaluation> {
    const t0 = this.now();
    let check: CheckResult;
    try {
      // Loading the module is part of the first request: allow it more time.
      check = (await this.request({ type: 'check', source, requirements: spec.requirements }, 60_000)) as CheckResult;
    } catch (err) {
      this.reset();
      return {
        verdict: 'unavailable',
        diagnostics: [],
        missing: [],
        failures: [],
        error: err instanceof Error ? err.message : String(err),
        ms: this.now() - t0,
      };
    }
    if (!needsRun(check)) return decide(check, null, this.now() - t0);

    let outcome: RunOutcome;
    try {
      const result = (await this.request({ type: 'run', source, tests: spec.tests }, this.timeoutMs)) as RunResult;
      outcome = { kind: 'result', result };
    } catch (err) {
      this.reset();
      if (err instanceof Timeout) outcome = { kind: 'timeout' };
      else if (err instanceof Exited) outcome = { kind: 'exited' };
      else return decide(check, null, this.now() - t0);
    }
    return decide(check, outcome, this.now() - t0);
  }

  private ensureWorker(): WorkerLike {
    this.worker ??= this.options.createWorker();
    return this.worker;
  }

  private reset(): void {
    this.worker?.terminate();
    this.worker = null;
  }

  private request(message: Record<string, unknown>, timeoutMs: number): Promise<unknown> {
    const worker = this.ensureWorker();
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Timeout('timeout')), timeoutMs);
      worker.onmessage = ({ data }: MessageEvent<Reply>) => {
        if (data.id !== id) return;
        clearTimeout(timer);
        if (data.exited) reject(new Exited('exited'));
        else if (data.error) reject(new Error(data.error));
        else resolve(data.result);
      };
      worker.onerror = (e) => {
        clearTimeout(timer);
        reject(new Error(e.message || 'Falha ao carregar o avaliador.'));
      };
      worker.postMessage({ id, ...message });
    });
  }
}

/** Browser factory: the worker and the WASM module live in public/wasm/. */
export function browserEvaluator(): CodeEvaluator | null {
  if (typeof Worker === 'undefined' || typeof WebAssembly === 'undefined') return null;
  const url = `${import.meta.env.BASE_URL}wasm/eval-worker.js`;
  return new WorkerEvaluator({ createWorker: () => new Worker(url) as unknown as WorkerLike });
}
