import { useEffect, useState, type KeyboardEvent } from 'react';
import { DIFFICULTY_LABEL } from '../../data/catalog';
import { computeMetrics, DEFAULT_METRICS_OPTIONS } from '../../domain/metrics';
import type { Challenge, InputEvent, Language } from '../../domain/types';
import { useTypingSession } from '../hooks/useTypingSession';
import { useIsTouch, useVisualViewportHeight } from '../hooks/useVisualViewport';
import { formatDuration, pct } from '../format';

interface Props {
  challenge: Challenge;
  language: Language;
  /** Shown under the prompt, e.g. that the solution is sent to a remote evaluator. */
  notice?: string;
  onFinish: (events: readonly InputEvent[], text: string) => void;
  onBack: () => void;
  now?: () => number;
}

export function Practice({ challenge, language, notice, onFinish, onBack, now }: Props) {
  const session = useTypingSession(now, language.indentWithSpaces ? language.tabSize : null);
  const touch = useIsTouch();
  const [showStats, setShowStats] = useState(true);
  const [, setTick] = useState(0);
  const [promptOpen, setPromptOpen] = useState(true);
  useVisualViewportHeight();

  // Re-render once per second while typing, for the timer.
  useEffect(() => {
    if (session.startedAt === null) return;
    const id = window.setInterval(() => setTick((t) => t + 1), 1000);
    return () => window.clearInterval(id);
  }, [session.startedAt]);

  const live = computeMetrics(session.events);
  const last = session.events.at(-1)?.t;
  const runningMs = last === undefined ? 0 : live.activeMs + Math.min(session.now() - last, DEFAULT_METRICS_OPTIONS.idleCapMs);
  const canFinish = session.events.length > 0;

  const finish = () => {
    if (!canFinish) return;
    const text = document.getElementById('practice-input') as HTMLTextAreaElement | null;
    onFinish(session.events, text?.value ?? '');
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      finish();
    } else if (e.altKey && e.code === 'KeyR') {
      e.preventDefault();
      session.restart();
    }
  };

  return (
    <main className="screen screen--practice">
      <details className="prompt" open={promptOpen} onToggle={(e) => setPromptOpen(e.currentTarget.open)}>
        <summary>
          <span className="prompt__title">{challenge.title}</span>
          <span className={`badge badge--${challenge.difficulty}`}>{DIFFICULTY_LABEL[challenge.difficulty]}</span>
          <span className="badge">{language.name}</span>
        </summary>
        <p className="prompt__text">{challenge.prompt}</p>
        {notice && <p className="prompt__notice muted small">{notice}</p>}
        {challenge.docs.length > 0 && (
          <nav className="prompt__docs small" aria-label="Documentação oficial">
            <span className="muted">Documentação oficial:</span>
            <ul>
              {challenge.docs.map((d) => (
                <li key={d.url + d.title}>
                  <a href={d.url} target="_blank" rel="noopener noreferrer">
                    {d.title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </details>

      <div className="editor">
        <label htmlFor="practice-input" className="sr-only">
          Sua solução em {language.name}
        </label>
        <textarea
          id="practice-input"
          ref={session.textareaRef}
          className="editor__input"
          style={{ tabSize: language.tabSize }}
          autoFocus={!touch}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          inputMode="text"
          enterKeyHint="enter"
          data-gramm="false"
          data-enable-grammarly="false"
          {...{ writingsuggestions: 'false' }}
          placeholder={`// sua solução em ${language.name}\n// o cronômetro começa na primeira tecla`}
          aria-describedby="practice-help"
          onKeyDown={onKeyDown}
        />
      </div>

      <div className="practice-bar">
        <p className={`live${showStats ? '' : ' live--hidden'}`} aria-live="off">
          <button type="button" className="btn btn--ghost btn--small" onClick={() => setShowStats((s) => !s)} aria-pressed={showStats}>
            {showStats ? 'ocultar' : 'métricas'}
          </button>
          {showStats && (
            <span>
              {formatDuration(runningMs)} · {live.keystrokes} teclas · {live.deletions} apag. · {pct(live.accuracy)}
            </span>
          )}
        </p>
        <div className="practice-actions">
          {touch && (
            <button type="button" className="btn" onPointerDown={(e) => e.preventDefault()} onClick={session.insertTab}>
              ⇥ Tab
            </button>
          )}
          <button type="button" className="btn" onClick={onBack}>
            Voltar
          </button>
          <button type="button" className="btn" onClick={session.restart} aria-keyshortcuts="Alt+R">
            Reiniciar
          </button>
          <button type="button" className="btn btn--primary" onClick={finish} disabled={!canFinish} aria-keyshortcuts="Control+Enter">
            Finalizar
          </button>
        </div>
      </div>
      <p id="practice-help" className="help muted">
        <kbd>Ctrl/⌘+Enter</kbd> finaliza · <kbd>Alt+R</kbd> reinicia · <kbd>Tab</kbd> {language.indentWithSpaces ? `insere ${language.tabSize} espaços` : 'insere tabulação'} ·{' '}
        <kbd>Esc</kbd> e depois <kbd>Tab</kbd> sai do campo · colar está desativado
      </p>
    </main>
  );
}
