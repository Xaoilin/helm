import type { ServicePrayerReminder } from '../src/services/backend/contracts';
import { expect, openApp, test } from './support/helm-fixture';

const NOON = '2026-08-29T12:30:00.000Z'; // 13:30 in London: Dhuhr is the current prayer.

/** A reminder as the prayer service sends it (Dhuhr starts 12:00Z and is on time until Asr, 15:30Z). */
function dhuhrReminder(overrides: Partial<ServicePrayerReminder>): ServicePrayerReminder {
  return {
    key: 'opportunity:2026-08-29:Dhuhr', kind: 'prayer-opportunity', date: '2026-08-29', prayer: 'Dhuhr', pillars: [],
    firesAt: '2026-08-29T12:00:00Z', expiresAt: '2026-08-29T12:30:00Z', deadlineAt: null, deadline: null, timeZone: 'Europe/London',
    reminderMinutes: 15, snoozedUntil: null, snoozeCount: 0, ...overrides,
  };
}

test.describe('prayer and profile services', () => {
  for (const width of [390, 1440]) {
    test(`keeps completion feedback visible while saving and waiting for XP at ${width}px`, async ({ page, scenario }, testInfo) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      const control = await scenario({ now: NOON, settings: { prayerEnabled: true } });
      let releaseSave!: () => void;
      let releaseReward!: () => void;
      const saving = new Promise<void>(resolve => { releaseSave = resolve; });
      const rewarding = new Promise<void>(resolve => { releaseReward = resolve; });
      await page.route('**/api/prayer/v1/outcomes', async route => {
        if (route.request().method() === 'POST') await saving;
        await route.fallback();
      });
      await page.route('**/api/planner/v1/rewards/prayers/sync', async route => {
        await rewarding;
        await route.fallback();
      });
      await openApp(page);
      await expect(page.getByRole('status', { name: 'Prayer data sync' })).toHaveText('Prayer data: Synced');
      await page.getByRole('button', { name: /Complete Dhuhr Prayer — Current prayer/u }).click();
      await page.getByRole('button', { name: /Prayed within the time window/u }).press('Enter');

      const feedback = page.getByRole('status', { name: 'Prayer completion progress' });
      try {
        await expect(page.getByRole('dialog', { name: 'When did you pray Dhuhr?' })).toHaveCount(0);
        await expect(feedback).toHaveText('Saving Dhuhr…Your prayer and XP are being updated.');
        await expect(page.locator('[data-celebration-tone]')).toHaveCount(0);
        expect(control.services.outcomes.has('2026-08-29::Dhuhr')).toBe(false);

        releaseSave();
        await expect.poll(() => control.services.outcomes.get('2026-08-29::Dhuhr')?.status).toBe('on_time');
        // Keep feedback past the normal celebration duration, while the XP response is held.
        await page.clock.fastForward(4_000);
        await expect(feedback).toBeVisible();
        await expect(page.locator('[data-celebration-tone]')).toHaveCount(0);
        const box = await feedback.boundingBox();
        expect(box).not.toBeNull();
        expect(box!.x).toBeGreaterThanOrEqual(0);
        expect(box!.x + box!.width).toBeLessThanOrEqual(width);
        await page.screenshot({ path: testInfo.outputPath('prayer-saving.png') });

        releaseReward();
        await expect(feedback).toHaveCount(0);
        await expect(page.locator('[data-celebration-tone="prayer"]')).toContainText('Dhuhr complete');
        await expect(page.locator('[data-celebration-tone="prayer"]')).toContainText('+15 XP');
        expect(control.services.calls.filter(call => call === 'POST /api/prayer/v1/outcomes')).toHaveLength(1);
        await page.screenshot({ path: testInfo.outputPath('prayer-rewarded.png') });
      } finally {
        releaseSave();
        releaseReward();
      }
    });
  }

  for (const { earlier, later, now } of [
    { earlier: 'Dhuhr', later: 'Asr', now: NOON },
    { earlier: 'Maghrib', later: 'Isha', now: '2026-08-29T19:30:00.000Z' },
  ] as const) {
    for (const width of [390, 1440]) {
      test(`records ${later} during ${earlier} independently and keeps both after reload at ${width}px`, async ({ page, scenario }, testInfo) => {
        await page.setViewportSize({ width, height: 900 });
        const control = await scenario({ now, settings: { prayerEnabled: true } });
        await openApp(page);
        await expect(page.getByRole('status', { name: 'Prayer data sync' })).toHaveText('Prayer data: Synced');

        await page.getByRole('button', { name: new RegExp(`Complete ${later} Prayer`, 'u') }).click();
        const dialog = page.getByRole('dialog', { name: `When did you pray ${later}?` });
        await expect(dialog).toBeVisible();
        const dialogScreenshot = testInfo.outputPath('combined-prayer-dialog.png');
        await dialog.screenshot({ path: dialogScreenshot });
        await testInfo.attach('combined-prayer-dialog', { path: dialogScreenshot, contentType: 'image/png' });
        await dialog.getByRole('button', { name: /Prayed within the time window/u }).click();
        await expect.poll(() => control.services.outcomes.get(`2026-08-29::${later}`)?.status).toBe('on_time');
        await expect(page.getByRole('status', { name: 'Prayer data sync' })).toHaveText('Prayer data: Synced');
        await expect(page.getByRole('button', { name: new RegExp(`${later} Prayer — confirmed`, 'u') })).toBeVisible();
        expect(control.services.outcomes.has(`2026-08-29::${earlier}`)).toBe(false);

        await page.reload();
        await expect(page.getByRole('button', { name: new RegExp(`${later} Prayer — confirmed`, 'u') })).toBeVisible();
        await page.getByRole('button', { name: new RegExp(`Complete ${earlier} Prayer`, 'u') }).click();
        await page.getByRole('button', { name: /Prayed within the time window/u }).click();
        await expect.poll(() => control.services.outcomes.get(`2026-08-29::${earlier}`)?.status).toBe('on_time');
        await expect(page.getByRole('status', { name: 'Prayer data sync' })).toHaveText('Prayer data: Synced');
        await expect(page.getByRole('button', { name: new RegExp(`${earlier} Prayer — confirmed`, 'u') })).toBeVisible();

        await page.reload();
        await expect(page.getByRole('status', { name: 'Prayer data sync' })).toHaveText('Prayer data: Synced');
        for (const name of [earlier, later]) {
          await expect(page.getByRole('button', { name: new RegExp(`${name} Prayer — confirmed, Within time, 8 challenge points`, 'u') })).toBeVisible();
        }
        expect(control.services.calls.filter(call => call === 'POST /api/prayer/v1/outcomes')).toHaveLength(2);
        const confirmedScreenshot = testInfo.outputPath('combined-prayers-confirmed.png');
        await page.screenshot({ path: confirmedScreenshot });
        await testInfo.attach('combined-prayers-confirmed', { path: confirmedScreenshot, contentType: 'image/png' });
      });
    }
  }

  test('prayer outcomes come from the prayer service and completions are saved there', async ({ page, scenario }) => {
    const control = await scenario({ now: NOON, settings: { prayerEnabled: true } });
    control.services.outcomes.set('2026-08-29::Fajr', {
      id: '0d7b7c1e-6a0a-4b1e-9d0e-3c2f1a4b5c6d',
      date: '2026-08-29',
      prayer: 'Fajr',
      status: 'late',
      recordedAt: '2026-08-29T06:00:00.000Z',
      source: 'dashboard',
      taskId: null,
      rewarded: true,
      deadlineAt: null,
    });
    await openApp(page);

    await expect(page.getByRole('status', { name: 'Prayer data sync' })).toHaveText('Prayer data: Synced');
    await expect(page.getByRole('button', { name: /Fajr Prayer — confirmed/u })).toBeVisible();

    await page.getByRole('button', { name: /Complete Dhuhr Prayer — Current prayer/u }).click();
    await page.getByRole('button', { name: /Prayed within the time window/u }).click();
    await expect.poll(() => control.services.outcomes.get('2026-08-29::Dhuhr')?.status).toBe('on_time');

    await page.reload();
    await expect(page.getByRole('button', { name: /Dhuhr Prayer — confirmed/u })).toBeVisible();
    await expect(page.getByRole('status', { name: 'Prayer data sync' })).toHaveText('Prayer data: Synced');
  });

  test('shows only the prayer service outcomes and re-sends nothing', async ({ page, scenario }) => {
    const control = await scenario({
      now: NOON,
      settings: { prayerEnabled: true },
    });
    control.services.tracking = {
      trackingStartedAt: '2026-08-20T08:00:00Z', activationDate: null, activationPrayers: [], importedAt: null,
    };
    // History can predate the tracking start; it must load, not be re-sent.
    control.services.outcomes.set('2026-04-02::Fajr', {
      id: '6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b', date: '2026-04-02', prayer: 'Fajr', status: 'late',
      recordedAt: '2026-08-20T08:00:00Z', source: 'migration', taskId: null, rewarded: true, deadlineAt: null,
    });
    await openApp(page);

    await expect(page.getByRole('status', { name: 'Prayer data sync' })).toHaveText('Prayer data: Synced');
    await expect(page.getByRole('button', { name: /Fajr Prayer — confirmed/u })).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole('status', { name: 'Prayer data sync' })).toHaveText('Prayer data: Synced');

    const writes = control.services.calls.filter(call => !call.startsWith('GET '));
    expect(writes.filter(call => call.startsWith('POST /api/prayer') || call.startsWith('PATCH ') || call.startsWith('DELETE ')))
      .toEqual([]);
    expect(control.services.calls).not.toContain('POST /api/prayer/v1/import');
    // Preferences are read from the service; loading the page never writes them back.
    expect(control.services.calls).not.toContain('PUT /api/prayer/v1/preferences');
    expect(control.services.conflicts).toBe(0);
    expect(control.services.outcomes.has('2026-08-29::Fajr')).toBe(false);
  });

  test('loading, reminders, reloads and focus never delete the service outcomes', async ({ page, scenario }) => {
    // Noon: Dhuhr is current while outcomes load (the live bug's setting).
    const control = await scenario({ now: NOON, settings: { prayerEnabled: true } });
    control.services.tracking = {
      trackingStartedAt: '2026-08-01T00:00:00Z', activationDate: null, activationPrayers: [], importedAt: null,
    };
    for (const [date, prayer] of [['2026-08-28', 'Fajr'], ['2026-08-28', 'Isha'], ['2026-08-29', 'Fajr']] as const) {
      control.services.outcomes.set(`${date}::${prayer}`, {
        id: crypto.randomUUID(), date, prayer, status: 'on_time', recordedAt: `${date}T05:00:00Z`,
        source: 'dashboard', taskId: null, rewarded: true, deadlineAt: null,
      });
    }
    await openApp(page);
    await expect(page.getByRole('status', { name: 'Prayer data sync' })).toHaveText('Prayer data: Synced');
    await expect(page.getByRole('button', { name: /Fajr Prayer — confirmed/u })).toBeVisible();

    await page.reload();
    await expect(page.getByRole('status', { name: 'Prayer data sync' })).toHaveText('Prayer data: Synced');
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await page.clock.fastForward(31_000);
    await expect(page.getByRole('status', { name: 'Prayer data sync' })).toHaveText('Prayer data: Synced');

    expect(control.services.calls.filter(call => call.startsWith('DELETE '))).toEqual([]);
    expect(control.services.outcomes.size).toBe(3);
  });

  test('uses the location saved in the profile service', async ({ page, scenario }) => {
    await scenario({
      now: NOON,
      settings: { prayerEnabled: true, prayerCity: 'Bedford' },
      services: { profile: { city: 'London', country: 'United Kingdom', timeZone: null } },
    });
    const londonTimetable = page.waitForRequest(request =>
      request.url().includes('/api/prayer/v1/schedule') && new URL(request.url()).searchParams.get('city') === 'London');
    await openApp(page);

    await londonTimetable;
    await expect(page.getByText(/London · Europe\/London/u)).toBeVisible();
  });

  test('keeps working and says so when the prayer service is down', async ({ page, scenario }) => {
    const control = await scenario({
      now: NOON,
      settings: { prayerEnabled: true },
      services: { failureStatus: 503 },
    });
    // This scenario has a confirmed profile but prayer tracking is unavailable.
    await page.route('**/api/profile/v1/settings', route => route.fulfill({
      json: { city: 'Bedford', country: 'United Kingdom', timeZone: null, updatedAt: NOON },
    }));
    await openApp(page);
    // Let the client's backoff run out; it then stops calling the service for a while.
    await page.clock.fastForward(20_000);

    await expect(page.getByRole('status', { name: 'Prayer data sync' })).toContainText('Prayer data: Not synced');
    await expect(page.getByRole('status', { name: 'Prayer data sync' })).toContainText('Retrying automatically');
    // Backoff bounds the load: one read is tried at most four times, then the circuit fails fast.
    expect(control.services.calls.filter(call => call === 'GET /api/prayer/v1/dashboard').length).toBeLessThanOrEqual(4);
    await page.getByRole('button', { name: /Complete Dhuhr Prayer — Current prayer/u }).click();
    await page.getByRole('button', { name: /Prayed within the time window/u }).click();
    await expect(page.getByRole('button', { name: /Dhuhr Prayer — confirmed/u })).toBeVisible();
    expect(control.services.outcomes.size).toBe(0);
  });

  test('refuses to complete a prayer before it starts and sends nothing', async ({ page, scenario }) => {
    // 02:10 in London: Fajr (05:00) and Dhuhr (13:00) have not started.
    const control = await scenario({ now: '2026-08-29T01:10:00.000Z', settings: { prayerEnabled: true } });
    await openApp(page);
    await expect(page.getByRole('status', { name: 'Prayer data sync' })).toHaveText('Prayer data: Synced');

    for (const prayer of ['Fajr', 'Dhuhr']) {
      await page.getByRole('button', { name: new RegExp(`Complete ${prayer} Prayer`, 'u') }).click();
      await expect(page.getByRole('alert').filter({ hasText: `${prayer} has not started yet.` })).toBeVisible();
      await expect(page.getByRole('dialog', { name: `When did you pray ${prayer}?` })).toHaveCount(0);
    }
    await expect(page.getByRole('button', { name: /Fajr Prayer — confirmed/u })).toHaveCount(0);
    expect(control.services.calls.filter(call => call === 'POST /api/prayer/v1/outcomes')).toEqual([]);

    await page.getByRole('button', { name: 'Dismiss' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'has not started yet' })).toHaveCount(0);
  });

  test('reverts and explains a completion the prayer service refuses', async ({ page, scenario }) => {
    await scenario({
      now: NOON,
      settings: { prayerEnabled: true },
      services: { rejectCreates: { code: 'prayer_not_started', message: 'Dhuhr has not started yet.' } },
    });
    await openApp(page);

    await page.getByRole('button', { name: /Complete Dhuhr Prayer — Current prayer/u }).click();
    await page.getByRole('button', { name: /Prayed within the time window/u }).click();

    await expect(page.getByRole('alert').filter({ hasText: 'Dhuhr on 2026-08-29 was not saved: Dhuhr has not started yet.' }))
      .toBeVisible();
    await expect(page.getByRole('button', { name: /Complete Dhuhr Prayer — Current prayer/u })).toBeVisible();
    await expect(page.getByRole('status', { name: 'Prayer data sync' })).toHaveText('Prayer data: Synced');
    await expect(page.getByRole('status', { name: 'Prayer completion progress' })).toHaveCount(0);
    await expect(page.locator('[data-celebration-tone]')).toHaveCount(0);
  });

  test('a completion whose confirmation was lost is retried by the client and saved once', async ({ page, scenario }) => {
    const control = await scenario({ now: NOON, settings: { prayerEnabled: true } });
    await openApp(page);
    await expect(page.getByRole('status', { name: 'Prayer data sync' })).toHaveText('Prayer data: Synced');

    // The service saves the next write, but its answer never reaches the app.
    control.services.loseNextWriteResponse = true;
    await page.getByRole('button', { name: /Complete Dhuhr Prayer — Current prayer/u }).click();
    await page.getByRole('button', { name: /Prayed within the time window/u }).click();
    await expect.poll(() => control.services.outcomes.get('2026-08-29::Dhuhr')?.status).toBe('on_time');

    // The client retries the write after a short backoff with the same Idempotency-Key.
    await page.clock.fastForward(5_000);

    await expect(page.getByRole('status', { name: 'Prayer data sync' })).toHaveText('Prayer data: Synced');
    const creates = control.services.calls.filter(call => call === 'POST /api/prayer/v1/outcomes');
    expect(creates).toHaveLength(2);
    // The retry carried the same Idempotency-Key, so the service replayed its first result.
    expect(control.services.replays).toBe(1);
    expect(control.services.conflicts).toBe(0);
    expect([...control.services.outcomes.keys()].filter(key => key.endsWith('::Dhuhr'))).toHaveLength(1);
  });

  test('a refused completion stays refused after a reload and is not sent again', async ({ page, scenario }) => {
    const control = await scenario({
      now: NOON,
      settings: { prayerEnabled: true },
      services: { rejectCreates: { code: 'prayer_not_started', message: 'Dhuhr has not started yet.' } },
    });
    const creates = () => control.services.calls.filter(call => call === 'POST /api/prayer/v1/outcomes').length;
    await openApp(page);

    await page.getByRole('button', { name: /Complete Dhuhr Prayer — Current prayer/u }).click();
    await page.getByRole('button', { name: /Prayed within the time window/u }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'Dhuhr on 2026-08-29 was not saved' })).toBeVisible();
    expect(creates()).toBe(1);

    await page.reload();
    await expect(page.getByRole('status', { name: 'Prayer data sync' })).toHaveText('Prayer data: Synced');
    await expect(page.getByRole('button', { name: /Complete Dhuhr Prayer — Current prayer/u })).toBeVisible();
    await expect(page.getByRole('alert').filter({ hasText: 'was not saved' })).toHaveCount(0);
    expect(creates()).toBe(1);
  });

  for (const width of [390, 1440]) {
    for (const permission of ['granted', 'denied', 'unsupported'] as const) {
      test(`keeps reminders out of the app with notifications ${permission} at ${width}px`, async ({ page, scenario }, testInfo) => {
        await page.setViewportSize({ width, height: 900 });
        await page.addInitScript(permissionState => {
          if (permissionState === 'unsupported') {
            Reflect.deleteProperty(window, 'Notification');
          } else {
            Object.defineProperty(window, 'Notification', { configurable: true, value: class {
              static permission = permissionState;
            } });
          }
        }, permission);
        const control = await scenario({
          // Exactly the prayer-start minute, which previously opened a click-to-dismiss adhan overlay.
          now: '2026-08-29T12:00:00.000Z',
          settings: { prayerEnabled: true },
          services: { reminders: [dhuhrReminder({}), dhuhrReminder({
            key: 'momentum:2026-08-29:Dhuhr:learn:move', kind: 'momentum', pillars: ['learn', 'move'],
          })] },
        });
        await openApp(page);
        await expect(page.getByRole('status', { name: 'Prayer data sync' })).toHaveText('Prayer data: Synced');
        await expect.poll(() => control.services.calls.includes('GET /api/prayer/v1/reminders')).toBe(true);
        await expect(page.locator('.prayer-deadline-reminder, .adhan-banner')).toHaveCount(0);
        await expect(page.getByRole('button', { name: /Complete Dhuhr Prayer/u })).toBeVisible();
        await page.screenshot({ path: testInfo.outputPath('no-in-app-reminders.png') });
      });
    }

    test(`keeps system notifications for every live reminder without in-app duplicates at ${width}px`, async ({ page, scenario }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.addInitScript(() => {
        const notifications: { title: string; tag?: string }[] = [];
        Reflect.set(window, '__systemNotifications', notifications);
        Object.defineProperty(window, 'Notification', { configurable: true, value: class {
          static permission = 'granted';
          constructor(title: string, options?: NotificationOptions) {
            notifications.push({ title, tag: options?.tag });
          }
        } });
      });
      const now = '2026-08-29T15:16:00.000Z';
      const control = await scenario({ now, settings: { prayerEnabled: true } });
      const reminders = [
        dhuhrReminder({ key: 'deadline:2026-08-29:Dhuhr', kind: 'deadline', deadlineAt: '2026-08-29T15:30:00Z', deadline: 'Asr' }),
        dhuhrReminder({}),
        dhuhrReminder({ key: 'momentum:2026-08-29:Dhuhr:learn:move', kind: 'momentum', pillars: ['learn', 'move'] }),
      ].map(reminder => ({ ...reminder, firesAt: '2026-08-29T15:15:00Z', expiresAt: '2026-08-29T15:30:00Z' }));
      // Hold the actual SSE response until reminder subscriptions have loaded, without racing reconnect timers.
      let deliver!: () => void;
      const delivery = new Promise<void>(resolve => { deliver = resolve; });
      let delivered = false;
      await page.route('**/api/live/v1/events', async route => {
        if (delivered) return route.fulfill({ status: 204 });
        await delivery;
        delivered = true;
        const events = reminders.map(data => `event:change\ndata:${JSON.stringify({ type: 'prayer.notice', domain: 'prayer', at: now, data })}\n\n`);
        await route.fulfill({ status: 200, contentType: 'text/event-stream', body: `event:ready\ndata:connected\n\n${events.join('')}` });
      });
      await openApp(page);
      await expect(page.getByRole('status', { name: 'Prayer data sync' })).toHaveText('Prayer data: Synced');
      await expect.poll(() => control.services.calls.includes('GET /api/prayer/v1/reminders')).toBe(true);
      for (const reminder of reminders) {
        control.services.reminders.set(reminder.key, reminder);
      }
      deliver();
      await expect.poll(() => page.evaluate(() => Reflect.get(window, '__systemNotifications'))).toEqual([
        { title: 'Dhuhr prayer due soon', tag: reminders[0].key },
        { title: 'Dhuhr prayer opportunity', tag: reminders[1].key },
        { title: 'Learn and Move — Level 1', tag: reminders[2].key },
      ]);
      await expect(page.locator('.prayer-deadline-reminder, .adhan-banner')).toHaveCount(0);
    });
  }
});
