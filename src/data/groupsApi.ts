import { readContent, type GroupContent } from '@/domain/groups';

/** Sin letras que se confundan entre sí. Veinte caracteres son 100 bits: no se puede adivinar. */
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

const grouped = (code: string) => code.match(/.{5}/g)!.join('-');
export const newCode = () => grouped([...crypto.getRandomValues(new Uint8Array(20))].map((byte) => ALPHABET[byte % 32]).join(''));

/** Encuentra el código aunque se pegue el mensaje entero, en minúsculas o sin guiones. */
export function readCode(text: string): string | null {
  const matches = text.match(/(?<![a-z0-9])[a-z0-9]{5}([\s-]?[a-z0-9]{5}){3}(?![a-z0-9])/gi);
  // En la invitación el código va al final; delante puede haber un nombre de grupo que se le parezca.
  const found = matches?.at(-1);
  const code = found?.toUpperCase().replace(/[\s-]/g, '').replaceAll('O', '0').replace(/[IL]/g, '1');
  return code && !code.includes('U') ? grouped(code) : null;
}

/** `closed`: el grupo ya no existe. `outdated`: lo ha escrito una versión más nueva de la aplicación. */
export type GroupProblem = 'offline' | 'unavailable' | 'closed' | 'full' | 'too_large' | 'outdated';
export class GroupError extends Error {
  constructor(readonly problem: GroupProblem) {
    super(problem);
  }
}

const FORMAT = 1;
const bytes = (text: string) => new TextEncoder().encode(text);
const toHex = (data: ArrayBuffer) => Array.from(new Uint8Array(data), (byte) => byte.toString(16).padStart(2, '0')).join('');
const toBase64 = (data: Uint8Array) => btoa(Array.from(data, (byte) => String.fromCharCode(byte)).join(''));
const fromBase64 = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

/** Del código salen el secreto que abre el buzón, la clave, que nunca se envía, y un identificador que no revela nada. */
async function secrets(code: string): Promise<{ id: string; token: string; key: CryptoKey }> {
  const material = await crypto.subtle.importKey('raw', bytes(code), 'HKDF', false, ['deriveBits', 'deriveKey']);
  const hkdf = (info: string) => ({ name: 'HKDF', hash: 'SHA-256', salt: bytes('al-dia'), info: bytes(info) });
  const [token, key, id] = await Promise.all([
    crypto.subtle.deriveBits(hkdf('buzon'), material, 256),
    crypto.subtle.deriveKey(hkdf('clave'), material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']),
    crypto.subtle.deriveBits(hkdf('grupo'), material, 96),
  ]);
  return { id: toHex(id), token: toHex(token), key };
}

export const groupId = async (code: string) => (await secrets(code)).id;

export async function seal(code: string, content: GroupContent): Promise<string> {
  const { key } = await secrets(code);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes(JSON.stringify({ v: FORMAT, ...content })));
  return `${toBase64(iv)}.${toBase64(new Uint8Array(data))}`;
}

export async function unseal(code: string, sealed: string): Promise<GroupContent> {
  const { key } = await secrets(code);
  const [iv = '', data = ''] = sealed.split('.');
  let received: { v?: unknown };
  try {
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromBase64(iv) }, key, fromBase64(data));
    received = JSON.parse(new TextDecoder().decode(plain));
  } catch {
    throw new GroupError('unavailable');
  }
  const content = received?.v === FORMAT ? readContent(received) : null;
  if (!content) throw new GroupError('outdated');
  return content;
}

async function call(code: string, method: string, query = '', body?: object): Promise<Response> {
  const { token } = await secrets(code);
  let response: Response;
  try {
    response = await fetch(new URL(`api/group${query}`, document.baseURI), {
      method,
      headers: { authorization: `Bearer ${token}`, ...(body && { 'content-type': 'application/json' }) },
      body: body && JSON.stringify(body),
      cache: 'no-store',
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new GroupError('offline');
  }
  // Sin la marca responde otra cosa (límite diario, página de error…): no significa que el grupo se haya cerrado.
  if (!response.headers.has('x-al-dia')) throw new GroupError('unavailable');
  if (response.ok || response.status === 409) return response;
  throw new GroupError(({ 404: 'closed', 413: 'too_large', 507: 'full' } as const)[response.status as 404] ?? 'unavailable');
}

/** Lee el grupo. Devuelve `null` si no hay nada más nuevo que `rev`. */
export async function pull(code: string, rev: number): Promise<{ rev: number; content: GroupContent } | null> {
  const response = await call(code, 'GET', `?rev=${rev}`);
  if (response.status === 204) return null;
  const body = (await response.json()) as { rev: number; data: string };
  return { rev: body.rev, content: await unseal(code, body.data) };
}

/** Escribe partiendo de `rev` (0 para crearlo). Devuelve la versión nueva, o `null` si alguien se ha adelantado. */
export async function push(code: string, rev: number, content: GroupContent): Promise<number | null> {
  const response = await call(code, 'PUT', '', { rev, data: await seal(code, content) });
  return response.status === 409 ? null : ((await response.json()) as { rev: number }).rev;
}

export const destroy = async (code: string) => void (await call(code, 'DELETE'));
