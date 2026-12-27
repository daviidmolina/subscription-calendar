import { Copy, DoorOpen, RefreshCw, Share2, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { closeGroup, newMember, PROBLEMS, syncNow, useSync } from '@/data/groups';
import { useApp } from '@/data/store';
import { cleanName, MAX_MEMBERS, type Group } from '@/domain/groups';
import { Button, IconButton } from '@/ui/controls';
import { usePanel, usePanels } from '@/ui/panels';
import { Sheet } from '@/ui/Sheet';
import { inputClass, useAction } from './useAction';

const time = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

/** Un grupo: su código, sus personas y cómo salir. */
export function GroupPanel() {
  const panel = usePanel('group');
  const close = usePanels((s) => s.close);
  const group = useApp((s) => s.groups.find((g) => g.id === panel?.id));
  return (
    <Sheet tall open={!!panel && !!group} onClose={() => close('group')} title={group?.name ?? ''}>
      {group && <Content key={group.id} group={group} />}
    </Sheet>
  );
}

function Content({ group }: { group: Group }) {
  const { showToast, editGroup, forgetGroup } = useApp();
  const count = useApp((s) => s.subscriptions.filter((x) => x.shared?.group === group.id).length);
  const { busy: syncing, problems } = useSync();
  const { busy, error, run } = useAction();
  const [person, setPerson] = useState('');
  const [confirming, setConfirming] = useState<'leave' | 'close' | null>(null);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(group.code);
      showToast('Código copiado');
    } catch {
      showToast('No se ha podido copiar. Selecciona el código');
    }
  };
  const share = () =>
    navigator.share({ text: `Únete a «${group.name}» en Al día (${window.location.origin}). Entra en Ajustes › Grupos y pega este código: ${group.code}` }).catch(() => {});
  const addPerson = () => {
    if (!cleanName(person)) return;
    editGroup(group.id, { members: [...group.members, newMember(person)] });
    setPerson('');
  };

  const problem = problems[group.id];
  const status = syncing ? 'Sincronizando…' : problem ? PROBLEMS[problem] : group.syncedAt ? `Al día el ${time.format(new Date(group.syncedAt))}` : 'Pendiente de sincronizar';

  return (
    <>
      <div className="rounded-2xl bg-fill px-4 py-5 text-center">
        <p className="text-[14px] text-ink-2">Código para unirse</p>
        <p className="tnum mt-1 text-[18px] font-semibold break-words select-all min-[380px]:text-[20px]">{group.code}</p>
        <div className="mt-4 flex gap-2">
          <Button tone="soft" className="flex-1" onClick={() => void copy()}><Copy size={17} />Copiar</Button>
          {'share' in navigator && <Button tone="soft" className="flex-1" onClick={() => void share()}><Share2 size={17} />Enviar</Button>}
        </div>
      </div>
      <p className="px-4 pt-2.5 text-[14px] leading-snug text-ink-2">Envíalo solo a las personas del grupo: quien lo tenga puede ver y cambiar sus gastos.</p>

      <h3 className="px-1 pt-6 pb-1 text-[16px] font-semibold">Personas</h3>
      <ul>
        {group.members.map((m) => (
          <li key={m.id} className="flex min-h-12 items-center gap-2 border-b border-line pl-1">
            <span className="min-w-0 flex-1 truncate text-[16px]">{m.name}{m.id === group.me && <span className="text-ink-2"> (tú)</span>}</span>
            {!m.joined && <span className="flex-none text-[14px] text-ink-2">Sin unirse</span>}
            {m.id !== group.me && (
              <IconButton label={`Quitar a ${m.name}`} onClick={() => {
                editGroup(group.id, { members: group.members.filter((x) => x.id !== m.id) });
                showToast(`Has quitado a ${m.name}`, () => {
                  const now = useApp.getState().groups.find((g) => g.id === group.id);
                  if (now && !now.members.some((x) => x.id === m.id)) editGroup(group.id, { members: [...now.members, m] });
                });
              }}><X size={17} /></IconButton>
            )}
          </li>
        ))}
      </ul>
      {group.members.length < MAX_MEMBERS && (
        <form className="flex gap-2 pt-3" noValidate onSubmit={(e) => { e.preventDefault(); addPerson(); }}>
          <input aria-label="Nombre de otra persona" placeholder="Añadir a alguien" value={person} maxLength={30} autoComplete="off" onChange={(e) => setPerson(e.target.value)} className={inputClass} />
          <Button type="submit" tone="soft" className="flex-none" disabled={!cleanName(person)}>Añadir</Button>
        </form>
      )}
      <p className="px-1 pt-2 text-[14px] leading-snug text-ink-2">Apunta a todos, usen o no la app: el gasto se reparte entre las personas de esta lista.</p>

      <div className="flex items-center gap-3 px-1 py-6">
        <div className="min-w-0 flex-1">
          <p className="text-[16px] font-medium">{count === 1 ? '1 gasto en el grupo' : `${count} gastos en el grupo`}</p>
          <p role="status" className="text-[14px] leading-snug text-ink-2">{status}</p>
          {count === 0 && <p className="pt-1 text-[14px] leading-snug text-ink-2">Añade o abre un gasto y elige «Compartido».</p>}
        </div>
        <Button tone="soft" aria-label="Sincronizar ahora" disabled={syncing} onClick={() => void syncNow()}><RefreshCw size={18} /></Button>
      </div>

      {confirming ? (
        <div className="space-y-3 rounded-2xl bg-fill p-4">
          <p className="text-[15px] leading-snug">
            {confirming === 'leave'
              ? 'Dejarás de recibir cambios. En este móvil se quedan los gastos con tu parte. Los demás te seguirán contando en el reparto hasta que te quiten de la lista.'
              : 'Se borrará de internet para todos. Cada persona conserva en su móvil los gastos que ya tiene.'}
          </p>
          <div className="grid grid-cols-2 gap-3">
            <Button tone="soft" onClick={() => setConfirming(null)}>Cancelar</Button>
            <Button tone="danger" disabled={busy} onClick={() => void run(async () => {
              if (confirming === 'close') await closeGroup(group.id);
              else forgetGroup(group.id);
              showToast(confirming === 'close' ? `«${group.name}» se ha cerrado` : `Has salido de «${group.name}»`);
            })}>{confirming === 'close' ? 'Cerrar grupo' : 'Salir'}</Button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <Button tone="soft" className="px-2" onClick={() => setConfirming('leave')}><DoorOpen size={17} />Salir</Button>
          <Button tone="danger" className="px-2" onClick={() => setConfirming('close')}><Trash2 size={17} />Cerrar grupo</Button>
        </div>
      )}
      <p role="alert" className="min-h-6 px-1 pt-3 text-[14px] text-accent">{error}</p>
    </>
  );
}
