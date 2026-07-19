import { NextRequest, NextResponse } from "next/server";
import { requireServerAuth } from "@/lib/server-auth";
import { apiActionSchema, parseJsonBody } from "@/lib/api-schemas";
import { supabase } from "@/lib/supabase";
import {
  computeSettlementBreakdown,
  type TradeEnquiry,
  type TradeNegotiationEntry,
  type TradeContract,
  type TradeSettlement,
} from "@/lib/trade-engine";

export interface TradeTransaction {
  id: string;
  contractId?: string;
  enquiryId?: string;
  settlementId?: string;
  buyerId: string;
  sellerId: string;
  txType: "escrow_hold" | "escrow_release" | "platform_fee" | "seller_payout" | "refund";
  amountINR: number;
  currency: "INR";
  referenceCode?: string;
  createdAt: string;
}

const enquiriesStore: TradeEnquiry[] = [];
const contractsStore: TradeContract[] = [];
const settlementsStore: TradeSettlement[] = [];
const transactionsStore: TradeTransaction[] = [];

function mapEnquiryRow(row: any, negs: TradeNegotiationEntry[]): TradeEnquiry {
  return {
    id: row.id,
    batchId: row.batch_id || undefined,
    buyerId: row.buyer_id,
    buyerName: row.buyer_name,
    buyerType: row.buyer_type,
    sellerId: row.seller_id,
    sellerName: row.seller_name,
    crop: row.crop,
    quantityKg: Number(row.quantity_kg),
    targetPricePerKg: Number(row.target_price_per_kg),
    quotedPricePerKg: row.quoted_price_per_kg != null ? Number(row.quoted_price_per_kg) : undefined,
    paymentTerms: row.payment_terms || undefined,
    deliveryLocation: row.delivery_location,
    status: row.status,
    negotiations: negs,
    createdAt: row.created_at,
    updatedAt: row.updated_at || row.created_at,
  };
}

function mapContractRow(row: any): TradeContract {
  return {
    id: row.id,
    enquiryId: row.enquiry_id,
    batchId: row.batch_id || undefined,
    buyerId: row.buyer_id,
    buyerName: row.buyer_name,
    buyerType: row.buyer_type,
    sellerId: row.seller_id,
    sellerName: row.seller_name,
    crop: row.crop,
    quantityKg: Number(row.quantity_kg),
    agreedPricePerKg: Number(row.agreed_price_per_kg),
    totalValueINR: Number(row.total_value_inr),
    paymentTerms: row.payment_terms,
    deliveryLocation: row.delivery_location,
    orderStatus: row.order_status,
    createdAt: row.created_at,
    dispatchedAt: row.dispatched_at || undefined,
    deliveredAt: row.delivered_at || undefined,
  };
}

function mapSettlementRow(row: any): TradeSettlement {
  return {
    id: row.id,
    contractId: row.contract_id,
    buyerId: row.buyer_id,
    buyerName: row.buyer_name,
    sellerId: row.seller_id,
    sellerName: row.seller_name,
    crop: row.crop,
    grossAmountINR: Number(row.gross_amount_inr),
    platformFeeINR: Number(row.platform_fee_inr),
    netSellerPayoutINR: Number(row.net_seller_payout_inr),
    status: row.status,
    settledAt: row.settled_at,
  };
}

async function persistEnquiry(enquiry: TradeEnquiry) {
  if (!supabase) return;
  try {
    await supabase.from("trade_enquiries").upsert([
      {
        id: enquiry.id,
        batch_id: enquiry.batchId || null,
        buyer_id: enquiry.buyerId,
        buyer_name: enquiry.buyerName,
        buyer_type: enquiry.buyerType,
        seller_id: enquiry.sellerId,
        seller_name: enquiry.sellerName,
        crop: enquiry.crop,
        quantity_kg: enquiry.quantityKg,
        target_price_per_kg: enquiry.targetPricePerKg,
        quoted_price_per_kg: enquiry.quotedPricePerKg ?? null,
        payment_terms: enquiry.paymentTerms || "Escrow 100% on Delivery",
        delivery_location: enquiry.deliveryLocation,
        status: enquiry.status,
        created_at: enquiry.createdAt,
        updated_at: enquiry.updatedAt,
      },
    ]);
  } catch {
    // Ignore if migration not yet applied
  }
}

