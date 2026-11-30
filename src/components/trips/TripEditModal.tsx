import EditorDialog from '../ui/EditorDialog';
import { useState } from 'react';
import { normalizeCurrencyCode } from '../../services/tripBudget';
import { getTripStatusLabel } from '../../services/tripDisplay';
import { buildTripBasicsPayload, mapTripToBasicsDraft, TRIP_STATUS_OPTIONS, type TripBasicsDraft } from '../../services/tripModel';
import { useTripContext } from '../../store/contexts/TripContext';
import type { Trip, TripStatus } from '../../types/domain';

export default function TripEditModal({ trip, onClose }: { trip: Trip; onClose: () => void }) {
  const { updateTrip } = useTripContext();
  const [draft, setDraft] = useState<TripBasicsDraft>(() => mapTripToBasicsDraft(trip));
  const update = (updates: Partial<TripBasicsDraft>) => setDraft(prev => ({ ...prev, ...updates }));

  function save(): void {
    if (!draft.tripName.trim()) return;
    updateTrip(trip.id, buildTripBasicsPayload(draft));
    onClose();
  }

  return (
    <EditorDialog
      title="Edit Trip"
      label="Edit trip"
      onClose={onClose}
      initialFocus="#edit-trip-name"
      actions={() => (
        <>
          <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={save} disabled={!draft.tripName.trim()}>Save Trip</button>
        </>
      )}
    >
      <div className="form-group">
        <label htmlFor="edit-trip-name">Trip Name</label>
        <input id="edit-trip-name" className="form-input" value={draft.tripName} onChange={event => update({ tripName: event.target.value })} />
      </div>
      <div className="form-group">
        <label htmlFor="edit-trip-summary">Summary</label>
        <textarea id="edit-trip-summary" className="form-input" value={draft.tripSummary} onChange={event => update({ tripSummary: event.target.value })} />
      </div>
      <div className="form-group">
        <label htmlFor="edit-trip-notes">Notes</label>
        <textarea id="edit-trip-notes" className="form-input" value={draft.tripNotes} onChange={event => update({ tripNotes: event.target.value })} />
      </div>
      <div className="form-group">
        <label htmlFor="edit-trip-status">Status</label>
        <select id="edit-trip-status" className="form-select" value={draft.tripStatus} onChange={event => update({ tripStatus: event.target.value as TripStatus })}>
          {TRIP_STATUS_OPTIONS.map(status => (
            <option key={status} value={status}>{getTripStatusLabel(status)}</option>
          ))}
        </select>
      </div>
      <div className="editor-field-grid">
        <div className="form-group">
          <label htmlFor="edit-trip-budget-currency">Budget Currency</label>
          <input
            id="edit-trip-budget-currency"
            className="form-input"
            maxLength={3}
            value={draft.tripBudgetCurrency}
            onChange={event => update({ tripBudgetCurrency: normalizeCurrencyCode(event.target.value) })}
          />
        </div>
        <div className="form-group">
          <label htmlFor="edit-trip-budget-total">Trip Budget</label>
          <input
            id="edit-trip-budget-total"
            className="form-input"
            inputMode="decimal"
            placeholder="2500"
            value={draft.tripBudgetTotal}
            onChange={event => update({ tripBudgetTotal: event.target.value })}
          />
        </div>
      </div>
    </EditorDialog>
  );
}
