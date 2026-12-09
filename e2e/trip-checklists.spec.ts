import type { Page } from '@playwright/test';
import { expect, test } from './support/helm-fixture';
import type { Trip, TripChecklistItem, TripChecklistStep } from '../src/types/domain';
import { tripChecklistSchema } from '../src/services/backend/lifeContracts';
import type { TripChecklistFields } from '../src/services/backend/lifeServiceApi';

const timestamp = '2026-09-01T00:00:00.000Z';
const trip: Trip = {
  id: 'checklist-trip', name: 'Iberia loop', summary: 'Lisbon end date provisional: 6 October 2026.',
  notes: '', status: 'planning', startDate: '2026-10-01', endDate: '2026-10-06',
  budgetCurrency: 'GBP', budgetTotal: 0, createdAt: timestamp, updatedAt: timestamp,
};
const otherTrip: Trip = { ...trip, id: 'other-trip', name: 'Weekend break', startDate: '2026-11-01', endDate: '2026-11-03' };
const checklistPath = /\/api\/life\/v1\/trips\/([^/]+)\/checklist(?:\/items(?:\/([^/]+)(\/steps(?:\/([^/]+))?)?)?)?$/u;
const seed: TripChecklistItem[] = [
  { id: 'train', kind: 'todo', group: 'before_departure', title: 'Check the airport train schedule',
    notes: 'Allow time for the connection.\n\n- Check the first train departure.\n• Save the station map to your phone.\n* Keep <em>ticket numbers</em> handy.',
    dueDate: '2026-09-30', completed: false },
  { id: 'key', kind: 'todo', group: 'arrival', title: 'Pick up the apartment key',
    notes: 'The entrance is by the square.', sourceUrl: 'https://example.test/arrival', completed: false },
  { id: 'walking', kind: 'todo', group: 'day_one', title: 'Plan a walking route', notes: '', completed: false },
  { id: 'plug', kind: 'packing', group: 'technology', title: 'Travel adapter', notes: 'One for each room.', completed: true },
  { id: 'passport', kind: 'packing', group: 'documents', title: 'Passport and boarding pass', notes: '', completed: false },
];

async function mockChecklist(page: Page) {
  const records = new Map([[trip.id, seed.map(item => ({ ...item }))], [otherTrip.id, []]]);
  const requestKeys: string[] = [];
  const edits: Array<{ itemId: string; fields: TripChecklistFields; key: string }> = [];
  const stepWrites: Array<{ method: string; itemId: string; stepId?: string; body: unknown; key: string }> = [];
  const state = { reads: 0, completions: 0, denyRead: false, refuseAppend: false, refuseEdit: false, refuseStep: false };
  await page.route(checklistPath, async route => {
    const request = route.request();
    const [, tripId, itemId, stepsPath, stepId] = checklistPath.exec(new URL(request.url()).pathname)!;
    const items = records.get(tripId)!;
    const method = request.method();
    if (method === 'GET') {
      state.reads += 1;
      if (state.denyRead) {
        return route.fulfill({ status: 403, json: { code: 'trip_unavailable', message: 'Checklist access is unavailable.' } });
      }
    } else {
      expect(request.headers()['idempotency-key']).toBeTruthy();
      if (stepsPath) {
        const body = request.postDataJSON();
        stepWrites.push({ method, itemId, stepId, body, key: request.headers()['idempotency-key'] });
        if (state.refuseStep) {
          return route.fulfill({ status: 422, json: { code: 'step_failed', message: 'Please retry saving this step.' } });
        }
        const parent = items.find(item => item.id === itemId)!;
        const steps = parent.steps ?? [];
        if (method === 'POST') {
          parent.steps = [...steps, ...body.steps.map((step: Pick<TripChecklistStep, 'id' | 'title'>) => ({ ...step, completed: false }))];
        } else if (method === 'PATCH') {
          Object.assign(steps.find(step => step.id === stepId)!, body);
        } else if (method === 'DELETE') {
          parent.steps = steps.filter(step => step.id !== stepId);
        }
      } else if (method === 'POST') {
        requestKeys.push(request.headers()['idempotency-key']);
        if (state.refuseAppend) {
          return route.fulfill({ status: 422, json: { code: 'append_failed', message: 'Please retry saving this task.' } });
        }
        const created = request.postDataJSON().items as TripChecklistItem[];
        expect(created).toHaveLength(1);
        items.push(...created.map(item => ({ ...item, completed: false })));
      } else if (method === 'PUT') {
        const fields = request.postDataJSON() as TripChecklistFields;
        edits.push({ itemId, fields, key: request.headers()['idempotency-key'] });
        if (state.refuseEdit) {
          return route.fulfill({ status: 422, json: { code: 'edit_failed', message: 'Please retry saving these changes.' } });
        }
        const item = items.find(entry => entry.id === itemId)!;
        Object.assign(item, { ...fields, dueDate: fields.dueDate, sourceUrl: fields.sourceUrl });
      } else if (method === 'PATCH') {
        state.completions += 1;
        const item = items.find(entry => entry.id === itemId)!;
        item.completed = request.postDataJSON().completed;
      } else if (method === 'DELETE') {
        records.set(tripId, items.filter(item => item.id !== itemId));
      }
    }
    return route.fulfill({ json: tripChecklistSchema.parse({ items: records.get(tripId) }) });
  });
  return { records, requestKeys, edits, stepWrites, state };
}

