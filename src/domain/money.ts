export const MAX_CENTS = 99_999_999;

const number = new Intl.NumberFormat('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always' } as Intl.NumberFormatOptions);

/** 12784 → «127,84». La división solo se usa para pintar, nunca para calcular. */
export const formatNumber = (cents: number) => number.format(cents / 100);

/** 12784 → «127,84 €», con espacio de no separación. */
export const formatEuros = (cents: number) => `${formatNumber(cents)}\u00a0€`;

/**
 * Lee un importe escrito a mano: «13,99», «13.99», «1.234,50», «1234», «12,5 €».
 * Trabaja con texto, sin pasar por coma flotante. Devuelve `null` si no es válido.
 */
export function parseEuros(input: string): number | null {
  let text = input.replace(/[\s€]/g, '');
  if (!text) return null;
  if (text.includes(',')) {
    if (!/^(\d+|\d{1,3}(\.\d{3})+)?,\d{0,2}$/.test(text)) return null;
    text = text.replaceAll('.', '').replace(',', '.');
  } else if (/^\d{1,3}(\.\d{3})+$/.test(text)) {
    text = text.replaceAll('.', '');
  }
  const match = /^(\d*)(?:\.(\d{0,2}))?$/.exec(text);
  if (!match || (!match[1] && !match[2])) return null;
  const cents = Number(match[1] || '0') * 100 + Number((match[2] ?? '').padEnd(2, '0'));
  return cents <= MAX_CENTS ? cents : null;
}

export const sumCents = (values: Iterable<number>) => {
  let total = 0;
  for (const value of values) total += value;
  return total;
};
