import { Component, type ErrorInfo, type ReactNode } from 'react';

interface State {
  error: Error | null;
}

/** Last-resort error screen: keeps the app recoverable instead of a blank page. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <main className="app">
        <div className="empty" role="alert">
          <h2>Algo deu errado</h2>
          <p className="muted">{this.state.error.message}</p>
          <button type="button" className="btn btn--primary" onClick={() => location.reload()}>
            Recarregar
          </button>
        </div>
      </main>
    );
  }
}
