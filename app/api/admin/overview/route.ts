import { NextRequest, NextResponse } from "next/server";
import { requireServerAuth } from "@/lib/server-auth";

export async function GET(req: NextRequest) {
  const auth = await requireServerAuth(req, ["admin"]);
  if (!auth.ok) return auth.response;
  const services = [
    { name: "Supabase Auth & Postgres", configured: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) },
    { name: "Gemini Vision / LLM", configured: Boolean(process.env.GEMINI_API_KEY) },
    { name: "AGMARKNET Live Feed", configured: Boolean(process.env.DATA_GOV_API_KEY) },
    { name: "MSG91 SMS OTP", configured: Boolean(process.env.MSG91_AUTH_KEY && process.env.MSG91_TEMPLATE_ID) },
    { name: "Payment Gateway (Razorpay/Cashfree)", configured: Boolean(process.env.RAZORPAY_KEY_ID || process.env.CASHFREE_APP_ID) },
    { name: "Webhook HMAC Verification", configured: Boolean(process.env.PAYMENT_WEBHOOK_SECRET) },
    { name: "Sentry Error Tracking", configured: Boolean(process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN) },
    { name: "PostHog Analytics", configured: Boolean(process.env.NEXT_PUBLIC_POSTHOG_KEY) },
  ];

  return NextResponse.json({
    services,
    marketDataFreshness: {
      source: process.env.DATA_GOV_API_KEY ? "live_agmarknet" : "reference_apmc_baseline",
      status: process.env.DATA_GOV_API_KEY ? "live" : "baseline_fallback",
      checkedAt: new Date().toISOString(),
    },
    checkedAt: new Date().toISOString(),
  });
}
