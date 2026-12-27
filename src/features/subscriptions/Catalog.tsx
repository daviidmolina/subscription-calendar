import { Plus, Search } from 'lucide-react';
import { useState } from 'react';
import { BILL_GROUPS, BILLS, type Bill, type BillGroup } from '@/data/bills';
import { FEATURED_COUNT, isBill, searchCatalog, SERVICES, type Service } from '@/data/catalog';
import { BrandIcon } from '@/ui/BrandIcon';
import { Segmented } from '@/ui/controls';
import { usePanel, usePanels } from '@/ui/panels';
import { Sheet } from '@/ui/Sheet';

export function Catalog() {
  const panel = usePanel('catalog');
  const close = usePanels((s) => s.close);
  return (
    <Sheet tall open={!!panel} onClose={() => close('catalog')} title="Añadir">
      <CatalogContent />
    </Sheet>
  );
}

type Item = Service | Bill;

/** Las operadoras tienen logotipo, pero su sitio está entre los recibos. */
const OPERATORS = SERVICES.filter((s) => s.category === 'hogar');
const MORE_SERVICES = SERVICES.slice(FEATURED_COUNT).filter((s) => s.category !== 'hogar');

function CatalogContent() {
  const open = usePanels((s) => s.open);
  const [tab, setTab] = useState<'services' | 'bills'>('services');
  const [query, setQuery] = useState('');
  const name = query.trim();
  const results = searchCatalog(query);
  const pick = (item: Item) =>
    open({ type: 'form', name: item.name, ...(isBill(item) ? { billId: item.id } : { serviceId: item.id }) });
  const create = () => open({ type: 'form', name });

  return (
    <div className="min-h-[min(560px,66dvh)]">
      <form
        className="sticky top-0 z-10 -mx-5 bg-raised px-5 pb-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (results[0] && name) pick(results[0]);
          else create();
        }}
      >
        <label className="flex h-12 items-center gap-2.5 rounded-[15px] bg-fill px-4 focus-within:ring-2 focus-within:ring-ink/25">
          <Search size={18} className="flex-none text-ink-2" />
          <input
            className="h-full w-full bg-transparent text-[17px] outline-none"
            aria-label="Buscar un servicio o recibo, o escribir un nombre"
            placeholder="Busca o escribe un nombre"
            value={query}
            maxLength={60}
            onChange={(e) => setQuery(e.target.value)}
            autoComplete="off"
            enterKeyHint="next"
          />
        </label>
      </form>
      {!name && (
        <div className="pb-3">
          <Segmented
            label="Qué quieres añadir"
            value={tab}
            onChange={setTab}
            options={[{ value: 'services', label: 'Suscripciones' }, { value: 'bills', label: 'Recibos' }]}
          />
        </div>
      )}
      <button type="button" onClick={create} className="press-row -mx-2 flex w-[calc(100%+16px)] items-center gap-3.5 rounded-2xl p-2 text-left">
        <span className="grid size-[46px] flex-none place-items-center rounded-[23.5%] bg-fill"><Plus size={20} strokeWidth={2.2} /></span>
        <span className="min-w-0 truncate text-[16px] font-medium">{name ? `Crear «${name}»` : 'Crear desde cero'}</span>
      </button>
      {name ? (
        <Grid items={results} onPick={pick} />
      ) : tab === 'bills' ? (
        (Object.keys(BILL_GROUPS) as BillGroup[]).map((group) => (
          <section key={group} className="mt-5">
            <h3 className="text-[15px] font-semibold text-ink-2">{BILL_GROUPS[group]}</h3>
            <Grid items={[...BILLS.filter((b) => b.group === group), ...(group === 'suministros' ? OPERATORS : [])]} onPick={pick} />
          </section>
        ))
      ) : (
        <>
          <Grid items={SERVICES.slice(0, FEATURED_COUNT)} onPick={pick} />
          <h3 className="mt-6 text-[15px] font-semibold text-ink-2">Más servicios</h3>
          <Grid items={MORE_SERVICES} onPick={pick} />
        </>
      )}
    </div>
  );
}

function Grid({ items, onPick }: { items: Item[]; onPick: (item: Item) => void }) {
  return (
    <ul className="mt-3 grid grid-cols-3 gap-x-1 gap-y-2 min-[380px]:grid-cols-4">
      {items.map((s) => (
        <li key={`${isBill(s) ? 'bill' : 'service'}-${s.id}`}>
          <button type="button" onClick={() => onPick(s)} className="press flex w-full flex-col items-center gap-2 rounded-2xl px-1 py-2.5 hover:bg-fill">
            <BrandIcon icon={isBill(s) ? { kind: 'glyph', id: s.glyph } : { kind: 'brand', id: s.id }} name={s.name} color={s.color} size={52} />
            <span className="line-clamp-2 text-center text-[13px] leading-tight">{s.name}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
