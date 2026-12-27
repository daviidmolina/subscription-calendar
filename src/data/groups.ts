import { create } from 'zustand';
import { applyContent, cleanName, contentOf, mergeContent, sameContent, type Group, type GroupContent, type Member } from '@/domain/groups';
import { destroy, GroupError, groupId, newCode, pull, push, type GroupProblem } from './groupsApi';
import { newId, useApp } from './store';

/** Espera tras un cambio para enviar varios juntos. */
const SETTLE = 2_500;
/** Ritmo de consulta con la aplicación a la vista. El plan gratuito da 100.000 peticiones al día entre todos. */
const EVERY = 5 * 60_000;
const MIN_GAP = 60_000;

/** Estado de la última sincronización. Un fallo nunca impide usar la aplicación: se reintenta más tarde. */
export const useSync = create<{ busy: boolean; problems: Record<string, GroupProblem> }>(() => ({ busy: false, problems: {} }));

export const PROBLEMS: Record<GroupProblem, string> = {
  offline: 'Sin conexión. Los cambios se enviarán cuando vuelva.',
  unavailable: 'El servicio no responde ahora mismo. Se volverá a intentar.',
  closed: 'No hay ningún grupo con ese código.',
  full: 'Ahora mismo no se pueden crear más grupos.',
  too_large: 'Hay demasiados gastos en este grupo para enviarlos.',
  outdated: 'Alguien del grupo usa una versión más nueva. Cierra y vuelve a abrir la aplicación.',
};
export const problemOf = (error: unknown): GroupProblem => (error instanceof GroupError ? error.problem : 'unavailable');

export const newMember = (name: string, joined = false): Member => ({
  id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
  name: cleanName(name),
  joined,
});

const findGroup = (id: string) => useApp.getState().groups.find((g) => g.id === id);
const hasChanges = (group: Group) => !sameContent(group.base, contentOf(group, useApp.getState().subscriptions));
const itemIds = (...contents: GroupContent[]) => new Set(contents.flatMap((c) => c.items.map((item) => item.id)));

/** Una vuelta completa con un grupo: envía lo propio, recibe lo ajeno y guarda el resultado de una vez. */
async function exchange(id: string): Promise<void> {
  const group = findGroup(id);
  if (!group) return;
  const { code, base } = group;
  const local = contentOf(group, useApp.getState().subscriptions);
  let { rev } = group;
  let merged = local;
  // Con cambios propios se intenta enviar directamente; así lo normal es una sola petición.
  let mustPull = sameContent(base, local);

  for (let attempt = 0; ; attempt++) {
    if (mustPull) {
      const remote = await pull(code, rev);
      if (remote) {
        rev = remote.rev;
        merged = mergeContent(base, local, remote.content);
      }
      if (sameContent(merged, remote?.content ?? base)) break;
    }
    const next = await push(code, rev, merged);
    if (next !== null) {
      rev = next;
      break;
    }
    if (attempt === 3) throw new GroupError('unavailable');
    mustPull = true;
  }

  // Mientras tanto se ha podido editar algo o salir del grupo: se parte de lo que hay ahora.
  const { subscriptions, saveGroup, forgetGroup, showToast, toast } = useApp.getState();
  const current = findGroup(id);
  if (!current) return;
  const now = contentOf(current, subscriptions);
  const result = mergeContent(local, now, merged);
  if (!result.members.some((m) => m.id === group.me)) {
    forgetGroup(id);
    showToast(`Ya no estás en «${group.name}»`);
    return;
  }
  const changed = !sameContent(result, now);
  saveGroup(
    { ...current, name: result.name, members: result.members, rev, base: merged, syncedAt: new Date().toISOString() },
    changed ? applyContent(subscriptions, group, result, itemIds(base, local), newId) : undefined,
  );
  if (changed && !toast) showToast(`«${result.name}» actualizado`);
}

async function syncGroup(id: string): Promise<void> {
  let problem: GroupProblem | null = null;
  try {
    await exchange(id);
  } catch (error) {
    problem = problemOf(error);
    if (problem === 'closed') {
      const group = findGroup(id);
      useApp.getState().forgetGroup(id);
      if (group) useApp.getState().showToast(`«${group.name}» se ha cerrado`);
      problem = null;
    }
  }
  const { [id]: _previous, ...others } = useSync.getState().problems;
  useSync.setState({ problems: problem ? { ...others, [id]: problem } : others });
}

