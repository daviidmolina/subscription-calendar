import { daysInMonth } from '@/domain/date';
import type { Cadence, PlainDate, Subscription } from '@/domain/types';
import { getService } from './catalog';

/**
 * Suscripciones realistas, repartidas alrededor de hoy para que el resumen, el calendario
 * y los widgets tengan siempre algo que contar. Los importes son orientativos.
 */
export function demoSubscriptions(now: PlainDate): Subscription[] {
  const last = daysInMonth(now.year, now.month);
  const near = (offset: number) => ((now.day - 1 + offset + last * 2) % last) + 1;
  const make = (
    id: string, amountCents: number, day: number,
    extra: { cadence?: Cadence; month?: number; name?: string; paused?: boolean } = {},
  ): Subscription => {
    const service = getService(id);
    return {
      id: `demo-${id}`,
      name: extra.name ?? service!.name,
      amountCents,
      cadence: extra.cadence ?? 'monthly',
      day,
      month: extra.month ?? now.month,
      icon: { kind: 'brand', id },
      color: service!.color,
      paused: extra.paused ?? false,
      createdAt: new Date(0).toISOString(),
    };
  };
  const nextMonth = (now.month % 12) + 1;
  return [
    make('netflix', 1399, near(1)),
    make('spotify', 1199, near(3)),
    make('icloud', 299, near(3)),
    make('chatgpt', 2300, 31),
    make('claude', 2178, near(0)),
    make('hbo-max', 1099, 5),
    make('youtube', 1399, 12),
    make('disney-plus', 1099, 12),
    make('playstation', 899, 12),
    make('google-one', 199, 12),
    make('dazn', 1999, 18),
    make('adobe', 2642, 21),
    make('amazon-prime', 4990, 15, { cadence: 'yearly', month: nextMonth }),
    make('microsoft-365', 9900, 9, { cadence: 'yearly', month: ((now.month + 3) % 12) + 1 }),
    {
      id: 'demo-gimnasio', name: 'Gimnasio', amountCents: 3490, cadence: 'monthly', day: 1, month: now.month,
      icon: { kind: 'glyph', id: 'gimnasio' }, color: '#c2562d', paused: false, createdAt: new Date(0).toISOString(),
    },
    make('canva', 1199, 24, { paused: true }),
  ];
}
