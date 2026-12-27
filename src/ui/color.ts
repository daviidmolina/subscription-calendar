const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
const luminance = (hex: string) => {
  const [r, g, b] = channels(hex).map((c) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** Tinta legible sobre un color cualquiera. */
export const inkOn = (hex: string) => (luminance(hex) > 0.4 ? '#1c1a18' : '#ffffff');

/** Acerca un color al blanco o al negro lo justo para que se distinga del fondo. */
export function visibleOn(hex: string, dark: boolean): string {
  const target = dark ? 255 : 0;
  let color = hex;
  for (let i = 0; i < 8 && (dark ? luminance(color) < 0.13 : luminance(color) > 0.5); i++) {
    color = `#${channels(color).map((c) => Math.round(c + (target - c) * 0.16).toString(16).padStart(2, '0')).join('')}`;
  }
  return color;
}