test('opens separate trip lists and confirms checked state, adding and removing through the service', async ({ page, scenario }, testInfo) => {
  await scenario({ initialSurface: 'trips', now: timestamp, stores: { trips: [trip, otherTrip] } });
  const service = await mockChecklist(page);
  await page.goto('/');
  const tabs = page.getByRole('navigation', { name: 'Trip sections' });
  await expect(tabs.getByRole('button', { name: 'Overview' })).toHaveAttribute('aria-pressed', 'true');
  expect(service.state.reads).toBe(0);
  await tabs.getByRole('button', { name: 'To-do', exact: true }).click();
  const todo = page.getByRole('region', { name: 'To-do', exact: true });
  await expect(todo.getByRole('heading', { name: 'Before departure' })).toBeVisible();
  await expect(todo.getByRole('heading', { name: 'On arrival' })).toBeVisible();
  await expect(todo.getByRole('heading', { name: 'Day one' })).toBeVisible();
  await expect(todo.getByRole('link', { name: 'Source for Pick up the apartment key' })).toHaveAttribute('href', 'https://example.test/arrival');
  await expect(todo.locator('time')).toHaveAttribute('datetime', '2026-09-30');
  await expect(todo.getByRole('checkbox', { name: 'Travel adapter' })).toHaveCount(0);

  const train = todo.getByRole('checkbox', { name: 'Check the airport train schedule' });
  await train.click();
  await expect(train).toBeChecked();
  await expect.poll(() => service.records.get(trip.id)?.[0].completed).toBe(true);
  await train.click();
  await expect(train).not.toBeChecked();
  await expect.poll(() => service.records.get(trip.id)?.[0].completed).toBe(false);

  service.state.refuseAppend = true;
  await todo.getByRole('button', { name: 'Add task' }).click();
  const editor = page.getByRole('dialog', { name: 'Add task' });
  await editor.getByLabel('Title', { exact: true }).fill('Meet the host');
  await editor.getByLabel('Phase').selectOption('after_arrival');
  await editor.getByLabel('Due date (optional)').fill('2026-10-02');
  await editor.getByRole('button', { name: 'Add task' }).click();
  await expect(editor.getByRole('alert')).toHaveText('Please retry saving this task.');
  await expect(editor.getByLabel('Title', { exact: true })).toHaveValue('Meet the host');
  service.state.refuseAppend = false;
  await editor.getByRole('button', { name: 'Add task' }).click();
  await expect(editor).toBeHidden();
  const afterArrival = todo.getByRole('region', { name: 'After arrival' });
  await expect(afterArrival.getByRole('checkbox', { name: 'Meet the host' })).toBeVisible();
  expect(service.requestKeys).toHaveLength(2);
  expect(service.requestKeys[0]).toBe(service.requestKeys[1]);

  page.once('dialog', async dialog => {
    expect(dialog.message()).toContain('Meet the host');
    await dialog.dismiss();
  });
  await afterArrival.getByRole('button', { name: 'Remove Meet the host' }).click();
  await expect(afterArrival).toBeVisible();
  page.once('dialog', dialog => dialog.accept());
  await afterArrival.getByRole('button', { name: 'Remove Meet the host' }).click();
  await expect(afterArrival).toBeHidden();

  await tabs.getByRole('button', { name: 'Packing' }).click();
  const packing = page.getByRole('region', { name: 'Packing', exact: true });
  await expect(packing.getByRole('checkbox', { name: 'Travel adapter' })).toBeChecked();
  await expect(packing.getByRole('heading', { name: 'Documents' })).toBeVisible();
  await expect(packing.getByRole('checkbox', { name: 'Plan a walking route' })).toHaveCount(0);
  await packing.getByRole('button', { name: 'Add item' }).click();
  const packingEditor = page.getByRole('dialog', { name: 'Add item' });
  await packingEditor.getByLabel('Title', { exact: true }).fill('Light jacket');
  await packingEditor.getByLabel('Category').selectOption('clothing');
  await packingEditor.getByRole('button', { name: 'Add item' }).click();
  await expect(packing.getByRole('checkbox', { name: 'Light jacket' })).toBeVisible();

  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(tabs.getByRole('button')).toHaveCount(7);
    expect(await tabs.evaluate(nav => nav.scrollWidth <= nav.clientWidth)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    if (width === 320) {
      await tabs.scrollIntoViewIfNeeded();
      await page.screenshot({ path: testInfo.outputPath('trip-tabs-320.png') });
    }
    await packing.scrollIntoViewIfNeeded();
    await page.screenshot({ path: testInfo.outputPath(`trip-packing-${width}.png`) });
  }
  await tabs.getByRole('button', { name: 'To-do', exact: true }).click();
  await todo.scrollIntoViewIfNeeded();
  await page.screenshot({ path: testInfo.outputPath('trip-todo-320.png') });

  const largeText = await page.addStyleTag({ content: '.trip-sections .tab { font-size: 24px; }' });
  await tabs.scrollIntoViewIfNeeded();
  expect(await tabs.evaluate(nav => nav.scrollWidth <= nav.clientWidth)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('trip-tabs-large-text-320.png') });
  await largeText.evaluate(style => style.remove());

  await page.setViewportSize({ width: 320, height: 568 });
  await todo.getByRole('button', { name: 'Add task' }).click();
  await expect(editor.getByLabel('Title', { exact: true })).toBeFocused();
  await expect(editor.getByRole('button', { name: 'Add task' })).toBeInViewport();
  await page.screenshot({ path: testInfo.outputPath('trip-todo-editor-320.png') });
  await editor.getByRole('button', { name: 'Cancel' }).click();
  await page.setViewportSize({ width: 320, height: 900 });
  await page.getByRole('button', { name: /^Weekend break/ }).click();
  await expect(tabs.getByRole('button', { name: 'Overview' })).toHaveAttribute('aria-pressed', 'true');
  await tabs.getByRole('button', { name: 'To-do', exact: true }).click();
  await expect(todo.getByText('No tasks yet.')).toBeVisible();
  await expect(todo.getByRole('checkbox', { name: 'Check the airport train schedule' })).toHaveCount(0);
});

