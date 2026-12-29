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
      const root = document.documentElement;
      // Los colores cambian de golpe: con transiciones, el texto se confunde un instante con el fondo.
      root.toggleAttribute('data-switching', true);
      root.dataset.mode = mode;
      requestAnimationFrame(() => requestAnimationFrame(() => root.removeAttribute('data-switching')));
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

interface VisibleArea {
  top: number;
  height: number;
}

/**
 * Zona de la pantalla que deja libre el teclado, o `null` si no hay teclado. Safari, además de reducirla,
 * puede desplazarla para enseñar el campo activo, así que hay que seguir también su posición.
 */
export function useKeyboardArea(): VisibleArea | null {
  const [area, setArea] = useState<VisibleArea | null>(null);
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const update = () => {
      // El desplazamiento no cuenta para saber si hay teclado: solo el alto que falta.
      const open = viewport.scale === 1 && window.innerHeight - viewport.height > 80;
      const next = open ? { top: Math.round(viewport.offsetTop), height: Math.round(viewport.height) } : null;
      setArea((current) => (current?.top === next?.top && current?.height === next?.height ? current : next));
    };
    update();
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    return () => {
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
    };
  }, []);
  return area;
}

const isIosTouch = typeof CSS !== 'undefined' && CSS.supports('-webkit-touch-callout', 'none');

/**
 * Al enfocar un campo, iOS desplaza la página entera para dejarlo a la vista y se lleva el panel con ella.
 * Durante ese instante se le hace creer que el campo está arriba del todo; después se desplaza solo el contenido.
 */
export function keepPanelStill(field: HTMLElement, scroller: HTMLElement): void {
  const reveal = () => {
    const box = field.getBoundingClientRect();
    const view = scroller.getBoundingClientRect();
    // El teclado propio va por encima del contenido y tapa su parte baja.
    const bottom = scroller.parentElement?.querySelector('[data-amount-pad]')?.getBoundingClientRect().top ?? view.bottom;
    if (box.bottom > bottom - 12) scroller.scrollTop += box.bottom - bottom + 12;
    else if (box.top < view.top) scroller.scrollTop -= view.top - box.top + 12;
  };
  // Un campo de solo lectura no saca el teclado, así que la página no se mueve.
  if (isIosTouch && !(field as HTMLInputElement).readOnly) {
    field.style.transform = 'translateY(-2000px)';
    requestAnimationFrame(() => (field.style.transform = ''));
  }
  // El alto del panel cambia cuando termina de salir el teclado. El propio no lo cambia: basta con que ya esté puesto.
  window.setTimeout(() => document.activeElement === field && reveal(), (field as HTMLInputElement).readOnly ? 0 : 400);
}

/** Con pantalla táctil, enfocar un campo saca el teclado y tapa medio panel: se espera a que la persona lo toque. */
export const canAutoFocus = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches;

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
