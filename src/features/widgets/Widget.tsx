import { Check } from 'lucide-react';
import type { CSSProperties } from 'react';
import { capitalize, daysInMonth, formatDayShort, MONTHS, weekdayOf, WEEKDAYS_SHORT } from '@/domain/date';
import type { PlainDate, WidgetDesign } from '@/domain/types';
import type { WidgetSnapshot } from '@/domain/widgetSnapshot';
import { BrandIcon } from '@/ui/BrandIcon';
import { visibleOn } from '@/ui/color';
import { useMode } from '@/ui/hooks';

export type WidgetSize = 'small' | 'medium' | 'large';

/** Medida proporcional al widget: todo escala con su ancho, como en iOS. */
const u = (value: number) => `calc(var(--u) * ${value})`;
const readDate = (iso: string): PlainDate => {
  const [year, month, day] = iso.split('-').map(Number) as [number, number, number];
  return { year, month, day };
};

interface Props {
  size: WidgetSize;
  snapshot: WidgetSnapshot;
  design: WidgetDesign;
}

/** Pinta un widget únicamente a partir de su instantánea, igual que hará la versión nativa. */
export function Widget({ size, snapshot, design }: Props) {
  return (
    <div className="w-box w-full">
      <div className="widget" data-size={size} data-design={design}>
        {size === 'small' ? <Small snapshot={snapshot} /> : size === 'medium' ? <Medium snapshot={snapshot} /> : <Large snapshot={snapshot} design={design} />}
      </div>
    </div>
  );
}

function Pending({ snapshot, size }: { snapshot: WidgetSnapshot; size: number }) {
  return (
    <div>
      <p style={{ color: 'var(--w-ink-2)', fontWeight: 500 }}>Queda este mes</p>
      <p className="tnum whitespace-nowrap" style={{ fontSize: u(snapshot.pendingLabel.length > 8 ? size * 0.86 : size), fontWeight: 650, letterSpacing: '-0.05em', lineHeight: 1.15 }}>
        {snapshot.pendingLabel}
      </p>
    </div>
  );
}

type Next = WidgetSnapshot['next'][number];

function Row({ item, icon = 26, compact }: { item: Next; icon?: number; compact?: boolean }) {
  const date = formatDayShort(readDate(item.date));
  return (
    <div className="flex min-w-0 items-center" style={{ gap: u(9) }}>
      <BrandIcon icon={item.icon} name={item.name} color={item.color} size={u(icon)} />
      <div className="min-w-0 flex-1" style={{ lineHeight: 1.2 }}>
        <p className="truncate" style={{ fontWeight: 600, letterSpacing: '-0.015em' }}>{item.name}</p>
        <p className="truncate" style={{ fontSize: u(11.5), color: 'var(--w-ink-2)' }}>{compact ? date : `${item.relative}, ${date}`}</p>
      </div>
      <p className="tnum" style={{ fontWeight: 600, letterSpacing: '-0.02em' }}>{item.amountLabel}</p>
    </div>
  );
}

function Empty() {
  return (
    <p className="flex items-center" style={{ gap: u(6), color: 'var(--w-ink-2)' }}>
      <Check style={{ width: u(15), height: u(15), color: 'var(--w-accent)' }} strokeWidth={2.8} />Sin cargos previstos
    </p>
  );
}

function Small({ snapshot }: { snapshot: WidgetSnapshot }) {
  const next = snapshot.next[0];
  return (
    <div className="flex w-full flex-col justify-between">
      <Pending snapshot={snapshot} size={27} />
      {next ? (
        <div className="flex min-w-0 items-center" style={{ gap: u(9) }}>
          <BrandIcon icon={next.icon} name={next.name} color={next.color} size={u(36)} />
          <div className="min-w-0" style={{ lineHeight: 1.22 }}>
            <p className="truncate" style={{ fontWeight: 600, letterSpacing: '-0.015em' }}>{next.name}</p>
            <p className="tnum truncate" style={{ fontSize: u(12), fontWeight: 550 }}>{next.amountLabel}</p>
            <p className="truncate" style={{ fontSize: u(11.5), color: 'var(--w-ink-2)' }}>{next.relative}, {formatDayShort(readDate(next.date))}</p>
          </div>
        </div>
      ) : <Empty />}
    </div>
  );
}

