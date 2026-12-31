import { useCallback, useEffect, useRef, useState } from 'react';
import type { Settings } from '../../../types/domain';
import { getBrowserTimeZone } from '../../../services/appTimeZone';
import { detectPrayerLocation, samePrayerPlace, type PrayerLocationSource, type PrayerPlace } from '../../../services/prayerLocation';
import { getPrayerTimes } from '../../../services/prayerTimes';
import { assertCurrentPrayerSchedule } from '../../../services/prayerSchedulePolicy';
import { logError } from '../../../services/logger';
import { locationFromSettings } from '../useProfileSettingsSync';

interface Options {
  settings: Settings;
  ready: boolean;
  profileError: string | null;
  confirm: (place: PrayerPlace, manual: boolean) => Promise<void>;
}

const REFRESH_INTERVAL_MS = 5 * 60_000;

/** Resolve before the first dashboard read. That read records today's schedule and missed prayers. */
export function usePrayerLocation({ settings, ready, profileError, confirm }: Options) {
  const { city, country } = locationFromSettings(settings);
  const automatic = !settings.prayerLocationManual && settings.prayerEnabled !== false;
  const [source, setSource] = useState<PrayerLocationSource>('saved');
  const [checks, setChecks] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const checking = useRef(false);
  const checkedAt = useRef(0);
  const checkedZone = useRef('');
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const onChange = useCallback(async (manual: PrayerPlace | null) => {
    if (checking.current || !ready || profileError) return false;
    checking.current = true;
    setBusy(true);
    setError(null);
    const current = { city, country };
    try {
      const choice = manual
        ? { place: manual, source: 'manual' as const }
        : await detectPrayerLocation(current);
      if (!mounted.current) return false;
      const changed = !samePrayerPlace(current, choice.place);
      if (changed) {
        // The schedule endpoint checks the city without recording outcomes or changing the profile.
        const schedule = await getPrayerTimes(choice.place.city, choice.place.country);
        assertCurrentPrayerSchedule(schedule, new Date());
        if (!samePrayerPlace(schedule, choice.place)) throw new Error('The timetable is for a different city.');
      }
      if (!mounted.current) return false;
      if (changed || Boolean(manual) !== Boolean(settings.prayerLocationManual)) {
        await confirm(choice.place, Boolean(manual));
      }
      setSource(choice.source);
      return true;
    } catch (failure) {
      logError('PrayerLocation', failure);
      if (!manual) setSource('saved');
      setError('Could not confirm this city. Check the city and country or try again.');
      return false;
    } finally {
      checking.current = false;
      checkedAt.current = Date.now();
      checkedZone.current = getBrowserTimeZone();
      if (!manual) setChecks(count => count + 1);
      setBusy(false);
    }
  }, [city, country, confirm, profileError, ready, settings.prayerLocationManual]);

  const needsCheck = useCallback(() => automatic && (
    checking.current || !checkedAt.current || checkedZone.current !== getBrowserTimeZone()
    || Date.now() - checkedAt.current >= REFRESH_INTERVAL_MS
  ), [automatic]);

  useEffect(() => {
    if (!ready || !automatic || profileError) return;
    const refresh = () => {
      if (document.visibilityState === 'visible' && needsCheck()) void onChange(null);
    };
    refresh();
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [automatic, needsCheck, onChange, profileError, ready]);

  return {
    ready: ready && !profileError && (!automatic || checks > 0),
    checks, needsCheck,
    profileError,
    place: { city, country },
    source: settings.prayerLocationManual ? 'manual' as const : source,
    busy: busy || !ready,
    error,
    onChange,
  };
}
