import { z } from 'zod';
import { TRIP_FLAT_STATUSES, TRIP_RENT_PERIODS } from '../../types/domain';

const date = z.iso.date().nullable();
export const tripFlatsSchema = z.object({ items: z.array(z.object({
  id: z.string(), title: z.string(), location: z.string(), listingUrl: z.string().nullable(),
  askingRent: z.number().nonnegative().nullable(), currency: z.string().regex(/^[A-Z]{3}$/u),
  rentPeriod: z.enum(TRIP_RENT_PERIODS), status: z.enum(TRIP_FLAT_STATUSES), notes: z.string(),
  nextAction: z.string(), actionDate: date, actionUrl: z.string().nullable(), viewingDate: date, applicationDate: date,
})) });
