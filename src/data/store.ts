import { create } from 'zustand';
import { monthIndexOf, today, type MonthIndex } from '@/domain/date';
import { applyContent, contentOf, type Group } from '@/domain/groups';
import type { PlainDate, Settings, Subscription, SubscriptionDraft } from '@/domain/types';
import { buildWidgetSnapshot } from '@/domain/widgetSnapshot';
import { loadAll, protectStorage, saveAll } from './db';
import { demoSubscriptions } from './demo';

export interface Toast {
  id: number;
  message: string;
  undo?: () => void;
}

interface State {
  ready: boolean;
  /** Falso si el navegador impide guardar (por ejemplo, en algunos modos privados). */
  storageOk: boolean;
  /** Los datos guardados no se han podido leer. Mientras dure, no se escribe nada encima de ellos. */
  loadFailed: boolean;
  subscriptions: Subscription[];
  settings: Settings;
  /** Grupos con los que se sincronizan gastos. */
  groups: Group[];
  now: PlainDate;
  month: MonthIndex;
  toast: Toast | null;

  setMonth: (month: MonthIndex) => void;
  refreshToday: () => void;
  add: (draft: SubscriptionDraft) => void;
  update: (id: string, draft: SubscriptionDraft) => void;
  setPaused: (id: string, paused: boolean) => void;
  remove: (id: string) => void;
  replaceAll: (subscriptions: Subscription[], message: string, options?: { demo?: boolean; keepGroups?: boolean }) => void;
  startDemo: () => void;
  startEmpty: () => void;
  changeSettings: (settings: Partial<Settings>) => void;
  /** Añade o sustituye un grupo y, si se indican, los gastos que han llegado de él, en una sola operación. */
  saveGroup: (group: Group, subscriptions?: Subscription[]) => void;
  /** Cambia el nombre o las personas de un grupo y recalcula la parte propia de sus gastos. */
  editGroup: (id: string, change: Partial<Pick<Group, 'name' | 'members'>>) => void;
  /** Deja de sincronizar un grupo. Sus gastos se quedan con la parte propia y encajan si se vuelve a entrar. */
  forgetGroup: (id: string) => void;
  showToast: (message: string, undo?: () => void) => void;
  dismissToast: () => void;
}

const DEFAULTS: Settings = { theme: 'auto', motion: 'auto', widgetDesign: 'papel', onboarded: false, demo: false };

const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('al-dia');
/** `randomUUID` solo existe en contextos seguros; al probar por red local no está disponible. */
export const newId = () => crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
let toastId = 0;
let saving: Promise<void> = Promise.resolve();
/** Cuenta los cambios de esta ventana, para que una lectura más lenta nunca los pise. */
let revision = 0;
/** Se resuelve cuando no queda nada por guardar. */
export const saved = () => saving;

