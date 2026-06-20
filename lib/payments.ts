/**
 * Module M — Provider-Backed Payment Math, Idempotency & Signed Webhook Verification.
 * Note: Uses hosted payment-provider checkout & settlement (no custom wallet/escrow).
 */
import crypto from "node:crypto";

export type PaymentTerm = "full" | "advance" | "balance";

export interface PaymentSplit {
  orderTotalINR: number;
  term: PaymentTerm;
  grossAmountINR: number;
  platformFeeINR: number;
  netSellerAmountINR: number;
  remainingBalanceINR: number;
}

export function computePaymentSplit(
  orderTotalINR: number,
  term: PaymentTerm = "full",
  feeRate = 0.02,
  advancePercent = 30
): PaymentSplit {
  const total = Math.max(0, Math.round(orderTotalINR));
  const advPct = Math.max(10, Math.min(90, advancePercent));
  const advanceAmount = Math.round(total * (advPct / 100));

  let grossAmountINR = total;
  let remainingBalanceINR = 0;
  if (term === "advance") {
    grossAmountINR = advanceAmount;
    remainingBalanceINR = Math.max(0, total - advanceAmount);
  } else if (term === "balance") {
    grossAmountINR = Math.max(0, total - advanceAmount);
    remainingBalanceINR = 0;
  }

  const platformFeeINR = Math.round(grossAmountINR * Math.max(0, feeRate));
  const netSellerAmountINR = Math.max(0, grossAmountINR - platformFeeINR);

  return {
    orderTotalINR: total,
    term,
    grossAmountINR,
    platformFeeINR,
    netSellerAmountINR,
    remainingBalanceINR,
  };
}

export function signWebhookPayload(rawBody: string, secret: string): string {
  return crypto.createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");
}

export function verifyWebhookSignature(
  rawBody: string,
  signatureHeader: string | null | undefined,
  secret: string
): boolean {
  if (!signatureHeader || !secret) return false;
  const expected = signWebhookPayload(rawBody, secret);
  const a = Buffer.from(signatureHeader.trim(), "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
