import { ArrowRight, ChevronDown } from 'lucide-react';
import { AnimatePresence } from 'motion/react';
import { useMemo, useState } from 'react';
import { CATEGORIES, type CategoryId } from '@/data/catalog';
import { useApp } from '@/data/store';
import { capitalize, monthName, monthOf, MONTHS_SHORT, yearOf } from '@/domain/date';
import { formatEuros } from '@/domain/money';
import { computeStats, yearlyCents, type Stats } from '@/domain/stats';
import { BrandIcon } from '@/ui/BrandIcon';
import { visibleOn } from '@/ui/color';
import { Button, SectionTitle } from '@/ui/controls';
import { goTo, useMode } from '@/ui/hooks';
import { usePanels } from '@/ui/panels';
import { RollingAmount } from '@/ui/RollingAmount';
import { motion } from '@/ui/motion';

const ORDER = Object.keys(CATEGORIES) as CategoryId[];
const percent = new Intl.NumberFormat('es-ES', { style: 'percent', maximumFractionDigits: 0 });
/** Una porción pequeña nunca se anuncia como 0 %. */
const formatShare = (share: number) => (share > 0 && share < 0.01 ? '<\u202f1\u00a0%' : percent.format(share));

export function StatsScreen() {
  const { subscriptions, now } = useApp();
  const open = usePanels((s) => s.open);
  const stats = useMemo(() => computeStats(subscriptions, now), [subscriptions, now]);

  if (stats.activeCount === 0) {
    return (
      <div className="mx-auto max-w-[640px] px-1 pt-10">
        <h1 className="text-[28px] font-semibold tracking-[-0.035em]">Aún no hay nada que sumar</h1>
        <p className="mt-2 max-w-[40ch] text-[16px] leading-relaxed text-ink-2">
          {stats.pausedCount > 0 ? 'Todas tus suscripciones están en pausa. Reactiva alguna para ver tu gasto.' : 'Cuando añadas suscripciones verás aquí cuánto te cuestan al mes y al año.'}
        </p>
        <Button className="mt-6" onClick={() => open({ type: stats.pausedCount > 0 ? 'manage' : 'catalog' })}>
          {stats.pausedCount > 0 ? 'Ver suscripciones' : 'Añadir suscripción'}
        </Button>
      </div>
    );
  }

  const facts: [string, string, string][] = [
    ['Gasto mensual recurrente', 'Solo lo que se cobra cada mes', formatEuros(stats.monthlyRecurringCents)],
    ['Promedio al mes', 'Con los pagos anuales repartidos', formatEuros(stats.monthlyAverageCents)],
    ['Suscripciones activas', stats.pausedCount > 0 ? `${stats.pausedCount} en pausa` : 'Ninguna en pausa', String(stats.activeCount)],
  ];
  return (
    <div className="mx-auto grid max-w-[1040px] grid-cols-[minmax(0,1fr)] gap-x-16 gap-y-12 lg:grid-cols-[repeat(2,minmax(0,1fr))]">
      <section className="px-1">
        <h1 className="text-[17px] font-medium tracking-[-0.015em] text-ink-2">Gasto anual estimado</h1>
        <p className="-ml-[0.03em] text-[clamp(46px,14vw,68px)] font-semibold tracking-[-0.055em]"><RollingAmount cents={stats.yearlyCents} /></p>
        <dl className="mt-4">
          {facts.map(([label, note, value]) => (
            <div key={label} className="flex min-h-[62px] items-center py-2 justify-between gap-4 border-b border-line last:border-0">
              <dt className="text-[16px] font-medium tracking-[-0.015em]">
                {label}
                <span className="block text-[14px] font-normal text-ink-2">{note}</span>
              </dt>
              <dd className="tnum text-[20px] font-semibold tracking-[-0.03em]">{value}</dd>
            </div>
          ))}
        </dl>
      </section>
      <Forecast forecast={stats.forecast} />
      <Distribution distribution={stats.distribution} />
      <Ranking ranking={stats.ranking} />
    </div>
  );
}