let running: Promise<void> | null = null;
let again = false;
let lastTry = 0;

export function syncNow(): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  if (useApp.getState().groups.length === 0) return Promise.resolve();
  const all = async () => {
    for (const { id } of useApp.getState().groups) await syncGroup(id);
  };
  running = (async () => {
    useSync.setState({ busy: true });
    try {
      do {
        again = false;
        lastTry = Date.now();
        // Con varias ventanas abiertas, solo una habla con el servidor cada vez.
        await (navigator.locks ? navigator.locks.request('al-dia-grupos', all) : all());
      } while (again);
    } finally {
      running = null;
      useSync.setState({ busy: false });
    }
  })();
  return running;
}

export async function createGroup(name: string, ownName: string): Promise<string> {
  const code = newCode();
  const me = newMember(ownName, true);
  const base: GroupContent = { name: cleanName(name), members: [me], items: [] };
  const [id, rev] = await Promise.all([groupId(code), push(code, 0, base)]);
  if (rev === null) throw new GroupError('unavailable');
  useApp.getState().saveGroup({ id, code, me: me.id, name: base.name, members: base.members, rev, base, syncedAt: new Date().toISOString() });
  return id;
}

/** Consulta un grupo antes de unirse, para que la persona elija quién es. */
export async function peekGroup(code: string): Promise<GroupContent> {
  const found = await pull(code, 0);
  if (!found) throw new GroupError('unavailable');
  return found.content;
}

/** Se une como uno de los miembros o como alguien nuevo. Devuelve los gastos que parecen estar repetidos. */
export async function joinGroup(code: string, who: { member: string } | { name: string }): Promise<{ id: string; repeated: string[] }> {
  const id = await groupId(code);
  const existing = findGroup(id);
  if (existing) return { id, repeated: [] };
  const found = await pull(code, 0);
  if (!found) throw new GroupError('unavailable');
  const { rev, content } = found;
  const added = 'name' in who ? newMember(who.name, true) : null;
  const me = added?.id ?? (who as { member: string }).member;
  const members = added ? [...content.members, added] : content.members.map((m) => (m.id === me ? { ...m, joined: true } : m));

  const { subscriptions, saveGroup } = useApp.getState();
  const group: Group = { id, code, me, name: content.name, members, rev, base: content, syncedAt: null };
  // Si ya estuvo en este grupo, conserva gastos suyos: se sustituyen por lo que haya ahora en él.
  const next = applyContent(subscriptions, group, { ...content, members }, new Set(), newId);
  saveGroup(group, next);
  void syncNow();

  const key = (name: string) => name.trim().toLocaleLowerCase('es');
  const arrived = new Set(next.filter((s) => s.shared?.group === id).map((s) => key(s.name)));
  return { id, repeated: next.filter((s) => s.shared?.group !== id && arrived.has(key(s.name))).map((s) => s.name) };
}

/** Borra el grupo de internet para todos. */
export async function closeGroup(id: string): Promise<void> {
  const group = findGroup(id);
  if (!group) return;
  try {
    await destroy(group.code);
  } catch (error) {
    if (problemOf(error) !== 'closed') throw error;
  }
  useApp.getState().forgetGroup(id);
}

/** Sincroniza al abrir, al volver, al recuperar la conexión, tras cada cambio y, a la vista, cada pocos minutos. */
export function startSync(): void {
  let timer = 0;
  const pending = () => useApp.getState().groups.some(hasChanges);
  const refresh = () => {
    if (document.visibilityState === 'visible' && Date.now() - lastTry > MIN_GAP) void syncNow();
  };
  void syncNow();
  document.addEventListener('visibilitychange', () => {
    // Al salir, lo pendiente no espera a la próxima vez.
    if (document.visibilityState === 'hidden' && pending()) void syncNow();
    else refresh();
  });
  window.addEventListener('online', () => void syncNow());
  window.setInterval(refresh, EVERY);
  useApp.subscribe((state, previous) => {
    if ((state.subscriptions === previous.subscriptions && state.groups === previous.groups) || !pending()) return;
    window.clearTimeout(timer);
    timer = window.setTimeout(() => void syncNow(), SETTLE);
  });
}
