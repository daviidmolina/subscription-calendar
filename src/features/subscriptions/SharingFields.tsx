import { Check, Minus, Plus, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useApp } from '@/data/store';
import { isPaid, MAX_PARTS, ownCents, partOf, weightOf, type Group } from '@/domain/groups';
import { formatDay } from '@/domain/date';
import { formatEuros } from '@/domain/money';
import type { PlainDate, SharedPlan } from '@/domain/types';
import { Button, Disclosure, PickButton, Segmented } from '@/ui/controls';
import { usePanels } from '@/ui/panels';

/** Lo que se decide en el formulario; la parte propia se calcula al guardar. */
export type Sharing = Pick<SharedPlan, 'group' | 'payer' | 'shares'>;

export function planOf(sharing: Sharing | null, groups: readonly Group[], previous: SharedPlan | undefined, paid: SharedPlan['paid']): SharedPlan | undefined {
  if (!sharing) return undefined;
  const group = groups.find((g) => g.id === sharing.group);
  // Gasto de un grupo al que ya no se pertenece: se conserva tal cual por si se vuelve a entrar.
  if (!group) return previous;
  const { payer, shares } = sharing;
  const same = previous?.group === group.id;
  return {
    group: group.id,
    ...(payer && { payer }),
    ...(shares && { shares }),
    ...(same && paid && { paid }),
    part: partOf(group.members, group.me, shares),
  };
}

interface Props {
  value: Sharing | null;
  onChange: (value: Sharing | null) => void;
  previous?: SharedPlan;
  /** Importe completo del cobro que se está viendo. */
  fullCents: number;
  /** Cobro en el que se puede marcar quién ha pagado ya. */
  charge: { date: PlainDate; key: string } | null;
  paidChanges: Record<string, boolean>;
  onPaid: (member: string, paid: boolean) => void;
}

