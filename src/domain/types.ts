export type Cadence = 'monthly' | 'bimonthly' | 'quarterly' | 'semiannual' | 'yearly';

/** Quién paga un gasto común de la casa, visto desde este dispositivo. */
export type Shared = 'half' | 'mine' | 'theirs';

/** Icono de una suscripción: logotipo de marca, símbolo genérico o inicial del nombre. */
export type SubscriptionIcon =
  | { kind: 'brand'; id: string }
  | { kind: 'glyph'; id: string }
  | { kind: 'initial' };

export interface Subscription {
  id: string;
  name: string;
  /** Importe en céntimos. Nunca se guardan decimales. Siempre el recibo completo, aunque se pague entre dos. En los recibos variables es el estimado. */
  amountCents: number;
  /** El importe cambia de un recibo a otro (luz, agua…). */
  estimated?: boolean;
  /** Importes reales ya conocidos, en céntimos, por mes de cobro («2027-01»). */
  actuals?: Record<string, number>;
  /** Gasto común de la casa. Si falta, es personal. */
  shared?: Shared;
  cadence: Cadence;
  /** Día elegido por la persona (1–31). No se modifica en los meses más cortos. */
  day: number;
  /** Uno de los meses de cobro (1–12); los demás se deducen de la periodicidad. Sin efecto en los pagos mensuales. */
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
  /** Lo que paga esta persona: su parte del importe completo. */
  amountCents: number;
  /** Importe real de ese mes si se conoce; si no, el habitual. */
  fullCents: number;
  /** Verdadero mientras no se conozca el importe real de un recibo variable. */
  estimated: boolean;
}
