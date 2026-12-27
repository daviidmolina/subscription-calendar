import { ChevronLeft, ChevronRight } from 'lucide-react';
import { animate, useMotionValue, useTransform, type PanInfo } from 'motion/react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useApp } from '@/data/store';
import { capitalize, monthName, yearOf, type MonthIndex } from '@/domain/date';
import type { PlainDate } from '@/domain/types';
import { IconButton } from '@/ui/controls';
import { useCalm } from '@/ui/hooks';
import { usePanels } from '@/ui/panels';
import { motion } from '@/ui/motion';
import { MonthPage } from './MonthPage';
import { Spiral } from './Spiral';

interface Turn {
  from: MonthIndex;
  to: MonthIndex;
}

const TURN = { duration: 0.52, ease: [0.36, 0.06, 0.2, 1] as const };

/**
 * Calendario de espiral. Al avanzar, la hoja actual se levanta sobre las anillas y descubre la siguiente;
 * al retroceder, la hoja anterior cae encima. El gesto horizontal gobierna la misma animación.
 */
export function Calendar() {
  const month = useApp((s) => s.month);
  const setMonth = useApp((s) => s.setMonth);
  const subscriptions = useApp((s) => s.subscriptions);
  const now = useApp((s) => s.now);
  const open = usePanels((s) => s.open);
  const calm = useCalm();

  const root = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(month);
  const [turn, setTurn] = useState<Turn | null>(null);
  const turnRef = useRef<Turn | null>(null);
  const running = useRef<{ stop: () => void } | null>(null);
  const suppressClick = useRef(false);

  /** 0 = se ve `from`; 1 = se ve `to`. */
  const progress = useMotionValue(0);
  /** Cuánto está levantada la hoja que gira: 0 apoyada, 1 pasada. */
  const lift = useTransform(progress, (p) => (turnRef.current && turnRef.current.to < turnRef.current.from ? 1 - p : p));
  const rotateX = useTransform(lift, [0, 1], [0, 96]);
  const opacity = useTransform(lift, [0, 0.9, 1], [1, 1, 0]);
  // Sin movimiento: el contenido se funde con el papel y el nuevo mes aparece después, sin textos superpuestos.
  const swap = useTransform(lift, (v) => (v < 0.5 ? 1 : 0));
  const veil = useTransform(progress, [0, 0.45, 0.55, 1], [0, 1, 1, 0]);
  const shadeTop = useTransform(lift, [0, 1], [0, 0.85]);
  const shadeUnder = useTransform(lift, [0, 1], [0.9, 0]);

  const begin = useCallback((next: Turn | null) => {
    turnRef.current = next;
    progress.set(0);
    setTurn(next);
  }, [progress]);

  const settle = useCallback((forward: boolean) => {
    running.current?.stop();
    running.current = animate(progress, forward ? 1 : 0, {
      ...(calm ? { duration: 0.3, ease: 'linear' as const } : TURN),
      onComplete: () => {
        const done = turnRef.current;
        if (done) setShown(forward ? done.to : done.from);
        running.current = null;
        begin(null);
      },
    });
  }, [begin, calm, progress]);

  // Cualquier cambio de mes (flechas, selector, «Hoy», estadísticas) acaba aquí.
  useLayoutEffect(() => {
    const current = turnRef.current;
    if (current?.to === month) return;
    running.current?.stop();
    const from = current ? current.to : shown;
    if (from === month) {
      begin(null);
      setShown(month);
      return;
    }
    setShown(from);
    begin({ from, to: month });
    settle(true);
    // `shown` solo se consulta para saber de dónde se parte.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month]);

  useEffect(() => () => running.current?.stop(), []);

  // Lee el mes más reciente para no perder pulsaciones muy seguidas.
  const step = (delta: number) => setMonth(useApp.getState().month + delta);
  const width = () => root.current?.clientWidth ?? 360;
  const onPan = (_: PointerEvent, info: PanInfo) => {
    const dx = info.offset.x;
    if (!turnRef.current) {
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(info.offset.y) * 1.2) return;
      begin({ from: month, to: dx < 0 ? month + 1 : month - 1 });
    }
    const current = turnRef.current!;
    if (running.current) return;
    suppressClick.current = true;
    const forward = current.to > current.from ? -dx : dx;
    progress.set(Math.max(0, Math.min(0.97, (forward - 8) / (width() * 0.92))));
  };
  const onPanEnd = (_: PointerEvent, info: PanInfo) => {
    window.setTimeout(() => (suppressClick.current = false), 60);
    const current = turnRef.current;
    if (!current || running.current) return;
    const direction = current.to > current.from ? -1 : 1;
    const passed = progress.get() > 0.28 || info.velocity.x * direction > 320;
    if (passed) setMonth(current.to);
    settle(passed);
  };

  const onDay = useCallback((date: PlainDate) => {
    if (!suppressClick.current) open({ type: 'day', date });
  }, [open]);

  const backwards = turn !== null && turn.to < turn.from;
  const top = turn ? (backwards ? turn.to : turn.from) : shown;
  const under = turn ? (backwards ? turn.from : turn.to) : null;
  const page = { subscriptions, now, onDay };
  const name = `${monthName(month)} de ${yearOf(month)}`;

  return (
    <section aria-label="Calendario de renovaciones" className="pt-3">
      <motion.div ref={root} className="cal" onPan={onPan} onPanEnd={onPanEnd}>
        <div className="cal-sizer">
          <div className="cal-edge" />
          <div className="cal-edge" />
          <div className="cal-shadow" />
          {/* Cada hoja conserva su clave al pasar de debajo a encima: así no se vuelve a dibujar al terminar. */}
          {(under === null ? [top] : [under, top]).map((m) => {
            const turning = turn !== null && m === top;
            return (
              <motion.div
                key={m}
                className="cal-page"
                style={turning ? (calm ? { rotateX: 0, opacity: swap } : { rotateX, opacity }) : { rotateX: 0, opacity: 1 }}
                inert={turn !== null}
              >
                <MonthPage month={m} {...page} />
                {turn && !calm && <motion.div className="cal-shade" style={{ opacity: turning ? shadeTop : shadeUnder }} />}
              </motion.div>
            );
          })}
          {turn && calm && <motion.div className="cal-veil" style={{ opacity: veil }} />}
          <Spiral />
        </div>
        {/* Fuera de la escena 3D: las flechas no desaparecen detrás de la hoja que gira. */}
        <div className="cal-controls">
          <IconButton label="Mes anterior" onClick={() => step(-1)}><ChevronLeft size={23} /></IconButton>
          <button
            type="button"
            className="press h-11 min-w-0 flex-1 rounded-xl"
            aria-label={`${capitalize(name)}. Elegir mes y año`}
            onClick={() => open({ type: 'month' })}
          />
          <IconButton label="Mes siguiente" onClick={() => step(1)}><ChevronRight size={23} /></IconButton>
        </div>
      </motion.div>
      <p className="sr-only" aria-live="polite">{capitalize(name)}</p>
    </section>
  );
}
