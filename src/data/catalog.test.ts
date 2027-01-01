import { describe, expect, it } from 'vitest';
import { byBasename, CATALOG, loadCatalog, parseChallenge, randomChallenge } from './catalog';

describe('catalog', () => {
  it('ships at least 10 Go challenges', () => {
    const go = CATALOG.challenges.filter((c) => c.languageId === 'go');
    expect(go.length).toBeGreaterThanOrEqual(10);
    expect(CATALOG.languages.map((l) => l.id)).toEqual(['go', 'rust', 'tla', 'z3']);
  });

  it('ships at least 10 Rust challenges that exercise Rust symbols', () => {
    const rust = CATALOG.challenges.filter((c) => c.languageId === 'rust');
    expect(rust.length).toBeGreaterThanOrEqual(10);
    expect(new Set(rust.map((c) => c.difficulty))).toEqual(new Set(['easy', 'medium', 'hard']));
    const text = rust.map((c) => c.prompt + c.symbols.join('')).join('');
    for (const s of ['::', '->', '=>', '&mut', "'a", '|', '?', '#[', '<T>']) expect(text).toContain(s);
  });

  it('ships at least 10 TLA+ challenges, each with checks', () => {
    const z3 = CATALOG.challenges.filter((c) => c.languageId === 'z3');
    expect(z3.length).toBeGreaterThanOrEqual(10);
    expect(new Set(z3.map((c) => c.difficulty))).toEqual(new Set(['easy', 'medium', 'hard']));
    const tla = CATALOG.challenges.filter((c) => c.languageId === 'tla');
    expect(tla.length).toBeGreaterThanOrEqual(10);
    expect(new Set(tla.map((c) => c.difficulty))).toEqual(new Set(['easy', 'medium', 'hard']));
    for (const c of tla) expect(c.evaluation?.tests).toMatch(/^(INIT|INVARIANT|REACHABLE|STEP)/m);
    const text = tla.map((c) => c.prompt + c.symbols.join('')).join('');
    for (const s of ['/\\', '\\/', '==', "'", '\\in', '\\E', '\\A', '|->', '<<', '>>', 'EXCEPT', 'UNCHANGED', 'CHOOSE']) expect(text).toContain(s);
  });

  it('exercises the key Go symbols across the set', () => {
    const text = CATALOG.challenges.filter((c) => c.languageId === 'go').map((c) => c.prompt + c.symbols.join('')).join('');
    for (const s of [':=', '{', '}', '[', ']', '(', ')', '<-', '...', '*', '&', '%', '_']) expect(text).toContain(s);
  });

  it('has every difficulty', () => {
    expect(new Set(CATALOG.challenges.map((c) => c.difficulty))).toEqual(new Set(['easy', 'medium', 'hard']));
  });

  it('rejects malformed and duplicated challenges', () => {
    expect(() => parseChallenge({ id: 'x' }, 'go')).toThrow(/Invalid challenge/);
    expect(() => parseChallenge({ id: 'x', title: 't', prompt: 'p', difficulty: 'extreme', symbols: [] }, 'go')).toThrow();
    const lang = { id: 'go', name: 'Go', tabSize: 4, focusSymbols: [] };
    const c = { id: 'dup', title: 't', prompt: 'p', difficulty: 'easy', symbols: [] };
    expect(() => loadCatalog([lang], { go: { challenges: [c, c], tests: {} } })).toThrow(/Duplicate/);
    expect(() => parseChallenge({ ...c, requirements: { funcs: { F: 1 } } }, 'go')).toThrow();
    expect(() => parseChallenge({ ...c, requirements: { vars: 'x' } }, 'tla')).toThrow();
    expect(() => parseChallenge({ ...c, docs: [{ title: 'Spec', url: 'http://go.dev/ref/spec' }] }, 'go')).toThrow();
    expect(() => parseChallenge({ ...c, docs: [{ title: '', url: 'https://go.dev' }] }, 'go')).toThrow();
    expect(parseChallenge(c, 'go').docs).toEqual([]);
  });

  it('supports adding a second language purely with data', () => {
    const langs = [
      { id: 'go', name: 'Go', tabSize: 4, focusSymbols: [] },
      { id: 'rust', name: 'Rust', tabSize: 4, focusSymbols: ['::'] },
    ];
    const res = loadCatalog(langs, {
      go: { challenges: [{ id: 'g', title: 'G', prompt: 'p', difficulty: 'easy', symbols: [] }], tests: {} },
      rust: { challenges: [{ id: 'r', title: 'R', prompt: 'p', difficulty: 'hard', symbols: ['::'] }], tests: { r: '#[test] fn t() {}' } },
    });
    expect(res.challenges[0]?.evaluation).toBeUndefined();
    expect(res.challenges[1]?.evaluation).toEqual({ requirements: {}, tests: '#[test] fn t() {}' });
    expect(res.challenges.map((c) => [c.id, c.languageId])).toEqual([
      ['g', 'go'],
      ['r', 'rust'],
    ]);
  });

  it('links every challenge to official documentation of its language', () => {
    const official: Record<string, RegExp> = {
      go: /^https:\/\/(go\.dev|pkg\.go\.dev)\//,
      rust: /^https:\/\/doc\.rust-lang\.org\//,
      tla: /^https:\/\/(lamport\.azurewebsites\.net\/|github\.com\/tlaplus\/)/,
      z3: /^https:\/\/(microsoft\.github\.io\/z3guide\/|smt-lib\.org\/)/,
    };
    for (const c of CATALOG.challenges) {
      expect(c.docs.length, c.id).toBeGreaterThanOrEqual(2);
      for (const d of c.docs) expect(d.url, c.id).toMatch(official[c.languageId]!);
    }
  });

  it('gives every challenge tests and requirements', () => {
    for (const c of CATALOG.challenges) {
      const marker = { go: 'func checkSolution() []string', rust: 'mod checks {', tla: 'INVARIANT ', z3: 'EXPECT ' }[c.languageId]!;
      expect(c.evaluation?.tests, c.id).toContain(marker);
      expect(c.evaluation?.requirements, c.id).toBeDefined();
    }
    expect(byBasename({ './x/go-fizzbuzz.go': 'a' })).toEqual({ 'go-fizzbuzz': 'a' });
  });

  it('picks a random challenge, avoiding the excluded one', () => {
    const list = CATALOG.challenges.slice(0, 2);
    expect(randomChallenge(list, () => 0, list[0]!.id)?.id).toBe(list[1]!.id);
    expect(randomChallenge([], () => 0)).toBeUndefined();
  });
});
