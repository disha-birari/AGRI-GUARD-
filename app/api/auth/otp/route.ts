import { randomInt, timingSafeEqual } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { normalizeIndianPhone } from "@/lib/identity";
import { enforceRateLimit } from "@/lib/rate-limit";

// In-memory OTP store (TTL 5 minutes). In production, use Supabase Auth SMS / MSG91 / Redis.
const otpStore = new Map<string, { code: string; expiresAt: number; attempts: number }>();

export async function POST(req: NextRequest) {
  const limited = enforceRateLimit(req, { scope: "otp", limit: 5, windowMs: 60_000 });
  if (limited) return limited;
  try {
    const body = await req.json();
    const action = String(body.action || "send");
    const phone = normalizeIndianPhone(String(body.phone || ""));

    if (!phone) {
      return NextResponse.json(
        { error: "Enter a valid 10-digit Indian mobile number (starting with 6-9)." },
        { status: 400 }
      );
    }

    if (action === "send") {
      const msg91Key = process.env.MSG91_AUTH_KEY;
      const msg91Template = process.env.MSG91_TEMPLATE_ID;
      const now = Date.now();
      for (const [k, v] of otpStore.entries()) {
        if (now > v.expiresAt) otpStore.delete(k);
      }
      const code = String(randomInt(100000, 1000000));
      otpStore.set(phone, { code, expiresAt: now + 5 * 60 * 1000, attempts: 0 });

      if (msg91Key && msg91Template) {
        try {
          const res = await fetch("https://control.msg91.com/api/v5/otp", {
            method: "POST",
            headers: { "Content-Type": "application/json", authkey: msg91Key },
            body: JSON.stringify({
              template_id: msg91Template,
              mobile: phone.replace("+", ""),
              otp: code,
            }),
          });
          if (res.ok) {
            return NextResponse.json({
              success: true,
              phone,
              provider: "msg91",
              message: `OTP sent via SMS to ${phone}.`,
            });
          }
        } catch {
          // Fall through to honest error if SMS provider unreachable
        }
        return NextResponse.json(
          { error: "SMS provider is temporarily unavailable. Please try again." },
          { status: 502 }
        );
      }

      // Never expose preview OTP in production when SMS provider is missing
      if (process.env.NODE_ENV === "production") {
        otpStore.delete(phone);
        return NextResponse.json(
          { error: "SMS OTP service is not configured." },
          { status: 503 }
        );
      }

      // Honest demo mode only in non-production dev/test environments
      return NextResponse.json({
        success: true,
        phone,
        provider: "demo_otp",
        demoOtp: code,
        message: "SMS provider not configured (MSG91_AUTH_KEY missing). Use the preview OTP for local testing.",
      });
    }

    if (action === "verify") {
      const submitted = String(body.otp || "").trim();
      if (!/^\d{6}$/.test(submitted)) {
        return NextResponse.json({ error: "Enter a valid 6-digit OTP code." }, { status: 400 });
      }
      const record = otpStore.get(phone);
      if (!record || Date.now() > record.expiresAt) {
        otpStore.delete(phone);
        return NextResponse.json({ error: "OTP expired or not requested. Please resend." }, { status: 400 });
      }
      if (record.attempts >= 5) {
        otpStore.delete(phone);
        return NextResponse.json({ error: "Too many invalid attempts. Request a new OTP." }, { status: 429 });
      }
      const expectedBuf = Buffer.from(record.code, "utf8");
      const submittedBuf = Buffer.from(submitted, "utf8");
      const isMatch =
        expectedBuf.length === submittedBuf.length &&
        timingSafeEqual(expectedBuf, submittedBuf);
      if (!isMatch) {
        record.attempts += 1;
        return NextResponse.json({ error: "Incorrect OTP code. Please try again." }, { status: 400 });
      }
      otpStore.delete(phone);
      return NextResponse.json({
        success: true,
        phone,
        phoneVerified: true,
        message: "Mobile number verified successfully.",
      });
    }

    return NextResponse.json({ error: "Unknown action. Use 'send' or 'verify'." }, { status: 400 });
  } catch (err) {
    console.error("OTP API error:", err);
    return NextResponse.json({ error: "Failed to process OTP request." }, { status: 500 });
  }
}
