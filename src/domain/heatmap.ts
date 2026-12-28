import { buildCharMap, type KeyboardLayout } from './layouts';
import type { CharStats } from './types';

export interface KeyHeat {
  /** Characters produced by this key (any layer). */
  typed: number;
  /** Of those, how many needed a modifier (Shift / page switch). */
  withModifier: number;
  /** Times this key was used as a modifier for another key. */
  asModifier: number;
  /** Characters produced by this key that were later deleted. */
  deleted: number;
}

export interface Heatmap {
  keys: Record<string, KeyHeat>;
  /** Characters that do not exist in the layout. */
  unmapped: Record<string, { typed: number; deleted: number }>;
  backspacePresses: number;
  deletePresses: number;
}

export type HeatView = 'usage' | 'errors';

const emptyHeat = (): KeyHeat => ({ typed: 0, withModifier: 0, asModifier: 0, deleted: 0 });

/** Maps per-character stats onto the keys of a layout. */
export function aggregateHeatmap(stats: CharStats, layout: KeyboardLayout): Heatmap {
  const charMap = buildCharMap(layout);
  const keys: Record<string, KeyHeat> = {};
  const unmapped: Heatmap['unmapped'] = {};
  const heat = (id: string) => (keys[id] ??= emptyHeat());

  for (const [ch, count] of Object.entries(stats.typed)) {
    const m = charMap.get(ch);
    if (!m) {
      (unmapped[ch] ??= { typed: 0, deleted: 0 }).typed += count;
      continue;
    }
    heat(m.keyId).typed += count;
    if (m.modifiers.length > 0) heat(m.keyId).withModifier += count;
    for (const mod of m.modifiers) heat(mod).asModifier += count;
  }

  for (const [ch, count] of Object.entries(stats.deleted)) {
    const m = charMap.get(ch);
    if (!m) (unmapped[ch] ??= { typed: 0, deleted: 0 }).deleted += count;
    else heat(m.keyId).deleted += count;
  }

  heat(layout.backspaceKeyId).typed += stats.backspace;
  if (layout.deleteKeyId) heat(layout.deleteKeyId).typed += stats.del;
  else heat(layout.backspaceKeyId).typed += stats.del;

  return { keys, unmapped, backspacePresses: stats.backspace, deletePresses: stats.del };
}

/** Value used to colour a key in a given view. */
export function heatValue(h: KeyHeat | undefined, view: HeatView): number {
  if (!h) return 0;
  return view === 'usage' ? h.typed + h.asModifier : h.deleted;
}

export function maxHeat(map: Heatmap, view: HeatView): number {
  return Math.max(0, ...Object.values(map.keys).map((h) => heatValue(h, view)));
}

/** 0 (unused) … 5 (hottest). Discrete levels keep colours distinguishable. */
export function heatLevel(value: number, max: number): number {
  if (value <= 0 || max <= 0) return 0;
  return Math.max(1, Math.ceil((value / max) * 5));
}

export interface ProblemChar {
  char: string;
  typed: number;
  deleted: number;
  /** deleted / typed */
  errorRate: number;
}

/**
 * Characters most often deleted, ranked by an error rate smoothed with one
 * pseudo-observation so that a single unlucky keystroke doesn't top the list.
 * Whitespace is ignored: it is rarely "hard" to reach.
 */
export function problemChars(stats: CharStats, limit = 5, minDeleted = 2): ProblemChar[] {
  return Object.entries(stats.deleted)
    .filter(([ch, d]) => d >= minDeleted && ch.trim() !== '')
    .map(([char, deleted]) => {
      const typed = stats.typed[char] ?? deleted;
      return { char, typed, deleted, errorRate: Math.min(1, deleted / Math.max(typed, 1)) };
    })
    .sort((a, b) => score(b) - score(a) || b.deleted - a.deleted || a.char.localeCompare(b.char))
    .slice(0, limit);
}

function score(p: ProblemChar): number {
  return (p.deleted / (p.typed + 1)) * Math.log2(1 + p.deleted);
}
