import { ArrowLeft, Check, Pause, Pipette, Play, Trash2 } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { getBill } from '@/data/bills';
import { getService, recognizeBill, recognizeService, SERVICES } from '@/data/catalog';
import { useApp } from '@/data/store';
import { CADENCES, isBillingMonth } from '@/domain/cadence';
import { actualKey, chargeDate, nextCharges } from '@/domain/charges';
import { capitalize, daysInMonth, formatDay, monthIndexOf, MONTHS, MONTHS_SHORT } from '@/domain/date';
import { markPaid, rebaseDraft } from '@/domain/groups';
import { formatNumber, parseEuros } from '@/domain/money';
import type { Cadence, Subscription, SubscriptionIcon } from '@/domain/types';
import { BrandIcon } from '@/ui/BrandIcon';
import { Caret, useAmountPad, type AmountPad } from '@/ui/AmountPad';
import { canAutoFocus } from '@/ui/hooks';
import { inkOn } from '@/ui/color';
import { Button, Disclosure, PickButton, Segmented } from '@/ui/controls';
import { GLYPHS } from '@/ui/glyphs';
import { usePanel, usePanels, type Panel } from '@/ui/panels';
import { planOf, SharingFields, type Sharing } from './SharingFields';
import { Sheet } from '@/ui/Sheet';
import { motion } from '@/ui/motion';

const COLORS = ['#c2412d', '#d97706', '#b08900', '#3f8f3a', '#0f8f83', '#2272d1', '#5b52cf', '#a43fa0', '#cf3d74', '#66615b'];
const CADENCE_SHORT: Record<Cadence, string> = { monthly: 'Mes', bimonthly: '2 meses', quarterly: '3 meses', semiannual: '6 meses', yearly: 'Año' };
const shareKey = (sharing?: Sharing | null) => sharing && [sharing.group, sharing.payer, sharing.shares];
type FormPanel = Extract<Panel, { type: 'form' }>;

const isReceipt = (panel?: FormPanel) =>
  !!panel && (!!panel.billId || !!recognizeBill(panel.name ?? '') || recognizeService(panel.name ?? '')?.category === 'hogar');

/** Panel de alta y edición. El formulario se monta de nuevo en cada apertura, siempre limpio. */
export function SubscriptionForm() {
  const panel = usePanel('form');
  const fromCatalog = usePanel('catalog');
  const close = usePanels((s) => s.close);
  const existing = useApp((s) => (panel?.subscriptionId ? s.subscriptions.find((x) => x.id === panel.subscriptionId) : undefined));
  const formId = useId();
  const [valid, setValid] = useState(false);
  const pad = useAmountPad();
  // Cada apertura estrena formulario, aunque el anterior todavía se esté cerrando.
  const opening = useRef<{ panel?: FormPanel; count: number }>({ count: 0 });
  if (panel && opening.current.panel !== panel) opening.current = { panel, count: opening.current.count + 1 };
  return (
    <Sheet
      open={!!panel}
      tall
      onClose={() => close('form')}
      title={panel?.subscriptionId ? 'Editar' : isReceipt(panel) ? 'Nuevo recibo' : 'Nueva suscripción'}
      leading={
        fromCatalog && (
          <button type="button" aria-label="Volver al catálogo" className="press grid size-11 place-items-center" onClick={() => close('form')}>
            <ArrowLeft size={21} />
          </button>
        )
      }
      footer={pad.wrap(
        <Button type="submit" form={formId} className="w-full" style={{ opacity: valid ? 1 : 0.4 }}>
          {panel?.subscriptionId ? 'Guardar cambios' : 'Añadir'}
        </Button>,
      )}
    >
      {panel && <Fields key={opening.current.count} formId={formId} panel={panel} existing={existing} onValid={setValid} pad={pad} />}
    </Sheet>
  );
}

interface FieldsProps {
  formId: string;
  panel: FormPanel;
  existing?: Subscription;
  onValid: (valid: boolean) => void;
  pad: AmountPad;
}

