// The app icon's color variants, derived from public/icons/app-icon.svg: the card with a check button
// stays; the background tint, card outline and bars follow the color; the button is the color itself.

export const VARIANT_IDS = ['green', 'teal', 'blue', 'purple', 'yellow', 'orange', 'red', 'pink', 'dark', 'light'] as const;
export type VariantId = (typeof VARIANT_IDS)[number];

interface Colors {
  background: string;
  card: string;
  outline: string;
  bars: string;
  button: string;
  check: string;
}

/** Mix a color with white; `t` is the share of white. */
export function tint(hex: string, t: number): string {
  const channel = (i: number) => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - t) + 255 * t);
  return '#' + [1, 3, 5].map((i) => channel(i).toString(16).padStart(2, '0')).join('').toUpperCase();
}

const CARD = '#FFFDF4';
const fromColor = (color: string, check = '#FFFFFF'): Colors => ({ background: tint(color, 0.78), card: CARD, outline: tint(color, 0.45), bars: tint(color, 0.82), button: color, check });

export const VARIANT_COLORS: Record<VariantId, Colors> = {
  green: fromColor('#2F7A57'),
  teal: fromColor('#0E5C66'),
  blue: fromColor('#1D4ED8'),
  purple: fromColor('#6D28D9'),
  // Yellow is light, so its check mark is dark.
  yellow: fromColor('#EAB308', '#16202A'),
  orange: fromColor('#C2410C'),
  red: fromColor('#B91C1C'),
  pink: fromColor('#BE185D'),
  dark: { background: '#16202A', card: '#2A3642', outline: '#5B6672', bars: '#D5DAE0', button: '#4E9E78', check: '#FFFFFF' },
  light: { background: '#F3F5F7', card: CARD, outline: '#C9D0D7', bars: '#E3E7EB', button: '#4E9E78', check: '#FFFFFF' },
};

// The colors in the base drawing, by the part they paint.
const BASE: Colors = { background: '#FAE69E', card: '#FFFDF4', outline: '#E2C25A', bars: '#EADFB4', button: '#4E9E78', check: '#FFFFFF' };

/** The base SVG repainted. Throws if the drawing no longer holds the colors this expects. */
export function variantSvg(base: string, id: VariantId): string {
  const to = VARIANT_COLORS[id];
  const attrs: [keyof Colors, 'fill' | 'stroke'][] = [
    ['background', 'fill'],
    ['card', 'fill'],
    ['outline', 'stroke'],
    ['bars', 'fill'],
    ['button', 'fill'],
    ['check', 'stroke'],
  ];
  // Replace in two passes, so a new color that equals an old one is not replaced again.
  let out = base;
  for (const [part, attr] of attrs) {
    const from = `${attr}="${BASE[part]}"`;
    if (!out.includes(from)) throw new Error(`app-icon.svg changed: no ${from} for the ${part}`);
    out = out.split(from).join(`${attr}="@${part}"`);
  }
  for (const [part] of attrs) out = out.split(`"@${part}"`).join(`"${to[part]}"`);
  return out;
}
