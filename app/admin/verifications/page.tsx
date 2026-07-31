"use client";

import { useState, useEffect } from "react";
import { ShieldCheck, CheckCircle2, XCircle, AlertTriangle } from "lucide-react";
import { useTheme } from "@/lib/context";
import { PJS, MRP, shadow } from "@/lib/ds";
import type { VerificationDocRecord, VerificationStatus } from "@/lib/identity";
import { toast } from "sonner";

export default function AdminVerificationsPage() {
  const { d, isDark } = useTheme();
  const [docs, setDocs] = useState<VerificationDocRecord[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  const loadQueue = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/verification?scope=admin");
      if (res.ok) {
        const json = await res.json();
        setDocs(json.documents || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadQueue();
  }, []);

  const handleReview = async (docId: string, status: VerificationStatus) => {
    const reviewNotes = notes[docId]?.trim() || "";
    const res = await fetch("/api/verification", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "admin_review", docId, status, reviewNotes }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast.error(json.error || "Could not submit review.");
      return;
    }
    toast.success(`Document marked ${status.replace(/_/g, " ")}.`);
    loadQueue();
  };

  return (
    <div>
      <div style={{ marginBottom: 22 }}>
        <h1 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 24, color: d.text, margin: "0 0 4px" }}>
          Admin Verification Review Queue
        </h1>
        <p style={{ fontFamily: MRP, fontSize: 13.5, color: d.textMuted, margin: 0 }}>
          Approve, reject, or request corrections on buyer, seller, equipment provider, FPO, and agronomist documents.
        </p>
      </div>

      {loading ? (
        <p style={{ fontFamily: MRP, fontSize: 13.5, color: d.textMuted }}>Loading verification documents…</p>
      ) : docs.length === 0 ? (
        <div style={{ padding: 36, borderRadius: 14, background: d.card, border: `1px solid ${d.border}`, textAlign: "center" }}>
          <ShieldCheck size={28} color={d.textMuted} style={{ margin: "0 auto 8px" }} />
          <p style={{ fontFamily: PJS, fontWeight: 700, fontSize: 15, color: d.text, margin: "0 0 4px" }}>Queue is empty</p>
          <p style={{ fontFamily: MRP, fontSize: 13, color: d.textMuted, margin: 0 }}>Submitted user verification documents will appear here.</p>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {docs.map(doc => (
            <div key={doc.id} style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 14, padding: 18, boxShadow: shadow(isDark, 1) }}>
              <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 10, marginBottom: 10 }}>
                <div>
                  <span style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: d.textMuted, textTransform: "uppercase" }}>
                    {doc.roleScope} · {doc.status.replace(/_/g, " ")}
                  </span>
                  <h2 style={{ fontFamily: PJS, fontWeight: 700, fontSize: 16, color: d.text, margin: "2px 0" }}>
                    {doc.docType} — {doc.fileName}
                  </h2>
                  <p style={{ fontFamily: MRP, fontSize: 12, color: d.textSub, margin: 0 }}>
                    User: <strong>{doc.userName || doc.userId}</strong> {doc.expiresAt ? `· Expires: ${doc.expiresAt}` : ""}
                  </p>
                </div>
              </div>

              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                <input
                  value={notes[doc.id] || ""}
                  onChange={e => setNotes(p => ({ ...p, [doc.id]: e.target.value }))}
                  placeholder="Review notes / rejection reason (required for reject or corrections)"
                  style={{ flex: 1, minWidth: 220, padding: "8px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontFamily: MRP, fontSize: 12.5 }}
                />
                <button
                  onClick={() => handleReview(doc.id, "approved")}
                  style={{ padding: "8px 14px", borderRadius: 8, border: "none", background: "#166534", color: "#fff", fontFamily: PJS, fontWeight: 700, fontSize: 12, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 5 }}
                >
                  <CheckCircle2 size={14} /> Approve
                </button>
                <button
                  onClick={() => handleReview(doc.id, "needs_correction")}
                  style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid rgba(194,65,12,0.35)", background: "rgba(194,65,12,0.08)", color: "#c2410c", fontFamily: PJS, fontWeight: 700, fontSize: 12, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 5 }}
                >
                  <AlertTriangle size={14} /> Request Correction
                </button>
                <button
                  onClick={() => handleReview(doc.id, "rejected")}
                  style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid rgba(185,28,28,0.35)", background: "rgba(185,28,28,0.08)", color: "#b91c1c", fontFamily: PJS, fontWeight: 700, fontSize: 12, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 5 }}
                >
                  <XCircle size={14} /> Reject
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
