import { makeTask } from '../src/test/fixtures';
import { expect, test } from './support/helm-fixture';

test.use({ launchOptions: { firefoxUserPrefs: { 'font.minimum-size.x-western': 24 } } });

test('Tasks leaves priority and edit controls clear at the browser’s 24px minimum text size', async ({ page, scenario }, testInfo) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await scenario({
    initialSurface: 'tasks',
    now: '2026-11-22T13:00:00Z',
    stores: { tasks: [makeTask({ title: 'Review arrangements before the workshop', dueDate: '2026-11-22' })] },
  });
  await page.goto('/');
  const row = page.locator('.task-row').filter({ hasText: 'Review arrangements before the workshop' });
  const badge = row.getByText('medium', { exact: true });
  const edit = row.getByRole('button', { name: 'Edit "Review arrangements before the workshop"' });
  await expect(badge).toBeVisible();
  const main = page.getByRole('main', { name: 'tasks surface' });
  const header = (await main.locator('.surface-header').boundingBox())!;
  const original = (await row.boundingBox())!;
  await main.evaluate((element, amount) => element.scrollBy(0, amount), original.y - header.y - header.height - 8);
  const priority = (await badge.boundingBox())!;
  const action = (await edit.boundingBox())!;
  const overlap = Math.max(0, Math.min(priority.x + priority.width, action.x + action.width) - Math.max(priority.x, action.x))
    * Math.max(0, Math.min(priority.y + priority.height, action.y + action.height) - Math.max(priority.y, action.y));
  const nav = page.getByRole('navigation', { name: 'Mobile navigation' });
  await expect.poll(() => nav.locator('.mobile-nav-label').evaluateAll(labels => labels.filter(label => {
    const text = label.getBoundingClientRect();
    const button = label.closest('button')!.getBoundingClientRect();
    return text.left < button.left + 2 || text.right > button.right - 2;
  }).map(label => label.textContent))).toEqual([]);
  const card = (await row.boundingBox())!;
  expect(priority.x + priority.width).toBeLessThanOrEqual(card.x + card.width);
  expect(overlap).toBe(0);
  await expect(edit).toBeInViewport();
  const clickable = await edit.evaluate(button => {
    const box = button.getBoundingClientRect();
    return button.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
  });
  expect(clickable).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('task-row-firefox-minimum-24px.png') });
});
