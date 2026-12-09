import { useId, useRef, useState, type FormEvent } from 'react';
import { newWriteKey } from '../../services/backend/idempotencyKeys';
import type { TripChecklistInput } from '../../services/backend/lifeServiceApi';
import type { TripChecklistGroup, TripChecklistKind } from '../../types/domain';
import EditorDialog from '../ui/EditorDialog';
import { checklistGroupLabels, checklistGroups, checklistItemLabels, isChecklistSourceUrl } from './tripChecklistLabels';

interface TripChecklistEditorProps {
  kind: TripChecklistKind;
  saving: boolean;
  canWrite: boolean;
  error: string | null;
  onClose: () => void;
  onSave: (item: TripChecklistInput, idempotencyKey: string) => Promise<void>;
}

export default function TripChecklistEditor({ kind, saving, canWrite, error, onClose, onSave }: TripChecklistEditorProps) {
  const formId = useId();
  const [itemId] = useState(newWriteKey);
  const [title, setTitle] = useState('');
  const [group, setGroup] = useState<TripChecklistGroup>(checklistGroups[kind][0]);
  const [notes, setNotes] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const lastSubmission = useRef<{ payload: string; key: string } | null>(null);
  const invalidSource = Boolean(sourceUrl.trim()) && !isChecklistSourceUrl(sourceUrl.trim());
  const action = `Add ${checklistItemLabels[kind]}`;
  const dirty = Boolean(title || notes || dueDate || sourceUrl || group !== checklistGroups[kind][0]);

  async function submit(event: FormEvent): Promise<void> {
    event.preventDefault();
    if (!canWrite || !title.trim() || invalidSource) return;
    const item: TripChecklistInput = {
      id: itemId, kind, group, title: title.trim(), notes: notes.trim(),
      dueDate: dueDate || undefined, sourceUrl: sourceUrl.trim() || undefined,
    };
    const payload = JSON.stringify(item);
    if (lastSubmission.current?.payload !== payload) lastSubmission.current = { payload, key: newWriteKey() };
    await onSave(item, lastSubmission.current.key);
  }

  return (
    <EditorDialog
      title={action}
      onClose={onClose}
      initialFocus=".trip-checklist-title-input"
      dirty={dirty}
      busy={saving}
      actions={requestClose => (
        <>
          <button type="button" className="btn btn-secondary" disabled={saving} onClick={requestClose}>Cancel</button>
          <button type="submit" className="btn btn-primary" form={formId} disabled={!canWrite || !title.trim() || invalidSource}>
            {saving ? 'Adding…' : action}
          </button>
        </>
      )}
    >
      <form id={formId} onSubmit={event => { void submit(event); }}>
        {error && <p className="info-box warning" role="alert">{error}</p>}
        <div className="form-group">
          <label htmlFor={`${formId}-title`}>Title</label>
          <input id={`${formId}-title`} className="form-input trip-checklist-title-input" value={title} maxLength={200}
            onChange={event => setTitle(event.target.value)} required />
        </div>
        <div className="editor-field-grid">
          <div className="form-group">
            <label htmlFor={`${formId}-group`}>{kind === 'todo' ? 'Phase' : 'Category'}</label>
            <select id={`${formId}-group`} className="form-select" value={group} onChange={event => setGroup(event.target.value as TripChecklistGroup)}>
              {checklistGroups[kind].map(value => <option value={value} key={value}>{checklistGroupLabels[value]}</option>)}
            </select>
          </div>
          {kind === 'todo' && (
            <div className="form-group">
              <label htmlFor={`${formId}-due`}>Due date (optional)</label>
              <input id={`${formId}-due`} className="form-input" type="date" value={dueDate} onChange={event => setDueDate(event.target.value)} />
            </div>
          )}
        </div>
        <div className="form-group">
          <label htmlFor={`${formId}-notes`}>Notes (optional)</label>
          <textarea id={`${formId}-notes`} className="form-input" rows={3} value={notes} maxLength={4000} onChange={event => setNotes(event.target.value)} />
        </div>
        <div className="form-group">
          <label htmlFor={`${formId}-source`}>Source link (optional)</label>
          <input id={`${formId}-source`} className="form-input" type="url" value={sourceUrl} maxLength={2048}
            aria-invalid={invalidSource || undefined} aria-describedby={invalidSource ? `${formId}-source-error` : undefined}
            onChange={event => setSourceUrl(event.target.value)} />
          {invalidSource && <p id={`${formId}-source-error`} className="trip-checklist-muted">Enter a complete HTTP or HTTPS link without credentials.</p>}
        </div>
      </form>
    </EditorDialog>
  );
}
