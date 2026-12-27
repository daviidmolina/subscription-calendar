export type Cadence = 'monthly' | 'yearly';

/** Icono de una suscripción: logotipo de marca, símbolo genérico o inicial del nombre. */
export type SubscriptionIcon =
  | { kind: 'brand'; id: string }
  | { kind: 'glyph'; id: string }
  | { kind: 'initial' };

export interface Subscription {
  id: string;
  name: string;
  /** Importe en céntimos. Nunca se guardan decimales. */
  amountCents: number;
  cadence: Cadence;
  /** Día elegido por la persona (1–31). No se modifica en los meses más cortos. */
  day: number;
  /** Mes de renovación (1–12). Solo tiene efecto en los pagos anuales. */
  month: number;
  icon: SubscriptionIcon;
  /** Color identificativo en formato #rrggbb. */
  color: string;
  paused: boolean;
  createdAt: string;
}

export type SubscriptionDraft = Omit<Subscription, 'id' | 'createdAt' | 'paused'>;

export type ThemePreference = 'auto' | 'light' | 'dark';
/** `auto` respeta «Reducir movimiento» del dispositivo. */
export type MotionPreference = 'auto' | 'full' | 'reduced';
export type WidgetDesign = 'papel' | 'tinta' | 'rojo';

export interface Settings {
  theme: ThemePreference;
  motion: MotionPreference;
  widgetDesign: WidgetDesign;
  onboarded: boolean;
  demo: boolean;
}

/** Fecha de calendario sin hora ni zona horaria. `month` va de 1 a 12. */
export interface PlainDate {
  year: number;
  month: number;
  day: number;
}

export interface Charge {
  subscription: Subscription;
  date: PlainDate;
}
