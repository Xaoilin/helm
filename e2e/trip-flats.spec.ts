import { expect, test } from './support/helm-fixture';
import type { Trip, TripFlat } from '../src/types/domain';
import { tripFlatsSchema } from '../src/services/backend/tripFlatsContract';

const timestamp = '2026-12-28T12:00:00.000Z';
const trip: Trip = {
  id: 'dubai-trip', name: 'Dubai visit', summary: 'Accommodation through 27 January. Onward date provisional.',
  notes: '', status: 'planning', startDate: '2026-12-28', endDate: '', budgetCurrency: 'AED', budgetTotal: 0,
  createdAt: timestamp, updatedAt: timestamp,
};
const nextTrip: Trip = { ...trip, id: 'other-trip', name: 'Spring break', startDate: '2027-03-01' };
const flatsPath = /\/api\/life\/v1\/trips\/([^/]+)\/flats(?:\/([^/]+))?$/u;

test('saves and edits a per-trip shortlist, retains agreed dates, and confirms changes with the service', async ({ page, scenario }, testInfo) => {
  await scenario({ initialSurface: 'trips', now: timestamp, stores: { trips: [trip, nextTrip] } });
  const records = new Map<string, TripFlat[]>([[trip.id, []], [nextTrip.id, []]]);
  const postKeys: string[] = [];
  const updates: unknown[] = [];
  let refuseSave = true;
  let refuseRead = false;
  let reads = 0;
  await page.route(flatsPath, async route => {
    const request = route.request();
    const [, tripId, flatId] = flatsPath.exec(new URL(request.url()).pathname)!;
    const items = records.get(tripId)!;
    if (request.method() === 'GET') {
      reads++;
      if (refuseRead) return route.fulfill({ status: 403, json: { code: 'not_owned', message: 'Trip unavailable.' } });
    } else {
      expect(request.headers()['idempotency-key']).toBeTruthy();
      switch (request.method()) {
        case 'POST':
          postKeys.push(request.headers()['idempotency-key']);
          if (refuseSave) return route.fulfill({ status: 503, json: { code: 'unavailable', message: 'Please try saving again.' } });
          items.push(request.postDataJSON() as TripFlat);
          break;
        case 'PATCH':
          updates.push(request.postDataJSON());
          Object.assign(items.find(item => item.id === flatId)!, request.postDataJSON());
          break;
        case 'DELETE':
          records.set(tripId, items.filter(item => item.id !== flatId));
          break;
        default:
          throw new Error('Unexpected flats request ' + request.method());
      }
    }
    return route.fulfill({ json: tripFlatsSchema.parse({ items: records.get(tripId) }) });
  });

  await page.goto('/');
  const tabs = page.getByRole('navigation', { name: 'Trip sections' });
  const openFlats = () => tabs.getByRole('button', { name: 'Flats', exact: true }).click();
  await expect(tabs.getByRole('button', { name: 'Overview' })).toHaveAttribute('aria-pressed', 'true');
  expect(reads).toBe(0);
  await page.getByRole('button', { name: 'Flats shortlist' }).click();
  const panel = page.getByRole('region', { name: 'Flats shortlist' });
  await expect(panel).toContainText('No flats saved');
  await panel.getByRole('button', { name: 'Add flat' }).click();
  let form = page.getByRole('dialog', { name: 'Add flat' });
  await form.getByLabel('Flat name').fill('One-bedroom near the park');
  await form.getByLabel('Location').fill('Al Barsha 1');
  await form.getByLabel('Listing link').fill('https://example.test/flat');
  await form.getByLabel('Asking rent').fill('84000');
  await form.getByLabel('Notes').fill('Balcony faces the courtyard. Confirm whether cooling is included.');
  await form.getByLabel('Next action', { exact: true }).fill('Decide whether to request a viewing');
  await form.getByRole('button', { name: 'Save flat' }).click();
  await expect(form.getByRole('alert')).toHaveText('Please try saving again.');
  refuseSave = false;
  await form.getByRole('button', { name: 'Save flat' }).click();
  await expect(form).toBeHidden();
  expect(postKeys.length).toBeGreaterThanOrEqual(2);
  expect(new Set(postKeys).size).toBe(1);
  await expect(panel).toContainText('AED 84,000 / year');
  await expect(panel.getByRole('link', { name: 'Open listing' })).toHaveAttribute('href', 'https://example.test/flat');
  await panel.getByRole('button', { name: /^Edit / }).click();
  form = page.getByRole('dialog', { name: 'Edit flat' });
  await form.getByLabel('Status').selectOption('viewing_scheduled');
  await form.getByLabel('Viewing date').fill('2027-01-08');
  await form.getByLabel('Next action', { exact: true }).fill('Meet at reception');
  await form.getByLabel('Next action date').fill('2027-01-08');
  await form.getByLabel('Next action link').fill('https://example.test/reception');
  await form.getByRole('button', { name: 'Save flat' }).click();
  await expect(form).toBeHidden();
  expect(updates[0]).toEqual({ status: 'viewing_scheduled', nextAction: 'Meet at reception', actionDate: '2027-01-08',
    actionUrl: 'https://example.test/reception', viewingDate: '2027-01-08' });

  await page.reload();
  await openFlats();
  await expect(panel).toContainText('Viewing arranged');
  await expect(panel.getByRole('link', { name: 'Action link' })).toHaveAttribute('href', 'https://example.test/reception');
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: width === 1440 ? 900 : 740 });
    if (width === 320) await page.evaluate(() => { document.documentElement.style.fontSize = '125%'; });
    await panel.scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath('shortlist-' + width + '.png') });
  }
  await panel.getByRole('button', { name: /^Edit / }).click();
  form = page.getByRole('dialog', { name: 'Edit flat' });
  await expect(form.getByRole('button', { name: 'Save flat' })).toBeInViewport();
  await page.screenshot({ path: testInfo.outputPath('editor-320.png') });
  await form.getByLabel('Status').selectOption('applied');
  await form.getByLabel('Application date').fill('2027-01-11');
  await form.getByLabel('Next action date').fill('');
  await form.getByRole('button', { name: 'Save flat' }).click();
  await expect(panel).toContainText('Applied');
  expect(updates[1]).toEqual({ status: 'applied', actionDate: null, applicationDate: '2027-01-11' });
  await expect(panel.locator('time[datetime="2027-01-08"]')).toHaveCount(1);
  await expect(panel.locator('time[datetime="2027-01-11"]')).toHaveCount(1);
  await page.getByRole('button', { name: /^Spring break/ }).click();
  await openFlats();
  await expect(panel).toContainText('No flats saved');
  await page.getByRole('button', { name: /^Dubai visit/ }).click();
  refuseRead = true;
  await openFlats();
  await expect(panel.getByRole('alert')).toContainText('Trip unavailable');
  await expect(panel.getByRole('button', { name: 'Add flat' })).toBeDisabled();
  await expect(panel.getByText('One-bedroom near the park')).toHaveCount(0);
  refuseRead = false;
  await panel.getByRole('button', { name: 'Retry' }).click();
  page.once('dialog', dialog => dialog.accept());
  await panel.getByRole('button', { name: /^Remove / }).click();
  await expect(panel).toContainText('No flats saved');
  expect(records.get(trip.id)).toEqual([]);
});

