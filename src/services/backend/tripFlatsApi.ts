import { LIFE_BACKEND_URL } from '../../config';
import type { TripFlat } from '../../types/domain';
import { tripFlatsSchema } from './tripFlatsContract';
import { callService } from './serviceClient';

function path(tripId: string, flatId?: string): string {
  const list = '/api/life/v1/trips/' + encodeURIComponent(tripId) + '/flats';
  return flatId ? list + '/' + encodeURIComponent(flatId) : list;
}

export async function getTripFlats(tripId: string): Promise<TripFlat[]> {
  return (await callService(LIFE_BACKEND_URL, 'GET', path(tripId), tripFlatsSchema)).items;
}
export async function addTripFlat(tripId: string, item: Partial<TripFlat> & { id: string }, idempotencyKey: string) {
  return (await callService(LIFE_BACKEND_URL, 'POST', path(tripId), tripFlatsSchema, item, { idempotencyKey })).items;
}
export async function updateTripFlat(tripId: string, flatId: string, fields: Partial<Omit<TripFlat, 'id'>>, idempotencyKey: string) {
  return (await callService(LIFE_BACKEND_URL, 'PATCH', path(tripId, flatId), tripFlatsSchema, fields, { idempotencyKey })).items;
}
export async function deleteTripFlat(tripId: string, flatId: string) {
  const idempotencyKey = 'flat-remove:' + flatId;
  return (await callService(LIFE_BACKEND_URL, 'DELETE', path(tripId, flatId), tripFlatsSchema, undefined, { idempotencyKey })).items;
}
