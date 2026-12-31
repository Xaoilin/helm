import { useId, useState } from 'react';
import { PRAYER_PLACES, samePrayerPlace, type PrayerLocationSource, type PrayerPlace } from '../../services/prayerLocation';
import './prayer-location.css';

export interface PrayerLocationControl {
  place: PrayerPlace;
  source: PrayerLocationSource;
  busy: boolean;
  error: string | null;
  /** A null place restores Automatic. Resolves true only after confirmation. */
  onChange: (place: PrayerPlace | null) => Promise<boolean>;
}

interface Props extends PrayerLocationControl {
  compact?: boolean;
  timeZone?: string;
}

const sources = {
  device: 'Near you',
  timezone: 'Time zone estimate',
  saved: 'Using saved city',
  manual: 'Manual',
};

export function PrayerLocationPicker({ place, source, busy, error, onChange, compact, timeZone }: Props) {
  const id = useId();
  const [editing, setEditing] = useState(false);
  const [city, setCity] = useState('');
  const [country, setCountry] = useState('');
  const preset = PRAYER_PLACES.find(option => samePrayerPlace(option, place));
  const selection = source === 'manual' ? preset?.city ?? 'saved' : 'automatic';

  function choose(value: string) {
    setEditing(value === 'other');
    if (value === 'other') {
      setCity('');
      setCountry('');
    } else if (value === 'automatic') {
      void onChange(null);
    } else {
      const choice = PRAYER_PLACES.find(option => option.city === value);
      if (choice) void onChange(choice);
    }
  }

  return (
    <div className={`prayer-location${compact ? ' prayer-location--compact' : ''}`}>
      {!compact && <label htmlFor={id}>Prayer location</label>}
      <select
        className="form-select"
        id={id}
        aria-label="Prayer location"
        aria-describedby={`${id}-status`}
        value={editing ? 'other' : selection}
        disabled={busy}
        onChange={event => choose(event.target.value)}
      >
        <option value="automatic">Automatic</option>
        {PRAYER_PLACES.map(option => <option key={option.city} value={option.city}>{option.city}</option>)}
        {selection === 'saved' && <option value="saved">Saved city</option>}
        <option value="other">Other city…</option>
      </select>
      <span className="prayer-location__status" id={`${id}-status`} role="status">
        {busy ? 'Checking location…' : (
          <>
            <span>{place.city}{!compact && `, ${place.country}`}{timeZone && ` · ${timeZone}`}</span>
            {(!compact || source !== 'manual') && <span>{sources[source]}</span>}
          </>
        )}
      </span>
      {editing && (
        <form className="prayer-location__custom" onSubmit={async event => {
          event.preventDefault();
          if (await onChange({ city: city.trim(), country: country.trim() })) setEditing(false);
        }}>
          <label>City
            <input className="form-input" value={city} onChange={event => setCity(event.target.value)}
              maxLength={100} required disabled={busy} autoComplete="address-level2" />
          </label>
          <label>Country
            <input className="form-input" value={country} onChange={event => setCountry(event.target.value)}
              maxLength={100} required disabled={busy} autoComplete="country-name" />
          </label>
          <div className="prayer-location__actions">
            <button type="submit" className="btn btn-primary btn-sm" disabled={busy || !city.trim() || !country.trim()}>
              Use city
            </button>
            <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => setEditing(false)}>
              Cancel
            </button>
          </div>
        </form>
      )}
      {error && <span className="prayer-location__error" role="alert">{error}</span>}
    </div>
  );
}
