import { expect, openApp, test } from './support/helm-fixture';

const dubai = {
  timezone: 'Asia/Dubai',
  timings: {
    Fajr: '05:51', Sunrise: '07:04', Dhuhr: '12:22', Asr: '15:20',
    Sunset: '17:40', Maghrib: '17:55', Isha: '18:43', Midnight: '00:22',
  },
};
const london = { city: 'London', country: 'United Kingdom', timeZone: 'Europe/London' };
const options = {
  now: '2026-12-31T09:00:00Z',
  settings: { prayerEnabled: true },
  services: { profile: london },
  prayer: { cities: { Dubai: dubai, Unknown: { failureStatus: 400 } } },
};

for (const width of [320, 1440]) {
  test(`follows Dubai, keeps a manual choice after reload and returns to Automatic at ${width}px`, async ({ page, scenario }, testInfo) => {
    await page.setViewportSize({ width, height: 960 });
    const dashboards: string[] = [];
    page.on('request', request => {
      const url = new URL(request.url());
      if (url.pathname.endsWith('/prayer/v1/dashboard')) dashboards.push(url.searchParams.get('city')!);
    });
    const { services } = await scenario({ ...options, position: { latitude: 25.2, longitude: 55.27 } });
    await openApp(page);
    const picker = page.getByRole('combobox', { name: 'Prayer location' });
    const status = page.locator('.prayer-location__status');
    const fajr = page.locator('.nc-prayer-item time').first();
    await expect(status).toContainText('Dubai · Asia/Dubai', { timeout: 12_000 });
    await expect(status).toContainText('Near you');
    await expect(fajr).toHaveText('05:51');
    await expect(page.getByRole('status', { name: 'Prayer data sync' })).toHaveText('Prayer data: Synced');
    expect(dashboards).toEqual(['Dubai']);
    expect(services.profile).toMatchObject({ city: 'Dubai', country: 'United Arab Emirates', timeZone: 'Europe/London' });
    await page.screenshot({ path: testInfo.outputPath('auto.png') });

    await picker.selectOption('London');
    await expect(status).toContainText('London · Europe/London');
    await expect(fajr).toHaveText('05:00');
    await expect.poll(() => dashboards.at(-1)).toBe('London');
    await expect(page.getByRole('status', { name: 'Prayer data sync' })).toHaveText('Prayer data: Synced');
    await page.reload();
    await expect(picker).toHaveValue('London');
    await expect(status).toContainText('London · Europe/London');
    await expect(fajr).toHaveText('05:00');
    await page.screenshot({ path: testInfo.outputPath('manual.png') });

    await picker.selectOption('other');
    await page.getByRole('textbox', { name: 'City', exact: true }).fill('Unknown');
    await page.getByRole('textbox', { name: 'Country', exact: true }).fill('United Kingdom');
    await page.getByRole('button', { name: 'Use city' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'Could not confirm' })).toBeVisible();
    expect(services.profile).toMatchObject(london);
    await expect(fajr).toHaveText('05:00');
    await page.screenshot({ path: testInfo.outputPath('error.png') });
    await page.getByRole('textbox', { name: 'City', exact: true }).fill('Leeds');
    await page.getByRole('button', { name: 'Use city' }).click();
    await expect(status).toContainText('Leeds · Europe/London');
    expect(services.profile.city).toBe('Leeds');

    await picker.selectOption('automatic');
    await expect(status).toContainText('Dubai · Asia/Dubai');
    await expect(fajr).toHaveText('05:51');
    await expect.poll(() => dashboards.at(-1)).toBe('Dubai');
    expect(services.profile.city).toBe('Dubai');
    if (width === 320) {
      await page.getByRole('button', { name: 'Open more navigation' }).click();
      await page.getByRole('dialog', { name: 'More navigation' }).getByRole('button', { name: 'Settings' }).click();
    } else {
      await page.getByRole('button', { name: 'Navigate to Settings' }).click();
    }
    await expect(status).toContainText('Dubai, United Arab Emirates');
    await picker.scrollIntoViewIfNeeded();
    await picker.focus();
    await page.screenshot({ path: testInfo.outputPath('settings.png') });
  });
}

test.describe('approximate location', () => {
  test.use({ timezoneId: 'Asia/Dubai' });
  test('uses the device zone when permission is denied and keeps the app zone separate', async ({ page, scenario }) => {
    await scenario({ ...options, now: '2026-12-30T21:30:00Z' });
    await openApp(page);
    await expect(page.locator('.prayer-location__status')).toContainText('Time zone estimate');
    await expect(page.locator('.prayer-location__status')).toContainText('Dubai · Asia/Dubai');
    await expect(page.locator('.nc-time-zone-boundary')).toContainText('App time: Europe/London');
    await expect(page.locator('.nc-prayer-item time').first()).toHaveText('05:51');
  });
});

test('never records the default city when the saved profile could not be loaded', async ({ page, scenario }) => {
  const { services } = await scenario(options);
  await page.route('**/api/profile/v1/settings', route => route.fulfill({
    status: 400, json: { code: 'invalid_profile', message: 'Location unavailable.' },
  }));
  await openApp(page);
  await expect(page.getByRole('alert').filter({ hasText: 'Could not load your saved city' })).toBeVisible();
  await expect(page.locator('.nc-prayer-item')).toHaveCount(0);
  expect(services.calls).not.toContain('GET /api/prayer/v1/dashboard');
});

test('keeps the confirmed location if the profile rejects an override', async ({ page, scenario }) => {
  const { services } = await scenario(options);
  await page.route('**/api/profile/v1/settings', route => route.request().method() === 'PUT'
    ? route.fulfill({ status: 400, json: { code: 'invalid_location', message: 'Could not save.' } })
    : route.fallback());
  await openApp(page);
  const picker = page.getByRole('combobox', { name: 'Prayer location' });
  await expect(page.locator('.prayer-location__status')).toContainText('London · Europe/London');
  await picker.selectOption('Dubai');
  await expect(page.getByRole('alert').filter({ hasText: 'Could not confirm' })).toBeVisible();
  await expect(picker).toHaveValue('automatic');
  await expect(page.locator('.prayer-location__status')).toContainText('London · Europe/London');
  expect(services.profile).toMatchObject(london);
});
