import type { Evaluation } from '../../evaluation/types';
import { VERDICT_LABEL } from '../../evaluation/verdict';
import type { DocLink, StoredEvaluation } from '../../domain/types';

export type EvaluationState =
  | { kind: 'none' }
  | { kind: 'pending' }
  | { kind: 'live'; evaluation: Evaluation }
  | { kind: 'stored'; evaluation: StoredEvaluation };

interface Props {
  state: EvaluationState;
  code?: string;
  onRetry?: () => void;
  /** Official documentation for the challenge, offered when the solution did not pass. */
  docs?: DocLink[];
}

/**
 * Result of the automatic evaluation. Live results (just computed) show every
 * diagnostic next to the code; results loaded from the history show the stored
 * summary messages.
 */
export function EvaluationPanel({ state, code, onRetry, docs = [] }: Props) {
  if (state.kind === 'none') return null;
  if (state.kind === 'pending') {
    return (
      <section className="panel evaluation evaluation--pending" aria-live="polite" aria-busy="true">
        <h3>Avaliando a solução…</h3>
        <p className="muted small">Verificando se compila, se atende ao enunciado e rodando os testes.</p>
      </section>
    );
  }

  const verdict = state.evaluation.verdict;
  const passed = verdict === 'passed';
  const live = state.kind === 'live' ? state.evaluation : null;
  const messages: string[] =
    state.kind === 'live'
      ? [...state.evaluation.missing, ...state.evaluation.failures, ...(state.evaluation.error ? [state.evaluation.error] : [])]
      : state.evaluation.messages;
  const errorLines = new Set(live?.diagnostics.map((d) => d.line));

  return (
    <section className={`panel evaluation evaluation--${passed ? 'passed' : 'failed'}`} aria-live="polite" aria-labelledby="evaluation-title">
      <h3 id="evaluation-title">
        <span aria-hidden="true">{passed ? '✅' : verdict === 'unavailable' ? '⚠️' : '❌'}</span> {VERDICT_LABEL[verdict]}
      </h3>
      {passed && <p>Compila, atende ao enunciado e passou em todos os testes.</p>}

      {live && live.diagnostics.length > 0 && (
        <ul className="evaluation__list">
          {live.diagnostics.slice(0, 5).map((d, i) => (
            <li key={i}>
              <code>
                linha {d.line}:{d.col}
              </code>{' '}
              {d.msg}
            </li>
          ))}
        </ul>
      )}
      {messages.length > 0 && (
        <ul className="evaluation__list">
          {messages.slice(0, 8).map((m, i) => (
            <li key={i}>{m}</li>
          ))}
        </ul>
      )}

      {verdict === 'unavailable' && onRetry && (
        <button type="button" className="btn btn--small" onClick={onRetry}>
          Tentar avaliar de novo
        </button>
      )}

      {!passed && verdict !== 'unavailable' && docs.length > 0 && (
        <p className="small">
          Para corrigir, veja:{' '}
          {docs.map((d, i) => (
            <span key={d.url + d.title}>
              {i > 0 && ' · '}
              <a href={d.url} target="_blank" rel="noopener noreferrer">
                {d.title}
              </a>
            </span>
          ))}
        </p>
      )}

      {code && !passed && (
        <details className="evaluation__code" open={errorLines.size > 0}>
          <summary>Seu código</summary>
          <pre>
            {code.split('\n').map((line, i) => (
              <span key={i} className={errorLines.has(i + 1) ? 'code-line code-line--error' : 'code-line'}>
                <span className="code-line__no" aria-hidden="true">
                  {i + 1}
                </span>
                {line || ' '}
                {'\n'}
              </span>
            ))}
          </pre>
        </details>
      )}
      {live && <p className="muted small">Avaliado em {Math.round(live.ms)} ms, {live.via ?? 'no seu navegador'}.</p>}
    </section>
  );
}

export const VERDICT_SHORT: Record<StoredEvaluation['verdict'], string> = {
  passed: '✅ Aprovado',
  failed: '❌ Testes',
  'compile-error': '❌ Compilação',
  requirements: '❌ Enunciado',
  timeout: '❌ Tempo',
  crashed: '❌ Execução',
};
