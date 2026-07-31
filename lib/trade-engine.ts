export type BuyerType = "Wholesaler" | "Retailer" | "Restaurant" | "Exporter" | "Dealer" | "Society";

export interface BuyerProfileMeta {
  type: BuyerType;
  typicalVolume: string;
  defaultTerms: string;
  workflowSummary: string;
}

export const BUYER_PROFILES: BuyerProfileMeta[] = [
  {
    type: "Wholesaler",
    typicalVolume: "500 kg – 10 MT",
    defaultTerms: "Escrow 100% on Delivery",
    workflowSummary: "Bulk APMC/mandi lots, multi-farm aggregation, and contracted dispatch schedules.",
  },
  {
    type: "Retailer",
    typicalVolume: "100 kg – 2 MT",
    defaultTerms: "50% Advance / 50% Delivery",
    workflowSummary: "Recurring fresh produce RFQs with grade specs and direct store replenishment.",
  },
  {
    type: "Restaurant",
    typicalVolume: "25 kg – 300 kg",
    defaultTerms: "Escrow 100% on Delivery",
    workflowSummary: "Low-residue & organic farm-to-kitchen batches harvested within 12 hours of delivery.",
  },
  {
    type: "Exporter",
    typicalVolume: "2 MT – 25 MT",
    defaultTerms: "LC / Escrow on QC Pass",
    workflowSummary: "Export-grade traceability, PHI safety verification, and signed supply contracts.",
  },
  {
    type: "Dealer",
    typicalVolume: "250 kg – 5 MT",
    defaultTerms: "Net 7 Escrow Settlement",
    workflowSummary: "Regional commission & trading desk negotiations across multiple farmer batches.",
  },
  {
    type: "Society",
    typicalVolume: "50 kg – 500 kg",
    defaultTerms: "Group Escrow on Delivery",
    workflowSummary: "Housing society group pre-orders unlocking 10% bulk harvest discounts.",
  },
];

export const TRADE_STAGES = [
  { key: "enquiry", label: "Enquiry (RFQ)", desc: "Buyer posts crop, volume, target price & delivery point." },
  { key: "quotation", label: "Quotation", desc: "Farmer seller replies with formal price & payment terms." },
  { key: "negotiation", label: "Negotiation", desc: "Threaded counter-offers with full audit trail." },
  { key: "contract", label: "Contract", desc: "Accepted quote generates a downloadable PDF contract." },
  { key: "order", label: "Order & Dispatch", desc: "Seller dispatches; buyer confirms delivery received." },
  { key: "settlement", label: "Settlement", desc: "Escrow releases net payout (2% fee) with PDF receipt." },
] as const;

export interface TradeNegotiationEntry {
  id: string;
  actor: "buyer" | "seller";
  actorName: string;
  pricePerKg: number;
  quantityKg: number;
  message: string;
  timestamp: string;
}

export interface TradeEnquiry {
  id: string;
  batchId?: string;
  buyerId: string;
  buyerName: string;
  buyerType: BuyerType;
  sellerId: string;
  sellerName: string;
  crop: string;
  quantityKg: number;
  targetPricePerKg: number;
  quotedPricePerKg?: number;
  paymentTerms?: string;
  deliveryLocation: string;
  status: "Enquiry Sent" | "Quoted" | "Negotiating" | "Contract Signed" | "Rejected";
  negotiations: TradeNegotiationEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface TradeContract {
  id: string;
  enquiryId: string;
  batchId?: string;
  buyerId: string;
  buyerName: string;
  buyerType: BuyerType;
  sellerId: string;
  sellerName: string;
  crop: string;
  quantityKg: number;
  agreedPricePerKg: number;
  totalValueINR: number;
  paymentTerms: string;
  deliveryLocation: string;
  orderStatus: "Contract Signed" | "Dispatched" | "Delivered" | "Settled";
  createdAt: string;
  dispatchedAt?: string;
  deliveredAt?: string;
}

export interface TradeSettlement {
  id: string;
  contractId: string;
  buyerId: string;
  buyerName: string;
  sellerId: string;
  sellerName: string;
  crop: string;
  grossAmountINR: number;
  platformFeeINR: number;
  netSellerPayoutINR: number;
  status: "Settled";
  settledAt: string;
}

export function computeSettlementBreakdown(
  quantityKg: number,
  agreedPricePerKg: number,
  feeRate = 0.02
): { grossAmountINR: number; platformFeeINR: number; netSellerPayoutINR: number } {
  const grossAmountINR = Math.max(0, Math.round(quantityKg * agreedPricePerKg));
  const platformFeeINR = Math.round(grossAmountINR * feeRate);
  const netSellerPayoutINR = Math.max(0, grossAmountINR - platformFeeINR);
  return { grossAmountINR, platformFeeINR, netSellerPayoutINR };
}
