import { createBackup } from '@/domain/backup';
import { toIso, today } from '@/domain/date';
import type { Subscription } from '@/domain/types';
import { isEmbedded } from '@/ui/hooks';

interface EmbeddedDownloads {
  save: (file: { filename: string; data: string }) => Promise<unknown>;
}
declare global {
  interface Window {
    claude?: { use?: (name: 'downloads') => Promise<EmbeddedDownloads | null> };
  }
}

/** Guarda la copia en el dispositivo. Devuelve `false` si la persona cancela o el entorno no lo permite. */
export async function exportBackup(subscriptions: Subscription[]): Promise<boolean> {
  const text = JSON.stringify(createBackup(subscriptions), null, 2);
  const filename = `al-dia-${toIso(today())}.json`;

  if (isEmbedded && window.claude?.use) {
    const downloads = await window.claude.use('downloads');
    if (!downloads) return false;
    try {
      await downloads.save({ filename, data: text });
      return true;
    } catch {
      return false;
    }
  }

  // En iPhone y iPad, la hoja de compartir es la forma natural de «Guardar en Archivos».
  const file = new File([text], filename, { type: 'application/json' });
  if (window.matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (error) {
      if ((error as Error).name === 'AbortError') return false;
    }
  }
  const url = URL.createObjectURL(file);
  const link = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return true;
}
