export type BuyerType = "Wholesaler" | "Retailer" | "Restaurant" | "Exporter" | "Dealer" | "Society";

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
