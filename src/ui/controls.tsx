import { ChevronDown, Users } from 'lucide-react';
import { AnimatePresence } from 'motion/react';
import { useId, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { motion } from '@/ui/motion';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { tone?: 'solid' | 'soft' | 'danger' };

export function Button({ tone = 'solid', className = '', type = 'button', ...props }: ButtonProps) {
  const tones = {
    solid: 'bg-solid text-on-solid disabled:opacity-35',
    soft: 'bg-fill text-ink hover:bg-fill-2',
    danger: 'bg-fill text-accent hover:bg-fill-2',
  };
  return (
    <button
      type={type}
      className={`press inline-flex min-h-12 items-center justify-center gap-2 rounded-[15px] px-5 text-[16px] font-semibold tracking-[-0.01em] ${tones[tone]} ${className}`}
      {...props}
    />
  );
}

export function IconButton({ label, children, className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`press grid size-11 place-items-center rounded-full text-ink-2 hover:bg-fill hover:text-ink ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

interface SegmentedProps<T extends string> {
  label: string;
  value: T;
  options: { value: T; label: ReactNode }[];
  onChange: (value: T) => void;
}

/** Selector segmentado con radios nativos: funciona con flechas y lectores de pantalla. */
export function Segmented<T extends string>({ label, value, options, onChange }: SegmentedProps<T>) {
  const id = useId();
  return (
    <div role="radiogroup" aria-label={label} className="relative flex rounded-[13px] bg-fill p-[3px]">
      {/* Posición relativa al propio selector. Con `layoutId` la marca se descolocaba en iPhone al moverse el panel con el teclado. */}
      <motion.span
        aria-hidden
        className="absolute inset-y-[3px] left-[3px] rounded-[10px] bg-raised shadow-[0_1px_3px_rgb(0_0_0/0.14)] dark:bg-fill-2"
        style={{ width: `calc((100% - 6px) / ${options.length})` }}
        initial={false}
        animate={{ x: `${Math.max(options.findIndex((o) => o.value === value), 0) * 100}%` }}
        transition={{ type: 'spring', stiffness: 500, damping: 38 }}
      />
      {options.map((option) => (
        <label key={option.value} className="relative min-w-0 flex-1 cursor-pointer text-center">
          <input
            type="radio"
            name={id}
            className="peer sr-only"
            checked={value === option.value}
            onChange={() => onChange(option.value)}
          />
          <span className="relative flex min-h-[38px] items-center justify-center gap-1.5 rounded-[10px] whitespace-nowrap text-[14px] font-medium text-ink-2 max-[350px]:text-[12px] peer-checked:text-ink peer-focus-visible:outline-2 peer-focus-visible:outline-accent">
            {option.label}
          </span>
        </label>
      ))}
    </div>
  );
}

/** Marca discreta junto al nombre de un gasto común. */
export function SharedMark({ shared }: { shared?: unknown }) {
  if (!shared) return null;
  return (
    <span title="Compartido" className="flex-none text-ink-2">
      <Users size={15} aria-hidden />
      <span className="sr-only">Compartido</span>
    </span>
  );
}

export function SectionTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <h2 className="text-[21px] font-semibold tracking-[-0.025em]">{children}</h2>
      {aside}
    </div>
  );
}

export function PickButton({ selected, label, onClick, children }: { selected: boolean; label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={selected}
      onClick={onClick}
      className={`press tnum h-10 rounded-xl text-[15px] font-medium ${selected ? 'bg-solid text-on-solid' : 'hover:bg-fill'}`}
    >
      {children}
    </button>
  );
}

export function Disclosure({ label, value, open, onToggle, children }: { label: string; value: ReactNode; open: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <div className="rounded-2xl bg-fill">
      <button type="button" aria-expanded={open} onClick={onToggle} className="flex min-h-[52px] w-full items-center justify-between gap-3 rounded-2xl px-4 text-[16px]">
        <span>{label}</span>
        <span className="flex items-center gap-2 text-ink-2">
          <span className="whitespace-nowrap">{value}</span>
          <motion.span animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.22 }}><ChevronDown size={18} /></motion.span>
        </span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 0.8, 0.24, 1] }}
            className="overflow-hidden"
          >
            <div className="px-3 pt-1 pb-3.5">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
