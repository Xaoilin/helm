import { useId, useState } from 'react';
import {
  appendTripChecklistItem, deleteTripChecklistItem, setTripChecklistItemCompleted,
  type TripChecklistInput,
} from '../../services/backend/lifeServiceApi';
import { formatDate } from '../../services/tripDisplay';
import type { TripChecklistItem, TripChecklistKind } from '../../types/domain';
import { ServiceStatusBanner } from '../common/ServiceStatusBanner';
import TripChecklistDescription from './TripChecklistDescription';
import TripChecklistEditor from './TripChecklistEditor';
import { checklistGroupLabels, checklistGroups, checklistItemLabels, checklistLabels, isChecklistSourceUrl } from './tripChecklistLabels';
import { useTripChecklist } from './useTripChecklist';
import './TripChecklistPanel.css';

interface TripChecklistRowProps {
  item: TripChecklistItem;
  disabled: boolean;
  onToggle: (item: TripChecklistItem, completed: boolean) => void;
  onRemove: (item: TripChecklistItem) => void;
}

function TripChecklistRow({ item, disabled, onToggle, onRemove }: TripChecklistRowProps) {
  const checkboxId = useId();
  return (
    <li className="trip-checklist-row">
      <input id={checkboxId} type="checkbox" checked={item.completed} disabled={disabled}
        onChange={event => onToggle(item, event.target.checked)} />
      <div className="trip-checklist-row-details">
        <label htmlFor={checkboxId} className="trip-checklist-item-title">{item.title}</label>
        {item.kind === 'packing' && item.notes && <p className="trip-checklist-notes trip-checklist-muted">{item.notes}</p>}
        {(item.dueDate || item.sourceUrl) && (
          <div className="trip-checklist-item-meta trip-checklist-muted">
            {item.dueDate && <time dateTime={item.dueDate}>Due {formatDate(item.dueDate)}</time>}
            {item.sourceUrl && isChecklistSourceUrl(item.sourceUrl) && (
              <a href={item.sourceUrl} aria-label={`Source for ${item.title}`} target="_blank" rel="noopener noreferrer">Source</a>
            )}
          </div>
        )}
      </div>
      <button type="button" className="btn btn-secondary btn-sm" onClick={() => onRemove(item)} disabled={disabled}
        aria-label={`Remove ${item.title}`}>Remove</button>
      {item.kind === 'todo' && item.notes.trim() && <TripChecklistDescription title={item.title} notes={item.notes} />}
    </li>
  );
}

export default function TripChecklistPanel({ tripId, kind }: { tripId: string; kind: TripChecklistKind }) {
  const headingId = useId();
  const [addingKind, setAddingKind] = useState<TripChecklistKind | null>(null);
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

  async function add(item: TripChecklistInput, idempotencyKey: string): Promise<void> {
    const confirmed = await checklist.save(() => appendTripChecklistItem(tripId, item, idempotencyKey));
    if (confirmed) setAddingKind(null);
  }

  return (
    <section className="trip-checklist" aria-labelledby={headingId} aria-busy={checklist.loading || checklist.saving}>
      <div className="card trip-checklist-header">
        <div>
          <h3 id={headingId}>{checklistLabels[kind]}</h3>
          {activeItems.length > 0 && <p className="trip-checklist-muted">{completedCount} of {activeItems.length} checked</p>}
        </div>
        <button type="button" className="btn btn-primary" disabled={!canWrite} onClick={() => {
          checklist.clearWriteError();
          setAddingKind(kind);
        }}>Add {checklistItemLabels[kind]}</button>
      </div>

      <ServiceStatusBanner label="Checklist could not be loaded" error={checklist.loadError} onRetry={() => { void checklist.refresh(); }} />
      {!addingKind && checklist.writeError &&
        <p className="info-box warning" role="alert">Checklist change could not be saved. {checklist.writeError}</p>}
      {!checklist.items && checklist.loading && <p className="trip-checklist-muted" role="status">Loading checklist…</p>}
      {checklist.items && activeItems.length === 0 && <p className="card trip-checklist-empty">No {kind === 'todo' ? 'tasks' : 'packing items'} yet.</p>}

      {groups.map(({ group, items }) => items.length > 0 && (
        <section className="card trip-checklist-group" key={group} aria-labelledby={`${headingId}-${group}`}>
          <h4 id={`${headingId}-${group}`}>{checklistGroupLabels[group]}</h4>
          <ul>
            {items.map(item => (
              <TripChecklistRow key={item.id} item={item} disabled={!canWrite} onRemove={remove}
                onToggle={(entry, completed) => { void checklist.save(() => setTripChecklistItemCompleted(tripId, entry.id, completed)); }} />
            ))}
          </ul>
        </section>
      ))}

      {addingKind && <TripChecklistEditor
        kind={addingKind} saving={checklist.saving} canWrite={canWrite} error={checklist.writeError}
        onClose={() => { checklist.clearWriteError(); setAddingKind(null); }} onSave={add}
      />}
    </section>
  );
}
