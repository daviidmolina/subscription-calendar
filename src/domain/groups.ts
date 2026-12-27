import { readSubscription } from './backup';
import type { SharedPlan, Subscription, SubscriptionDraft } from './types';

export interface Member {
  /** Empieza por el momento de creación, así que ordenar por él conserva el orden en que se añadieron. */
  id: string;
  name: string;
  /** Alguien usa ya la aplicación con este nombre. */
  joined: boolean;
}

/** Un gasto común tal como viaja: sin punto de vista ni datos propios de cada dispositivo. */
export type GroupItem = Pick<
  Subscription,
  'id' | 'name' | 'amountCents' | 'estimated' | 'actuals' | 'cadence' | 'day' | 'month' | 'icon' | 'color' | 'paused'
> & Pick<SharedPlan, 'payer' | 'shares' | 'paid'>;

/** Todo lo que comparte un grupo. Es lo único que se envía, siempre cifrado. */
export interface GroupContent {
  name: string;
  members: Member[];
  items: GroupItem[];
}

/** Grupo al que pertenece este dispositivo. Los gastos están en la lista general, marcados con su `id`. */
export interface Group {
  /** Se deduce del código, sin revelarlo: al volver a unirse, los gastos encajan con los que ya había. */
  id: string;
  code: string;
  /** Cuál de los miembros es esta persona. */
  me: string;
  name: string;
  members: Member[];
  /** Versión del servidor a la que corresponde `base`. */
  rev: number;
  /** Lo último que se sabe que tienen todos. Permite distinguir quién ha cambiado qué. */
  base: GroupContent;
  syncedAt: string | null;
}

export const MAX_MEMBERS = 20;
export const MAX_PARTS = 99;

/* ---------- Reparto ---------- */

export const weightOf = (shares: SharedPlan['shares'], member: string) => (shares ? (shares[member] ?? 0) : 1);

/**
 * Tramo del importe que toca a `me`, como [desde, hasta, total] en partes. Los tramos de todos son contiguos,
 * de modo que al redondear cada extremo las partes siempre suman el recibo exacto.
 */
export function partOf(members: readonly Member[], me: string, shares: SharedPlan['shares']): SharedPlan['part'] {
  const order = [...members].sort((x, y) => (x.id < y.id ? -1 : 1));
  // Si quienes pagaban ya no están en el grupo, se reparte entre los que quedan.
  const usable = order.some((m) => weightOf(shares, m.id) > 0) ? shares : undefined;
  let total = 0;
  let part: [number, number] = [0, 0];
  for (const { id } of order) {
    const from = total;
    total += weightOf(usable, id);
    if (id === me) part = [from, total];
  }
  return [...part, Math.max(total, 1)];
}

/** Lo que paga esta persona de un importe completo. */
export function ownCents({ shared }: Pick<Subscription, 'shared'>, fullCents: number): number {
  if (!shared) return fullCents;
  const [from, to, total] = shared.part;
  return Math.floor((fullCents * to) / total) - Math.floor((fullCents * from) / total);
}

/** ¿Pone dinero esta persona? Lo que pagan solo los demás se ve en el calendario, pero no suma. */
export const isOwnCost = ({ shared }: Pick<Subscription, 'shared'>) => !shared || shared.part[1] > shared.part[0];

export const isPaid = (shared: SharedPlan, month: string, member: string) => shared.paid?.[`${month}|${member}`] === 1;

/** Aplica marcas de pagado a un cobro. De paso olvida las de hace más de un año, que solo ocuparían sitio. */
export function markPaid(paid: SharedPlan['paid'], month: string, changes: Record<string, boolean>): SharedPlan['paid'] {
  const oldest = `${Number(month.slice(0, 4)) - 1}${month.slice(4)}`;
  const result = Object.fromEntries(Object.entries(paid ?? {}).filter(([key]) => key.slice(0, 7) >= oldest));
  for (const [member, value] of Object.entries(changes)) {
    if (value) result[`${month}|${member}`] = 1;
    else delete result[`${month}|${member}`];
  }
  return Object.keys(result).length ? result : undefined;
}

/* ---------- Comparación ---------- */

const byKey = (x: string, y: string) => (x < y ? -1 : 1);
const sortRecord = <T extends number>(record: Record<string, T> | undefined): Record<string, T> | undefined => {
  const entries = Object.entries(record ?? {}).sort(([x], [y]) => byKey(x, y));
  return entries.length ? Object.fromEntries(entries) : undefined;
};

/** Forma única de cada gasto. También es el filtro de privacidad: lo que no se nombra aquí no se envía. */
function normalizeItem(item: GroupItem): GroupItem {
  const { id, name, amountCents, estimated, cadence, day, month, icon, color, paused, payer } = item;
  const actuals = sortRecord(item.actuals);
  const shares = sortRecord(item.shares);
  const paid = sortRecord(item.paid);
  return {
    id, name, amountCents,
    ...(estimated && { estimated }),
    ...(actuals && { actuals }),
    cadence, day, month,
    icon: icon.kind === 'initial' ? { kind: 'initial' } : { kind: icon.kind, id: icon.id },
    color, paused,
    ...(payer && { payer }),
    ...(shares && { shares }),
    ...(paid && { paid }),
  };
}
const normalize = ({ name, members, items }: GroupContent): GroupContent => ({
  name,
  members: members.map((m) => ({ id: m.id, name: m.name, joined: m.joined })).sort((x, y) => byKey(x.id, y.id)),
  items: items.map(normalizeItem).sort((x, y) => byKey(x.id, y.id)),
});

