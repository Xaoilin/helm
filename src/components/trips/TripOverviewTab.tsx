import { formatTripRange, getBookingDisplayTitle, getBookingRouteLabel, getBookingTimelineLabel } from '../../services/tripDisplay';
import type { BookingSeed } from '../../services/tripModel';
import type { TripBooking, TripLeg } from '../../types/domain';

export default function TripOverviewTab({
  legs,
  nextBooking,
  onShowFlats,
  seedFor,
}: {
  legs: TripLeg[];
  nextBooking: TripBooking | null;
  onShowFlats: () => void;
  seedFor: (booking: TripBooking) => BookingSeed;
}) {
  const nextSeed = nextBooking ? seedFor(nextBooking) : {};

  return (
    <div className="trip-detail-grid" style={{ alignItems: 'start' }}>
      <section className="card" aria-labelledby="trip-route-heading" style={{ padding: 18, marginBottom: 0, display: 'grid', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <h3 id="trip-route-heading" style={{ fontSize: 16, margin: 0 }}>Route</h3>
          <button className="btn btn-secondary btn-sm" onClick={onShowFlats}>Flats shortlist</button>
        </div>
        {legs.length > 0 ? (
          <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 8 }}>
            {legs.map(leg => (
              <li key={leg.id} style={{ padding: 12, borderRadius: 12, background: '#141926', border: '1px solid #23283c' }}>
                <div style={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{leg.city}, {leg.country}</div>
                <div style={{ fontSize: 13, color: '#9ea4c5', marginTop: 4 }}>{formatTripRange(leg.startDate, leg.endDate)}</div>
              </li>
            ))}
          </ol>
        ) : <p style={{ fontSize: 13, color: '#9ea4c5', margin: 0 }}>No destinations added yet.</p>}
      </section>

      <section className="card" aria-labelledby="trip-next-booking-heading" style={{ padding: 18, marginBottom: 0, display: 'grid', gap: 12 }}>
        <h3 id="trip-next-booking-heading" style={{ fontSize: 16, margin: 0 }}>Next Booking</h3>
        {nextBooking ? (
          <div style={{ padding: 12, borderRadius: 12, background: '#141926', border: '1px solid #23283c', overflowWrap: 'anywhere' }}>
            <div style={{ fontWeight: 600 }}>{getBookingDisplayTitle(nextBooking, nextSeed)}</div>
            {nextBooking.kind === 'transport' && (
              <div style={{ fontSize: 13, color: '#9ea4c5', marginTop: 4 }}>{getBookingRouteLabel(nextBooking, nextSeed)}</div>
            )}
            <div style={{ fontSize: 13, color: '#9ea4c5', marginTop: 4 }}>{getBookingTimelineLabel(nextBooking)}</div>
          </div>
        ) : <p style={{ fontSize: 13, color: '#9ea4c5', margin: 0 }}>No upcoming bookings.</p>}
      </section>
    </div>
  );
}
