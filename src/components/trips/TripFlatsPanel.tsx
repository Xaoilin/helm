import { useId, useState } from 'react';
import { addTripFlat, deleteTripFlat, getTripFlats, updateTripFlat } from '../../services/backend/tripFlatsApi';
import { formatDate } from '../../services/tripDisplay';
import type { TripFlat } from '../../types/domain';
import { ServiceStatusBanner } from '../common/ServiceStatusBanner';
import { isChecklistSourceUrl as isPublicLink } from './tripChecklistLabels';
import { flatStatusLabels } from './tripFlatLabels';
import TripFlatEditor from './TripFlatEditor';
import TripViewingChecklist from './TripViewingChecklist';
import { useTripItems } from './useTripItems';
import './TripFlatsPanel.css';

function FlatRow({ flat, disabled, onEdit, onRemove }: {
  flat: TripFlat; disabled: boolean; onEdit: () => void; onRemove: () => void;
}) {
  return (
    <li className="trip-flat-row">
      <div className="trip-flat-title">
        <h4>{flat.title}</h4><span className="trip-flat-status">{flatStatusLabels[flat.status]}</span>
      </div>
      <div className="trip-flat-facts">
        <strong>{flat.askingRent === null ? 'Rent unconfirmed' : `${flat.currency} ${flat.askingRent.toLocaleString('en-GB')} / ${flat.rentPeriod}`}</strong>
        {flat.location && <span>{flat.location}</span>}
        {flat.listingUrl && isPublicLink(flat.listingUrl) && <a href={flat.listingUrl} target="_blank" rel="noopener noreferrer">Open listing</a>}
      </div>
      {flat.notes && <p className="trip-flat-notes">{flat.notes}</p>}
      <div className="trip-flat-followup">
        <div className="trip-flat-next"><strong>Next action</strong> {flat.nextAction || 'Undecided'}
          {flat.actionDate && <time dateTime={flat.actionDate}>{formatDate(flat.actionDate)}</time>}
          {flat.actionUrl && isPublicLink(flat.actionUrl) && <a href={flat.actionUrl} target="_blank" rel="noopener noreferrer">Action link</a>}
        </div>
        {(flat.viewingDate || flat.applicationDate) && <div className="trip-flat-dates">
          {flat.viewingDate && <span>Viewing <time dateTime={flat.viewingDate}>{formatDate(flat.viewingDate)}</time></span>}
          {flat.applicationDate && <span>Application <time dateTime={flat.applicationDate}>{formatDate(flat.applicationDate)}</time></span>}
        </div>}
      </div>
      <div className="trip-flat-buttons">
        <button className="btn btn-secondary btn-sm" type="button" disabled={disabled} onClick={onEdit} aria-label={`Edit ${flat.title}`}>Edit</button>
        <button className="btn btn-secondary btn-sm" type="button" disabled={disabled} onClick={onRemove} aria-label={`Remove ${flat.title}`}>Remove</button>
      </div>
    </li>
  );
}

export default function TripFlatsPanel({ tripId }: { tripId: string }) {
  const heading = useId();
  const flats = useTripItems(tripId, getTripFlats);
  const [editor, setEditor] = useState<TripFlat | 'new' | null>(null);

  const count = flats.items?.length ?? 0;

  function edit(flat: TripFlat | 'new') { flats.clearWriteError(); setEditor(flat); }
  function remove(flat: TripFlat) {
    if (window.confirm(`Remove “${flat.title}” from this trip’s shortlist?`)) {
      void flats.save(() => deleteTripFlat(tripId, flat.id));
    }
  }
  async function save(id: string, fields: Partial<Omit<TripFlat, 'id'>>, key: string) {
    const saved = await flats.save(() => editor === 'new'
      ? addTripFlat(tripId, { id, ...fields }, key)
      : updateTripFlat(tripId, id, fields, key));
    if (saved) setEditor(null);
  }
  return (
    <section className="card trip-flats" aria-labelledby={heading} aria-busy={flats.loading || flats.saving}>
      <header className="trip-flats-header">
        <div><h3 id={heading}>Flats shortlist</h3>
          {count > 0 && <p>{count} {count === 1 ? 'flat' : 'flats'} saved</p>}</div>
        <button type="button" className="btn btn-primary" disabled={!flats.canWrite} onClick={() => edit('new')}>Add flat</button>
      </header>
      <TripViewingChecklist open={flats.items?.length === 0} />
      <ServiceStatusBanner label="Flats could not be loaded" error={flats.loadError} onRetry={() => { void flats.refresh(); }} />
      {!editor && flats.writeError && <p className="info-box warning" role="alert">{flats.writeError}</p>}
      {!flats.items && flats.loading && <p role="status" className="trip-flats-empty">Loading flats…</p>}
      {flats.items?.length === 0 && <p className="trip-flats-empty">No flats saved for this trip yet.</p>}
      {flats.items && flats.items.length > 0 && <ul className="trip-flats-list">{flats.items.map(flat =>
        <FlatRow flat={flat} key={flat.id} disabled={!flats.canWrite} onEdit={() => edit(flat)} onRemove={() => remove(flat)} />)}</ul>}
      {editor && flats.items && <TripFlatEditor flat={editor === 'new' ? undefined : editor} saving={flats.saving} canWrite={flats.canWrite}
        error={flats.writeError} onClose={() => { flats.clearWriteError(); setEditor(null); }} onSave={save} />}
    </section>
  );
}
