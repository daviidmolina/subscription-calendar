import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import { readSubscription } from '@/domain/backup';
import { readGroup, type Group } from '@/domain/groups';
import type { Settings, Subscription } from '@/domain/types';

interface Schema extends DBSchema {
  subscriptions: { key: string; value: Subscription };
  settings: { key: string; value: unknown };
}

let connection: Promise<IDBPDatabase<Schema>> | undefined;
const open = () =>
  (connection ??= openDB<Schema>('al-dia', 1, {
    upgrade(db) {
      db.createObjectStore('subscriptions', { keyPath: 'id' });
      db.createObjectStore('settings');
    },
    terminated: () => (connection = undefined),
  }).catch((error) => {
    connection = undefined;
    throw error;
  }));

export async function loadAll(): Promise<{ subscriptions: Subscription[]; settings: Partial<Settings>; groups: Group[] }> {
  const db = await open();
  const [rows, settings, groups] = await Promise.all([db.getAll('subscriptions'), db.get('settings', 'app'), db.get('settings', 'groups')]);
  return {
    subscriptions: rows.map(readSubscription).filter((s) => s !== null),
    settings: (settings as Partial<Settings> | undefined) ?? {},
    groups: Array.isArray(groups) ? groups.map(readGroup).filter((g) => g !== null) : [],
  };
}

/** Sustituye todo el contenido en una sola transacción: o se guarda completo o no cambia nada. */
export async function saveAll(subscriptions: readonly Subscription[], settings: Settings, groups: Group[]): Promise<void> {
  const db = await open();
  const tx = db.transaction(['subscriptions', 'settings'], 'readwrite');
  const store = tx.objectStore('subscriptions');
  void store.clear();
  for (const s of subscriptions) void store.put(s);
  void tx.objectStore('settings').put(settings, 'app');
  void tx.objectStore('settings').put(groups, 'groups');
  await tx.done;
}
