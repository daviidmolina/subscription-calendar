import { ChevronRight } from 'lucide-react';
import { useApp } from '@/data/store';
import { CADENCE_LABEL } from '@/domain/cadence';
import { chargesInMonth, formatCharge, totalOf } from '@/domain/charges';
import { formatLongDay, monthIndexOf, relativeDay } from '@/domain/date';
import { isOwnCost, SHARED_LABEL } from '@/domain/household';
import { formatEuros } from '@/domain/money';
import { BrandIcon } from '@/ui/BrandIcon';
import { usePanel, usePanels } from '@/ui/panels';
import { Sheet } from '@/ui/Sheet';

export function DayPanel() {
  const panel = usePanel('day');
  const { open, close } = usePanels();
  const { subscriptions, now } = useApp();
  const charges = panel
    ? chargesInMonth(subscriptions, monthIndexOf(panel.date)).filter((c) => c.date.day === panel.date.day)
    : [];
  return (
    <Sheet open={!!panel} onClose={() => close('day')} title={panel ? formatLongDay(panel.date) : ''}>
      {panel && (
        <>
          <div className="pt-1 pb-4 text-center">
            <p className="tnum text-[40px] leading-tight font-semibold tracking-[-0.045em]">{formatEuros(totalOf(charges))}</p>
            <p className="text-[15px] text-ink-2">
              {relativeDay(now, panel.date)} · {charges.length === 1 ? '1 cargo' : `${charges.length} cargos`}
            </p>
          </div>
          {charges.length === 0 && <p className="pb-4 text-center text-ink-2">Ya no hay cargos previstos este día.</p>}
          <ul className="-mx-2">
            {charges.map((charge) => {
              const s = charge.subscription;
              return (
              <li key={s.id} className="group">
                <button
                  type="button"
                  className="press-row flex w-full items-center gap-3.5 rounded-2xl px-2 text-left"
                  aria-label={`Editar ${s.name}, ${formatCharge(charge)}`}
                  onClick={() => open({ type: 'form', subscriptionId: s.id, month: monthIndexOf(panel.date) })}
                >
                  <BrandIcon icon={s.icon} name={s.name} color={s.color} size={42} />
                  <span className="flex min-h-[66px] min-w-0 flex-1 items-center gap-3 border-b border-line group-last:border-0">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[17px] font-medium tracking-[-0.015em]">{s.name}</span>
                      <span className="block text-[14px] text-ink-2">{s.shared === 'half' ? `A medias de ${formatEuros(charge.fullCents)}` : s.shared ? SHARED_LABEL[s.shared] : charge.estimated ? 'Importe estimado' : CADENCE_LABEL[s.cadence]}</span>
                    </span>
                    <span className={`tnum text-[17px] font-medium ${isOwnCost(s) ? '' : 'text-ink-2'}`}>{formatCharge(charge)}</span>
                    <ChevronRight size={17} className="-ml-1 flex-none text-ink-3" />
                  </span>
                </button>
              </li>
              );
            })}
          </ul>
        </>
      )}
    </Sheet>
  );
}
