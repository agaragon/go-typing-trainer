import type { InputSource } from '../domain/types';

export const SOURCE_LABEL: Record<InputSource, string> = {
  physical: 'Teclado físico',
  virtual: 'Teclado virtual',
};

export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const pct = (x: number) => `${Math.round(x * 100)}%`;
export const num = (x: number, digits = 0) => x.toFixed(digits);

export function signed(x: number, digits = 0, suffix = ''): string {
  const v = x.toFixed(digits);
  return `${x > 0 ? '+' : ''}${v}${suffix}`;
}

/** Visible label for characters that are invisible on screen. */
export function charLabel(ch: string): string {
  if (ch === ' ') return 'Espaço';
  if (ch === '\n') return 'Enter';
  if (ch === '\t') return 'Tab';
  return ch;
}

export function newId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}
