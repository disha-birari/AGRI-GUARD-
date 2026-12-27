"use client";

import { useRouter } from "next/navigation";
import { Camera, ShieldCheck, AlertTriangle, Users, ArrowRight, CheckCircle2 } from "lucide-react";
import PublicShell from "@/components/PublicShell";
import { useTheme } from "@/lib/context";
import { PJS, MRP, shadow } from "@/lib/ds";

export default function PublicCropDoctorPage() {
  const { d, isDark } = useTheme();
  const router = useRouter();

  return (
    <PublicShell>
      <section style={{ maxWidth: 1120, margin: "0 auto", padding: "64px 24px" }}>
        <p style={{ fontFamily: MRP, fontWeight: 700, fontSize: 12, color: d.primary, letterSpacing: "0.08em", textTransform: "uppercase", margin: "0 0 10px" }}>
          AI Decision-Support · Not Guesswork
        </p>
        <h1 style={{ fontFamily: PJS, fontWeight: 800, fontSize: "clamp(32px, 4vw, 46px)", color: d.text, margin: "0 0 16px", letterSpacing: "-0.025em", maxWidth: 780 }}>
          Crop Doctor: Structured diagnosis with built-in safety gates.
        </h1>
        <p style={{ fontFamily: MRP, fontSize: 16.5, color: d.textSub, lineHeight: 1.7, maxWidth: 740, margin: "0 0 36px" }}>
          Upload a clear daylight photograph, select your crop, plant part, growth stage, and symptom onset. When confidence is low or context is incomplete, AgriGuard requests more photos or escalates directly to a verified agronomist.
        </p>

        {/* 4-Step Process */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))", gap: 16, marginBottom: 40 }}>
          {[
            { num: "01", title: "Crop & Context", desc: "Select crop, variety, plant part (leaf, stem, root, fruit), growth stage, and when symptoms started." },
            { num: "02", title: "Quality-Checked Photo", desc: "Image clarity, lighting, and resolution are checked before visual screening runs." },
            { num: "03", title: "Prevention First", desc: "Non-chemical sanitation and cultural practices are shown first alongside differential causes and uncertainty." },
            { num: "04", title: "Expert Escalation", desc: "Low-confidence or chemical recommendations require label, jurisdiction, and agronomist review." },
          ].map(s => (
            <div key={s.num} style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 14, padding: 22, boxShadow: shadow(isDark, 1) }}>
              <p style={{ fontFamily: PJS, fontWeight: 800, fontSize: 12, color: d.primary, margin: "0 0 8px" }}>STEP {s.num}</p>
              <h2 style={{ fontFamily: PJS, fontWeight: 700, fontSize: 17, color: d.text, margin: "0 0 6px" }}>{s.title}</h2>
              <p style={{ fontFamily: MRP, fontSize: 13.5, color: d.textSub, lineHeight: 1.55, margin: 0 }}>{s.desc}</p>
            </div>
          ))}
        </div>

        {/* Safety & CTA Banner */}
        <div style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 16, padding: 28, display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 20 }}>
          <div style={{ maxWidth: 640 }}>
            <div style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "4px 10px", borderRadius: 6, background: "rgba(194,65,12,0.1)", color: d.accent, fontFamily: PJS, fontWeight: 700, fontSize: 11.5, marginBottom: 10 }}>
              <AlertTriangle size={13} /> Safety Guardrail Active
            </div>
            <h2 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 22, color: d.text, margin: "0 0 10px" }}>
              Ready to scan your crop?
            </h2>
            <div style={{ display: "flex", flexDirection: "column", gap: 6, fontFamily: MRP, fontSize: 13.5, color: d.textSub }}>
              <span style={{ display: "flex", alignItems: "center", gap: 6 }}><CheckCircle2 size={14} color={d.primary} /> Saves full scan history and follow-up outcomes to your farm ledger</span>
              <span style={{ display: "flex", alignItems: "center", gap: 6 }}><Users size={14} color={d.primary} /> One-click escalation to certified agronomists when uncertain</span>
              <span style={{ display: "flex", alignItems: "center", gap: 6 }}><ShieldCheck size={14} color={d.primary} /> Includes PPE and Pre-Harvest Interval (PHI) safety reminders</span>
            </div>
          </div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button
              onClick={() => router.push("/login")}
              style={{ padding: "13px 22px", borderRadius: 9, border: "none", background: d.accent, color: "#fff", fontFamily: PJS, fontWeight: 700, fontSize: 14.5, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 7 }}
            >
              <Camera size={16} /> Sign in to Scan <ArrowRight size={15} />
            </button>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
