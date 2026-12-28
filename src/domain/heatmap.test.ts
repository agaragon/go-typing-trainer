import { describe, expect, it } from 'vitest';
import { aggregateHeatmap, heatLevel, heatValue, maxHeat, problemChars } from './heatmap';
import { ABNT2, buildCharMap, findLayout, LAYOUTS, US_ANSI, VIRTUAL } from './layouts';
import type { CharStats } from './types';

const stats = (typed: Record<string, number>, deleted: Record<string, number> = {}, backspace = 0, del = 0): CharStats => ({
  typed,
  deleted,
  backspace,
  del,
});

describe('layouts', () => {
  it('maps base and shifted characters on US', () => {
    const map = buildCharMap(US_ANSI);
    expect(map.get('[')).toEqual({ keyId: '[', modifiers: [] });
    expect(map.get('{')).toEqual({ keyId: '[', modifiers: ['shift'] });
    expect(map.get('&')).toEqual({ keyId: '7', modifiers: ['shift'] });
    expect(map.get('G')).toEqual({ keyId: 'g', modifiers: ['shift'] });
    expect(map.get('\t')?.keyId).toBe('tab');
    expect(map.get('\n')?.keyId).toBe('enter');
    expect(map.get(' ')?.keyId).toBe('space');
  });

  it('places symbols differently on ABNT2', () => {
    const map = buildCharMap(ABNT2);
    expect(map.get('{')).toEqual({ keyId: '[', modifiers: ['shift'] });
    expect(map.get(':')).toEqual({ keyId: ';', modifiers: ['shift'] });
    expect(map.get('"')).toEqual({ keyId: "'", modifiers: ['shift'] });
    expect(map.get('ç')?.keyId).toBe('ç');
  });

  it('reaches virtual-keyboard symbols through page switches', () => {
    const map = buildCharMap(VIRTUAL);
    expect(map.get('a')).toEqual({ keyId: 'a', modifiers: [] });
    expect(map.get('(')).toEqual({ keyId: '(', modifiers: ['sym'] });
    expect(map.get('{')).toEqual({ keyId: '{', modifiers: ['sym', 'sym2'] });
    expect(map.get('A')).toEqual({ keyId: 'a', modifiers: ['shift'] });
  });

  it('covers every printable ASCII character used in Go on all layouts', () => {
    const goChars = [..." abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789{}[]()<>-+*/%&|^!=:;.,_\"'`\\\n\t"];
    for (const layout of LAYOUTS) {
      const map = buildCharMap(layout);
      const missing = goChars.filter((c) => !map.has(c));
      expect(missing, layout.id).toEqual([]);
    }
  });

  it('findLayout falls back to ABNT2 (the default)', () => {
    expect(findLayout('us-ansi')).toBe(US_ANSI);
    expect(findLayout('nope')).toBe(ABNT2);
  });
});

describe('aggregateHeatmap', () => {
  it('counts shifted characters for the base key and for Shift', () => {
    const h = aggregateHeatmap(stats({ '{': 3, '[': 1 }), US_ANSI);
    expect(h.keys['[']).toEqual({ typed: 4, withModifier: 3, asModifier: 0, deleted: 0 });
    expect(h.keys.shift?.asModifier).toBe(3);
  });

  it('attributes deleted characters to the key that produced them', () => {
    const h = aggregateHeatmap(stats({ ':': 2, '=': 2 }, { ':': 1 }, 1, 2), US_ANSI);
    expect(h.keys[';']?.deleted).toBe(1);
    expect(h.keys.backspace?.typed).toBe(1);
    expect(h.keys.delete?.typed).toBe(2);
    expect(h.backspacePresses).toBe(1);
    expect(h.deletePresses).toBe(2);
  });

  it('folds forward deletes into backspace when the layout has no Delete key', () => {
    const h = aggregateHeatmap(stats({}, {}, 1, 2), VIRTUAL);
    expect(h.keys.backspace?.typed).toBe(3);
  });

  it('reports characters missing from the layout', () => {
    const h = aggregateHeatmap(stats({ 'é': 2 }, { 'é': 1 }), US_ANSI);
    expect(h.unmapped).toEqual({ 'é': { typed: 2, deleted: 1 } });
  });

  it('returns an empty map for empty stats', () => {
    const h = aggregateHeatmap(stats({}), US_ANSI);
    expect(maxHeat(h, 'usage')).toBe(0);
    expect(heatValue(h.keys.a, 'usage')).toBe(0);
  });

  it('computes values and levels per view', () => {
    const h = aggregateHeatmap(stats({ a: 10, b: 5 }, { b: 4 }), US_ANSI);
    expect(maxHeat(h, 'usage')).toBe(10);
    expect(maxHeat(h, 'errors')).toBe(4);
    expect(heatValue(h.keys.b, 'errors')).toBe(4);
    expect(heatLevel(10, 10)).toBe(5);
    expect(heatLevel(1, 10)).toBe(1);
    expect(heatLevel(0, 10)).toBe(0);
    expect(heatLevel(3, 0)).toBe(0);
  });
});

describe('problemChars', () => {
  it('ranks characters by smoothed error rate and ignores whitespace', () => {
    const p = problemChars(stats({ '{': 10, '&': 4, a: 100, ' ': 50 }, { '{': 2, '&': 3, a: 5, ' ': 9 }));
    expect(p.map((x) => x.char)).toEqual(['&', '{', 'a']);
    expect(p[0]?.errorRate).toBeCloseTo(0.75);
  });

  it('requires a minimum number of deletions', () => {
    expect(problemChars(stats({ x: 1 }, { x: 1 }))).toEqual([]);
  });
});
