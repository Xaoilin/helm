import { useCallback, useEffect, useRef, useState } from 'react';
import { getTripChecklist } from '../../services/backend/lifeServiceApi';
import { ServiceError } from '../../services/backend/serviceClient';
import { useLiveRefresh } from '../../store/contexts/useLiveRefresh';
import type { TripChecklistItem } from '../../types/domain';

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
}

function checklistIsUnavailable(error: unknown): boolean {
  return error instanceof ServiceError && [401, 403, 404].includes(error.status);
}

/** Only confirmed items from this trip are shown. Reads and writes take turns so stale replies cannot win. */
export function useTripChecklist(tripId: string) {
  const [items, setItems] = useState<TripChecklistItem[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [writeError, setWriteError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const mounted = useRef(false);
  const inFlight = useRef(false);
  const stillNeedsRefresh = useRef(false);

  const refresh = useCallback(async () => {
    if (!mounted.current) return;
    if (inFlight.current) {
      stillNeedsRefresh.current = true;
      return;
    }
    inFlight.current = true;
    setLoading(true);
    do {
      stillNeedsRefresh.current = false;
      try {
        const confirmed = await getTripChecklist(tripId);
        if (!mounted.current) break;
        setItems(confirmed);
        setLoadError(null);
      } catch (error) {
        if (!mounted.current) break;
        if (checklistIsUnavailable(error)) setItems(null);
        setLoadError(errorMessage(error));
      }
    } while (mounted.current && stillNeedsRefresh.current);
    inFlight.current = false;
    if (mounted.current) setLoading(false);
  }, [tripId]);

  useEffect(() => {
    mounted.current = true;
    void refresh();
    return () => { mounted.current = false; };
  }, [refresh]);
  useLiveRefresh(['trips'], refresh);

  async function save(operation: () => Promise<TripChecklistItem[]>): Promise<boolean> {
    if (inFlight.current || !mounted.current || !items || loadError) return false;
    inFlight.current = true;
    setSaving(true);
    setWriteError(null);
    try {
      const confirmed = await operation();
      if (!mounted.current) return false;
      setItems(confirmed);
      return true;
    } catch (error) {
      if (!mounted.current) return false;
      if (checklistIsUnavailable(error)) {
        setItems(null);
        setLoadError(errorMessage(error));
      }
      setWriteError(errorMessage(error));
      return false;
    } finally {
      inFlight.current = false;
      if (mounted.current) {
        setSaving(false);
        if (stillNeedsRefresh.current) void refresh();
      }
    }
  }

  return {
    items, loading, saving, loadError, writeError, refresh, save,
    clearWriteError: () => setWriteError(null),
    canWrite: items !== null && !loading && !loadError && !saving,
  };
}