test('shows a failed checklist load with retry and no editable stale data', async ({ page, scenario }) => {
  await scenario({ initialSurface: 'trips', now: timestamp, stores: { trips: [trip] } });
  const service = await mockChecklist(page);
  service.state.denyRead = true;
  await page.goto('/');
  await page.getByRole('navigation', { name: 'Trip sections' }).getByRole('button', { name: 'To-do' }).click();
  const todo = page.getByRole('region', { name: 'To-do', exact: true });
  await expect(todo.getByRole('alert')).toContainText('Checklist access is unavailable.');
  await expect(todo.getByRole('button', { name: 'Add task' })).toBeDisabled();
  await expect(todo.getByRole('checkbox')).toHaveCount(0);
  service.state.denyRead = false;
  await todo.getByRole('button', { name: 'Retry' }).click();
  await expect(todo.getByRole('checkbox', { name: 'Check the airport train schedule' })).toBeEnabled();
  await expect(todo.getByRole('alert')).toHaveCount(0);
});

test('opens a to-do description as a bullet list without checking the task', async ({ page, scenario }, testInfo) => {
  await scenario({ initialSurface: 'trips', now: timestamp, stores: { trips: [trip] } });
  const { state } = await mockChecklist(page);
  const tabs = page.getByRole('navigation', { name: 'Trip sections' });
  await page.goto('/');
  await tabs.getByRole('button', { name: 'To-do', exact: true }).click();
  const group = page.getByRole('region', { name: 'Before departure' });
  const checkbox = group.getByRole('checkbox', { name: 'Check the airport train schedule' });
  const details = group.locator('details');
  const summary = details.locator('summary');
  await expect(summary).toHaveAccessibleName('Details for Check the airport train schedule');
  await expect(details.getByText('Check the first train departure.')).toBeHidden();
  await summary.press('Enter');
  await expect(details.getByRole('listitem')).toHaveText([
    'Check the first train departure.',
    'Save the station map to your phone.',
    'Keep <em>ticket numbers</em> handy.',
  ]);
  await expect(details.locator('em')).toHaveCount(0);
  await expect(group.locator('time')).toHaveAttribute('datetime', '2026-09-30');
  await expect(checkbox).not.toBeChecked();
  expect(state.completions).toBe(0);

  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await group.scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath(`trip-todo-description-${width}.png`) });
  }
  await summary.click();
  await expect(details.getByRole('listitem')).toHaveCount(0);
  await expect(checkbox).not.toBeChecked();
  expect(state.completions).toBe(0);
});

