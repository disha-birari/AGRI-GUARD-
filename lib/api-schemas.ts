import { NextResponse } from "next/server";
import { z } from "zod";

export type ParseResult<T> =
  | { ok: true; data: T }
  | { ok: false; response: NextResponse };

/**
 * Validates an already-parsed JSON object against a Zod schema.
 * Returns a consistent 400 JSON response with field-level issues on failure.
 */
export function validatePayload<T extends z.ZodTypeAny>(
  payload: unknown,
  schema: T
): ParseResult<z.infer<T>> {
  const result = schema.safeParse(payload);
  if (!result.success) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: "Invalid request payload.",
          issues: result.error.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
          })),
        },
        { status: 400 }
      ),
    };
  }
  return { ok: true, data: result.data };
}

/**
 * Parses JSON from a Request and validates it with the given Zod schema.
 */
export async function parseJsonBody<T extends z.ZodTypeAny>(
  req: Request,
  schema: T
): Promise<ParseResult<z.infer<T>>> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Request body must be valid JSON." },
        { status: 400 }
      ),
    };
  }
  return validatePayload(raw, schema);
}

// Generic action envelope for multi-action API routes
export const apiActionSchema = z.object({
  action: z.string().trim().min(1, "action is required."),
}).passthrough();

// --- Module D: Agri-Inputs API ---
export const createStoreSchema = z.object({
  shopName: z.string().trim().min(2, "shopName is required."),
  address: z.string().trim().optional().default(""),
  licenceNumber: z.string().trim().optional().default(""),
  serviceablePincodes: z.string().optional().default(""),
});

export const createInputProductSchema = z.object({
  storeId: z.string().trim().optional(),
  storeName: z.string().trim().optional(),
  category: z.enum([
    "seeds",
    "fertilisers",
    "crop_protection",
    "organic_bio",
    "drip_equipment",
    "pumps_pipes_tools",
    "machinery",
    "packaging_storage",
  ]).default("seeds"),
  brand: z.string().trim().min(1, "brand is required."),
  name: z.string().trim().min(1, "name is required."),
  packSize: z.string().trim().optional().default("1 kg"),
  unitPriceINR: z.coerce.number().positive("unitPriceINR must be > 0."),
  stockQty: z.coerce.number().min(0).optional().default(0),
  cropsSupported: z.union([z.string(), z.array(z.string())]).optional(),
  activeIngredient: z.string().trim().optional(),
  registrationNumber: z.string().trim().optional(),
  permittedUses: z.union([z.string(), z.array(z.string())]).optional(),
  safetyWarnings: z.union([z.string(), z.array(z.string())]).optional(),
  usageInstructions: z.string().trim().optional(),
  barcodeSku: z.string().trim().optional(),
});

export const placeInputOrderSchema = z.object({
  items: z.array(
    z.object({
      productId: z.string().min(1),
      quantity: z.coerce.number().positive(),
      storeId: z.string().optional(),
    }).passthrough()
  ).min(1, "Cart is empty."),
  deliveryPincode: z.string().trim().optional().default(""),
});

export const updateInputOrderStatusSchema = z.object({
  orderId: z.string().min(1, "orderId is required."),
  status: z.enum(["dispatched", "delivered", "cancelled"]),
});

export const requestInputReturnSchema = z.object({
  purchaseOrderId: z.string().min(1, "purchaseOrderId is required."),
  reason: z.string().trim().min(3, "Return reason is required."),
});

// --- Module A: Verification API ---
export const adminReviewDocSchema = z.object({
  docId: z.string().min(1, "docId is required."),
  status: z.enum(["approved", "rejected", "needs_correction"]),
  reviewNotes: z.string().trim().optional(),
});

export const saveRolesSchema = z.object({
  roles: z.array(z.string().min(1)).min(1, "Select at least one role."),
});

// --- Module C: Marketplace API ---
export const createListingSchema = z.object({
  crop: z.string().trim().min(1, "crop is required."),
  quantity: z.coerce.number().positive("quantity must be > 0."),
  locationLabel: z.string().trim().min(1, "locationLabel is required."),
  pricingMode: z.enum(["fixed", "request_offers"]).optional().default("fixed"),
  expectedPricePerUnit: z.coerce.number().optional(),
  variety: z.string().trim().optional(),
  unit: z.enum(["kg", "quintal", "tonne"]).optional().default("kg"),
}).passthrough();

// --- Module M: Payments API ---
export const createPaymentOrderSchema = z.object({
  idempotencyKey: z.string().trim().min(1, "idempotencyKey is required."),
  orderTotalINR: z.coerce.number().positive("orderTotalINR must be > 0."),
  orderId: z.string().trim().optional(),
  payeeId: z.string().trim().optional(),
  term: z.enum(["full", "advance", "balance"]).optional().default("full"),
  advancePercent: z.coerce.number().min(1).max(100).optional().default(30),
}).passthrough();

// --- Chat & AI Routes ---
export const chatMessageSchema = z.object({
  farmerId: z.string().trim().min(1, "farmerId is required."),
  text: z.string().trim().min(1, "Message text is required.").max(2000),
  sender: z.enum(["farmer", "expert"]).optional(),
  senderName: z.string().trim().optional(),
  crop: z.string().trim().optional(),
  disease: z.string().trim().optional(),
}).passthrough();

export const scanRequestSchema = z.object({
  image: z.string().min(1, "Missing image data"),
  cropHint: z.string().trim().optional(),
  pixelMetrics: z.unknown().optional(),
}).passthrough();

export const voiceRequestSchema = z.object({
  query: z.string().trim().min(1, "query is required.").max(1500),
  language: z.string().trim().optional(),
}).passthrough();

export const ocrRequestSchema = z.object({
  mode: z.enum(["pesticide", "soil_card"]).optional(),
  image: z.string().optional(),
  rawText: z.string().optional(),
}).passthrough().refine(
  (d) => Boolean(d.image || (d.rawText && d.rawText.trim().length > 0)),
  { message: "Provide an image or OCR text to parse." }
);
