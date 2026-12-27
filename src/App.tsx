import { CalendarDays, ChartNoAxesColumn, LayoutGrid, List, Moon, Plus, Settings2, Sun, type LucideIcon } from 'lucide-react';
import { MotionConfig } from 'motion/react';
import { useEffect, useState } from 'react';
import { useApp } from '@/data/store';
import { Calendar } from '@/features/calendar/Calendar';
import { DayPanel } from '@/features/calendar/DayPanel';
import { MonthPicker } from '@/features/calendar/MonthPicker';
import { ChargeList } from '@/features/charges/ChargeList';
import { Summary } from '@/features/charges/Summary';
import { Welcome } from '@/features/onboarding/Welcome';
import { GroupPanel } from '@/features/groups/GroupPanel';
import { GroupsPanel } from '@/features/groups/GroupsPanel';
import { SettingsPanel } from '@/features/settings/SettingsPanel';
import { StatsScreen } from '@/features/stats/StatsScreen';
import { Catalog } from '@/features/subscriptions/Catalog';
import { ManagePanel } from '@/features/subscriptions/ManagePanel';
import { SubscriptionForm } from '@/features/subscriptions/SubscriptionForm';
import { StandaloneWidget } from '@/features/widgets/StandaloneWidget';
import { WidgetsScreen } from '@/features/widgets/WidgetsScreen';
import { Button, IconButton } from '@/ui/controls';
import { useCalm, useMode, useMotionSync, useRoute, useThemeSync, useTodaySync, type Route } from '@/ui/hooks';
import { usePanels } from '@/ui/panels';
import { Notice } from './Recovery';
import { ToastHost } from '@/ui/ToastHost';
import { motion } from '@/ui/motion';

const params = new URLSearchParams(window.location.search);
const widget = params.get('widget');

export function App() {
  useMotionSync();
  useThemeSync();
  useTodaySync();
  const calm = useCalm();
  const ready = useApp((s) => s.ready);
  const loadFailed = useApp((s) => s.loadFailed);
  const [unsaved, setUnsaved] = useState(false);
  const onboarded = useApp((s) => s.settings.onboarded);
  if (!ready) return null;
  if (loadFailed && !unsaved) {
    return (
      <Notice title="No se han podido abrir tus datos">
        <p>Este navegador no deja leer lo guardado ahora mismo. Si ya usabas Al día aquí, no se ha borrado nada: suele arreglarse al volver a intentarlo.</p>
        <Button onClick={() => window.location.reload()}>Reintentar</Button>
        <Button tone="soft" onClick={() => setUnsaved(true)}>Continuar sin guardar</Button>
      </Notice>
    );
  }
  if (widget === 'small' || widget === 'medium' || widget === 'large') return <StandaloneWidget size={widget} />;
  return <MotionConfig reducedMotion={calm ? 'always' : 'never'}>{onboarded ? <Shell /> : <Welcome />}</MotionConfig>;
}

function Shell() {
  const route = useRoute();
  const open = usePanels((s) => s.open);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [route]);
  useEffect(() => {
    // Acceso directo «Añadir suscripción» del icono instalado.
    if (params.get('accion') !== 'anadir') return;
    window.history.replaceState(null, '', window.location.pathname);
    open({ type: 'catalog' });
  }, [open]);

  return (
    <>
      <Header />
      <main className="mx-auto max-w-[1120px] px-4 pt-2 pb-[calc(max(env(safe-area-inset-bottom),14px)+104px)] min-[380px]:px-5 sm:px-8 sm:pt-6">
        <motion.div key={route} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.32, ease: [0.22, 0.8, 0.24, 1] }}>
          {route === 'estadisticas' ? <StatsScreen /> : route === 'widgets' ? <WidgetsScreen /> : <Home />}
        </motion.div>
      </main>
      <TabBar route={route} />
      <DayPanel />
      <MonthPicker />
      <ManagePanel />
      <Catalog />
      <SubscriptionForm />
      <SettingsPanel />
      <GroupsPanel />
      <GroupPanel />
      <ToastHost />
    </>
  );
}

