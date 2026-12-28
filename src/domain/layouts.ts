/**
 * Keyboard layouts as data. A layout is a list of panels (a physical keyboard has
 * one; a virtual keyboard has letter and symbol pages). Each key lists the
 * characters it produces on its base layer and with Shift.
 *
 * Characters produced through a modifier (Shift, or a page switch on a virtual
 * keyboard) count for the key itself AND for the modifier — see heatmap.ts.
 */

export interface KeyDef {
  id: string;
  label: string;
  /** Relative width (1 = a letter key). */
  width?: number;
  chars?: string[];
  shiftChars?: string[];
}

export interface Panel {
  id: string;
  name: string;
  /** Keys that must be pressed to reach this panel (page switches). */
  via: string[];
  rows: KeyDef[][];
}

export interface KeyboardLayout {
  id: string;
  name: string;
  kind: 'physical' | 'virtual';
  shiftKeyId: string;
  backspaceKeyId: string;
  deleteKeyId?: string;
  panels: Panel[];
}

export interface KeyMapping {
  keyId: string;
  modifiers: string[];
}

/** Single key producing `base` and `shifted`; the id is the base character. */
function k(base: string, shifted: string, width?: number): KeyDef {
  return { id: base, label: shifted ? `${shifted}\n${base}` : base, chars: [base], shiftChars: shifted ? [shifted] : [], width };
}

function letters(s: string): KeyDef[] {
  return [...s].map((ch) => ({ id: ch, label: ch.toUpperCase(), chars: [ch], shiftChars: [ch.toUpperCase()] }));
}

function sym(s: string): KeyDef[] {
  return [...s].map((ch) => ({ id: ch, label: ch, chars: [ch] }));
}

const fn = (id: string, label: string, width: number, chars?: string[]): KeyDef => ({ id, label, width, chars });

const space = (width: number): KeyDef => fn('space', 'Espaço', width, [' ']);

export const US_ANSI: KeyboardLayout = {
  id: 'us-ansi',
  name: 'Físico — US (ANSI)',
  kind: 'physical',
  shiftKeyId: 'shift',
  backspaceKeyId: 'backspace',
  deleteKeyId: 'delete',
  panels: [
    {
      id: 'main',
      name: 'Teclado',
      via: [],
      rows: [
        [k('`', '~'), k('1', '!'), k('2', '@'), k('3', '#'), k('4', '$'), k('5', '%'), k('6', '^'), k('7', '&'), k('8', '*'), k('9', '('), k('0', ')'), k('-', '_'), k('=', '+'), fn('backspace', '⌫ Backspace', 2)],
        [fn('tab', 'Tab', 1.5, ['\t']), ...letters('qwertyuiop'), k('[', '{'), k(']', '}'), k('\\', '|', 1.5)],
        [fn('caps', 'Caps', 1.75), ...letters('asdfghjkl'), k(';', ':'), k("'", '"'), fn('enter', 'Enter', 2.25, ['\n'])],
        [fn('shift', '⇧ Shift', 2.25), ...letters('zxcvbnm'), k(',', '<'), k('.', '>'), k('/', '?'), fn('shift', '⇧ Shift', 2.75)],
        [space(6.25), fn('delete', 'Del', 1.5)],
      ],
    },
  ],
};

