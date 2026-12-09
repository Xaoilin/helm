import { TRIP_PACKING_GROUPS, TRIP_TODO_GROUPS, type TripChecklistGroup, type TripChecklistKind } from '../../types/domain';

export const checklistLabels: Record<TripChecklistKind, string> = { todo: 'To-do', packing: 'Packing' };
export const checklistItemLabels: Record<TripChecklistKind, string> = { todo: 'task', packing: 'item' };
export const checklistGroups: Record<TripChecklistKind, readonly TripChecklistGroup[]> = {
  todo: TRIP_TODO_GROUPS,
  packing: TRIP_PACKING_GROUPS,
};
export const checklistGroupLabels: Record<TripChecklistGroup, string> = {
  before_departure: 'Before departure',
  arrival: 'On arrival',
  after_arrival: 'After arrival',
  day_one: 'Day one',
  documents: 'Documents',
  technology: 'Technology',
  clothing: 'Clothing',
  toiletries: 'Toiletries',
  gifts: 'Gifts',
  travel_essentials: 'Travel essentials',
};

export function isChecklistSourceUrl(value: string): boolean {
  if (!/^https?:\/\//iu.test(value)) return false;
  try {
    const url = new URL(value);
    return (url.protocol === 'https:' || url.protocol === 'http:') && Boolean(url.hostname) && !url.username && !url.password;
  } catch {
    return false;
  }
}
