import type { TripFlat } from '../../types/domain';

export const flatStatusLabels: Record<TripFlat['status'], string> = {
  saved: 'Saved', considering: 'Considering', contacted: 'Contacted',
  viewing_scheduled: 'Viewing arranged', viewed: 'Viewed',
  applying: 'Preparing application', applied: 'Applied', closed: 'Closed',
};
