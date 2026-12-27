import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useApp } from '@/data/store';
import { capitalize, monthIndex, monthIndexOf, MONTHS, yearOf } from '@/domain/date';
import { Button, IconButton } from '@/ui/controls';
import { usePanel, usePanels } from '@/ui/panels';
import { Sheet } from '@/ui/Sheet';

export function MonthPicker() {
  const panel = usePanel('month');
  const close = usePanels((s) => s.close);
  const { month, setMonth, now } = useApp();
  const [year, setYear] = useState(yearOf(month));
  useEffect(() => {
    if (panel) setYear(yearOf(month));
  }, [panel, month]);
  const go = (index: number) => {
    close('month');
    setMonth(index);
  };
  return (
    <Sheet open={!!panel} onClose={() => close('month')} title="Ir a un mes">
      <div className="flex items-center justify-between">
        <IconButton label="Año anterior" onClick={() => setYear(year - 1)}><ChevronLeft size={22} /></IconButton>
        <span className="tnum text-[26px] font-semibold tracking-[-0.03em]" aria-live="polite">{year}</span>
        <IconButton label="Año siguiente" onClick={() => setYear(year + 1)}><ChevronRight size={22} /></IconButton>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {MONTHS.map((name, i) => {
          const index = monthIndex(year, i + 1);
          const selected = index === month;
          return (
            <button
              key={name}
              type="button"
              aria-pressed={selected}
              onClick={() => go(index)}
              className={`press min-h-[52px] rounded-2xl text-[15px] font-medium ${
                selected ? 'bg-solid text-on-solid' : index === monthIndexOf(now) ? 'bg-fill text-accent' : 'bg-fill hover:bg-fill-2'
              }`}
            >
              {capitalize(name)}
            </button>
          );
        })}
      </div>
      <Button tone="soft" className="mt-4 w-full" onClick={() => go(monthIndexOf(now))}>Volver al mes actual</Button>
    </Sheet>
  );
}
