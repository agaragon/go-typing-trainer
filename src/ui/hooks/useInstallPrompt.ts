import { useCallback, useEffect, useState } from 'react';

/** Chrome/Edge/Android event (not in the TS DOM lib). */
export interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export type InstallOption =
  /** The browser offers an install dialog (Chromium). */
  | { kind: 'prompt'; install: () => Promise<void> }
  /** iOS/iPadOS Safari: no API, only Share ▸ Add to Home Screen. */
  | { kind: 'ios' }
  /** Already installed, or the browser cannot install. */
  | { kind: 'none' };

export interface InstallEnvironment {
  userAgent: string;
  maxTouchPoints: number;
  /** Running as an installed app. */
  standalone: boolean;
}

export function browserInstallEnvironment(): InstallEnvironment {
  return {
    userAgent: navigator.userAgent,
    maxTouchPoints: navigator.maxTouchPoints ?? 0,
    standalone:
      window.matchMedia?.('(display-mode: standalone)').matches === true ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true,
  };
}

/** iPhone/iPad (iPadOS reports itself as a Mac with touch). */
export function isIos(env: InstallEnvironment): boolean {
  return /iPhone|iPad|iPod/.test(env.userAgent) || (/Macintosh/.test(env.userAgent) && env.maxTouchPoints > 1);
}

/**
 * What the "Instalar app" button should do. Chromium fires
 * `beforeinstallprompt` when the app is installable; Safari on iOS never does,
 * so there we show instructions instead.
 */
export function useInstallPrompt(env: InstallEnvironment = browserInstallEnvironment()): InstallOption {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(env.standalone);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault(); // keep the event to show our own button
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferred(null);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const install = useCallback(async () => {
    if (!deferred) return;
    await deferred.prompt();
    const { outcome } = await deferred.userChoice;
    setDeferred(null); // the event can be used only once
    if (outcome === 'accepted') setInstalled(true);
  }, [deferred]);

  if (installed) return { kind: 'none' };
  if (deferred) return { kind: 'prompt', install };
  if (isIos(env)) return { kind: 'ios' };
  return { kind: 'none' };
}
