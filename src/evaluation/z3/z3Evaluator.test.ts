import { describe, expect, it } from 'vitest';
import type { WorkerLike } from '../workerEvaluator';
import { NOT_ISOLATED_MESSAGE, Z3Evaluator, browserZ3Evaluator } from './z3Evaluator';

const spec = { requirements: {}, tests: 'CHECK T\n  (assert false)\n' };

function worker(reply: (msg: { id: number; type: string }) => object | undefined): () => WorkerLike {
  return () => {
    const w: WorkerLike = {
      onmessage: null,
      onerror: null,
      postMessage(msg: unknown) {
        const r = reply(msg as { id: number; type: string });
        if (r) queueMicrotask(() => w.onmessage?.({ data: { id: (msg as { id: number }).id, ...r } } as MessageEvent));
      },
      terminate() {},
    };
    return w;
  };
}

describe('Z3Evaluator', () => {
  it('returns the worker result and says where it runs', async () => {
    const result = { verdict: 'passed', diagnostics: [], missing: [], failures: [], ms: 3 };
    const e = new Z3Evaluator({ createWorker: worker(() => ({ result })) });
    await expect(e.evaluate('(check-sat)', spec)).resolves.toEqual(result);
    expect(e.notice).toMatch(/navegador/);
  });

  it('asks for a reload when the page is not cross-origin isolated', async () => {
    const e = new Z3Evaluator({ createWorker: worker(() => ({ error: 'NOT_ISOLATED' })) });
    const r = await e.evaluate('(check-sat)', spec);
    expect(r.verdict).toBe('unavailable');
    expect(r.error).toBe(NOT_ISOLATED_MESSAGE);
  });

  it('kills a solver that never answers', async () => {
    const e = new Z3Evaluator({ createWorker: worker(() => undefined), killAfterMs: 1 });
    // The first request gets 30 s extra for loading; use fake timers to skip them.
    const { vi } = await import('vitest');
    vi.useFakeTimers();
    const p = e.evaluate('(check-sat)', spec);
    await vi.advanceTimersByTimeAsync(31_000);
    vi.useRealTimers();
    const r = await p;
    expect(r.verdict).toBe('timeout');
    expect(r.error).toMatch(/Z3 não respondeu/);
  });

  it('is created only where workers and WebAssembly exist', () => {
    expect(browserZ3Evaluator()).toBeNull(); // jsdom has no Worker
  });
});
