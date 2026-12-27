import { useEffect, useState } from 'react';
import { formatEuros } from '@/domain/money';
import { useCalm } from './hooks';

const DIGITS = '0123456789'.split('');

/** Importe cuyas cifras ruedan hasta su nuevo valor. */
export function RollingAmount({ cents, className = '' }: { cents: number; className?: string }) {
  const calm = useCalm();
  // Arranca en cero para que las cifras rueden también al abrir la aplicación.
  const [rolled, setRolled] = useState(calm);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setRolled(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  const text = formatEuros(cents);
  return (
    <span className={`roll ${className}`}>
      <span className="sr-only">{text}</span>
      {[...text].map((char, i) => {
        // La clave cuenta desde la derecha: las unidades siguen siendo unidades aunque cambie la longitud.
        const key = text.length - i;
        const digit = DIGITS.indexOf(char);
        return digit < 0 ? (
          <span key={key} aria-hidden className="whitespace-pre">{char}</span>
        ) : (
          <span key={key} aria-hidden className="roll-digit">
            <span
              style={{
                transform: `translateY(${rolled ? digit * -1.12 : 0}em)`,
                transitionDelay: `${Math.min(key, 7) * 18}ms`,
              }}
            >
              {DIGITS.map((d) => <span key={d} className="h-[1.12em] shrink-0">{d}</span>)}
            </span>
          </span>
        );
      })}
    </span>
  );
}
