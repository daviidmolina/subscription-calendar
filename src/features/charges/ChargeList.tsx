import { Check } from 'lucide-react';
import { AnimatePresence } from 'motion/react';
import { useMemo } from 'react';
import { useApp } from '@/data/store';
import { formatCharge, nextCharges, summarizeMonth } from '@/domain/charges';
import { isOwnCost } from '@/domain/household';
import { formatDay, monthIndexOf, monthName, relativeDay } from '@/domain/date';
import type { Charge, PlainDate } from '@/domain/types';
import { BrandIcon } from '@/ui/BrandIcon';
import { Button, SectionTitle, SharedMark } from '@/ui/controls';
import { usePanels } from '@/ui/panels';
import { motion } from '@/ui/motion';

export function ChargeList() {
  const { subscriptions, month, now } = useApp();
  const open = usePanels((s) => s.open);
  const summary = useMemo(() => summarizeMonth(subscriptions, month, now), [subscriptions, month, now]);
  const [upcoming] = useMemo(() => nextCharges(subscriptions, now, 1), [subscriptions, now]);
  const title = summary.tense === 'past' ? `Cargos de ${monthName(month)}` : 'Próximos cargos';

  return (
    <section aria-label={title}>
      <div className="px-1"><SectionTitle>{title}</SectionTitle></div>
      {subscriptions.length === 0 ? (
        <div className="px-1 pt-3">
          <p className="max-w-[34ch] text-[16px] leading-relaxed text-ink-2">
            Añade tu primera suscripción o recibo y aparecerá en el calendario el día de su cobro.
          </p>
          <Button className="mt-5" onClick={() => open({ type: 'catalog' })}>Añadir</Button>
        </div>
      ) : summary.listed.length === 0 ? (
        <AllClear current={summary.tense === 'current'} monthLabel={monthName(month)} upcoming={upcoming} now={now} />
      ) : (
        <ul key={month} className="-mx-1.5 mt-2">
          <AnimatePresence initial>
            {summary.listed.map((charge, i) => (
              <motion.li
                key={charge.subscription.id}
                className="group overflow-hidden"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0, transition: { delay: Math.min(i, 8) * 0.032, duration: 0.36, ease: [0.22, 0.8, 0.24, 1] } }}
                exit={{ opacity: 0, height: 0, transition: { duration: 0.24 } }}
              >
                <ChargeRow charge={charge} now={now} onClick={() => open({ type: 'form', subscriptionId: charge.subscription.id, month })} />
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}
    </section>
  );
}

function ChargeRow({ charge, now, onClick }: { charge: Charge; now: PlainDate; onClick: () => void }) {
  const { subscription: s, date } = charge;
  const relative = relativeDay(now, date);
  return (
    <button type="button" onClick={onClick} className="press-row flex w-full items-center gap-3.5 rounded-2xl px-2.5 text-left">
      <BrandIcon icon={s.icon} name={s.name} color={s.color} size={42} />
      <span className="flex min-h-[70px] min-w-0 flex-1 items-center gap-3 border-b border-line group-last:border-0">
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5 text-[17px] font-medium tracking-[-0.018em]"><span className="truncate">{s.name}</span><SharedMark shared={s.shared} /></span>
          <span className="block truncate text-[14px] text-ink-2">
            <span className={relative === 'Hoy' || relative === 'Mañana' ? 'font-semibold text-accent' : ''}>{relative}</span> · {formatDay(date)}
          </span>
        </span>
        <span className={`tnum text-[17px] font-medium tracking-[-0.018em] ${isOwnCost(s) ? '' : 'text-ink-2'}`}>{formatCharge(charge)}</span>
      </span>
    </button>
  );
}

function AllClear({ current, monthLabel, upcoming, now }: { current: boolean; monthLabel: string; upcoming?: Charge; now: PlainDate }) {
  const setMonth = useApp((s) => s.setMonth);
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }} className="px-1 pt-4">
      <div className="flex items-center gap-3">
        {current && (
          <span className="grid size-10 flex-none place-items-center rounded-full border-2 border-accent text-accent">
            <Check size={21} strokeWidth={2.6} />
          </span>
        )}
        <p className="text-[19px] font-semibold tracking-[-0.02em]">{current ? 'Todo al día este mes' : `Sin cargos en ${monthLabel}`}</p>
      </div>
      {upcoming && (
        <button
          type="button"
          onClick={() => setMonth(monthIndexOf(upcoming.date))}
          className="press-row -mx-1.5 mt-3 flex w-[calc(100%+12px)] items-center gap-3.5 rounded-2xl px-2.5 py-3 text-left"
        >
          <BrandIcon icon={upcoming.subscription.icon} name={upcoming.subscription.name} color={upcoming.subscription.color} size={42} />
          <span className="min-w-0 flex-1">
            <span className="block text-[14px] text-ink-2">Siguiente cargo previsto</span>
            <span className="block truncate text-[17px] font-medium tracking-[-0.018em]">{upcoming.subscription.name}</span>
            <span className="block text-[14px] text-ink-2">{relativeDay(now, upcoming.date)} · {formatDay(upcoming.date)}</span>
          </span>
          <span className="tnum text-[17px] font-medium">{formatCharge(upcoming)}</span>
        </button>
      )}
    </motion.div>
  );
}
