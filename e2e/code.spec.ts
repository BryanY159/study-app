import { expect, test, type Page } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import { importPack } from './flows';

// Code blocks on every viewport: long lines scroll inside the block, the page never scrolls sideways.

const LONG = `var total = ${Array.from({ length: 30 }, (_, i) => `value${i}`).join(' + ')};`;
const code = (lang: string) => `\`\`\`${lang}\n${LONG}\n    return total;\n\`\`\``;
const sources = [{ file: 'source/sample/code.pdf', locator: 'slide 1' }];

const pack = {
  packId: 'test-pack',
  version: 1,
  title: 'Code pack',
  examBlueprint: { questionCount: 1, timeLimitMinutes: 10, minModuleShare: 0 },
  modules: [{ id: 'alpha', name: 'Alpha', topics: [{ id: 'alpha-t', name: 'Loops', source: '' }] }],
  scenarios: [{ id: 'sc-code', text: `Read the program.\n${code('csharp')}`, figure: null }],
  questions: [
    {
      id: 'q-code-0001',
      topicIds: ['alpha-t'],
      scenarioId: 'sc-code',
      stem: `What does \`total_${'x'.repeat(80)}\` hold?\n${code('csharp')}`,
      figure: null,
      type: 'single',
      options: ['A', 'B'].map((key, i) => ({ key, text: code(''), correct: i === 0, explanation: `Because:\n${code('js')}` })),
      summary: '',
      level: 'recall',
      origin: 'generated',
      note: `Note.\n${code('')}`,
      sources,
      status: 'verified',
    },
  ],
  flashcards: [
    { id: 'c-code-0001', topicIds: ['alpha-t'], type: 'concept', front: `Explain this.\n${code('csharp')}`, back: `It adds.\n${code('csharp')}`, sources, status: 'verified' },
  ],
};

/** The page fits its width, and there is a code block that scrolls inside itself. */
async function expectContained(page: Page, blocks: number) {
  await expect(page.getByTestId('code-block')).toHaveCount(blocks);
  const sizes = await page.evaluate(() => ({
    page: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    blocks: [...document.querySelectorAll('.code-scroll')].map((el) => el.scrollWidth - el.clientWidth),
  }));
  expect(sizes.page).toBeLessThanOrEqual(0);
  for (const overflow of sizes.blocks) expect(overflow).toBeGreaterThan(0);
}

test.beforeEach(async ({ page }, testInfo) => {
  const file = testInfo.outputPath('code-pack.json');
  writeFileSync(file, JSON.stringify(pack));
  await importPack(page, '/', file, 1);
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`drill with code (${colorScheme}): stem, scenario, options, note and explanations`, async ({ page }, testInfo) => {
    await page.emulateMedia({ colorScheme });
    await page.goto('/#/drill');
    await page.getByRole('button', { name: /Start drill/ }).click();
    await expectContained(page, 4); // scenario, stem, two options
    // Whitespace is kept: the second line is still indented and on its own line.
    await expect(page.getByTestId('stem').locator('.code-scroll')).toHaveText(`${LONG}\n    return total;`, { useInnerText: true });
    await page.screenshot({ path: testInfo.outputPath(`drill-${colorScheme}.png`), fullPage: true });

    await page.getByRole('radio').first().click();
    await expect(page.getByTestId('feedback')).toBeVisible();
    // Open the explanation that focused feedback keeps closed, if there is one.
    const why = page.getByRole('button', { name: /^Why not/ });
    if (await why.count()) await why.click();
    await expectContained(page, 7); // + note and two explanations
    await page.screenshot({ path: testInfo.outputPath(`feedback-${colorScheme}.png`), fullPage: true });
  });
}

test('mock exam and flashcard with code stay inside the page', async ({ page }) => {
  await page.goto('/#/mock');
  await page.getByRole('button', { name: /Start/ }).click();
  await expectContained(page, 4);

  await page.goto('/#/cards');
  await page.getByRole('button', { name: /Start/ }).click();
  await expectContained(page, 1);
  await page.getByRole('button', { name: 'Show answer' }).click();
  await expectContained(page, 2);

  // Dragging sideways across an overflowing block scrolls code; it must not rate the card.
  const box = (await page.getByTestId('code-block').first().locator('.code-scroll').boundingBox())!;
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width - 10, y);
  await page.mouse.down();
  await page.mouse.move(box.x + 10, y, { steps: 5 });
  await page.mouse.up();
  await expect(page.getByTestId('card-position')).toContainText('Card 1 of 1');
  await expect(page.getByTestId('card-back')).toBeVisible();
});
