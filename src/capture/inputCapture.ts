import type { InputEvent, InputSource } from '../domain/types';
import { diffText } from './textDiff';

/**
 * Capture layer: the only module that knows about DOM events.
 *
 * Strategy (same code path on desktop and mobile):
 *  - `beforeinput` tells us the *intent* (inputType) and lets us snapshot the value
 *    before it changes. It is also where paste/drop is blocked and where a delete
 *    press with nothing to delete is detected (no `input` follows in that case).
 *  - `input` tells us the *effect*: we diff the snapshot against the new value.
 *    Virtual keyboards often send keydown with key "Unidentified"/229, so we never
 *    trust keydown for *what* was typed.
 *  - `keydown` is used only for Tab handling and as a hint for the input source.
 */

export interface CaptureEnvironment {
  /** Primary pointer is coarse (touch screen). */
  coarsePointer: boolean;
  /** The visual viewport shrank as if an on-screen keyboard were open. */
  virtualKeyboardOpen: boolean;
}

export interface CaptureOptions {
  onEvent: (event: InputEvent) => void;
  now?: () => number;
  env?: () => CaptureEnvironment;
}

interface KeyHint {
  t: number;
  identified: boolean;
}

/** A keydown is "identified" when it carries a real key value (physical keyboards). */
export function isIdentifiedKey(e: Pick<KeyboardEvent, 'key' | 'keyCode'>): boolean {
  return e.key !== 'Unidentified' && e.key !== 'Process' && e.keyCode !== 229 && e.key !== '';
}

/**
 * Decides if an edit came from a physical or a virtual keyboard.
 * - no identified keydown right before the edit → virtual (Android-style keyboards);
 * - identified keydown but a touch device with the on-screen keyboard open → virtual
 *   (iOS sends real key values for its virtual keyboard);
 * - otherwise physical (including Bluetooth keyboards on phones/tablets).
 */
export function classifySource(
  hint: KeyHint | null,
  now: number,
  env: CaptureEnvironment,
  windowMs = 500,
): InputSource {
  const recent = hint !== null && now - hint.t <= windowMs;
  if (!recent || !hint.identified) return 'virtual';
  if (env.coarsePointer && env.virtualKeyboardOpen) return 'virtual';
  return 'physical';
}

/** True when a delete inputType would not change the value (caret at the boundary). */
export function isNoopDelete(inputType: string, value: string, selStart: number, selEnd: number): boolean {
  if (selStart !== selEnd) return false;
  const forward = inputType.includes('Forward');
  return forward ? selEnd >= value.length : selStart <= 0;
}

const BLOCKED_INPUT_TYPES = new Set(['insertFromPaste', 'insertFromDrop', 'insertFromYank', 'insertFromPasteAsQuotation']);

export function browserEnvironment(): CaptureEnvironment {
  if (typeof window === 'undefined') return { coarsePointer: false, virtualKeyboardOpen: false };
  const coarsePointer = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const vv = window.visualViewport;
  const virtualKeyboardOpen = vv ? vv.height < window.innerHeight * 0.8 : false;
  return { coarsePointer, virtualKeyboardOpen };
}

/** What Tab inserts at `caret`: "\t", or spaces up to the next multiple of `spaces`. */
export function indentText(value: string, caret: number, spaces: number | null): string {
  if (spaces === null) return '\t';
  const column = caret - (value.lastIndexOf('\n', caret - 1) + 1);
  return ' '.repeat(spaces - (column % spaces));
}

export class InputCapture {
  private el: HTMLTextAreaElement | null = null;
  private lastValue = '';
  private pending: { inputType: string; value: string; caret: number } | null = null;
  private hint: KeyHint | null = null;
  /** After Esc, the next Tab leaves the field instead of inserting "\t". */
  private releaseTab = false;
  /** null: Tab inserts "\t". A number: spaces up to the next multiple of it (TLA+, where alignment is syntax). */
  private indentSpaces: number | null = null;
  private readonly now: () => number;
  private readonly env: () => CaptureEnvironment;

  constructor(private readonly options: CaptureOptions) {
    this.now = options.now ?? (() => performance.now());
    this.env = options.env ?? browserEnvironment;
  }

