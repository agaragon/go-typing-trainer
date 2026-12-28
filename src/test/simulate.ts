/**
 * Simulates what browsers do for a text edit, in the order they do it:
 * keydown → beforeinput → (value changes) → input.
 * `key` mimics physical keyboards; pass "Unidentified" to mimic Android virtual keyboards.
 */
export function typeInto(el: HTMLTextAreaElement, text: string, key?: string): void {
  for (const ch of text) {
    el.dispatchEvent(new KeyboardEvent('keydown', { key: key ?? ch, bubbles: true, cancelable: true }));
    const before = new InputEvent('beforeinput', { inputType: 'insertText', data: ch, bubbles: true, cancelable: true });
    if (!el.dispatchEvent(before)) continue;
    const s = el.selectionStart;
    el.setRangeText(ch, s, el.selectionEnd, 'end');
    el.dispatchEvent(new InputEvent('input', { inputType: 'insertText', data: ch, bubbles: true }));
  }
}

export function pressDelete(el: HTMLTextAreaElement, direction: 'backward' | 'forward' = 'backward', key?: string): void {
  const inputType = direction === 'backward' ? 'deleteContentBackward' : 'deleteContentForward';
  el.dispatchEvent(new KeyboardEvent('keydown', { key: key ?? (direction === 'backward' ? 'Backspace' : 'Delete'), bubbles: true }));
  const before = new InputEvent('beforeinput', { inputType, bubbles: true, cancelable: true });
  if (!el.dispatchEvent(before)) return;
  let s = el.selectionStart;
  let e = el.selectionEnd;
  if (s === e) {
    if (direction === 'backward') s = Math.max(0, s - 1);
    else e = Math.min(el.value.length, e + 1);
  }
  if (s === e) return; // nothing to delete: browsers fire no input event
  el.setRangeText('', s, e, 'end');
  el.dispatchEvent(new InputEvent('input', { inputType, bubbles: true }));
}
