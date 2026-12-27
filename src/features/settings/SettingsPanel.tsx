import { Download, FlaskConical, Users, MonitorSmartphone, Moon, RotateCcw, Smartphone, Sun, Upload, type LucideIcon } from 'lucide-react';
import { useRef, type ReactNode } from 'react';
import { demoSubscriptions } from '@/data/demo';
import { useApp } from '@/data/store';
import { BackupError, parseBackup } from '@/domain/backup';
import type { MotionPreference, ThemePreference } from '@/domain/types';
import { Segmented } from '@/ui/controls';
import { isEmbedded, useSystemCalm } from '@/ui/hooks';
import { usePanel, usePanels } from '@/ui/panels';
import { Sheet } from '@/ui/Sheet';
import { exportBackup } from './files';
import { isIos, isStandalone, useInstall } from './install';

export function SettingsPanel() {
  const panel = usePanel('settings');
  const close = usePanels((s) => s.close);
  const open = usePanels((s) => s.open);
  const { settings, subscriptions, groups, now, storageOk, changeSettings, replaceAll, showToast } = useApp();
  const file = useRef<HTMLInputElement>(null);
  const install = useInstall();
  const systemCalm = useSystemCalm();

  const save = async () => {
    if (await exportBackup(subscriptions)) showToast('Copia de seguridad guardada');
    else showToast('No se ha guardado la copia');
  };
  const restore = async (chosen: File | undefined) => {
    if (!chosen) return;
    try {
      const restored = parseBackup(await chosen.text());
      replaceAll(restored, restored.length === 1 ? '1 cargo importado' : `${restored.length} cargos importados`, { keepGroups: true });
      close('settings');
    } catch (error) {
      showToast(error instanceof BackupError ? error.message : 'No se ha podido leer el archivo.');
    }
  };

  return (
    <Sheet open={!!panel} onClose={() => close('settings')} title="Ajustes">
      <Group title="Aspecto">
        <div className="p-3">
          <Segmented<ThemePreference>
            label="Tema"
            value={settings.theme}
            onChange={(theme) => changeSettings({ theme })}
            options={[
              { value: 'auto', label: <><MonitorSmartphone size={15} />Auto</> },
              { value: 'light', label: <><Sun size={15} />Claro</> },
              { value: 'dark', label: <><Moon size={15} />Oscuro</> },
            ]}
          />
        </div>
      </Group>

      <Group
        title="Animaciones"
        note={systemCalm && settings.motion === 'auto' ? 'Tu dispositivo tiene activado «Reducir movimiento». Elige «Completas» para ver pasar las hojas del calendario.' : undefined}
      >
        <div className="p-3">
          <Segmented<MotionPreference>
            label="Animaciones"
            value={settings.motion}
            onChange={(motion) => changeSettings({ motion })}
            options={[
              { value: 'auto', label: 'Auto' },
              { value: 'full', label: 'Completas' },
              { value: 'reduced', label: 'Reducidas' },
            ]}
          />
        </div>
      </Group>

      <Group title="Grupos" note={groups.length ? undefined : 'Reparte el alquiler, la luz o un plan familiar con quien quieras.'}>
        <Row icon={Users} label={groups.length ? `Mis grupos (${groups.length})` : 'Compartir gastos'} onClick={() => open({ type: 'groups' })} />
      </Group>

      <Group title="Copia de seguridad" note={`Al importar una copia se sustituyen las suscripciones y recibos actuales${groups.length ? ', salvo los de tus grupos' : ''}. Podrás deshacerlo.`}>
        <Row icon={Download} label="Exportar copia" onClick={save} disabled={subscriptions.length === 0} />
        <Row icon={Upload} label="Importar copia" onClick={() => file.current?.click()} />
        <input
          ref={file}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => {
            void restore(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </Group>

      <Group title="Datos" note={groups.length ? 'En los dos casos sales también de tus grupos. Las demás personas conservan los gastos.' : undefined}>
        <Row
          icon={FlaskConical}
          label="Cargar datos de demostración"
          onClick={() => {
            replaceAll(demoSubscriptions(now), 'Demostración cargada', { demo: true });
            close('settings');
          }}
        />
        <Row
          icon={RotateCcw}
          label="Empezar de cero"
          danger
          disabled={subscriptions.length === 0 && groups.length === 0 && !settings.demo}
          onClick={() => {
            replaceAll([], 'Se han borrado todas las suscripciones y recibos');
            close('settings');
          }}
        />
      </Group>

      {!isEmbedded && !isStandalone() && (install || isIos()) && (
        <Group title="Instalar" note={install ? undefined : 'En Safari, toca Compartir y después «Añadir a pantalla de inicio».'}>
          {install && <Row icon={Smartphone} label="Instalar Al día" onClick={install} />}
        </Group>
      )}

      <p className="px-4 pt-1 text-[14px] leading-relaxed text-ink-2">
        {storageOk
          ? `${groups.length ? 'Los gastos de tus grupos se guardan cifrados en internet; el resto, solo en este dispositivo.' : 'Tus datos se guardan solo en este dispositivo.'} No hay registro, ni conexión con tu banco, ni seguimiento. `
          : 'Este navegador no permite guardar datos ahora mismo. Exporta una copia para no perder los cambios. '}
        Los cargos son previsiones según la fecha de renovación. Los logotipos pertenecen a sus respectivas marcas.
      </p>
    </Sheet>
  );
}

function Group({ title, note, children }: { title: string; note?: string; children?: ReactNode }) {
  return (
    <section className="pb-6">
      <h3 className="px-4 pb-2 text-[14px] font-medium text-ink-2">{title}</h3>
      {children && <div className="overflow-hidden rounded-2xl bg-fill [&>*+*]:border-t [&>*+*]:border-line">{children}</div>}
      {note && <p className="px-4 pt-2 text-[14px] leading-snug text-ink-2">{note}</p>}
    </section>
  );
}

function Row({ icon: Icon, label, onClick, danger, disabled }: { icon: LucideIcon; label: string; onClick: () => void; danger?: boolean; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`press-row flex min-h-[52px] w-full items-center gap-3.5 px-4 text-left text-[16px] disabled:opacity-40 ${danger ? 'text-accent' : ''}`}
    >
      <Icon size={19} strokeWidth={1.9} className={danger ? '' : 'text-ink-2'} />
      {label}
    </button>
  );
}
