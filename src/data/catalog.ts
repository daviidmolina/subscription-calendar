import type { Subscription } from '@/domain/types';
import { BILLS, type Bill } from './bills';

export type CategoryId = 'video' | 'musica' | 'nube' | 'trabajo' | 'juegos' | 'otros' | 'hogar';

export const CATEGORIES: Record<CategoryId, string> = {
  video: 'Vídeo y deporte',
  musica: 'Música y audio',
  nube: 'Nube',
  trabajo: 'IA y trabajo',
  juegos: 'Juegos',
  otros: 'Otros',
  hogar: 'Casa y recibos',
};

export interface Service {
  id: string;
  name: string;
  category: CategoryId;
  /** Color corporativo, usado como color identificativo. */
  color: string;
  /** Fondo y tinta de la tesela del logotipo. */
  tile: string;
  ink: string;
  /** Tamaño del logotipo respecto a la tesela. */
  scale: number;
  logo: string;
  /** Otras formas habituales de escribir el nombre. */
  aliases?: string[];
}

type Row = [id: string, name: string, category: CategoryId, color: string, tile: string, ink: string, scale: number, aliases?: string[]];

const rows: Row[] = [
  ['netflix', 'Netflix', 'video', '#e50914', '#0b0b0b', '#e50914', 0.6],
  ['spotify', 'Spotify', 'musica', '#1db954', '#121212', '#1ed760', 0.68, ['spotify premium']],
  ['amazon-prime', 'Amazon Prime', 'video', '#00a8e1', '#0f86d6', '#ffffff', 0.78, ['prime', 'prime video', 'amazon prime video']],
  ['disney-plus', 'Disney+', 'video', '#1f3fae', '#0d1b4c', '#ffffff', 0.92, ['disney', 'disney plus']],
  ['hbo-max', 'HBO Max', 'video', '#7a45d6', '#0a0a0a', '#ffffff', 0.92, ['hbo', 'max']],
  ['youtube', 'YouTube Premium', 'video', '#ff0000', '#ffffff', '#ff0000', 0.72, ['youtube', 'yt premium']],
  ['apple-music', 'Apple Music', 'musica', '#fa243c', '#ffffff', '#fa243c', 1.01],
  ['icloud', 'iCloud+', 'nube', '#3693f3', '#ffffff', '#3693f3', 0.74, ['icloud', 'icloud plus', 'apple icloud']],
  ['google-one', 'Google One', 'nube', '#4285f4', '#ffffff', '#4285f4', 0.62, ['google drive']],
  ['chatgpt', 'ChatGPT', 'trabajo', '#10a37f', '#ffffff', '#0d0d0d', 0.66, ['chatgpt plus', 'chat gpt', 'openai']],
  ['claude', 'Claude', 'trabajo', '#d97757', '#f3efe6', '#d97757', 0.66, ['claude pro', 'claude max', 'anthropic']],
  ['microsoft-365', 'Microsoft 365', 'trabajo', '#0078d4', '#ffffff', '#0078d4', 0.54, ['office', 'office 365', 'microsoft office', 'microsoft']],
  ['adobe', 'Adobe', 'trabajo', '#fa0f00', '#ffffff', '#fa0f00', 0.6, ['adobe creative cloud', 'creative cloud', 'photoshop', 'lightroom']],
  ['playstation', 'PlayStation Plus', 'juegos', '#0070d1', '#0064c1', '#ffffff', 0.7, ['ps plus', 'playstation', 'psn']],
  ['xbox', 'Xbox Game Pass', 'juegos', '#107c10', '#107c10', '#ffffff', 0.64, ['xbox', 'game pass', 'gamepass']],
  ['dazn', 'DAZN', 'video', '#5c6770', '#0c161c', '#f8f8f5', 0.62],
  ['movistar-plus', 'Movistar+', 'video', '#019df4', '#0190e0', '#ffffff', 0.98, ['movistar plus', 'movistar plus+']],
  ['canva', 'Canva', 'trabajo', '#00b5bd', '#ffffff', '#00c4cc', 0.86, ['canva pro']],
  ['youtube-music', 'YouTube Music', 'musica', '#ff0000', '#ffffff', '#ff0000', 0.7],
  ['apple-tv', 'Apple TV', 'video', '#6e6e73', '#0b0b0b', '#ffffff', 0.74, ['apple tv+', 'apple tv plus']],
  ['crunchyroll', 'Crunchyroll', 'video', '#f47521', '#ffffff', '#f47521', 0.68],
  ['twitch', 'Twitch', 'video', '#9146ff', '#9146ff', '#ffffff', 0.58, ['twitch turbo']],
  ['audible', 'Audible', 'musica', '#f8991c', '#f8991c', '#ffffff', 0.72],
  ['tidal', 'TIDAL', 'musica', '#5f6b75', '#0b0b0b', '#ffffff', 0.7],
  ['nintendo', 'Nintendo Switch Online', 'juegos', '#e60012', '#e60012', '#ffffff', 0.62, ['nintendo', 'switch online']],
  ['ea', 'EA Play', 'juegos', '#ff4747', '#0b0b0b', '#ffffff', 0.72],
  ['apple-arcade', 'Apple Arcade', 'juegos', '#f0532d', '#ffffff', '#f0532d', 0.66],
  ['gemini', 'Google Gemini', 'trabajo', '#4a7cf0', '#ffffff', '#4a7cf0', 0.68, ['gemini', 'google ai pro']],
  ['perplexity', 'Perplexity', 'trabajo', '#1f8a93', '#0f2b2e', '#e8f7f7', 0.66],
  ['notion', 'Notion', 'trabajo', '#6b6661', '#ffffff', '#111111', 0.68],
  ['figma', 'Figma', 'trabajo', '#f24e1e', '#ffffff', '#f24e1e', 0.62],
  ['slack', 'Slack', 'trabajo', '#7c3085', '#4a154b', '#ffffff', 0.56],
  ['github', 'GitHub', 'trabajo', '#59636e', '#1f2328', '#ffffff', 0.68, ['github copilot', 'copilot']],
  ['linkedin', 'LinkedIn Premium', 'trabajo', '#0a66c2', '#ffffff', '#0a66c2', 0.68, ['linkedin']],
  ['dropbox', 'Dropbox', 'nube', '#0061ff', '#0061ff', '#ffffff', 0.62],
  ['1password', '1Password', 'trabajo', '#1a73e8', '#ffffff', '#145fe4', 0.7],
  ['nordvpn', 'NordVPN', 'nube', '#4687ff', '#4687ff', '#ffffff', 0.68, ['nord vpn']],
  ['duolingo', 'Duolingo', 'otros', '#58cc02', '#ffffff', '#58cc02', 0.72, ['super duolingo']],
  ['strava', 'Strava', 'otros', '#fc4c02', '#fc4c02', '#ffffff', 0.64],
  ['patreon', 'Patreon', 'otros', '#ff424d', '#0b0b0b', '#ffffff', 0.56],
  ['x', 'X Premium', 'otros', '#6b6661', '#0b0b0b', '#ffffff', 0.54, ['twitter', 'x']],
  ['tinder', 'Tinder', 'otros', '#ff4458', '#ffffff', '#ff4458', 0.62],
  ['vodafone', 'Vodafone', 'hogar', '#e60000', '#ffffff', '#e60000', 0.7],
  ['orange', 'Orange', 'hogar', '#ff7900', '#ffffff', '#ff7900', 0.62],
  ['movistar', 'Movistar', 'hogar', '#019df4', '#0190e0', '#ffffff', 0.72],
  ['o2', 'O2', 'hogar', '#0050ff', '#0050ff', '#ffffff', 0.66],
];

