import { ArrowRight, Undo2 } from 'lucide-react';
import { AnimatePresence } from 'motion/react';
import { useMemo } from 'react';
import { useApp } from '@/data/store';
import { summarizeMonth } from '@/domain/charges';
import { capitalize, monthIndexOf, monthName, yearOf } from '@/domain/date';
import { formatEuros } from '@/domain/money';
import { RollingAmount } from '@/ui/RollingAmount';
import { motion } from '@/ui/motion';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Respuesta inmediata: cuánto queda este mes y, a un toque, cuánto habrá que pagar el siguiente. */
export function Summary() {
  const { subscriptions, month, now, setMonth } = useApp();
  const current = monthIndexOf(now);
  const summary = useMemo(() => summarizeMonth(subscriptions, month, now), [subscriptions, month, now]);
  const next = useMemo(() => summarizeMonth(subscriptions, current + 1, now), [subscriptions, current, now]);

  const name = monthName(month) + (Math.abs(month - current) > 11 || yearOf(month) < yearOf(current) ? ` de ${yearOf(month)}` : '');
  const title = { current: 'Queda este mes', future: `A pagar en ${name}`, past: `Cargos de ${name}` }[summary.tense];
  const detail =
    summary.tense === 'current'
      ? `${plural(summary.listed.length, 'cargo pendiente', 'cargos pendientes')} · ${formatEuros(summary.totalCents)} en total`
      : `${plural(summary.charges.length, 'cargo previsto', 'cargos previstos')}`;

  return (
    <section aria-label="Resumen del mes" className="px-1">
      <div className="flex min-h-[30px] items-center justify-between gap-3">
        <h1 className="truncate text-[17px] font-medium tracking-[-0.015em] text-ink-2">{title}</h1>
        <AnimatePresence mode="popLayout" initial={false}>
          {summary.tense === 'current' ? (
            <motion.button
              key="next"
              type="button"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => setMonth(current + 1)}
              className="press -my-2 flex min-h-11 flex-none items-center gap-1 text-[15px] tracking-[-0.01em]"
              aria-label={`Ver ${monthName(current + 1)}: ${formatEuros(next.totalCents)} a pagar`}
            >
              <span className="text-ink-2">{capitalize(monthName(current + 1))}</span>
              <span className="tnum font-semibold">{formatEuros(next.totalCents)}</span>
              <ArrowRight size={15} strokeWidth={2.2} className="text-ink-2" />
            </motion.button>
          ) : (
            <motion.button
              key="today"
              type="button"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={{ duration: 0.18 }}
              className="-my-2 flex min-h-11 flex-none items-center"
              onClick={() => setMonth(current)}
              aria-label="Volver al mes actual"
            >
              <span className="flex h-[30px] items-center gap-1.5 rounded-full bg-solid px-3.5 text-[14px] font-semibold text-on-solid">
                <Undo2 size={14} strokeWidth={2.4} />Hoy
              </span>
            </motion.button>
          )}
        </AnimatePresence>
      </div>
      <p className="-ml-[0.03em] text-[clamp(50px,15.5vw,68px)] font-semibold tracking-[-0.055em]">
        <RollingAmount cents={summary.headlineCents} />
      </p>
      <p className="tnum mt-0.5 text-[15px] tracking-[-0.01em] text-ink-2">{detail}</p>
    </section>
  );
}
