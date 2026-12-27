import { categoryOf, type CategoryId } from '@/data/catalog';
import { MONTHS_BETWEEN } from './cadence';
import { chargesInMonth, totalOf } from './charges';
import { monthIndexOf, type MonthIndex } from './date';
import { isOwnCost, ownCents } from './household';
import { sumCents } from './money';
import type { PlainDate, Subscription } from './types';

export const yearlyCents = (s: Subscription) => (ownCents(s, s.amountCents) * 12) / MONTHS_BETWEEN[s.cadence];

export interface CategoryShare {
  id: CategoryId;
  yearlyCents: number;
  /** Proporción sobre el total, de 0 a 1. */
  share: number;
  subscriptions: Subscription[];
}

export interface Stats {
  activeCount: number;
  pausedCount: number;
  /** Suma de las suscripciones mensuales. */
  monthlyRecurringCents: number;
  yearlyCents: number;
  /** Gasto anual repartido en doce meses, con los pagos no mensuales incluidos. */
  monthlyAverageCents: number;
  ranking: Subscription[];
  distribution: CategoryShare[];
  forecast: { index: MonthIndex; cents: number; count: number }[];
}

export function computeStats(subscriptions: readonly Subscription[], now: PlainDate): Stats {
  const active = subscriptions.filter((s) => !s.paused && isOwnCost(s));
  const total = sumCents(active.map(yearlyCents));
  const byCost = [...active].sort((a, b) => yearlyCents(b) - yearlyCents(a) || a.name.localeCompare(b.name, 'es'));

  const groups = new Map<CategoryId, Subscription[]>();
  for (const s of byCost) {
    const id = categoryOf(s);
    groups.set(id, [...(groups.get(id) ?? []), s]);
  }
  const distribution = [...groups]
    .map(([id, list]) => {
      const cents = sumCents(list.map(yearlyCents));
      return { id, yearlyCents: cents, share: total ? cents / total : 0, subscriptions: list };
    })
    .sort((a, b) => b.yearlyCents - a.yearlyCents);

  const start = monthIndexOf(now);
  return {
    activeCount: active.length,
    pausedCount: subscriptions.filter((s) => s.paused && isOwnCost(s)).length,
    monthlyRecurringCents: sumCents(active.filter((s) => s.cadence === 'monthly').map((s) => ownCents(s, s.amountCents))),
    yearlyCents: total,
    monthlyAverageCents: Math.round(total / 12),
    ranking: byCost.slice(0, 5),
    distribution,
    forecast: Array.from({ length: 12 }, (_, i) => {
      const charges = chargesInMonth(active, start + i);
      return { index: start + i, cents: totalOf(charges), count: charges.length };
    }),
  };
}