async function persistNegotiation(enquiryId: string, entry: TradeNegotiationEntry, actorId?: string) {
  if (!supabase) return;
  try {
    await supabase.from("trade_negotiations").insert([
      {
        id: entry.id,
        enquiry_id: enquiryId,
        actor: entry.actor,
        actor_id: actorId || null,
        actor_name: entry.actorName,
        price_per_kg: entry.pricePerKg,
        quantity_kg: entry.quantityKg,
        message: entry.message,
        created_at: entry.timestamp,
      },
    ]);
  } catch {
    // Ignore if migration not yet applied
  }
}

async function persistContract(contract: TradeContract) {
  if (!supabase) return;
  try {
    await supabase.from("trade_contracts").upsert([
      {
        id: contract.id,
        enquiry_id: contract.enquiryId,
        batch_id: contract.batchId || null,
        buyer_id: contract.buyerId,
        buyer_name: contract.buyerName,
        buyer_type: contract.buyerType,
        seller_id: contract.sellerId,
        seller_name: contract.sellerName,
        crop: contract.crop,
        quantity_kg: contract.quantityKg,
        agreed_price_per_kg: contract.agreedPricePerKg,
        total_value_inr: contract.totalValueINR,
        payment_terms: contract.paymentTerms,
        delivery_location: contract.deliveryLocation,
        order_status: contract.orderStatus,
        created_at: contract.createdAt,
        dispatched_at: contract.dispatchedAt || null,
        delivered_at: contract.deliveredAt || null,
      },
    ]);
  } catch {
    // Ignore if migration not yet applied
  }
}

async function persistSettlement(settlement: TradeSettlement) {
  if (!supabase) return;
  try {
    await supabase.from("trade_settlements").insert([
      {
        id: settlement.id,
        contract_id: settlement.contractId,
        buyer_id: settlement.buyerId,
        buyer_name: settlement.buyerName,
        seller_id: settlement.sellerId,
        seller_name: settlement.sellerName,
        crop: settlement.crop,
        gross_amount_inr: settlement.grossAmountINR,
        platform_fee_inr: settlement.platformFeeINR,
        net_seller_payout_inr: settlement.netSellerPayoutINR,
        status: settlement.status,
        settled_at: settlement.settledAt,
      },
    ]);
  } catch {
    // Ignore if migration not yet applied
  }
}

async function appendTransactions(txs: TradeTransaction[]) {
  transactionsStore.unshift(...txs);
  if (!supabase) return;
  try {
    await supabase.from("trade_transactions").insert(
      txs.map(t => ({
        contract_id: t.contractId || null,
        enquiry_id: t.enquiryId || null,
        settlement_id: t.settlementId || null,
        buyer_id: t.buyerId,
        seller_id: t.sellerId,
        tx_type: t.txType,
        amount_inr: t.amountINR,
        currency: t.currency,
        reference_code: t.referenceCode || null,
        created_at: t.createdAt,
      }))
    );
  } catch {
    // Ignore if migration not yet applied
  }
}

async function findEnquiryById(id: string): Promise<TradeEnquiry | null> {
  const local = enquiriesStore.find(e => e.id === id);
  if (local) return local;
  if (!supabase) return null;
  try {
    const [eRes, nRes] = await Promise.all([
      supabase.from("trade_enquiries").select("*").eq("id", id).maybeSingle(),
      supabase.from("trade_negotiations").select("*").eq("enquiry_id", id).order("created_at", { ascending: true }),
    ]);
    if (!eRes.error && eRes.data) {
      const negs: TradeNegotiationEntry[] = (!nRes.error && nRes.data ? nRes.data : []).map((n: any) => ({
        id: n.id,
        actor: n.actor,
        actorName: n.actor_name,
        pricePerKg: Number(n.price_per_kg),
        quantityKg: Number(n.quantity_kg),
        message: n.message,
        timestamp: n.created_at,
      }));
      const record = mapEnquiryRow(eRes.data, negs);
      enquiriesStore.unshift(record);
      return record;
    }
  } catch {
    // Ignore lookup error
  }
  return null;
}