export function SharingFields({ value, onChange, previous, fullCents, charge, paidChanges, onPaid }: Props) {
  const groups = useApp((s) => s.groups);
  const open = usePanels((s) => s.open);
  const [wanted, setWanted] = useState(false);
  const [row, setRow] = useState<'split' | 'payer' | 'paid' | null>(null);
  const group = groups.find((g) => g.id === value?.group);
  const toggle = (id: typeof row) => setRow(row === id ? null : id);

  const share = (g: Group) => onChange(previous?.group === g.id ? previous : { group: g.id, payer: g.me });
  useEffect(() => {
    // Tras crear el primer grupo desde aquí, se elige solo.
    if (!value && wanted && groups[0]) share(groups[0]);
  });
  const type = (
    <Segmented
      label="Tipo de gasto"
      value={value || wanted ? 'shared' : 'personal'}
      onChange={(next) => {
        setWanted(next === 'shared');
        if (next === 'personal') onChange(null);
        else if (groups[0]) share(groups[0]);
      }}
      options={[{ value: 'personal', label: 'Personal' }, { value: 'shared', label: 'Compartido' }]}
    />
  );
  if (!value) {
    return (
      <>
        {type}
        {wanted && groups.length === 0 && (
          <div className="rounded-2xl bg-fill p-4">
            <p className="pb-3 text-[14px] leading-snug text-ink-2">Para repartir un gasto necesitas un grupo, por ejemplo «Casa» o «Spotify».</p>
            <Button className="w-full" onClick={() => open({ type: 'groups' })}><Users size={17} />Crear o unirme a un grupo</Button>
          </div>
        )}
      </>
    );
  }
  if (!group) {
    return (
      <>
        {type}
        <p className="px-4 text-[14px] leading-snug text-ink-2">Es de un grupo en el que ya no estás. Se conserva tu parte. Vuelve a unirte con su código o pásalo a personal.</p>
      </>
    );
  }

  const { members, me } = group;
  const { shares } = value;
  const cents = (id: string) => ownCents({ shared: { group: group.id, part: partOf(members, id, shares) } }, fullCents);
  const nameOf = (id: string) => (id === me ? 'Tú' : (members.find((m) => m.id === id)?.name ?? '—'));
  const total = members.reduce((sum, m) => sum + weightOf(shares, m.id), 0);
  const setWeight = (id: string, weight: number) => {
    const next = Object.fromEntries(members.map((m) => [m.id, m.id === id ? weight : weightOf(shares, m.id)]));
    // Todas las partes iguales equivale a no ajustar nada, y así cuenta también a quien llegue después.
    onChange({ ...value, shares: new Set(Object.values(next)).size === 1 ? undefined : next });
  };
  const payer = members.find((m) => m.id === value.payer);
  const debtors = members.filter((m) => m.id !== payer?.id && weightOf(shares, m.id) > 0);
  const hasPaid = (id: string) => paidChanges[id] ?? (!!previous && !!charge && isPaid(previous, charge.key, id));
  const showPaid = charge && previous?.group === group.id && payer && debtors.length > 0;

  return (
    <>
      {type}
      {groups.length > 1 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Grupo">
          {groups.map((g) => (
            <button
              key={g.id}
              type="button"
              aria-pressed={g.id === group.id}
              onClick={() => g.id !== group.id && share(g)}
              className={`press min-h-10 max-w-full truncate rounded-full px-4 text-[15px] font-medium ${g.id === group.id ? 'bg-solid text-on-solid' : 'bg-fill'}`}
            >
              {g.name}
            </button>
          ))}
        </div>
      )}
      <Disclosure label="Tu parte" value={<span className="tnum">{formatEuros(cents(me))}</span>} open={row === 'split'} onToggle={() => toggle('split')}>
        <p className="px-1 pb-2 text-[14px] leading-snug text-ink-2">
          {shares ? 'Quien tiene más partes paga más. Con 0 no paga.' : 'A partes iguales. Cambia las partes de alguien para ajustarlo.'}
        </p>
        <ul>
          {members.map((m) => {
            const weight = weightOf(shares, m.id);
            return (
              <li key={m.id} className="flex min-h-12 items-center gap-2 px-1">
                <span className="min-w-0 flex-1 truncate text-[16px]">{nameOf(m.id)}</span>
                <span className="tnum text-[15px] text-ink-2">{formatEuros(cents(m.id))}</span>
                <span className="flex items-center" role="group" aria-label={`Partes de ${nameOf(m.id)}`}>
                  <button type="button" aria-label={`Quitar una parte a ${nameOf(m.id)}`} disabled={weight === 0 || total === 1} onClick={() => setWeight(m.id, weight - 1)} className="press grid size-11 place-items-center disabled:opacity-30"><Minus size={17} /></button>
                  <span className="tnum min-w-5 text-center text-[16px] font-medium" aria-live="polite">{weight}</span>
                  <button type="button" aria-label={`Añadir una parte a ${nameOf(m.id)}`} disabled={weight === MAX_PARTS} onClick={() => setWeight(m.id, weight + 1)} className="press grid size-11 place-items-center disabled:opacity-30"><Plus size={17} /></button>
                </span>
              </li>
            );
          })}
        </ul>
      </Disclosure>
      <Disclosure label="Paga el recibo" value={<span className="block max-w-[150px] truncate">{payer ? nameOf(payer.id) : 'Sin indicar'}</span>} open={row === 'payer'} onToggle={() => toggle('payer')}>
        <div className="grid grid-cols-2 gap-1" role="group" aria-label="Quién paga el recibo">
          {members.map((m) => (
            <PickButton key={m.id} selected={m.id === payer?.id} label={nameOf(m.id)} onClick={() => onChange({ ...value, payer: m.id })}>
              <span className="block truncate px-2">{nameOf(m.id)}</span>
            </PickButton>
          ))}
        </div>
      </Disclosure>
      {showPaid && (
        <Disclosure label="Han pagado su parte" value={`${debtors.filter((m) => hasPaid(m.id)).length} de ${debtors.length}`} open={row === 'paid'} onToggle={() => toggle('paid')}>
          <p className="px-1 pb-1 text-[14px] leading-snug text-ink-2">Cobro del {formatDay(charge.date)}. En el siguiente se empieza de nuevo.</p>
          <ul>
            {debtors.map((m) => {
              const paid = hasPaid(m.id);
              return (
                <li key={m.id}>
                  <button type="button" role="checkbox" aria-checked={paid} onClick={() => onPaid(m.id, !paid)} className="flex min-h-12 w-full items-center gap-3 px-1 text-left">
                    <span className={`grid size-6 flex-none place-items-center rounded-full ${paid ? 'bg-solid text-on-solid' : 'border-[1.5px] border-ink-3'}`}>{paid && <Check size={15} strokeWidth={3} />}</span>
                    <span className="min-w-0 flex-1 truncate text-[16px]">{nameOf(m.id)}</span>
                    <span className="tnum text-[15px] text-ink-2">{formatEuros(cents(m.id))}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </Disclosure>
      )}
    </>
  );
}