function Medium({ snapshot }: { snapshot: WidgetSnapshot }) {
  return (
    <div className="flex w-full items-stretch" style={{ gap: u(16) }}>
      <div className="flex flex-none flex-col justify-between" style={{ width: u(122) }}>
        <Pending snapshot={snapshot} size={27} />
        <p style={{ color: 'var(--w-ink-2)', fontSize: u(12) }}>
          {snapshot.pendingCount === 0 ? 'Todo al día' : snapshot.pendingCount === 1 ? '1 cargo pendiente' : `${snapshot.pendingCount} cargos pendientes`}
        </p>
      </div>
      <div className="flex min-w-0 flex-1 flex-col justify-around" style={{ borderLeft: '1px solid var(--w-line)', paddingLeft: u(16) }}>
        {snapshot.next.length ? snapshot.next.map((item) => <Row key={`${item.id}-${item.date}`} item={item} icon={30} compact />) : <Empty />}
      </div>
    </div>
  );
}

function Large({ snapshot, design }: { snapshot: WidgetSnapshot; design: WidgetDesign }) {
  const dark = useMode() === 'dark' || design !== 'papel';
  const { year, month, days } = snapshot.month;
  const today = readDate(snapshot.today);
  const offset = weekdayOf({ year, month, day: 1 });
  const colors = new Map(days.map((d) => [d.day, d.colors]));
  const cell: CSSProperties = { height: u(24.5), fontSize: u(12) };
  return (
    <div className="flex w-full flex-col justify-between">
      <div className="flex items-start justify-between">
        <Pending snapshot={snapshot} size={29} />
        <p style={{ fontWeight: 650, fontSize: u(14), letterSpacing: '-0.02em' }}>{capitalize(MONTHS[month - 1]!)}</p>
      </div>
      <div className="grid grid-cols-7 text-center">
        {WEEKDAYS_SHORT.map((d) => <span key={d} style={{ fontSize: u(10.5), fontWeight: 600, color: 'var(--w-ink-2)', height: u(17) }}>{d}</span>)}
        {Array.from({ length: daysInMonth(year, month) }, (_, i) => {
          const day = i + 1;
          const isToday = day === today.day && month === today.month && year === today.year;
          return (
            <span key={day} className="tnum relative flex flex-col items-center" style={{ ...cell, gridColumnStart: i === 0 ? offset + 1 : undefined }}>
              <span
                className="grid place-items-center rounded-full"
                style={{
                  width: u(17.5), height: u(17.5), fontWeight: day >= today.day && (isToday || colors.has(day)) ? 650 : 430,
                  color: day < today.day ? 'var(--w-ink-2)' : undefined,
                  ...(isToday && { boxShadow: `inset 0 0 0 ${u(1.5)} var(--w-accent)`, color: 'var(--w-accent)' }),
                }}
              >
                {day}
              </span>
              <span className="flex" style={{ gap: u(1.5), height: u(4), marginTop: u(2), opacity: day < today.day ? 0.55 : 1 }}>
                {(colors.get(day) ?? []).slice(0, 4).map((c, j) => (
                  <i key={j} className="rounded-full" style={{ width: u(4), height: u(4), background: design === 'rojo' ? '#fff' : visibleOn(c, dark) }} />
                ))}
              </span>
            </span>
          );
        })}
      </div>
      <div className="flex flex-col" style={{ gap: u(6), borderTop: '1px solid var(--w-line)', paddingTop: u(9) }}>
        {snapshot.next.length ? snapshot.next.map((item) => <Row key={`${item.id}-${item.date}`} item={item} />) : <Empty />}
      </div>
    </div>
  );
}
