import type { CodeEvaluator, Evaluation, EvaluationSpec } from '../types';
import type { WorkerLike } from '../workerEvaluator';

export interface TlaEvaluatorOptions {
  createWorker: () => WorkerLike;
  /** Exploration budget inside the worker; past it the verdict is "timeout". */
  budgetMs?: number;
  /** Hard limit: the worker is terminated (a single state that never finishes evaluating). */
  killAfterMs?: number;
  now?: () => number;
}

type Reply = { id: number; result?: Evaluation | null; error?: string };

/**
 * Evaluates TLA+ in a Web Worker (src/evaluation/tla/tla.worker.ts), entirely
 * in the browser. One evaluation at a time; a worker that stops answering is
 * terminated and replaced.
 */
export class TlaEvaluator implements CodeEvaluator {
  private worker: WorkerLike | null = null;
  private nextId = 1;
  private chain: Promise<unknown> = Promise.resolve();
  private readonly budgetMs: number;
  private readonly killAfterMs: number;
  private readonly now: () => number;

  constructor(private readonly options: TlaEvaluatorOptions) {
    this.budgetMs = options.budgetMs ?? 8_000;
    this.killAfterMs = options.killAfterMs ?? 20_000;
    this.now = options.now ?? (() => performance.now());
  }

  warmUp(): void {
    // A failed warm-up is not an error yet: evaluate() retries with a fresh worker.
    this.request({ type: 'load' }, 60_000).catch(() => undefined);
  }

  evaluate(source: string, spec: EvaluationSpec): Promise<Evaluation> {
    const job = this.chain.then(() => this.run(source, spec));
    this.chain = job.catch(() => undefined);
    return job;
  }

  private async run(source: string, spec: EvaluationSpec): Promise<Evaluation> {
    const t0 = this.now();
    const base = { diagnostics: [], missing: [], failures: [] };
    try {
      // The first request also loads the interpreter: give it extra time.
      const result = (await this.request({ type: 'evaluate', source, spec, budgetMs: this.budgetMs }, this.killAfterMs + 30_000)) as Evaluation;
      return result;
    } catch (err) {
      this.reset();
      if (err instanceof Killed) {
        return { ...base, verdict: 'timeout', error: 'A avaliação não terminou: algum estado leva tempo demais para calcular.', ms: this.now() - t0 };
      }
      return { ...base, verdict: 'unavailable', error: err instanceof Error ? err.message : String(err), ms: this.now() - t0 };
    }
  }

  private readonly pending = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void }>();

  private ensureWorker(): WorkerLike {
    if (this.worker) return this.worker;
    const worker = this.options.createWorker();
    worker.onmessage = (event: MessageEvent) => {
      const reply = event.data as Reply;
      const p = this.pending.get(reply.id);
      if (!p) return;
      this.pending.delete(reply.id);
      if (reply.error !== undefined) p.reject(new Error(reply.error));
      else p.resolve(reply.result);
    };
    worker.onerror = (event: ErrorEvent) => {
      event.preventDefault?.();
      this.failAll(new Error(event.message || 'O avaliador TLA+ não carregou.'));
    };
    return (this.worker = worker);
  }

  private request(message: object, timeoutMs: number): Promise<unknown> {
    const worker = this.ensureWorker();
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Killed());
      }, timeoutMs);
      this.pending.set(id, {
        resolve: (v) => (clearTimeout(timer), resolve(v)),
        reject: (e) => (clearTimeout(timer), reject(e)),
      });
      worker.postMessage({ ...message, id });
    });
  }

  private failAll(err: Error): void {
    const all = [...this.pending.values()];
    this.pending.clear();
    for (const p of all) p.reject(err);
  }

  private reset(): void {
    this.worker?.terminate();
    this.worker = null;
    this.failAll(new Error('O avaliador TLA+ foi reiniciado.'));
  }
}

class Killed extends Error {}

export function browserTlaEvaluator(): TlaEvaluator | null {
  if (typeof Worker === 'undefined' || typeof WebAssembly === 'undefined') return null;
  return new TlaEvaluator({ createWorker: () => new Worker(new URL('./tla.worker.ts', import.meta.url), { type: 'module' }) });
}
