import { useEffect, useLayoutEffect, useState, useSyncExternalStore } from 'react';
import { useApp } from '@/data/store';

export function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (notify) => {
      const media = window.matchMedia(query);
      media.addEventListener('change', notify);
      return () => media.removeEventListener('change', notify);
    },
    () => window.matchMedia(query).matches,
  );
}

const readMode = () => (document.documentElement.dataset.mode === 'dark' ? 'dark' : 'light');

/** Modo de color aplicado ahora mismo. */
export function useMode(): 'light' | 'dark' {
  return useSyncExternalStore((notify) => {
    const observer = new MutationObserver(notify);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-mode'] });
    return () => observer.disconnect();
  }, readMode);
}

/** Si el dispositivo pide «Reducir movimiento». */
export const useSystemCalm = () => useMedia('(prefers-reduced-motion: reduce)');

/** Si hay que evitar el movimiento, según los ajustes de la aplicación o los del dispositivo. */
export function useCalm(): boolean {
  const motion = useApp((s) => s.settings.motion);
  const system = useSystemCalm();
  return motion === 'auto' ? system : motion === 'reduced';
}

/** Traslada la preferencia de movimiento a la hoja de estilos. */
export function useMotionSync(): void {
  const calm = useCalm();
  useLayoutEffect(() => {
    document.documentElement.toggleAttribute('data-calm', calm);
  }, [calm]);
}

/** Aplica el tema elegido, o el del dispositivo, con un fundido cuando el navegador lo admite. */
export function useThemeSync(): void {
  const ready = useApp((s) => s.ready);
  const theme = useApp((s) => s.settings.theme);
  const systemDark = useMedia('(prefers-color-scheme: dark)');
  useEffect(() => {
    if (!ready) return;
    const mode = theme === 'auto' ? (systemDark ? 'dark' : 'light') : theme;
    try {
      localStorage.setItem('al-dia:theme', theme);
    } catch {
      /* Sin almacenamiento, el tema se resuelve igualmente en cada visita. */
    }
    const apply = () => {
      document.documentElement.dataset.mode = mode;
      const color = mode === 'dark' ? '#121110' : '#efedea';
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color);
    };
    const calm = document.documentElement.hasAttribute('data-calm');
    if (readMode() === mode || calm || !document.startViewTransition) apply();
    else document.startViewTransition(apply);
  }, [ready, theme, systemDark]);
}

/** Mantiene «hoy» correcto si la aplicación queda abierta y cambia el día. */
export function useTodaySync(): void {
  const refresh = useApp((s) => s.refreshToday);
  useEffect(() => {
    const check = () => document.visibilityState === 'visible' && refresh();
    const timer = window.setInterval(check, 30_000);
    document.addEventListener('visibilitychange', check);
    window.addEventListener('focus', check);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('focus', check);
    };
  }, [refresh]);
}

/** Alto ocupado por el teclado en pantalla, para que los paneles queden siempre por encima. */
export function useKeyboardInset(): number {
  const [inset, setInset] = useState(0);
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const update = () => {
      const hidden = window.innerHeight - viewport.height - viewport.offsetTop;
      setInset(viewport.scale === 1 && hidden > 80 ? hidden : 0);
    };
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    return () => {
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
    };
  }, []);
  return inset;
}

export type Route = 'calendario' | 'estadisticas' | 'widgets';
const readRoute = (): Route => {
  const hash = window.location.hash.slice(1);
  return hash === 'estadisticas' || hash === 'widgets' ? hash : 'calendario';
};
export function useRoute(): Route {
  return useSyncExternalStore((notify) => {
    window.addEventListener('hashchange', notify);
    return () => window.removeEventListener('hashchange', notify);
  }, readRoute);
}
export const goTo = (route: Route) => {
  window.location.hash = route;
};

/** La vista previa incrustada no puede abrir ventanas, instalarse ni descargar archivos por sí sola. */
export const isEmbedded = (() => {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
})();
