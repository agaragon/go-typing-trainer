import type { ReactNode } from 'react';

export function Banner({ kind, children, onClose }: { kind: 'info' | 'error'; children: ReactNode; onClose?: () => void }) {
  return (
    <div className={`banner banner--${kind}`} role={kind === 'error' ? 'alert' : 'status'}>
      <div>{children}</div>
      {onClose && (
        <button type="button" className="btn btn--ghost" onClick={onClose} aria-label="Fechar aviso">
          ×
        </button>
      )}
    </div>
  );
}
