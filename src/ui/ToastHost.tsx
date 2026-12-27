import { AnimatePresence } from 'motion/react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '@/data/store';
import { motion } from '@/ui/motion';

export function ToastHost() {
  const toast = useApp((s) => s.toast);
  const dismiss = useApp((s) => s.dismissToast);
  const [held, setHeld] = useState(false);

  useEffect(() => {
    if (!toast || held) return;
    const timer = window.setTimeout(dismiss, toast.undo ? 7000 : 2400);
    return () => window.clearTimeout(timer);
  }, [toast, held, dismiss]);

  return createPortal(
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(max(env(safe-area-inset-bottom),14px)+76px)] z-50 flex justify-center px-4"
    >
      <AnimatePresence mode="popLayout">
        {toast && (
          <motion.div
            key={toast.id}
            className="pointer-events-auto flex min-h-12 max-w-full items-center gap-1 rounded-full bg-solid pr-1.5 pl-5 text-[15px] font-medium text-on-solid shadow-float"
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 460, damping: 34 }}
            onPointerEnter={() => setHeld(true)}
            onPointerLeave={() => setHeld(false)}
          >
            <span className="truncate pr-3">{toast.message}</span>
            {toast.undo && (
              <button
                type="button"
                className="press min-h-10 rounded-full bg-on-solid/15 px-4 font-semibold"
                onFocus={() => setHeld(true)}
                onBlur={() => setHeld(false)}
                onClick={() => {
                  toast.undo?.();
                  setHeld(false);
                  dismiss();
                }}
              >
                Deshacer
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>,
    document.body,
  );
}
