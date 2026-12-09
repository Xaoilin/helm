import { useId, useRef, useState, type FormEvent } from 'react';
import { newWriteKey } from '../../services/backend/idempotencyKeys';
import { appendTripChecklistStep, deleteTripChecklistStep, updateTripChecklistStep } from '../../services/backend/lifeServiceApi';
import type { TripChecklistItem, TripChecklistStep } from '../../types/domain';
import EditorDialog from '../ui/EditorDialog';
import type { useTripChecklist } from './useTripChecklist';

const STEP_LIMIT = 50;
const STEP_TITLE_LIMIT = 300;

export type TripChecklistStepActions = Pick<ReturnType<typeof useTripChecklist>,
  'canWrite' | 'saving' | 'writeError' | 'save' | 'clearWriteError'>;

interface StepEditorProps {
  initialTitle?: string;
  checklist: TripChecklistStepActions;
  onClose: () => void;
  onSave: (title: string, idempotencyKey: string) => Promise<void>;
}

function StepEditor({ initialTitle, checklist, onClose, onSave }: StepEditorProps) {
  const formId = useId();
  const [title, setTitle] = useState(initialTitle ?? '');
  const submission = useRef<{ title: string; key: string } | null>(null);
  const isEdit = initialTitle !== undefined;
  const dirty = title !== (initialTitle ?? '');
  const canSubmit = checklist.canWrite && dirty && Boolean(title.trim());

  async function submit(event: FormEvent): Promise<void> {
    event.preventDefault();
    if (!canSubmit) return;
    const trimmed = title.trim();
    if (submission.current?.title !== trimmed) submission.current = { title: trimmed, key: newWriteKey() };
    await onSave(trimmed, submission.current.key);
  }

  return (
    <EditorDialog
      title={isEdit ? 'Edit step' : 'Add step'}
      initialFocus=".trip-checklist-step-title-input"
      onClose={onClose}
      dirty={dirty}
      busy={checklist.saving}
      actions={requestClose => (
        <>
          <button type="button" className="btn btn-secondary" disabled={checklist.saving} onClick={requestClose}>Cancel</button>
          <button type="submit" className="btn btn-primary" form={formId} disabled={!canSubmit}>
            {checklist.saving ? 'Saving…' : isEdit ? 'Save changes' : 'Add step'}
          </button>
        </>
      )}
    >
      <form id={formId} onSubmit={event => { void submit(event); }}>
        {checklist.writeError && <p className="info-box warning" role="alert">{checklist.writeError}</p>}
        <div className="form-group">
          <label htmlFor={`${formId}-title`}>Step title</label>
          <input id={`${formId}-title`} className="form-input trip-checklist-step-title-input" maxLength={STEP_TITLE_LIMIT}
            required value={title} onChange={event => setTitle(event.target.value)} />
        </div>
      </form>
    </EditorDialog>
  );
}

interface StepRowProps {
  step: TripChecklistStep;
  disabled: boolean;
  onEdit: (step: TripChecklistStep) => void;
  onToggle: (step: TripChecklistStep, completed: boolean) => void;
  onRemove: (step: TripChecklistStep) => void;
}

function StepRow({ step, disabled, onEdit, onToggle, onRemove }: StepRowProps) {
  const checkboxId = useId();
  return (
    <li className="trip-checklist-step">
      <input id={checkboxId} type="checkbox" checked={step.completed} disabled={disabled}
        onChange={event => onToggle(step, event.target.checked)} />
      <label htmlFor={checkboxId}>{step.title}</label>
      <div className="trip-checklist-row-actions trip-checklist-step-actions">
        <button type="button" className="btn btn-secondary btn-sm" aria-disabled={disabled}
          aria-label={`Edit step ${step.title}`} onClick={() => { if (!disabled) onEdit(step); }}>Edit</button>
        <button type="button" className="btn btn-secondary btn-sm" disabled={disabled}
          aria-label={`Remove step ${step.title}`} onClick={() => onRemove(step)}>Remove</button>
      </div>
    </li>
  );
}

interface StepEditorTarget {
  id: string;
  step?: TripChecklistStep;
}

export default function TripChecklistSteps({ tripId, item, checklist }: {
  tripId: string;
  item: TripChecklistItem;
  checklist: TripChecklistStepActions;
}) {
  const [editor, setEditor] = useState<StepEditorTarget | null>(null);
  const steps = item.steps ?? [];
  const completed = steps.filter(step => step.completed).length;
  const canAdd = checklist.canWrite && steps.length < STEP_LIMIT;

  function openEditor(step?: TripChecklistStep): void {
    checklist.clearWriteError();
    setEditor({ id: step?.id ?? newWriteKey(), step });
  }

  function closeEditor(): void {
    checklist.clearWriteError();
    setEditor(null);
  }

  async function saveStep(title: string, idempotencyKey: string): Promise<void> {
    if (!editor) return;
    const { id, step } = editor;
    const confirmed = await checklist.save(() => step
      ? updateTripChecklistStep(tripId, item.id, id, { title }, idempotencyKey)
      : appendTripChecklistStep(tripId, item.id, { id, title }, idempotencyKey));
    if (confirmed) setEditor(null);
  }

  function toggleStep(step: TripChecklistStep, completed: boolean): void {
    void checklist.save(() => updateTripChecklistStep(tripId, item.id, step.id, { completed }));
  }

  function removeStep(step: TripChecklistStep): void {
    if (window.confirm(`Remove “${step.title}” from this item's steps?`)) {
      void checklist.save(() => deleteTripChecklistStep(tripId, item.id, step.id));
    }
  }

  return (
    <section className="trip-checklist-steps" aria-label={`Steps for ${item.title}`}>
      <div className="trip-checklist-steps-header">
        <div>
          <h5>Steps</h5>
          {steps.length > 0 && <p className="trip-checklist-muted">{completed} of {steps.length} checked</p>}
        </div>
        <button type="button" className="btn btn-secondary btn-sm" aria-disabled={!canAdd}
          onClick={() => { if (canAdd) openEditor(); }}>Add step</button>
      </div>
      {steps.length >= STEP_LIMIT && <p className="trip-checklist-muted">This item has reached the 50-step limit.</p>}
      {steps.length > 0 && (
        <ul className="trip-checklist-steps-list">
          {steps.map(step => <StepRow key={step.id} step={step} disabled={!checklist.canWrite}
            onEdit={openEditor} onToggle={toggleStep} onRemove={removeStep} />)}
        </ul>
      )}
      {editor && <StepEditor initialTitle={editor.step?.title} checklist={checklist} onClose={closeEditor} onSave={saveStep} />}
    </section>
  );
}
