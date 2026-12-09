import { useId, useRef, useState, type FormEvent } from 'react';
import { newWriteKey } from '../../services/backend/idempotencyKeys';
import type { TripChecklistFields } from '../../services/backend/lifeServiceApi';
import type { TripChecklistGroup, TripChecklistItem, TripChecklistKind } from '../../types/domain';
import EditorDialog from '../ui/EditorDialog';
import { checklistGroupLabels, checklistGroups, checklistItemLabels, isChecklistSourceUrl } from './tripChecklistLabels';

interface TripChecklistEditorProps {
  kind: TripChecklistKind;
  item?: TripChecklistItem;
  saving: boolean;
  canWrite: boolean;
  error: string | null;
  onClose: () => void;
  onSave: (fields: TripChecklistFields, idempotencyKey: string) => Promise<void>;
  restoreFocusFallback?: () => void;
}

export default function TripChecklistEditor({ kind, item, saving, canWrite, error, onClose, onSave,
  restoreFocusFallback }: TripChecklistEditorProps) {
  const formId = useId();
  const initialGroup = item?.group ?? checklistGroups[kind][0];
  const [title, setTitle] = useState(item?.title ?? '');
  const [group, setGroup] = useState<TripChecklistGroup>(initialGroup);
  const [notes, setNotes] = useState(item?.notes ?? '');
  const [dueDate, setDueDate] = useState(item?.dueDate ?? '');
  const [sourceUrl, setSourceUrl] = useState(item?.sourceUrl ?? '');
  const lastSubmission = useRef<{ payload: string; key: string } | null>(null);
  const invalidSource = Boolean(sourceUrl.trim()) && !isChecklistSourceUrl(sourceUrl.trim());
  const editorTitle = `${item ? 'Edit' : 'Add'} ${checklistItemLabels[kind]}`;
  const dirty = title !== (item?.title ?? '') || group !== initialGroup
    || notes !== (item?.notes ?? '') || dueDate !== (item?.dueDate ?? '') || sourceUrl !== (item?.sourceUrl ?? '');
  const canSubmit = canWrite && Boolean(title.trim()) && !invalidSource && dirty;

  async function submit(event: FormEvent): Promise<void> {
    event.preventDefault();
    if (!canSubmit) return;
    const fields: TripChecklistFields = {
      group, title: title.trim(), notes: notes.trim(),
      dueDate: dueDate || undefined, sourceUrl: sourceUrl.trim() || undefined,
    };
    const payload = JSON.stringify(fields);
    if (lastSubmission.current?.payload !== payload) lastSubmission.current = { payload, key: newWriteKey() };
    await onSave(fields, lastSubmission.current.key);
  }

  return (
    <EditorDialog
      title={editorTitle}
      onClose={onClose}
      initialFocus=".trip-checklist-title-input"
      restoreFocusFallback={restoreFocusFallback}
      dirty={dirty}
      busy={saving}
      actions={requestClose => (
        <>
          <button type="button" className="btn btn-secondary" disabled={saving} onClick={requestClose}>Cancel</button>
          <button type="submit" className="btn btn-primary" form={formId} disabled={!canSubmit}>
            {saving ? 'Saving…' : item ? 'Save changes' : editorTitle}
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
          {(kind === 'todo' || item) && (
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
