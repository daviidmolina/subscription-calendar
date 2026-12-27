import { Delete } from 'lucide-react';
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
        {active && <Pad onKey={(key) => press(key, active.change)} />}
        {children}
      </div>
    );
    return { activeId: active?.id, field, wrap, close };
  }, [active, close, press]);
}

export type AmountPad = ReturnType<typeof useAmountPad>;

function Pad({ onKey }: { onKey: (key: string) => void }) {
  const calm = useCalm();
  return (
    <motion.div
      role="group"
      aria-label="Teclado numérico"
      className="overflow-hidden"
      initial={calm ? false : { height: 0 }}
      animate={{ height: 'auto' }}
      transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
    >
      <div className="grid touch-manipulation grid-cols-3 gap-1.5 pb-3 select-none">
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
      </div>
    </motion.div>
  );
}

/** El navegador no dibuja el cursor en un campo de solo lectura. */
export const Caret = () => <span aria-hidden className="caret -ml-1 h-[0.85em] w-[2px] flex-none self-center rounded-full bg-ink" />;
