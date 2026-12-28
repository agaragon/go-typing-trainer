import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { HistoryStore, PreferencesStore } from '../../storage/historyStore';
import { MemoryStorage } from '../../test/factories';
import { isIos, type InstallEnvironment } from './useInstallPrompt';

const desktop: InstallEnvironment = { userAgent: 'Mozilla/5.0 (X11; Linux x86_64) Chrome/140', maxTouchPoints: 0, standalone: false };
const iphone: InstallEnvironment = { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari', maxTouchPoints: 5, standalone: false };

function renderApp(env: InstallEnvironment) {
  const storage = new MemoryStorage();
  return render(
    <App store={new HistoryStore(storage)} prefsStore={new PreferencesStore(storage)} random={() => 0} installEnvironment={env} />,
  );
}

function installEvent(outcome: 'accepted' | 'dismissed') {
  const e = new Event('beforeinstallprompt', { cancelable: true }) as Event & { prompt: () => Promise<void>; userChoice: Promise<unknown> };
  e.prompt = vi.fn(() => Promise.resolve());
  e.userChoice = Promise.resolve({ outcome });
  return e;
}

describe('install', () => {
  it('detects iOS, including iPadOS reporting as a Mac', () => {
    expect(isIos(iphone)).toBe(true);
    expect(isIos({ ...desktop, userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X) Safari', maxTouchPoints: 5 })).toBe(true);
    expect(isIos({ ...desktop, userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X) Safari' })).toBe(false);
  });

  it('shows the browser install dialog when the app is installable', async () => {
    renderApp(desktop);
    expect(screen.queryByRole('button', { name: /Instalar/ })).toBeNull();

    const e = installEvent('accepted');
    act(() => {
      window.dispatchEvent(e);
    });
    expect(e.defaultPrevented).toBe(true);
    await act(async () => fireEvent.click(screen.getByRole('button', { name: /Instalar/ })));
    expect(e.prompt).toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: /Instalar/ })).toBeNull();
  });

  it('keeps nothing after a dismissed prompt or once installed', async () => {
    renderApp(desktop);
    act(() => {
      window.dispatchEvent(installEvent('dismissed'));
    });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: /Instalar/ })));
    expect(screen.queryByRole('button', { name: /Instalar/ })).toBeNull();

    act(() => {
      window.dispatchEvent(installEvent('accepted'));
    });
    act(() => {
      window.dispatchEvent(new Event('appinstalled'));
    });
    expect(screen.queryByRole('button', { name: /Instalar/ })).toBeNull();
  });

  it('explains Add to Home Screen on iOS and hides when already installed', () => {
    const { unmount } = renderApp(iphone);
    fireEvent.click(screen.getByRole('button', { name: /Instalar/ }));
    expect(screen.getByText(/Adicionar à Tela de Início/)).toBeInTheDocument();
    unmount();
    renderApp({ ...iphone, standalone: true });
    expect(screen.queryByRole('button', { name: /Instalar/ })).toBeNull();
  });
});

describe('manifest shortcuts', () => {
  it('opens a random challenge or the history from the launch URL', () => {
    window.history.replaceState(null, '', '/#random');
    const { unmount } = renderApp(desktop);
    expect(screen.getByLabelText(/Sua solução em Go/)).toBeInTheDocument();
    expect(window.location.hash).toBe('');
    unmount();

    window.history.replaceState(null, '', '/#history');
    renderApp(desktop);
    expect(screen.getByRole('button', { name: 'Histórico' })).toHaveAttribute('aria-current', 'page');
  });
});
