import { useId, useRef, useState, type FormEvent } from 'react';
import { newWriteKey } from '../../services/backend/idempotencyKeys';
import { TRIP_FLAT_STATUSES, TRIP_RENT_PERIODS, type TripFlat } from '../../types/domain';
import EditorDialog from '../ui/EditorDialog';
import { isChecklistSourceUrl as isPublicLink } from './tripChecklistLabels';
import { flatStatusLabels } from './tripFlatLabels';

const emptyFlat: Omit<TripFlat, 'id'> = {
  title: '', location: '', listingUrl: null, askingRent: null, currency: 'AED', rentPeriod: 'year',
  notes: '', status: 'saved', nextAction: '', actionDate: null, actionUrl: null, viewingDate: null, applicationDate: null,
};

type FlatChanges = Partial<Omit<TripFlat, 'id'>>;

export default function TripFlatEditor({ flat, canWrite, saving, error, onSave, onClose }: {
  flat?: TripFlat;
  canWrite: boolean;
  saving: boolean;
  error: string | null;
  onClose: () => void;
  onSave: (id: string, values: FlatChanges, key: string) => Promise<void>;
}) {
  const initial = flat ?? emptyFlat;
  const formId = useId();
  const [flatId] = useState(() => flat?.id ?? newWriteKey());
  const [dirty, setDirty] = useState(false);
  const [validationError, setValidationError] = useState('');
  const attempt = useRef<{ payload: string; key: string } | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!canWrite) return;
    const data = new FormData(event.currentTarget);
    const value = (name: keyof TripFlat) => String(data.get(name) ?? '').trim();
    const values: Omit<TripFlat, 'id'> = {
      title: value('title'), location: value('location'), listingUrl: value('listingUrl') || null,
      askingRent: value('askingRent') ? Number(value('askingRent')) : null,
      currency: value('currency').toUpperCase(), rentPeriod: value('rentPeriod') as TripFlat['rentPeriod'],
      notes: value('notes'), status: value('status') as TripFlat['status'], nextAction: value('nextAction'),
      actionDate: value('actionDate') || null, actionUrl: value('actionUrl') || null,
      viewingDate: value('viewingDate') || null, applicationDate: value('applicationDate') || null,
    };
    if (!values.title) { setValidationError('Give this flat a name.'); return; }
    if ([values.listingUrl, values.actionUrl].some(url => url && !isPublicLink(url))) {
      setValidationError('Use complete HTTP or HTTPS links without credentials.'); return;
    }
    const changes: FlatChanges = flat
      ? Object.fromEntries(Object.entries(values).filter(([field, next]) => flat[field as keyof TripFlat] !== next))
      : values;
    if (!Object.keys(changes).length) { onClose(); return; }
    const payload = JSON.stringify(changes);
    if (attempt.current?.payload !== payload) attempt.current = { payload, key: newWriteKey() };
    setValidationError('');
    await onSave(flatId, changes, attempt.current.key);
  }

  return (
    <EditorDialog title={flat ? 'Edit flat' : 'Add flat'} dirty={dirty} busy={saving} onClose={onClose}
      initialFocus="input[name=title]" actions={requestClose => <>
        <button className="btn btn-secondary" type="button" disabled={saving} onClick={requestClose}>Cancel</button>
        <button className="btn btn-primary" type="submit" form={formId} disabled={!canWrite}>{saving ? 'Saving…' : 'Save flat'}</button>
      </>}>
      <form id={formId} onChange={() => { setDirty(true); setValidationError(''); }} onSubmit={event => { void submit(event); }}>
        {(validationError || error) && <p className="info-box warning" role="alert">{validationError || error}</p>}
        <div className="form-group"><label htmlFor={formId + '-title'}>Flat name</label>
          <input className="form-input" id={formId + '-title'} name="title" defaultValue={initial.title} maxLength={200} required /></div>
        <div className="form-group"><label htmlFor={formId + '-location'}>Location</label>
          <input className="form-input" id={formId + '-location'} name="location" defaultValue={initial.location} maxLength={200} /></div>
        <div className="form-group"><label htmlFor={formId + '-listing'}>Listing link</label>
          <input className="form-input" id={formId + '-listing'} name="listingUrl" type="url" defaultValue={initial.listingUrl ?? ''} maxLength={2048} /></div>
        <div className="editor-field-grid trip-flat-rent-fields">
          <div className="form-group"><label htmlFor={formId + '-rent'}>Asking rent</label>
            <input className="form-input" id={formId + '-rent'} name="askingRent" type="number" min="0" max="9999999999.99" step="0.01" defaultValue={initial.askingRent ?? ''} /></div>
          <div className="form-group"><label htmlFor={formId + '-currency'}>Currency</label>
            <input className="form-input" id={formId + '-currency'} name="currency" defaultValue={initial.currency} pattern="[A-Za-z]{3}" maxLength={3} required /></div>
          <div className="form-group"><label htmlFor={formId + '-period'}>Rent per</label>
            <select className="form-select" id={formId + '-period'} name="rentPeriod" defaultValue={initial.rentPeriod}>
              {TRIP_RENT_PERIODS.map(period => <option key={period} value={period}>{period}</option>)}</select></div>
        </div>
        <div className="form-group"><label htmlFor={formId + '-notes'}>Notes</label>
          <textarea className="form-input" id={formId + '-notes'} name="notes" rows={2} maxLength={4000} defaultValue={initial.notes} /></div>
        <div className="form-group"><label htmlFor={formId + '-status'}>Status</label>
          <select className="form-select" id={formId + '-status'} name="status" defaultValue={initial.status}>
            {TRIP_FLAT_STATUSES.map(status => <option key={status} value={status}>{flatStatusLabels[status]}</option>)}</select></div>
        <div className="form-group"><label htmlFor={formId + '-next'}>Next action</label>
          <input className="form-input" id={formId + '-next'} name="nextAction" defaultValue={initial.nextAction} maxLength={400} /></div>
        <div className="form-group"><label htmlFor={formId + '-actionLink'}>Next action link</label>
          <input className="form-input" id={formId + '-actionLink'} name="actionUrl" type="url" defaultValue={initial.actionUrl ?? ''} maxLength={2048} /></div>
        <div className="editor-field-grid">
          {([['actionDate', 'Next action date'], ['viewingDate', 'Viewing date'], ['applicationDate', 'Application date']] as const)
            .map(([name, label]) => <div className="form-group" key={name}><label htmlFor={formId + name}>{label}</label>
              <input className="form-input" id={formId + name} name={name} type="date" defaultValue={initial[name] ?? ''} /></div>)}
        </div>
      </form>
    </EditorDialog>
  );
}
