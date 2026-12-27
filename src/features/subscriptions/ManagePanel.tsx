import { Pause, Play, Plus } from 'lucide-react';
import { AnimatePresence } from 'motion/react';
import { useApp } from '@/data/store';
import { describeSchedule } from '@/domain/cadence';
import { isOwnCost, ownCents } from '@/domain/household';
import { formatEuros } from '@/domain/money';
import type { Subscription } from '@/domain/types';
import { BrandIcon } from '@/ui/BrandIcon';
import { Button, IconButton, SharedMark } from '@/ui/controls';
import { usePanel, usePanels } from '@/ui/panels';
import { Sheet } from '@/ui/Sheet';
import { motion } from '@/ui/motion';

export function ManagePanel() {
  const panel = usePanel('manage');
  const { open, close } = usePanels();
  const subscriptions = useApp((s) => s.subscriptions);
  const sorted = [...subscriptions].sort((a, b) => a.name.localeCompare(b.name, 'es'));
  const active = sorted.filter((s) => !s.paused);
  const paused = sorted.filter((s) => s.paused);
  return (
    <Sheet
      open={!!panel}
      onClose={() => close('manage')}
      title="Suscripciones y recibos"
      footer={<Button className="w-full" onClick={() => open({ type: 'catalog' })}><Plus size={19} />Añadir</Button>}
    >
      {subscriptions.length === 0 && (
        <p className="py-10 text-center text-[16px] leading-relaxed text-ink-2">Aquí verás tus suscripciones y recibos.<br />Todavía no has añadido ninguno.</p>
      )}
      <Group title={`Activas · ${active.length}`} list={active} />
      <Group title={`En pausa · ${paused.length}`} list={paused} />
    </Sheet>
  );
}

function Group({ title, list }: { title: string; list: Subscription[] }) {
  const open = usePanels((s) => s.open);
  const setPaused = useApp((s) => s.setPaused);
  if (list.length === 0) return null;
  return (
    <section className="pb-4">
      <h3 className="pt-1 pb-1 text-[14px] font-medium text-ink-2">{title}</h3>
      <ul className="-mx-2">
        <AnimatePresence initial={false}>
          {list.map((s) => (
            <motion.li
              key={s.id}
              className="group flex items-center overflow-hidden"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.26 }}
            >
              <button
                type="button"
                onClick={() => open({ type: 'form', subscriptionId: s.id })}
                className="press-row flex min-w-0 flex-1 items-center gap-3.5 rounded-2xl px-2 text-left"
              >
                <span className={s.paused ? 'opacity-45 grayscale' : ''}><BrandIcon icon={s.icon} name={s.name} color={s.color} size={40} /></span>
                <span className="flex min-h-[64px] min-w-0 flex-1 items-center gap-3 border-b border-line group-last:border-0">
                  <span className="min-w-0 flex-1">
                    <span className={`flex items-center gap-1.5 text-[16px] font-medium tracking-[-0.015em] ${s.paused ? 'text-ink-2' : ''}`}><span className="truncate">{s.name}</span><SharedMark shared={s.shared} /></span>
                    <span className="block truncate text-[14px] text-ink-2">{describeSchedule(s)}</span>
                  </span>
                  <span className={`tnum text-[16px] font-medium ${s.paused || !isOwnCost(s) ? 'text-ink-2' : ''}`}>{s.estimated && '≈\u00a0'}{formatEuros(isOwnCost(s) ? ownCents(s, s.amountCents) : s.amountCents)}</span>
                </span>
              </button>
              <IconButton label={s.paused ? `Reactivar ${s.name}` : `Pausar ${s.name}`} onClick={() => setPaused(s.id, !s.paused)}>
                {s.paused ? <Play size={18} /> : <Pause size={18} />}
              </IconButton>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </section>
  );
}
