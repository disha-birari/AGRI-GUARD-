"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Leaf, Mail, ArrowLeft, CheckCircle2 } from "lucide-react";
import { useTheme } from "@/lib/context";
import { supabase } from "@/lib/supabase";
import { PJS, MRP, shadow } from "@/lib/ds";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const { isDark, d } = useTheme();
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState("");

  const primaryBtn = isDark ? "#34d399" : "#166534";
  const primaryText = isDark ? "#052e16" : "#ffffff";

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (!email.trim()) {
      setError("Please enter your registered email address.");
      return;
    }
    setLoading(true);
    try {
      if (supabase) {
        const { error: resetErr } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/login`,
        });
        if (resetErr) throw resetErr;
        setNotice("Password recovery link sent. Check your inbox and spam folder.");
      } else {
        setNotice("Supabase Auth is not configured in this local demo environment. Password reset emails require active Supabase keys.");
      }
      setSubmitted(true);
    } catch (err: any) {
      setError(err.message || "Could not send recovery email.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: d.bg, padding: 20 }}>
      <div style={{ width: "100%", maxWidth: 440, background: d.card, border: `1px solid ${d.border}`, borderRadius: 16, padding: 30, boxShadow: shadow(isDark, 2) }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 22 }}>
          <div style={{ width: 34, height: 34, borderRadius: 8, background: "#166534", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Leaf size={17} color="#fff" />
          </div>
          <span style={{ fontFamily: PJS, fontWeight: 800, fontSize: 18, color: d.text }}>AgriGuard</span>
        </div>

        <h1 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 22, color: d.text, margin: "0 0 6px" }}>
          Reset your password
        </h1>
        <p style={{ fontFamily: MRP, fontSize: 13.5, color: d.textMuted, margin: "0 0 22px", lineHeight: 1.55 }}>
          Enter the email linked to your AgriGuard account and we will send a recovery link.
        </p>

        {submitted ? (
          <div style={{ padding: 16, borderRadius: 12, background: isDark ? "rgba(52,211,153,0.12)" : "#dcfce7", border: `1px solid ${primaryBtn}`, marginBottom: 20 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
              <CheckCircle2 size={16} color={primaryBtn} />
              <strong style={{ fontFamily: PJS, fontSize: 14, color: d.text }}>Recovery request received</strong>
            </div>
            <p style={{ fontFamily: MRP, fontSize: 12.5, color: d.textSub, margin: 0 }}>{notice}</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div>
              <label style={{ fontFamily: MRP, fontWeight: 600, fontSize: 12.5, color: d.textSub, display: "block", marginBottom: 6 }}>
                Registered Email
              </label>
              <div style={{ position: "relative" }}>
                <Mail size={15} color={d.textMuted} style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)" }} />
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="farmer@agriguard.in"
                  style={{ width: "100%", padding: "12px 14px 12px 36px", borderRadius: 9, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontFamily: MRP, fontSize: 14, outline: "none", boxSizing: "border-box" }}
                />
              </div>
            </div>
            {error && <p style={{ fontFamily: MRP, fontSize: 12.5, color: "#b91c1c", margin: 0 }}>{error}</p>}
            <button
              type="submit"
              disabled={loading}
              style={{ width: "100%", padding: 12, borderRadius: 9, border: "none", background: primaryBtn, color: primaryText, fontFamily: PJS, fontWeight: 700, fontSize: 14, cursor: loading ? "not-allowed" : "pointer" }}
            >
              {loading ? "Sending link…" : "Send Recovery Link"}
            </button>
          </form>
        )}

        <button
          onClick={() => router.push("/login")}
          style={{ marginTop: 18, display: "inline-flex", alignItems: "center", gap: 6, background: "transparent", border: "none", color: primaryBtn, fontFamily: PJS, fontWeight: 700, fontSize: 13, cursor: "pointer", padding: 0 }}
        >
          <ArrowLeft size={14} /> Back to sign in
        </button>
      </div>
    </div>
  );
}
