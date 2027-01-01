import { JobWorkerEvaluator, type JobWorkerOptions } from '../jobWorker';

/** TLA+ in a Web Worker (src/evaluation/tla/tla.worker.ts), entirely in the browser. */
export class TlaEvaluator extends JobWorkerEvaluator {
  constructor(options: JobWorkerOptions) {
    super({ name: 'TLA+', killedMessage: 'A avaliação não terminou: algum estado leva tempo demais para calcular.', ...options });
  }
}

export function browserTlaEvaluator(): TlaEvaluator | null {
  if (typeof Worker === 'undefined' || typeof WebAssembly === 'undefined') return null;
  return new TlaEvaluator({ createWorker: () => new Worker(new URL('./tla.worker.ts', import.meta.url), { type: 'module' }) });
}
