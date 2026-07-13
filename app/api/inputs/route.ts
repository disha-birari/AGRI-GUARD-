import { NextRequest, NextResponse } from "next/server";
import { requireServerAuth } from "@/lib/server-auth";
import {
  apiActionSchema,
  createInputProductSchema,
  createStoreSchema,
  parseJsonBody,
  placeInputOrderSchema,
  requestInputReturnSchema,
  updateInputOrderStatusSchema,
  validatePayload,
} from "@/lib/api-schemas";
import {
  filterInputProducts,
  validateChemicalSafetyMetadata,
  type InputCategory,
  type InputProduct,
  type InputPurchaseOrder,
  type InputReturnRequest,
  type SellerStore,
} from "@/lib/input-marketplace";

const storesStore: SellerStore[] = [];
const productsStore: InputProduct[] = [];
const ordersStore: InputPurchaseOrder[] = [];
const returnsStore: InputReturnRequest[] = [];

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const query = searchParams.get("q") || undefined;
    const category = (searchParams.get("category") || "") as InputCategory | "";
    const pincode = searchParams.get("pincode") || undefined;
    const verifiedOnly = searchParams.get("verifiedOnly") === "true";

    const products = filterInputProducts(productsStore, { query, category, pincode, verifiedOnly });

    return NextResponse.json({
      stores: storesStore,
      products,
      orders: ordersStore,
      returns: returnsStore,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error("Inputs GET error:", err);
    return NextResponse.json({ error: "Failed to load agri-inputs catalog." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const parsed = await parseJsonBody(req, apiActionSchema);
    if (!parsed.ok) return parsed.response;
    const body = parsed.data as Record<string, any>;
    const action = parsed.data.action;
    const nowIso = new Date().toISOString();

    if (action === "create_store") {
      const auth = await requireServerAuth(req, ["seller", "admin"]);
      if (!auth.ok) return auth.response;
      const storeCheck = validatePayload(body, createStoreSchema);
      if (!storeCheck.ok) return storeCheck.response;
      const pins = storeCheck.data.serviceablePincodes
        .split(/[,\s]+/)
        .map(s => s.trim())
        .filter(Boolean);
      const store: SellerStore = {
        id: `store-${Date.now()}`,
        ownerId: auth.user.mode === "supabase" ? auth.user.id : String(body.ownerId || auth.user.id),
        shopName: storeCheck.data.shopName,
        address: storeCheck.data.address,
        licenceNumber: storeCheck.data.licenceNumber,
        verified: Boolean(storeCheck.data.licenceNumber),
        serviceablePincodes: pins,
        createdAt: nowIso,
      };
      storesStore.unshift(store);
      return NextResponse.json({ success: true, store });
    }

    if (action === "create_product") {
      const auth = await requireServerAuth(req, ["seller", "admin"]);
      if (!auth.ok) return auth.response;
      const prodCheck = validatePayload(body, createInputProductSchema);
      if (!prodCheck.ok) return prodCheck.response;
      const category = prodCheck.data.category as InputCategory;
      const permittedUses = Array.isArray(body.permittedUses)
        ? body.permittedUses
        : String(body.permittedUses || "").split(",").map(s => s.trim()).filter(Boolean);
      const safetyWarnings = Array.isArray(body.safetyWarnings)
        ? body.safetyWarnings
        : String(body.safetyWarnings || "").split(",").map(s => s.trim()).filter(Boolean);

      const safetyCheck = validateChemicalSafetyMetadata({
        category,
        activeIngredient: body.activeIngredient,
        registrationNumber: body.registrationNumber,
        permittedUses,
        safetyWarnings,
      });
      if (!safetyCheck.valid) {
        return NextResponse.json(
          { error: `Crop-protection products require verified label metadata: ${safetyCheck.missing.join(", ")}.` },
          { status: 400 }
        );
      }

      if (!body.name || !body.brand || !body.unitPriceINR || Number(body.unitPriceINR) <= 0) {
        return NextResponse.json({ error: "name, brand, and positive unitPriceINR are required." }, { status: 400 });
      }

      const store = storesStore.find(s => s.id === body.storeId) || storesStore[0];
      const product: InputProduct = {
        id: `prd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        storeId: store?.id || "store-default",
        storeName: store?.shopName || String(body.storeName || "Agri-Input Store"),
        storeVerified: Boolean(store?.verified),
        serviceablePincodes: store?.serviceablePincodes || [],
        category,
        brand: String(body.brand).trim(),
        name: String(body.name).trim(),
        packSize: String(body.packSize || "1 kg").trim(),
        unitPriceINR: Number(body.unitPriceINR),
        stockQty: Math.max(0, Number(body.stockQty ?? 0)),
        cropsSupported: String(body.cropsSupported || "").split(",").map(s => s.trim()).filter(Boolean),
        activeIngredient: body.activeIngredient ? String(body.activeIngredient).trim() : undefined,
        registrationNumber: body.registrationNumber ? String(body.registrationNumber).trim() : undefined,
        permittedUses,
        safetyWarnings,
        usageInstructions: body.usageInstructions ? String(body.usageInstructions).trim() : undefined,
        barcodeSku: body.barcodeSku ? String(body.barcodeSku).trim() : undefined,
        createdAt: nowIso,
      };
      productsStore.unshift(product);
      return NextResponse.json({ success: true, product });
    }

    if (action === "place_order") {
      const auth = await requireServerAuth(req);
      if (!auth.ok) return auth.response;
      const orderCheck = validatePayload(body, placeInputOrderSchema);
      if (!orderCheck.ok) return orderCheck.response;
      const items = orderCheck.data.items as any[];

      // Check stock atomically before decrementing
      for (const item of items) {
        const prod = productsStore.find(p => p.id === item.productId);
        if (!prod) return NextResponse.json({ error: `Product not found: ${item.productId}` }, { status: 404 });
        if (prod.stockQty < Number(item.quantity)) {
          return NextResponse.json({ error: `Insufficient stock for ${prod.name}. Available: ${prod.stockQty}.` }, { status: 409 });
        }
      }

      let totalINR = 0;
      for (const item of items) {
        const prod = productsStore.find(p => p.id === item.productId)!;
        const qty = Number(item.quantity);
        prod.stockQty -= qty;
        totalINR += prod.unitPriceINR * qty;
      }

      const order: InputPurchaseOrder = {
        id: `PO-${Date.now().toString().slice(-6)}`,
        buyerId: auth.user.mode === "supabase" ? auth.user.id : String(body.buyerId || auth.user.id),
        storeId: String(items[0].storeId || "store-default"),
        items,
        totalINR: Math.round(totalINR),
        deliveryPincode: String(body.deliveryPincode || ""),
        paymentStatus: "pending",
        status: "placed",
        createdAt: nowIso,
      };
      ordersStore.unshift(order);
      return NextResponse.json({ success: true, order });
    }

    if (action === "update_order_status") {
      const auth = await requireServerAuth(req, ["seller", "admin"]);
      if (!auth.ok) return auth.response;
      const statusCheck = validatePayload(body, updateInputOrderStatusSchema);
      if (!statusCheck.ok) return statusCheck.response;
      const order = ordersStore.find(o => o.id === statusCheck.data.orderId);
      if (!order) return NextResponse.json({ error: "Order not found." }, { status: 404 });
      order.status = statusCheck.data.status;
      return NextResponse.json({ success: true, order });
    }

    if (action === "request_return") {
      const auth = await requireServerAuth(req);
      if (!auth.ok) return auth.response;
      const retCheck = validatePayload(body, requestInputReturnSchema);
      if (!retCheck.ok) return retCheck.response;
      const order = ordersStore.find(o => o.id === retCheck.data.purchaseOrderId);
      if (!order) return NextResponse.json({ error: "Purchase order not found." }, { status: 404 });
      const ret: InputReturnRequest = {
        id: `RET-${Date.now().toString().slice(-6)}`,
        purchaseOrderId: order.id,
        buyerId: auth.user.mode === "supabase" ? auth.user.id : String(body.buyerId || order.buyerId),
        reason: String(body.reason).trim(),
        status: "requested",
        createdAt: nowIso,
      };
      returnsStore.unshift(ret);
      return NextResponse.json({ success: true, returnRequest: ret });
    }

    return NextResponse.json({ error: "Unknown inputs action." }, { status: 400 });
  } catch (err) {
    console.error("Inputs POST error:", err);
    return NextResponse.json({ error: "Failed to process agri-inputs request." }, { status: 500 });
  }
}
