import { expect, test } from './support/helm-fixture';
import type { Trip, TripLeg, TripTransportBooking } from '../src/types/domain';

const timestamp = '2026-09-01T00:00:00.000Z';
const trip: Trip = {
  id: 'synthetic-trip', name: 'Iberia loop', summary: 'Lisbon end date provisional: 6 October 2026.',
  notes: 'Full trip notes', status: 'planning', startDate: '2026-10-01', endDate: '2026-10-06',
  budgetCurrency: 'GBP', budgetTotal: 1000, createdAt: timestamp, updatedAt: timestamp,
};
const tripLegs: TripLeg[] = [
  { id: 'madrid', city: 'Madrid', country: 'Spain', startDate: '2026-10-01', endDate: '2026-10-04', sortOrder: 0, tripId: trip.id, createdAt: timestamp, updatedAt: timestamp },
  { id: 'lisbon', city: 'Lisbon', country: 'Portugal', startDate: '2026-10-04', endDate: '2026-10-06', sortOrder: 1, tripId: trip.id, createdAt: timestamp, updatedAt: timestamp },
];
const tripBookings: TripTransportBooking[] = [{
  id: 'flight', tripId: trip.id, kind: 'transport', mode: 'flight', title: 'Flight to Madrid',
  fromLabel: 'London', toLabel: 'Madrid', departAt: '2026-10-01T12:30', arriveAt: '2026-10-01T16:00',
  confirmationCode: 'TEST01', notes: 'Private booking notes', budgetAmount: 200, createdAt: timestamp, updatedAt: timestamp,
}];

test('opening a trip shows the route and next booking with details one click away', async ({ page, scenario }, testInfo) => {
  const control = await scenario({
    initialSurface: 'trips', now: timestamp, stores: { trips: [trip], tripLegs, tripBookings },
    services: { viewPreferences: { 'trips.tab': 'budget' } },
  });
  await page.goto('/');
  const sections = page.getByRole('navigation', { name: 'Trip sections' });
  await expect(sections.getByRole('button', { name: 'Budget' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: /^Iberia loop/ }).click();

  await expect(sections.getByRole('button', { name: 'Overview' })).toHaveAttribute('aria-pressed', 'true');
  const titleCard = page.getByRole('heading', { name: 'Iberia loop' }).locator('xpath=ancestor::div[contains(@class, "card")][1]');
  await expect(titleCard).toContainText(trip.summary);
  await expect(page.getByRole('region', { name: 'Route' }).getByRole('listitem')).toHaveCount(2);
  await expect(page.getByRole('region', { name: 'Next Booking' })).toContainText('Flight to Madrid');
  await expect(page.getByText('Private booking notes', { exact: true })).toHaveCount(0);
  await expect(page.getByText('Full trip notes', { exact: true })).toHaveCount(0);
  await expect(page.getByText('TEST01')).toHaveCount(0);
  await expect(page.getByText('Trip Span', { exact: true })).toHaveCount(0);
  expect(control.services.viewPreferences['trips.tab']).toBe('budget');

  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(sections.getByRole('button', { name: 'Budget' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath(`trip-overview-${width}.png`) });
  }

  await sections.getByRole('button', { name: 'Bookings' }).click();
  await expect(page.getByText('Confirmation TEST01')).toBeVisible();
  await sections.getByRole('button', { name: 'Timeline' }).click();
  await expect(page.getByRole('button', { name: '+ Add Destination' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Trip Notes' })).toContainText(trip.notes);
  await sections.getByRole('button', { name: 'Budget' }).click();
  await expect(sections.getByRole('button', { name: 'Budget' })).toHaveAttribute('aria-pressed', 'true');
});
