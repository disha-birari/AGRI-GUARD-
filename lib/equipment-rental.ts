/**
 * Module J — Equipment Rental (Krishi-Share) Helpers.
 */

export type EquipmentCategory = "tractor" | "rotavator" | "harvester" | "sprayer" | "drone" | "other";
export type RentalRateType = "hourly" | "daily" | "per_acre";
export type RentalStatus = "requested" | "accepted" | "confirmed" | "dispatched" | "returned" | "disputed" | "cancelled";

export interface EquipmentItem {
  id: string;
  ownerId: string;
  ownerName: string;
  ownerVerified: boolean;
  name: string;
  category: EquipmentCategory;
  rateType: RentalRateType;
  rateINR: number;
  locationLabel: string;
  serviceRadiusKm: number;
  active: boolean;
}

export interface RentalBooking {
  id: string;
  equipmentId: string;
  renterId: string;
  ownerId: string;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  units: number;
  totalINR: number;
  paymentStatus: "pending" | "webhook_verified_paid" | "refunded";
  status: RentalStatus;
  damageNotes?: string;
  createdAt: string;
}

export interface RentalReview {
  id: string;
  bookingId: string;
  reviewerId: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export function hasDateOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  const s1 = new Date(aStart).getTime();
  const e1 = new Date(aEnd).getTime();
  const s2 = new Date(bStart).getTime();
  const e2 = new Date(bEnd).getTime();
  if (![s1, e1, s2, e2].every(Number.isFinite)) return false;
  return s1 <= e2 && s2 <= e1;
}

export function calculateRentalTotal(rateINR: number, units: number): number {
  if (!Number.isFinite(rateINR) || rateINR <= 0) throw new Error("rateINR must be > 0");
  if (!Number.isFinite(units) || units <= 0) throw new Error("units must be > 0");
  return Math.round(rateINR * units);
}

export function isWithinServiceRadius(distanceKm: number, serviceRadiusKm: number): boolean {
  return distanceKm >= 0 && distanceKm <= serviceRadiusKm;
}
