import { expect, test } from '@playwright/test';

// Appearance on a real page: the saved look is there on first paint, and every accent resolves in both themes.

const ACCENTS = ['green', 'teal', 'blue', 'purple', 'yellow', 'orange', 'red', 'pink'];
// The build minifies #ffffff to #fff, so accept the short form too.
const HEX = /^#[0-9a-f]{3}(?:[0-9a-f]{3})?$/i;

test('a saved appearance is applied before the app has loaded', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('study-ui:appearance', JSON.stringify({ theme: 'dark', accent: 'purple', corners: 'sharp', shadows: true })));
  // Stop the app script, so only the inline first-paint script can have set the attributes.
  await page.route('**/*', async (route) => {
    if (route.request().resourceType() !== 'document') return route.continue();
    const res = await route.fetch();
    await route.fulfill({ response: res, body: (await res.text()).replace(/<script type="module"[\s\S]*?<\/script>/g, '') });
  });
  await page.goto('/');
  const attrs = await page.evaluate(() => {
    const r = document.documentElement;
    return ['data-theme', 'data-accent', 'data-corners', 'data-shadows'].map((a) => r.getAttribute(a));
  });
  expect(attrs).toEqual(['dark', 'purple', 'sharp', 'on']);
});

test('every accent resolves to real colors in light and dark', async ({ page }) => {
  await page.goto('/');
  for (const theme of ['light', 'dark']) {
    for (const accent of ACCENTS) {
      const t = await page.evaluate(
        ([theme, accent]) => {
          const r = document.documentElement;
          r.setAttribute('data-theme', theme);
          r.setAttribute('data-accent', accent);
          const cs = getComputedStyle(r);
          return ['--accent', '--accent-ink', '--accent-hover', '--accent-tint', '--on-accent', '--bg', '--surface'].map((k) => cs.getPropertyValue(k).trim());
        },
        [theme, accent],
      );
      for (const v of t) expect(v, `${theme} ${accent}`).toMatch(HEX);
    }
  }
});

test('the corner and shadow settings change the tokens components read', async ({ page }) => {
  await page.goto('/');
  const read = (corners: string, shadows: string) =>
    page.evaluate(
      ([c, s]) => {
        const r = document.documentElement;
        r.setAttribute('data-corners', c);
        r.setAttribute('data-shadows', s);
        const cs = getComputedStyle(r);
        const border = cs.getPropertyValue('--card-border').trim();
        return [cs.getPropertyValue('--radius-card').trim(), cs.getPropertyValue('--radius-btn').trim(), border === 'transparent' ? border : border === cs.getPropertyValue('--border').trim() ? 'the border color' : border];
      },
      [corners, shadows],
    );
  expect(await read('medium', 'off')).toEqual(['14px', '12px', 'the border color']);
  expect(await read('sharp', 'off')).toEqual(['5px', '4px', 'the border color']);
  expect(await read('rounded', 'on')).toEqual(['22px', '19px', 'transparent']);
});
