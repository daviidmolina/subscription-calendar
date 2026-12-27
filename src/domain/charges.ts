import { daysBetween, daysInMonth, monthIndexOf, monthOf, yearOf, type MonthIndex } from './date';
import { sumCents } from './money';
import type { Charge, PlainDate, Subscription } from './types';

/** Fecha en la que se renueva una suscripción en un mes dado, o `null` si ese mes no toca. */
export function chargeDate(subscription: Subscription, index: MonthIndex): PlainDate | null {
  const year = yearOf(index);
  const month = monthOf(index);
  if (subscription.cadence === 'yearly' && subscription.month !== month) return null;
  // El día original se conserva en la suscripción; aquí solo se ajusta al último disponible.
  return { year, month, day: Math.min(subscription.day, daysInMonth(year, month)) };
}

/** Cargos previstos de un mes en orden cronológico. Las suscripciones pausadas no cuentan. */
export function chargesInMonth(subscriptions: readonly Subscription[], index: MonthIndex): Charge[] {
  const charges: Charge[] = [];
  for (const subscription of subscriptions) {
    if (subscription.paused) continue;
    const date = chargeDate(subscription, index);
    if (date) charges.push({ subscription, date });
  }
  return charges.sort(
    (a, b) =>
      a.date.day - b.date.day ||
      b.subscription.amountCents - a.subscription.amountCents ||
      a.subscription.name.localeCompare(b.subscription.name, 'es'),
  );
}

export const totalOf = (charges: readonly Charge[]) => sumCents(charges.map((c) => c.subscription.amountCents));

/** Un cargo sigue pendiente durante todo el día de su renovación. */
export const isPending = (charge: Charge, now: PlainDate) => daysBetween(now, charge.date) >= 0;

export type MonthTense = 'past' | 'current' | 'future';

export interface MonthSummary {
  index: MonthIndex;
  tense: MonthTense;
  charges: Charge[];
  /** Cargos que muestra la lista: los pendientes en el mes actual, todos en los demás. */
  listed: Charge[];
  totalCents: number;
  /** Cifra protagonista: pendiente en el mes actual, total en los demás. */
  headlineCents: number;
}

export function summarizeMonth(subscriptions: readonly Subscription[], index: MonthIndex, now: PlainDate): MonthSummary {
  const current = monthIndexOf(now);
  const tense: MonthTense = index === current ? 'current' : index < current ? 'past' : 'future';
  const charges = chargesInMonth(subscriptions, index);
  const listed = tense === 'current' ? charges.filter((c) => isPending(c, now)) : charges;
  return { index, tense, charges, listed, totalCents: totalOf(charges), headlineCents: totalOf(listed) };
}

/** Próximos cargos a partir de hoy, atravesando meses y años si hace falta. */
export function nextCharges(subscriptions: readonly Subscription[], now: PlainDate, count: number): Charge[] {
  const result: Charge[] = [];
  const start = monthIndexOf(now);
  // Trece meses cubren cualquier pago anual cuyo día de este año ya haya pasado.
  for (let index = start; index <= start + 12 && result.length < count; index++) {
    for (const charge of chargesInMonth(subscriptions, index)) {
      if (result.length < count && isPending(charge, now)) result.push(charge);
    }
  }
  return result;
}

export function groupByDay(charges: readonly Charge[]): Map<number, Charge[]> {
  const days = new Map<number, Charge[]>();
  for (const charge of charges) {
    const list = days.get(charge.date.day);
    if (list) list.push(charge);
    else days.set(charge.date.day, [charge]);
  }
  return days;
}
