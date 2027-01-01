import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { InputEvent } from '../domain/types';
import { classifySource, dominantSource, indentText, InputCapture, isIdentifiedKey, isNoopDelete, type CaptureEnvironment } from './inputCapture';
import { pressDelete, typeInto } from '../test/simulate';

const desktop: CaptureEnvironment = { coarsePointer: false, virtualKeyboardOpen: false };
const phone: CaptureEnvironment = { coarsePointer: true, virtualKeyboardOpen: true };

function setup(env: CaptureEnvironment = desktop) {
  const el = document.createElement('textarea');
  document.body.appendChild(el);
  const events: InputEvent[] = [];
  let clock = 0;
  const capture = new InputCapture({ onEvent: (e) => events.push(e), now: () => (clock += 10), env: () => env });
  const detach = capture.attach(el);
  return { el, events, capture, detach };
}

describe('InputCapture — physical keyboard', () => {
  let ctx: ReturnType<typeof setup>;
  beforeEach(() => (ctx = setup()));
  afterEach(() => ctx.detach());

  it('emits one insert per typed character, tagged as physical', () => {
    typeInto(ctx.el, 'x:=');
    expect(ctx.events.map((e) => [e.kind, e.text, e.pos, e.source])).toEqual([
      ['insert', 'x', 0, 'physical'],
      ['insert', ':', 1, 'physical'],
      ['insert', '=', 2, 'physical'],
    ]);
    expect(ctx.events.map((e) => e.t)).toEqual([...ctx.events.map((e) => e.t)].sort((a, b) => a - b));
  });

  it('captures Backspace and Delete with the removed text', () => {
    typeInto(ctx.el, 'ab');
    pressDelete(ctx.el, 'backward');
    ctx.el.setSelectionRange(0, 0);
    pressDelete(ctx.el, 'forward');
    const deletes = ctx.events.filter((e) => e.kind === 'delete');
    expect(deletes).toMatchObject([
      { text: 'b', pos: 1, direction: 'backward' },
      { text: 'a', pos: 0, direction: 'forward' },
    ]);
  });

  it('counts a Backspace with nothing to delete', () => {
    pressDelete(ctx.el, 'backward');
    expect(ctx.events).toMatchObject([{ kind: 'delete', text: '', direction: 'backward' }]);
  });

  it('replacing a selection emits a delete and an insert', () => {
    typeInto(ctx.el, 'abc');
    ctx.el.setSelectionRange(0, 2);
    typeInto(ctx.el, 'X');
    expect(ctx.events.slice(-2)).toMatchObject([
      { kind: 'delete', text: 'ab', pos: 0 },
      { kind: 'insert', text: 'X', pos: 0 },
    ]);
  });

  it('Tab inserts a tab character instead of moving focus', () => {
    const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    ctx.el.dispatchEvent(tab);
    expect(tab.defaultPrevented).toBe(true);
    expect(ctx.el.value).toBe('\t');
    expect(ctx.events).toMatchObject([{ kind: 'insert', text: '\t' }]);
  });

  it('Esc then Tab releases focus (Tab is not intercepted)', () => {
    ctx.el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    ctx.el.dispatchEvent(tab);
    expect(tab.defaultPrevented).toBe(false);
    expect(ctx.events).toEqual([]);
  });

  it('Shift+Tab is never intercepted', () => {
    const tab = new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true });
    ctx.el.dispatchEvent(tab);
    expect(tab.defaultPrevented).toBe(false);
  });

  it('blocks paste, drop and undo', () => {
    for (const inputType of ['insertFromPaste', 'insertFromDrop', 'historyUndo']) {
      const ev = new InputEvent('beforeinput', { inputType, bubbles: true, cancelable: true });
      ctx.el.dispatchEvent(ev);
      expect(ev.defaultPrevented).toBe(true);
    }
    const paste = new Event('paste', { cancelable: true });
    ctx.el.dispatchEvent(paste);
    expect(paste.defaultPrevented).toBe(true);
    expect(ctx.events).toEqual([]);
  });

  it('sync() resets the baseline after a programmatic change', () => {
    typeInto(ctx.el, 'abc');
    ctx.el.value = '';
    ctx.capture.sync();
    typeInto(ctx.el, 'z');
    expect(ctx.events.at(-1)).toMatchObject({ kind: 'insert', text: 'z', pos: 0 });
    expect(ctx.events.filter((e) => e.kind === 'delete')).toEqual([]);
  });

  it('stops listening after detach', () => {
    ctx.detach();
    typeInto(ctx.el, 'a');
    expect(ctx.events).toEqual([]);
    ctx.capture.insertTab(); // no element: no-op
    ctx = setup();
  });
});

