import type { CheckResult, Evaluation, RunOutcome, StoredEvaluation, Verdict } from './types';

/**
 * Combines the static check and the test run into one verdict. The static
 * check (the official Go type checker) is authoritative about "does it compile";
 * tests run only when the code compiles and has the required signatures.
 */
export function decide(check: CheckResult, run: RunOutcome | null, ms: number): Evaluation {
  const base = { diagnostics: check.diagnostics, missing: check.missing, failures: [] as string[], ms };
  if (!check.compiles) return { ...base, verdict: 'compile-error' };
  if (check.missing.length > 0) return { ...base, verdict: 'requirements' };
  if (!run) return { ...base, verdict: 'unavailable', error: 'Os testes não foram executados.' };
  switch (run.kind) {
    case 'timeout':
      return { ...base, verdict: 'timeout', error: 'Tempo esgotado: laço infinito ou espera que nunca termina.' };
    case 'exited':
      return { ...base, verdict: 'crashed', error: 'O programa abortou: deadlock (todas as goroutines bloqueadas) ou panic numa goroutine.' };
    case 'result': {
      const { result } = run;
      if (result.error) return { ...base, verdict: 'crashed', error: result.error };
      if (!result.ok) return { ...base, verdict: 'failed', failures: result.failures };
      return { ...base, verdict: 'passed' };
    }
  }
}

export function needsRun(check: CheckResult): boolean {
  return check.compiles && check.missing.length === 0;
}

const MAX_STORED_MESSAGES = 5;

/** Keeps what the history needs; `unavailable` is not stored at all. */
export function toStored(e: Evaluation): StoredEvaluation | null {
  if (e.verdict === 'unavailable') return null;
  const messages = [
    ...e.diagnostics.map((d) => `${d.line}:${d.col}: ${d.msg}`),
    ...e.missing,
    ...e.failures,
    ...(e.error ? [e.error] : []),
  ];
  return { verdict: e.verdict, messages: messages.slice(0, MAX_STORED_MESSAGES).map((m) => m.slice(0, 300)) };
}

export const VERDICT_LABEL: Record<Verdict, string> = {
  passed: 'Aprovado',
  failed: 'Reprovado nos testes',
  'compile-error': 'Não compila',
  requirements: 'Não atende ao enunciado',
  timeout: 'Tempo esgotado',
  crashed: 'Erro de execução',
  unavailable: 'Avaliação indisponível',
};
