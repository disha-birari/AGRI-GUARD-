import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import {
  computeSettlementBreakdown,
  type TradeEnquiry,
  type TradeContract,
  type TradeSettlement,
} from "@/lib/trade-engine";

const enquiriesStore: TradeEnquiry[] = [];
const contractsStore: TradeContract[] = [];
const settlementsStore: TradeSettlement[] = [];

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const role = searchParams.get("role"); // "buyer" | "seller"
    const userId = searchParams.get("userId");

    let enquiries = [...enquiriesStore];
    let contracts = [...contractsStore];
    let settlements = [...settlementsStore];

    if (supabase) {
      try {
        const [eRes, cRes, sRes] = await Promise.all([
          supabase.from("trade_enquiries").select("*").order("created_at", { ascending: false }),
          supabase.from("trade_contracts").select("*").order("created_at", { ascending: false }),
          supabase.from("trade_settlements").select("*").order("settled_at", { ascending: false }),
        ]);
        if (!eRes.error && eRes.data) enquiries = eRes.data.map((r: any) => r.payload);
        if (!cRes.error && cRes.data) contracts = cRes.data.map((r: any) => r.payload);
        if (!sRes.error && sRes.data) settlements = sRes.data.map((r: any) => r.payload);
      } catch {
        // Fallback to in-memory stores
      }
    }

    if (userId && role === "buyer") {
      enquiries = enquiries.filter(e => e.buyerId === userId);
      contracts = contracts.filter(c => c.buyerId === userId);
      settlements = settlements.filter(s => s.buyerId === userId);
    } else if (userId && role === "seller") {
      enquiries = enquiries.filter(e => e.sellerId === userId || e.sellerId === "any");
      contracts = contracts.filter(c => c.sellerId === userId || c.sellerId === "any");
      settlements = settlements.filter(s => s.sellerId === userId || s.sellerId === "any");
    }

    return NextResponse.json({
      enquiries,
      contracts,
      settlements,
      updatedAt: new Date().toISOString(),
    });
  } catch (err: any) {
    console.error("Trade GET error:", err);
    return NextResponse.json({ error: "Failed to load trade records" }, { status: 500 });
  }
}

