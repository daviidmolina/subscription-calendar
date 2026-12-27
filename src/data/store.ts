import { create } from 'zustand';
import { monthIndexOf, today, type MonthIndex } from '@/domain/date';
import type { PlainDate, Settings, Subscription, SubscriptionDraft } from '@/domain/types';
import { buildWidgetSnapshot } from '@/domain/widgetSnapshot';
import { loadAll, saveAll } from './db';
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
  subscriptions: Subscription[];
  settings: Settings;
  now: PlainDate;
  month: MonthIndex;
  toast: Toast | null;

  setMonth: (month: MonthIndex) => void;
  refreshToday: () => void;
  add: (draft: SubscriptionDraft) => void;
  update: (id: string, draft: SubscriptionDraft) => void;
  setPaused: (id: string, paused: boolean) => void;
  remove: (id: string) => void;
  replaceAll: (subscriptions: Subscription[], message: string, demo?: boolean) => void;
  startDemo: () => void;
  startEmpty: () => void;
  changeSettings: (settings: Partial<Settings>) => void;
  showToast: (message: string, undo?: () => void) => void;
  dismissToast: () => void;
}

const DEFAULTS: Settings = { theme: 'auto', motion: 'auto', widgetDesign: 'papel', onboarded: false, demo: false };

const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('al-dia');
/** `randomUUID` solo existe en contextos seguros; al probar por red local no está disponible. */
const newId = () => crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
let toastId = 0;
let saving: Promise<void> = Promise.resolve();

export const useApp = create<State>((set, get) => {
  /** Aplica un cambio, lo guarda y avisa a las demás ventanas abiertas. */
  const commit = (change: Partial<Pick<State, 'subscriptions' | 'settings'>>) => {
    set(change);
    const { subscriptions, settings } = get();
    saving = saving
      .then(() => saveAll(subscriptions, settings))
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
    subscriptions: [],
    settings: DEFAULTS,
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
    },
    update: (id, draft) => {
      commit({ subscriptions: get().subscriptions.map((s) => (s.id === id ? { ...s, ...draft } : s)) });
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
      get().showToast(`Has eliminado ${removed.name}`, () => {
        commit({ subscriptions: get().subscriptions.toSpliced(position, 0, removed) });
      });
    },
    replaceAll: (subscriptions, message, demo = false) => {
      const { subscriptions: previous, settings } = get();
      commit({ subscriptions, settings: { ...settings, onboarded: true, demo } });
      get().showToast(message, () => commit({ subscriptions: previous, settings: { ...get().settings, demo: settings.demo } }));
    },
    startDemo: () => {
      commit({ subscriptions: demoSubscriptions(get().now), settings: { ...get().settings, onboarded: true, demo: true } });
    },
    startEmpty: () => commit({ subscriptions: [], settings: { ...get().settings, onboarded: true, demo: false } }),
    changeSettings: (settings) => commit({ settings: { ...get().settings, ...settings } }),

    showToast: (message, undo) => set({ toast: { id: ++toastId, message, undo } }),
    dismissToast: () => set({ toast: null }),
  };
});

export async function hydrate(): Promise<void> {
  try {
    const { subscriptions, settings } = await loadAll();
    useApp.setState({ subscriptions, settings: { ...DEFAULTS, ...settings }, ready: true, storageOk: true });
  } catch {
    useApp.setState({ ready: true, storageOk: false });
  }
}

channel?.addEventListener('message', () => void hydrate());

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
