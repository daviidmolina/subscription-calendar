/**
 * Buzón de los grupos. Guarda un único texto cifrado por grupo y no sabe qué contiene: el código y la clave
 * nunca salen de los móviles. Necesita una base de datos D1 enlazada con el nombre `DB`.
 */
interface Result<T> { results: T[]; meta: { changes: number } }
interface Statement { bind(...values: unknown[]): Statement; run<T>(): Promise<Result<T>> }
interface Database { prepare(sql: string): Statement }
interface Context { request: Request; env: { DB?: Database } }

/** Topes para que un uso indebido no llene los 500 MB que admite una base gratuita. */
const MAX_DATA = 64_000;
const MAX_GROUPS = 5_000;

const TABLE = 'CREATE TABLE IF NOT EXISTS mailboxes (id TEXT PRIMARY KEY, rev INTEGER NOT NULL, data TEXT NOT NULL, updated TEXT NOT NULL)';

const reply = (status: number, body?: object) =>
  new Response(body && JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-al-dia': '1' },
  });

/** Se guarda solo la huella del identificador: ni siquiera leyendo la base se podría escribir en un grupo. */
async function mailboxId(request: Request): Promise<string | null> {
  const token = /^Bearer ([0-9a-f]{64})$/.exec(request.headers.get('authorization') ?? '')?.[1];
  if (!token) return null;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function onRequest({ request, env }: Context): Promise<Response> {
  const db = env.DB;
  if (!db) return reply(503, { error: 'not_configured' });
  const id = await mailboxId(request);
  if (!id) return reply(401, { error: 'unauthorized' });

  const run = async <T = unknown>(sql: string, ...values: unknown[]) => {
    try {
      return await db.prepare(sql).bind(...values).run<T>();
    } catch (error) {
      // La tabla se crea sola la primera vez.
      if (!String(error).includes('no such table')) throw error;
      await db.prepare(TABLE).run();
      return db.prepare(sql).bind(...values).run<T>();
    }
  };
  const read = async () => (await run<{ rev: number; data: string }>('SELECT rev, data FROM mailboxes WHERE id = ?', id)).results[0];

  try {
    if (request.method === 'GET') {
      const row = await read();
      if (!row) return reply(404, { error: 'not_found' });
      return String(row.rev) === new URL(request.url).searchParams.get('rev') ? reply(204) : reply(200, row);
    }
    if (request.method === 'PUT') {
      if (Number(request.headers.get('content-length')) > MAX_DATA + 1000) return reply(413, { error: 'too_large' });
      const body = (await request.json().catch(() => null)) as { rev?: unknown; data?: unknown } | null;
      if (!body || !Number.isSafeInteger(body.rev) || typeof body.data !== 'string') return reply(400, { error: 'bad_request' });
      const { rev, data } = body as { rev: number; data: string };
      if (data.length > MAX_DATA) return reply(413, { error: 'too_large' });
      const now = new Date().toISOString();
      const { meta } =
        rev === 0
          ? await run(
              'INSERT INTO mailboxes (id, rev, data, updated) SELECT ?, 1, ?, ? WHERE (SELECT COALESCE(MAX(rowid), 0) FROM mailboxes) < ? ON CONFLICT DO NOTHING',
              id, data, now, MAX_GROUPS,
            )
          : // Solo escribe quien parte de la última versión; así nadie pisa un cambio que no ha visto.
            await run('UPDATE mailboxes SET rev = rev + 1, data = ?, updated = ? WHERE id = ? AND rev = ?', data, now, id, rev);
      if (meta.changes > 0) return reply(200, { rev: rev + 1 });
      if (await read()) return reply(409, { error: 'conflict' });
      return rev === 0 ? reply(507, { error: 'full' }) : reply(404, { error: 'not_found' });
    }
    if (request.method === 'DELETE') {
      await run('DELETE FROM mailboxes WHERE id = ?', id);
      return reply(200, {});
    }
    return reply(405, { error: 'method' });
  } catch {
    return reply(503, { error: 'unavailable' });
  }
}
