import { describe, expect, it } from 'vitest';
import { CATALOG, loadCatalog, parseChallenge, randomChallenge } from './catalog';

describe('catalog', () => {
  it('ships at least 10 Go challenges', () => {
    const go = CATALOG.challenges.filter((c) => c.languageId === 'go');
    expect(go.length).toBeGreaterThanOrEqual(10);
    expect(CATALOG.languages.map((l) => l.id)).toEqual(['go']);
  });

  it('exercises the key Go symbols across the set', () => {
    const text = CATALOG.challenges.map((c) => c.prompt + c.symbols.join('')).join('');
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
    expect(() => loadCatalog([lang], { go: [c, c] })).toThrow(/Duplicate/);
  });

  it('supports adding a second language purely with data', () => {
    const langs = [
      { id: 'go', name: 'Go', tabSize: 4, focusSymbols: [] },
      { id: 'rust', name: 'Rust', tabSize: 4, focusSymbols: ['::'] },
    ];
    const res = loadCatalog(langs, {
      go: [{ id: 'g', title: 'G', prompt: 'p', difficulty: 'easy', symbols: [] }],
      rust: [{ id: 'r', title: 'R', prompt: 'p', difficulty: 'hard', symbols: ['::'] }],
    });
    expect(res.challenges.map((c) => [c.id, c.languageId])).toEqual([
      ['g', 'go'],
      ['r', 'rust'],
    ]);
  });

  it('picks a random challenge, avoiding the excluded one', () => {
    const list = CATALOG.challenges.slice(0, 2);
    expect(randomChallenge(list, () => 0, list[0]!.id)?.id).toBe(list[1]!.id);
    expect(randomChallenge([], () => 0)).toBeUndefined();
  });
});