function Home() {
  return (
    <div className="mx-auto grid max-w-[600px] grid-cols-[minmax(0,1fr)] gap-x-16 gap-y-8 lg:max-w-none lg:grid-cols-[minmax(0,1fr)_minmax(0,390px)]">
      <div className="space-y-7">
        <Summary />
        <Calendar />
      </div>
      <div className="lg:pt-[13px]">
        <ChargeList />
      </div>
    </div>
  );
}

function Header() {
  const open = usePanels((s) => s.open);
  const { settings, storageOk, changeSettings } = useApp();
  const dark = useMode() === 'dark';
  return (
    <header className="mx-auto max-w-[1120px] px-4 pt-[max(env(safe-area-inset-top),8px)] min-[380px]:px-5 sm:px-8 sm:pt-[max(env(safe-area-inset-top),18px)]">
      <div className="flex h-12 items-center justify-between">
        <div className="flex items-center gap-1">
          <span className="px-1 whitespace-nowrap text-[19px] font-bold tracking-[-0.045em]">al día<span className="text-accent">.</span></span>
          {settings.demo && (
            <button
              type="button"
              className="press grid h-11 place-items-center px-1"
              aria-label="Estás viendo datos de demostración. Abrir ajustes para empezar de cero"
              onClick={() => open({ type: 'settings' })}
            >
              <span className="rounded-full bg-fill px-2.5 py-1 text-[13px] font-medium text-ink-2">Demo<span className="max-[379px]:hidden">stración</span></span>
            </button>
          )}
        </div>
        <div className="-mr-2.5 flex">
          <IconButton label="Gestionar suscripciones y recibos" onClick={() => open({ type: 'manage' })}><List size={21} /></IconButton>
          <IconButton label={dark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'} onClick={() => changeSettings({ theme: dark ? 'light' : 'dark' })}>
            {dark ? <Sun size={20} /> : <Moon size={20} />}
          </IconButton>
          <IconButton label="Ajustes" onClick={() => open({ type: 'settings' })}><Settings2 size={20} /></IconButton>
        </div>
      </div>
      {!storageOk && (
        <p role="alert" className="mt-1 rounded-2xl bg-fill px-4 py-3 text-[14px] leading-snug">
          No se pueden guardar los datos en este navegador. Los cambios se perderán al cerrar; puedes exportar una copia en Ajustes.
        </p>
      )}
    </header>
  );
}

const TABS: { route: Route; label: string; icon: LucideIcon }[] = [
  { route: 'calendario', label: 'Calendario', icon: CalendarDays },
  { route: 'estadisticas', label: 'Estadísticas', icon: ChartNoAxesColumn },
  { route: 'widgets', label: 'Widgets', icon: LayoutGrid },
];

function TabBar({ route }: { route: Route }) {
  const open = usePanels((s) => s.open);
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex justify-center gap-2 px-3 pb-[max(env(safe-area-inset-bottom),14px)]">
      <nav aria-label="Secciones" className="pointer-events-auto flex rounded-full bg-(--bar) p-[5px] shadow-float backdrop-blur-xl">
        {TABS.map(({ route: to, label, icon: Icon }) => (
          <a
            key={to}
            href={`#${to}`}
            aria-current={route === to ? 'page' : undefined}
            className={`press relative flex h-[50px] min-w-[66px] flex-col items-center justify-center gap-[3px] rounded-full px-2 text-[11px] font-medium min-[380px]:min-w-[88px] ${route === to ? 'text-ink' : 'text-ink-2'}`}
          >
            {route === to && <motion.span layoutId="tab" className="absolute inset-0 rounded-full bg-fill" transition={{ type: 'spring', stiffness: 480, damping: 38 }} />}
            <Icon size={20} strokeWidth={route === to ? 2.2 : 1.8} className="relative" />
            <span className="relative">{label}</span>
          </a>
        ))}
      </nav>
      <button
        type="button"
        aria-label="Añadir suscripción o recibo"
        title="Añadir suscripción o recibo"
        onClick={() => open({ type: 'catalog' })}
        className="press pointer-events-auto grid size-[60px] flex-none place-items-center rounded-full bg-solid text-on-solid shadow-float"
      >
        <Plus size={25} strokeWidth={2.1} />
      </button>
    </div>
  );
}