test('edits To-do and Packing items in place and preserves completion', async ({ page, scenario }, testInfo) => {
  await scenario({ initialSurface: 'trips', now: timestamp, stores: { trips: [trip] } });
  const service = await mockChecklist(page);
  const original = service.records.get(trip.id)!.find(item => item.id === 'train')!;
  original.completed = true;
  original.sourceUrl = 'https://example.test/train';
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/');
  const tabs = page.getByRole('navigation', { name: 'Trip sections' });
  await tabs.getByRole('button', { name: 'To-do' }).click();
  const todo = page.getByRole('region', { name: 'To-do', exact: true });
  const editTask = todo.getByRole('button', { name: 'Edit Check the airport train schedule' });
  await editTask.focus();
  await editTask.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Edit task' });
  const title = dialog.getByLabel('Title', { exact: true });
  await expect(title).toBeFocused();
  await expect(title).toHaveValue(original.title);
  await expect(dialog.getByLabel('Phase')).toHaveValue('before_departure');
  await expect(dialog.getByLabel('Notes (optional)')).toHaveValue(original.notes);
  await expect(dialog.getByLabel('Due date (optional)')).toHaveValue('2026-09-30');
  await expect(dialog.getByLabel('Source link (optional)')).toHaveValue('https://example.test/train');
  await expect(dialog.getByRole('button', { name: 'Save changes' })).toBeInViewport();
  await page.screenshot({ path: testInfo.outputPath('trip-edit-task-320.png') });
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(editTask).toBeFocused();
  expect(service.edits).toHaveLength(0);

  await editTask.press('Enter');
  await title.fill('Confirm the airport train timetable');
  await dialog.getByLabel('Phase').selectOption('after_arrival');
  await dialog.getByLabel('Notes (optional)').fill('- Check the replacement service.');
  await dialog.getByLabel('Due date (optional)').fill('');
  await dialog.getByLabel('Source link (optional)').fill('');
  service.state.refuseEdit = true;
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(dialog.getByRole('alert')).toHaveText('Please retry saving these changes.');
  await expect(title).toHaveValue('Confirm the airport train timetable');
  service.state.refuseEdit = false;
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(dialog).toBeHidden();
  const afterArrival = todo.getByRole('region', { name: 'After arrival' });
  await expect(afterArrival.getByRole('checkbox', { name: 'Confirm the airport train timetable' })).toBeChecked();
  await expect(afterArrival.getByRole('button', { name: 'Edit Confirm the airport train timetable' })).toBeFocused();
  await expect(afterArrival.locator('time, a')).toHaveCount(0);
  await expect(todo.getByRole('checkbox', { name: 'Check the airport train schedule' })).toHaveCount(0);
  await expect(todo.getByRole('checkbox', { name: 'Confirm the airport train timetable' })).toHaveCount(1);
  expect(service.edits).toHaveLength(2);
  expect(service.edits[0]).toEqual(service.edits[1]);
  expect(service.edits[1]).toMatchObject({
    itemId: 'train',
    fields: { group: 'after_arrival', title: 'Confirm the airport train timetable', notes: '- Check the replacement service.' },
  });
  expect(Object.keys(service.edits[1].fields).sort()).toEqual(['group', 'notes', 'title']);
  expect(original).toMatchObject({ id: 'train', kind: 'todo', completed: true });
  await afterArrival.scrollIntoViewIfNeeded();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('trip-edit-todo-320.png') });

  await page.setViewportSize({ width: 1440, height: 900 });
  await tabs.getByRole('button', { name: 'Packing' }).click();
  const packing = page.getByRole('region', { name: 'Packing', exact: true });
  await packing.getByRole('button', { name: 'Edit Travel adapter' }).click();
  const itemDialog = page.getByRole('dialog', { name: 'Edit item' });
  await expect(itemDialog.getByLabel('Category')).toHaveValue('technology');
  await expect(itemDialog.getByLabel('Notes (optional)')).toHaveValue('One for each room.');
  await itemDialog.getByLabel('Title', { exact: true }).fill('Universal travel adapter');
  await itemDialog.getByLabel('Due date (optional)').fill('2026-10-02');
  await page.screenshot({ path: testInfo.outputPath('trip-edit-item-1440.png') });
  await itemDialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(packing.getByRole('checkbox', { name: 'Universal travel adapter' })).toBeChecked();
  await expect(packing.getByRole('checkbox', { name: 'Universal travel adapter' })).toHaveCount(1);
  await expect(packing.locator('time')).toHaveAttribute('datetime', '2026-10-02');
  expect(service.records.get(trip.id)?.find(item => item.id === 'plug')).toMatchObject({
    id: 'plug', kind: 'packing', title: 'Universal travel adapter', completed: true,
  });
  await page.screenshot({ path: testInfo.outputPath('trip-edit-packing-1440.png') });
});