  attach(el: HTMLTextAreaElement): () => void {
    this.el = el;
    this.lastValue = el.value;
    el.addEventListener('keydown', this.onKeyDown);
    el.addEventListener('beforeinput', this.onBeforeInput);
    el.addEventListener('input', this.onInput);
    el.addEventListener('paste', this.onBlocked);
    el.addEventListener('drop', this.onBlocked);
    return () => {
      el.removeEventListener('keydown', this.onKeyDown);
      el.removeEventListener('beforeinput', this.onBeforeInput);
      el.removeEventListener('input', this.onInput);
      el.removeEventListener('paste', this.onBlocked);
      el.removeEventListener('drop', this.onBlocked);
      this.el = null;
    };
  }

  /** Call after the textarea value is reset programmatically. */
  sync(): void {
    this.lastValue = this.el?.value ?? '';
    this.pending = null;
  }

  setIndentSpaces(spaces: number | null): void {
    this.indentSpaces = spaces;
  }

  /** Inserts a tab at the caret (keyboard Tab, or the on-screen Tab button on phones). */
  insertTab(source?: InputSource): void {
    const el = this.el;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const before = el.value;
    el.setRangeText(indentText(before, start, this.indentSpaces), start, end, 'end');
    this.emitChange(before, el.value, 'insertText', source ?? this.currentSource(), start);
    this.lastValue = el.value;
  }

  private currentSource(): InputSource {
    return classifySource(this.hint, this.now(), this.env());
  }

  private onKeyDown = (e: KeyboardEvent) => {
    this.hint = { t: this.now(), identified: isIdentifiedKey(e) };
    if (e.key === 'Escape') {
      this.releaseTab = true;
      return;
    }
    if (e.key === 'Tab' && !e.ctrlKey && !e.altKey && !e.metaKey && !e.shiftKey && !this.releaseTab) {
      e.preventDefault();
      this.insertTab('physical');
    }
    this.releaseTab = false;
  };

  private onBlocked = (e: Event) => e.preventDefault();

  private onBeforeInput = (e: Event) => {
    const el = this.el;
    if (!el) return;
    const inputType = (e as globalThis.InputEvent).inputType ?? '';
    if (BLOCKED_INPUT_TYPES.has(inputType)) {
      e.preventDefault();
      return;
    }
    if (inputType === 'historyUndo' || inputType === 'historyRedo') {
      // Undo/redo would rewrite text without keystrokes: not part of the drill.
      e.preventDefault();
      return;
    }
    if (inputType.startsWith('delete') && isNoopDelete(inputType, el.value, el.selectionStart, el.selectionEnd)) {
      this.options.onEvent({
        kind: 'delete',
        t: this.now(),
        text: '',
        pos: el.selectionStart,
        direction: inputType.includes('Forward') ? 'forward' : 'backward',
        source: this.currentSource(),
      });
      this.pending = null;
      return;
    }
    this.pending = { inputType, value: el.value, caret: el.selectionStart };
  };

  private onInput = (e: Event) => {
    const el = this.el;
    if (!el) return;
    const inputType = this.pending?.inputType ?? (e as globalThis.InputEvent).inputType ?? '';
    const before = this.pending?.value ?? this.lastValue;
    const caret = Math.min(this.pending?.caret ?? Infinity, el.selectionStart);
    this.emitChange(before, el.value, inputType, this.currentSource(), caret);
    this.lastValue = el.value;
    this.pending = null;
  };

  private emitChange(before: string, after: string, inputType: string, source: InputSource, caret: number): void {
    const { pos, removed, inserted } = diffText(before, after, caret);
    const t = this.now();
    if (removed) {
      const direction = inputType.includes('Forward') ? 'forward' : 'backward';
      this.options.onEvent({ kind: 'delete', t, text: removed, pos, direction, source });
    }
    if (inserted) this.options.onEvent({ kind: 'insert', t, text: inserted, pos, source });
  }
}

/** Session-level source: whichever produced most events (ties → physical). */
export function dominantSource(events: readonly InputEvent[]): InputSource {
  let virtual = 0;
  for (const e of events) if (e.source === 'virtual') virtual++;
  return virtual > events.length - virtual ? 'virtual' : 'physical';
}
