import type { Shared, Subscription } from './types';

export const SHARED_LABEL: Record<Shared, string> = {
  half: 'A medias',
  mine: 'Compartido, lo pagas tú',
  theirs: 'Lo paga la otra persona',
};

export const isShared = (value: unknown): value is Shared => value === 'half' || value === 'mine' || value === 'theirs';

/** ¿Pone dinero esta persona? Lo que paga la otra se ve en el calendario, pero no suma. */
export const isOwnCost = (s: Pick<Subscription, 'shared'>) => s.shared !== 'theirs';

/** Parte del importe completo que paga esta persona. Un céntimo impar se redondea hacia arriba para los dos. */
export function ownCents({ shared }: Pick<Subscription, 'shared'>, fullCents: number): number {
  if (shared === 'theirs') return 0;
  return shared === 'half' ? Math.ceil(fullCents / 2) : fullCents;
}

/** Lo único que puede salir del dispositivo hacia la otra persona de la casa. */
export type HouseholdItem = Required<Pick<Subscription, 'shared'>> &
  Pick<Subscription, 'id' | 'name' | 'amountCents' | 'estimated' | 'actuals' | 'cadence' | 'day' | 'month' | 'icon' | 'color'>;

/**
 * Prepara los gastos comunes tal como los debe ver la otra persona. Descarta los personales y copia los campos
 * uno a uno: un campo nuevo no se comparte hasta añadirlo aquí. La pausa es de cada dispositivo.
 */
export function forOtherPerson(subscriptions: readonly Subscription[]): HouseholdItem[] {
  const mirrored: Record<Shared, Shared> = { half: 'half', mine: 'theirs', theirs: 'mine' };
  return subscriptions.flatMap(({ id, name, amountCents, estimated, actuals, cadence, day, month, icon, color, shared }) =>
    shared
      ? [{ id, name, amountCents, ...(estimated && { estimated }), ...(actuals && { actuals }), cadence, day, month, icon, color, shared: mirrored[shared] }]
      : [],
  );
}
