import type { Locator, Page } from '@playwright/test';
import { makeCalendarAccount, makeCalendarEvent, makeCalendarSource } from '../src/test/fixtures';
import { expect, test } from './support/helm-fixture';
import { contrastRatio } from './support/rendered-styles';

const event = makeCalendarEvent({
  title: 'Check the revised workshop plans',
  description: 'Read the full document before the call.',
  start: '2026-11-22T14:00:00Z',
  end: '2026-11-22T15:00:00Z',
});

const calendar = {
  initialSurface: 'calendar',
  now: '2026-11-22T13:00:00Z',
  settings: { defaultCalendarTab: 'agenda' },
  stores: { calendarAccounts: [makeCalendarAccount()], calendarSources: [makeCalendarSource()], calendarEvents: [event] },
} as const;

async function doubleRenderedText(dialog: Locator): Promise<void> {
  await dialog.evaluate(root => {
    const content = [...root.querySelectorAll<HTMLElement>('h2, p, label, legend, li, span, select, input, textarea, button')];
    const originalSizes = content.map(element => Number.parseFloat(getComputedStyle(element).fontSize));
    content.forEach((element, index) => element.style.setProperty('font-size', `${originalSizes[index] * 2}px`, 'important'));
  });
}

async function expectFocusWithin(page: Page, dialog: Locator): Promise<void> {
  await expect.poll(() => dialog.evaluate(panel => panel.contains(document.activeElement))).toBe(true);
  for (const key of ['Tab', 'Shift+Tab']) {
    await page.keyboard.press(key);
    await expect.poll(() => dialog.evaluate(panel => panel.contains(document.activeElement))).toBe(true);
  }
}

async function measureRows(dialog: Locator) {
  return dialog.evaluate(panel => {
    const title = panel.querySelector<HTMLElement>('.editor-dialog-title')!;
    const body = panel.querySelector<HTMLElement>('.editor-dialog-body')!;
    const actions = panel.querySelector<HTMLElement>('.editor-dialog-actions')!;
    const row = (element: HTMLElement) => {
      const rect = element.getBoundingClientRect();
      return { x: rect.x, top: rect.top, bottom: rect.bottom, width: rect.width };
    };
    return {
      title: row(title),
      body: row(body),
      actions: row(actions),
      panel: row(panel),
      horizontalOverflow: body.scrollWidth - body.clientWidth,
      scrollTop: body.scrollTop,
      pageHeight: window.innerHeight,
    };
  });
}

for (const viewport of [
  { width: 320, height: 568, largeText: false },
  { width: 393, height: 400, largeText: true },
  { width: 1440, height: 900, largeText: false },
]) {
  test(`Calendar editor keeps the focused End field clear of actions at ${viewport.width}px`, async ({ page, scenario }, testInfo) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await scenario(calendar);
    await page.goto('/');
    const opener = page.getByRole('button', { name: `Open ${event.title}` }).first();
    await opener.click();
    const dialog = page.getByRole('dialog', { name: 'Edit Event' });
    await expect(dialog.getByLabel('Title', { exact: true })).toBeFocused();
    if (viewport.largeText) await doubleRenderedText(dialog);
    const initial = await measureRows(dialog);
    if (viewport.largeText) {
      const start = await dialog.getByLabel('Start', { exact: true }).boundingBox();
      const end = await dialog.getByLabel('End', { exact: true }).boundingBox();
      expect(start!.y + start!.height).toBeLessThanOrEqual(end!.y);
      expect(end!.width).toBeGreaterThanOrEqual(viewport.width - 50);
    }
    expect(initial.actions.top).toBeGreaterThanOrEqual(initial.body.bottom);
    expect(initial.title.bottom).toBeLessThanOrEqual(initial.body.top);
    expect(initial.actions.bottom).toBeLessThanOrEqual(initial.pageHeight);
    expect(initial.horizontalOverflow).toBeLessThanOrEqual(1);

    const endTime = dialog.getByLabel('End', { exact: true });
    for (let tab = 0; tab < 21; tab += 1) {
      if (await endTime.evaluate(element => element === document.activeElement)) break;
      await page.keyboard.press('Tab');
    }
    await expect(endTime).toBeFocused();
    const end = await endTime.boundingBox();
    const focused = await measureRows(dialog);
    expect(end!.y).toBeGreaterThanOrEqual(focused.body.top - 1);
    expect(end!.y + end!.height).toBeLessThanOrEqual(focused.actions.top + 1);
    expect(Math.abs(focused.title.top - initial.title.top)).toBeLessThanOrEqual(1);
    expect(Math.abs(focused.actions.top - initial.actions.top)).toBeLessThanOrEqual(1);
    await expect(dialog.getByRole('button', { name: 'Save', exact: true })).toBeInViewport();
    await page.screenshot({ path: testInfo.outputPath(`calendar-${viewport.width}x${viewport.height}.png`) });
    if (viewport.width !== 1440) {
      const fields = dialog.getByRole('region', { name: 'Editor fields' });
      await fields.hover({ position: { x: 8, y: 12 } });
      const offset = await fields.evaluate(element => element.scrollTop);
      expect(offset).toBeGreaterThan(0);
      await page.mouse.wheel(0, -380);
      await expect.poll(() => fields.evaluate(element => element.scrollTop)).toBeLessThan(offset);
      expect(Math.abs((await measureRows(dialog)).actions.top - initial.actions.top)).toBeLessThanOrEqual(1);
    }
    await dialog.getByRole('button', { name: 'Save', exact: true }).focus();
    await expectFocusWithin(page, dialog);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(opener).toBeFocused();
  });
}

