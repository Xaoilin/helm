import { getBrowserTimeZone } from './appTimeZone';
import { logWarn } from './logger';

export interface PrayerPlace {
  city: string;
  country: string;
}

export type PrayerLocationSource = 'device' | 'timezone' | 'saved' | 'manual';

export const PRAYER_PLACES: PrayerPlace[] = [
  { city: 'Dubai', country: 'United Arab Emirates' },
  { city: 'Abu Dhabi', country: 'United Arab Emirates' },
  { city: 'Bedford', country: 'United Kingdom' },
  { city: 'London', country: 'United Kingdom' },
  { city: 'Baghdad', country: 'Iraq' },
  { city: 'Najaf', country: 'Iraq' },
  { city: 'Karbala', country: 'Iraq' },
];

interface City extends PrayerPlace {
  lat: number;
  lng: number;
  timezone: string;
}

// The city index omits Bedford. Use the same centre as the service's GeoNames fixture.
const BEDFORD = { city: 'Bedford', country: 'United Kingdom', lat: 52.13459, lng: -0.46632, timezone: 'Europe/London' };
// Include the Marina (GeoNames 8469788), which lies nearer Jabal Ali than the index's Dubai centre.
const DUBAI_MARINA = { city: 'Dubai', country: 'United Arab Emirates', lat: 25.08525, lng: 55.14646, timezone: 'Asia/Dubai' };
const MAX_DISTANCE_KM = 50;
const LOOKUP_TIMEOUT_MS = 6_000;
const MAX_POSITION_AGE_MS = 5 * 60_000;

export function samePrayerPlace(a: PrayerPlace, b: PrayerPlace): boolean {
  return a.city.trim().toLowerCase() === b.city.trim().toLowerCase()
    && a.country.trim().toLowerCase() === b.country.trim().toLowerCase();
}

// The browser may keep its permission prompt open indefinitely, outside the GPS timeout.
function readPosition(): Promise<GeolocationCoordinates | null> {
  return new Promise(resolve => {
    const timer = window.setTimeout(() => resolve(null), LOOKUP_TIMEOUT_MS);
    const finish = (coords: GeolocationCoordinates | null) => {
      window.clearTimeout(timer);
      resolve(coords);
    };
    try {
      if (!navigator.geolocation) return finish(null);
      navigator.geolocation.getCurrentPosition(
        position => finish(position.coords),
        () => finish(null),
        { maximumAge: MAX_POSITION_AGE_MS, timeout: LOOKUP_TIMEOUT_MS },
      );
    } catch {
      finish(null);
    }
  });
}

function nearestCity(cities: City[], coords: GeolocationCoordinates): City | undefined {
  if (coords.accuracy > MAX_DISTANCE_KM * 1000) return undefined;
  const radians = Math.PI / 180;
  const latitude = coords.latitude * radians;
  // Compare half-chord lengths on a sphere, including locations across the date line.
  let closest = Math.sin(MAX_DISTANCE_KM / (2 * 6371)) ** 2;
  let result: City | undefined;
  for (const city of cities) {
    if (!city.timezone) continue; // Missing centres can be represented by placeholder coordinates.
    const distance = Math.sin((city.lat - coords.latitude) * radians / 2) ** 2
      + Math.cos(latitude) * Math.cos(city.lat * radians)
      * Math.sin((city.lng - coords.longitude) * radians / 2) ** 2;
    if (distance < closest) {
      closest = distance;
      result = city;
    }
  }
  return result;
}

interface DetectedLocation {
  place: PrayerPlace;
  source: Exclude<PrayerLocationSource, 'manual'>;
}

/** Coordinates stay on this device. Only city and country enter prayer and profile requests. */
export async function detectPrayerLocation(saved: PrayerPlace): Promise<DetectedLocation> {
  const coords = await readPosition();
  const zone = getBrowserTimeZone();
  const fallback = { place: saved, source: 'saved' } as const;
  // A zone is only an estimate. Keep a more specific saved city in the same zone.
  if (!coords && (zone === 'UTC' || !zone || (zone === 'Europe/London' && saved.country === 'United Kingdom'))) {
    return fallback;
  }
  try {
    const { cityMapping } = await import('city-timezones');
    const cities = [BEDFORD, DUBAI_MARINA, ...cityMapping];
    const nearest = coords && nearestCity(cities, coords);
    if (nearest) return { place: { city: nearest.city, country: nearest.country }, source: 'device' };

    const zoneCity = zone.split('/').at(-1)?.replaceAll('_', ' ');
    const representative = cities.find(city => city.timezone === zone && city.city === zoneCity);
    if (!representative) return fallback;
    if (cities.some(city => city.timezone === zone && city.city !== zoneCity && samePrayerPlace(city, saved))) {
      return fallback;
    }
    return { place: { city: representative.city, country: representative.country }, source: 'timezone' };
  } catch {
    logWarn('PrayerLocation', 'The city list could not be loaded. Using the saved location.');
    return fallback;
  }
}
