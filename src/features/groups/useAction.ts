import { useState } from 'react';
import { problemOf, PROBLEMS } from '@/data/groups';

/** Ejecuta una acción de red y guarda su error, si lo hay, para mostrarlo sin cerrar el panel. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async (action: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (cause) {
      const problem = problemOf(cause);
      setError(problem === 'offline' ? 'No hay conexión. Inténtalo cuando vuelva.' : problem === 'unavailable' ? 'El servicio no responde. Inténtalo más tarde.' : PROBLEMS[problem]);
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, setError, run };
}

export const inputClass = 'h-[52px] w-full min-w-0 rounded-2xl bg-fill px-4 text-[16px] outline-none focus:ring-2 focus:ring-ink/25';
