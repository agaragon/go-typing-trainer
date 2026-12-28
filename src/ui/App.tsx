import { useCallback, useEffect, useMemo, useState } from 'react';
import { CATALOG, randomChallenge } from '../data/catalog';
import { dominantSource } from '../capture/inputCapture';
import { problemChars } from '../domain/heatmap';
import { findLayout, VIRTUAL } from '../domain/layouts';
import { computeCharStats, computeMetrics } from '../domain/metrics';
import { previousComparable, suggestChallenge } from '../domain/progress';
import type { Challenge, Difficulty, InputEvent, Language, SessionRecord } from '../domain/types';
import type { ReactElement } from 'react';
import { HistoryStore, PreferencesStore, type LoadResult } from '../storage/historyStore';
import { Banner } from './components/Banner';
import { SyncPanel, syncStatusText } from './components/SyncPanel';
import type { SyncService, SyncStatus } from '../sync/syncService';
import { parseSyncInput } from '../sync/syncKey';
import type { CodeEvaluator, Evaluation } from '../evaluation/types';
import { toStored } from '../evaluation/verdict';
import type { EvaluationState } from './components/EvaluationPanel';
import { browserInstallEnvironment, useInstallPrompt, type InstallEnvironment } from './hooks/useInstallPrompt';
import { newId } from './format';
import { ChallengeList } from './screens/ChallengeList';
import { History } from './screens/History';
import { Practice } from './screens/Practice';
import { Summary } from './screens/Summary';

type Screen =
  | { name: 'list' }
  | { name: 'practice'; challengeId: string; attempt: number }
  | { name: 'summary'; sessionId: string }
  | { name: 'history' };

interface Prefs {
  physicalLayoutId: 'us-ansi' | 'abnt2';
  /** Language shown in the challenge list (and used by "random"). */
  languageId: string;
  theme: 'auto' | 'light' | 'dark';
}

const DEFAULT_PREFS: Prefs = { physicalLayoutId: 'abnt2', languageId: 'go', theme: 'auto' };

export interface AppProps {
  store?: HistoryStore;
  prefsStore?: PreferencesStore;
  catalog?: { languages: Language[]; challenges: Challenge[] };
  now?: () => number;
  wallClock?: () => number;
  random?: () => number;
  /** Optional cloud sync (enabled when VITE_CONVEX_URL is configured). */
  sync?: SyncService | null;
  /** Code evaluators by language id. A language without one is typing practice only. */
  evaluators?: Partial<Record<string, CodeEvaluator | null>>;
  /** For tests; defaults to the real browser. */
  installEnvironment?: InstallEnvironment;
}

const LOAD_MESSAGES: Partial<Record<LoadResult['status'], string>> = {
  corrupt: 'O histórico salvo estava corrompido e não pôde ser lido. Uma cópia foi guardada e um histórico novo foi iniciado.',
  partial: 'Algumas sessões do histórico estavam inválidas e foram descartadas.',
  unsupported: 'O histórico foi gravado por uma versão mais nova do app; ele não será alterado. Novas sessões não serão salvas.',
  unavailable: 'O armazenamento do navegador está indisponível; o histórico não será salvo.',
};

