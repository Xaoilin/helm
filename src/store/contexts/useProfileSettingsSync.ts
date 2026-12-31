/**
 * Location and display time zone are global settings owned by the profile service. Once loaded,
 * the service's values replace the app's; the first time, the app's current values seed it.
 * Location and time zone edits share one confirmed write path.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Settings } from '../../types/domain';
import {
  getGlobalSettings,
  isProfileServiceEnabled,
  saveGlobalSettings,
} from '../../services/backend/profileServiceApi';
import type { ServiceGlobalSettings } from '../../services/backend/contracts';

type Location = Pick<ServiceGlobalSettings, 'city' | 'country' | 'timeZone'>;

const DEFAULT_CITY = 'Bedford';
const DEFAULT_COUNTRY = 'United Kingdom';

export function locationFromSettings(settings: Settings): Location {
  return {
    city: settings.prayerCity?.trim() || DEFAULT_CITY,
    country: settings.prayerCountry?.trim() || DEFAULT_COUNTRY,
    timeZone: settings.appTimezone ?? null,
  };
}

export function settingsFromLocation(location: Location): Pick<Settings, 'prayerCity' | 'prayerCountry' | 'appTimezone'> {
  return {
    prayerCity: location.city,
    prayerCountry: location.country,
    appTimezone: location.timeZone ?? undefined,
  };
}

function sameLocation(left: Location, right: Location): boolean {
  return left.city === right.city && left.country === right.country && left.timeZone === right.timeZone;
}

export interface ProfileSettingsSync {
  /** The profile service has answered (or is not configured), so the location is final. */
  ready: boolean;
  error: string | null;
  /** Saves a location now and resolves once the profile service has it (a no-op when not configured). */
  saveLocation: (location: Location) => Promise<void>;
}

export function useProfileSettingsSync(
  loaded: boolean,
  settings: Settings,
  applyLocation: (location: Location) => void,
): ProfileSettingsSync {
  const enabled = isProfileServiceEnabled();
  const [ready, setReady] = useState(false);
  const startedRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const saving = useRef(false);
  const settingsRef = useRef(settings);

  useEffect(() => { settingsRef.current = settings; }, [settings]);

  useEffect(() => {
    if (!enabled || !loaded || startedRef.current) return;
    startedRef.current = true;
    void (async () => {
      try {
        const remote = await getGlobalSettings();
        if (remote.updatedAt) {
          applyLocation(remote);
        } else {
          const local = locationFromSettings(settingsRef.current);
          applyLocation(await saveGlobalSettings(local));
        }
      } catch (error) {
        setError('Could not load your saved city.');
        console.error('Global settings could not be loaded from the profile service', error);
      } finally {
        setReady(true);
      }
    })();
  }, [applyLocation, enabled, loaded]);

  const saveLocation = useCallback(async (location: Location) => {
    if (!enabled) return;
    if (!ready || error) throw new Error('Reload your profile before changing location or time zone.');
    if (saving.current) throw new Error('Wait for the previous change to finish, then try again.');
    saving.current = true;
    try {
      const confirmed = await saveGlobalSettings(location);
      if (!sameLocation(location, confirmed)) throw new Error('Your profile did not confirm this location.');
    } finally {
      saving.current = false;
    }
  }, [enabled, error, ready]);

  return { ready: ready || !enabled, error, saveLocation };
}
