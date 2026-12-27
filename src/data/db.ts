import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import { readSubscription } from '@/domain/backup';
import { readGroup, type Group } from '@/domain/groups';
import type { Settings, Subscription } from '@/domain/types';

interface Schema extends DBSchema {
  subscriptions: { key: string; value: Subscription };
  settings: { key: string; value: unknown };
}

let connection: Promise<IDBPDatabase<Schema>> | undefined;
const connect = () =>
  openDB<Schema>('al-dia', 1, {
    upgrade(db) {
      db.createObjectStore('subscriptions', { keyPath: 'id' });
      db.createObjectStore('settings');
    },
    terminated: () => (connection = undefined),
  });

/** En iOS la apertura se queda a veces sin respuesta: pasado este tiempo se da por fallida y se vuelve a intentar. */
const OPEN_TIMEOUT = 3_000;
const open = () =>
  (connection ??= new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), OPEN_TIMEOUT);
    connect().then(resolve, reject).finally(() => clearTimeout(timer));
  }));

/** iOS cierra a veces la base de datos con la aplicación en segundo plano. Con una conexión nueva vuelve a funcionar. */
async function withDatabase<T>(work: (db: IDBPDatabase<Schema>) => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    const current = open();
    try {
      return await work(await current);
    } catch (error) {
      if (connection === current) connection = undefined;
      current.then((db) => db.close()).catch(() => {});
      if (attempt === 3) throw error;
      await new Promise((resolve) => setTimeout(resolve, 150 * attempt));
    }
  }
}

export const loadAll = (): Promise<{ subscriptions: Subscription[]; settings: Partial<Settings>; groups: Group[] }> =>
  withDatabase(async (db) => {
    const [rows, settings, groups] = await Promise.all([db.getAll('subscriptions'), db.get('settings', 'app'), db.get('settings', 'groups')]);
    return {
      subscriptions: rows.map(readSubscription).filter((s) => s !== null),
      settings: (settings as Partial<Settings> | undefined) ?? {},
      groups: Array.isArray(groups) ? groups.map(readGroup).filter((g) => g !== null) : [],
    };
  });

/** Sustituye todo el contenido en una sola transacción: o se guarda completo o no cambia nada. */
export const saveAll = (subscriptions: readonly Subscription[], settings: Settings, groups: Group[]): Promise<void> =>
  withDatabase(async (db) => {
    const tx = db.transaction(['subscriptions', 'settings'], 'readwrite');
    const store = tx.objectStore('subscriptions');
    const writes = [
      store.clear(),
      ...subscriptions.map((s) => store.put(s)),
      tx.objectStore('settings').put(settings, 'app'),
      tx.objectStore('settings').put(groups, 'groups'),
    ];
    await Promise.all([...writes, tx.done]);
  });

/** Pide al navegador que no borre los datos si falta espacio o la aplicación pasa un tiempo sin abrirse. */
export async function protectStorage(): Promise<void> {
  try {
    if (!(await navigator.storage.persisted())) await navigator.storage.persist();
  } catch {
    /* No todos los navegadores lo admiten. */
  }
}
