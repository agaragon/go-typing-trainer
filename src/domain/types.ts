/**
 * Core domain model. Nothing in this folder touches React, the DOM or storage:
 * every function is pure and receives plain data.
 */

/** Where an input event came from. Decided by the capture layer. */
export type InputSource = 'physical' | 'virtual';

/**
 * Device-independent input event. The capture layer translates
 * keydown/beforeinput/input from any platform into this shape.
 *
 * - `insert`: `text` was inserted at `pos` by typing (one event per keystroke).
 * - `delete`: `text` was removed starting at `pos`. `text` may be empty when the
 *   user pressed Backspace/Delete with nothing to remove; it still counts as a
 *   correction attempt.
 */
export type InputEvent =
  | { kind: 'insert'; t: number; text: string; pos: number; source: InputSource }
  | {
      kind: 'delete';
      t: number;
      text: string;
      pos: number;
      direction: 'backward' | 'forward';
      source: InputSource;
    };

export type Difficulty = 'easy' | 'medium' | 'hard';

export interface Language {
  id: string;
  name: string;
  /** Characters worth training in this language (used for suggestions). */
  focusSymbols: string[];
  tabSize: number;
}

export interface Challenge {
  /** Globally unique and stable: it is the key used in the history. */
  id: string;
  languageId: string;
  title: string;
  prompt: string;
  difficulty: Difficulty;
  /** Symbols the challenge is designed to exercise (informative only). */
  symbols: string[];
}

/** Per-character usage. Kept by character (not by key) so it can be re-mapped to any layout. */
export interface CharStats {
  typed: Record<string, number>;
  deleted: Record<string, number>;
  backspace: number;
  del: number;
}

export interface SessionMetrics {
  /** Text-changing key presses: typed characters + delete presses. */
  keystrokes: number;
  typedChars: number;
  /** Number of delete presses (Backspace / Delete / virtual delete). */
  deletions: number;
  /** Characters actually removed by those presses. */
  deletedChars: number;
  /** Deletions that hit a character typed shortly before. */
  immediateCorrections: number;
  /** Deletions that hit a character typed long before. */
  lateCorrections: number;
  /** 0..1 — see metrics.ts for the formula. */
  accuracy: number;
  /** Time between first and last event, in ms. */
  elapsedMs: number;
  /** Elapsed time with idle gaps capped, in ms. Used for speed. */
  activeMs: number;
  /** Net characters per minute (typed − deleted). */
  cpm: number;
  /** cpm / 5 (standard "word" = 5 characters). */
  wpm: number;
  finalLength: number;
}

export interface SessionRecord {
  id: string;
  languageId: string;
  challengeId: string;
  startedAt: number;
  endedAt: number;
  /** Last local edit (e.g. input source corrected). Absent → endedAt. Used to merge synced copies. */
  updatedAt?: number;
  inputSource: InputSource;
  /** Layout used when the session was recorded (informative). */
  layoutId: string;
  metrics: SessionMetrics;
  charStats: CharStats;
}
