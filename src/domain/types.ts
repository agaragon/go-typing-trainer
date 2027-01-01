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
  /** Tab inserts spaces (to the next multiple of tabSize) instead of "\t". */
  indentWithSpaces?: boolean;
}

/** Static requirements checked without running the code (see go-eval/check). */
export interface Requirements {
  /** "Reverse" → "func(string) string"; methods as "Stack.Push". Parameter names are ignored. */
  funcs?: Record<string, string>;
  /**
   * Constructs that must appear. Go (checked on the AST): go, defer, select, chan-recv,
   * chan-send, range, generics, closure. Rust (checked on the text, without comments
   * and strings): tokens such as "match", "?", "'a", "thread::spawn". TLA+ (same, without
   * \\* and (* *) comments): EXCEPT, UNCHANGED, \\E, \\A, CHOOSE…
   */
  uses?: string[];
  /** TLA+: definitions that must exist (default Init and Next). */
  defs?: string[];
  /** TLA+: the exact set of VARIABLES the checks refer to. */
  vars?: string[];
}

export interface EvaluationSpec {
  requirements: Requirements;
  /** Source of the tests, in the challenge's language. */
  tests: string;
}

export type Verdict = 'passed' | 'failed' | 'compile-error' | 'requirements' | 'timeout' | 'crashed' | 'unavailable';

/** Compact evaluation result kept in the history (and synced). */
export interface StoredEvaluation {
  verdict: Exclude<Verdict, 'unavailable'>;
  /** First messages (diagnostics, unmet requirements, failed tests). */
  messages: string[];
}

export interface DocLink {
  title: string;
  /** Absolute https URL. */
  url: string;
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
  /** Official documentation that helps with this challenge (shown while practising). */
  docs: DocLink[];
  /** How a solution is judged. Absent → the challenge is typing practice only. */
  evaluation?: EvaluationSpec;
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
  /** The code typed in the session. */
  code?: string;
  /** Absent while evaluating, or when the challenge/evaluator has no evaluation. */
  evaluation?: StoredEvaluation;
}
