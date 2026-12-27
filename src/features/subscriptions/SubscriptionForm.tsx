import { ArrowLeft, Check, ChevronDown, Pause, Pipette, Play, Trash2 } from 'lucide-react';
import { AnimatePresence } from 'motion/react';
import { useEffect, useId, useState, type ReactNode } from 'react';
import { getService, recognizeService, SERVICES } from '@/data/catalog';
import { useApp } from '@/data/store';
import { capitalize, daysInMonth, MONTHS, MONTHS_SHORT } from '@/domain/date';
import { formatNumber, parseEuros } from '@/domain/money';
import type { Cadence, Subscription, SubscriptionIcon } from '@/domain/types';
import { BrandIcon } from '@/ui/BrandIcon';
import { inkOn } from '@/ui/color';
import { Button, Segmented } from '@/ui/controls';
import { GLYPHS } from '@/ui/glyphs';
import { usePanel, usePanels, type Panel } from '@/ui/panels';
import { Sheet } from '@/ui/Sheet';
import { motion } from '@/ui/motion';

const COLORS = ['#c2412d', '#d97706', '#b08900', '#3f8f3a', '#0f8f83', '#2272d1', '#5b52cf', '#a43fa0', '#cf3d74', '#66615b'];
type FormPanel = Extract<Panel, { type: 'form' }>;

/** Panel de alta y edición. El formulario se monta de nuevo en cada apertura, siempre limpio. */
export function SubscriptionForm() {
  const panel = usePanel('form');
  const fromCatalog = usePanel('catalog');
  const close = usePanels((s) => s.close);
  const existing = useApp((s) => (panel?.subscriptionId ? s.subscriptions.find((x) => x.id === panel.subscriptionId) : undefined));
  const formId = useId();
  const [valid, setValid] = useState(false);
  return (
    <Sheet
      open={!!panel}
      onClose={() => close('form')}
      title={panel?.subscriptionId ? 'Editar suscripción' : 'Nueva suscripción'}
      leading={
        fromCatalog && (
          <button type="button" aria-label="Volver al catálogo" className="press grid size-11 place-items-center" onClick={() => close('form')}>
            <ArrowLeft size={21} />
          </button>
        )
      }
      footer={
        <Button type="submit" form={formId} className="w-full" style={{ opacity: valid ? 1 : 0.4 }}>
          {panel?.subscriptionId ? 'Guardar cambios' : 'Añadir'}
        </Button>
      }
    >
      {panel && <Fields formId={formId} panel={panel} existing={existing} onValid={setValid} />}
    </Sheet>
  );
}

interface FieldsProps {
  formId: string;
  panel: FormPanel;
  existing?: Subscription;
  onValid: (valid: boolean) => void;
}

