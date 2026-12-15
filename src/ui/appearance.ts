// Appearance settings: how the app looks on this device. They live in the device-local meta store
// (never synced) and are applied as attributes on <html>, which src/ui/tokens.css turns into colors,
// corners and shadows. A tiny copy is mirrored into localStorage so the first paint is already right
// (index.html runs the same logic before the app loads; keep the two in step).

export const THEMES = ['light', 'dark', 'system'] as const;
export const ACCENTS = ['green', 'teal', 'blue', 'purple', 'yellow', 'orange', 'red', 'pink'] as const;
export const CORNERS = ['sharp', 'medium', 'rounded'] as const;
export const LAPTOP_NAVS = ['sidebar', 'top'] as const;
/** App icon: the original, one per accent, or a plain dark or light one. */
export const ICONS = ['original', ...ACCENTS, 'dark', 'light'] as const;

export type Theme = (typeof THEMES)[number];
export type Accent = (typeof ACCENTS)[number];
export type Corners = (typeof CORNERS)[number];
export type LaptopNav = (typeof LAPTOP_NAVS)[number];
export type IconId = (typeof ICONS)[number];

export interface Appearance {
  theme: Theme;
  accent: Accent;
  corners: Corners;
  shadows: boolean;
  laptopNav: LaptopNav;
  icon: IconId;
}

export const DEFAULT_APPEARANCE: Appearance = { theme: 'system', accent: 'green', corners: 'medium', shadows: false, laptopNav: 'sidebar', icon: 'original' };

export const MIRROR_KEY = 'study-ui:appearance';

const pick = <T extends string>(list: readonly T[], v: unknown, fallback: T): T => (typeof v === 'string' && (list as readonly string[]).includes(v) ? (v as T) : fallback);

/** Any stored value → a complete, valid Appearance (unknown or missing fields fall back to the defaults). */
export function parseAppearance(raw: unknown): Appearance {
  const o = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const d = DEFAULT_APPEARANCE;
  return {
    theme: pick(THEMES, o.theme, d.theme),
    accent: pick(ACCENTS, o.accent, d.accent),
    corners: pick(CORNERS, o.corners, d.corners),
    shadows: typeof o.shadows === 'boolean' ? o.shadows : d.shadows,
    laptopNav: pick(LAPTOP_NAVS, o.laptopNav, d.laptopNav),
    icon: pick(ICONS, o.icon, d.icon),
  };
}

/** The theme that is actually shown: System follows the device. */
export function resolveTheme(theme: Theme, systemDark: boolean): 'light' | 'dark' {
  return theme === 'system' ? (systemDark ? 'dark' : 'light') : theme;
}

/** The attributes tokens.css reads. */
export function appearanceAttributes(a: Appearance, systemDark: boolean): Record<string, string> {
  return {
    'data-theme': resolveTheme(a.theme, systemDark),
    'data-theme-setting': a.theme,
    'data-accent': a.accent,
    'data-corners': a.corners,
    'data-shadows': a.shadows ? 'on' : 'off',
    'data-laptop-nav': a.laptopNav,
  };
}

const prefersDark = (): boolean => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches;

/** Set the attributes on <html> for this appearance. */
export function applyAppearance(a: Appearance, root: HTMLElement = document.documentElement, systemDark = prefersDark()): void {
  for (const [k, v] of Object.entries(appearanceAttributes(a, systemDark))) root.setAttribute(k, v);
}

/** Read the localStorage mirror (blocked or damaged storage gives the defaults). */
export function readMirror(storage: Pick<Storage, 'getItem'> | null): Appearance {
  try {
    const text = storage?.getItem(MIRROR_KEY);
    return parseAppearance(text ? JSON.parse(text) : null);
  } catch {
    return DEFAULT_APPEARANCE;
  }
}

export function writeMirror(storage: Pick<Storage, 'setItem'> | null, a: Appearance): void {
  try {
    storage?.setItem(MIRROR_KEY, JSON.stringify(a));
  } catch {
    // Blocked storage: the setting still works from the meta store; there is just a flash at startup.
  }
}
