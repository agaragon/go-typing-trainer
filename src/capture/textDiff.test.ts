import { describe, expect, it } from 'vitest';
import { diffText } from './textDiff';

describe('diffText', () => {
  it.each([
    ['', 'a', { pos: 0, removed: '', inserted: 'a' }],
    ['ab', 'a', { pos: 1, removed: 'b', inserted: '' }],
    ['abc', 'aXc', { pos: 1, removed: 'b', inserted: 'X' }],
    ['fun', 'func', { pos: 3, removed: '', inserted: 'c' }],
    ['same', 'same', { pos: 4, removed: '', inserted: '' }],
    ['a😀b', 'ab', { pos: 1, removed: '😀', inserted: '' }],
  ])('%j → %j', (prev, next, expected) => {
    expect(diffText(prev, next)).toEqual(expected);
  });

  it('anchors ambiguous repeated characters at the caret', () => {
    expect(diffText('aa', 'aaa').pos).toBe(2);
    expect(diffText('aa', 'aaa', 1).pos).toBe(1);
  });
});
