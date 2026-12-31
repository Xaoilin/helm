import { afterEach, describe, expect, it, vi } from 'vitest';
import { detectPrayerLocation } from '../services/prayerLocation';

const bedford = { city: 'Bedford', country: 'United Kingdom' };
const dubai = { city: 'Dubai', country: 'United Arab Emirates' };

function setPosition(latitude: number, longitude: number, accuracy = 10) {
  vi.stubGlobal('navigator', { geolocation: {
    getCurrentPosition: (accept: PositionCallback) =>
      accept({ coords: { latitude, longitude, accuracy } } as GeolocationPosition),
  } });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('device prayer location', () => {
  it.each([
    [25.2048, 55.2708, dubai],
    [25.08525, 55.14646, dubai],
    [24.46668, 54.36659, { city: 'Abu Dhabi', country: 'United Arab Emirates' }],
    [52.13459, -0.46632, bedford],
    [33.33865, 44.39387, { city: 'Baghdad', country: 'Iraq' }],
  ] as const)('resolves %s,%s locally and returns only city and country', async (latitude, longitude, place) => {
    setPosition(latitude, longitude);
    expect(await detectPrayerLocation(bedford)).toEqual({ place, source: 'device' });
  });

  it('does not assume a faraway city or accept an imprecise reading', async () => {
    setPosition(0, 0);
    expect(await detectPrayerLocation(bedford)).toEqual({ place: bedford, source: 'saved' });
    setPosition(25.2, 55.27, 500_000);
    expect(await detectPrayerLocation(bedford)).toEqual({ place: bedford, source: 'saved' });
  });

  it('falls back when the browser keeps a permission prompt open', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('navigator', { geolocation: { getCurrentPosition: vi.fn() } });
    const pending = detectPrayerLocation(bedford);
    await vi.advanceTimersByTimeAsync(6_000);
    expect(await pending).toEqual({ place: bedford, source: 'saved' });
  });
});