/** Redondea hacia arriba a una cifra limpia para la única línea de referencia. */
function niceCeil(cents: number): number {
  const base = 10 ** Math.floor(Math.log10(Math.max(cents, 100)));
  return [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map((m) => m * base).find((v) => v >= cents) ?? base * 10;
}

function Forecast({ forecast }: { forecast: Stats['forecast'] }) {
  const setMonth = useApp((s) => s.setMonth);
  const [selected, setSelected] = useState(0);
  const [hovered, setHovered] = useState<number | null>(null);
  const shown = hovered ?? selected;
  const current = forecast[shown]!;
  const top = niceCeil(Math.max(...forecast.map((f) => f.cents)));
  const label = `${capitalize(monthName(current.index))} de ${yearOf(current.index)}`;

  return (
    <section className="px-1">
      <SectionTitle>Próximos doce meses</SectionTitle>
      <div className="mt-3 flex min-h-[52px] items-end justify-between gap-3">
        <div aria-live="polite">
          <p className="text-[15px] text-ink-2">{label}</p>
          <p className="tnum text-[26px] leading-tight font-semibold tracking-[-0.04em]">{formatEuros(current.cents)}</p>
        </div>
        <button
          type="button"
          className="press flex min-h-11 flex-none items-center gap-1 rounded-xl px-2 text-[15px] font-medium"
          onClick={() => {
            setMonth(current.index);
            goTo('calendario');
          }}
        >
          Ver mes<ArrowRight size={15} />
        </button>
      </div>
      <div className="relative mt-3 pt-5">
        <div className="pointer-events-none absolute inset-x-0 top-5 border-t border-line">
          <span className="tnum absolute -top-[19px] right-0 text-[12px] text-ink-2">{formatEuros(top).replace(',00', '')}</span>
        </div>
        <div className="flex h-[168px] items-stretch border-b border-line" onPointerLeave={() => setHovered(null)}>
          {forecast.map((f, i) => (
            <button
              key={f.index}
              type="button"
              aria-pressed={selected === i}
              aria-label={`${monthName(f.index)} de ${yearOf(f.index)}: ${formatEuros(f.cents)}, ${f.count} ${f.count === 1 ? 'cargo' : 'cargos'}`}
              onClick={() => setSelected(i)}
              onPointerEnter={(e) => e.pointerType === 'mouse' && setHovered(i)}
              className="flex min-w-0 flex-1 items-end justify-center rounded-t-lg"
            >
              <motion.span
                className={`block w-[62%] max-w-6 origin-bottom rounded-t-[4px] transition-colors duration-200 ${shown === i ? 'bg-accent' : 'bg-ink-3/55'}`}
                style={{ height: `${Math.max((f.cents / top) * 100, f.cents ? 1.5 : 0)}%` }}
                initial={{ scaleY: 0 }}
                animate={{ scaleY: 1 }}
                transition={{ delay: i * 0.025, duration: 0.5, ease: [0.22, 0.8, 0.24, 1] }}
              />
            </button>
          ))}
        </div>
        <div className="flex pt-2" aria-hidden>
          {forecast.map((f, i) => (
            <span key={f.index} className={`min-w-0 flex-1 text-center text-[12px] ${shown === i ? 'font-semibold text-ink' : 'text-ink-2'}`}>
              <span className="sm:hidden">{MONTHS_SHORT[monthOf(f.index) - 1]![0]!.toUpperCase()}</span>
              <span className="max-sm:hidden">{MONTHS_SHORT[monthOf(f.index) - 1]}</span>
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

function Distribution({ distribution }: { distribution: Stats['distribution'] }) {
  const [open, setOpen] = useState<CategoryId | null>(null);
  const toggle = (id: CategoryId) => setOpen(open === id ? null : id);
  // La barra mantiene siempre el mismo orden y color por categoría; la lista va de mayor a menor.
  const segments = ORDER.flatMap((id) => distribution.find((d) => d.id === id) ?? []);
  return (
    <section className="px-1">
      <SectionTitle aside={<span className="text-[14px] text-ink-2">Al año</span>}>En qué se va</SectionTitle>
      <div className="mt-4 flex h-[22px] gap-[2px]" aria-hidden>
        {segments.map((d) => (
          <motion.div
            key={d.id}
            title={`${CATEGORIES[d.id]}: ${formatEuros(d.yearlyCents)}`}
            onClick={() => toggle(d.id)}
            className="min-w-1 cursor-pointer first:rounded-l-[5px] last:rounded-r-[5px]"
            style={{ background: `var(--cat-${d.id})` }}
            initial={{ flexGrow: 0 }}
            animate={{ flexGrow: d.share * 1000, opacity: open && open !== d.id ? 0.28 : 1 }}
            transition={{ duration: 0.5, ease: [0.22, 0.8, 0.24, 1] }}
          />
        ))}
      </div>
      <ul className="mt-3">
        {distribution.map((d) => (
          <li key={d.id} className="border-b border-line last:border-0">
            <button type="button" aria-expanded={open === d.id} onClick={() => toggle(d.id)} className="flex min-h-[52px] w-full items-center gap-3 text-left text-[16px]">
              <span className="size-2.5 flex-none rounded-full" style={{ background: `var(--cat-${d.id})` }} />
              <span className="min-w-0 flex-1 truncate font-medium tracking-[-0.015em]">{CATEGORIES[d.id]}</span>
              <span className="tnum text-[14px] text-ink-2">{formatShare(d.share)}</span>
              <span className="tnum min-w-[84px] text-right font-medium">{formatEuros(d.yearlyCents)}</span>
              <motion.span animate={{ rotate: open === d.id ? 180 : 0 }} className="text-ink-3"><ChevronDown size={16} /></motion.span>
            </button>
            <AnimatePresence initial={false}>
              {open === d.id && (
                <motion.ul initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.26 }} className="overflow-hidden">
                  {d.subscriptions.map((s) => (
                    <li key={s.id} className="flex items-center gap-3 pb-3 pl-[22px] text-[15px]">
                      <BrandIcon icon={s.icon} name={s.name} color={s.color} size={26} />
                      <span className="min-w-0 flex-1 truncate">{s.name}</span>
                      <span className="tnum pr-7 text-ink-2">{formatEuros(yearlyCents(s))}</span>
                    </li>
                  ))}
                </motion.ul>
              )}
            </AnimatePresence>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Ranking({ ranking }: { ranking: Stats['ranking'] }) {
  const dark = useMode() === 'dark';
  const open = usePanels((s) => s.open);
  const max = yearlyCents(ranking[0]!);
  return (
    <section className="px-1">
      <SectionTitle aside={<span className="text-[14px] text-ink-2">Al año</span>}>Las más caras</SectionTitle>
      <ol className="-mx-2 mt-2">
        {ranking.map((s, i) => (
          <li key={s.id}>
            <button type="button" onClick={() => open({ type: 'form', subscriptionId: s.id })} className="press-row flex w-full items-center gap-3.5 rounded-2xl px-2 py-2.5 text-left">
              <BrandIcon icon={s.icon} name={s.name} color={s.color} size={40} />
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-3">
                  <span className="truncate text-[16px] font-medium tracking-[-0.015em]">{s.name}</span>
                  <span className="tnum text-[16px] font-medium">{formatEuros(yearlyCents(s))}</span>
                </span>
                <span className="mt-2 block h-[5px] rounded-full bg-fill" aria-hidden>
                  <motion.span
                    className="block h-full rounded-full"
                    style={{ background: visibleOn(s.color, dark) }}
                    initial={{ width: 0 }}
                    animate={{ width: `${(yearlyCents(s) / max) * 100}%` }}
                    transition={{ delay: 0.1 + i * 0.05, duration: 0.55, ease: [0.22, 0.8, 0.24, 1] }}
                  />
                </span>
              </span>
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}
