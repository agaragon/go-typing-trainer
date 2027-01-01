/// <reference lib="webworker" />
/**
 * Web Worker that evaluates TLA+ solutions. The interpreter and parser are
 * loaded from public/tla/ on the first request (about 1 MB compressed) and
 * cached by the service worker afterwards.
 */
import { loadEngine, type TlaEngine, type TreeSitterModule } from './engine';
import { evaluateTla } from './explore';
import type { EvaluationSpec } from '../types';

declare const self: DedicatedWorkerGlobalScope;

const base = new URL(`${import.meta.env.BASE_URL}tla/`, self.location.origin).href;
let engine: Promise<TlaEngine> | null = null;

async function text(name: string): Promise<string> {
  const res = await fetch(base + name);
  if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
  return res.text();
}

function load(): Promise<TlaEngine> {
  engine ??= (async () => {
    const [treeSitter, spectacleSource] = await Promise.all([text('tree-sitter.js'), text('spectacle.js')]);
    const TreeSitter = (0, eval)(`${treeSitter}\n;TreeSitter`) as TreeSitterModule;
    return loadEngine({
      TreeSitter,
      initOptions: { locateFile: (name) => base + name },
      language: base + 'tree-sitter-tlaplus.wasm',
      spectacleSource,
    });
  })();
  engine.catch(() => (engine = null));
  return engine;
}

self.onmessage = async (event: MessageEvent<{ id: number; type: 'load' } | { id: number; type: 'evaluate'; source: string; spec: EvaluationSpec; budgetMs: number }>) => {
  const msg = event.data;
  try {
    const e = await load();
    const result = msg.type === 'evaluate' ? await evaluateTla(e, msg.source, msg.spec, { budgetMs: msg.budgetMs }) : null;
    self.postMessage({ id: msg.id, result });
  } catch (err) {
    self.postMessage({ id: msg.id, error: err instanceof Error ? err.message : String(err) });
  }
};
