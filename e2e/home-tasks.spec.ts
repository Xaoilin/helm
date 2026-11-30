import { makeTask, TEST_NOW_ISO } from '../src/test/fixtures';
import { SERVICES_BASE_URL } from './support/fake-services';
import { expect, openApp, test } from './support/helm-fixture';

test('Home lists open tasks and keeps the title until the planner confirms creation', async ({ page, scenario }, testInfo) => {
  const longTitle = 'Review the travel options in reference ' + 'long-reference-'.repeat(8);
  const control = await scenario({
    now: TEST_NOW_ISO,
    settings: { prayerEnabled: true },
    stores: { tasks: [
      makeTask({ id: 'undated', title: 'Buy stamps' }),
      makeTask({ id: 'future', title: 'Book car service', dueDate: '2026-08-30' }),
      makeTask({ id: 'today', title: longTitle, dueDate: '2026-08-29' }),
      makeTask({ id: 'overdue', title: 'Call the dentist', dueDate: '2026-08-28' }),
      makeTask({ id: 'completed', title: 'Already done', completed: true, completedAt: TEST_NOW_ISO }),
      makeTask({ id: 'habit', title: 'Daily habit', category: 'daily' }),
      makeTask({ id: 'goal', title: 'Long-term goal', category: 'goal' }),
      makeTask({ id: 'prayer', title: 'Fajr Prayer', category: 'prayer', prayerName: 'Fajr' }),
    ] },
  });
  const attemptedPaths: string[] = [];
  let confirmSave!: () => void;
  const pending = new Promise<void>(resolve => { confirmSave = resolve; });
  await page.route(`${SERVICES_BASE_URL}/api/planner/v1/tasks/*`, async route => {
    if (route.request().method() !== 'PUT') return route.fallback();
    attemptedPaths.push(new URL(route.request().url()).pathname);
    if (attemptedPaths.length === 1) {
      return route.fulfill({ status: 422, json: { code: 'invalid_task', message: 'Please retry this task.' } });
    }
    await pending;
    return route.fallback();
  });
  await page.setViewportSize({ width: 320, height: 700 });
  await openApp(page);

  const tasks = page.getByRole('region', { name: 'Tasks', exact: true });
  const rows = tasks.getByRole('listitem');
  await expect(rows).toHaveText([
    /Call the dentist.*Overdue/u,
    /Review the travel options.*Due today/u,
    /Book car service.*Due tomorrow/u,
    'Buy stamps',
  ]);
  await tasks.scrollIntoViewIfNeeded();
  await page.screenshot({ path: testInfo.outputPath('home-tasks-320.png') });

  const openCreate = page.getByRole('button', { name: 'Create task', exact: true });
  await openCreate.click();
  const dialog = page.getByRole('dialog', { name: 'Create task' });
  const title = dialog.getByRole('textbox', { name: 'Task title' });
  await expect(title).toBeFocused();
  await expect(dialog.locator('input, select, textarea')).toHaveCount(1);
  const create = dialog.getByRole('button', { name: 'Create task', exact: true });
  await expect(create).toBeDisabled();
  await page.screenshot({ path: testInfo.outputPath('quick-task-320.png') });
  await title.fill('  Pick up parcel  ');
  await create.click();
  await expect(dialog.getByRole('alert')).toContainText('Please retry this task.');
  await expect(title).toHaveValue('  Pick up parcel  ');
  await expect(tasks.getByText('Pick up parcel')).toHaveCount(0);

  try {
    await title.press('Enter');
    await expect.poll(() => attemptedPaths.length).toBe(2);
    expect(attemptedPaths[0]).toBe(attemptedPaths[1]);
    await expect(dialog).toBeVisible();
    await expect(tasks.getByText('Pick up parcel')).toHaveCount(0);
  } finally {
    confirmSave();
  }
  await expect(dialog).toHaveCount(0);
  await expect(openCreate).toBeFocused();
  await expect(tasks.getByText('Pick up parcel', { exact: true })).toBeVisible();
  expect(control.services.planner.tasks.find(task => task.title === 'Pick up parcel')).toMatchObject({
    category: 'task', completed: false, description: '', priority: 'medium', dueDate: null,
  });
  await page.reload();
  await expect(tasks.getByText('Pick up parcel', { exact: true })).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.screenshot({ path: testInfo.outputPath('home-tasks-1440.png') });
  await openCreate.click();
  await title.fill(longTitle);
  await page.screenshot({ path: testInfo.outputPath('quick-task-1440.png') });
});

test('the microphone fills the editable title and falls back to keyboard dictation', async ({ page, scenario }) => {
  await scenario({ now: TEST_NOW_ISO });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    let attempts = 0;
    class TestSpeechRecognition {
      onresult?: (event: { results: Array<{ isFinal: boolean; 0: { transcript: string } }> }) => void;
      onend?: () => void;

      start() {
        attempts += 1;
        if (attempts > 1) return;
        this.onresult?.({ results: [{ isFinal: true, 0: { transcript: 'Buy milk' } }] });
        this.onend?.();
      }

      stop() {}
      abort() {}
    }

    Object.defineProperty(window, 'webkitSpeechRecognition', { value: TestSpeechRecognition, configurable: true });
    Object.defineProperty(window, 'SpeechRecognition', { value: undefined, configurable: true });
  });
  await openApp(page);
  await page.getByRole('button', { name: 'Create task', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Create task' });
  const title = dialog.getByRole('textbox', { name: 'Task title' });
  const microphone = dialog.getByRole('button', { name: 'Dictate task title' });
  await microphone.click();
  await expect(title).toHaveValue('Buy milk');
  const tasks = page.getByRole('region', { name: 'Tasks', exact: true });
  await expect(tasks.getByText('Buy milk', { exact: true })).toHaveCount(0);

  await microphone.click();
  await dialog.getByRole('button', { name: 'Stop dictation' }).click();
  await page.clock.fastForward(3_100);
  await expect(dialog.getByText(/dictation took too long/iu)).toBeVisible();
  await expect(title).toHaveValue('Buy milk');

  await page.evaluate(() => Reflect.deleteProperty(window, 'webkitSpeechRecognition'));
  await microphone.click();
  await expect(dialog.getByText(/unavailable.*keyboard.*microphone/u)).toBeVisible();
  await expect(title).toBeFocused();
  await title.fill('Buy oat milk');
  await dialog.getByRole('button', { name: 'Create task', exact: true }).click();
  await expect(tasks.getByText('Buy oat milk', { exact: true })).toBeVisible();
});