export const useApp = create<State>((set, get) => {
  /** Aplica un cambio, lo guarda y avisa a las demás ventanas abiertas. */
  const commit = (change: Partial<Pick<State, 'subscriptions' | 'settings' | 'groups'>>) => {
    set(change);
    revision++;
    // Sin haber leído lo que había, guardar lo borraría.
    if (get().loadFailed) return;
    const { subscriptions, settings, groups } = get();
    saving = saving
      .then(() => saveAll(subscriptions, settings, groups))
      .then(() => {
        set({ storageOk: true });
        channel?.postMessage('changed');
      })
      .catch(() => set({ storageOk: false }));
  };

  const now = today();
  return {
    ready: false,
    storageOk: true,
    loadFailed: false,
    subscriptions: [],
    settings: DEFAULTS,
    groups: [],
    now,
    month: monthIndexOf(now),
    toast: null,

    setMonth: (month) => set({ month }),
    refreshToday: () => {
      const next = today();
      const { now: current, month } = get();
      if (next.day === current.day && next.month === current.month && next.year === current.year) return;
      // Si se estaba viendo el mes en curso, se acompaña el cambio de mes.
      set({ now: next, month: month === monthIndexOf(current) ? monthIndexOf(next) : month });
    },

    add: (draft) => {
      const subscription: Subscription = {
        ...draft,
        id: newId(),
        paused: false,
        createdAt: new Date().toISOString(),
      };
      commit({ subscriptions: [...get().subscriptions, subscription] });
      get().showToast(`Has añadido ${draft.name}`);
      if (!get().settings.demo) void protectStorage();
    },
    update: (id, draft) => {
      // Al entrar en un grupo estrena identificador: el antiguo puede existir en otro móvil, por ejemplo tras pasarse una copia.
      const move = (s: Subscription) => (draft.shared && draft.shared.group !== s.shared?.group ? { id: newId() } : {});
      commit({ subscriptions: get().subscriptions.map((s) => (s.id === id ? { ...s, ...draft, ...move(s) } : s)) });
      get().showToast('Cambios guardados');
    },
    setPaused: (id, paused) => {
      const target = get().subscriptions.find((s) => s.id === id);
      if (!target) return;
      commit({ subscriptions: get().subscriptions.map((s) => (s.id === id ? { ...s, paused } : s)) });
      get().showToast(paused ? `${target.name} en pausa` : `Has reactivado ${target.name}`, () => {
        commit({ subscriptions: get().subscriptions.map((s) => (s.id === id ? { ...s, paused: !paused } : s)) });
      });
    },
    remove: (id) => {
      const position = get().subscriptions.findIndex((s) => s.id === id);
      const removed = get().subscriptions[position];
      if (!removed) return;
      commit({ subscriptions: get().subscriptions.filter((s) => s.id !== id) });
      get().showToast(`Has eliminado ${removed.name}${get().groups.some((g) => g.id === removed.shared?.group) ? ' para todos' : ''}`, () => {
        commit({ subscriptions: get().subscriptions.toSpliced(position, 0, removed) });
      });
    },
    replaceAll: (subscriptions, message, { demo = false, keepGroups = false } = {}) => {
      const { subscriptions: previous, settings, groups } = get();
      const kept = keepGroups ? groups : [];
      const isKept = (s: Subscription) => kept.some((g) => g.id === s.shared?.group);
      // Una copia antigua no debe deshacer lo que el grupo ha cambiado después: lo de los grupos se queda como está.
      const list = [...subscriptions.filter((s) => !isKept(s)), ...previous.filter(isKept)];
      commit({ subscriptions: list, settings: { ...settings, onboarded: true, demo }, groups: kept });
      get().showToast(message, () => commit({ subscriptions: previous, settings: { ...get().settings, demo: settings.demo }, groups }));
    },
    startDemo: () => {
      commit({ subscriptions: demoSubscriptions(get().now), settings: { ...get().settings, onboarded: true, demo: true } });
    },
    startEmpty: () => commit({ subscriptions: [], settings: { ...get().settings, onboarded: true, demo: false } }),
    changeSettings: (settings) => commit({ settings: { ...get().settings, ...settings } }),
    saveGroup: (group, subscriptions = get().subscriptions) => {
      const { groups } = get();
      const exists = groups.some((g) => g.id === group.id);
      commit({ groups: exists ? groups.map((g) => (g.id === group.id ? group : g)) : [...groups, group], subscriptions });
    },
    editGroup: (id, change) => {
      const { groups, subscriptions, saveGroup } = get();
      const group = groups.find((g) => g.id === id);
      if (!group) return;
      const next = { ...group, ...change };
      saveGroup(next, applyContent(subscriptions, next, contentOf(next, subscriptions), new Set(), newId));
    },
    forgetGroup: (id) => commit({ groups: get().groups.filter((g) => g.id !== id) }),

    showToast: (message, undo) => set({ toast: { id: ++toastId, message, undo } }),
    dismissToast: () => set({ toast: null }),
  };
});

export async function hydrate(): Promise<void> {
  try {
    for (;;) {
      await saving;
      const before = revision;
      const { subscriptions, settings, groups } = await loadAll();
      if (before !== revision) continue;
      useApp.setState({ subscriptions, settings: { ...DEFAULTS, ...settings }, groups, ready: true, storageOk: true, loadFailed: false });
      if (subscriptions.length > 0 && !settings.demo) void protectStorage();
      return;
    }
  } catch {
    // Si ya se había leído antes, lo que hay en pantalla sigue siendo válido.
    if (!useApp.getState().ready) useApp.setState({ ready: true, storageOk: false, loadFailed: true });
  }
}

channel?.addEventListener('message', () => {
  if (!useApp.getState().loadFailed) void hydrate();
});

declare global {
  interface Window {
    /** Puente opcional que aporta la envoltura nativa. Consulta docs/WIDGETS-NATIVOS.md. */
    AlDiaWidgets?: { update: (snapshotJson: string) => void };
  }
}

/** Entrega los datos de los widgets a la envoltura nativa cada vez que cambian. */
export function publishWidgets(): void {
  if (!window.AlDiaWidgets) return;
  const send = () => {
    const { ready, subscriptions, now, settings } = useApp.getState();
    if (ready) window.AlDiaWidgets?.update(JSON.stringify(buildWidgetSnapshot(subscriptions, now, settings.widgetDesign)));
  };
  send();
  useApp.subscribe((state, previous) => {
    if (state.subscriptions !== previous.subscriptions || state.now !== previous.now || state.settings !== previous.settings || state.ready !== previous.ready) send();
  });
}
