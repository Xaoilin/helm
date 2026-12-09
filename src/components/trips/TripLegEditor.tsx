import EditorDialog from '../ui/EditorDialog';
import { useState } from 'react';
import { buildLegFormDraft, isLegFormComplete, type LegFormDraft } from '../../services/tripModel';
import { useTripWorkflows } from '../../store/workflows/useTripWorkflows';
import type { Trip, TripLeg } from '../../types/domain';

/** Add or edit one destination leg; saving refits the trip's dates to its route. */
export default function TripLegEditor({ trip, orderedLegs, leg, onClose }: {
  trip: Trip;
  orderedLegs: TripLeg[];
  leg?: TripLeg;
  onClose: () => void;
}) {
  const { saveLeg } = useTripWorkflows();
  const [form, setForm] = useState<LegFormDraft>(() => buildLegFormDraft(leg));
  const update = (updates: Partial<LegFormDraft>) => setForm(prev => ({ ...prev, ...updates }));
  const complete = isLegFormComplete(form);

  function save(): void {
    if (!complete) return;
    saveLeg({ tripId: trip.id, orderedLegs, editingLegId: leg?.id || null, form });
    onClose();
  }

  return (
    <EditorDialog
      title={leg ? 'Edit Destination' : 'Add Destination'}
      label={leg ? 'Edit destination' : 'Add destination'}
      onClose={onClose}
      initialFocus="#leg-country"
      actions={() => (
        <>
          <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={save} disabled={!complete}>Save Destination</button>
        </>
      )}
    >
      <div className="editor-field-grid">
        <div className="form-group">
          <label htmlFor="leg-country">Country</label>
          <input id="leg-country" className="form-input" value={form.country} onChange={event => update({ country: event.target.value })} />
        </div>
        <div className="form-group">
          <label htmlFor="leg-city">City</label>
          <input id="leg-city" className="form-input" value={form.city} onChange={event => update({ city: event.target.value })} />
        </div>
      </div>
      <div className="editor-field-grid">
        <div className="form-group">
          <label htmlFor="leg-start">Arrival date</label>
          <input id="leg-start" className="form-input" type="date" value={form.startDate} onChange={event => update({ startDate: event.target.value })} />
        </div>
        <div className="form-group">
          <label htmlFor="leg-end">Departure date</label>
          <input id="leg-end" className="form-input" type="date" value={form.endDate} onChange={event => update({ endDate: event.target.value })} />
        </div>
      </div>
    </EditorDialog>
  );
}
