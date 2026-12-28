import { describe, expect, it, vi } from 'vitest';
import fixtures from './__fixtures__/playground.json';
import {
  buildProgram,
  describeAssertion,
  interpret,
  missingUses,
  PlaygroundEvaluator,
  PLAYGROUND_URL,
  requestBody,
  stripCommentsAndStrings,
  type PlaygroundReply,
} from './rustPlayground';

const TESTS = '#[cfg(test)]\nmod checks {\n    use super::*;\n}\n';
const spec = (uses?: string[]) => ({ requirements: uses ? { uses } : {}, tests: TESTS });

describe('buildProgram', () => {
  it('appends the tests after the solution and counts the solution lines', () => {
    const p = buildProgram('pub fn a() {}\npub fn b() {}\n\n\n', TESTS);
    expect(p.solutionLines).toBe(2);
    expect(p.code).toBe(`pub fn a() {}\npub fn b() {}\n\n${TESTS}`);
    expect(JSON.parse(requestBody(p.code))).toMatchObject({ crateType: 'lib', tests: true, edition: '2024', code: p.code });
  });
});

describe('requirements (textual)', () => {
  it('ignores comments and strings', () => {
    expect(stripCommentsAndStrings('a // for\nb /* match */ "loop" r#"x"y"# \'?\'')).not.toMatch(/for|match|loop|x"y|\?/);
  });

  it('matches words as whole words and symbols anywhere', () => {
    expect(missingUses('let s = format!("{}", 1);', ['for'])).toHaveLength(1);
    expect(missingUses('for x in xs {}', ['for'])).toEqual([]);
    expect(missingUses("fn f<'a>(x: &'a str) -> Option<u8> { x.parse().ok()? }", ["'a", '?', '.parse('])).toEqual([]);
    expect(missingUses('// thread::spawn\nfn f() {}', ['thread::spawn'])).toEqual(['A solução precisa usar `thread::spawn`, como pede o enunciado.']);
  });
});

describe('interpret (real Playground answers)', () => {
  it('reads assertion failures from the test output', () => {
    const e = interpret(fixtures.fail, 1, 5);
    expect(e.verdict).toBe('failed');
    expect(e.failures).toEqual([
      'reverse("abc"): obtido "abc", esperado "cba"',
      'index out of bounds: the len is 0 but the index is 3',
    ]);
    expect(e.via).toBe('pelo Rust Playground');
  });

  it('maps compiler errors in the solution to lines, with the primary label', () => {
    const e = interpret(fixtures.cerr, 1, 5);
    expect(e.verdict).toBe('compile-error');
    expect(e.diagnostics).toEqual([{ line: 1, col: 48, kind: 'type', msg: 'E0308: mismatched types (expected `String`, found `&str`)' }]);
  });

  it('treats the Playground deadline as a timeout and a stack overflow as a crash', () => {
    expect(interpret(fixtures.hang, 1, 5).verdict).toBe('timeout');
    expect(interpret(fixtures.so, 1, 5)).toMatchObject({ verdict: 'crashed', error: expect.stringMatching(/Estouro de pilha/) });
  });

  it('passes when every test passes', () => {
    expect(interpret({ success: true, stdout: 'running 2 tests\ntest result: ok.', stderr: '' }, 3, 1).verdict).toBe('passed');
  });
});

describe('interpret (other cases)', () => {
  const panic = (thread: string, at: string, msg: string) => `\nrunning 1 test\n\n---- ${thread} stdout ----\n\nthread '${thread}' panicked at ${at}:\n${msg}\nnote: run with \`RUST_BACKTRACE=1\`\n`;

  it('reports a panic inside the solution as a crash on that line', () => {
    const e = interpret({ success: false, stdout: panic('checks::t', 'src/lib.rs:3:9', 'called `Option::unwrap()` on a `None` value'), stderr: '' }, 5, 1);
    expect(e).toMatchObject({ verdict: 'crashed', diagnostics: [{ line: 3, col: 9, kind: 'runtime', msg: 'panic: called `Option::unwrap()` on a `None` value' }] });
  });

  it('reports a panic in the standard library as a crash, and ignores threads spawned by the solution', () => {
    const std = interpret({ success: false, stdout: panic('checks::t', '/rustc/abc/library/core/src/str/mod.rs:1:1', 'boom'), stderr: '' }, 5, 1);
    expect(std).toMatchObject({ verdict: 'crashed', error: 'panic: boom (no teste t)', diagnostics: [] });
    const spawned = panic('<unnamed>', 'src/lib.rs:2:1', 'SendError') + panic('checks::t', 'src/lib.rs:9:1', 'assertion `left == right` failed\n  left: 1\n right: 2');
    expect(interpret({ success: false, stdout: spawned, stderr: '' }, 5, 1)).toMatchObject({ verdict: 'failed', failures: ['teste t: obtido 1, esperado 2'] });
  });

  it('turns errors only in the tests into an unmet requirement (name or signature)', () => {
    const stderr = 'error[E0425]: cannot find function `fizzbuzz` in this scope\n --> src/lib.rs:12:24\n   |\n12 |  assert_eq!(fizzbuzz(n), want);\n   |             ^^^^^^^^ not found in this scope\n';
    const e = interpret({ success: false, stdout: '', stderr }, 8, 1);
    expect(e.verdict).toBe('requirements');
    expect(e.missing[0]).toMatch(/confira nomes e assinaturas.*E0425: cannot find function `fizzbuzz` in this scope \(not found in this scope\)/);
  });

  it('keeps unparseable compiler output and unknown aborts readable', () => {
    expect(interpret({ success: false, stdout: '', stderr: 'error: linking failed' }, 1, 1)).toMatchObject({ verdict: 'compile-error', error: 'error: linking failed' });
    expect(interpret({ success: false, stdout: 'running 1 test\n', stderr: '', exitDetail: 'Exited with signal 9' }, 1, 1)).toMatchObject({
      verdict: 'crashed',
      error: 'O programa abortou: Exited with signal 9.',
    });
    expect(interpret({ error: 'Container failed' }, 1, 1)).toMatchObject({ verdict: 'unavailable', error: expect.stringMatching(/Container failed/) });
  });

  it('describes assertions with and without context', () => {
    expect(describeAssertion('assertion `left != right` failed: ctx\n  left: 1\n right: 1', 't')).toBe('ctx: não deveria ser 1');
    expect(describeAssertion('assertion failed: x > 1', 'big')).toBe('teste big: falhou x > 1');
    expect(describeAssertion('total errado', 't')).toBe('total errado');
  });
});

describe('PlaygroundEvaluator', () => {
  const reply = (body: PlaygroundReply | string, status = 200) =>
    vi.fn(async () => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status }));

  it('posts the program to the Playground and interprets the answer', async () => {
    const fetch = reply({ success: true, stdout: 'running 1 test\ntest result: ok.', stderr: '' });
    const ev = new PlaygroundEvaluator({ fetch, now: () => 0 });
    ev.warmUp();
    const e = await ev.evaluate('pub fn f() {}', spec(['fn']));
    expect(e.verdict).toBe('passed');
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(PLAYGROUND_URL);
    expect(JSON.parse(init.body as string).code).toBe(`pub fn f() {}\n\n${TESTS}`);
    expect(ev.notice).toMatch(/play\.rust-lang\.org/);
  });

  it('checks the required constructs before sending anything', async () => {
    const fetch = reply({});
    const e = await new PlaygroundEvaluator({ fetch }).evaluate('pub fn f() {}', spec(['match']));
    expect(e).toMatchObject({ verdict: 'requirements', via: 'no seu navegador' });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('is unavailable when offline, rate-limited, timed out locally or answered with garbage', async () => {
    const offline = vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    });
    expect((await new PlaygroundEvaluator({ fetch: offline }).evaluate('x', spec())).error).toMatch(/Verifique a conexão/);
    expect((await new PlaygroundEvaluator({ fetch: reply('slow down', 429) }).evaluate('x', spec())).error).toMatch(/excesso de pedidos/);
    expect((await new PlaygroundEvaluator({ fetch: reply('<html>', 502) }).evaluate('x', spec())).error).toMatch(/HTTP 502/);

    const hanging = vi.fn(
      (_url: string, init?: RequestInit) =>
        new Promise<Response>((_, reject) => init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))),
    );
    const e = await new PlaygroundEvaluator({ fetch: hanging as unknown as typeof fetch, timeoutMs: 10 }).evaluate('x', spec());
    expect(e.verdict).toBe('unavailable');
  });

  it('reports the Playground deadline (HTTP 500) as a timeout', async () => {
    const e = await new PlaygroundEvaluator({ fetch: reply(fixtures.hang, 500) }).evaluate('x', spec());
    expect(e.verdict).toBe('timeout');
  });
});
