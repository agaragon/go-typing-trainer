import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { HistoryStore, PreferencesStore } from '../storage/historyStore';
import { SYNC_STATE_KEY, SyncService } from '../sync/syncService';
import { toRemote } from '../sync/merge';
import { MemoryStorage, sessionFrom, typeScript } from '../test/factories';
import { FakeRemote } from '../test/fakeRemote';
import { typeInto } from '../test/simulate';

const KEY_A = 'a'.repeat(26);
const KEY_B = 'b'.repeat(26);

function setup(remote = new FakeRemote()) {
  const storage = new MemoryStorage();
  storage.setItem(SYNC_STATE_KEY, JSON.stringify({ key: KEY_A, outbox: [] }));
  const store = new HistoryStore(storage);
  const sync = new SyncService(store, remote, storage, () => 1_700_000_000_000);
  let clock = 0;
  render(<App store={store} prefsStore={new PreferencesStore(storage)} sync={sync} now={() => (clock += 200)} />);
  return { remote, store, sync };
}

afterEach(() => history.replaceState(null, '', '/'));

describe('App with cloud sync', () => {
  it('pulls the remote history on start', async () => {
    const remote = new FakeRemote();
    await remote.upsert(KEY_A, toRemote(sessionFrom(typeScript(['abc']), { id: 'from-phone' })));
    const { store } = setup(remote);
    await waitFor(() => expect(store.load().sessions.map((s) => s.id)).toEqual(['from-phone']));
    fireEvent.click(screen.getByRole('button', { name: 'Histórico' }));
    expect(screen.getByRole('heading', { name: /Mapa acumulado \(1 sessões\)/ })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(/Sincronizado às/);
  });

  it('uploads a finished session', async () => {
    const { remote } = setup();
    fireEvent.click(screen.getByRole('button', { name: /FizzBuzz/ }));
    const input = screen.getByLabelText(/Sua solução em Go/) as HTMLTextAreaElement;
    act(() => typeInto(input, 'func'));
    fireEvent.keyDown(input, { key: 'Enter', ctrlKey: true });
    await waitFor(() => expect(remote.data.get(KEY_A)?.size).toBe(1));
  });

  it('joins the history from a #sync= link and removes the key from the URL', async () => {
    history.replaceState(null, '', `/#sync=${KEY_B}`);
    const { sync } = setup();
    expect(sync.key).toBe(KEY_B);
    expect(window.location.hash).toBe('');
    fireEvent.click(screen.getByRole('button', { name: 'Histórico' }));
    expect(screen.getByLabelText('Link de sincronização')).toHaveValue(`${window.location.origin}/#sync=${KEY_B}`);
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(/Sincronizado/));
  });

  it('connects to another device with a pasted code', async () => {
    const { sync } = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Histórico' }));
    const field = screen.getByLabelText('Código de outro aparelho');
    fireEvent.change(field, { target: { value: 'nope' } });
    fireEvent.click(screen.getByRole('button', { name: 'Conectar' }));
    expect(screen.getByText('Código ou link inválido.')).toBeInTheDocument();
    fireEvent.change(field, { target: { value: KEY_B } });
    fireEvent.click(screen.getByRole('button', { name: 'Conectar' }));
    expect(sync.key).toBe(KEY_B);
    expect(screen.getByText(/Aparelho conectado/)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(/Sincronizado/));
  });

  it('copies the link and syncs on demand', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    const { remote } = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Histórico' }));
    fireEvent.click(screen.getByRole('button', { name: 'Copiar' }));
    await waitFor(() => expect(screen.getByText('Link copiado.')).toBeInTheDocument());
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining(`#sync=${KEY_A}`));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Sincronizar agora' })).toBeEnabled());
    const before = remote.calls.length;
    fireEvent.click(screen.getByRole('button', { name: 'Sincronizar agora' }));
    await waitFor(() => expect(remote.calls.length).toBeGreaterThan(before));
  });

  it('shows sync errors and refuses to clear when the server copy cannot be deleted', async () => {
    const remote = new FakeRemote();
    await remote.upsert(KEY_A, toRemote(sessionFrom(typeScript(['abc']), { id: 's' })));
    const { store } = setup(remote);
    await waitFor(() => expect(store.load().sessions).toHaveLength(1));
    remote.failing = true;
    fireEvent.click(screen.getByRole('button', { name: 'Histórico' }));
    fireEvent.click(screen.getByRole('button', { name: 'Sincronizar agora' }));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(/Não sincronizado \(network down\)/));

    vi.spyOn(window, 'confirm').mockReturnValue(true);
    fireEvent.click(screen.getByRole('button', { name: 'Apagar histórico' }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/Nada foi apagado/));
    expect(store.load().sessions).toHaveLength(1);

    remote.failing = false;
    fireEvent.click(screen.getByRole('button', { name: 'Apagar histórico' }));
    await waitFor(() => expect(store.load().status).toBe('empty'));
    expect(remote.data.has(KEY_A)).toBe(false);
  });
});
