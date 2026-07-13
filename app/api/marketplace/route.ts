import { NextRequest, NextResponse } from "next/server";
import { requireServerAuth } from "@/lib/server-auth";
import { apiActionSchema, createListingSchema, parseJsonBody, validatePayload } from "@/lib/api-schemas";
import {
  canAcceptQuotationQuantity,
  compareQuotations,
  filterListings,
  type DeliveryOption,
  type DisputeRecord,
  type MarketplaceOrder,
  type MultiFarmerRfq,
  type ProduceListing,
  type QualityGrade,
  type RfqQuotation,
} from "@/lib/marketplace-c";

const listingsStore: ProduceListing[] = [];
const rfqsStore: MultiFarmerRfq[] = [];
const quotationsStore: RfqQuotation[] = [];
const ordersStore: MarketplaceOrder[] = [];
const disputesStore: DisputeRecord[] = [];
const acceptedQuotationIds = new Set<string>();

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const query = searchParams.get("q") || undefined;
    const location = searchParams.get("location") || undefined;
    const grade = searchParams.get("grade") || undefined;
    const verifiedOnly = searchParams.get("verifiedOnly") === "true";
    const deliveryOption = (searchParams.get("delivery") || "") as DeliveryOption | "";
    const maxPrice = searchParams.get("maxPrice") ? Number(searchParams.get("maxPrice")) : undefined;
    const minQuantity = searchParams.get("minQty") ? Number(searchParams.get("minQty")) : undefined;

    const listings = filterListings(listingsStore, {
      query,
      location,
      grade,
      verifiedOnly,
      deliveryOption,
      maxPrice,
      minQuantity,
    });

    const rfqsWithQuotes = rfqsStore.map(r => ({
      ...r,
      quotations: compareQuotations(quotationsStore.filter(q => q.rfqId === r.id)),
    }));

    return NextResponse.json({
      listings,
      allListingsCount: listingsStore.length,
      rfqs: rfqsWithQuotes,
      orders: ordersStore,
      disputes: disputesStore,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error("Marketplace GET error:", err);
    return NextResponse.json({ error: "Failed to load marketplace data." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const parsed = await parseJsonBody(req, apiActionSchema);
    if (!parsed.ok) return parsed.response;
    const body = parsed.data as Record<string, any>;
    const action = parsed.data.action;
    const auth = await requireServerAuth(req);
    if (!auth.ok) return auth.response;
    const nowIso = new Date().toISOString();

    if (action === "create_listing") {
      const listingCheck = validatePayload(body, createListingSchema);
      if (!listingCheck.ok) return listingCheck.response;
      const pricingMode = listingCheck.data.pricingMode;
      if (pricingMode === "fixed" && (!body.expectedPricePerUnit || Number(body.expectedPricePerUnit) <= 0)) {
        return NextResponse.json(
          { error: "expectedPricePerUnit must be > 0 when pricingMode is 'fixed'." },
          { status: 400 }
        );
      }

      const listing: ProduceListing = {
        id: `lst-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        sellerId: String(body.sellerId || "seller-guest"),
        sellerName: String(body.sellerName || "Farmer Seller"),
        sellerPhone: body.sellerPhone ? String(body.sellerPhone) : undefined,
        sellerVerified: Boolean(body.sellerVerified),
        crop: String(body.crop).trim(),
        variety: String(body.variety || "Standard").trim(),
        quantity: Number(body.quantity),
        unit: body.unit === "quintal" || body.unit === "tonne" ? body.unit : "kg",
        moq: Math.max(1, Number(body.moq || 1)),
        harvestDate: String(body.harvestDate || nowIso.slice(0, 10)),
        pricingMode,
        expectedPricePerUnit: pricingMode === "fixed" ? Number(body.expectedPricePerUnit) : undefined,
        qualityGrade: (body.qualityGrade || "Grade A") as QualityGrade,
        moisturePct: body.moisturePct ? Number(body.moisturePct) : undefined,
        packaging: String(body.packaging || "Crates / Gunny bags"),
        locationLabel: String(body.locationLabel).trim(),
        deliveryOptions: Array.isArray(body.deliveryOptions) && body.deliveryOptions.length
          ? body.deliveryOptions
          : ["farm_gate_pickup"],
        images: Array.isArray(body.images) ? body.images.slice(0, 6) : [],
        status: "active",
        createdAt: nowIso,
      };
      listingsStore.unshift(listing);
      return NextResponse.json({ success: true, listing });
    }

    if (action === "update_listing_status") {
      const target = listingsStore.find(l => l.id === body.listingId);
      if (!target) return NextResponse.json({ error: "Listing not found." }, { status: 404 });
      if (!["active", "paused", "closed"].includes(body.status)) {
        return NextResponse.json({ error: "Invalid listing status." }, { status: 400 });
      }
      target.status = body.status;
      return NextResponse.json({ success: true, listing: target });
    }

    if (action === "create_rfq") {
      if (!body.crop || !body.requiredQuantityKg || !body.deliveryDestination) {
        return NextResponse.json(
          { error: "crop, requiredQuantityKg, and deliveryDestination are required." },
          { status: 400 }
        );
      }
      const rfq: MultiFarmerRfq = {
        id: `rfq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        buyerId: String(body.buyerId || "buyer-guest"),
        buyerName: String(body.buyerName || "Commercial Buyer"),
        crop: String(body.crop).trim(),
        variety: body.variety ? String(body.variety).trim() : undefined,
        requiredQuantityKg: Number(body.requiredQuantityKg),
        acceptedQuantityKg: 0,
        qualitySpec: (body.qualitySpec || "Grade A") as QualityGrade,
        deliveryDestination: String(body.deliveryDestination).trim(),
        deliveryDate: String(body.deliveryDate || nowIso.slice(0, 10)),
        status: "open",
        createdAt: nowIso,
      };
      rfqsStore.unshift(rfq);
      return NextResponse.json({ success: true, rfq });
    }

    if (action === "submit_quotation") {
      const rfq = rfqsStore.find(r => r.id === body.rfqId);
      if (!rfq) return NextResponse.json({ error: "RFQ not found." }, { status: 404 });
      if (rfq.status === "fulfilled" || rfq.status === "closed") {
        return NextResponse.json({ error: "RFQ is no longer accepting quotations." }, { status: 409 });
      }
      if (!body.offeredQuantityKg || !body.pricePerKg || Number(body.pricePerKg) <= 0) {
        return NextResponse.json({ error: "offeredQuantityKg and positive pricePerKg are required." }, { status: 400 });
      }
      const quote: RfqQuotation = {
        id: `qt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        rfqId: rfq.id,
        sellerId: String(body.sellerId || "seller-guest"),
        sellerName: String(body.sellerName || "Farmer / FPO"),
        offeredQuantityKg: Number(body.offeredQuantityKg),
        pricePerKg: Number(body.pricePerKg),
        qualityGrade: (body.qualityGrade || "Grade A") as QualityGrade,
        distanceKm: body.distanceKm ? Number(body.distanceKm) : undefined,
        deliveryTerms: String(body.deliveryTerms || "Farm-gate pickup"),
        status: "submitted",
        createdAt: nowIso,
      };
      quotationsStore.unshift(quote);
      return NextResponse.json({ success: true, quotation: quote });
    }

    if (action === "accept_quotation") {
      const quoteId = String(body.quotationId || "");
      if (acceptedQuotationIds.has(quoteId)) {
        return NextResponse.json({ error: "Quotation already accepted." }, { status: 409 });
      }
      const quote = quotationsStore.find(q => q.id === quoteId);
      if (!quote) return NextResponse.json({ error: "Quotation not found." }, { status: 404 });
      const rfq = rfqsStore.find(r => r.id === quote.rfqId);
      if (!rfq) return NextResponse.json({ error: "Parent RFQ not found." }, { status: 404 });

      const guard = canAcceptQuotationQuantity(rfq.requiredQuantityKg, rfq.acceptedQuantityKg, quote.offeredQuantityKg);
      if (!guard.allowed) {
        return NextResponse.json({ error: guard.reason }, { status: 409 });
      }

      acceptedQuotationIds.add(quoteId);
      quote.status = "accepted";
      rfq.acceptedQuantityKg += quote.offeredQuantityKg;
      rfq.status = rfq.acceptedQuantityKg >= rfq.requiredQuantityKg ? "fulfilled" : "partially_filled";

      const subtotalINR = Math.round(quote.offeredQuantityKg * quote.pricePerKg);
      const platformFeeINR = Math.round(subtotalINR * 0.02);
      const order: MarketplaceOrder = {
        id: `ord-${Date.now().toString().slice(-6)}`,
        buyerId: rfq.buyerId,
        sellerId: quote.sellerId,
        rfqId: rfq.id,
        quotationId: quote.id,
        crop: rfq.crop,
        quantityKg: quote.offeredQuantityKg,
        unitPriceINR: quote.pricePerKg,
        subtotalINR,
        platformFeeINR,
        totalINR: subtotalINR + platformFeeINR,
        paymentStatus: "pending", // NEVER mark paid from browser redirect alone; requires verified server webhook
        fulfillmentStatus: "confirmed",
        events: [
          {
            id: `ev-${Date.now()}`,
            eventType: "created",
            notes: `Order created from accepted quotation ${quote.id}.`,
            createdAt: nowIso,
          },
        ],
        createdAt: nowIso,
      };
      ordersStore.unshift(order);
      return NextResponse.json({ success: true, order, rfq, quotation: quote });
    }

    if (action === "record_order_event") {
      const order = ordersStore.find(o => o.id === body.orderId);
      if (!order) return NextResponse.json({ error: "Order not found." }, { status: 404 });
      const eventType = String(body.eventType || "pickup") as any;
      order.events.push({
        id: `ev-${Date.now()}`,
        eventType,
        actualWeightKg: body.actualWeightKg ? Number(body.actualWeightKg) : undefined,
        notes: String(body.notes || `${eventType} recorded`),
        createdAt: nowIso,
      });
      if (eventType === "pickup") order.fulfillmentStatus = "picked_up";
      if (eventType === "weight_check") order.fulfillmentStatus = "weighed";
      if (eventType === "quality_check") order.fulfillmentStatus = "qc_passed";
      if (eventType === "delivered") order.fulfillmentStatus = "delivered";
      if (eventType === "discrepancy") order.fulfillmentStatus = "disputed";
      return NextResponse.json({ success: true, order });
    }

    if (action === "raise_dispute") {
      const order = ordersStore.find(o => o.id === body.orderId);
      if (!order) return NextResponse.json({ error: "Order not found." }, { status: 404 });
      if (!body.reason) return NextResponse.json({ error: "Dispute reason is required." }, { status: 400 });
      const dispute: DisputeRecord = {
        id: `dsp-${Date.now().toString().slice(-6)}`,
        orderId: order.id,
        raisedBy: String(body.raisedBy || order.buyerId),
        reason: String(body.reason).trim(),
        details: String(body.details || "").trim(),
        status: "open",
        createdAt: nowIso,
      };
      order.fulfillmentStatus = "disputed";
      disputesStore.unshift(dispute);
      return NextResponse.json({ success: true, dispute, order });
    }

    return NextResponse.json({ error: "Unknown marketplace action." }, { status: 400 });
  } catch (err) {
    console.error("Marketplace POST error:", err);
    return NextResponse.json({ error: "Failed to process marketplace request." }, { status: 500 });
  }
}
