"use client";

import { useState } from "react";
import { ExternalLink, CheckCircle2, FileText, AlertTriangle, Search, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTheme } from "@/lib/context";
import { PJS, MRP, shadow } from "@/lib/ds";
import {
  OFFICIAL_SCHEMES,
  PMFBY_CLAIM_DOCUMENT_CHECKLIST,
  filterSchemes,
} from "@/lib/schemes";

export default function SchemesPage() {
  const { d, isDark } = useTheme();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [stateFilter, setStateFilter] = useState("All India");

  const schemes = filterSchemes(OFFICIAL_SCHEMES, { query, category, state: stateFilter });
  const primaryBtn = isDark ? "#34d399" : "#166534";

  return (
    <div>
      <div style={{ marginBottom: 20 }}>
        <h1 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 25, color: d.text, margin: "0 0 4px" }}>
          Government Schemes & Crop Insurance
        </h1>
        <p style={{ fontFamily: MRP, fontSize: 13.5, color: d.textMuted, margin: 0 }}>
          Verified scheme guides with eligibility checklists, required documents, deadlines, and direct links to official portals.
        </p>
      </div>

      {/* PMFBY Important Notice */}
      <div style={{ padding: 14, borderRadius: 12, background: "rgba(194,65,12,0.08)", border: "1px solid rgba(194,65,12,0.3)", marginBottom: 18, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
        <div style={{ display: "flex", alignItems: "flex-start", gap: 8, maxWidth: 720 }}>
          <AlertTriangle size={16} color="#c2410c" style={{ marginTop: 2, flexShrink: 0 }} />
          <p style={{ fontFamily: MRP, fontSize: 12.5, color: d.text, margin: 0 }}>
            <strong>Important:</strong> Any in-app crop loss calculation is an <strong>estimate only</strong>—not an official PMFBY claim or payout. Official settlements depend on state government Crop Cutting Experiments (CCE) and insurer assessment.
          </p>
        </div>
        <button onClick={() => router.push("/app/insurance")} style={{ padding: "7px 12px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.card, color: d.text, fontFamily: PJS, fontWeight: 700, fontSize: 12, cursor: "pointer" }}>
          Open Loss Estimator
        </button>
      </div>

      {/* Search & Filters */}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 18 }}>
        <div style={{ position: "relative", flex: 1, minWidth: 200 }}>
          <Search size={14} color={d.textMuted} style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)" }} />
          <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search PMFBY, PM-KISAN, drip subsidy..." style={{ width: "100%", padding: "9px 10px 9px 32px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.card, color: d.text, fontSize: 13, boxSizing: "border-box" }} />
        </div>
        <select value={category} onChange={e => setCategory(e.target.value)} style={{ padding: "9px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.card, color: d.text, fontSize: 13 }}>
          <option value="">All Categories</option>
          <option value="crop_insurance">Crop Insurance</option>
          <option value="income_support">Income Support</option>
          <option value="irrigation">Irrigation Subsidy</option>
          <option value="soil_health">Soil Health</option>
          <option value="market_access">Market Access</option>
        </select>
        <select value={stateFilter} onChange={e => setStateFilter(e.target.value)} style={{ padding: "9px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.card, color: d.text, fontSize: 13 }}>
          <option>All India</option>
          <option>Maharashtra</option>
          <option>Punjab</option>
          <option>Tamil Nadu</option>
          <option>Gujarat</option>
        </select>
      </div>

      {/* Schemes Grid */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 14, marginBottom: 20 }}>
        {schemes.map(s => (
          <div key={s.slug} style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 14, padding: 20, boxShadow: shadow(isDark, 1), display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 12 }}>
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                <span style={{ fontFamily: MRP, fontWeight: 700, fontSize: 10.5, color: primaryBtn, textTransform: "uppercase" }}>
                  {s.category.replace(/_/g, " ")} · {s.state}
                </span>
                <ShieldCheck size={14} color={primaryBtn} />
              </div>
              <h2 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 17, color: d.text, margin: "0 0 6px" }}>{s.title}</h2>
              <p style={{ fontFamily: MRP, fontSize: 12.5, color: d.textSub, lineHeight: 1.5, margin: "0 0 10px" }}>{s.summary}</p>
              <p style={{ fontFamily: PJS, fontWeight: 700, fontSize: 11.5, color: d.text, margin: "0 0 4px" }}>Eligibility Checklist</p>
              <ul style={{ margin: "0 0 10px", paddingLeft: 18, fontFamily: MRP, fontSize: 12, color: d.textMuted }}>
                {s.eligibilityChecklist.map(item => <li key={item}>{item}</li>)}
              </ul>
              <p style={{ fontFamily: PJS, fontWeight: 700, fontSize: 11.5, color: d.text, margin: "0 0 4px" }}>Required Documents</p>
              <p style={{ fontFamily: MRP, fontSize: 12, color: d.textSub, margin: "0 0 6px" }}>{s.requiredDocuments.join(" · ")}</p>
              <p style={{ fontFamily: MRP, fontSize: 11.5, color: d.textMuted, margin: 0 }}>Deadline: {s.deadlineNote}</p>
            </div>
            <a
              href={s.officialUrl}
              target="_blank"
              rel="noreferrer"
              style={{ display: "inline-flex", alignItems: "center", gap: 6, fontFamily: PJS, fontWeight: 700, fontSize: 13, color: primaryBtn, textDecoration: "none" }}
            >
              Official Portal ({s.officialUrl.replace(/^https?:\/\//, "").replace(/\/$/, "")}) <ExternalLink size={13} />
            </a>
          </div>
        ))}
      </div>

      {/* PMFBY Claim Document Checklist */}
      <div style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 14, padding: 20 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 10 }}>
          <FileText size={16} color={primaryBtn} />
          <h2 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 16, color: d.text, margin: 0 }}>PMFBY Claim Document Checklist</h2>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {PMFBY_CLAIM_DOCUMENT_CHECKLIST.map(item => (
            <div key={item} style={{ display: "flex", alignItems: "center", gap: 8, fontFamily: MRP, fontSize: 13, color: d.textSub }}>
              <CheckCircle2 size={14} color={primaryBtn} /> {item}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
