/// <reference lib="webworker" />
/**
 * Web Worker that runs Z3 (the official z3-solver WebAssembly build, MIT).
 * Z3 uses threads, so it needs SharedArrayBuffer, which browsers only give to
 * cross-origin isolated pages: the service worker adds the COOP/COEP headers
 * (see public/sw.js). z3-built.js and its 40 MB wasm (about 9 MB compressed)
 * are loaded from public/z3/ on the first request and cached afterwards.
 */
import { init } from 'z3-solver/build/low-level';
import { evaluateSmt, type SmtRunner } from './smt';
import type { EvaluationSpec } from '../types';

declare const self: DedicatedWorkerGlobalScope;

const base = new URL(`${import.meta.env.BASE_URL}z3/`, self.location.origin).href;
/** Per (check-sat); the evaluator also kills the worker if Z3 stops answering. */
const TIMEOUT_MS = 4000;

type Z3Api = Awaited<ReturnType<typeof init>>['Z3'];
let z3: Promise<Z3Api> | null = null;

function load(): Promise<Z3Api> {
  z3 ??= (async () => {
    if (!self.crossOriginIsolated) throw new Error('NOT_ISOLATED');
    const res = await fetch(base + 'z3-built.js');
    if (!res.ok) throw new Error(`z3-built.js: HTTP ${res.status}`);
    // Defines the global initZ3; the pthread workers load the same file by URL.
    const initZ3 = (0, eval)(`${await res.text()}\n;initZ3`) as Parameters<typeof init>[0];
    const api = await init(initZ3, { mainScriptUrlOrBlob: base + 'z3-built.js', locateFile: (f: string) => base + f });
    api.Z3.global_param_set('timeout', String(TIMEOUT_MS));
    return api.Z3;
  })();
  z3.catch(() => (z3 = null));
  return z3;
}

const runner: SmtRunner = {
  async run(program) {
    const Z3 = await load();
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

self.onmessage = async (event: MessageEvent<{ id: number; type: 'load' } | { id: number; type: 'evaluate'; source: string; spec: EvaluationSpec }>) => {
  const msg = event.data;
  try {
    await load();
    const result = msg.type === 'evaluate' ? await evaluateSmt(runner, msg.source, msg.spec) : null;
    self.postMessage({ id: msg.id, result });
  } catch (err) {
    self.postMessage({ id: msg.id, error: err instanceof Error ? err.message : String(err) });
  }
};