async function persistRecord(table: string, id: string, payload: unknown) {
  if (!supabase) return;
  try {
    await supabase.from(table).upsert([{ id, payload }]);
  } catch {
    // Ignore if table not yet migrated
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const action = String(body.action || "");
    const nowIso = new Date().toISOString();

    if (action === "create_enquiry") {
      const { buyerId, buyerName, buyerType, sellerId, sellerName, batchId, crop, quantityKg, targetPricePerKg, deliveryLocation, notes } = body;
      if (!crop || !quantityKg || !targetPricePerKg) {
        return NextResponse.json({ error: "Crop, quantityKg, and targetPricePerKg are required." }, { status: 400 });
      }
      const enquiry: TradeEnquiry = {
        id: `AG-RFQ-${Date.now().toString().slice(-6)}`,
        batchId: batchId || undefined,
        buyerId: buyerId || "buyer-guest",
        buyerName: buyerName || "Commercial Buyer",
        buyerType: buyerType || "Wholesaler",
        sellerId: sellerId || "any",
        sellerName: sellerName || "Verified Grower",
        crop,
        quantityKg: Number(quantityKg),
        targetPricePerKg: Number(targetPricePerKg),
        deliveryLocation: deliveryLocation || "Buyer Warehouse",
        status: "Enquiry Sent",
        negotiations: [
          {
            id: `neg-${Date.now()}`,
            actor: "buyer",
            actorName: buyerName || "Buyer",
            pricePerKg: Number(targetPricePerKg),
            quantityKg: Number(quantityKg),
            message: notes || `Enquiry for ${quantityKg} kg ${crop} @ ₹${targetPricePerKg}/kg`,
            timestamp: nowIso,
          },
        ],
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      enquiriesStore.unshift(enquiry);
      await persistRecord("trade_enquiries", enquiry.id, enquiry);
      return NextResponse.json({ success: true, enquiry });
    }

    if (action === "send_quotation") {
      const { enquiryId, sellerId, sellerName, quotedPricePerKg, paymentTerms, message } = body;
      const enquiry = enquiriesStore.find(e => e.id === enquiryId);
      if (!enquiry) return NextResponse.json({ error: "Enquiry not found" }, { status: 404 });

      enquiry.quotedPricePerKg = Number(quotedPricePerKg);
      enquiry.paymentTerms = paymentTerms || "Escrow 100% on Delivery";
      if (sellerId) enquiry.sellerId = sellerId;
      if (sellerName) enquiry.sellerName = sellerName;
      enquiry.status = "Quoted";
      enquiry.updatedAt = nowIso;
      enquiry.negotiations.push({
        id: `neg-${Date.now()}`,
        actor: "seller",
        actorName: sellerName || enquiry.sellerName,
        pricePerKg: Number(quotedPricePerKg),
        quantityKg: enquiry.quantityKg,
        message: message || `Official quotation: ₹${quotedPricePerKg}/kg (${enquiry.paymentTerms})`,
        timestamp: nowIso,
      });
      await persistRecord("trade_enquiries", enquiry.id, enquiry);
      return NextResponse.json({ success: true, enquiry });
    }

    if (action === "counter_offer") {
      const { enquiryId, actor, actorName, pricePerKg, quantityKg, message } = body;
      const enquiry = enquiriesStore.find(e => e.id === enquiryId);
      if (!enquiry) return NextResponse.json({ error: "Enquiry not found" }, { status: 404 });

      enquiry.status = "Negotiating";
      if (quantityKg) enquiry.quantityKg = Number(quantityKg);
      enquiry.quotedPricePerKg = Number(pricePerKg);
      enquiry.updatedAt = nowIso;
      enquiry.negotiations.push({
        id: `neg-${Date.now()}`,
        actor: actor === "seller" ? "seller" : "buyer",
        actorName: actorName || (actor === "seller" ? enquiry.sellerName : enquiry.buyerName),
        pricePerKg: Number(pricePerKg),
        quantityKg: enquiry.quantityKg,
        message: message || `Counter-offer: ₹${pricePerKg}/kg for ${enquiry.quantityKg} kg`,
        timestamp: nowIso,
      });
      await persistRecord("trade_enquiries", enquiry.id, enquiry);
      return NextResponse.json({ success: true, enquiry });
    }

    if (action === "accept_and_sign") {
      const { enquiryId } = body;
      const enquiry = enquiriesStore.find(e => e.id === enquiryId);
      if (!enquiry) return NextResponse.json({ error: "Enquiry not found" }, { status: 404 });

      const lastOffer = enquiry.negotiations[enquiry.negotiations.length - 1];
      const agreedPrice = enquiry.quotedPricePerKg ?? lastOffer?.pricePerKg ?? enquiry.targetPricePerKg;
      enquiry.status = "Contract Signed";
      enquiry.updatedAt = nowIso;

      const { grossAmountINR } = computeSettlementBreakdown(enquiry.quantityKg, agreedPrice);
      const contract: TradeContract = {
        id: `AG-CTR-${Date.now().toString().slice(-6)}`,
        enquiryId: enquiry.id,
        batchId: enquiry.batchId,
        buyerId: enquiry.buyerId,
        buyerName: enquiry.buyerName,
        buyerType: enquiry.buyerType,
        sellerId: enquiry.sellerId,
        sellerName: enquiry.sellerName,
        crop: enquiry.crop,
        quantityKg: enquiry.quantityKg,
        agreedPricePerKg: agreedPrice,
        totalValueINR: grossAmountINR,
        paymentTerms: enquiry.paymentTerms || "Escrow 100% on Delivery",
        deliveryLocation: enquiry.deliveryLocation,
        orderStatus: "Contract Signed",
        createdAt: nowIso,
      };
      contractsStore.unshift(contract);
      await Promise.all([
        persistRecord("trade_enquiries", enquiry.id, enquiry),
        persistRecord("trade_contracts", contract.id, contract),
      ]);
      return NextResponse.json({ success: true, enquiry, contract });
    }

    if (action === "update_order_status") {
      const { contractId, orderStatus } = body;
      const contract = contractsStore.find(c => c.id === contractId);
      if (!contract) return NextResponse.json({ error: "Contract not found" }, { status: 404 });
      if (orderStatus !== "Dispatched" && orderStatus !== "Delivered") {
        return NextResponse.json({ error: "Invalid order status" }, { status: 400 });
      }
      contract.orderStatus = orderStatus;
      if (orderStatus === "Dispatched") contract.dispatchedAt = nowIso;
      if (orderStatus === "Delivered") contract.deliveredAt = nowIso;
      await persistRecord("trade_contracts", contract.id, contract);
      return NextResponse.json({ success: true, contract });
    }

    if (action === "settle_contract") {
      const { contractId } = body;
      const contract = contractsStore.find(c => c.id === contractId);
      if (!contract) return NextResponse.json({ error: "Contract not found" }, { status: 404 });

      const breakdown = computeSettlementBreakdown(contract.quantityKg, contract.agreedPricePerKg);
      contract.orderStatus = "Settled";
      const settlement: TradeSettlement = {
        id: `AG-STL-${Date.now().toString().slice(-6)}`,
        contractId: contract.id,
        buyerId: contract.buyerId,
        buyerName: contract.buyerName,
        sellerId: contract.sellerId,
        sellerName: contract.sellerName,
        crop: contract.crop,
        ...breakdown,
        status: "Settled",
        settledAt: nowIso,
      };
      settlementsStore.unshift(settlement);
      await Promise.all([
        persistRecord("trade_contracts", contract.id, contract),
        persistRecord("trade_settlements", settlement.id, settlement),
      ]);
      return NextResponse.json({ success: true, contract, settlement });
    }

    return NextResponse.json({ error: "Unknown trade action" }, { status: 400 });
  } catch (err: any) {
    console.error("Trade POST error:", err);
    return NextResponse.json({ error: "Failed to process trade action" }, { status: 500 });
  }
}
