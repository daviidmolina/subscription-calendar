import { useMemo } from 'react';
import { useApp } from '@/data/store';
import { buildWidgetSnapshot } from '@/domain/widgetSnapshot';
import { Widget, type WidgetSize } from './Widget';

/** Ventana independiente (`?widget=small|medium|large`). Se actualiza sola con los cambios de la aplicación. */
export function StandaloneWidget({ size }: { size: WidgetSize }) {
  const { subscriptions, now, settings } = useApp();
  const snapshot = useMemo(() => buildWidgetSnapshot(subscriptions, now, settings.widgetDesign), [subscriptions, now, settings.widgetDesign]);
  const ratio = size === 'small' ? 1 : size === 'medium' ? 338 / 158 : 338 / 354;
  return (
    <main className="grid min-h-dvh place-items-center p-3">
      <a href="./" target="al-dia" className="press block rounded-[28px]" style={{ width: `min(100%, calc((100dvh - 24px) * ${ratio}), ${size === 'small' ? 320 : 640}px)` }}>
        <span className="sr-only">Abrir Al día. </span>
        <Widget size={size} snapshot={snapshot} design={settings.widgetDesign} />
      </a>
    </main>
  );
}
