import { DIFFICULTY_LABEL } from '../../data/catalog';
import type { ProblemChar } from '../../domain/heatmap';
import type { KeyboardLayout } from '../../domain/layouts';
import { compare } from '../../domain/progress';
import type { Challenge, InputSource, SessionRecord } from '../../domain/types';
import { KeyboardHeatmap } from '../components/KeyboardHeatmap';
import { EvaluationPanel, type EvaluationState } from '../components/EvaluationPanel';
import { MetricsGrid } from '../components/MetricsGrid';
import { charLabel, num, pct, signed, SOURCE_LABEL } from '../format';

interface Props {
  session: SessionRecord;
  challenge: Challenge;
  previous?: SessionRecord;
  layout: KeyboardLayout;
  problems: ProblemChar[];
  suggestion?: Challenge;
  onRepeat: () => void;
  onList: () => void;
  onStart: (challengeId: string) => void;
  onChangeSource: (source: InputSource) => void;
  evaluation?: EvaluationState;
  onRetryEvaluation?: () => void;
}

export function Summary({
  session,
  challenge,
  previous,
  layout,
  problems,
  suggestion,
  onRepeat,
  onList,
  onStart,
  onChangeSource,
  evaluation = { kind: 'none' },
  onRetryEvaluation,
}: Props) {
  const delta = previous ? compare(session, previous) : undefined;
  const other: InputSource = session.inputSource === 'physical' ? 'virtual' : 'physical';

  return (
    <main className="screen screen--summary">
      <header className="summary__header">
        <h2>
          {challenge.title} <span className={`badge badge--${challenge.difficulty}`}>{DIFFICULTY_LABEL[challenge.difficulty]}</span>
        </h2>
        <p className="muted">
          Entrada detectada: <strong>{SOURCE_LABEL[session.inputSource]}</strong>{' '}
          <button type="button" className="btn btn--ghost btn--small" onClick={() => onChangeSource(other)}>
            corrigir para {SOURCE_LABEL[other].toLowerCase()}
          </button>
        </p>
      </header>

      <EvaluationPanel state={evaluation} code={session.code} onRetry={onRetryEvaluation} docs={challenge.docs} />

      <MetricsGrid m={session.metrics} />

      <section className="panel" aria-label="Comparação">
        {delta ? (
          <p>
            Comparado à sessão anterior deste desafio ({SOURCE_LABEL[session.inputSource].toLowerCase()}):{' '}
            <strong className={delta.wpm >= 0 ? 'up' : 'down'}>{signed(delta.wpm, 1, ' ppm')}</strong>,{' '}
            <strong className={delta.accuracy >= 0 ? 'up' : 'down'}>{signed(Math.round(delta.accuracy * 100), 0, ' p.p.')}</strong> de
            precisão, {signed(delta.deletions)} apagamentos.
          </p>
        ) : (
          <p className="muted">Primeira sessão deste desafio com {SOURCE_LABEL[session.inputSource].toLowerCase()}.</p>
        )}
      </section>

      {problems.length > 0 && (
        <section className="panel" aria-label="Teclas problemáticas">
          <h3>Teclas mais problemáticas</h3>
          <ul className="problems">
            {problems.map((p) => (
              <li key={p.char}>
                <code>{charLabel(p.char)}</code> {p.deleted} apagados de {p.typed} ({pct(p.errorRate)})
              </li>
            ))}
          </ul>
          {suggestion && (
            <p>
              Sugestão para treinar essas teclas:{' '}
              <button type="button" className="btn btn--small" onClick={() => onStart(suggestion.id)}>
                {suggestion.title}
              </button>
            </p>
          )}
        </section>
      )}

      <KeyboardHeatmap stats={session.charStats} layout={layout} title={`Mapa de calor — ${layout.name}`} />

      <div className="actions">
        <button type="button" className="btn btn--primary" onClick={onRepeat} autoFocus>
          Repetir desafio
        </button>
        <button type="button" className="btn" onClick={onList}>
          Escolher outro
        </button>
      </div>
      <p className="muted small">
        {num(session.metrics.wpm, 1)} ppm = caracteres líquidos (digitados − apagados) ÷ 5 por minuto de tempo ativo.
      </p>
    </main>
  );
}
