import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ICONS as FILES } from '../../scripts/make-icons';
import { VARIANT_COLORS, VARIANT_IDS, variantSvg } from '../../scripts/icon-variants';
import { ICONS } from '../ui/appearance';
import { applyAppIcon, iconPath, manifestPath } from './appIcon';
import { variantManifest } from './manifest';

const base = readFileSync('public/icons/app-icon.svg', 'utf8');

describe('app icon variants', () => {
  it('there is one variant per choice besides the original', () => {
    expect(['original', ...VARIANT_IDS]).toEqual([...ICONS]);
  });

  it('every variant has all four PNGs at the right size', () => {
    for (const id of VARIANT_IDS) {
      for (const f of FILES) {
        const b = readFileSync(path.join('public/icons', id, f.file));
        expect([b.readUInt32BE(16), b.readUInt32BE(20)], `${id}/${f.file}`).toEqual([f.size, f.size]);
      }
    }
  });

  it('the button takes the color; only yellow and no other color variant has a dark check', () => {
    expect(variantSvg(base, 'blue')).toContain('fill="#1D4ED8"');
    expect(VARIANT_COLORS.yellow.check).toBe('#16202A');
    expect(VARIANT_IDS.filter((id) => VARIANT_COLORS[id].check !== '#FFFFFF')).toEqual(['yellow']);
    expect(() => variantSvg('<svg/>', 'blue')).toThrow();
  });

  it('each variant has its own manifest, icons included', () => {
    expect(variantManifest('pink').icons.map((i) => i.src)).toEqual(['icons/pink/icon-192.png', 'icons/pink/icon-512.png', 'icons/pink/icon-maskable-512.png']);
  });

  it('choosing an icon swaps the manifest, Apple and tab links, and back again', () => {
    document.head.innerHTML = '<link rel="manifest" href="./manifest.webmanifest"><link rel="apple-touch-icon" href="x"><link rel="icon" href="y">';
    const href = (s: string) => document.querySelector(s)!.getAttribute('href');
    applyAppIcon('teal');
    expect([href('link[rel="manifest"]'), href('link[rel="apple-touch-icon"]'), href('link[rel="icon"]')]).toEqual([
      manifestPath('teal'), iconPath('teal', 'apple-touch-icon-180.png'), iconPath('teal'),
    ]);
    applyAppIcon('original');
    expect([href('link[rel="manifest"]'), href('link[rel="apple-touch-icon"]'), href('link[rel="icon"]')]).toEqual([
      './manifest.webmanifest', './icons/apple-touch-icon-180.png', './icons/app-icon.svg',
    ]);
  });
});
