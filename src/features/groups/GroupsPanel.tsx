import { ArrowLeft, ChevronRight, Plus, Users } from 'lucide-react';
import { useState } from 'react';
import { createGroup, joinGroup, peekGroup } from '@/data/groups';
import { readCode } from '@/data/groupsApi';
import { useApp } from '@/data/store';
import { cleanName, MAX_MEMBERS, type GroupContent } from '@/domain/groups';
import { Button, Segmented } from '@/ui/controls';
import { usePanel, usePanels } from '@/ui/panels';
import { Sheet } from '@/ui/Sheet';
import { inputClass, useAction } from './useAction';

/** Grupos de esta persona, y cómo crear otro o entrar en uno. */
export function GroupsPanel() {
  const panel = usePanel('groups');
  const { open, close } = usePanels();
  const groups = useApp((s) => s.groups);
  const demo = useApp((s) => s.settings.demo);
  return (
    <Sheet tall open={!!panel} onClose={() => close('groups')} title="Grupos">
      {demo ? (
        <p className="py-6 text-center text-[16px] leading-relaxed text-ink-2">Estás con los datos de demostración. Elige «Empezar de cero» en Ajustes para crear un grupo o unirte a uno.</p>
      ) : (
        <>
          {groups.length > 0 ? (
            <ul className="mb-6 overflow-hidden rounded-2xl bg-fill [&>*+*]:border-t [&>*+*]:border-line">
              {groups.map((g) => (
                <li key={g.id}>
                  <button type="button" onClick={() => open({ type: 'group', id: g.id })} className="press-row flex min-h-[60px] w-full items-center gap-3.5 px-4 text-left">
                    <Users size={19} className="flex-none text-ink-2" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[16px] font-medium">{g.name}</span>
                      <span className="block text-[14px] text-ink-2">{g.members.length === 1 ? 'Solo tú' : `${g.members.length} personas`}</span>
                    </span>
                    <ChevronRight size={17} className="flex-none text-ink-3" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-1 pb-4 text-[16px] leading-relaxed text-ink-2">
              Lo que apunte una persona del grupo lo ven todas, y en tus totales solo suma tu parte. El resto de tus gastos no sale de este dispositivo.
            </p>
          )}
          <AddGroup key={groups.length} knownName={groups[0]?.members.find((m) => m.id === groups[0]!.me)?.name ?? ''} />
        </>
      )}
    </Sheet>
  );
}

function AddGroup({ knownName }: { knownName: string }) {
  const { open } = usePanels();
  const showToast = useApp((s) => s.showToast);
  const { busy, error, setError, run } = useAction();
  const groups = useApp((s) => s.groups);
  /** Con grupos ya creados, el formulario se abre a propósito: a la vista parecía un paso pendiente. */
  const [expanded, setExpanded] = useState(groups.length === 0);
  const [mode, setMode] = useState<'create' | 'join'>('create');
  const [name, setName] = useState('');
  const [ownName, setOwnName] = useState(knownName);
  const [text, setText] = useState('');
  const [found, setFound] = useState<{ code: string; content: GroupContent } | null>(null);

  const reset = () => {
    setName('');
    setText('');
    setFound(null);
    setError(null);
  };
  const create = () => {
    if (!cleanName(name)) return setError('Escribe el nombre del grupo.');
    const key = (text: string) => cleanName(text).toLocaleLowerCase('es');
    if (groups.some((g) => key(g.name) === key(name))) return setError(`Ya tienes un grupo «${cleanName(name)}». Ábrelo en la lista o usa otro nombre.`);
    if (!cleanName(ownName)) return setError('Escribe tu nombre para que los demás sepan quién eres.');
    void run(async () => {
      const id = await createGroup(name, ownName);
      reset();
      open({ type: 'group', id });
    });
  };
  const search = () => {
    const code = readCode(text);
    if (!code) return setError('El código tiene cuatro grupos de cinco caracteres. Revisa que esté completo.');
    void run(async () => setFound({ code, content: await peekGroup(code) }));
  };
  const join = (who: { member: string } | { name: string }) => {
    if (!found) return;
    if ('name' in who && !cleanName(who.name)) return setError('Escribe tu nombre para que los demás sepan quién eres.');
    void run(async () => {
      const { id, repeated } = await joinGroup(found.code, who);
      reset();
      open({ type: 'group', id });
      if (repeated.length) showToast(`Repetido: ${repeated.join(', ')}. Borra el que sobre`);
    });
  };
  const message = <p role="alert" className="min-h-6 px-1 text-[14px] text-accent">{error}</p>;

  if (!expanded) {
    return <Button tone="soft" className="w-full" onClick={() => setExpanded(true)}><Plus size={18} />Añadir otro grupo</Button>;
  }
  if (found) {
    return (
      <div className="space-y-3">
        <button type="button" onClick={reset} className="press flex min-h-11 items-center gap-1.5 text-[15px] text-ink-2"><ArrowLeft size={17} />Otro código</button>
        <h3 className="px-1 text-[19px] font-semibold tracking-[-0.02em]">¿Quién eres en «{found.content.name}»?</h3>
        <ul className="overflow-hidden rounded-2xl bg-fill [&>*+*]:border-t [&>*+*]:border-line">
          {found.content.members.map((m) => (
            <li key={m.id}>
              <button type="button" disabled={busy} onClick={() => join({ member: m.id })} className="press-row flex min-h-[52px] w-full items-center justify-between gap-3 px-4 text-left text-[16px]">
                <span className="truncate font-medium">{m.name}</span>
                {m.joined && <span className="flex-none text-[14px] text-ink-2">Ya usa la app</span>}
              </button>
            </li>
          ))}
        </ul>
        <p className="px-1 text-[14px] leading-snug text-ink-2">Si cambias de móvil, vuelve a elegir tu nombre.</p>
        {found.content.members.length < MAX_MEMBERS && (
          <form className="flex gap-2 pt-1" noValidate onSubmit={(e) => { e.preventDefault(); join({ name: ownName }); }}>
            <input aria-label="Tu nombre, si no estás en la lista" placeholder="No estoy: mi nombre" value={ownName} maxLength={30} onChange={(e) => setOwnName(e.target.value)} className={inputClass} />
            <Button type="submit" tone="soft" className="flex-none" disabled={busy}>Unirme</Button>
          </form>
        )}
        {message}
      </div>
    );
  }
  return (
    <form
      className="space-y-3"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (mode === 'create') create();
        else search();
      }}
    >
      <Segmented
        label="Añadir un grupo"
        value={mode}
        onChange={(next) => {
          setMode(next);
          setError(null);
        }}
        options={[{ value: 'create', label: 'Crear un grupo' }, { value: 'join', label: 'Tengo un código' }]}
      />
      {mode === 'create' ? (
        <>
          <input aria-label="Nombre del grupo" placeholder="Nombre del grupo, por ejemplo Casa" value={name} maxLength={30} autoComplete="off" onChange={(e) => { setName(e.target.value); setError(null); }} className={inputClass} />
          <input aria-label="Tu nombre" placeholder="Tu nombre" autoComplete="off" value={ownName} maxLength={30} onChange={(e) => { setOwnName(e.target.value); setError(null); }} className={inputClass} />
          <Button type="submit" className="w-full" disabled={busy}>Crear grupo</Button>
        </>
      ) : (
        <>
          <input aria-label="Código del grupo" placeholder="Pega aquí el código" value={text} autoComplete="off" autoCapitalize="characters" spellCheck={false} onChange={(e) => setText(e.target.value)} className={inputClass} />
          <Button type="submit" className="w-full" disabled={busy}>Continuar</Button>
        </>
      )}
      {message}
    </form>
  );
}