describe('InputCapture — virtual keyboard', () => {
  it('Android-style keydown (Unidentified/229) is tagged as virtual', () => {
    const { el, events, detach } = setup(phone);
    typeInto(el, 'go', 'Unidentified');
    pressDelete(el, 'backward', 'Unidentified');
    expect(events.map((e) => [e.kind, e.source])).toEqual([
      ['insert', 'virtual'],
      ['insert', 'virtual'],
      ['delete', 'virtual'],
    ]);
    detach();
  });

  it('iOS-style keydown with real keys on a touch device with the keyboard open is virtual', () => {
    const { el, events, detach } = setup(phone);
    typeInto(el, 'a');
    expect(events[0]?.source).toBe('virtual');
    detach();
  });

  it('composition-style replacement of a whole word yields only the new characters', () => {
    const { el, events, detach } = setup(phone);
    typeInto(el, 'fun', 'Unidentified');
    // Keyboard rewrites "fun" → "func" in one input event.
    el.dispatchEvent(new InputEvent('beforeinput', { inputType: 'insertCompositionText', bubbles: true, cancelable: true }));
    el.value = 'func';
    el.setSelectionRange(4, 4);
    el.dispatchEvent(new InputEvent('input', { inputType: 'insertCompositionText', bubbles: true }));
    expect(events.at(-1)).toMatchObject({ kind: 'insert', text: 'c', pos: 3 });
    expect(events.filter((e) => e.kind === 'delete')).toEqual([]);
    detach();
  });

  it('insertTab() (on-screen button) inserts at the caret', () => {
    const { el, events, capture, detach } = setup(phone);
    typeInto(el, 'ab', 'Unidentified');
    el.setSelectionRange(1, 1);
    capture.insertTab();
    expect(el.value).toBe('a\tb');
    expect(events.at(-1)).toMatchObject({ kind: 'insert', text: '\t', pos: 1 });
    detach();
  });
});

describe('indentation with spaces (TLA+)', () => {
  it('indentText pads to the next multiple of the tab size', () => {
    expect(indentText('abc', 3, null)).toBe('\t');
    expect(indentText('', 0, 2)).toBe('  ');
    expect(indentText('x\nabc', 5, 2)).toBe(' ');
    expect(indentText('x\nab', 4, 2)).toBe('  ');
  });

  it('Tab inserts spaces when configured', () => {
    const { el, events, capture, detach } = setup(phone);
    capture.setIndentSpaces(2);
    typeInto(el, 'abc', 'Unidentified');
    capture.insertTab();
    expect(el.value).toBe('abc ');
    expect(events.at(-1)).toMatchObject({ kind: 'insert', text: ' ', pos: 3 });
    detach();
  });
});

describe('source helpers', () => {
  it('isIdentifiedKey', () => {
    expect(isIdentifiedKey({ key: 'a', keyCode: 65 })).toBe(true);
    expect(isIdentifiedKey({ key: 'Unidentified', keyCode: 0 })).toBe(false);
    expect(isIdentifiedKey({ key: 'Process', keyCode: 229 })).toBe(false);
  });

  it('classifySource', () => {
    expect(classifySource(null, 0, desktop)).toBe('virtual');
    expect(classifySource({ t: 0, identified: true }, 100, desktop)).toBe('physical');
    expect(classifySource({ t: 0, identified: true }, 10_000, desktop)).toBe('virtual');
    expect(classifySource({ t: 0, identified: true }, 100, phone)).toBe('virtual');
    expect(classifySource({ t: 0, identified: true }, 100, { coarsePointer: true, virtualKeyboardOpen: false })).toBe('physical');
  });

  it('isNoopDelete', () => {
    expect(isNoopDelete('deleteContentBackward', 'ab', 0, 0)).toBe(true);
    expect(isNoopDelete('deleteContentBackward', 'ab', 1, 1)).toBe(false);
    expect(isNoopDelete('deleteContentForward', 'ab', 2, 2)).toBe(true);
    expect(isNoopDelete('deleteWordBackward', 'ab', 0, 2)).toBe(false);
  });

  it('dominantSource', () => {
    const ev = (source: 'physical' | 'virtual'): InputEvent => ({ kind: 'insert', t: 0, text: 'a', pos: 0, source });
    expect(dominantSource([ev('virtual'), ev('virtual'), ev('physical')])).toBe('virtual');
    expect(dominantSource([ev('virtual'), ev('physical')])).toBe('physical');
    expect(dominantSource([])).toBe('physical');
  });
});
