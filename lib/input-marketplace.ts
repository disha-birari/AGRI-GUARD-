/**
 * Module D — Seller & Agricultural-Input Marketplace
 * Separate from the produce marketplace. Enforces strict label/safety metadata
 * on crop-protection chemicals before any listing may be published.
 */

export type InputCategory =
  | "seeds"
  | "fertilisers"
  | "crop_protection"
  | "organic_bio"
  | "drip_equipment"
  | "pumps_pipes_tools"
  | "machinery"
  | "packaging_storage";

export const INPUT_CATEGORIES: { id: InputCategory; label: string }[] = [
  { id: "seeds", label: "Seeds & Planting Material" },
  { id: "fertilisers", label: "Fertilisers & Soil Amendments" },
  { id: "crop_protection", label: "Crop-Protection Products" },
  { id: "organic_bio", label: "Organic & Biofertilisers" },
  { id: "drip_equipment", label: "Drip Irrigation Equipment" },
  { id: "pumps_pipes_tools", label: "Pumps, Pipes & Farm Tools" },
  { id: "machinery", label: "Tractors & Machinery" },
  { id: "packaging_storage", label: "Packaging & Storage" },
];

export interface SellerStore {
  id: string;
  ownerId: string;
  shopName: string;
  address: string;
  licenceNumber: string;
  verified: boolean;
  serviceablePincodes: string[];
  createdAt: string;
}

export interface InputProduct {
  id: string;
  storeId: string;
  storeName: string;
  storeVerified: boolean;
  serviceablePincodes: string[];
  category: InputCategory;
  brand: string;
  name: string;
  packSize: string;
  unitPriceINR: number;
  stockQty: number;
  cropsSupported: string[];
  activeIngredient?: string;
  registrationNumber?: string;
  permittedUses: string[];
  safetyWarnings: string[];
  usageInstructions?: string;
  barcodeSku?: string;
  createdAt: string;
}

export interface InputCartItem {
  productId: string;
  name: string;
  packSize: string;
  unitPriceINR: number;
  quantity: number;
  storeId: string;
}

export interface InputPurchaseOrder {
  id: string;
  buyerId: string;
  storeId: string;
  items: InputCartItem[];
  totalINR: number;
  deliveryPincode: string;
  paymentStatus: "pending" | "webhook_verified_paid" | "refunded";
  status: "placed" | "dispatched" | "delivered" | "cancelled";
  createdAt: string;
}

export interface InputReturnRequest {
  id: string;
  purchaseOrderId: string;
  buyerId: string;
  reason: string;
  status: "requested" | "approved" | "rejected" | "refunded";
  createdAt: string;
}

export function validateChemicalSafetyMetadata(product: {
  category: InputCategory;
  activeIngredient?: string;
  registrationNumber?: string;
  permittedUses?: string[];
  safetyWarnings?: string[];
}): { valid: boolean; missing: string[] } {
  if (product.category !== "crop_protection") {
    return { valid: true, missing: [] };
  }
  const missing: string[] = [];
  if (!product.activeIngredient?.trim()) missing.push("activeIngredient");
  if (!product.registrationNumber?.trim()) missing.push("registrationNumber");
  if (!product.permittedUses || product.permittedUses.length === 0) missing.push("permittedUses");
  if (!product.safetyWarnings || product.safetyWarnings.length === 0) missing.push("safetyWarnings");
  return { valid: missing.length === 0, missing };
}

export function filterInputProducts(
  products: InputProduct[],
  filters: { query?: string; category?: InputCategory | ""; pincode?: string; verifiedOnly?: boolean }
): InputProduct[] {
  const q = (filters.query || "").trim().toLowerCase();
  const pin = (filters.pincode || "").trim();

  return products.filter(p => {
    if (filters.category && p.category !== filters.category) return false;
    if (filters.verifiedOnly && !p.storeVerified) return false;
    if (pin && p.serviceablePincodes.length > 0 && !p.serviceablePincodes.includes(pin)) return false;
    if (
      q &&
      !`${p.name} ${p.brand} ${p.activeIngredient || ""} ${p.cropsSupported.join(" ")}`.toLowerCase().includes(q)
    ) {
      return false;
    }
    return true;
  });
}
