import { useEffect, useMemo, useState } from 'react';
import { DIFFICULTY_LABEL } from '../../data/catalog';
import type { Challenge, Difficulty, Language, SessionRecord } from '../../domain/types';
import { num } from '../format';

interface Props {
  challenges: readonly Challenge[];
  languages: readonly Language[];
  languageId: string;
  onLanguage: (languageId: string) => void;
  sessions: readonly SessionRecord[];
  onStart: (challengeId: string) => void;
  onRandom: (difficulty: Difficulty | 'all') => void;
}

export function ChallengeList({ challenges, languages, languageId, onLanguage, sessions, onStart, onRandom }: Props) {
  const [filter, setFilter] = useState<Difficulty | 'all'>('all');
  const visible = useMemo(
    () => challenges.filter((c) => c.languageId === languageId && (filter === 'all' || c.difficulty === filter)),
    [challenges, languageId, filter],
  );
  const solved = useMemo(
    () => new Set(sessions.filter((s) => s.evaluation?.verdict === 'passed').map((s) => s.challengeId)),
    [sessions],
  );
  const best = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of sessions) map.set(s.challengeId, Math.max(map.get(s.challengeId) ?? 0, s.metrics.wpm));
    return map;
  }, [sessions]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey && e.code === 'KeyA') {
        e.preventDefault();
        onRandom(filter);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [filter, onRandom]);

  return (
    <main className="screen screen--list">
      <div className="toolbar">
        {languages.length > 1 && (
          <div className="segmented" role="group" aria-label="Linguagem">
            {languages.map((l) => (
              <button key={l.id} type="button" aria-pressed={languageId === l.id} onClick={() => onLanguage(l.id)}>
                {l.name}
              </button>
            ))}
          </div>
        )}
        <div className="segmented" role="group" aria-label="Filtrar por dificuldade">
          {(['all', 'easy', 'medium', 'hard'] as const).map((d) => (
            <button key={d} type="button" aria-pressed={filter === d} onClick={() => setFilter(d)}>
              {d === 'all' ? 'Todos' : DIFFICULTY_LABEL[d]}
            </button>
          ))}
        </div>
        <button type="button" className="btn btn--primary" onClick={() => onRandom(filter)} aria-keyshortcuts="Alt+A">
          🎲 Aleatório <kbd>Alt+A</kbd>
        </button>
      </div>

      <ul className="cards">
        {visible.map((c, i) => (
          <li key={c.id}>
            <button type="button" className="card" onClick={() => onStart(c.id)} autoFocus={i === 0}>
              <span className="card__head">
                <span className="card__title">{c.title}</span>
                <span className="card__badges">
                  {solved.has(c.id) && <span className="badge badge--solved">✓ Resolvido</span>}
                  <span className={`badge badge--${c.difficulty}`}>{DIFFICULTY_LABEL[c.difficulty]}</span>
                </span>
              </span>
              <span className="card__symbols" aria-label="Símbolos treinados">
                {c.symbols.slice(0, 8).map((s) => (
                  <code key={s}>{s}</code>
                ))}
              </span>
              {best.has(c.id) && <span className="card__best">Melhor: {num(best.get(c.id)!, 1)} ppm</span>}
            </button>
          </li>
        ))}
      </ul>
    </main>
  );
}
