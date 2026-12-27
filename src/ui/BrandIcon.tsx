import { memo } from 'react';
import { getService } from '@/data/catalog';
import type { SubscriptionIcon } from '@/domain/types';
import { inkOn } from './color';
import { GLYPHS } from './glyphs';

interface Props {
  icon: SubscriptionIcon;
  name: string;
  color: string;
  /** Lado en píxeles. Sin él, el tamaño lo decide la hoja de estilos. */
  size?: number | string;
}

/** Logotipo, símbolo o inicial dentro de una tesela. Es decorativo: el nombre siempre va en texto. */
export const BrandIcon = memo(function BrandIcon({ icon, name, color, size }: Props) {
  const box = size === undefined ? undefined : { width: size, height: size };
  const service = icon.kind === 'brand' ? getService(icon.id) : undefined;
  if (service) {
    return (
      <span aria-hidden className="brand" style={{ ...box, background: service.tile, color: service.ink }}>
        <span
          style={{ width: `${service.scale * 100}%`, height: `${service.scale * 100}%` }}
          // SVG propio, incluido en la aplicación. Nunca contiene datos de la persona.
          dangerouslySetInnerHTML={{ __html: service.logo }}
        />
      </span>
    );
  }
  const Glyph = icon.kind === 'glyph' ? GLYPHS[icon.id]?.icon : undefined;
  return (
    <span aria-hidden className="brand" style={{ ...box, background: color, color: inkOn(color) }}>
      {Glyph ? (
        <span className="h-[56%] w-[56%]"><Glyph strokeWidth={2.2} /></span>
      ) : (
        <svg viewBox="0 0 40 40">
          <text x="20" y="20.8" textAnchor="middle" dominantBaseline="central" fontSize="21" fontWeight="650" fill="currentColor">
            {([...name.trim()][0] ?? '?').toLocaleUpperCase('es')}
          </text>
        </svg>
      )}
    </span>
  );
});
