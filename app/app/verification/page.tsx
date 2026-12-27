"use client";

import { useState, useEffect } from "react";
import { ShieldCheck, PhoneCall, Upload, AlertTriangle, CheckCircle2, XCircle, Clock } from "lucide-react";
import { useAuth, useTheme } from "@/lib/context";
import { PJS, MRP, shadow } from "@/lib/ds";
import {
  canPerformSensitiveAction,
  computeProfileCompletion,
  type AppRole,
  type VerificationBadges,
  type VerificationDocRecord,
} from "@/lib/identity";
import { toast } from "sonner";

export default function VerificationCenterPage() {
  const { user } = useAuth();
  const { d, isDark } = useTheme();

  const [docs, setDocs] = useState<VerificationDocRecord[]>([]);
  const [badges, setBadges] = useState<VerificationBadges>({
    phoneVerified: false,
    businessVerified: false,
    expertVerified: false,
    fpoVerified: false,
  });
  const [expiring, setExpiring] = useState<(VerificationDocRecord & { daysUntilExpiry: number; expired: boolean })[]>([]);

  // OTP state
  const [phoneInput, setPhoneInput] = useState(user?.phone || "");
  const [otpInput, setOtpInput] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [previewOtp, setPreviewOtp] = useState("");

  // Upload form
  const [roleScope, setRoleScope] = useState<VerificationDocRecord["roleScope"]>(
    user?.role === "buyer" ? "buyer" : user?.role === "expert" ? "agronomist" : "input_seller"
  );
  const [docType, setDocType] = useState("GSTIN Certificate / Trade Licence");
  const [expiresAt, setExpiresAt] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const primaryBtn = isDark ? "#34d399" : "#166534";
  const primaryText = isDark ? "#052e16" : "#ffffff";

  const loadVerification = async () => {
    const uid = user?.id || "guest";
    try {
      const res = await fetch(`/api/verification?userId=${encodeURIComponent(uid)}`);
      if (res.ok) {
        const json = await res.json();
        setDocs(json.documents || []);
        if (json.badges) setBadges(json.badges);
        setExpiring(json.expiringDocuments || []);
      }
    } catch {
      // Ignore load error
    }
  };

  useEffect(() => {
    loadVerification();
  }, [user?.id]);

  const mappedRole: AppRole = user?.role === "expert" ? "agronomist" : (user?.role as AppRole) || "farmer";
  const completion = computeProfileCompletion({
    roles: [mappedRole],
    name: user?.name,
    phone: phoneInput || user?.phone,
    phoneVerified: badges.phoneVerified,
    state: user?.state,
    district: user?.district,
    village: user?.village,
    farmSize: user?.farmSize,
    crops: user?.crops,
    docsSubmitted: docs.length,
  });

  const handleSendOtp = async () => {
    const res = await fetch("/api/auth/otp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "send", phone: phoneInput }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast.error(json.error || "Could not send OTP.");
      return;
    }
    setOtpSent(true);
    setPreviewOtp(json.demoOtp || "");
    toast.success(json.message);
  };

  const handleVerifyOtp = async () => {
    const res = await fetch("/api/auth/otp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "verify", phone: phoneInput, otp: otpInput }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast.error(json.error || "OTP verification failed.");
      return;
    }
    await fetch("/api/verification", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "mark_phone_verified", userId: user?.id || "guest" }),
    });
    toast.success("Phone verified!");
    setOtpSent(false);
    setOtpInput("");
    loadVerification();
  };

  const handleSubmitDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      toast.error("Please choose a document file (PDF/JPG/PNG).");
      return;
    }
    const res = await fetch("/api/verification", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "submit_document",
        userId: user?.id || "guest",
        userName: user?.name,
        roleScope,
        docType,
        fileName: selectedFile.name,
        expiresAt: expiresAt || null,
      }),
    });
    if (res.ok) {
      toast.success("Document submitted for admin review.");
      setSelectedFile(null);
      setExpiresAt("");
      loadVerification();
    } else {
      const err = await res.json().catch(() => ({}));
      toast.error(err.error || "Upload failed.");
    }
  };

  const statusColor: Record<string, string> = {
    approved: "#15803d",
    pending: "#b45309",
    rejected: "#b91c1c",
    needs_correction: "#c2410c",
  };

  return (
    <div>
      <div style={{ marginBottom: 22 }}>
        <h1 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 25, color: d.text, margin: "0 0 4px" }}>
          Identity & Verification Center
        </h1>
        <p style={{ fontFamily: MRP, fontSize: 13.5, color: d.textMuted, margin: 0 }}>
          Verify your phone number and business or expert credentials to unlock listings, large orders, and advisory privileges.
        </p>
      </div>

      {/* Profile Completion Meter */}
      <div style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 14, padding: 20, marginBottom: 18, boxShadow: shadow(isDark, 1) }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
          <span style={{ fontFamily: PJS, fontWeight: 700, fontSize: 15, color: d.text }}>Profile Completion</span>
          <span style={{ fontFamily: PJS, fontWeight: 800, fontSize: 18, color: primaryBtn }}>{completion.percent}%</span>
        </div>
        <div style={{ width: "100%", height: 8, borderRadius: 999, background: d.bgAlt, overflow: "hidden", marginBottom: 10 }}>
          <div style={{ width: `${completion.percent}%`, height: "100%", background: primaryBtn, borderRadius: 999, transition: "width 0.25s" }} />
        </div>
        {completion.missing.length > 0 && (
          <p style={{ fontFamily: MRP, fontSize: 12, color: d.textMuted, margin: 0 }}>
            Still needed: {completion.missing.join(" · ")}
          </p>
        )}
      </div>

      {/* Badges & Action Readiness */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 12, marginBottom: 18 }}>
        {[
          { label: "Phone Verified", ok: badges.phoneVerified },
          { label: "Business Verified", ok: badges.businessVerified },
          { label: "Expert Credentials Verified", ok: badges.expertVerified },
          { label: "FPO Verified", ok: badges.fpoVerified },
        ].map(b => (
          <div key={b.label} style={{ background: d.card, border: `1px solid ${b.ok ? primaryBtn : d.border}`, borderRadius: 12, padding: 14, display: "flex", alignItems: "center", gap: 10 }}>
            {b.ok ? <CheckCircle2 size={18} color={primaryBtn} /> : <Clock size={18} color={d.textMuted} />}
            <div>
              <p style={{ fontFamily: PJS, fontWeight: 700, fontSize: 13, color: d.text, margin: 0 }}>{b.label}</p>
              <p style={{ fontFamily: MRP, fontSize: 11.5, color: b.ok ? primaryBtn : d.textMuted, margin: 0 }}>
                {b.ok ? "Verified" : "Not verified yet"}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Expiry Reminders */}
      {expiring.length > 0 && (
        <div style={{ padding: 14, borderRadius: 12, background: "rgba(194,65,12,0.08)", border: "1px solid rgba(194,65,12,0.3)", marginBottom: 18 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
            <AlertTriangle size={16} color="#c2410c" />
            <strong style={{ fontFamily: PJS, fontSize: 13.5, color: "#c2410c" }}>Document Expiry Reminder</strong>
          </div>
          {expiring.map(doc => (
            <p key={doc.id} style={{ fontFamily: MRP, fontSize: 12.5, color: d.text, margin: "2px 0" }}>
              {doc.docType} ({doc.fileName}): {doc.expired ? "Expired" : `Expires in ${doc.daysUntilExpiry} day(s)`} ({doc.expiresAt}).
            </p>
          ))}
        </div>
      )}

      {/* Sensitive Action Readiness */}
      <div style={{ background: d.bgAlt, border: `1px solid ${d.border}`, borderRadius: 12, padding: 16, marginBottom: 18 }}>
        <p style={{ fontFamily: PJS, fontWeight: 700, fontSize: 13.5, color: d.text, margin: "0 0 10px" }}>Sensitive Action Permissions</p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 10 }}>
          {([
            { id: "post_listing", label: "Post Marketplace Listings" },
            { id: "place_large_order", label: "Place Large Commercial Orders" },
            { id: "provide_expert_advice", label: "Issue Expert Advice" },
          ] as const).map(a => {
            const check = canPerformSensitiveAction(a.id, badges);
            return (
              <div key={a.id} style={{ padding: 10, borderRadius: 8, background: d.card, border: `1px solid ${d.border}` }}>
                <p style={{ fontFamily: PJS, fontWeight: 700, fontSize: 12.5, color: check.allowed ? primaryBtn : d.text, margin: "0 0 3px" }}>
                  {check.allowed ? "✓ " : "🔒 "}{a.label}
                </p>
                <p style={{ fontFamily: MRP, fontSize: 11.5, color: d.textMuted, margin: 0 }}>
                  {check.allowed ? "Unlocked" : check.reason}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Two-Column Forms */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 16, marginBottom: 20 }}>
        {/* Phone OTP Verification */}
        <div style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 14, padding: 20 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
            <PhoneCall size={17} color={primaryBtn} />
            <h2 style={{ fontFamily: PJS, fontWeight: 700, fontSize: 16, color: d.text, margin: 0 }}>Phone & OTP Verification</h2>
          </div>
          <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
            <input
              type="tel"
              value={phoneInput}
              onChange={e => setPhoneInput(e.target.value)}
              placeholder="+91 98765 43210"
              style={{ flex: 1, padding: "10px 12px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontFamily: MRP, fontSize: 13.5 }}
            />
            <button onClick={handleSendOtp} style={{ padding: "10px 14px", borderRadius: 8, border: "none", background: primaryBtn, color: primaryText, fontFamily: PJS, fontWeight: 700, fontSize: 12.5, cursor: "pointer" }}>
              Send OTP
            </button>
          </div>
          {otpSent && (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {previewOtp && (
                <p style={{ fontFamily: MRP, fontSize: 12, color: "#b45309", margin: 0 }}>
                  Demo preview OTP (SMS provider not configured): <strong>{previewOtp}</strong>
                </p>
              )}
              <div style={{ display: "flex", gap: 8 }}>
                <input
                  value={otpInput}
                  onChange={e => setOtpInput(e.target.value)}
                  placeholder="6-digit OTP"
                  style={{ flex: 1, padding: "10px 12px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontFamily: MRP, fontSize: 13.5 }}
                />
                <button onClick={handleVerifyOtp} style={{ padding: "10px 16px", borderRadius: 8, border: "none", background: primaryBtn, color: primaryText, fontFamily: PJS, fontWeight: 700, fontSize: 12.5, cursor: "pointer" }}>
                  Verify
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Document Upload */}
        <form onSubmit={handleSubmitDoc} style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 14, padding: 20, display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 2 }}>
            <Upload size={17} color={primaryBtn} />
            <h2 style={{ fontFamily: PJS, fontWeight: 700, fontSize: 16, color: d.text, margin: 0 }}>Upload Verification Document</h2>
          </div>
          <select value={roleScope} onChange={e => setRoleScope(e.target.value as any)} style={{ padding: "9px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontFamily: MRP, fontSize: 13 }}>
            <option value="buyer">Buyer (GSTIN / Trade Licence)</option>
            <option value="input_seller">Agri-Input Seller (Dealer Licence)</option>
            <option value="equipment_provider">Equipment Provider (Business / RC Proof)</option>
            <option value="agronomist">Agronomist (Degree / Accreditation)</option>
            <option value="fpo">FPO / Cooperative (Registration / CIN)</option>
          </select>
          <input value={docType} onChange={e => setDocType(e.target.value)} placeholder="Document Type" style={{ padding: "9px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontFamily: MRP, fontSize: 13 }} />
          <input type="date" value={expiresAt} onChange={e => setExpiresAt(e.target.value)} aria-label="Document expiry date" style={{ padding: "9px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontFamily: MRP, fontSize: 13 }} />
          <input type="file" accept=".pdf,image/*" onChange={e => setSelectedFile(e.target.files?.[0] || null)} style={{ fontFamily: MRP, fontSize: 12.5, color: d.textSub }} />
          <button type="submit" style={{ padding: "10px 14px", borderRadius: 8, border: "none", background: primaryBtn, color: primaryText, fontFamily: PJS, fontWeight: 700, fontSize: 13, cursor: "pointer" }}>
            Submit for Admin Review
          </button>
        </form>
      </div>

      {/* Submitted Documents Status */}
      <div style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 14, padding: 20 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
          <ShieldCheck size={17} color={primaryBtn} />
          <h2 style={{ fontFamily: PJS, fontWeight: 700, fontSize: 16, color: d.text, margin: 0 }}>Submitted Documents ({docs.length})</h2>
        </div>
        {docs.length === 0 ? (
          <p style={{ fontFamily: MRP, fontSize: 13, color: d.textMuted, margin: 0 }}>No documents uploaded yet.</p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {docs.map(doc => (
              <div key={doc.id} style={{ padding: 14, borderRadius: 10, background: d.bgAlt, border: `1px solid ${d.border}`, display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 10 }}>
                <div>
                  <p style={{ fontFamily: PJS, fontWeight: 700, fontSize: 14, color: d.text, margin: "0 0 2px" }}>
                    {doc.docType} · <span style={{ fontWeight: 500, color: d.textMuted }}>{doc.fileName}</span>
                  </p>
                  <p style={{ fontFamily: MRP, fontSize: 12, color: d.textMuted, margin: 0 }}>
                    Scope: {doc.roleScope} {doc.expiresAt ? `· Expires: ${doc.expiresAt}` : ""}
                  </p>
                  {doc.reviewNotes && (
                    <p style={{ fontFamily: MRP, fontSize: 12, color: "#b91c1c", margin: "4px 0 0", display: "flex", alignItems: "center", gap: 5 }}>
                      <XCircle size={13} /> Reason: {doc.reviewNotes}
                    </p>
                  )}
                </div>
                <span style={{ padding: "4px 10px", borderRadius: 6, background: `${statusColor[doc.status] || "#64748b"}18`, color: statusColor[doc.status] || "#64748b", fontFamily: PJS, fontWeight: 700, fontSize: 11.5, textTransform: "uppercase" }}>
                  {doc.status.replace(/_/g, " ")}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