export function App({
  store: storeProp,
  prefsStore: prefsProp,
  catalog = CATALOG,
  now,
  wallClock = Date.now,
  random = Math.random,
  sync = null,
  evaluators = {},
  installEnvironment,
}: AppProps) {
  const [installEnv] = useState(() => installEnvironment ?? browserInstallEnvironment());
  const installOption = useInstallPrompt(installEnv);
  const store = useMemo(() => storeProp ?? new HistoryStore(), [storeProp]);
  const prefsStore = useMemo(() => prefsProp ?? new PreferencesStore(), [prefsProp]);
  const [initial] = useState(() => store.load());
  const [sessions, setSessions] = useState<SessionRecord[]>(initial.sessions);
  const [notice, setNotice] = useState<{ kind: 'info' | 'error'; text: string } | null>(() => {
    const text = LOAD_MESSAGES[initial.status];
    return text ? { kind: initial.status === 'partial' ? 'info' : 'error', text } : null;
  });
  const [prefs, setPrefs] = useState<Prefs>(() => prefsStore.get(DEFAULT_PREFS));
  const [screen, setScreen] = useState<Screen>({ name: 'list' });
  const [syncStatus, setSyncStatus] = useState<SyncStatus | null>(() => sync?.status ?? null);
  const [syncKey, setSyncKey] = useState(() => sync?.key ?? '');
  /** Results computed in this tab (full detail); the history keeps a compact copy. */
  const [liveEvaluations, setLiveEvaluations] = useState<Record<string, Evaluation | 'pending'>>({});

  const runSync = useCallback(() => {
    if (!sync) return;
    void sync.sync().then(setSessions);
  }, [sync]);

  useEffect(() => {
    if (!sync) return;
    // Opening a pairing link (#sync=<key>) joins that history, then the key leaves the URL.
    const key = parseSyncInput(window.location.hash);
    if (key) {
      sync.setKey(key);
      setSyncKey(sync.key);
      history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    const unsubscribe = sync.subscribe(setSyncStatus);
    runSync();
    window.addEventListener('online', runSync);
    return () => {
      unsubscribe();
      window.removeEventListener('online', runSync);
    };
  }, [sync, runSync]);

  useEffect(() => {
    prefsStore.set(prefs);
    if (prefs.theme === 'auto') delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = prefs.theme;
  }, [prefs, prefsStore]);

  // Each screen starts at the top (autoFocus may have scrolled to a button).
  useEffect(() => {
    if (typeof window.scrollTo === 'function') window.scrollTo(0, 0);
  }, [screen]);

  const { challenges, languages } = catalog;
  const byId = useMemo(() => new Map(challenges.map((c) => [c.id, c])), [challenges]);

  // Start downloading the evaluator while the user types, not when they finish.
  const practicing = screen.name === 'practice' ? byId.get(screen.challengeId) : undefined;
  useEffect(() => {
    if (practicing?.evaluation) evaluators[practicing.languageId]?.warmUp();
  }, [practicing, evaluators]);
  const language = (id: string) => languages.find((l) => l.id === id) ?? languages[0]!;
  const currentLanguageId = language(prefs.languageId).id;

  const start = useCallback(
    (challengeId: string) => setScreen((s) => ({ name: 'practice', challengeId, attempt: (s.name === 'practice' ? s.attempt : 0) + 1 })),
    [],
  );

  const startRandom = useCallback(
    (difficulty: Difficulty | 'all') => {
      const pool = challenges.filter((c) => c.languageId === currentLanguageId && (difficulty === 'all' || c.difficulty === difficulty));
      const c = randomChallenge(pool, random);
      if (c) start(c.id);
    },
    [challenges, currentLanguageId, random, start],
  );

  // App shortcuts from the manifest (long-press on the installed icon).
  useEffect(() => {
    const target = window.location.hash;
    if (target !== '#random' && target !== '#history') return;
    history.replaceState(null, '', window.location.pathname + window.location.search);
    if (target === '#random') startRandom('all');
    else setScreen({ name: 'history' });
    // Runs once, on launch.
  }, []);

  /** Persists and adopts the stored list; on failure keeps the change in memory only. */
  const persist = (save: () => SessionRecord[], inMemory: (prev: SessionRecord[]) => SessionRecord[]) => {
    try {
      setSessions(save());
    } catch {
      setSessions(inMemory);
      setNotice({ kind: 'error', text: 'Não foi possível salvar o histórico no navegador.' });
    }
  };

  const evaluate = (session: SessionRecord, challenge: Challenge) => {
    const evaluator = evaluators[challenge.languageId];
    if (!evaluator || !challenge.evaluation || session.code === undefined) return;
    setLiveEvaluations((prev) => ({ ...prev, [session.id]: 'pending' }));
    void evaluator.evaluate(session.code, challenge.evaluation).then((result) => {
      setLiveEvaluations((prev) => ({ ...prev, [session.id]: result }));
      const evaluation = toStored(result);
      if (!evaluation) return;
      persist(
        () => store.update(session.id, { evaluation }),
        (prev) => prev.map((s) => (s.id === session.id ? { ...s, evaluation } : s)),
      );
      sync?.enqueue(session.id);
      runSync();
    });
  };

  const finish = (challenge: Challenge, events: readonly InputEvent[], code: string) => {
    const metrics = computeMetrics(events);
    const inputSource = dominantSource(events);
    const endedAt = wallClock();
    const record: SessionRecord = {
      id: newId(),
      languageId: challenge.languageId,
      challengeId: challenge.id,
      startedAt: endedAt - metrics.elapsedMs,
      endedAt,
      inputSource,
      layoutId: inputSource === 'virtual' ? VIRTUAL.id : prefs.physicalLayoutId,
      metrics,
      charStats: computeCharStats(events),
      code,
    };
    persist(() => store.add(record), (prev) => [...prev, record]);
    sync?.enqueue(record.id);
    runSync();
    evaluate(record, challenge);
    setScreen({ name: 'summary', sessionId: record.id });
  };

  const exportHistory = () => {
    const blob = new Blob([store.exportJson()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `go-typing-history-${new Date(wallClock()).toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const clearHistory = async () => {
    const where = sync ? ' em todos os aparelhos sincronizados' : '';
    if (!window.confirm(`Apagar todo o histórico${where}? Esta ação não pode ser desfeita.`)) return;
    if (sync) {
      try {
        await sync.clearRemote();
      } catch {
        setNotice({ kind: 'error', text: 'Não foi possível apagar a cópia sincronizada. Nada foi apagado.' });
        return;
      }
    }
    store.clear();
    setSessions([]);
  };

  let content: ReactElement;
  if (screen.name === 'practice' && byId.has(screen.challengeId)) {
    const challenge = byId.get(screen.challengeId)!;
    content = (
      <Practice
        key={`${challenge.id}-${screen.attempt}`}
        challenge={challenge}
        language={language(challenge.languageId)}
        notice={challenge.evaluation ? evaluators[challenge.languageId]?.notice : undefined}
        onFinish={(events, code) => finish(challenge, events, code)}
        onBack={() => setScreen({ name: 'list' })}
        now={now}
      />
    );
  } else if (screen.name === 'summary' && sessions.some((s) => s.id === screen.sessionId)) {
    const session = sessions.find((s) => s.id === screen.sessionId)!;
    const challenge = byId.get(session.challengeId)!;
    const problems = problemChars(session.charStats);
    const live = liveEvaluations[session.id];
    const evaluationState: EvaluationState =
      live === 'pending'
        ? { kind: 'pending' }
        : live
          ? { kind: 'live', evaluation: live }
          : session.evaluation
            ? { kind: 'stored', evaluation: session.evaluation }
            : { kind: 'none' };
    content = (
      <Summary
        evaluation={evaluationState}
        onRetryEvaluation={() => evaluate(session, challenge)}
        session={session}
        challenge={challenge}
        previous={previousComparable(sessions, session)}
        layout={session.inputSource === 'virtual' ? VIRTUAL : findLayout(prefs.physicalLayoutId)}
        problems={problems}
        suggestion={suggestChallenge(
          challenges.filter((c) => c.languageId === challenge.languageId),
          problems,
          challenge.id,
        )}
        onRepeat={() => start(challenge.id)}
        onList={() => setScreen({ name: 'list' })}
        onStart={start}
        onChangeSource={(inputSource) => {
          persist(
            () => store.update(session.id, { inputSource }),
            (prev) => prev.map((s) => (s.id === session.id ? { ...s, inputSource } : s)),
          );
          sync?.enqueue(session.id);
          runSync();
        }}
      />
    );
  } else if (screen.name === 'history') {
    content = (
      <History
        sessions={sessions}
        challenges={challenges}
        languages={languages}
        defaultLayoutId={prefs.physicalLayoutId}
        onExport={exportHistory}
        onClear={() => void clearHistory()}
        syncPanel={
          sync && syncStatus ? (
            <SyncPanel
              syncKey={syncKey}
              status={syncStatus}
              baseUrl={window.location.href}
              onSyncNow={runSync}
              onUseKey={(key) => {
                sync.setKey(key);
                setSyncKey(sync.key);
                runSync();
              }}
            />
          ) : null
        }
      />
    );
  } else {
    content = (
      <ChallengeList
        challenges={challenges}
        languages={languages}
        languageId={currentLanguageId}
        onLanguage={(languageId) => setPrefs({ ...prefs, languageId })}
        sessions={sessions}
        onStart={start}
        onRandom={startRandom}
      />
    );
  }

  return (
    <div className={`app app--${screen.name}`}>
      <header className="app-header">
        <h1>
          <button type="button" className="brand" onClick={() => setScreen({ name: 'list' })}>
            <span aria-hidden="true">⌨</span> Go Typing
          </button>
        </h1>
        <nav aria-label="Principal">
          <button type="button" className="btn btn--ghost" aria-current={screen.name === 'list' ? 'page' : undefined} onClick={() => setScreen({ name: 'list' })}>
            Desafios
          </button>
          <button type="button" className="btn btn--ghost" aria-current={screen.name === 'history' ? 'page' : undefined} onClick={() => setScreen({ name: 'history' })}>
            Histórico
          </button>
          {syncStatus && (
            <span className={`sync-badge${syncStatus.state === 'error' ? ' sync-badge--error' : ''}`} title={syncStatusText(syncStatus)}>
              <span aria-hidden="true">{syncStatus.state === 'error' ? '⚠' : syncStatus.state === 'syncing' ? '⟳' : '☁'}</span>
              <span className="sr-only">{syncStatusText(syncStatus)}</span>
            </span>
          )}
          {installOption.kind !== 'none' && (
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() =>
                installOption.kind === 'prompt'
                  ? void installOption.install()
                  : setNotice({
                      kind: 'info',
                      text: 'Para instalar no iPhone ou iPad: no Safari, toque em Compartilhar (□↑) e depois em "Adicionar à Tela de Início".',
                    })
              }
            >
              <span aria-hidden="true">⤓</span> Instalar
            </button>
          )}
          <label className="select">
            <span className="sr-only">Layout do teclado físico</span>
            <select
              value={prefs.physicalLayoutId}
              onChange={(e) => setPrefs({ ...prefs, physicalLayoutId: e.target.value as Prefs['physicalLayoutId'] })}
            >
              <option value="abnt2">ABNT2</option>
              <option value="us-ansi">US</option>
            </select>
          </label>
          <button
            type="button"
            className="btn btn--ghost"
            aria-label={`Tema: ${prefs.theme}`}
            onClick={() => setPrefs({ ...prefs, theme: prefs.theme === 'auto' ? 'dark' : prefs.theme === 'dark' ? 'light' : 'auto' })}
          >
            {prefs.theme === 'dark' ? '🌙' : prefs.theme === 'light' ? '☀️' : '🌓'}
          </button>
        </nav>
      </header>
      {notice && (
        <Banner kind={notice.kind} onClose={() => setNotice(null)}>
          {notice.text}
        </Banner>
      )}
      {content}
    </div>
  );
}
