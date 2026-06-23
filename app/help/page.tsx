"use client";

import { useState, type FormEvent } from "react";
import { HelpCircle, BookOpen, MessageSquare, CheckCircle2 } from "lucide-react";
import PublicShell from "@/components/PublicShell";
import { useTheme } from "@/lib/context";
import { PJS, MRP, shadow } from "@/lib/ds";
import { toast } from "sonner";

const FAQS = [
  {
    q: "How do I get verified as a buyer, input seller, or agronomist?",
    a: "Sign up, select your roles, verify your mobile number via OTP, and upload your GSTIN/dealer licence or degree certificate in the Verification Center for admin review.",
  },
  {
    q: "Why does Crop Doctor ask for more photos or escalate to an expert?",
    a: "When lighting, focus, or confidence is insufficient, AgriGuard refuses to guess a chemical treatment and routes the case to a certified agronomist.",
  },
  {
    q: "Are PMFBY crop loss calculations official payouts?",
    a: "No. In-app estimates are indicative only. Official PMFBY claims require timely intimation and state Crop Cutting Experiment (CCE) / surveyor verification.",
  },
];

export default function HelpPage() {
  const { d, isDark } = useTheme();
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [issue, setIssue] = useState("");
  const [sent, setSent] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!issue.trim()) return;
    setSent(true);
    toast.success("Issue report recorded. Our operations team will review it.");
  };

  return (
    <PublicShell>
      <section style={{ maxWidth: 1120, margin: "0 auto", padding: "64px 24px" }}>
        <p style={{ fontFamily: MRP, fontWeight: 700, fontSize: 12, color: d.primary, letterSpacing: "0.08em", textTransform: "uppercase", margin: "0 0 10px" }}>
          Help & Support
        </p>
        <h1 style={{ fontFamily: PJS, fontWeight: 800, fontSize: "clamp(32px, 4vw, 44px)", color: d.text, margin: "0 0 14px" }}>
          Tutorials, FAQs & Issue Reporting
        </h1>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 20, marginTop: 32 }}>
          {/* Quick Tutorials & FAQs */}
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 14, padding: 22, boxShadow: shadow(isDark, 1) }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
                <BookOpen size={17} color={d.primary} />
                <h2 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 17, color: d.text, margin: 0 }}>Quick-Start Guides</h2>
              </div>
              <ul style={{ margin: 0, paddingLeft: 18, fontFamily: MRP, fontSize: 13.5, color: d.textSub, lineHeight: 1.7 }}>
                <li>Register & verify your phone or business licence in <strong>Verification Center</strong>.</li>
                <li>Publish harvest lots or bulk RFQs on the <strong>B2B Marketplace</strong>.</li>
                <li>Check <strong>Mandi Prices</strong> net realisation before dispatching produce.</li>
              </ul>
            </div>

            <div style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 14, padding: 22, boxShadow: shadow(isDark, 1) }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
                <HelpCircle size={17} color={d.primary} />
                <h2 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 17, color: d.text, margin: 0 }}>Frequently Asked Questions</h2>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {FAQS.map(f => (
                  <div key={f.q}>
                    <p style={{ fontFamily: PJS, fontWeight: 700, fontSize: 13.5, color: d.text, margin: "0 0 3px" }}>{f.q}</p>
                    <p style={{ fontFamily: MRP, fontSize: 13, color: d.textSub, margin: 0, lineHeight: 1.5 }}>{f.a}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Contact & Issue Reporting */}
          <div style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 14, padding: 24, boxShadow: shadow(isDark, 1), height: "fit-content" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
              <MessageSquare size={17} color={d.accent} />
              <h2 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 18, color: d.text, margin: 0 }}>Contact & Report an Issue</h2>
            </div>
            {sent ? (
              <div style={{ padding: 16, borderRadius: 10, background: `${d.primary}15`, border: `1px solid ${d.primary}`, display: "flex", alignItems: "center", gap: 8 }}>
                <CheckCircle2 size={18} color={d.primary} />
                <span style={{ fontFamily: MRP, fontSize: 13.5, color: d.text }}>Thank you — your report has been logged for review.</span>
              </div>
            ) : (
              <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <input required value={name} onChange={e => setName(e.target.value)} placeholder="Your name" style={{ padding: "10px 12px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontSize: 13.5 }} />
                <input required value={contact} onChange={e => setContact(e.target.value)} placeholder="Email or phone number" style={{ padding: "10px 12px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontSize: 13.5 }} />
                <textarea required rows={4} value={issue} onChange={e => setIssue(e.target.value)} placeholder="Describe the issue, order ID, or feedback..." style={{ padding: "10px 12px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontSize: 13.5 }} />
                <button type="submit" style={{ padding: 12, borderRadius: 8, border: "none", background: d.accent, color: "#fff", fontFamily: PJS, fontWeight: 700, fontSize: 14, cursor: "pointer" }}>
                  Submit Report
                </button>
              </form>
            )}
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
