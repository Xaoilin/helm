import { formatTripRange } from '../../services/tripDisplay';
import type { Trip, TripChecklistKind } from '../../types/domain';
import TripStatusPill from './TripStatusPill';
import './TripDetailHeader.css';

export type TripsDetailTab = 'overview' | 'timeline' | 'bookings' | 'budget';
export type TripsTab = TripsDetailTab | TripChecklistKind | 'flats';

const TABS: Array<{ value: TripsTab; label: string }> = [
  { value: 'overview', label: 'Overview' },
  { value: 'timeline', label: 'Timeline' },
  { value: 'bookings', label: 'Bookings' },
  { value: 'budget', label: 'Budget' },
  { value: 'todo', label: 'To-do' },
  { value: 'packing', label: 'Packing' },
  { value: 'flats', label: 'Flats' },
];

/** The selected trip's title, dates, summary, actions and planner navigation. */
export default function TripDetailHeader({
  trip,
  activeTab,
  onTabChange,
  onEdit,
  onDelete,
}: {
  trip: Trip;
  activeTab: TripsTab;
  onTabChange: (tab: TripsTab) => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="card" style={{ padding: 20, marginBottom: 0, display: 'grid', gap: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <div style={{ display: 'grid', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <h2 style={{ margin: 0 }}>{trip.name}</h2>
            <TripStatusPill status={trip.status} />
          </div>
          <div style={{ fontSize: 12, color: '#8b8fa3' }}>
            {formatTripRange(trip.startDate, trip.endDate)}
          </div>
          {trip.summary && <div style={{ color: '#9ea4c5', maxWidth: 760, overflowWrap: 'anywhere' }}>{trip.summary}</div>}
        </div>
        <div className="actions-row" style={{ margin: 0, flexWrap: 'wrap' }}>
          <button className="btn btn-secondary btn-sm" onClick={onEdit}>Edit Trip</button>
          <button className="btn btn-danger btn-sm" onClick={onDelete}>Delete</button>
        </div>
      </div>

      <nav className="tabs trip-sections" aria-label="Trip sections">
        {TABS.map(tab => (
          <button key={tab.value} className={`tab ${activeTab === tab.value ? 'active' : ''}`} aria-pressed={activeTab === tab.value} onClick={() => onTabChange(tab.value)}>{tab.label}</button>
        ))}
      </nav>
    </div>
  );
}