function Fields({ formId, panel, existing, onValid }: FieldsProps) {
  const { add, update, setPaused, remove, now } = useApp();
  const closeAll = usePanels((s) => s.closeAll);
  const close = usePanels((s) => s.close);

  const initialService = panel.serviceId ? getService(panel.serviceId) : existing ? undefined : recognizeService(panel.name ?? '');
  const [name, setName] = useState(existing?.name ?? panel.name ?? '');
  const [amount, setAmount] = useState(existing ? formatNumber(existing.amountCents) : '');
  const [cadence, setCadence] = useState<Cadence>(existing?.cadence ?? 'monthly');
  const [day, setDay] = useState(existing?.day ?? now.day);
  const [month, setMonth] = useState(existing?.cadence === 'yearly' ? existing.month : now.month);
  const [icon, setIcon] = useState<SubscriptionIcon>(existing?.icon ?? (initialService ? { kind: 'brand', id: initialService.id } : { kind: 'initial' }));
  const [color, setColor] = useState(existing?.color ?? initialService?.color ?? COLORS[5]!);
  /** Si la persona elige icono o color a mano, el nombre deja de decidir por ella. */
  const [customized, setCustomized] = useState(!!existing);
  const [touched, setTouched] = useState(false);
  const [openRow, setOpenRow] = useState<'day' | 'look' | null>(null);

  const cents = parseEuros(amount);
  const nameError = name.trim() ? null : 'Escribe el nombre del servicio.';
  const amountError =
    cents === null ? (amount.trim() ? 'Escribe un importe válido, por ejemplo 13,99.' : 'Escribe el importe.') : cents === 0 ? 'El importe debe ser mayor que cero.' : null;
  const valid = !nameError && !amountError;
  // El botón vive en el pie del panel, fuera de este componente.
  useEffect(() => onValid(valid), [valid, onValid]);

  const changeName = (value: string) => {
    setName(value);
    if (customized) return;
    const service = recognizeService(value);
    if (service) {
      setIcon({ kind: 'brand', id: service.id });
      setColor(service.color);
    } else if (icon.kind === 'brand') {
      setIcon({ kind: 'initial' });
      setColor(COLORS[5]!);
    }
  };
  const changeCadence = (value: Cadence) => {
    setCadence(value);
    if (value === 'yearly') setDay((d) => Math.min(d, daysInMonth(2024, month)));
  };
  const changeMonth = (value: number) => {
    setMonth(value);
    // En un pago anual no se puede elegir el 31 de abril; el 29 de febrero sí.
    setDay((d) => Math.min(d, daysInMonth(2024, value)));
  };
  const submit = () => {
    setTouched(true);
    if (!valid || cents === null) {
      document.getElementById(nameError ? `${formId}-name` : `${formId}-amount`)?.focus();
      return;
    }
    const draft = { name: name.trim(), amountCents: cents, cadence, day, month, icon, color };
    if (existing) {
      update(existing.id, draft);
      close('form');
    } else {
      add(draft);
      closeAll();
    }
  };

  const maxDay = cadence === 'yearly' ? daysInMonth(2024, month) : 31;
  const hint =
    cadence === 'monthly' && day > 28
      ? 'En los meses más cortos se renovará el último día disponible.'
      : cadence === 'yearly' && month === 2 && day === 29
        ? 'En los años no bisiestos se renovará el 28 de febrero.'
        : null;

  return (
    <form
      id={formId}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <div className="flex flex-col items-center pt-1 pb-5">
        <motion.div key={icon.kind === 'initial' ? 'initial' : icon.id} initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 420, damping: 24 }}>
          <BrandIcon icon={icon} name={name} color={color} size={68} />
        </motion.div>
        <label className="mt-3 flex max-w-full items-baseline justify-center gap-1.5">
          <span className="sr-only">Importe en euros</span>
          <input
            id={`${formId}-amount`}
            inputMode="decimal"
            autoComplete="off"
            enterKeyHint="done"
            autoFocus={!existing && !!name}
            placeholder="0,00"
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/[^\d.,]/g, '').slice(0, 12))}
            onBlur={() => cents !== null && setAmount(formatNumber(cents))}
            aria-invalid={touched && !!amountError}
            aria-describedby={`${formId}-amount-error`}
            className="tnum min-w-[2ch] rounded-lg bg-transparent text-right text-[46px] leading-none font-semibold tracking-[-0.05em] outline-none"
            style={{ width: `${Math.max(amount.length, 4) * 0.6 + 0.15}em` }}
          />
          <span className="text-[34px] font-semibold text-ink-2">€</span>
        </label>
        <p id={`${formId}-amount-error`} className="min-h-5 pt-1 text-[14px] text-accent" role={touched && amountError ? 'alert' : undefined}>
          {touched && amountError}
        </p>
      </div>

      <div className="space-y-3">
        <div>
          <label className="flex min-h-[52px] items-center gap-3 rounded-2xl bg-fill px-4 focus-within:ring-2 focus-within:ring-ink/25">
            <span className="flex-none text-[16px]">Nombre</span>
            <input
              id={`${formId}-name`}
              autoFocus={!existing && !name}
              value={name}
              maxLength={60}
              placeholder="Servicio"
              autoComplete="off"
              enterKeyHint="next"
              onChange={(e) => changeName(e.target.value)}
              aria-invalid={touched && !!nameError}
              className="h-[52px] w-full min-w-0 bg-transparent text-right text-[16px] outline-none"
            />
          </label>
          {touched && nameError && <p role="alert" className="px-4 pt-1.5 text-[14px] text-accent">{nameError}</p>}
        </div>

        <Segmented
          label="Periodicidad"
          value={cadence}
          onChange={changeCadence}
          options={[{ value: 'monthly', label: 'Cada mes' }, { value: 'yearly', label: 'Cada año' }]}
        />

        <Disclosure
          label="Renovación"
          value={cadence === 'monthly' ? `Día ${day}` : `${day} de ${MONTHS[month - 1]}`}
          open={openRow === 'day'}
          onToggle={() => setOpenRow(openRow === 'day' ? null : 'day')}
        >
          {cadence === 'yearly' && (
            <div className="mb-4 grid grid-cols-6 gap-1" role="group" aria-label="Mes de renovación">
              {MONTHS_SHORT.map((label, i) => (
                <PickButton key={label} selected={month === i + 1} label={capitalize(MONTHS[i]!)} onClick={() => changeMonth(i + 1)}>{label}</PickButton>
              ))}
            </div>
          )}
          <div className="grid grid-cols-7 gap-0.5" role="group" aria-label="Día de renovación">
            {Array.from({ length: maxDay }, (_, i) => (
              <PickButton key={i} selected={day === i + 1} label={`Día ${i + 1}`} onClick={() => setDay(i + 1)}>{i + 1}</PickButton>
            ))}
          </div>
        </Disclosure>
        {hint && <p className="px-4 text-[14px] leading-snug text-ink-2">{hint}</p>}

        <Disclosure
          label="Icono y color"
          value={<span className="block size-[22px] rounded-full" style={{ background: color }} />}
          open={openRow === 'look'}
          onToggle={() => setOpenRow(openRow === 'look' ? null : 'look')}
        >
          <p className="pb-2 text-[14px] text-ink-2">Color identificativo</p>
          <div className="grid grid-cols-6 gap-1">
            {[...new Set([...(icon.kind === 'brand' ? [getService(icon.id)?.color ?? color] : []), ...COLORS])].slice(0, 11).map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Color ${c}`}
                aria-pressed={c === color}
                className="press grid h-11 place-items-center"
                onClick={() => {
                  setColor(c);
                  setCustomized(true);
                }}
              >
                <span className="grid size-[34px] place-items-center rounded-full" style={{ background: c, color: inkOn(c) }}>
                  {c === color && <Check size={17} strokeWidth={3} />}
                </span>
              </button>
            ))}
            <label className="press relative grid h-11 cursor-pointer place-items-center">
              <span className="sr-only">Elegir otro color</span>
              <span className="grid size-[34px] place-items-center rounded-full border border-dashed border-ink-3 text-ink-2"><Pipette size={15} /></span>
              <input
                type="color"
                value={color}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                onChange={(e) => {
                  setColor(e.target.value);
                  setCustomized(true);
                }}
              />
            </label>
          </div>
          <p className="pt-3 pb-2 text-[14px] text-ink-2">Icono</p>
          <div className="grid max-h-[212px] grid-cols-6 gap-1 overflow-y-auto overscroll-contain p-0.5">
            {([
              { kind: 'initial' } as const,
              ...Object.keys(GLYPHS).map((id) => ({ kind: 'glyph', id }) as const),
              ...SERVICES.map((s) => ({ kind: 'brand', id: s.id }) as const),
            ] satisfies SubscriptionIcon[]).map((option) => {
              const key = option.kind === 'initial' ? 'initial' : `${option.kind}-${option.id}`;
              const selected = option.kind === icon.kind && (option.kind === 'initial' || option.id === (icon as { id?: string }).id);
              const label = option.kind === 'initial' ? 'Inicial del nombre' : option.kind === 'glyph' ? GLYPHS[option.id]!.label : getService(option.id)!.name;
              return (
                <button
                  key={key}
                  type="button"
                  aria-label={label}
                  title={label}
                  aria-pressed={selected}
                  className={`press grid h-12 place-items-center rounded-[14px] ${selected ? 'ring-2 ring-ink' : ''}`}
                  onClick={() => {
                    setIcon(option);
                    setCustomized(true);
                  }}
                >
                  <BrandIcon icon={option} name={name || 'A'} color={color} size={36} />
                </button>
              );
            })}
          </div>
        </Disclosure>

        {existing && (
          <div className="grid grid-cols-2 gap-3 pt-1">
            <Button tone="soft" onClick={() => {
              setPaused(existing.id, !existing.paused);
              close('form');
            }}>
              {existing.paused ? <><Play size={17} />Reactivar</> : <><Pause size={17} />Pausar</>}
            </Button>
            <Button tone="danger" onClick={() => {
              remove(existing.id);
              close('form');
              close('day');
            }}>
              <Trash2 size={17} />Eliminar
            </Button>
          </div>
        )}
      </div>
    </form>
  );
}

function PickButton({ selected, label, onClick, children }: { selected: boolean; label: string; onClick: () => void; children: ReactNode }) {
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

function Disclosure({ label, value, open, onToggle, children }: { label: string; value: ReactNode; open: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <div className="rounded-2xl bg-fill">
      <button type="button" aria-expanded={open} onClick={onToggle} className="flex min-h-[52px] w-full items-center justify-between gap-3 rounded-2xl px-4 text-[16px]">
        <span>{label}</span>
        <span className="flex items-center gap-2 text-ink-2">
          {value}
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