const files = import.meta.glob<string>('../assets/logos/*.svg', { query: '?raw', import: 'default', eager: true });

export const SERVICES: Service[] = rows.map(([id, name, category, color, tile, ink, scale, aliases]) => ({
  id, name, category, color, tile, ink, scale, aliases, logo: files[`../assets/logos/${id}.svg`] ?? '',
}));

/** Los dieciocho más habituales encabezan el catálogo. */
export const FEATURED_COUNT = 18;

const byId = new Map(SERVICES.map((s) => [s.id, s]));
export const getService = (id: string) => byId.get(id);

const normalize = (text: string) =>
  text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

const namesOf = (service: Service | Bill) => [service.name, ...(service.aliases ?? [])].map(normalize);

/** Busca por nombre exacto o por una de sus variantes. */
function recognize<T extends Service | Bill>(items: readonly T[], name: string): T | undefined {
  const query = normalize(name);
  if (!query) return undefined;
  return (
    items.find((item) => namesOf(item).includes(query)) ??
    // «Netflix Premium» o «Luz de la playa» también valen, siempre que empiecen por el nombre completo.
    items.find((item) => namesOf(item).some((n) => n.length > 2 && query.startsWith(`${n} `)))
  );
}

export const recognizeService = (name: string) => recognize(SERVICES, name);
/** Un servicio con logotipo siempre tiene preferencia sobre un recibo genérico. */
export const recognizeBill = (name: string) => (recognizeService(name) ? undefined : recognize(BILLS, name));

export const isBill = (item: Service | Bill): item is Bill => 'glyph' in item;

/** Servicios y recibos cuyo nombre contiene el texto; primero los que empiezan por él. */
export function searchCatalog(text: string): (Service | Bill)[] {
  const query = normalize(text);
  if (!query) return [];
  const rank = (item: Service | Bill) => {
    const names = namesOf(item);
    if (names.some((n) => n.startsWith(query))) return 0;
    if (names.some((n) => n.includes(query))) return 1;
    return 2;
  };
  return [...SERVICES, ...BILLS]
    .map((item) => [rank(item), item] as const)
    .filter(([r]) => r < 2)
    .sort((a, b) => a[0] - b[0])
    .map(([, item]) => item);
}

export function categoryOf(subscription: Subscription): CategoryId {
  const { icon, name } = subscription;
  // Con un icono propio, el nombre sigue diciendo de qué servicio se trata.
  const service = icon.kind === 'brand' ? getService(icon.id) : recognizeService(name);
  if (service) return service.category;
  const bill = recognizeBill(name) ?? (icon.kind === 'glyph' ? BILLS.find((b) => b.glyph === icon.id) : undefined);
  return bill?.category ?? 'otros';
}
