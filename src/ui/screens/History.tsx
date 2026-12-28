import { useMemo, useState, type ReactNode } from 'react';
import { mergeCharStats } from '../../domain/metrics';
import { problemChars } from '../../domain/heatmap';
import { findLayout, LAYOUTS } from '../../domain/layouts';
import { summarizeBySource } from '../../domain/progress';
import type { Challenge, InputSource, Language, SessionRecord } from '../../domain/types';
import { KeyboardHeatmap } from '../components/KeyboardHeatmap';
import { VERDICT_SHORT } from '../components/EvaluationPanel';
import { charLabel, formatDuration, num, pct, SOURCE_LABEL } from '../format';

interface Props {
  sessions: readonly SessionRecord[];
  challenges: readonly Challenge[];
  languages: readonly Language[];
  defaultLayoutId: string;
  onExport: () => void;
  onClear: () => void;
  syncPanel?: ReactNode;
}

export function History({ sessions, challenges, languages, defaultLayoutId, onExport, onClear, syncPanel }: Props) {
  const [source, setSource] = useState<InputSource | 'all'>('all');
  const [languageId, setLanguageId] = useState<string>('all');
  const [layoutId, setLayoutId] = useState(defaultLayoutId);
  const ofLanguage = useMemo(
    () => sessions.filter((s) => languageId === 'all' || s.languageId === languageId),
    [sessions, languageId],
  );
  const filtered = useMemo(
    () => ofLanguage.filter((s) => source === 'all' || s.inputSource === source),
    [ofLanguage, source],
  );
  const stats = useMemo(() => mergeCharStats(filtered.map((s) => s.charStats)), [filtered]);
  // Speeds of different languages are not comparable: the summary follows the language filter.
  const summaries = summarizeBySource(ofLanguage);
  const usedLanguages = languages.filter((l) => sessions.some((s) => s.languageId === l.id));
  const languageName = new Map(languages.map((l) => [l.id, l.name]));
  const titles = new Map(challenges.map((c) => [c.id, c.title]));
  const problems = problemChars(stats);

  if (sessions.length === 0) {
    return (
      <main className="screen screen--history">
        <div className="empty">
          <h2>Nenhuma sessão ainda</h2>
          <p className="muted">Complete um desafio para começar a acompanhar sua evolução.</p>
        </div>
        {syncPanel}
      </main>
    );
  }

  return (
    <main className="screen screen--history">
      <section className="panel">
        <h2>Evolução</h2>
        <div className="summary-cards">
          {summaries.map((s) => (
            <div key={s.source} className="metric">
              <dt>{SOURCE_LABEL[s.source]}</dt>
              <dd>
                <span className="metric__value">{num(s.bestWpm, 1)} ppm</span>
                <span className="metric__hint">
                  melhor · média {num(s.avgWpm, 1)} ppm · precisão média {pct(s.avgAccuracy)} · {s.sessions} sessões
                </span>
              </dd>
            </div>
          ))}
        </div>
      </section>

      <div className="toolbar">
        {usedLanguages.length > 1 && (
          <div className="segmented" role="group" aria-label="Filtrar por linguagem">
            {[{ id: 'all', name: 'Todas' }, ...usedLanguages].map((l) => (
              <button key={l.id} type="button" aria-pressed={languageId === l.id} onClick={() => setLanguageId(l.id)}>
                {l.name}
              </button>
            ))}
          </div>
        )}
        <div className="segmented" role="group" aria-label="Filtrar por tipo de entrada">
          {(['all', 'physical', 'virtual'] as const).map((s) => (
            <button key={s} type="button" aria-pressed={source === s} onClick={() => setSource(s)}>
              {s === 'all' ? 'Todas' : SOURCE_LABEL[s]}
            </button>
          ))}
        </div>
        <label className="select">
          Layout{' '}
          <select value={layoutId} onChange={(e) => setLayoutId(e.target.value)}>
            {LAYOUTS.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      {problems.length > 0 && (
        <p className="panel">
          Teclas que você mais corrige:{' '}
          {problems.map((p) => (
            <code key={p.char} className="chip">
              {charLabel(p.char)} {pct(p.errorRate)}
            </code>
          ))}
        </p>
      )}

      <KeyboardHeatmap stats={stats} layout={findLayout(layoutId)} title={`Mapa acumulado (${filtered.length} sessões)`} />

      <section className="panel">
        <h3>Sessões</h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">Data</th>
                <th scope="col">Desafio</th>
                <th scope="col">Resultado</th>
                <th scope="col">Entrada</th>
                <th scope="col">ppm</th>
                <th scope="col">Precisão</th>
                <th scope="col">Apag.</th>
                <th scope="col">Tempo</th>
              </tr>
            </thead>
            <tbody>
              {[...filtered].reverse().map((s) => (
                <tr key={s.id}>
                  <td>{new Date(s.endedAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</td>
                  <td>
                    {titles.get(s.challengeId) ?? `${s.challengeId} (removido)`}
                    {usedLanguages.length > 1 && <span className="muted small"> · {languageName.get(s.languageId) ?? s.languageId}</span>}
                  </td>
                  <td title={s.evaluation?.messages[0]}>{s.evaluation ? VERDICT_SHORT[s.evaluation.verdict] : '—'}</td>
                  <td>{SOURCE_LABEL[s.inputSource]}</td>
                  <td>{num(s.metrics.wpm, 1)}</td>
                  <td>{pct(s.metrics.accuracy)}</td>
                  <td>{s.metrics.deletions}</td>
                  <td>{formatDuration(s.metrics.activeMs)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {syncPanel}

      <div className="actions">
        <button type="button" className="btn" onClick={onExport}>
          Exportar JSON
        </button>
        <button type="button" className="btn btn--danger" onClick={onClear}>
          Apagar histórico
        </button>
      </div>
    </main>
  );
}
