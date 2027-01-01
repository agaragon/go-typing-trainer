/**
 * Registers the offline service worker in production builds only.
 *
 * The service worker also makes the page cross-origin isolated (public/sw.js),
 * which Z3 needs. On the very first visit the page loaded before the worker
 * existed, so when the worker takes control the page reloads once, unless the
 * user has already started typing (then the Z3 evaluator asks for a reload).
 */
export function registerServiceWorker(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (hadController || window.crossOriginIsolated || sessionStorage.getItem('coi-reloaded')) return;
      const typing = [...document.querySelectorAll('textarea')].some((t) => t.value !== '');
      if (typing) return;
      sessionStorage.setItem('coi-reloaded', '1');
      window.location.reload();
    });
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {
      /* offline support is optional */
    });
  });
}
