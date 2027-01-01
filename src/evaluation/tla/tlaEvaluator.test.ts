import { describe, expect, it, vi } from 'vitest';
import type { WorkerLike } from '../workerEvaluator';
import { TlaEvaluator } from './tlaEvaluator';

const spec = { requirements: {}, tests: 'INVARIANT T\n  TRUE\n' };

/** A fake worker that answers each message with `reply` (or never, when it returns undefined). */
function fakeWorker(reply: (msg: { id: number; type: string }) => object | undefined) {
  const workers: (WorkerLike & { sent: unknown[]; terminated: boolean })[] = [];
  const create = () => {
    const w: WorkerLike & { sent: unknown[]; terminated: boolean } = {
      sent: [],
      terminated: false,
      onmessage: null,
      onerror: null,
      postMessage(msg: unknown) {
        this.sent.push(msg);
        const r = reply(msg as { id: number; type: string });
        if (r) queueMicrotask(() => w.onmessage?.({ data: { id: (msg as { id: number }).id, ...r } } as MessageEvent));
      },
      terminate() {
        this.terminated = true;
      },
    };
    workers.push(w);
    return w;
  };
  return { create, workers };
}

describe('TlaEvaluator', () => {
  it('returns the worker result', async () => {
    const result = { verdict: 'passed', diagnostics: [], missing: [], failures: [], ms: 3 };
    const { create, workers } = fakeWorker(() => ({ result }));
    const e = new TlaEvaluator({ createWorker: create });
    await expect(e.evaluate('src', spec)).resolves.toEqual(result);
    expect(workers[0]!.sent[0]).toMatchObject({ type: 'evaluate', source: 'src', spec, budgetMs: 8000 });
  });

  it('is unavailable when the engine cannot load, and retries with a new worker', async () => {
    let fail = true;
    const { create, workers } = fakeWorker(() => (fail ? { error: 'tla/spectacle.js: HTTP 404' } : { result: { verdict: 'passed' } }));
    const e = new TlaEvaluator({ createWorker: create });
    const first = await e.evaluate('src', spec);
    expect(first.verdict).toBe('unavailable');
    expect(first.error).toContain('404');
    expect(workers[0]!.terminated).toBe(true);
    fail = false;
    expect((await e.evaluate('src', spec)).verdict).toBe('passed');
    expect(workers).toHaveLength(2);
  });

  it('kills a worker that stops answering: timeout', async () => {
    vi.useFakeTimers();
    try {
      const { create, workers } = fakeWorker(() => undefined);
      const e = new TlaEvaluator({ createWorker: create, killAfterMs: 100 });
      const p = e.evaluate('src', spec);
      await vi.advanceTimersByTimeAsync(31_000);
      const r = await p;
      expect(r.verdict).toBe('timeout');
      expect(workers[0]!.terminated).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it('warms up without failing, and a worker error makes the evaluation unavailable', async () => {
    const { create, workers } = fakeWorker((m) => (m.type === 'load' ? { result: null } : undefined));
    const e = new TlaEvaluator({ createWorker: create });
    e.warmUp();
    const p = e.evaluate('src', spec);
    await Promise.resolve();
    workers[0]!.onerror?.({ message: 'boom', preventDefault() {} } as ErrorEvent);
    const r = await p;
    expect(r.verdict).toBe('unavailable');
    expect(r.error).toBe('boom');
  });
});
