import { isCadence } from './cadence';
import { readShared } from './groups';
import { MAX_CENTS } from './money';
import type { Subscription, SubscriptionIcon } from './types';

/** La versión 2 añade más periodicidades e importes estimados. La 3, los gastos compartidos. Las copias anteriores se siguen leyendo. */
export const BACKUP_VERSION = 3;

export interface Backup {
  app: 'al-dia';
  version: number;
  exportedAt: string;
  subscriptions: Subscription[];
}

export class BackupError extends Error {}

export const createBackup = (subscriptions: Subscription[], now = new Date()): Backup => ({
  app: 'al-dia',
  version: BACKUP_VERSION,
  exportedAt: now.toISOString(),
  subscriptions,
});

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isIntegerBetween = (value: unknown, min: number, max: number): value is number =>
  Number.isInteger(value) && (value as number) >= min && (value as number) <= max;

function readIcon(value: unknown): SubscriptionIcon {
  if (isRecord(value) && typeof value.id === 'string') {
    if (value.kind === 'brand' || value.kind === 'glyph') return { kind: value.kind, id: value.id };
  }
  return { kind: 'initial' };
}

function readActuals(value: unknown): Record<string, number> | undefined {
  if (!isRecord(value)) return undefined;
  const entries = Object.entries(value).filter(
    (entry): entry is [string, number] => /^\d{4}-(0[1-9]|1[0-2])$/.test(entry[0]) && isIntegerBetween(entry[1], 0, MAX_CENTS),
  );
  return entries.length ? Object.fromEntries(entries) : undefined;
}

/** Valida un registro ajeno campo a campo. Todo lo que no se reconoce se descarta. */
export function readSubscription(value: unknown): Subscription | null {
  if (!isRecord(value)) return null;
  const name = typeof value.name === 'string' ? value.name.trim().slice(0, 60) : '';
  if (typeof value.id !== 'string' || !value.id || !name) return null;
  if (!isIntegerBetween(value.amountCents, 1, MAX_CENTS) || !isIntegerBetween(value.day, 1, 31)) return null;
  if (!isCadence(value.cadence)) return null;
  const hasMonth = isIntegerBetween(value.month, 1, 12);
  if (value.cadence !== 'monthly' && !hasMonth) return null;
  const actuals = readActuals(value.actuals);
  const shared = readShared(value.shared);
  return {
    id: value.id,
    name,
    amountCents: value.amountCents,
    ...(value.estimated === true && { estimated: true }),
    ...(actuals && { actuals }),
    ...(shared && { shared }),
    cadence: value.cadence,
    day: value.day,
    month: hasMonth ? (value.month as number) : 1,
    icon: readIcon(value.icon),
    color: typeof value.color === 'string' && /^#[0-9a-f]{6}$/i.test(value.color) ? value.color : '#6b6661',
    paused: value.paused === true,
    createdAt: typeof value.createdAt === 'string' ? value.createdAt : new Date().toISOString(),
  };
}

export function parseBackup(text: string): Subscription[] {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new BackupError('El archivo está dañado o no es una copia de seguridad.');
  }
  if (!isRecord(data) || data.app !== 'al-dia' || !Array.isArray(data.subscriptions)) {
    throw new BackupError('Este archivo no es una copia de seguridad de Al día.');
  }
  if (typeof data.version !== 'number' || data.version > BACKUP_VERSION) {
    throw new BackupError('La copia se creó con una versión más reciente de la aplicación.');
  }
  const subscriptions = data.subscriptions.map(readSubscription);
  if (subscriptions.some((s) => s === null)) {
    throw new BackupError('La copia contiene suscripciones con datos no válidos. No se ha cambiado nada.');
  }
  const unique = new Map((subscriptions as Subscription[]).map((s) => [s.id, s]));
  return [...unique.values()];
}
