import { useState } from 'react';
import type { SyncStatus } from '../../sync/syncService';
import { parseSyncInput, syncLink } from '../../sync/syncKey';

interface Props {
  syncKey: string;
  status: SyncStatus;
  baseUrl: string;
  onSyncNow: () => void;
  onUseKey: (key: string) => void;
}

export function syncStatusText(s: SyncStatus): string {
  const pending = s.pending > 0 ? ` · ${s.pending} pendente${s.pending > 1 ? 's' : ''}` : '';
  switch (s.state) {
    case 'syncing':
      return `Sincronizando…${pending}`;
    case 'synced':
      return `Sincronizado às ${new Date(s.lastSyncedAt).toLocaleTimeString('pt-BR', { timeStyle: 'short' })}${pending}`;
    case 'error':
      return `Não sincronizado (${s.message})${pending}`;
    default:
      return `Aguardando sincronização${pending}`;
  }
}

/**
 * Pairing UI. Opening the sync link on another device makes it share this
 * history; the code can also be pasted by hand.
 */
export function SyncPanel({ syncKey, status, baseUrl, onSyncNow, onUseKey }: Props) {
  const [input, setInput] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const link = syncLink(baseUrl, syncKey);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setMessage('Link copiado.');
    } catch {
      setMessage('Não foi possível copiar; selecione o link manualmente.');
    }
  };

  const useKey = () => {
    const key = parseSyncInput(input);
    if (!key) {
      setMessage('Código ou link inválido.');
      return;
    }
    onUseKey(key);
    setInput('');
    setMessage('Aparelho conectado. Seu histórico local foi enviado para esse código.');
  };

  return (
    <section className="panel sync" aria-labelledby="sync-title">
      <h3 id="sync-title">Sincronização entre aparelhos</h3>
      <p className={`sync__status sync__status--${status.state}`} role="status">
        {syncStatusText(status)}{' '}
        <button type="button" className="btn btn--small" onClick={onSyncNow} disabled={status.state === 'syncing'}>
          Sincronizar agora
        </button>
      </p>
      <p className="muted small">
        Abra este link nos outros aparelhos para compartilhar o histórico. Quem tiver o link vê e grava neste histórico:
        trate-o como uma senha.
      </p>
      <div className="sync__row">
        <input className="input" readOnly value={link} aria-label="Link de sincronização" onFocus={(e) => e.currentTarget.select()} />
        <button type="button" className="btn" onClick={copy}>
          Copiar
        </button>
      </div>
      <div className="sync__row">
        <input
          className="input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Colar código ou link de outro aparelho"
          aria-label="Código de outro aparelho"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
        />
        <button type="button" className="btn" onClick={useKey} disabled={!input.trim()}>
          Conectar
        </button>
      </div>
      {message && <p className="small">{message}</p>}
    </section>
  );
}