export const ABNT2: KeyboardLayout = {
  id: 'abnt2',
  name: 'Físico — ABNT2',
  kind: 'physical',
  shiftKeyId: 'shift',
  backspaceKeyId: 'backspace',
  deleteKeyId: 'delete',
  panels: [
    {
      id: 'main',
      name: 'Teclado',
      via: [],
      rows: [
        [k("'", '"'), k('1', '!'), k('2', '@'), k('3', '#'), k('4', '$'), k('5', '%'), k('6', '¨'), k('7', '&'), k('8', '*'), k('9', '('), k('0', ')'), k('-', '_'), k('=', '+'), fn('backspace', '⌫ Backspace', 2)],
        // ´ and ~ are dead keys: ` and ^ need dead key + Shift; we attribute them to the dead key.
        [fn('tab', 'Tab', 1.5, ['\t']), ...letters('qwertyuiop'), k('´', '`'), k('[', '{'), fn('enter', 'Enter', 1.5, ['\n'])],
        [fn('caps', 'Caps', 1.75), ...letters('asdfghjklç'), k('~', '^'), k(']', '}'), fn('enter', '↵', 1.25)],
        [fn('shift', '⇧', 1.25), k('\\', '|'), ...letters('zxcvbnm'), k(',', '<'), k('.', '>'), k(';', ':'), k('/', '?'), fn('shift', '⇧ Shift', 1.75)],
        [space(6.25), fn('delete', 'Del', 1.5)],
      ],
    },
  ],
};

/**
 * Generic virtual keyboard modelled after the default Android/iOS layouts:
 * a letters page, a "?123" page and a "=\<" page. Exact positions vary between
 * vendors; what matters for training is *how many layers* a symbol is away.
 */
export const VIRTUAL: KeyboardLayout = {
  id: 'virtual',
  name: 'Virtual (celular)',
  kind: 'virtual',
  shiftKeyId: 'shift',
  backspaceKeyId: 'backspace',
  panels: [
    {
      id: 'letters',
      name: 'Letras',
      via: [],
      rows: [
        letters('qwertyuiop'),
        letters('asdfghjkl'),
        [fn('shift', '⇧', 1.5), ...letters('zxcvbnm'), fn('backspace', '⌫', 1.5)],
        [fn('sym', '?123', 1.5), ...sym(','), space(5), ...sym('.'), fn('enter', '↵', 1.5, ['\n'])],
      ],
    },
    {
      id: 'symbols',
      name: 'Símbolos (?123)',
      via: ['sym'],
      rows: [
        sym('1234567890'),
        sym('@#$_&-+()/'),
        [fn('sym2', '=\\<', 1.5), ...sym('*"\':;!?'), fn('backspace', '⌫', 1.5)],
        [fn('abc', 'ABC', 1.5), space(6), fn('enter', '↵', 1.5)],
      ],
    },
    {
      id: 'symbols2',
      name: 'Mais símbolos (=\\<)',
      via: ['sym', 'sym2'],
      rows: [
        sym('~`|•√π÷×¶∆'),
        sym('£¢€¥^°={}\\'),
        [fn('sym', '?123', 1.5), ...sym('%©®™✓[]'), fn('backspace', '⌫', 1.5)],
        [...sym('<'), space(6), ...sym('>')],
      ],
    },
    {
      id: 'app',
      name: 'Barra do app',
      via: [],
      rows: [[fn('tab', 'Tab', 2, ['\t'])]],
    },
  ],
};

export const LAYOUTS: readonly KeyboardLayout[] = [ABNT2, US_ANSI, VIRTUAL];

/** Default physical layout (Brazilian keyboards). */
export const DEFAULT_LAYOUT = ABNT2;

export function findLayout(id: string): KeyboardLayout {
  return LAYOUTS.find((l) => l.id === id) ?? DEFAULT_LAYOUT;
}

/** char → key (+ modifiers). The first definition of a character wins. */
export function buildCharMap(layout: KeyboardLayout): Map<string, KeyMapping> {
  const map = new Map<string, KeyMapping>();
  const add = (ch: string, keyId: string, modifiers: string[]) => {
    if (!map.has(ch)) map.set(ch, { keyId, modifiers });
  };
  for (const panel of layout.panels) {
    for (const row of panel.rows) {
      for (const key of row) {
        for (const ch of key.chars ?? []) add(ch, key.id, panel.via);
        for (const ch of key.shiftChars ?? []) add(ch, key.id, [...panel.via, layout.shiftKeyId]);
      }
    }
  }
  return map;
}
