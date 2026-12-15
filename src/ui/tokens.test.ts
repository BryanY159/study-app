import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ACCENTS, type Accent } from './appearance';
import { breakpointFor } from './useBreakpoint';

const tokensCss = readFileSync('src/ui/tokens.css', 'utf8');

type Tokens = Record<string, string>;

/** Every `selector { --name: value; … }` rule in tokens.css, by selector (the file has no nesting). */
const RULES = new Map<string, Tokens>(
  [...tokensCss.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => [
    m[1].trim(),
    Object.fromEntries([...m[2].matchAll(/--([\w-]+):\s*([^;]+);/g)].map((d) => [d[1], d[2].trim().toLowerCase()])),
  ]),
);
const rule = (selector: string): Tokens => RULES.get(selector) ?? {};

export type Theme = 'light' | 'dark';

/** The tokens in force for a theme and accent: base, then the dark set, then the accent, then the accent's dark set. */
export function resolved(theme: Theme, accent: Accent = 'green'): Tokens {
  const out: Tokens = { ...rule(':root') };
  if (theme === 'dark') Object.assign(out, rule(":root[data-theme='dark']"));
  if (accent !== 'green') {
    Object.assign(out, rule(`:root[data-accent='${accent}']`));
    if (theme === 'dark') Object.assign(out, rule(`:root[data-theme='dark'][data-accent='${accent}']`));
  }
  return out;
}

const HEX = /^#[0-9a-f]{6}$/;
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};

/** Pairs that must reach `min`, as [foreground, background]. Returns the failures, with their ratios. */
function failures(t: Tokens, pairs: [string, string][], min: number): string[] {
  return pairs
    .map(([fg, bg]) => ({ fg, bg, c: HEX.test(t[fg] ?? '') && HEX.test(t[bg] ?? '') ? contrast(t[fg], t[bg]) : 0 }))
    .filter((p) => p.c < min)
    .map((p) => `${p.fg} on ${p.bg}: ${p.c.toFixed(2)} (needs ${min})`);
}

// Text pairings that do not depend on the accent.
const TEXT_PAIRS: [string, string][] = [
  ['text', 'bg'],
  ['text', 'surface'],
  ['text', 'surface-sunken'],
  ['muted', 'surface-sunken'],
  ['text-2', 'surface'],
  ['muted', 'surface'],
  ['muted', 'bg'],
  ['correct-ink', 'correct-tint'],
  ['correct-ink', 'correct-chip'],
  ['incorrect-ink', 'incorrect-tint'],
  ['incorrect-ink', 'incorrect-chip'],
  ['warn-ink', 'warn-tint'],
  ['warn-ink', 'warn-soft'],
  ['practice-ink', 'practice-tint'],
  ['text-2', 'chip'],
  ['incorrect', 'surface'],
  ['surface', 'correct'],
  ['surface', 'incorrect'],
  // Fixed colors used as text.
  ['progress-weak-ink', 'surface'],
  ['progress-weak-ink', 'bg'],
  ['streak', 'surface'],
  ['streak', 'bg'],
  ['destructive', 'surface'],
  ['again-ink', 'again-bg'],
  ['text', 'again-bg'],
];

// Text pairings that follow the accent.
const ACCENT_TEXT_PAIRS: [string, string][] = [
  ['accent-ink', 'surface'],
  ['accent-ink', 'bg'],
  ['accent-ink', 'accent-tint'],
  ['on-accent', 'accent'],
  ['on-accent', 'accent-hover'],
];

// Parts of the interface that are not text but must be told apart (WCAG 1.4.11, 3:1).
const GRAPHIC_PAIRS: [string, string][] = [
  ['accent-ink', 'surface'], // selection outlines, progress fill, toggles (accent-ink is what they use)
  ['mark-dot', 'surface'],
  // Not here, on purpose: the brief fixes progress-weak (#e8833a, 2.7:1) and the Not-yet outline (1.6:1) as fills.
  // They are never the only signal: every row shows its percentage as text (progress-weak-ink, checked above),
  // each mastery square has an outline and an accessible name. See docs/plans/v3.1.0.md, Q8.
];

