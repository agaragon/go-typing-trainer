import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App';
import { ErrorBoundary } from './ui/components/ErrorBoundary';
import './ui/styles.css';
import { registerServiceWorker } from './sw-register';
import { HistoryStore } from './storage/historyStore';
import { SyncService } from './sync/syncService';
import { convexRemote } from './sync/remote';
import { browserEvaluator } from './evaluation/workerEvaluator';
import { PlaygroundEvaluator } from './evaluation/rustPlayground';
import { browserTlaEvaluator } from './evaluation/tla/tlaEvaluator';
import { browserZ3Evaluator } from './evaluation/z3/z3Evaluator';

// Cloud sync is optional: without VITE_CONVEX_URL the app is fully local.
const store = new HistoryStore();
const convexUrl = import.meta.env.VITE_CONVEX_URL as string | undefined;
const sync = convexUrl ? new SyncService(store, convexRemote(convexUrl), safeStorage()) : null;

// Go and TLA+ are evaluated in Web Workers (public/wasm/, public/tla/), loaded on first use;
// Rust by the Rust Playground.
const evaluators = { go: browserEvaluator(), rust: new PlaygroundEvaluator(), tla: browserTlaEvaluator(), z3: browserZ3Evaluator() };

function safeStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App store={store} sync={sync} evaluators={evaluators} />
    </ErrorBoundary>
  </StrictMode>,
);

registerServiceWorker();
