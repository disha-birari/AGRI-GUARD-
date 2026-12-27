/**
 * Module L — Logistics & Delivery Helpers.
 */

export type VehicleType = "mini_truck" | "tempo" | "pickup_van" | "lcv" | "reefer" | "trailer";
export type ShipmentStatus =
  | "requested"
  | "quoted"
  | "assigned"
  | "picked_up"
  | "in_transit"
  | "delivered"
  | "delayed"
  | "damaged"
  | "discrepancy";

const RATE_PER_KM_BY_VEHICLE: Record<VehicleType, number> = {
  pickup_van: 16,
  tempo: 18,
  mini_truck: 22,
  lcv: 28,
  reefer: 42,
  trailer: 52,
};

export function estimateTransportCost(
  distanceKm: number,
  vehicleType: VehicleType,
  loadingFlatINR = 350
): number {
  const rate = RATE_PER_KM_BY_VEHICLE[vehicleType] || 22;
  const km = Math.max(1, distanceKm);
  return Math.round(km * rate + Math.max(0, loadingFlatINR));
}

export function computeWeightDiscrepancy(
  pickupWeightKg: number,
  deliveryWeightKg: number,
  tolerancePct = 2.0
): { diffKg: number; lossPct: number; hasDiscrepancy: boolean } {
  const pickup = Math.max(1, pickupWeightKg);
  const diffKg = Number((pickupWeightKg - deliveryWeightKg).toFixed(2));
  const lossPct = Number(((diffKg / pickup) * 100).toFixed(2));
  return {
    diffKg,
    lossPct,
    hasDiscrepancy: Math.abs(lossPct) > tolerancePct,
  };
}
