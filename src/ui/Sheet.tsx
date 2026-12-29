import { X } from 'lucide-react';
import { AnimatePresence, useDragControls } from 'motion/react';
import { useEffect, useId, useRef, type ReactNode, type TouchEvent } from 'react';
import { createPortal } from 'react-dom';
import { motion } from '@/ui/motion';
import { keepPanelStill, useCalm, useKeyboardArea } from './hooks';

const FOCUSABLE = 'a[href],button:not(:disabled),input:not(:disabled),select,summary,[tabindex="0"]';
const TEXT_FIELD = 'input:not([type=radio],[type=color],[type=file])';
/** Paneles abiertos, del más antiguo al más reciente. Solo el último atiende al teclado. */
const stack: string[] = [];

/**
 * Deja quieta la página de detrás. En iOS no basta con ocultar el desbordamiento: si estaba desplazada, al salir
 * el teclado la mueve y se lleva el panel. Fijada y sin desplazamiento, no hay nada que mover.
 */
let pageTop = 0;
function holdPage(): void {
  pageTop = window.scrollY;
  document.documentElement.style.overflow = 'hidden';
  Object.assign(document.body.style, { position: 'fixed', insetInline: '0', top: `${-pageTop}px` });
}
function releasePage(): void {
  document.documentElement.style.overflow = '';
  Object.assign(document.body.style, { position: '', insetInline: '', top: '' });
  window.scrollTo({ top: pageTop, behavior: 'instant' });
}

interface Props {
  open: boolean;
  onClose: () => void;
  title: string;
  /** Contenido a la izquierda del título, por ejemplo un botón de volver. */
  leading?: ReactNode;
  /** Zona fija al pie, siempre visible. */
  footer?: ReactNode;
  /** Ocupa siempre todo el alto en el móvil, para que el contenido no salte al salir el teclado. */
  tall?: boolean;
  children: ReactNode;
}

/** Panel inferior al estilo de iOS: se arrastra para cerrar, atrapa el foco y respeta el teclado. */
export function Sheet({ open, onClose, title, leading, footer, tall, children }: Props) {
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const touchStart = useRef({ x: 0, y: 0 });
  const drag = useDragControls();
  const calm = useCalm();
  const area = useKeyboardArea();
  const close = useRef(onClose);
  close.current = onClose;
  /** Si se cierran varios paneles a la vez, el tapado se quita ya: fundidos a la par, se vería a través del de encima. */
  const covered = stack.includes(id) && stack.at(-1) !== id;

  /** Como en las aplicaciones de iOS, deslizar el contenido guarda el teclado y devuelve el sitio que ocupaba. */
  const hideKeyboardOnScroll = (event: TouchEvent) => {
    const field = document.activeElement as HTMLInputElement | null;
    const touch = event.touches[0];
    if (!touch || !field?.matches(TEXT_FIELD) || !(area || field.readOnly) || !content.current?.contains(field) || field === event.target) return;
    const x = Math.abs(touch.clientX - touchStart.current.x);
    const y = Math.abs(touch.clientY - touchStart.current.y);
    if (y > 12 && y > x) field.blur();
  };

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    if (stack.length === 0) holdPage();
    stack.push(id);
    const root = document.getElementById('root')!;
    root.inert = true;
    if (!panel.current?.contains(document.activeElement)) panel.current?.focus({ preventScroll: true });

    const onKey = (event: KeyboardEvent) => {
      if (stack.at(-1) !== id) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        close.current();
      } else if (event.key === 'Tab' && panel.current) {
        const items = [...panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((e) => e.offsetParent);
        const first = items[0];
        const last = items.at(-1);
        const active = document.activeElement;
        if (event.shiftKey && (active === first || active === panel.current)) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && active === last) {
          event.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    // El botón o gesto «atrás» de Android cierra el panel en lugar de salir de la aplicación.
    const watcher = 'CloseWatcher' in window ? new CloseWatcher() : null;
    if (watcher) watcher.onclose = () => close.current();
    return () => {
      watcher?.destroy();
      document.removeEventListener('keydown', onKey);
      stack.splice(stack.indexOf(id), 1);
      if (stack.length === 0) {
        root.inert = false;
        releasePage();
      }
      previous?.focus({ preventScroll: true });
    };
  }, [open, id]);

  return createPortal(
    <AnimatePresence custom={covered}>
      {open && (
        <div
          className="fixed inset-x-0 z-40 flex items-end justify-center sm:items-center sm:p-6"
          style={area ? { top: area.top, height: area.height } : { top: 0, bottom: 0 }}
        >
          <motion.div
            className="fixed inset-0 bg-(--scrim)"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: calm ? 0.16 : 0.25 }}
            onClick={onClose}
          />
          <motion.div
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-labelledby={`${id}-title`}
            tabIndex={-1}
            data-keyboard={area ? '' : undefined}
            onFocus={(e) => {
              if (e.target.matches(TEXT_FIELD) && content.current) keepPanelStill(e.target, content.current);
            }}
            className={`group/sheet relative flex w-full max-w-[520px] flex-col overflow-hidden rounded-t-[28px] bg-raised shadow-float outline-none sm:rounded-[28px] ${tall ? 'max-sm:h-full' : ''}`}
            style={{ maxHeight: 'calc(100% - max(env(safe-area-inset-top), 12px) - 12px)' }}
            initial={calm ? { opacity: 0 } : { y: '100%', opacity: 1 }}
            animate={{ y: 0, opacity: 1 }}
            variants={{
              closed: (under: boolean) =>
                calm ? { opacity: 0, transition: { duration: under ? 0 : 0.16 } } : { y: '110%', transition: { duration: 0.26, ease: [0.5, 0, 0.8, 0.4] } },
            }}
            exit="closed"
            transition={calm ? { duration: 0.16 } : { type: 'spring', stiffness: 380, damping: 38, mass: 0.9 }}
            drag="y"
            dragControls={drag}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.02, bottom: 0.9 }}
            onDragEnd={(_, info) => (info.offset.y > 110 || info.velocity.y > 550) && onClose()}
          >
            <div className="flex-none touch-none pt-2" onPointerDown={(e) => !(e.target as Element).closest('button') && drag.start(e)}>
              <div className="mx-auto h-[5px] w-9 rounded-full bg-fill-2 sm:invisible" />
              <div className="grid grid-cols-[44px_1fr_44px] items-center px-3 pt-1 pb-2">
                <div>{leading}</div>
                <h2 id={`${id}-title`} className="truncate text-center text-[17px] font-semibold tracking-[-0.015em]">{title}</h2>
                <button type="button" onClick={onClose} aria-label="Cerrar" className="press grid size-11 place-items-center">
                  <span className="grid size-[30px] place-items-center rounded-full bg-fill text-ink-2"><X size={17} strokeWidth={2.4} /></span>
                </button>
              </div>
            </div>
            <div
              ref={content}
              onTouchStart={(e) => {
                const touch = e.touches[0]!;
                touchStart.current = { x: touch.clientX, y: touch.clientY };
              }}
              onTouchMove={hideKeyboardOnScroll}
              className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 ${footer ? 'pb-4' : 'pb-[max(env(safe-area-inset-bottom),24px)]'}`}
            >
              {children}
            </div>
            {footer && (
              <div className={`relative flex-none border-t border-line px-5 pt-3 ${area ? 'pb-3' : 'pb-[max(env(safe-area-inset-bottom),16px)]'}`}>{footer}</div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