async function findContractById(id: string): Promise<TradeContract | null> {
  const local = contractsStore.find(c => c.id === id);
  if (local) return local;
  if (!supabase) return null;
  try {
    const { data, error } = await supabase.from("trade_contracts").select("*").eq("id", id).maybeSingle();
    if (!error && data) {
      const record = mapContractRow(data);
      contractsStore.unshift(record);
      return record;
    }
  } catch {
    // Ignore lookup error
  }
  return null;
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const role = searchParams.get("role"); // "buyer" | "seller"
    const userId = searchParams.get("userId");

    let enquiries = [...enquiriesStore];
    let contracts = [...contractsStore];
    let settlements = [...settlementsStore];
    let transactions = [...transactionsStore];

    if (supabase) {
      try {
        const [eRes, nRes, cRes, sRes, tRes] = await Promise.all([
          supabase.from("trade_enquiries").select("*").order("created_at", { ascending: false }),
          supabase.from("trade_negotiations").select("*").order("created_at", { ascending: true }),
          supabase.from("trade_contracts").select("*").order("created_at", { ascending: false }),
          supabase.from("trade_settlements").select("*").order("settled_at", { ascending: false }),
          supabase.from("trade_transactions").select("*").order("created_at", { ascending: false }),
        ]);

        if (!eRes.error && eRes.data) {
          const negMap = new Map<string, TradeNegotiationEntry[]>();
          if (!nRes.error && nRes.data) {
            for (const n of nRes.data as any[]) {
              const list = negMap.get(n.enquiry_id) || [];
              list.push({
                id: n.id,
                actor: n.actor,
                actorName: n.actor_name,
                pricePerKg: Number(n.price_per_kg),
                quantityKg: Number(n.quantity_kg),
                message: n.message,
                timestamp: n.created_at,
              });
              negMap.set(n.enquiry_id, list);
            }
          }
          enquiries = eRes.data.map((r: any) => mapEnquiryRow(r, negMap.get(r.id) || []));
        }
        if (!cRes.error && cRes.data) contracts = cRes.data.map(mapContractRow);
        if (!sRes.error && sRes.data) settlements = sRes.data.map(mapSettlementRow);
        if (!tRes.error && tRes.data) {
          transactions = tRes.data.map((t: any) => ({
            id: t.id,
            contractId: t.contract_id || undefined,
            enquiryId: t.enquiry_id || undefined,
            settlementId: t.settlement_id || undefined,
            buyerId: t.buyer_id,
            sellerId: t.seller_id,
            txType: t.tx_type,
            amountINR: Number(t.amount_inr),
            currency: t.currency || "INR",
            referenceCode: t.reference_code || undefined,
            createdAt: t.created_at,
          }));
        }
      } catch {
        // Fallback to in-memory stores
      }
    }

    if (userId && role === "buyer") {
      enquiries = enquiries.filter(e => e.buyerId === userId);
      contracts = contracts.filter(c => c.buyerId === userId);
      settlements = settlements.filter(s => s.buyerId === userId);
      transactions = transactions.filter(t => t.buyerId === userId);
    } else if (userId && role === "seller") {
      enquiries = enquiries.filter(e => e.sellerId === userId || e.sellerId === "any");
      contracts = contracts.filter(c => c.sellerId === userId || c.sellerId === "any");
      settlements = settlements.filter(s => s.sellerId === userId || s.sellerId === "any");
      transactions = transactions.filter(t => t.sellerId === userId || t.sellerId === "any");
    }

    return NextResponse.json({
      enquiries,
      contracts,
      settlements,
      transactions,
      updatedAt: new Date().toISOString(),
    });
  } catch (err: any) {
    console.error("Trade GET error:", err);
    return NextResponse.json({ error: "Failed to load trade records" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireServerAuth(req);
    if (!auth.ok) return auth.response;
    const parsed = await parseJsonBody(req, apiActionSchema);
    if (!parsed.ok) return parsed.response;
    const body = parsed.data as Record<string, any>;
    const action = parsed.data.action;
    const nowIso = new Date().toISOString();

    if (action === "create_enquiry") {
      const { buyerId, buyerName, buyerType, sellerId, sellerName, batchId, crop, quantityKg, targetPricePerKg, deliveryLocation, notes } = body;
      if (!crop || !quantityKg || !targetPricePerKg) {
        return NextResponse.json({ error: "Crop, quantityKg, and targetPricePerKg are required." }, { status: 400 });
      }
      const initialEntry: TradeNegotiationEntry = {
        id: `neg-${Date.now()}`,
        actor: "buyer",
        actorName: buyerName || "Buyer",
        pricePerKg: Number(targetPricePerKg),
        quantityKg: Number(quantityKg),
        message: notes || `Enquiry for ${quantityKg} kg ${crop} @ ₹${targetPricePerKg}/kg`,
        timestamp: nowIso,
      };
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
        negotiations: [initialEntry],
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      enquiriesStore.unshift(enquiry);
      await persistEnquiry(enquiry);
      await persistNegotiation(enquiry.id, initialEntry, enquiry.buyerId);
      return NextResponse.json({ success: true, enquiry });
    }

    if (action === "send_quotation") {
      const { enquiryId, sellerId, sellerName, quotedPricePerKg, paymentTerms, message } = body;
      const enquiry = await findEnquiryById(String(enquiryId || ""));
      if (!enquiry) return NextResponse.json({ error: "Enquiry not found" }, { status: 404 });
      if (enquiry.status === "Contract Signed" || enquiry.status === "Rejected") {
        return NextResponse.json({ error: `Cannot quote an enquiry in '${enquiry.status}' status.` }, { status: 409 });
      }
      if (!quotedPricePerKg || Number(quotedPricePerKg) <= 0) {
        return NextResponse.json({ error: "quotedPricePerKg must be greater than 0." }, { status: 400 });
      }

      enquiry.quotedPricePerKg = Number(quotedPricePerKg);
      enquiry.paymentTerms = paymentTerms || "Escrow 100% on Delivery";
      if (sellerId) enquiry.sellerId = sellerId;
      if (sellerName) enquiry.sellerName = sellerName;
      enquiry.status = "Quoted";
      enquiry.updatedAt = nowIso;
      const negEntry: TradeNegotiationEntry = {
        id: `neg-${Date.now()}`,
        actor: "seller",
        actorName: sellerName || enquiry.sellerName,
        pricePerKg: Number(quotedPricePerKg),
        quantityKg: enquiry.quantityKg,
        message: message || `Official quotation: ₹${quotedPricePerKg}/kg (${enquiry.paymentTerms})`,
        timestamp: nowIso,
      };
      enquiry.negotiations.push(negEntry);
      await persistEnquiry(enquiry);
      await persistNegotiation(enquiry.id, negEntry, sellerId || enquiry.sellerId);
      return NextResponse.json({ success: true, enquiry });
    }

    if (action === "counter_offer") {
      const { enquiryId, actor, actorName, sellerId, sellerName, pricePerKg, quantityKg, message } = body;
      const enquiry = await findEnquiryById(String(enquiryId || ""));
      if (!enquiry) return NextResponse.json({ error: "Enquiry not found" }, { status: 404 });
      if (enquiry.status === "Contract Signed" || enquiry.status === "Rejected") {
        return NextResponse.json({ error: `Cannot negotiate an enquiry in '${enquiry.status}' status.` }, { status: 409 });
      }
      if (!pricePerKg || Number(pricePerKg) <= 0) {
        return NextResponse.json({ error: "pricePerKg must be greater than 0." }, { status: 400 });
      }

      if (actor === "seller") {
        if (sellerId) enquiry.sellerId = sellerId;
        if (sellerName) enquiry.sellerName = sellerName;
      }
      enquiry.status = "Negotiating";
      if (quantityKg) enquiry.quantityKg = Number(quantityKg);
      enquiry.quotedPricePerKg = Number(pricePerKg);
      enquiry.updatedAt = nowIso;
      const negEntry: TradeNegotiationEntry = {
        id: `neg-${Date.now()}`,
        actor: actor === "seller" ? "seller" : "buyer",
        actorName: actorName || (actor === "seller" ? enquiry.sellerName : enquiry.buyerName),
        pricePerKg: Number(pricePerKg),
        quantityKg: enquiry.quantityKg,
        message: message || `Counter-offer: ₹${pricePerKg}/kg for ${enquiry.quantityKg} kg`,
        timestamp: nowIso,
      };
      enquiry.negotiations.push(negEntry);
      await persistEnquiry(enquiry);
      await persistNegotiation(enquiry.id, negEntry, actor === "seller" ? enquiry.sellerId : enquiry.buyerId);
      return NextResponse.json({ success: true, enquiry });
    }

    if (action === "reject_enquiry") {
      const { enquiryId, actor, actorName, reason } = body;
      const enquiry = await findEnquiryById(String(enquiryId || ""));
      if (!enquiry) return NextResponse.json({ error: "Enquiry not found" }, { status: 404 });
      if (enquiry.status === "Contract Signed") {
        return NextResponse.json({ error: "Cannot reject an enquiry after contract signing." }, { status: 409 });
      }
      enquiry.status = "Rejected";
      enquiry.updatedAt = nowIso;
      const negEntry: TradeNegotiationEntry = {
        id: `neg-${Date.now()}`,
        actor: actor === "seller" ? "seller" : "buyer",
        actorName: actorName || (actor === "seller" ? enquiry.sellerName : enquiry.buyerName),
        pricePerKg: enquiry.quotedPricePerKg ?? enquiry.targetPricePerKg,
        quantityKg: enquiry.quantityKg,
        message: reason || "Enquiry rejected.",
        timestamp: nowIso,
      };
      enquiry.negotiations.push(negEntry);
      await persistEnquiry(enquiry);
      await persistNegotiation(enquiry.id, negEntry, actor === "seller" ? enquiry.sellerId : enquiry.buyerId);
      return NextResponse.json({ success: true, enquiry });
    }

    if (action === "accept_and_sign") {
      const { enquiryId, sellerId, sellerName } = body;
      const enquiry = await findEnquiryById(String(enquiryId || ""));
      if (!enquiry) return NextResponse.json({ error: "Enquiry not found" }, { status: 404 });
      if (enquiry.status === "Contract Signed") {
        return NextResponse.json({ error: "Contract already signed for this enquiry." }, { status: 409 });
      }
      if (enquiry.status === "Rejected") {
        return NextResponse.json({ error: "Cannot sign a rejected enquiry." }, { status: 409 });
      }

      if (sellerId && enquiry.sellerId === "any") enquiry.sellerId = sellerId;
      if (sellerName && (enquiry.sellerName === "Verified Grower" || enquiry.sellerName === "Verified Farmer")) {
        enquiry.sellerName = sellerName;
      }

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
      await persistEnquiry(enquiry);
      await persistContract(contract);
      await appendTransactions([
        {
          id: `tx-hold-${Date.now()}`,
          contractId: contract.id,
          enquiryId: enquiry.id,
          buyerId: contract.buyerId,
          sellerId: contract.sellerId,
          txType: "escrow_hold",
          amountINR: grossAmountINR,
          currency: "INR",
          referenceCode: contract.id,
          createdAt: nowIso,
        },
      ]);
      return NextResponse.json({ success: true, enquiry, contract });
    }

    if (action === "update_order_status") {
      const { contractId, orderStatus } = body;
      const contract = await findContractById(String(contractId || ""));
      if (!contract) return NextResponse.json({ error: "Contract not found" }, { status: 404 });
      if (orderStatus !== "Dispatched" && orderStatus !== "Delivered") {
        return NextResponse.json({ error: "Invalid order status" }, { status: 400 });
      }
      if (contract.orderStatus === "Settled") {
        return NextResponse.json({ error: "Cannot change status of a settled contract." }, { status: 409 });
      }
      contract.orderStatus = orderStatus;
      if (orderStatus === "Dispatched") contract.dispatchedAt = nowIso;
      if (orderStatus === "Delivered") contract.deliveredAt = nowIso;
      await persistContract(contract);
      return NextResponse.json({ success: true, contract });
    }

    if (action === "settle_contract") {
      const { contractId } = body;
      const contract = await findContractById(String(contractId || ""));
      if (!contract) return NextResponse.json({ error: "Contract not found" }, { status: 404 });
      if (contract.orderStatus === "Settled") {
        return NextResponse.json({ error: "Contract is already settled." }, { status: 409 });
      }
      if (contract.orderStatus !== "Delivered") {
        return NextResponse.json({ error: "Confirm delivery before releasing escrow settlement." }, { status: 409 });
      }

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
      await persistContract(contract);
      await persistSettlement(settlement);
      await appendTransactions([
        {
          id: `tx-rel-${Date.now()}`,
          contractId: contract.id,
          settlementId: settlement.id,
          buyerId: settlement.buyerId,
          sellerId: settlement.sellerId,
          txType: "escrow_release",
          amountINR: breakdown.grossAmountINR,
          currency: "INR",
          referenceCode: settlement.id,
          createdAt: nowIso,
        },
        {
          id: `tx-fee-${Date.now()}`,
          contractId: contract.id,
          settlementId: settlement.id,
          buyerId: settlement.buyerId,
          sellerId: settlement.sellerId,
          txType: "platform_fee",
          amountINR: breakdown.platformFeeINR,
          currency: "INR",
          referenceCode: settlement.id,
          createdAt: nowIso,
        },
        {
          id: `tx-pay-${Date.now()}`,
          contractId: contract.id,
          settlementId: settlement.id,
          buyerId: settlement.buyerId,
          sellerId: settlement.sellerId,
          txType: "seller_payout",
          amountINR: breakdown.netSellerPayoutINR,
          currency: "INR",
          referenceCode: settlement.id,
          createdAt: nowIso,
        },
      ]);
      return NextResponse.json({ success: true, contract, settlement });
    }

    return NextResponse.json({ error: "Unknown trade action" }, { status: 400 });
  } catch (err: any) {
    console.error("Trade POST error:", err);
    return NextResponse.json({ error: "Failed to process trade action" }, { status: 500 });
  }
}
