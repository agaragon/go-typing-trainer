export interface TextChange {
  /** Index where the change starts. */
  pos: number;
  removed: string;
  inserted: string;
}

/**
 * Minimal single-region diff between two strings (common prefix + common suffix).
 * Text fields change one contiguous region per input event, so this recovers
 * exactly what was removed and inserted regardless of how the platform reports it.
 * Works on code points so surrogate pairs are never split.
 *
 * `maxPrefix` (usually the caret position) resolves ambiguity with repeated
 * characters: typing "a" between "a|a" is reported at the caret, not at index 0.
 */
export function diffText(prev: string, next: string, maxPrefix = Infinity): TextChange {
  const a = [...prev];
  const b = [...next];
  let start = 0;
  while (start < maxPrefix && start < a.length && start < b.length && a[start] === b[start]) start++;
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
    endA--;
    endB--;
  }
  return { pos: start, removed: a.slice(start, endA).join(''), inserted: b.slice(start, endB).join('') };
}
