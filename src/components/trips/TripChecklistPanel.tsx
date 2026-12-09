import { useId, useRef, useState } from 'react';
import { newWriteKey } from '../../services/backend/idempotencyKeys';
import {
  appendTripChecklistItem, deleteTripChecklistItem, setTripChecklistItemCompleted, updateTripChecklistItem,
  type TripChecklistFields,
} from '../../services/backend/lifeServiceApi';
import { formatDate } from '../../services/tripDisplay';
import type { TripChecklistItem, TripChecklistKind } from '../../types/domain';
import { ServiceStatusBanner } from '../common/ServiceStatusBanner';
import TripChecklistDescription from './TripChecklistDescription';
import TripChecklistEditor from './TripChecklistEditor';
import TripChecklistSteps, { type TripChecklistStepActions } from './TripChecklistSteps';
import { checklistGroupLabels, checklistGroups, checklistItemLabels, checklistLabels, isChecklistSourceUrl } from './tripChecklistLabels';
import { useTripChecklist } from './useTripChecklist';
import './TripChecklistPanel.css';

interface TripChecklistRowProps {
  tripId: string;
  item: TripChecklistItem;
  checklist: TripChecklistStepActions;
  onToggle: (item: TripChecklistItem, completed: boolean) => void;
  onEdit: (item: TripChecklistItem) => void;
  onRemove: (item: TripChecklistItem) => void;
}

function TripChecklistRow({ tripId, item, checklist, onToggle, onEdit, onRemove }: TripChecklistRowProps) {
  const checkboxId = useId();
  const disabled = !checklist.canWrite;
  return (
    <li className="trip-checklist-row">
      <input id={checkboxId} type="checkbox" checked={item.completed} disabled={disabled}
        onChange={event => onToggle(item, event.target.checked)} />
      <div className="trip-checklist-row-details">
        <label htmlFor={checkboxId} className="trip-checklist-item-title">{item.title}</label>
        {(item.dueDate || item.sourceUrl) && (
          <div className="trip-checklist-item-meta trip-checklist-muted">
            {item.dueDate && <time dateTime={item.dueDate}>Due {formatDate(item.dueDate)}</time>}
            {item.sourceUrl && isChecklistSourceUrl(item.sourceUrl) && (
              <a href={item.sourceUrl} aria-label={`Source for ${item.title}`} target="_blank" rel="noopener noreferrer">Source</a>
            )}
          </div>
        )}
      </div>
      <div className="trip-checklist-row-actions">
        <button type="button" className="btn btn-secondary btn-sm" aria-disabled={disabled}
          onClick={() => { if (!disabled) onEdit(item); }} aria-label={`Edit ${item.title}`} data-edit-item={item.id}>Edit</button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => onRemove(item)} disabled={disabled}
          aria-label={`Remove ${item.title}`}>Remove</button>
      </div>
      <TripChecklistDescription title={item.title} notes={item.notes}>
        <TripChecklistSteps tripId={tripId} item={item} checklist={checklist} />
      </TripChecklistDescription>
    </li>
  );
}

interface ChecklistEditorTarget {
  id: string;
  kind: TripChecklistKind;
  item?: TripChecklistItem;
}

export default function TripChecklistPanel({ tripId, kind }: { tripId: string; kind: TripChecklistKind }) {
  const headingId = useId();
  const panelRef = useRef<HTMLElement>(null);
  const [editor, setEditor] = useState<ChecklistEditorTarget | null>(null);
  const checklist = useTripChecklist(tripId);
  const activeItems = checklist.items?.filter(item => item.kind === kind) ?? [];
  const completedCount = activeItems.filter(item => item.completed).length;
  const canWrite = checklist.canWrite;
  const groups = checklistGroups[kind].map(group => ({ group, items: activeItems.filter(item => item.group === group) }));

  function remove(item: TripChecklistItem): void {
    if (window.confirm(`Remove “${item.title}” from ${checklistLabels[item.kind]}?`)) {
      void checklist.save(() => deleteTripChecklistItem(tripId, item.id));
    }
  }

  function openEditor(item?: TripChecklistItem): void {
    checklist.clearWriteError();
    setEditor({ id: item?.id ?? newWriteKey(), kind, item });
  }

  async function save(fields: TripChecklistFields, idempotencyKey: string): Promise<void> {
    if (!editor) return;
    const { item, id, kind } = editor;
    const confirmed = await checklist.save(() => item
      ? updateTripChecklistItem(tripId, id, fields, idempotencyKey)
      : appendTripChecklistItem(tripId, { ...fields, id, kind }, idempotencyKey));
    if (confirmed) setEditor(null);
  }

  function restoreEditorFocus(): void {
    if (!editor) return;
    const panel = panelRef.current;
    const action = panel?.querySelector<HTMLButtonElement>(`[data-edit-item="${CSS.escape(editor.id)}"]`);
    (action ?? panel)?.focus();
  }

  return (
    <section className="trip-checklist" ref={panelRef} tabIndex={-1} aria-labelledby={headingId} aria-busy={checklist.loading || checklist.saving}>
      <div className="card trip-checklist-header">
        <div>
          <h3 id={headingId}>{checklistLabels[kind]}</h3>
          {activeItems.length > 0 && <p className="trip-checklist-muted">{completedCount} of {activeItems.length} checked</p>}
        </div>
        <button type="button" className="btn btn-primary" disabled={!canWrite} onClick={() => openEditor()}>Add {checklistItemLabels[kind]}</button>
      </div>

      <ServiceStatusBanner label="Checklist could not be loaded" error={checklist.loadError} onRetry={() => { void checklist.refresh(); }} />
      {!editor && checklist.writeError &&
        <p className="info-box warning" role="alert">Checklist change could not be saved. {checklist.writeError}</p>}
      {!checklist.items && checklist.loading && <p className="trip-checklist-muted" role="status">Loading checklist…</p>}
      {checklist.items && activeItems.length === 0 && <p className="card trip-checklist-empty">No {kind === 'todo' ? 'tasks' : 'packing items'} yet.</p>}

      {groups.map(({ group, items }) => items.length > 0 && (
        <section className="card trip-checklist-group" key={group} aria-labelledby={`${headingId}-${group}`}>
          <h4 id={`${headingId}-${group}`}>{checklistGroupLabels[group]}</h4>
          <ul>
            {items.map(item => (
              <TripChecklistRow key={item.id} tripId={tripId} item={item} checklist={checklist} onEdit={openEditor} onRemove={remove}
                onToggle={(entry, completed) => { void checklist.save(() => setTripChecklistItemCompleted(tripId, entry.id, completed)); }} />
            ))}
          </ul>
        </section>
      ))}

      {editor && <TripChecklistEditor
        kind={editor.kind} item={editor.item} saving={checklist.saving} canWrite={canWrite} error={checklist.writeError}
        onClose={() => { checklist.clearWriteError(); setEditor(null); }} onSave={save} restoreFocusFallback={restoreEditorFocus}
      />}
    </section>
  );
}
