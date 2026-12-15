import { expect, test } from '@playwright/test';
import { drillFlow } from './flows';

// Home at each viewport. Screenshots are kept as test artifacts for review (not pixel-compared).

test('Home layout per viewport, and All progress', async ({ page }, info) => {
  await drillFlow(page, '/'); // imports the pack and records one drill session
  await page.goto('/#/');
  await expect(page.getByTestId('goal')).toContainText('1/1');
  await expect(page.getByTestId('streak')).toHaveText('1-day streak');
  await info.attach(`home-${info.project.name}`, { body: await page.screenshot({ fullPage: true }), contentType: 'image/png' });

  const goal = (await page.getByTestId('goal').boundingBox())!;
  const map = (await page.getByTestId('mastery').boundingBox())!;
  if (info.project.name === 'phone') expect(map.y).toBeGreaterThan(goal.y + goal.height);
  if (info.project.name === 'desktop') expect(map.x).toBeGreaterThan(goal.x + goal.width - 1);

  const noSideways = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(await noSideways()).toBeLessThanOrEqual(0);
  const small = () =>
    page.evaluate(() => [...document.querySelectorAll<HTMLElement>('main button, main a')].filter((el) => el.offsetParent !== null && el.getBoundingClientRect().height < 40).length);
  expect(await small()).toBe(0);

  await page.getByRole('link', { name: 'All progress ›' }).click();
  const module = page.getByRole('button', { name: /Glowroots/ });
  await module.click();
  await expect(page.getByRole('button', { name: /^Glowroot anatomy: \d+%/ })).toContainText('3 of');
  await expect(page.getByTestId('session-row').first()).toContainText('/3');
  await info.attach(`progress-${info.project.name}`, { body: await page.screenshot({ fullPage: true }), contentType: 'image/png' });
  await page.reload();
  await expect(module).toHaveAttribute('aria-expanded', 'true');
  expect(await noSideways()).toBeLessThanOrEqual(0);

  // A mastery square starts a drill on that topic.
  await page.goto('/#/');
  await page.getByTestId('mastery').getByRole('button', { name: /^Glowroot anatomy/ }).click();
  await expect(page.getByTestId('drill-position')).toContainText('Question 1 of');
});
