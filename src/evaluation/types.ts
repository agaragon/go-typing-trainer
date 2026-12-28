/** Evaluator contract. CheckResult and RunResult mirror the Go evaluator (go-eval/). */
import type { EvaluationSpec, Verdict } from '../domain/types';

export type { EvaluationSpec, Requirements, StoredEvaluation, Verdict } from '../domain/types';

export interface Diagnostic {
  line: number;
  col: number;
  msg: string;
  kind: 'syntax' | 'type' | 'runtime';
}

export interface CheckResult {
  compiles: boolean;
  diagnostics: Diagnostic[];
  funcs: Record<string, string>;
  missing: string[];
  passed: boolean;
}

export interface RunResult {
  ok: boolean;
  failures: string[];
  error?: string;
  stdout?: string;
}

/** What happened when the tests ran. */
export type RunOutcome = { kind: 'result'; result: RunResult } | { kind: 'timeout' } | { kind: 'exited' };

export interface Evaluation {
  verdict: Verdict;
  diagnostics: Diagnostic[];
  /** Unmet requirements (signatures, constructs). */
  missing: string[];
  /** One message per failed test expectation. */
  failures: string[];
  /** Runtime error, panic or infrastructure problem. */
  error?: string;
  ms: number;
  /** Where it ran, for the UI ("pelo Rust Playground"); default: in the browser. */
  via?: string;
}

export interface CodeEvaluator {
  /** Shown before practising, e.g. when the code leaves the device. */
  readonly notice?: string;
  /** Starts loading the evaluator in the background (e.g. when a challenge opens). */
  warmUp(): void;
  evaluate(source: string, spec: EvaluationSpec): Promise<Evaluation>;
}
