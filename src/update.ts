import { saved, useApp } from '@/data/store';
import { usePanels } from '@/ui/panels';

/** Cada cuánto se busca una versión nueva al volver a la aplicación. */
const CHECK_EVERY = 60 * 60_000;
/** Recién abierta, cambiar de versión apenas se nota. */
const JUST_OPENED = 2_000;

/**
 * Registra el service worker y estrena las versiones nuevas sin molestar. Instalada en el móvil, la aplicación rara vez
 * se cierra del todo, así que por sí sola podría pasar semanas con la versión antigua. El relevo se hace al abrirla o
 * cuando queda en segundo plano, nunca con un panel abierto ni con un «Deshacer» a la vista.
 */
export function keepUpdated(): void {
  if (!import.meta.env.PROD || import.meta.env.MODE === 'artifact' || !('serviceWorker' in navigator)) return;
  const { serviceWorker } = navigator;
  // En la primera visita no hay versión anterior que sustituir.
  let hadVersion = serviceWorker.controller !== null;
  let replaced = false;
  let registration: ServiceWorkerRegistration | undefined;
  let shownAt = Date.now();
  let checkedAt = Date.now();

  const isQuiet = () =>
    usePanels.getState().panels.length === 0 &&
    !useApp.getState().toast &&
    (document.visibilityState === 'hidden' || Date.now() - shownAt < JUST_OPENED);

  const renew = async () => {
    if (!hadVersion || !(replaced || registration?.waiting) || !isQuiet()) return;
    await saved();
    if (replaced) window.location.reload();
    else registration?.waiting?.postMessage({ type: 'SKIP_WAITING' });
  };

  serviceWorker.addEventListener('controllerchange', () => {
    replaced = hadVersion;
    hadVersion = true;
    void renew();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      shownAt = Date.now();
      if (shownAt - checkedAt > CHECK_EVERY) {
        checkedAt = shownAt;
        registration?.update().catch(() => {});
      }
    }
    void renew();
  });

  const register = async () => {
    try {
      registration = await serviceWorker.register('./sw.js', { scope: './' });
    } catch {
      return; // Sin service worker la aplicación funciona igual, pero solo con conexión.
    }
    registration.addEventListener('updatefound', () => {
      const next = registration?.installing;
      next?.addEventListener('statechange', () => next.state === 'installed' && void renew());
    });
    void renew();
  };
  if (document.readyState === 'complete') void register();
  else window.addEventListener('load', () => void register());
}
