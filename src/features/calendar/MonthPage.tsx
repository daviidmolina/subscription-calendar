import { memo, useMemo } from 'react';
import { chargesInMonth, groupByDay, totalOf } from '@/domain/charges';
import { capitalize, daysBetween, daysInMonth, formatDay, monthName, monthOf, weekdayOf, WEEKDAYS, WEEKDAYS_SHORT, yearOf, type MonthIndex } from '@/domain/date';
import { formatEuros } from '@/domain/money';
import type { Charge, PlainDate, Subscription } from '@/domain/types';
import { BrandIcon } from '@/ui/BrandIcon';

interface Props {
  month: MonthIndex;
  subscriptions: Subscription[];
  now: PlainDate;
  onDay: (date: PlainDate) => void;
}

/** Una hoja impresa del calendario: agujeros, mes, días de la semana y renovaciones. */
export const MonthPage = memo(function MonthPage({ month, subscriptions, now, onDay }: Props) {
  const days = useMemo(() => groupByDay(chargesInMonth(subscriptions, month)), [subscriptions, month]);
  const year = yearOf(month);
  const m = monthOf(month);
  const offset = weekdayOf({ year, month: m, day: 1 });
  const count = daysInMonth(year, m);

  return (
    <>
      <div className="cal-holes" aria-hidden>
        {Array.from({ length: 11 }, (_, i) => <i key={i} />)}
      </div>
      <div className="cal-title" aria-hidden>
        {capitalize(monthName(month))}
        <span>{year}</span>
      </div>
      <div className="cal-week" aria-hidden>
        {WEEKDAYS_SHORT.map((d) => <span key={d}>{d}</span>)}
      </div>
      <div className="cal-grid">
        {Array.from({ length: count }, (_, i) => {
          const date = { year, month: m, day: i + 1 };
          return (
            <Day
              key={i}
              date={date}
              column={i === 0 ? offset + 1 : undefined}
              charges={days.get(i + 1)}
              distance={daysBetween(now, date)}
              onDay={onDay}
            />
          );
        })}
      </div>
    </>
  );
});

interface DayProps {
  date: PlainDate;
  column?: number;
  charges?: Charge[];
  distance: number;
  onDay: (date: PlainDate) => void;
}

function Day({ date, column, charges, distance, onDay }: DayProps) {
  const today = distance === 0;
  const weekday = weekdayOf(date);
  const shared = {
    className: 'cal-day',
    style: { gridColumnStart: column },
    'data-past': distance < 0 || undefined,
    'data-today': today || undefined,
    'data-sunday': weekday === 6 || undefined,
  };
  const number = (
    <span className="cal-num tnum">
      {date.day}
      {today && (
        <svg className="cal-pencil" viewBox="0 0 48 44" fill="none" preserveAspectRatio="none" aria-hidden>
          <path
            pathLength={1}
            d="M33.5 6.2C25 1.8 11.6 4.2 6.4 13.3 1.2 22.6 5.2 35.4 17.2 39.2 29.4 43 42.6 36.2 44 24.4 45.3 13 35.8 4.6 23.6 5.4 20 5.7 16.8 6.8 14.4 8.4"
            stroke="currentColor"
            strokeWidth="2.3"
            strokeLinecap="round"
          />
        </svg>
      )}
    </span>
  );
  if (!charges) {
    return (
      <div {...shared} aria-current={today ? 'date' : undefined}>
        {number}
      </div>
    );
  }

  const many = charges.length > 1;
  // Hasta cuatro iconos caben en una cuadrícula de 2 × 2; a partir de cinco, el último hueco cuenta el resto.
  const shown = charges.length > 4 ? charges.slice(0, 3) : charges;
  const rest = charges.length - shown.length;
  const label =
    `${WEEKDAYS[weekday]} ${formatDay(date)}${today ? ', hoy' : ''}. ` +
    `${charges.map((c) => `${c.subscription.name}, ${formatEuros(c.subscription.amountCents)}`).join('; ')}` +
    `${many ? `. Total, ${formatEuros(totalOf(charges))}` : ''}`;
  return (
    <button type="button" {...shared} aria-label={label} aria-current={today ? 'date' : undefined} onClick={() => onDay(date)}>
      {number}
      <span className="cal-icons" data-many={many || undefined} data-rows={shown.length + (rest ? 1 : 0) > 2 ? 2 : 1}>
        {shown.map(({ subscription: s }) => <BrandIcon key={s.id} icon={s.icon} name={s.name} color={s.color} />)}
        {rest > 0 && <span className="cal-more tnum">+{rest}</span>}
      </span>
    </button>
  );
}