test('opens six viewing questions on an empty shortlist and keeps them accessible on a phone', async ({ page, scenario }, testInfo) => {
  await scenario({ initialSurface: 'trips', now: timestamp, stores: { trips: [trip] } });
  await page.goto('/');
  await page.getByRole('button', { name: 'Flats shortlist' }).click();
  const panel = page.getByRole('region', { name: 'Flats shortlist' });
  await expect(panel).toContainText('No flats saved');
  const checklist = panel.locator('details', { has: page.locator('summary', { hasText: 'Viewing checklist' }) });
  const toggle = checklist.locator('summary');
  const items = checklist.getByRole('listitem');
  await expect(items).toHaveCount(6);
  for (const [i, words] of [
    ['first rent payment', 'fees', 'refundable deposits'],
    ['rent, bills and fees', 'summer and in winter', 'Which bills are included'],
    ['internet included', 'provider', 'fibre', 'speed', 'setup and monthly costs'],
    ['sets up and pays', 'water and electricity', 'deposit', 'recent bill'],
    ['chiller', 'supplies it', 'standing charge', 'peak summer bill'],
    ['routine repairs', 'out-of-hours emergency', 'Who pays'],
  ].entries()) {
    for (const word of words) await expect(items.nth(i)).toContainText(word);
  }
  for (const width of [1440, 320]) {
    await page.setViewportSize({ width, height: width === 1440 ? 900 : 740 });
    await toggle.scrollIntoViewIfNeeded();
    await expect(toggle).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath('viewing-questions-' + width + '.png') });
    await items.last().scrollIntoViewIfNeeded();
    await expect(items.last()).toBeInViewport();
    if (width === 320) await page.screenshot({ path: testInfo.outputPath('viewing-questions-last-320.png') });
  }
  await toggle.focus();
  await toggle.press('Enter');
  await expect(items.first()).toBeHidden();
  await toggle.press('Space');
  await expect(items.first()).toBeVisible();
});
