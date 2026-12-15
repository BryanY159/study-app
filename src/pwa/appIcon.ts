// Which app icon the page offers. Changing it swaps the manifest, the Apple touch icon and the tab icon;
// iOS reads them when the app is added to the Home Screen.

import type { IconId } from '../ui/appearance';

const folder = (id: IconId) => (id === 'original' ? 'icons' : `icons/${id}`);

export const iconPath = (id: IconId, file: 'icon-192.png' | 'icon-512.png' | 'apple-touch-icon-180.png' = 'icon-192.png'): string => `./${folder(id)}/${file}`;

export const manifestPath = (id: IconId): string => (id === 'original' ? './manifest.webmanifest' : `./manifest-${id}.webmanifest`);

export function applyAppIcon(id: IconId, doc: Document = document): void {
  const set = (selector: string, href: string) => doc.querySelector(selector)?.setAttribute('href', href);
  set('link[rel="manifest"]', manifestPath(id));
  set('link[rel="apple-touch-icon"]', iconPath(id, 'apple-touch-icon-180.png'));
  const tab = doc.querySelector('link[rel="icon"]');
  if (!tab) return;
  tab.setAttribute('href', id === 'original' ? './icons/app-icon.svg' : iconPath(id));
  tab.setAttribute('type', id === 'original' ? 'image/svg+xml' : 'image/png');
}