test('checks, adds, edits and removes steps inside Details without changing the parent item', async ({ page, scenario }, testInfo) => {
  await scenario({ initialSurface: 'trips', now: timestamp, stores: { trips: [trip] } });
  const service = await mockChecklist(page);
  const packingItem = service.records.get(trip.id)!.find(item => item.id === 'plug')!;
  packingItem.steps = [{ id: 'pack-step', title: 'Check the plug type', completed: false }];
  const tabs = page.getByRole('navigation', { name: 'Trip sections' });
  await page.setViewportSize({ width: 320, height: 900 });
  await page.goto('/');
  await tabs.getByRole('button', { name: 'To-do' }).click();
  const todo = page.getByRole('region', { name: 'To-do', exact: true });
  const train = todo.getByRole('checkbox', { name: 'Check the airport train schedule' });
  const steps = todo.getByRole('region', { name: 'Steps for Check the airport train schedule' });
  const summary = todo.locator('summary[aria-label="Details for Check the airport train schedule"]');
  await expect(steps).toBeHidden();
  await summary.press('Enter');
  await expect(steps).toBeVisible();
  const detailOrder = await steps.evaluate(section => {
    const notes = section.parentElement!.querySelector('.trip-checklist-note-blocks')!;
    return Boolean(notes.compareDocumentPosition(section) & Node.DOCUMENT_POSITION_FOLLOWING);
  });
  expect(detailOrder).toBe(true);

  const add = steps.getByRole('button', { name: 'Add step' });
  const addDialog = page.getByRole('dialog', { name: 'Add step' });
  await add.click();
  await expect(addDialog.getByLabel('Step title')).toBeFocused();
  await addDialog.getByLabel('Step title').fill('Draft to discard');
  page.once('dialog', dialog => dialog.accept());
  await addDialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(addDialog).toBeHidden();
  await expect(add).toBeFocused();
  expect(service.stepWrites).toHaveLength(0);

  await add.click();
  await addDialog.getByLabel('Step title').fill('Download the station map before leaving');
  service.state.refuseStep = true;
  await addDialog.getByRole('button', { name: 'Add step' }).click();
  await expect(addDialog.getByRole('alert')).toHaveText('Please retry saving this step.');
  await expect(addDialog.getByLabel('Step title')).toHaveValue('Download the station map before leaving');
  service.state.refuseStep = false;
  await addDialog.getByRole('button', { name: 'Add step' }).click();
  await expect(addDialog).toBeHidden();
  expect(service.stepWrites[0]).toEqual(service.stepWrites[1]);
  expect(service.stepWrites[1]).toMatchObject({ method: 'POST', itemId: 'train' });
  const child = steps.getByRole('checkbox', { name: 'Download the station map before leaving' });
  await child.click();
  await expect(child).toBeChecked();
  await expect(train).not.toBeChecked();
  await expect(steps.getByText('1 of 1 checked')).toBeVisible();

  const edit = steps.getByRole('button', { name: 'Edit step Download the station map before leaving' });
  await page.setViewportSize({ width: 320, height: 568 });
  await edit.click();
  const editDialog = page.getByRole('dialog', { name: 'Edit step' });
  await expect(editDialog.getByLabel('Step title')).toHaveValue('Download the station map before leaving');
  await editDialog.getByLabel('Step title').fill('Keep the replacement train map on your phone');
  await expect(editDialog.getByRole('button', { name: 'Save changes' })).toBeInViewport();
  await page.screenshot({ path: testInfo.outputPath('trip-step-editor-320.png') });
  await editDialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(editDialog).toBeHidden();
  const renamed = steps.getByRole('checkbox', { name: 'Keep the replacement train map on your phone' });
  await expect(renamed).toBeChecked();
  await expect(renamed).toHaveCount(1);
  await expect(steps.getByRole('button', { name: 'Edit step Keep the replacement train map on your phone' })).toBeFocused();
  await expect(train).not.toBeChecked();
  expect(service.state.completions).toBe(0);
  await page.setViewportSize({ width: 320, height: 900 });
  await steps.scrollIntoViewIfNeeded();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('trip-todo-steps-320.png') });
  page.once('dialog', dialog => dialog.accept());
  await steps.getByRole('button', { name: 'Remove step Keep the replacement train map on your phone' }).click();
  await expect(renamed).toHaveCount(0);
  await expect(add).toBeEnabled();

  const emptyDetails = todo.locator('summary[aria-label="Details for Plan a walking route"]');
  await emptyDetails.click();
  await expect(todo.getByRole('region', { name: 'Steps for Plan a walking route' }).getByRole('button', { name: 'Add step' })).toBeEnabled();

  await page.setViewportSize({ width: 1440, height: 900 });
  await tabs.getByRole('button', { name: 'Packing' }).click();
  const packing = page.getByRole('region', { name: 'Packing', exact: true });
  await packing.locator('summary[aria-label="Details for Travel adapter"]').click();
  await expect(packing.getByText('One for each room.')).toBeVisible();
  const packingStep = packing.getByRole('checkbox', { name: 'Check the plug type' });
  await packingStep.click();
  await expect(packingStep).toBeChecked();
  await expect(packing.getByRole('checkbox', { name: 'Travel adapter' })).toBeChecked();
  await expect(packing.getByRole('region', { name: 'Steps for Travel adapter' })).toContainText('1 of 1 checked');
  expect(service.state.completions).toBe(0);
  await page.screenshot({ path: testInfo.outputPath('trip-packing-steps-1440.png') });
});
