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
  const rows = tasks.locator('.nc-task-row');
  await expect(rows).toHaveText([
    /Call the dentist.*Overdue/u,
    /Review the travel options.*Due today/u,
    /Book car service.*Due tomorrow/u,
    /Buy stamps.*Edit/u,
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

test('subtasks created on Home can be edited in both task views', async ({ page, scenario }, testInfo) => {
  const parentTitle = 'Prepare for the trip';
  const longChild = 'Check the itinerary and print the travel documents ' + 'reference-'.repeat(7);
  const control = await scenario({ now: TEST_NOW_ISO });
  await page.setViewportSize({ width: 320, height: 700 });
  await openApp(page);

  await page.getByRole('button', { name: 'Create task', exact: true }).click();
  const create = page.getByRole('dialog', { name: 'Create task' });
  await expect(create.getByRole('textbox')).toHaveCount(1);
  await create.getByRole('textbox', { name: 'Task title' }).fill(parentTitle);
  const addChild = create.getByRole('button', { name: 'Add child' });
  const createTask = create.getByRole('button', { name: 'Create task' });
  await addChild.click();
  const firstChild = create.getByRole('textbox', { name: 'Child 1 title' });
  await expect(firstChild).toBeFocused();
  await expect(createTask).toBeDisabled();
  await firstChild.fill(longChild);
  await addChild.click();
  await create.getByRole('textbox', { name: 'Child 2 title' }).fill('Book a taxi');
  await expect(createTask).toBeEnabled();
  await page.screenshot({ path: testInfo.outputPath('create-subtasks-320.png') });
  await createTask.click();
  await expect(create).toHaveCount(0);

  const home = page.getByRole('region', { name: 'Tasks', exact: true });
  const children = home.getByRole('list', { name: `Child tasks for ${parentTitle}` });
  await expect(children.getByRole('listitem')).toHaveCount(2);
  await expect(children.getByText(longChild, { exact: true })).toBeVisible();
  await expect(children.getByText('Book a taxi', { exact: true })).toBeVisible();
  await home.scrollIntoViewIfNeeded();
  await page.screenshot({ path: testInfo.outputPath('open-subtasks-320.png') });
  await page.reload();
  await expect(children.getByText(longChild, { exact: true })).toBeVisible();

  const editName = `Edit "${parentTitle}"`;
  await home.getByRole('button', { name: editName, exact: true }).click();
  const edit = page.getByRole('dialog', { name: 'Edit task', exact: true });
  await edit.getByRole('checkbox', { name: 'Complete child 1' }).check();
  await edit.getByRole('textbox', { name: 'Child 1 title' }).fill('Print itinerary');
  await edit.getByRole('button', { name: 'Remove child 2' }).click();
  await page.screenshot({ path: testInfo.outputPath('edit-subtasks-320.png') });
  await edit.getByRole('button', { name: 'Save changes' }).click();
  await expect(edit).toHaveCount(0);
  await expect(children.getByRole('listitem')).toHaveCount(1);
  await expect(children.getByText('Print itinerary', { exact: true })).toBeVisible();
  await expect(children.getByText('Completed', { exact: true })).toHaveCount(1);
  const saved = control.services.planner.tasks.find(task => task.title === parentTitle);
  expect(saved).toMatchObject({ completed: false, subtasks: [{ title: 'Print itinerary', completed: true }] });

  await home.getByRole('button', { name: 'Open tasks' }).click();
  await page.setViewportSize({ width: 1440, height: 900 });
  const allTasks = page.getByRole('main', { name: 'tasks surface' });
  await allTasks.getByRole('button', { name: editName, exact: true }).click();
  const fullEditor = allTasks.getByRole('dialog', { name: 'Edit Task', exact: true });
  await expect(fullEditor.getByRole('checkbox', { name: 'Complete child 1' })).toBeChecked();
  await fullEditor.getByRole('button', { name: 'Add child' }).click();
  await fullEditor.getByRole('textbox', { name: 'Child 2 title' }).fill('Pack the charger');
  await page.screenshot({ path: testInfo.outputPath('edit-subtasks-1440.png') });
  await page.setViewportSize({ width: 320, height: 700 });
  await page.screenshot({ path: testInfo.outputPath('full-editor-subtasks-320.png') });
  await fullEditor.getByRole('button', { name: 'Save' }).click();
  await expect(fullEditor).toHaveCount(0);
  expect(saved?.subtasks).toEqual([
    expect.objectContaining({ title: 'Print itinerary', completed: true }),
    expect.objectContaining({ title: 'Pack the charger', completed: false }),
  ]);

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole('button', { name: 'Navigate to Dashboard', exact: true }).click();
  await expect(children.getByText('Pack the charger', { exact: true })).toBeVisible();
  await home.getByRole('button', { name: editName, exact: true }).click();
  await edit.getByRole('button', { name: 'Remove child 2' }).click();
  await edit.getByRole('button', { name: 'Remove child 1' }).click();
  await edit.getByRole('button', { name: 'Save changes' }).click();
  await expect(edit).toHaveCount(0);
  await expect(children).toHaveCount(0);
  expect(saved?.subtasks).toBeUndefined();
});

test('editing a stale task keeps the child draft and preserves the newer planner record', async ({ page, scenario }) => {
  const title = 'Book a table';
  const control = await scenario({ now: TEST_NOW_ISO, stores: { tasks: [makeTask({ title })] } });
  await openApp(page);
  const home = page.getByRole('region', { name: 'Tasks', exact: true });
  const openEditor = home.getByRole('button', { name: `Edit "${title}"`, exact: true });
  await openEditor.click();
  const edit = page.getByRole('dialog', { name: 'Edit task', exact: true });
  await edit.getByRole('button', { name: 'Add child' }).click();
  const child = edit.getByRole('textbox', { name: 'Child 1 title' });
  await child.fill('Check the menu');
  const stored = control.services.planner.tasks[0];
  Object.assign(stored, { description: 'New note from another tab', updatedAt: TEST_NOW_ISO });
  await edit.getByRole('button', { name: 'Save changes' }).click();
  await expect(edit.getByRole('alert')).toContainText('This task changed elsewhere');
  await expect(child).toHaveValue('Check the menu');
  expect(stored.description).toBe('New note from another tab');
  expect(stored.subtasks).toBeUndefined();
});

test('Add Task on the Tasks page uses the shared quick create form', async ({ page, scenario }, testInfo) => {
  const control = await scenario({ initialSurface: 'tasks', now: TEST_NOW_ISO });
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto('/');
  const tasks = page.getByRole('main', { name: 'tasks surface' });
  await tasks.getByRole('button', { name: '+ Add Task', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Create task', exact: true });
  const title = dialog.getByRole('textbox', { name: 'Task title' });
  await expect(title).toBeFocused();
  await expect(dialog.locator('input, textarea, select')).toHaveCount(1);
  await expect(dialog.getByRole('button', { name: 'Dictate task title' })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('tasks-quick-create-320.png') });

  await title.fill('Prepare for a day out');
  await dialog.getByRole('button', { name: 'Add child' }).click();
  const child = dialog.getByRole('textbox', { name: 'Child 1 title' });
  await child.fill('Pack a water bottle');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.screenshot({ path: testInfo.outputPath('tasks-quick-create-1440.png') });
  await dialog.getByRole('button', { name: 'Create task', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(tasks.getByRole('checkbox', { name: 'Mark "Prepare for a day out" as complete' })).toBeVisible();
  expect(control.services.planner.tasks.find(task => task.title === 'Prepare for a day out')).toMatchObject({
    category: 'task', dueDate: '2026-08-29', subtasks: [{ title: 'Pack a water bottle', completed: false }],
  });
  await expect(tasks.getByRole('button', { name: '+ Daily Habit', exact: true })).toBeVisible();
  await expect(tasks.getByRole('button', { name: '+ Prayer Task', exact: true })).toBeVisible();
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