const same = (x: unknown, y: unknown) => JSON.stringify(x ?? null) === JSON.stringify(y ?? null);
export const sameContent = (x: GroupContent, y: GroupContent) => same(normalize(x), normalize(y));

/** Lo que este dispositivo aporta a un grupo. Los gastos personales y los de otros grupos quedan fuera. */
export const contentOf = ({ id, name, members }: Pick<Group, 'id' | 'name' | 'members'>, subscriptions: readonly Subscription[]): GroupContent =>
  normalize({
    name,
    members,
    items: subscriptions.flatMap((s) => (s.shared?.group === id ? [{ ...s, payer: s.shared.payer, shares: s.shared.shares, paid: s.shared.paid }] : [])),
  });

/* ---------- Unión de cambios ---------- */

/** Campos que cambian juntos: mezclar el día de una persona con el mes de otra no tendría sentido. */
const ITEM_FIELDS: (keyof GroupItem)[][] = [['name'], ['amountCents'], ['estimated'], ['cadence', 'day', 'month'], ['icon', 'color'], ['paused'], ['payer'], ['shares']];
const MEMBER_FIELDS: (keyof Member)[][] = [['name'], ['joined']];

function mergeFields<T extends object>(fields: (keyof T)[][], base: T, local: T, remote: T): T {
  const result = { ...remote };
  for (const group of fields) {
    if (group.every((key) => same(local[key], base[key]))) continue;
    for (const key of group) result[key] = local[key];
  }
  return result;
}

const DRAFT_FIELDS: (keyof SubscriptionDraft)[][] = [['name'], ['amountCents'], ['estimated'], ['cadence', 'day', 'month'], ['icon', 'color']];

/**
 * Aplica solo lo que se ha tocado en el formulario. Con él abierto puede llegar un cambio de otra persona del grupo,
 * y guardar lo demás tal como estaba al abrirlo lo desharía. Reparto e importes reales se deciden aparte.
 */
export function rebaseDraft(opened: SubscriptionDraft, current: SubscriptionDraft, draft: SubscriptionDraft): SubscriptionDraft {
  const plain = ({ name, amountCents, estimated, cadence, day, month, icon, color }: SubscriptionDraft): SubscriptionDraft => ({
    name, amountCents, estimated: !!estimated, cadence, day, month, icon, color,
  });
  // En un pago mensual el mes no significa nada: que el formulario proponga otro no es un cambio.
  const month = opened.cadence === 'monthly' && draft.cadence === 'monthly' ? opened.month : draft.month;
  return { ...mergeFields(DRAFT_FIELDS, plain(opened), plain({ ...draft, month }), plain(current)), actuals: draft.actuals, shared: draft.shared };
}

/** Une anotación a anotación: el importe de enero de una persona no pisa el de febrero de otra. */
function mergeRecord<T extends number>(base: Record<string, T> = {}, local: Record<string, T> = {}, remote: Record<string, T> = {}): Record<string, T> {
  const result = { ...remote };
  for (const key of new Set([...Object.keys(base), ...Object.keys(local)])) {
    const value = local[key];
    if (value === base[key]) continue;
    if (value === undefined) delete result[key];
    else result[key] = value;
  }
  return result;
}

const mergeItem = (base: GroupItem, local: GroupItem, remote: GroupItem): GroupItem =>
  normalizeItem({
    ...mergeFields(ITEM_FIELDS, base, local, remote),
    actuals: mergeRecord(base.actuals, local.actuals, remote.actuals),
    paid: mergeRecord(base.paid, local.paid, remote.paid),
  });

function mergeList<T extends { id: string }>(base: T[], local: T[], remote: T[], merge: (base: T, local: T, remote: T) => T): T[] {
  const [b, l, r] = [base, local, remote].map((list) => new Map(list.map((x) => [x.id, x]))) as [Map<string, T>, Map<string, T>, Map<string, T>];
  return [...new Set([...r.keys(), ...l.keys()])].flatMap((id) => {
    const [was, mine, theirs] = [b.get(id), l.get(id), r.get(id)];
    if (mine && theirs) return [was ? merge(was, mine, theirs) : theirs];
    const only = (mine ?? theirs)!;
    // Falta en un lado: o se ha borrado sin que el otro lo tocara, o es nuevo o está editado y se conserva.
    return was && same(was, only) ? [] : [only];
  });
}

/**
 * Une los cambios de todos partiendo de lo último que tenían en común, sin depender de la hora de cada móvil.
 * Si uno borra y otro edita, gana la edición; si dos cambian el mismo dato, vale el último en sincronizar.
 */
