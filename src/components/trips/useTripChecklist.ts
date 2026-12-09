import { getTripChecklist } from '../../services/backend/lifeServiceApi';
import { useTripItems } from './useTripItems';

export function useTripChecklist(tripId: string) {
  return useTripItems(tripId, getTripChecklist);
}
