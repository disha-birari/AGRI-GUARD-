"use client";

import { useRouter } from "next/navigation";
import { ShieldCheck, Users, Handshake, Sprout, ArrowRight, CheckCircle2 } from "lucide-react";
import PublicShell from "@/components/PublicShell";
import { useTheme } from "@/lib/context";
import { PJS, MRP, shadow } from "@/lib/ds";

export default function AboutPage() {
  const { d, isDark } = useTheme();
  const router = useRouter();

  return (
    <PublicShell>
      <section style={{ maxWidth: 1120, margin: "0 auto", padding: "64px 24px" }}>
        <p style={{ fontFamily: MRP, fontWeight: 700, fontSize: 12, color: d.primary, letterSpacing: "0.08em", textTransform: "uppercase", margin: "0 0 10px" }}>
          About AgriGuard
        </p>
        <h1 style={{ fontFamily: PJS, fontWeight: 800, fontSize: "clamp(32px, 4vw, 46px)", color: d.text, margin: "0 0 16px", letterSpacing: "-0.025em", maxWidth: 780 }}>
          Built for trustworthy agricultural trade and verified farm guidance.
        </h1>
        <p style={{ fontFamily: MRP, fontSize: 16.5, color: d.textSub, lineHeight: 1.7, maxWidth: 740, margin: "0 0 44px" }}>
          AgriGuard connects Indian farmers, FPOs, commercial buyers, input dealers, logistics providers, and certified agronomists on one transparent platform—pairing conservative AI decision-support with verified identity and document workflows.
        </p>

        {/* Mission, Team, Partners, Trust */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 18, marginBottom: 48 }}>
          {[
            {
              icon: Sprout,
              title: "Our Mission",
              desc: "Eliminate distress mandi selling and unsafe guesswork by giving growers verified agronomic advice, direct B2B market access, and transparent cost/realisation tools.",
            },
            {
              icon: Users,
              title: "Multidisciplinary Team",
              desc: "Agronomy researchers, full-stack engineers, and regional language specialists building accessible, offline-ready tools in 9 Indian languages.",
            },
            {
              icon: Handshake,
              title: "Ecosystem Partners",
              desc: "Designed to align with ICAR crop protection standards, AGMARKNET / e-NAM market feeds, PMFBY insurance guidelines, and FPO aggregation networks.",
            },
            {
              icon: ShieldCheck,
              title: "Verification & Trust",
              desc: "Multi-tier identity checks (Phone OTP, GSTIN/trade licences, FPO registration, agronomist degrees) gate sensitive actions like large orders and expert advice.",
            },
          ].map(item => (
            <div key={item.title} style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 14, padding: 24, boxShadow: shadow(isDark, 1) }}>
              <div style={{ width: 40, height: 40, borderRadius: 9, background: `${d.primary}15`, display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 14 }}>
                <item.icon size={19} color={d.primary} />
              </div>
              <h2 style={{ fontFamily: PJS, fontWeight: 700, fontSize: 18, color: d.text, margin: "0 0 8px" }}>{item.title}</h2>
              <p style={{ fontFamily: MRP, fontSize: 14, color: d.textSub, lineHeight: 1.6, margin: 0 }}>{item.desc}</p>
            </div>
          ))}
        </div>

        {/* Trust Safeguards */}
        <div style={{ background: d.bgAlt, border: `1px solid ${d.border}`, borderRadius: 16, padding: 28, display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 20 }}>
          <div style={{ maxWidth: 660 }}>
            <h2 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 22, color: d.text, margin: "0 0 12px" }}>
              Our Safety & Verification Commitments
            </h2>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {[
                "No unverified chemical pesticide prescriptions—unknown or low-confidence cases escalate to certified agronomists.",
                "No custom wallet/escrow—payments use supported provider checkouts and signed server-side webhooks.",
                "Strict Row-Level Security (RLS) isolates personal farm, soil, and trade records per user.",
              ].map(point => (
                <div key={point} style={{ display: "flex", alignItems: "center", gap: 8, fontFamily: MRP, fontSize: 14, color: d.textSub }}>
                  <CheckCircle2 size={16} color={d.primary} style={{ flexShrink: 0 }} /> {point}
                </div>
              ))}
            </div>
          </div>
          <button
            onClick={() => router.push("/signup")}
            style={{ padding: "13px 22px", borderRadius: 9, border: "none", background: d.accent, color: "#fff", fontFamily: PJS, fontWeight: 700, fontSize: 14.5, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 7 }}
          >
            Join AgriGuard <ArrowRight size={15} />
          </button>
        </div>
      </section>
    </PublicShell>
  );
}
