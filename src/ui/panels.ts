import { create } from 'zustand';
import { useApp } from '@/data/store';
import type { MonthIndex } from '@/domain/date';
import type { PlainDate } from '@/domain/types';

/** Paneles que pueden abrirse. Se apilan: el formulario se abre encima del día o de la lista. */
export type Panel =
  | { type: 'day'; date: PlainDate }
  | { type: 'month' }
  | { type: 'manage' }
  | { type: 'settings' }
  | { type: 'groups' }
  | { type: 'group'; id: string }
  | { type: 'catalog' }
  | { type: 'form'; subscriptionId?: string; name?: string; serviceId?: string; billId?: string; /** Mes del recibo que se está viendo. */ month?: MonthIndex };

interface PanelState {
  panels: Panel[];
  open: (panel: Panel) => void;
  close: (type: Panel['type']) => void;
  closeAll: () => void;
}

export const usePanels = create<PanelState>((set) => ({
  panels: [],
  open: (panel) => {
    // Un aviso anterior no debe tapar los controles del panel que se abre.
    useApp.getState().dismissToast();
    set((s) => ({ panels: [...s.panels.filter((p) => p.type !== panel.type), panel] }));
  },
  close: (type) => set((s) => ({ panels: s.panels.filter((p) => p.type !== type) })),
  closeAll: () => set({ panels: [] }),
}));

export const usePanel = <T extends Panel['type']>(type: T) =>
  usePanels((s) => s.panels.find((p) => p.type === type) as Extract<Panel, { type: T }> | undefined);
