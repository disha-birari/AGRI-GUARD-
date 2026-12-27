"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Activity, ShieldCheck, AlertTriangle, Download, CheckCircle2,
  XCircle, ShoppingBag, IndianRupee, ArrowRight
} from "lucide-react";
import { useTheme } from "@/lib/context";
import { PJS, MRP, shadow } from "@/lib/ds";
import { downloadPdfDocument } from "@/lib/pdf-builder";

interface ServiceStatus {
  name: string;
  configured: boolean;
}

export default function AdminOperationsPage() {
  const { d, isDark } = useTheme();
  const router = useRouter();

  const [services, setServices] = useState<ServiceStatus[]>([]);
  const [marketStatus, setMarketStatus] = useState<string>("Checking…");
  const [pendingDocs, setPendingDocs] = useState(0);
  const [listingsCount, setListingsCount] = useState(0);
  const [ordersCount, setOrdersCount] = useState(0);
  const [disputesCount, setDisputesCount] = useState(0);
  const [paymentsCount, setPaymentsCount] = useState(0);
  const [unresolvedCases, setUnresolvedCases] = useState(0);
  const [checkedAt, setCheckedAt] = useState("");

  useEffect(() => {
    Promise.all([
      fetch("/api/admin/overview").then(r => (r.ok ? r.json() : null)).catch(() => null),
      fetch("/api/verification?scope=admin").then(r => (r.ok ? r.json() : null)).catch(() => null),
      fetch("/api/marketplace").then(r => (r.ok ? r.json() : null)).catch(() => null),
      fetch("/api/payments").then(r => (r.ok ? r.json() : null)).catch(() => null),
      fetch("/api/consultations").then(r => (r.ok ? r.json() : null)).catch(() => null),
    ]).then(([ov, ver, mkt, pay, con]) => {
      if (ov) {
        setServices(ov.services || []);
        setMarketStatus(ov.marketDataFreshness?.source === "live_agmarknet" ? "Live AGMARKNET" : "Reference Baseline");
        setCheckedAt(ov.checkedAt || "");
      }
      if (ver) setPendingDocs(ver.pendingCount || 0);
      if (mkt) {
        setListingsCount(mkt.allListingsCount ?? mkt.listings?.length ?? 0);
        setOrdersCount(mkt.orders?.length || 0);
        setDisputesCount(mkt.disputes?.length || 0);
      }
      if (pay) {
        setPaymentsCount(pay.payments?.length || 0);
        setDisputesCount(prev => prev + (pay.disputes?.length || 0));
      }
      if (con) setUnresolvedCases(con.metrics?.unresolvedCount || 0);
    });
  }, []);

  const primaryBtn = isDark ? "#34d399" : "#166534";

  const handleExportReport = () => {
    downloadPdfDocument(
      {
        title: "AGRI-GUARD - OPERATIONS & AUDIT SNAPSHOT",
        subtitle: `Generated ${new Date().toLocaleString("en-IN")}`,
        metadata: {
          "Pending Verifications": String(pendingDocs),
          "Marketplace Listings": String(listingsCount),
          "Orders Tracked": String(ordersCount),
          "Payments Tracked": String(paymentsCount),
          "Open Disputes": String(disputesCount),
          "Unresolved Expert Cases": String(unresolvedCases),
          "Market Data Source": marketStatus,
        },
        sections: [
          {
            heading: "Service Integration Health",
            lines: services.map(s => `${s.name}: ${s.configured ? "CONFIGURED" : "NOT CONFIGURED"}`),
          },
        ],
      },
      "AgriGuard-Operations-Report.pdf"
    );
  };

  return (
    <div className="tabular-nums">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 12, marginBottom: 22 }}>
        <div>
          <h1 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 25, color: d.text, margin: "0 0 4px" }}>
            Operations & Health Console
          </h1>
          <p style={{ fontFamily: MRP, fontSize: 13.5, color: d.textMuted, margin: 0 }}>
            Real-time moderation, disputes, payments, expert quality, market data freshness, and integration health.
          </p>
        </div>
        <button
          onClick={handleExportReport}
          style={{ padding: "9px 14px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.card, color: d.text, fontFamily: PJS, fontWeight: 700, fontSize: 12.5, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6 }}
        >
          <Download size={14} /> Export Audit Report PDF
        </button>
      </div>

      {/* KPI Strip */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(185px, 1fr))", gap: 12, marginBottom: 22 }}>
        {[
          { label: "Verification Queue", val: pendingDocs, icon: ShieldCheck, col: "#b45309", path: "/admin/verifications" },
          { label: "Produce Listings", val: listingsCount, icon: ShoppingBag, col: "#166534", path: "/marketplace" },
          { label: "Orders / Payments", val: `${ordersCount} / ${paymentsCount}`, icon: IndianRupee, col: "#0f766e", path: undefined },
          { label: "Disputes Open", val: disputesCount, icon: AlertTriangle, col: disputesCount > 0 ? "#b91c1c" : "#15803d", path: undefined },
          { label: "Unresolved Consults", val: unresolvedCases, icon: Activity, col: "#c2410c", path: "/expert/dashboard" },
          { label: "Market Data Feed", val: marketStatus, icon: Activity, col: marketStatus.includes("Live") ? "#15803d" : "#b45309", path: undefined },
        ].map(k => (
          <div
            key={k.label}
            onClick={() => k.path && router.push(k.path)}
            style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 12, padding: 16, boxShadow: shadow(isDark, 1), cursor: k.path ? "pointer" : "default" }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <span style={{ fontFamily: MRP, fontSize: 11.5, color: d.textMuted, fontWeight: 600 }}>{k.label}</span>
              <k.icon size={15} color={k.col} />
            </div>
            <p style={{ fontFamily: PJS, fontWeight: 800, fontSize: 19, color: d.text, margin: 0 }}>{k.val}</p>
          </div>
        ))}
      </div>

      {/* Service Health Matrix */}
      <div style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 14, padding: 20, marginBottom: 18 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <h2 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 16, color: d.text, margin: 0 }}>Service & Integration Health</h2>
          <span style={{ fontFamily: MRP, fontSize: 11.5, color: d.textMuted }}>
            {checkedAt ? `Checked ${new Date(checkedAt).toLocaleTimeString("en-IN")}` : ""}
          </span>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 10 }}>
          {services.map(s => (
            <div key={s.name} style={{ padding: 12, borderRadius: 9, background: d.bgAlt, border: `1px solid ${d.border}`, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
              <span style={{ fontFamily: MRP, fontWeight: 600, fontSize: 12.5, color: d.text }}>{s.name}</span>
              {s.configured ? (
                <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontFamily: PJS, fontWeight: 700, fontSize: 11, color: "#15803d" }}>
                  <CheckCircle2 size={13} /> Active
                </span>
              ) : (
                <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontFamily: PJS, fontWeight: 700, fontSize: 11, color: "#b45309" }}>
                  <XCircle size={13} /> Missing key
                </span>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Quick Admin Actions */}
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        {[
          { label: "Review Verification Queue", path: "/admin/verifications" },
          { label: "Manage Users by Role", path: "/admin/dashboard?section=users" },
          { label: "Moderate Produce Listings", path: "/marketplace" },
          { label: "Inspect Agri-Input Store", path: "/inputs" },
        ].map(a => (
          <button
            key={a.label}
            onClick={() => router.push(a.path)}
            style={{ padding: "9px 14px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.card, color: primaryBtn, fontFamily: PJS, fontWeight: 700, fontSize: 12.5, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6 }}
          >
            {a.label} <ArrowRight size={13} />
          </button>
        ))}
      </div>
    </div>
  );
}
