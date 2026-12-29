import { NextRequest, NextResponse } from "next/server";
import { computePaymentSplit, verifyWebhookSignature, type PaymentTerm } from "@/lib/payments";
import { requireServerAuth } from "@/lib/server-auth";

interface PaymentRecord {
  id: string;
  orderId: string;
  payerId: string;
  payeeId: string;
  idempotencyKey: string;
  provider: "razorpay" | "cashfree" | "sandbox";
  term: PaymentTerm;
  grossAmountINR: number;
  platformFeeINR: number;
  netSellerAmountINR: number;
  remainingBalanceINR: number;
  status: "created" | "pending" | "webhook_verified_paid" | "failed" | "refunded";
  createdAt: string;
}

interface FinancialEvent {
  id: string;
  entityType: string;
  entityId: string;
  eventType: string;
  amountINR?: number;
  idempotencyKey?: string;
  createdAt: string;
}

const paymentsStore: PaymentRecord[] = [];
const byIdempotencyKey = new Map<string, PaymentRecord>();
const eventLog: FinancialEvent[] = [];
const disputesStore: any[] = [];
const invoicesStore: any[] = [];

function logEvent(e: Omit<FinancialEvent, "id" | "createdAt">) {
  eventLog.unshift({
    id: `fev-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    createdAt: new Date().toISOString(),
    ...e,
  });
}

export async function GET(req: NextRequest) {
  const auth = await requireServerAuth(req);
  if (!auth.ok) return auth.response;
  return NextResponse.json({
    payments: paymentsStore,
    invoices: invoicesStore,
    disputes: disputesStore,
    events: eventLog,
    note: "Uses payment-provider hosted checkout & signed webhooks (no custom wallet/escrow).",
  });
}

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const body = JSON.parse(rawBody || "{}");
    const action = String(body.action || "");
    const nowIso = new Date().toISOString();

    if (action === "create_payment_order") {
      const auth = await requireServerAuth(req);
      if (!auth.ok) return auth.response;
      const idempotencyKey = String(body.idempotencyKey || "").trim();
      if (!idempotencyKey) {
        return NextResponse.json({ error: "idempotencyKey is required." }, { status: 400 });
      }
      const existing = byIdempotencyKey.get(idempotencyKey);
      if (existing) {
        return NextResponse.json({ success: true, duplicate: true, payment: existing });
      }
      const orderTotal = Number(body.orderTotalINR);
      if (!Number.isFinite(orderTotal) || orderTotal <= 0) {
        return NextResponse.json({ error: "orderTotalINR must be > 0." }, { status: 400 });
      }
      const term = (body.term === "advance" || body.term === "balance" ? body.term : "full") as PaymentTerm;
      const split = computePaymentSplit(orderTotal, term, 0.02, Number(body.advancePercent || 30));
      const payment: PaymentRecord = {
        id: `PAY-${Date.now().toString().slice(-6)}`,
        orderId: String(body.orderId || "ORD-UNKNOWN"),
        payerId: auth.user.mode === "supabase" ? auth.user.id : String(body.payerId || auth.user.id),
        payeeId: String(body.payeeId || "seller-guest"),
        idempotencyKey,
        provider: process.env.RAZORPAY_KEY_ID ? "razorpay" : process.env.CASHFREE_APP_ID ? "cashfree" : "sandbox",
        term,
        grossAmountINR: split.grossAmountINR,
        platformFeeINR: split.platformFeeINR,
        netSellerAmountINR: split.netSellerAmountINR,
        remainingBalanceINR: split.remainingBalanceINR,
        status: "created",
        createdAt: nowIso,
      };
      paymentsStore.unshift(payment);
      byIdempotencyKey.set(idempotencyKey, payment);
      logEvent({ entityType: "payment", entityId: payment.id, eventType: "payment_order_created", amountINR: payment.grossAmountINR, idempotencyKey });
      return NextResponse.json({ success: true, payment });
    }

    if (action === "webhook_confirm") {
      const secret = process.env.PAYMENT_WEBHOOK_SECRET;
      const sig = req.headers.get("x-webhook-signature");
      if (secret && !verifyWebhookSignature(rawBody, sig, secret)) {
        return NextResponse.json({ error: "Invalid webhook signature." }, { status: 401 });
      }
      const payment = paymentsStore.find(p => p.id === body.paymentId);
      if (!payment) return NextResponse.json({ error: "Payment not found." }, { status: 404 });
      if (payment.status === "webhook_verified_paid") {
        return NextResponse.json({ success: true, duplicate: true, payment });
      }
      payment.status = "webhook_verified_paid";
      const invoice = {
        invoiceNumber: `INV-${nowIso.slice(0, 10).replace(/-/g, "")}-${payment.id}`,
        orderId: payment.orderId,
        paymentId: payment.id,
        subtotalINR: payment.netSellerAmountINR,
        platformFeeINR: payment.platformFeeINR,
        totalINR: payment.grossAmountINR,
        issuedAt: nowIso,
      };
      invoicesStore.unshift(invoice);
      logEvent({ entityType: "payment", entityId: payment.id, eventType: "webhook_verified_paid", amountINR: payment.grossAmountINR });
      return NextResponse.json({ success: true, payment, invoice });
    }

    if (action === "create_dispute") {
      if (!body.orderId || !body.reason) {
        return NextResponse.json({ error: "orderId and reason required." }, { status: 400 });
      }
      const dispute = {
        id: `DSP-${Date.now().toString().slice(-6)}`,
        orderId: String(body.orderId),
        raisedBy: String(body.raisedBy || "user-guest"),
        reason: String(body.reason),
        details: String(body.details || ""),
        evidenceUrls: Array.isArray(body.evidenceUrls) ? body.evidenceUrls : [],
        status: "open",
        createdAt: nowIso,
      };
      disputesStore.unshift(dispute);
      logEvent({ entityType: "dispute", entityId: dispute.id, eventType: "dispute_opened" });
      return NextResponse.json({ success: true, dispute });
    }

    if (action === "resolve_dispute") {
      const dispute = disputesStore.find(d => d.id === body.disputeId);
      if (!dispute) return NextResponse.json({ error: "Dispute not found." }, { status: 404 });
      if (!body.resolutionNotes) return NextResponse.json({ error: "resolutionNotes required." }, { status: 400 });
      dispute.status = body.status || "resolved_release";
      dispute.resolutionNotes = String(body.resolutionNotes);
      dispute.resolvedAt = nowIso;
      logEvent({ entityType: "dispute", entityId: dispute.id, eventType: `dispute_${dispute.status}` });
      return NextResponse.json({ success: true, dispute });
    }

    return NextResponse.json({ error: "Unknown payment action." }, { status: 400 });
  } catch (err) {
    console.error("Payments POST error:", err);
    return NextResponse.json({ error: "Failed to process payment request." }, { status: 500 });
  }
}
