import { ExternalLink } from 'lucide-react';
import { useMemo } from 'react';
import { useApp } from '@/data/store';
import { monthIndexOf } from '@/domain/date';
import type { WidgetDesign } from '@/domain/types';
import { buildWidgetSnapshot } from '@/domain/widgetSnapshot';
import { isIos } from '@/features/settings/install';
import { Segmented } from '@/ui/controls';
import { goTo, isEmbedded, useMedia } from '@/ui/hooks';
import { motion } from '@/ui/motion';
import { Widget, type WidgetSize } from './Widget';

const SIZES: { size: WidgetSize; name: string; grid: string; width: string; popup: string }[] = [
  { size: 'small', name: 'Pequeño', grid: '2 × 2', width: 'max-w-[170px]', popup: 'width=230,height=230' },
  { size: 'medium', name: 'Mediano', grid: '4 × 2', width: 'max-w-[364px]', popup: 'width=420,height=230' },
  { size: 'large', name: 'Grande', grid: '4 × 4', width: 'max-w-[364px]', popup: 'width=420,height=440' },
];

export function WidgetsScreen() {
  const { subscriptions, now, settings, changeSettings, setMonth } = useApp();
  const design = settings.widgetDesign;
  const snapshot = useMemo(() => buildWidgetSnapshot(subscriptions, now, design), [subscriptions, now, design]);
  // En el móvil no hay ventanas sueltas: el widget taparía la aplicación entera, sin botón para volver.
  const hasWindows = useMedia('(hover: hover) and (pointer: fine)') && !isIos() && !isEmbedded;
  const openApp = () => {
    setMonth(monthIndexOf(now));
    goTo('calendario');
  };
  return (
    <div className="mx-auto max-w-[620px]">
      <div className="px-1">
        <h1 className="text-[30px] font-semibold tracking-[-0.04em]">Widgets</h1>
        <p className="mt-1 max-w-[46ch] text-[16px] leading-relaxed text-ink-2">
          {hasWindows
            ? 'Con tus datos reales. Pulsa cualquiera para abrir el calendario, o sácalo a su propia ventana.'
            : 'Vista previa con tus datos. De momento no se pueden poner en la pantalla de inicio del móvil.'}
        </p>
      </div>
      <div className="mt-5">
        <Segmented<WidgetDesign>
          label="Diseño de los widgets"
          value={design}
          onChange={(widgetDesign) => changeSettings({ widgetDesign })}
          options={[
            { value: 'papel', label: 'Papel' },
            { value: 'tinta', label: 'Tinta' },
            { value: 'rojo', label: 'Rojo' },
          ]}
        />
      </div>
      <div className="mt-8 flex flex-col items-center gap-9">
        {SIZES.map(({ size, name, grid, width, popup }, i) => (
          <motion.section
            key={size}
            aria-label={`Widget ${name.toLowerCase()}`}
            className={`w-full ${width}`}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.06, duration: 0.42, ease: [0.22, 0.8, 0.24, 1] }}
          >
            <button type="button" onClick={openApp} className="press block w-full rounded-[28px]">
              <span className="sr-only">Abrir la aplicación. </span>
              <Widget size={size} snapshot={snapshot} design={design} />
            </button>
            <div className="flex min-h-11 items-center justify-center gap-2 pt-1.5 text-[14px]">
              <span className="font-medium">{name}</span>
              <span className="text-ink-2">{grid}</span>
              {hasWindows && (
                <a
                  href={`./?widget=${size}`}
                  target="_blank"
                  rel="noopener"
                  aria-label={`Abrir el widget ${name.toLowerCase()} en su propia ventana`}
                  title="Abrir en su propia ventana"
                  className="press grid size-11 place-items-center rounded-full text-ink-2 hover:text-ink"
                  onClick={(e) => {
                    if (window.open(`./?widget=${size}`, `al-dia-${size}`, `popup,${popup}`)) e.preventDefault();
                  }}
                >
                  <ExternalLink size={16} />
                </a>
              )}
            </div>
          </motion.section>
        ))}
      </div>
    </div>
  );
}
