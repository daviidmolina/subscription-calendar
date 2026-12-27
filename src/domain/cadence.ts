import { MONTHS } from './date';
import type { Cadence, Subscription } from './types';

/** Meses entre un cargo y el siguiente. Todos dividen a doce, así que cada año se repiten los mismos meses. */
export const MONTHS_BETWEEN: Record<Cadence, number> = {
  monthly: 1,
  bimonthly: 2,
  quarterly: 3,
  semiannual: 6,
  yearly: 12,
};

export const CADENCES = Object.keys(MONTHS_BETWEEN) as Cadence[];
export const isCadence = (value: unknown): value is Cadence => CADENCES.includes(value as Cadence);

/** ¿Toca cobrar en `month` (1–12) si se cobra también en `anchor`? */
export const isBillingMonth = (cadence: Cadence, anchor: number, month: number) => (month - anchor) % MONTHS_BETWEEN[cadence] === 0;

export const CADENCE_LABEL: Record<Cadence, string> = {
  monthly: 'Cada mes',
  bimonthly: 'Cada 2 meses',
  quarterly: 'Cada 3 meses',
  semiannual: 'Cada 6 meses',
  yearly: 'Cada año',
};

export function describeSchedule({ cadence, day, month }: Pick<Subscription, 'cadence' | 'day' | 'month'>): string {
  if (cadence === 'monthly') return `Día ${day} de cada mes`;
  if (cadence === 'yearly') return `Cada ${day} de ${MONTHS[month - 1]}`;
  return `${CADENCE_LABEL[cadence]}, el día ${day}`;
}
