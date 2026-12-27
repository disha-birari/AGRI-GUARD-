/**
 * Module C — Farmer-to-Buyer Marketplace (IndiaMART / AgriBazaar-style)
 * Shared domain types, filtering, masked phone privacy, multi-farmer RFQ
 * quotation comparison, and over-allocation / double-acceptance guards.
 */

export type DeliveryOption = "farm_gate_pickup" | "buyer_pickup" | "arranged_transport";
export type QualityGrade = "Grade A" | "Grade B" | "Grade C" | "Export Grade";
export type ListingStatus = "draft" | "active" | "paused" | "closed";

export interface ProduceListing {
  id: string;
  sellerId: string;
  sellerName: string;
  sellerPhone?: string;
  sellerVerified: boolean;
  crop: string;
  variety: string;
  quantity: number;
  unit: "kg" | "quintal" | "tonne";
  moq: number;
  harvestDate: string;
  pricingMode: "fixed" | "request_offers";
  expectedPricePerUnit?: number;
  qualityGrade: QualityGrade;
  moisturePct?: number;
  packaging: string;
  locationLabel: string;
  deliveryOptions: DeliveryOption[];
  images: string[];
  status: ListingStatus;
  createdAt: string;
}

export interface MultiFarmerRfq {
  id: string;
  buyerId: string;
  buyerName: string;
  crop: string;
  variety?: string;
  requiredQuantityKg: number;
  acceptedQuantityKg: number;
  qualitySpec: QualityGrade;
  deliveryDestination: string;
  deliveryDate: string;
  status: "open" | "partially_filled" | "fulfilled" | "closed";
  createdAt: string;
}

export interface RfqQuotation {
  id: string;
  rfqId: string;
  sellerId: string;
  sellerName: string;
  offeredQuantityKg: number;
  pricePerKg: number;
  qualityGrade: QualityGrade;
  distanceKm?: number;
  deliveryTerms: string;
  status: "submitted" | "countered" | "accepted" | "rejected";
  createdAt: string;
}

export interface MarketplaceOrderEvent {
  id: string;
  eventType: "created" | "pickup" | "weight_check" | "quality_check" | "delivered" | "discrepancy" | "payment_webhook_verified";
  actualWeightKg?: number;
  notes: string;
  createdAt: string;
}

export interface MarketplaceOrder {
  id: string;
  buyerId: string;
  sellerId: string;
  rfqId?: string;
  quotationId?: string;
  crop: string;
  quantityKg: number;
  unitPriceINR: number;
  subtotalINR: number;
  platformFeeINR: number;
  totalINR: number;
  paymentStatus: "pending" | "webhook_verified_paid" | "refunded";
  fulfillmentStatus: "confirmed" | "picked_up" | "weighed" | "qc_passed" | "delivered" | "disputed" | "settled";
  events: MarketplaceOrderEvent[];
  createdAt: string;
}

export interface DisputeRecord {
  id: string;
  orderId: string;
  raisedBy: string;
  reason: string;
  details: string;
  status: "open" | "under_review" | "resolved" | "rejected";
  createdAt: string;
}

export interface ListingFilters {
  query?: string;
  location?: string;
  maxPrice?: number;
  minQuantity?: number;
  grade?: string;
  verifiedOnly?: boolean;
  deliveryOption?: DeliveryOption | "";
}

export function maskPhoneNumber(phone?: string): string {
  if (!phone) return "In-app chat only";
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 6) return "Masked contact";
  return `${digits.slice(0, 2)}${"•".repeat(Math.max(3, digits.length - 5))}${digits.slice(-3)}`;
}

export function filterListings(listings: ProduceListing[], filters: ListingFilters): ProduceListing[] {
  const q = (filters.query || "").trim().toLowerCase();
  const loc = (filters.location || "").trim().toLowerCase();

  return listings.filter(l => {
    if (l.status !== "active") return false;
    if (q && !`${l.crop} ${l.variety} ${l.locationLabel}`.toLowerCase().includes(q)) return false;
    if (loc && !l.locationLabel.toLowerCase().includes(loc)) return false;
    if (filters.grade && l.qualityGrade !== filters.grade) return false;
    if (filters.verifiedOnly && !l.sellerVerified) return false;
    if (filters.deliveryOption && !l.deliveryOptions.includes(filters.deliveryOption)) return false;
    if (typeof filters.minQuantity === "number" && filters.minQuantity > 0 && l.quantity < filters.minQuantity) return false;
    if (
      typeof filters.maxPrice === "number" &&
      filters.maxPrice > 0 &&
      l.pricingMode === "fixed" &&
      (l.expectedPricePerUnit ?? Infinity) > filters.maxPrice
    ) {
      return false;
    }
    return true;
  });
}

export function compareQuotations(quotes: RfqQuotation[]): RfqQuotation[] {
  const gradeRank: Record<string, number> = { "Export Grade": 4, "Grade A": 3, "Grade B": 2, "Grade C": 1 };
  return [...quotes].sort((a, b) => {
    if (a.pricePerKg !== b.pricePerKg) return a.pricePerKg - b.pricePerKg;
    if ((gradeRank[b.qualityGrade] || 0) !== (gradeRank[a.qualityGrade] || 0)) {
      return (gradeRank[b.qualityGrade] || 0) - (gradeRank[a.qualityGrade] || 0);
    }
    return b.offeredQuantityKg - a.offeredQuantityKg;
  });
}

export function canAcceptQuotationQuantity(
  requiredKg: number,
  acceptedKg: number,
  offeredKg: number
): { allowed: boolean; reason?: string; remainingKg: number } {
  const remainingKg = Math.max(0, requiredKg - acceptedKg);
  if (remainingKg <= 0) {
    return { allowed: false, remainingKg: 0, reason: "RFQ is already fully fulfilled." };
  }
  if (offeredKg <= 0) {
    return { allowed: false, remainingKg, reason: "Offered quantity must be greater than zero." };
  }
  return { allowed: true, remainingKg };
}
