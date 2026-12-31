import { expect, openApp, test } from './support/helm-fixture';

test.use({ launchOptions: { firefoxUserPrefs: { 'font.minimum-size.x-western': 24 } } });

test('keeps the location picker and custom city actions in the card at large font size', async ({ page, scenario }, testInfo) => {
  await page.setViewportSize({ width: 320, height: 1100 });
  await scenario({ now: '2026-12-31T09:00:00Z', settings: { prayerEnabled: true } });
  await openApp(page);
  const picker = page.getByRole('combobox', { name: 'Prayer location' });
  await expect(page.locator('.prayer-location__status')).toContainText('Bedford · Europe/London');
  await picker.focus();
  await page.screenshot({ path: testInfo.outputPath('large-auto.png') });
  const timetable = page.locator('.nc-prayer-sequence');
  await timetable.screenshot({ path: testInfo.outputPath('large-timetable.png') });
  const clipped = await timetable.locator('.nc-prayer-item').evaluateAll(buttons =>
    buttons.filter(button => [...button.querySelectorAll('.nc-prayer-name, time')].some(label => {
      const box = button.getBoundingClientRect();
      const text = label.getBoundingClientRect();
      return text.left < box.left || text.right > box.right;
    })).length);
  expect(clipped).toBe(0);
  await picker.selectOption('other');
  const useCity = page.getByRole('button', { name: 'Use city' });
  await expect(useCity).toBeDisabled();
  await page.screenshot({ path: testInfo.outputPath('large-custom.png') });
  const measurements = await page.locator('.prayer-location').evaluate(container => {
    const panel = container.closest('.nc-prayer-card')!.getBoundingClientRect();
    return [...container.querySelectorAll('select, button, input')].map(control => {
      const bounds = control.getBoundingClientRect();
      return [bounds.left - panel.left, panel.right - bounds.right, control.scrollWidth - control.clientWidth];
    });
  });
  for (const [left, right, overflow] of measurements) {
    expect(left).toBeGreaterThan(12);
    expect(right).toBeGreaterThan(12);
    expect(overflow).toBeLessThanOrEqual(1);
  }
});