test('Finance and Inventory editors contain focus, announce their fields and return to the opener', async ({ page, scenario }, testInfo) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await scenario({ initialSurface: 'finance' });
  await page.goto('/');
  const addAccount = page.getByRole('button', { name: '+ Account', exact: true });
  await addAccount.click();
  const finance = page.getByRole('dialog', { name: 'Add Account' });
  await expect(finance.getByLabel('Account Name')).toBeFocused();
  await expect(finance.getByLabel('Starting Balance (£)')).toBeVisible();
  const swatches = finance.getByRole('group', { name: 'Colour' }).getByRole('button');
  await expect(swatches).toHaveCount(8);
  for (const swatch of await swatches.all()) {
    await expect(swatch).toHaveAccessibleName(/^[A-Za-z]+$/);
    const size = await swatch.boundingBox();
    expect(size?.width).toBeGreaterThanOrEqual(44);
    expect(size?.height).toBeGreaterThanOrEqual(44);
  }
  const swatchRows = await swatches.evaluateAll(buttons => {
    const rows = new Map<number, number>();
    for (const button of buttons) {
      const top = button.getBoundingClientRect().top;
      rows.set(top, (rows.get(top) ?? 0) + 1);
    }
    return [...rows.values()];
  });
  expect(swatchRows).toEqual([4, 4]);
  const blue = finance.getByRole('button', { name: 'Blue' });
  const green = finance.getByRole('button', { name: 'Green' });
  await expect(blue).toHaveAttribute('aria-pressed', 'true');
  await green.focus();
  await page.keyboard.press('Space');
  await expect(green).toHaveAttribute('aria-pressed', 'true');
  await expect(blue).toHaveAttribute('aria-pressed', 'false');
  await expect(green.locator('span')).toHaveText('✓');
  await page.screenshot({ path: testInfo.outputPath('finance-320x568.png') });
  await finance.getByRole('button', { name: 'Cancel' }).focus();
  await expectFocusWithin(page, finance);
  await page.keyboard.press('Escape');
  await expect(finance).toBeHidden();
  await expect(addAccount).toBeFocused();

  await page.getByRole('button', { name: 'Open more navigation' }).click();
  await page.getByRole('dialog', { name: 'More navigation' }).getByRole('button', { name: 'Inventory' }).click();
  const addItem = page.getByRole('button', { name: '+ Add owned item', exact: true });
  await addItem.click();
  const inventory = page.getByRole('dialog', { name: 'Add owned item' });
  await expect(inventory.getByLabel('Name', { exact: true })).toBeFocused();
  await inventory.getByRole('button', { name: 'Add item' }).focus();
  await expectFocusWithin(page, inventory);
  await page.keyboard.press('Escape');
  await expect(inventory).toBeHidden();
  await expect(addItem).toBeFocused();
});

test('Plan Trip keeps aligned spacing and readable states at large text', async ({ page, scenario }, testInfo) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await scenario({ initialSurface: 'trips' });
  await page.goto('/');
  await page.getByRole('button', { name: '+ Plan Trip', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Plan trip' });
  const name = dialog.getByLabel('Trip Name');
  await expect(name).toBeFocused();
  const steps = dialog.getByRole('list', { name: 'Trip planning steps' });
  await expect(steps.locator('[aria-current="step"]')).toHaveText('basics');
  for (const step of await steps.getByRole('listitem').all()) {
    expect(await contrastRatio(step)).toBeGreaterThanOrEqual(4.5);
  }
  const next = dialog.getByRole('button', { name: 'Next' });
  await expect(next).toBeDisabled();
  const disabledColour = await next.evaluate(element => getComputedStyle(element).backgroundColor);
  await name.fill('Workshop trip');
  await expect(next).toBeEnabled();
  await expect.poll(() => next.evaluate(element => getComputedStyle(element).backgroundColor)).not.toBe(disabledColour);
  await expect(next).toBeInViewport();
  const firstStep = await steps.getByRole('listitem').first().boundingBox();
  const field = await name.boundingBox();
  expect(Math.abs(firstStep!.x - field!.x)).toBeLessThanOrEqual(1);
  await page.screenshot({ path: testInfo.outputPath('trip-320x568.png') });

  await doubleRenderedText(dialog);
  const large = await measureRows(dialog);
  expect(large.horizontalOverflow).toBeLessThanOrEqual(1);
  expect(large.body.bottom).toBeLessThanOrEqual(large.actions.top);
  await expect(next).toBeInViewport();
  await page.screenshot({ path: testInfo.outputPath('trip-large-text-320x568.png') });
  await next.click();
  await expect(steps.locator('[aria-current="step"]')).toHaveText('route');
  const destination = dialog.getByRole('group', { name: 'Destination 1', exact: true });
  await expect(destination.getByLabel('Arrival date', { exact: true })).toBeAttached();
  const departure = destination.getByLabel('Departure date', { exact: true });
  await departure.scrollIntoViewIfNeeded();
  await expect(departure).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: testInfo.outputPath('trip-route-320x568.png') });
});