describe('design tokens', () => {
  for (const theme of ['light', 'dark'] as const) {
    it(`${theme}: every fixed text pairing meets WCAG AA (4.5:1)`, () => {
      expect(failures(resolved(theme), TEXT_PAIRS, 4.5)).toEqual([]);
    });

    it(`${theme}: fixed graphics (marks, weak bars, outlines) reach 3:1 on the surface`, () => {
      expect(failures(resolved(theme), GRAPHIC_PAIRS.filter(([f]) => f !== 'accent-ink'), 3)).toEqual([]);
    });

    for (const accent of ACCENTS) {
      it(`${theme} / ${accent}: accent text, button text and outlines meet AA`, () => {
        const t = resolved(theme, accent);
        expect(failures(t, ACCENT_TEXT_PAIRS, 4.5)).toEqual([]);
        expect(failures(t, GRAPHIC_PAIRS.filter(([f]) => f === 'accent-ink'), 3)).toEqual([]);
      });
    }
  }

  it('yellow is the only preset with dark text on its fill', () => {
    const dark = ACCENTS.filter((a) => resolved('light', a)['on-accent'] === '#16202a');
    expect(dark).toEqual(['yellow']);
  });

  it('light presets use the brief’s values for the fill', () => {
    const fills = Object.fromEntries(ACCENTS.map((a) => [a, resolved('light', a).accent]));
    expect(fills).toEqual({ green: '#2f7a57', teal: '#0e5c66', blue: '#1d4ed8', purple: '#6d28d9', yellow: '#eab308', orange: '#c2410c', red: '#b91c1c', pink: '#be185d' });
  });

  it('the swatch shown in Settings is the fill that preset gives, in both themes', () => {
    for (const theme of ['light', 'dark'] as const) for (const a of ACCENTS) expect(resolved(theme)[`swatch-${a}`], `${theme} ${a}`).toBe(resolved(theme, a).accent);
  });

  it('every accent defines the same tokens, light and dark', () => {
    const keys = ['accent', 'accent-hover', 'accent-ink', 'accent-tint', 'on-accent'];
    for (const a of ACCENTS) {
      for (const theme of ['light', 'dark'] as const) {
        const t = resolved(theme, a);
        for (const k of keys) expect(t[k], `${theme} ${a} ${k}`).toMatch(HEX);
      }
    }
  });

  it('the dark set defines every color the light set does', () => {
    const colors = (t: Tokens) => Object.keys(t).filter((k) => HEX.test(t[k])).sort();
    expect(colors(rule(":root[data-theme='dark']"))).toEqual(colors(rule(':root')));
  });

  it('the three corner sets define the same shape tokens, and pills are not a setting', () => {
    const base = Object.keys(rule(':root')).filter((k) => k.startsWith('radius-')).sort();
    expect(base).toEqual(['radius-btn', 'radius-card', 'radius-sheet', 'radius-sm', 'radius-xs']);
    expect(Object.keys(rule(":root[data-corners='sharp']")).sort()).toEqual(base);
    expect(Object.keys(rule(":root[data-corners='rounded']")).sort()).toEqual(base);
    expect(rule(':root')['radius-card']).toBe('14px');
    expect(rule(':root')['radius-btn']).toBe('12px');
    expect(rule(":root[data-corners='sharp']")['radius-card']).toBe('5px');
    expect(rule(":root[data-corners='rounded']")['radius-card']).toBe('22px');
  });

  it('shadows on make the card border transparent and add the soft shadow', () => {
    expect(rule(':root')['card-border']).toBe('var(--border)');
    expect(rule(':root')['card-shadow']).toBe('none');
    expect(rule(":root[data-shadows='on']")).toEqual({ 'card-border': 'transparent', 'card-shadow': 'var(--shadow-card-on)' });
    expect(rule(':root')['shadow-card-on']).toBe('0 1px 2px rgba(22, 32, 42, 0.06), 0 6px 16px rgba(22, 32, 42, 0.06)');
  });

  it('progress colors keep the brief’s values and never use the accent', () => {
    const t = resolved('light');
    expect([t['progress-strong'], t['progress-ok'], t['progress-weak'], t['progress-weak-ink'], t['progress-none'], t['progress-none-line']]).toEqual([
      '#2f7a57', '#a9d8bf', '#e8833a', '#9a3412', '#eef1f4', '#c9d0d7',
    ]);
    for (const a of ACCENTS) for (const k of Object.keys(rule(`:root[data-accent='${a}']`))) expect(k.startsWith('progress-')).toBe(false);
  });

  it('no hex color anywhere in the UI outside tokens.css (dark mode is a token swap)', () => {
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const f of readdirSync(dir)) {
        const p = path.join(dir, f);
        if (statSync(p).isDirectory()) walk(p);
        else if (/\.(css|tsx)$/.test(f) && !/\.test\.tsx$/.test(f) && f !== 'tokens.css') files.push(p);
      }
    };
    walk('src');
    const hits = files.flatMap((f) =>
      readFileSync(f, 'utf8')
        .split('\n')
        .map((line, i) => ({ f, i: i + 1, line }))
        // Colors only: #abc / #aabbcc in a style context, not "#/route" links or ids.
        .filter(({ line }) => /(?<![\w/&])#[0-9a-fA-F]{3}(?:[0-9a-fA-F]{3})?\b(?![\w/-])/.test(line.replace(/href=["'`][^"'`]*["'`]/g, '')))
        .map(({ f, i, line }) => `${f}:${i}: ${line.trim()}`),
    );
    expect(hits).toEqual([]);
  });
});

describe('breakpoints', () => {
  it.each([
    [320, 'phone'],
    [390, 'phone'],
    [639, 'phone'],
    [640, 'tablet'],
    [820, 'tablet'],
    [1023, 'tablet'],
    [1024, 'laptop'],
    [1440, 'laptop'],
  ])('%d px → %s', (w, bp) => expect(breakpointFor(w)).toBe(bp));
});