function Fields({ formId, panel, existing, onValid, pad }: FieldsProps) {
  const { groups, add, update, setPaused, remove, now } = useApp();
  const closeAll = usePanels((s) => s.closeAll);
  const close = usePanels((s) => s.close);

  /** Tal como estaba al abrir: sirve para saber qué se ha cambiado aquí y qué ha llegado mientras tanto del grupo. */
  const [opened] = useState(existing);
  /** Mientras el panel se cierra, un segundo toque en «Añadir» no debe añadir otra vez. */
  const submitted = useRef(false);
  const initialService = panel.serviceId ? getService(panel.serviceId) : existing ? undefined : recognizeService(panel.name ?? '');
  const initialBill = panel.billId ? getBill(panel.billId) : existing || initialService ? undefined : recognizeBill(panel.name ?? '');
  const [name, setName] = useState(existing?.name ?? panel.name ?? '');
  const [amount, setAmount] = useState(existing ? formatNumber(existing.amountCents) : '');
  const [cadence, setCadence] = useState<Cadence>(existing?.cadence ?? initialBill?.cadence ?? 'monthly');
  const [day, setDay] = useState(existing?.day ?? now.day);
  const [month, setMonth] = useState(existing && existing.cadence !== 'monthly' ? existing.month : now.month);
  const [icon, setIcon] = useState<SubscriptionIcon>(
    existing?.icon ??
      (initialService ? { kind: 'brand', id: initialService.id } : initialBill ? { kind: 'glyph', id: initialBill.glyph } : { kind: 'initial' }),
  );
  const [color, setColor] = useState(existing?.color ?? initialService?.color ?? initialBill?.color ?? COLORS[5]!);
  /** Si la persona elige icono o color a mano, el nombre deja de decidir por ella. */
  const [customized, setCustomized] = useState(!!existing || !!panel.billId);
  const [touched, setTouched] = useState(false);
  const [openRow, setOpenRow] = useState<'day' | 'look' | null>(null);

  const [estimated, setEstimated] = useState(existing?.estimated ?? initialBill?.estimated ?? false);
  // Recibo concreto cuyo importe real se puede anotar: el del mes que se estaba viendo o, si no, el siguiente.
  const [receipt] = useState(() => {
    if (!existing) return null;
    const date = panel.month === undefined ? nextCharges([{ ...existing, paused: false, shared: undefined }], now, 1)[0]?.date : chargeDate(existing, panel.month);
    if (!date) return null;
    const key = actualKey(monthIndexOf(date));
    return { date, key, cents: existing.actuals?.[key] };
  });
  const [actual, setActual] = useState(receipt?.cents === undefined ? '' : formatNumber(receipt.cents));
  const showReceipt = receipt && (estimated || receipt.cents !== undefined);

  const [sharing, setSharing] = useState<Sharing | null>(existing?.shared ?? null);
  /** Marcas de «pagado» cambiadas aquí. Se aplican al guardar sobre lo último que haya llegado del grupo. */
  const [paidChanges, setPaidChanges] = useState<Record<string, boolean>>({});

  const cents = parseEuros(amount);
  const actualCents = parseEuros(actual);
  const actualError = showReceipt && actual.trim() && actualCents === null ? 'Escribe un importe válido, por ejemplo 63,20.' : null;
  const nameError = name.trim() ? null : 'Escribe el nombre del servicio.';
  const amountError =
    cents === null ? (amount.trim() ? 'Escribe un importe válido, por ejemplo 13,99.' : 'Escribe el importe.') : cents === 0 ? 'El importe debe ser mayor que cero.' : null;
  const valid = !nameError && !amountError && !actualError;
  // El botón vive en el pie del panel, fuera de este componente.
  useEffect(() => onValid(valid), [valid, onValid]);
  // Al cerrar el formulario, el teclado numérico no debe seguir ahí en la siguiente apertura.
  useEffect(() => pad.close, [pad.close]);

  const changeName = (value: string) => {
    setName(value);
    if (customized) return;
    const service = recognizeService(value);
    if (service) {
      setIcon({ kind: 'brand', id: service.id });
      setColor(service.color);
      return;
    }
    const bill = recognizeBill(value);
    if (bill) {
      setIcon({ kind: 'glyph', id: bill.glyph });
      setColor(bill.color);
    } else if (icon.kind !== 'initial') {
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
    if (cadence === 'yearly') setDay((d) => Math.min(d, daysInMonth(2024, value)));
  };
  const submit = () => {
    if (submitted.current) return;
    setTouched(true);
    if (!valid || cents === null) {
      document.getElementById(`${formId}-${nameError ? 'name' : amountError ? 'amount' : 'actual'}`)?.focus();
      return;
    }
    submitted.current = true;
    let actuals = existing?.actuals;
    if (showReceipt && actualCents !== (receipt.cents ?? null)) {
      const { [receipt.key]: _previous, ...others } = actuals ?? {};
      actuals = actualCents === null ? others : { ...others, [receipt.key]: actualCents };
    }
    const paid = receipt ? markPaid(existing?.shared?.paid, receipt.key, paidChanges) : existing?.shared?.paid;
    const sharingTouched = JSON.stringify(shareKey(sharing)) !== JSON.stringify(shareKey(opened?.shared));
    const shared = planOf(existing && !sharingTouched ? (existing.shared ?? null) : sharing, groups, existing?.shared, paid);
    const draft = { name: name.trim(), amountCents: cents, cadence, day, month, icon, color, estimated, actuals, shared };
    if (existing) {
      update(existing.id, opened ? rebaseDraft(opened, existing, draft) : draft);
      close('form');
    } else {
      add(draft);
      closeAll();
    }
  };

  const maxDay = cadence === 'yearly' ? daysInMonth(2024, month) : 31;
  const hint =
    cadence !== 'yearly' && day > 28
      ? 'En los meses más cortos se cobrará el último día disponible.'
      : cadence === 'yearly' && month === 2 && day === 29
        ? 'En los años no bisiestos se cobrará el 28 de febrero.'
        : null;

  const upcoming = nextCharges([{ id: '', name, amountCents: 0, cadence, day, month, icon, color, paused: false, createdAt: '' }], now, 1)[0];

  return (
    <form
      id={formId}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <div className="flex flex-col items-center pt-1 pb-5 group-data-keyboard/sheet:flex-row group-data-keyboard/sheet:flex-wrap group-data-keyboard/sheet:justify-center group-data-keyboard/sheet:pb-0">
        {/* Con el teclado del sistema fuera, el icono sigue a la vista, más pequeño y junto al importe. */}
        <motion.div className="group-data-keyboard/sheet:size-10 group-data-keyboard/sheet:flex-none" key={icon.kind === 'initial' ? 'initial' : icon.id} initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 420, damping: 24 }}>
          <div className="origin-top-left group-data-keyboard/sheet:scale-[0.588]">
            <BrandIcon icon={icon} name={name} color={color} size={68} />
          </div>
        </motion.div>
        <label className="mt-3 flex max-w-full items-baseline group-data-keyboard/sheet:mt-0 justify-center gap-1.5">
          <span className="sr-only">{estimated ? 'Importe estimado en euros' : 'Importe en euros'}</span>
          <input
            id={`${formId}-amount`}
            inputMode="decimal"
            autoComplete="off"
            enterKeyHint="done"
            autoFocus={!existing && !!name && canAutoFocus()}
            placeholder="0,00"
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/[^\d.,]/g, '').slice(0, 12))}
            {...pad.field(`${formId}-amount`, setAmount, () => cents !== null && setAmount(formatNumber(cents)))}
            aria-invalid={touched && !!amountError}
            aria-describedby={`${formId}-amount-error`}
            className="tnum min-w-[2ch] rounded-lg bg-transparent text-right text-[46px] leading-none font-semibold tracking-[-0.05em] outline-none"
            style={{ width: `${Math.max(amount.length, 4) * 0.6 + 0.15}em` }}
          />
          {pad.activeId === `${formId}-amount` && <span className="contents text-[46px]"><Caret className="-mx-1" /></span>}
          <span className="text-[34px] font-semibold text-ink-2">€</span>
        </label>
        <p id={`${formId}-amount-error`} className="min-h-5 pt-1 text-center text-[14px] text-accent group-data-keyboard/sheet:w-full" role={touched && amountError ? 'alert' : undefined}>
          {touched && amountError}
        </p>
      </div>

      <div className="space-y-3">
        <div>
          <label className="flex min-h-[52px] items-center gap-3 rounded-2xl bg-fill px-4 focus-within:ring-2 focus-within:ring-ink/25">
            <span className="flex-none text-[16px]">Nombre</span>
            <input
              id={`${formId}-name`}
              autoFocus={!existing && !name && canAutoFocus()}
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
          label="Tipo de importe"
          value={estimated ? 'estimated' : 'fixed'}
          onChange={(value) => setEstimated(value === 'estimated')}
          options={[{ value: 'fixed', label: 'Importe fijo' }, { value: 'estimated', label: 'Varía cada vez' }]}
        />
        {estimated && !showReceipt && (
          <p className="px-4 text-[14px] leading-snug text-ink-2">Pon una cifra aproximada. Cuando llegue cada recibo podrás anotar el importe real.</p>
        )}
        {showReceipt && (
          <div>
            <label className="flex min-h-[52px] items-center gap-3 rounded-2xl bg-fill px-4 focus-within:ring-2 focus-within:ring-ink/25">
              <span className="flex-none text-[16px]">Recibo del {formatDay(receipt.date)}</span>
              <input
                id={`${formId}-actual`}
                inputMode="decimal"
                autoComplete="off"
                enterKeyHint="done"
                placeholder="Real"
                value={actual}
                onChange={(e) => setActual(e.target.value.replace(/[^\d.,]/g, '').slice(0, 12))}
                {...pad.field(`${formId}-actual`, setActual, () => actualCents !== null && setActual(formatNumber(actualCents)))}
                aria-invalid={!!actualError}
                aria-describedby={`${formId}-actual-hint`}
                className="tnum h-[52px] w-full min-w-0 bg-transparent text-right text-[16px] outline-none"
              />
              {pad.activeId === `${formId}-actual` && <Caret className="-ml-[11px] -mr-[3px]" />}
              <span className="-ml-2 text-[16px] text-ink-2">€</span>
            </label>
            <p id={`${formId}-actual-hint`} className={`px-4 pt-1.5 text-[14px] leading-snug ${actualError ? 'text-accent' : 'text-ink-2'}`}>
              {actualError ?? 'Anota lo que te han cobrado de verdad. Los demás recibos siguen con el importe de arriba.'}
            </p>
          </div>
        )}

        <SharingFields
          value={sharing}
          onChange={setSharing}
          previous={existing?.shared}
          fullCents={(showReceipt ? actualCents : null) ?? receipt?.cents ?? cents ?? 0}
          charge={existing?.shared && receipt ? receipt : null}
          paidChanges={paidChanges}
          onPaid={(member, paid) => setPaidChanges({ ...paidChanges, [member]: paid })}
        />

        <div>
          <p className="px-1 pt-1 pb-2 text-[14px] text-ink-2" aria-hidden>Se cobra cada</p>
          <Segmented
            label="Se cobra cada"
            value={cadence}
            onChange={changeCadence}
            options={CADENCES.map((value) => ({ value, label: CADENCE_SHORT[value] }))}
          />
        </div>

        <Disclosure
          label="Cobro"
          value={cadence === 'monthly' ? `Día ${day}` : cadence === 'yearly' || !upcoming ? `${day} de ${MONTHS[month - 1]}` : `Próximo: ${formatDay(upcoming.date)}`}
          open={openRow === 'day'}
          onToggle={() => setOpenRow(openRow === 'day' ? null : 'day')}
        >
          {cadence !== 'monthly' && (
            <div className="mb-4 grid grid-cols-6 gap-1" role="group" aria-label="Meses de cobro">
              {MONTHS_SHORT.map((label, i) => (
                <PickButton key={label} selected={isBillingMonth(cadence, month, i + 1)} label={capitalize(MONTHS[i]!)} onClick={() => changeMonth(i + 1)}>{label}</PickButton>
              ))}
            </div>
          )}
          <div className="grid grid-cols-7 gap-0.5" role="group" aria-label="Día de cobro">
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
          <div className="grid grid-cols-6 gap-1 p-0.5">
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
      {pad.room}
    </form>
  );
}
