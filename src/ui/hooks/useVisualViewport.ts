import { useEffect } from 'react';

/**
 * Exposes the visual viewport height as the CSS variable --app-height.
 * iOS Safari does not resize the layout viewport when the on-screen keyboard
 * opens; the visual viewport does shrink, so sizing the practice screen with it
 * keeps the prompt and the textarea above the keyboard.
 */
export function useVisualViewportHeight(): void {
  useEffect(() => {
    const vv = window.visualViewport;
    const root = document.documentElement;
    const update = () => {
      const h = vv ? vv.height : window.innerHeight;
      root.style.setProperty('--app-height', `${h}px`);
      // Media queries see the layout viewport, which iOS does not shrink when the
      // keyboard opens, so the compact mode is toggled from here.
      root.toggleAttribute('data-compact', h < 520);
    };
    update();
    vv?.addEventListener('resize', update);
    window.addEventListener('resize', update);
    return () => {
      vv?.removeEventListener('resize', update);
      window.removeEventListener('resize', update);
      root.style.removeProperty('--app-height');
      root.removeAttribute('data-compact');
    };
  }, []);
}

export function useIsTouch(): boolean {
  return typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)').matches ?? false);
}
