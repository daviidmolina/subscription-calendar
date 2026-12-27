import { Plus, Search } from 'lucide-react';
import { useState } from 'react';
import { FEATURED_COUNT, searchServices, SERVICES, type Service } from '@/data/catalog';
import { BrandIcon } from '@/ui/BrandIcon';
import { usePanel, usePanels } from '@/ui/panels';
import { Sheet } from '@/ui/Sheet';

export function Catalog() {
  const panel = usePanel('catalog');
  const close = usePanels((s) => s.close);
  return (
    <Sheet tall open={!!panel} onClose={() => close('catalog')} title="Nueva suscripción">
      <CatalogContent />
    </Sheet>
  );
}

function CatalogContent() {
  const open = usePanels((s) => s.open);
  const [query, setQuery] = useState('');
  const name = query.trim();
  const results = searchServices(query);
  const pick = (service: Service) => open({ type: 'form', serviceId: service.id, name: service.name });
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
            aria-label="Buscar un servicio o escribir un nombre"
            placeholder="Busca o escribe un nombre"
            value={query}
            maxLength={60}
            onChange={(e) => setQuery(e.target.value)}
            autoComplete="off"
            enterKeyHint="next"
          />
        </label>
      </form>
      <button type="button" onClick={create} className="press-row -mx-2 flex w-[calc(100%+16px)] items-center gap-3.5 rounded-2xl p-2 text-left">
        <span className="grid size-[46px] flex-none place-items-center rounded-[23.5%] bg-fill"><Plus size={20} strokeWidth={2.2} /></span>
        <span className="min-w-0 truncate text-[16px] font-medium">{name ? `Crear «${name}»` : 'Crear una personalizada'}</span>
      </button>
      {name ? (
        <Grid services={results} onPick={pick} />
      ) : (
        <>
          <Grid services={SERVICES.slice(0, FEATURED_COUNT)} onPick={pick} />
          <h3 className="mt-6 text-[15px] font-semibold text-ink-2">Más servicios</h3>
          <Grid services={SERVICES.slice(FEATURED_COUNT)} onPick={pick} />
        </>
      )}
    </div>
  );
}

function Grid({ services, onPick }: { services: Service[]; onPick: (service: Service) => void }) {
  return (
    <ul className="mt-3 grid grid-cols-3 gap-x-1 gap-y-2 min-[380px]:grid-cols-4">
      {services.map((s) => (
        <li key={s.id}>
          <button type="button" onClick={() => onPick(s)} className="press flex w-full flex-col items-center gap-2 rounded-2xl px-1 py-2.5 hover:bg-fill">
            <BrandIcon icon={{ kind: 'brand', id: s.id }} name={s.name} color={s.color} size={52} />
            <span className="line-clamp-2 text-center text-[13px] leading-tight">{s.name}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
