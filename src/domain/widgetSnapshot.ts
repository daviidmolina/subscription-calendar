import { formatCharge, nextCharges, summarizeMonth } from './charges';
import { monthIndexOf, monthOf, relativeDay, toIso, yearOf } from './date';
import { formatEuros } from './money';
import type { PlainDate, Subscription, SubscriptionIcon, WidgetDesign } from './types';

/**
 * Contrato único entre la aplicación y cualquier widget, web o nativo.
 * Es JSON puro: la versión web lo pinta con React y WidgetKit o Glance pueden leerlo tal cual.
 */
export interface WidgetSnapshot {
  version: 1;
  /** Día para el que se calculó. Un widget nativo lo usa para saber si debe refrescarse. */
  today: string;
  design: WidgetDesign;
  pendingCents: number;
  pendingLabel: string;
  pendingCount: number;
  month: { year: number; month: number; days: { day: number; colors: string[] }[] };
  next: {
    id: string;
    name: string;
    amountCents: number;
    /** Lleva «≈» delante mientras el importe sea estimado. */
    amountLabel: string;
    date: string;
    relative: string;
    color: string;
    icon: SubscriptionIcon;
  }[];
}

export function buildWidgetSnapshot(
  subscriptions: readonly Subscription[],
  now: PlainDate,
  design: WidgetDesign,
): WidgetSnapshot {
  const summary = summarizeMonth(subscriptions, monthIndexOf(now), now);
  const days = new Map<number, string[]>();
  for (const { date, subscription } of summary.charges) {
    days.set(date.day, [...(days.get(date.day) ?? []), subscription.color]);
  }
  return {
    version: 1,
    today: toIso(now),
    design,
    pendingCents: summary.headlineCents,
    pendingLabel: formatEuros(summary.headlineCents),
    pendingCount: summary.listed.length,
    month: {
      year: yearOf(summary.index),
      month: monthOf(summary.index),
      days: [...days].map(([day, colors]) => ({ day, colors })),
    },
    next: nextCharges(subscriptions, now, 3).map((charge) => {
      const { subscription: s, date } = charge;
      return {
        id: s.id,
        name: s.name,
        amountCents: charge.amountCents,
        amountLabel: formatCharge(charge),
        date: toIso(date),
        relative: relativeDay(now, date),
        color: s.color,
        icon: s.icon,
      };
    }),
  };
}
