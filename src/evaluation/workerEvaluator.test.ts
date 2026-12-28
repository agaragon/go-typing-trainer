import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WorkerEvaluator, type WorkerLike } from './workerEvaluator';
import type { CheckResult, RunResult } from './types';

type Behaviour = (msg: { id: number; type: string }) => { result?: unknown; exited?: boolean; error?: string } | 'silent';

/** Fake worker: replies asynchronously according to `behaviour`. */
class FakeWorker implements WorkerLike {
  onmessage: ((e: MessageEvent) => void) | null = null;
  onerror: ((e: ErrorEvent) => void) | null = null;
  terminated = false;
  messages: { id: number; type: string }[] = [];
  constructor(private behaviour: Behaviour) {}
  postMessage(msg: { id: number; type: string }) {
    this.messages.push(msg);
    const reply = this.behaviour(msg);
    if (reply === 'silent') return;
    queueMicrotask(() => this.onmessage?.({ data: { id: msg.id, ...reply } } as MessageEvent));
  }
  terminate() {
    this.terminated = true;
  }
}

const ok: CheckResult = { compiles: true, diagnostics: [], funcs: {}, missing: [], passed: true };
const pass: RunResult = { ok: true, failures: [] };
const spec = { requirements: {}, tests: 'tests' };

function setup(...behaviours: Behaviour[]) {
  const workers: FakeWorker[] = [];
  const evaluator = new WorkerEvaluator({
    createWorker: () => {
      const w = new FakeWorker(behaviours[workers.length] ?? behaviours[behaviours.length - 1]!);
      workers.push(w);
      return w;
    },
    timeoutMs: 1000,
    now: () => 0,
  });
  return { evaluator, workers };
}

describe('WorkerEvaluator', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('checks, then runs the tests, reusing one worker', async () => {
    const { evaluator, workers } = setup((m) => ({ result: m.type === 'check' ? ok : pass }));
    evaluator.warmUp();
    expect((await evaluator.evaluate('src', spec)).verdict).toBe('passed');
    expect((await evaluator.evaluate('src', spec)).verdict).toBe('passed');
    expect(workers).toHaveLength(1);
    expect(workers[0]!.messages.map((m) => m.type)).toEqual(['check', 'run', 'check', 'run']);
  });

  it('does not run code that fails the static check', async () => {
    const { evaluator, workers } = setup(() => ({ result: { ...ok, compiles: false, passed: false } }));
    expect((await evaluator.evaluate('src', spec)).verdict).toBe('compile-error');
    expect(workers[0]!.messages.map((m) => m.type)).toEqual(['check']);
  });

  it('terminates a worker that exceeds the time limit and starts a fresh one', async () => {
    const { evaluator, workers } = setup(
      (m) => (m.type === 'check' ? { result: ok } : 'silent'),
      (m) => ({ result: m.type === 'check' ? ok : pass }),
    );
    const pending = evaluator.evaluate('for {}', spec);
    await vi.advanceTimersByTimeAsync(1000);
    expect((await pending).verdict).toBe('timeout');
    expect(workers[0]!.terminated).toBe(true);
    expect((await evaluator.evaluate('src', spec)).verdict).toBe('passed');
    expect(workers).toHaveLength(2);
  });

  it('replaces a worker whose Go runtime exited (deadlock)', async () => {
    const { evaluator, workers } = setup((m) => (m.type === 'check' ? { result: ok } : { exited: true }));
    expect((await evaluator.evaluate('src', spec)).verdict).toBe('crashed');
    expect(workers[0]!.terminated).toBe(true);
  });

  it('reports the evaluator as unavailable when the module cannot load', async () => {
    const { evaluator } = setup(() => ({ error: 'goeval.wasm: HTTP 404' }));
    const res = await evaluator.evaluate('src', spec);
    expect(res).toMatchObject({ verdict: 'unavailable', error: 'goeval.wasm: HTTP 404' });

    const broken = new WorkerEvaluator({
      createWorker: () => {
        const w = new FakeWorker(() => 'silent');
        queueMicrotask(() => w.onerror?.({ message: '' } as ErrorEvent));
        return w;
      },
      now: () => 0,
    });
    expect(await broken.evaluate('src', spec)).toMatchObject({ verdict: 'unavailable', error: 'Falha ao carregar o avaliador.' });
  });

  it('serialises concurrent evaluations', async () => {
    const order: string[] = [];
    const { evaluator } = setup((m) => {
      order.push(m.type);
      return { result: m.type === 'check' ? ok : pass };
    });
    await Promise.all([evaluator.evaluate('a', spec), evaluator.evaluate('b', spec)]);
    expect(order).toEqual(['check', 'run', 'check', 'run']);
  });
});
