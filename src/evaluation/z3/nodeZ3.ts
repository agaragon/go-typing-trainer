/** Z3 in Node (tests and reference checks), with the same limits as the browser worker. */
import { init, killThreads } from 'z3-solver';
import type { SmtRunner } from './smt';

type Api = Awaited<ReturnType<typeof init>>;
let api: Promise<Api> | null = null;

export const Z3_TIMEOUT_MS = 4000;

export function nodeZ3(): SmtRunner {
  return {
    async run(program) {
      api ??= init();
      const { Z3 } = await api;
      Z3.global_param_set('timeout', String(Z3_TIMEOUT_MS));
      const cfg = Z3.mk_config();
      const ctx = Z3.mk_context(cfg);
      Z3.del_config(cfg);
      try {
        return await Z3.eval_smtlib2_string(ctx, program);
      } finally {
        Z3.del_context(ctx);
      }
    },
  };
}

/** Lets the test process exit (Z3 keeps worker threads alive). */
export async function stopNodeZ3(): Promise<void> {
  if (api) await killThreads((await api).em);
  api = null;
}
