import { describe, expect, it } from 'vitest';
import { appearanceAttributes, applyAppearance, DEFAULT_APPEARANCE, MIRROR_KEY, parseAppearance, readMirror, resolveTheme, writeMirror } from './appearance';

describe('appearance', () => {
  it('fills in the defaults for missing or unknown values', () => {
    expect(parseAppearance(undefined)).toEqual(DEFAULT_APPEARANCE);
    expect(parseAppearance({ theme: 'neon', accent: 'mauve', corners: 3, shadows: 'yes', laptopNav: 'left', icon: 'x' })).toEqual(DEFAULT_APPEARANCE);
    expect(parseAppearance({ accent: 'pink', shadows: true })).toEqual({ ...DEFAULT_APPEARANCE, accent: 'pink', shadows: true });
  });

  it('defaults: system theme, green, medium corners, shadows off, sidebar, original icon', () => {
    expect(DEFAULT_APPEARANCE).toEqual({ theme: 'system', accent: 'green', corners: 'medium', shadows: false, laptopNav: 'sidebar', icon: 'original' });
  });

  it('System follows the device; Light and Dark do not', () => {
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });

  it('maps a setting to the attributes tokens.css reads', () => {
    expect(appearanceAttributes({ ...DEFAULT_APPEARANCE, theme: 'system', shadows: true, corners: 'sharp' }, true)).toEqual({
      'data-theme': 'dark',
      'data-theme-setting': 'system',
      'data-accent': 'green',
      'data-corners': 'sharp',
      'data-shadows': 'on',
      'data-laptop-nav': 'sidebar',
    });
  });

  it('applies the attributes to <html>', () => {
    applyAppearance({ ...DEFAULT_APPEARANCE, theme: 'dark', accent: 'yellow' }, document.documentElement, false);
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(document.documentElement.getAttribute('data-accent')).toBe('yellow');
    expect(document.documentElement.getAttribute('data-shadows')).toBe('off');
  });

  it('round-trips through the localStorage mirror, and survives blocked or damaged storage', () => {
    const mem = new Map<string, string>();
    const storage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) };
    writeMirror(storage, { ...DEFAULT_APPEARANCE, accent: 'blue', theme: 'light' });
    expect(readMirror(storage)).toEqual({ ...DEFAULT_APPEARANCE, accent: 'blue', theme: 'light' });
    mem.set(MIRROR_KEY, '{not json');
    expect(readMirror(storage)).toEqual(DEFAULT_APPEARANCE);
    expect(readMirror(null)).toEqual(DEFAULT_APPEARANCE);
    expect(() =>
      writeMirror(
        {
          setItem: () => {
            throw new Error('blocked');
          },
        },
        DEFAULT_APPEARANCE,
      ),
    ).not.toThrow();
  });
});
