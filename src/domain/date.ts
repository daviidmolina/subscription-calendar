import type { PlainDate } from './types';

export const MONTHS = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
] as const;
export const MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'] as const;
export const WEEKDAYS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'] as const;
export const WEEKDAYS_SHORT = ['L', 'M', 'X', 'J', 'V', 'S', 'D'] as const;

/**
 * Un mes concreto representado como número entero (año × 12 + mes − 1).
 * Sumar o restar meses y cambiar de año es una simple suma.
 */
export type MonthIndex = number;

export const monthIndex = (year: number, month: number): MonthIndex => year * 12 + month - 1;
export const yearOf = (index: MonthIndex) => Math.floor(index / 12);
export const monthOf = (index: MonthIndex) => (((index % 12) + 12) % 12) + 1;
export const monthIndexOf = (date: PlainDate) => monthIndex(date.year, date.month);

export const isLeapYear = (year: number) => (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;

export function daysInMonth(year: number, month: number): number {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  return month === 4 || month === 6 || month === 9 || month === 11 ? 30 : 31;
}

export function today(now = new Date()): PlainDate {
  return { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() };
}

/** Días transcurridos desde la época, calculados en UTC para esquivar los cambios de hora. */
const epochDay = (date: PlainDate) => Math.round(Date.UTC(date.year, date.month - 1, date.day) / 86_400_000);

export const daysBetween = (from: PlainDate, to: PlainDate) => epochDay(to) - epochDay(from);
export const isSameDay = (a: PlainDate, b: PlainDate) => a.year === b.year && a.month === b.month && a.day === b.day;

/** 0 = lunes … 6 = domingo. */
export const weekdayOf = (date: PlainDate) => (((epochDay(date) + 3) % 7) + 7) % 7;

export const monthName = (index: MonthIndex) => MONTHS[monthOf(index) - 1]!;
export const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export const formatDay = (date: PlainDate) => `${date.day} de ${MONTHS[date.month - 1]}`;
export const formatDayShort = (date: PlainDate) => `${date.day} ${MONTHS_SHORT[date.month - 1]}`;
export const formatLongDay = (date: PlainDate) => `${capitalize(WEEKDAYS[weekdayOf(date)]!)}, ${formatDay(date)}`;
export const toIso = (date: PlainDate) =>
  `${String(date.year).padStart(4, '0')}-${String(date.month).padStart(2, '0')}-${String(date.day).padStart(2, '0')}`;

export function relativeDay(from: PlainDate, to: PlainDate): string {
  const days = daysBetween(from, to);
  if (days === 0) return 'Hoy';
  if (days === 1) return 'Mañana';
  if (days === -1) return 'Ayer';
  if (days < 0) return `Hace ${-days} días`;
  return `En ${days} días`;
}
