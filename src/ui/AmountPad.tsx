import { Delete } from 'lucide-react';
import { AnimatePresence, useIsPresent } from 'motion/react';
import { useCallback, useMemo, useRef, useState, type FocusEvent, type KeyboardEvent, type ReactNode } from 'react';
import { typeAmount } from '@/domain/money';
import { canAutoFocus, useCalm } from './hooks';
import { motion } from './motion';

type Change = (update: (value: string) => string) => void;

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', 'back'];

/**
 * Teclado numérico propio para los importes en pantallas táctiles. El del sistema ocupa casi medio móvil, no se
 * puede encoger y mueve la página al salir. Con ratón no aparece: el campo se escribe como cualquier otro.
 */
export function useAmountPad() {
  const [active, setActive] = useState<{ id: string; change: Change } | null>(null);
  /** Última pulsación en el pie. Safari puede quitar el foco al campo al tocar una tecla, y hay que devolvérselo. */
  const pressedAt = useRef(-Infinity);
  /** Recién enfocado: la primera cifra sustituye a un importe ya completo, que de otro modo no admitiría más. */
  const fresh = useRef(false);
  const press = useCallback((key: string, change: Change) => {
    const replace = fresh.current && key !== 'back';
    fresh.current = false;
    change((value) => typeAmount(replace && /,\d\d$/.test(value) ? '' : value, key));
  }, []);
  const close = useCallback(() => setActive(null), []);

  return useMemo(() => {
    const field = (id: string, change: Change, onLeave: () => void) => {
      if (canAutoFocus()) return { onBlur: onLeave };
      return {
        // Un campo de solo lectura nunca saca el teclado del sistema.
        readOnly: true,
        onFocus: () => {
          // Safari quita y devuelve el foco al pulsar una tecla: eso no es empezar de nuevo.
          if (active?.id !== id) fresh.current = true;
          setActive({ id, change });
        },
        onBlur: (event: FocusEvent<HTMLInputElement>) => {
          const input = event.currentTarget;
          const leave = () => {
            setActive((current) => (current?.id === id ? null : current));
            onLeave();
          };
          if (performance.now() - pressedAt.current > 500) return leave();
          requestAnimationFrame(() => {
            if (input.isConnected && document.activeElement === document.body) input.focus({ preventScroll: true });
            else if (document.activeElement !== input) leave();
          });
        },
        // Por si hay un teclado físico conectado.
        onKeyDown: (event: KeyboardEvent) => {
          const key = event.key === 'Backspace' ? 'back' : event.key === '.' ? ',' : event.key;
          if (event.metaKey || event.ctrlKey || !KEYS.includes(key)) return;
          event.preventDefault();
          press(key, change);
        },
      };
    };
    const touch = () => (pressedAt.current = performance.now());
    /** Envuelve el pie del panel: el teclado y, debajo, el botón de siempre. */
    const wrap = (children: ReactNode) => (
      <div onPointerDown={touch} onPointerUp={touch} onMouseDown={(event) => active && event.preventDefault()}>
        <AnimatePresence>{active && <Pad onKey={(key) => press(key, active.change)} />}</AnimatePresence>
        {children}
      </div>
    );
    /** Hueco al final del formulario: permite subir lo que queda debajo del teclado. */
    const room = active && <div aria-hidden style={{ height: PAD_HEIGHT }} />;
    return { activeId: active?.id, field, wrap, room, close };
  }, [active, close, press]);
}

export type AmountPad = ReturnType<typeof useAmountPad>;

/** Cuatro filas de 44, tres separaciones de 6, 12 de margen y la línea superior. */
const PAD_HEIGHT = 207;

/**
 * Va por encima del contenido, justo sobre el pie, en lugar de quitarle sitio: así el formulario no cambia de alto
 * de golpe al salir o esconderse el teclado. Con «Reducir movimiento» se funde; si no, sube desde el pie.
 */
function Pad({ onKey }: { onKey: (key: string) => void }) {
  const calm = useCalm();
  const present = useIsPresent();
  const hidden = calm ? { opacity: 0 } : { y: '100%' };
  return (
    <div data-amount-pad className={`absolute inset-x-0 bottom-full overflow-hidden ${present ? '' : 'pointer-events-none'}`} style={{ height: PAD_HEIGHT }}>
      <motion.div
        role="group"
        aria-label="Teclado numérico"
        className="grid h-full touch-manipulation grid-cols-3 gap-1.5 border-t border-line bg-raised px-5 pt-3 select-none"
        initial={hidden}
        animate={calm ? { opacity: 1 } : { y: 0 }}
        exit={hidden}
        transition={calm ? { duration: 0.16 } : { duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
      >
        {KEYS.map((key) => (
          <button
            key={key}
            type="button"
            aria-label={key === 'back' ? 'Borrar' : key === ',' ? 'Coma' : key}
            onClick={() => onKey(key)}
            className="tnum grid h-11 place-items-center rounded-xl bg-fill text-[21px] font-medium active:bg-fill-2"
          >
            {key === 'back' ? <Delete size={21} /> : key}
          </button>
        ))}
      </motion.div>
    </div>
  );
}

/** El navegador no dibuja el cursor en un campo de solo lectura. `className` compensa su hueco para que nada se mueva al salir. */
export const Caret = ({ className }: { className: string }) => <span aria-hidden className={`caret ${className} h-[0.85em] w-[2px] flex-none self-center rounded-full bg-ink`} />;
