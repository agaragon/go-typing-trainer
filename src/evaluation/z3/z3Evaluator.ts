import { JobWorkerEvaluator, type JobWorkerOptions } from '../jobWorker';
import type { Evaluation, EvaluationSpec } from '../types';

export const NOT_ISOLATED_MESSAGE =
  'O Z3 precisa que a página seja recarregada uma vez (ele usa threads, que o navegador só libera depois que o service worker ativa o isolamento da página). Recarregue e avalie de novo no histórico.';

/** Z3 in a Web Worker (src/evaluation/z3/z3.worker.ts), entirely in the browser. */
export class Z3Evaluator extends JobWorkerEvaluator {
  readonly notice = 'Avaliado no seu navegador pelo Z3. Na primeira vez, o solver (cerca de 9 MB) é baixado; depois fica guardado para uso offline.';

  constructor(options: JobWorkerOptions) {
    super({ name: 'Z3', killedMessage: 'O Z3 não respondeu a tempo: alguma restrição é difícil demais de decidir.', killAfterMs: 15_000, ...options });
  }

  override async evaluate(source: string, spec: EvaluationSpec): Promise<Evaluation> {
    const result = await super.evaluate(source, spec);
    return result.error === 'NOT_ISOLATED' ? { ...result, error: NOT_ISOLATED_MESSAGE } : result;
  }
}

export function browserZ3Evaluator(): Z3Evaluator | null {
  if (typeof Worker === 'undefined' || typeof WebAssembly === 'undefined') return null;
  return new Z3Evaluator({ createWorker: () => new Worker(new URL('./z3.worker.ts', import.meta.url), { type: 'module' }) });
}
