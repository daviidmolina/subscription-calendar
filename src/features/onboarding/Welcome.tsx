import { useApp } from '@/data/store';
import { demoSubscriptions } from '@/data/demo';
import { monthIndexOf } from '@/domain/date';
import { Button } from '@/ui/controls';
import { MonthPage } from '../calendar/MonthPage';
import { Spiral } from '../calendar/Spiral';
import { motion } from '@/ui/motion';

/** Primera visita: el propio calendario explica el producto. */
export function Welcome() {
  const { now, startDemo, startEmpty } = useApp();
  return (
    <main className="welcome mx-auto flex min-h-dvh max-w-[440px] flex-col justify-center gap-9 overflow-hidden lg:max-w-[960px] lg:flex-row lg:items-center lg:gap-20 px-6 pt-[max(env(safe-area-inset-top),28px)] pb-[max(env(safe-area-inset-bottom),28px)]">
      <motion.div
        aria-hidden
        inert
        initial={{ opacity: 0, y: 30, rotate: 0 }}
        animate={{ opacity: 1, y: 0, rotate: -2.5 }}
        transition={{ duration: 0.8, ease: [0.22, 0.8, 0.24, 1] }}
        className="welcome-cal mx-auto w-[82%] max-w-[330px] flex-none lg:mx-0 lg:w-[400px] lg:max-w-none"
      >
        <div className="cal">
          <div className="cal-sizer">
            <div className="cal-edge" /><div className="cal-edge" /><div className="cal-shadow" />
            <div className="cal-page"><MonthPage month={monthIndexOf(now)} subscriptions={demoSubscriptions(now)} now={now} onDay={() => {}} /></div>
            <Spiral />
          </div>
        </div>
      </motion.div>
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15, duration: 0.6, ease: [0.22, 0.8, 0.24, 1] }}>
        <h1 className="text-[34px] leading-[1.08] font-semibold tracking-[-0.045em]">Tus suscripciones,<br />al día.</h1>
        <p className="mt-3 text-[17px] leading-relaxed text-ink-2">Mira qué se renueva, cuándo y cuánto te queda por pagar. Sin registro: todo se guarda en este dispositivo salvo lo que compartas.</p>
        <div className="mt-7 grid gap-3">
          <Button className="whitespace-nowrap max-[340px]:text-[15px]" onClick={startDemo}>Probar con datos de demostración</Button>
          <Button tone="soft" onClick={startEmpty}>Empezar desde cero</Button>
        </div>
      </motion.div>
    </main>
  );
}
