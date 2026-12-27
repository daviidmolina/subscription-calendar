import { useSyncExternalStore } from 'react';

interface InstallEvent extends Event {
  prompt: () => Promise<void>;
}

let pending: InstallEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  pending = event as InstallEvent;
  notify();
});
window.addEventListener('appinstalled', () => {
  pending = null;
  notify();
});

/** Función para instalar la aplicación, o `null` si el navegador no la ofrece. */
export function useInstall(): (() => void) | null {
  const event = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => pending,
  );
  return event ? () => void event.prompt() : null;
}

export const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches;
export const isIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