export function mergeContent(base: GroupContent, local: GroupContent, remote: GroupContent): GroupContent {
  const [b, l, r] = [normalize(base), normalize(local), normalize(remote)];
  return normalize({
    name: b.name && l.name !== b.name ? l.name : r.name,
    members: mergeList(b.members, l.members, r.members, (...three) => mergeFields(MEMBER_FIELDS, ...three)),
    items: mergeList(b.items, l.items, r.items, mergeItem),
  });
}

/**
 * Lleva el contenido de un grupo a la lista de este dispositivo y recalcula la parte propia. Nunca borra ni sustituye
 * un gasto personal o de otro grupo: si coincide el identificador, el que ya estaba pasa a tener uno nuevo.
 */
export function applyContent(
  subscriptions: readonly Subscription[],
  group: Pick<Group, 'id' | 'me'>,
  { members, items }: GroupContent,
  known: ReadonlySet<string>,
  newId: () => string,
): Subscription[] {
  const pending = new Map(items.map((item) => [item.id, item]));
  const toLocal = ({ payer, shares, paid, ...item }: GroupItem, createdAt: string): Subscription => ({
    ...item,
    shared: { group: group.id, ...(payer && { payer }), ...(shares && { shares }), ...(paid && { paid }), part: partOf(members, group.me, shares) },
    createdAt,
  });
  const result: Subscription[] = [];
  for (const s of subscriptions) {
    const item = pending.get(s.id);
    const inGroup = s.shared?.group === group.id;
    if (item && (inGroup || (!s.shared && known.has(s.id)))) {
      pending.delete(s.id);
      result.push(toLocal(item, s.createdAt));
    } else if (!inGroup) {
      result.push(item ? { ...s, id: newId() } : s);
    }
  }
  const now = new Date().toISOString();
  return [...result, ...[...pending.values()].map((item) => toLocal(item, now))];
}

/* ---------- Lectura de datos ajenos ---------- */

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const isId = (value: unknown): value is string => typeof value === 'string' && value.length > 0 && value.length <= 64;
export const cleanName = (value: string, max = 30) => value.trim().replace(/\s+/g, ' ').slice(0, max).trim();

function readShares(value: unknown): Record<string, number> | undefined {
  if (!isRecord(value)) return undefined;
  const entries = Object.entries(value).filter((e): e is [string, number] => isId(e[0]) && Number.isInteger(e[1]) && (e[1] as number) >= 0 && (e[1] as number) <= MAX_PARTS);
  return entries.length ? Object.fromEntries(entries) : undefined;
}

function readPaid(value: unknown): Record<string, 1> | undefined {
  if (!isRecord(value)) return undefined;
  const keys = Object.keys(value).filter((key) => /^\d{4}-(0[1-9]|1[0-2])\|.{1,64}$/.test(key) && value[key] === 1);
  return keys.length ? Object.fromEntries(keys.map((key) => [key, 1])) : undefined;
}

export function readShared(value: unknown): SharedPlan | undefined {
  if (!isRecord(value) || !isId(value.group) || !Array.isArray(value.part) || value.part.length !== 3) return undefined;
  const [from, to, total] = value.part as number[];
  if (!value.part.every(Number.isSafeInteger) || from! < 0 || to! < from! || total! < Math.max(to!, 1)) return undefined;
  const shares = readShares(value.shares);
  const paid = readPaid(value.paid);
  return { group: value.group, ...(isId(value.payer) && { payer: value.payer }), ...(shares && { shares }), ...(paid && { paid }), part: [from!, to!, total!] };
}

/** Valida lo recibido. Devuelve `null` si algo no se entiende, para no borrar por error lo que falte. */
export function readContent(value: unknown): GroupContent | null {
  if (!isRecord(value) || typeof value.name !== 'string' || !Array.isArray(value.members) || !Array.isArray(value.items)) return null;
  const members = value.members.map((m): Member | null =>
    isRecord(m) && isId(m.id) && typeof m.name === 'string' && cleanName(m.name) ? { id: m.id, name: cleanName(m.name), joined: m.joined === true } : null,
  );
  const items = value.items.map((raw): GroupItem | null => {
    const s = readSubscription(raw);
    if (!s) return null;
    return { ...s, payer: isId(raw.payer) ? raw.payer : undefined, shares: readShares(raw.shares), paid: readPaid(raw.paid) };
  });
  if (members.some((m) => !m) || items.some((i) => !i)) return null;
  return normalize({ name: cleanName(value.name), members: members as Member[], items: items as GroupItem[] });
}

export function readGroup(value: unknown): Group | null {
  if (!isRecord(value) || !isId(value.id) || !isId(value.code) || !isId(value.me) || !Number.isSafeInteger(value.rev)) return null;
  const base = readContent(value.base);
  const own = readContent({ name: value.name, members: value.members, items: [] });
  if (!base || !own) return null;
  return {
    id: value.id, code: value.code, me: value.me, name: own.name, members: own.members, rev: value.rev as number, base,
    syncedAt: typeof value.syncedAt === 'string' ? value.syncedAt : null,
  };
}
