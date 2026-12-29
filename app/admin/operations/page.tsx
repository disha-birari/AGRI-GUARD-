"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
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

const OPS_TABS = [
  { id: "overview", label: "Overview" },
  { id: "listings", label: "Listings" },
  { id: "orders", label: "Orders" },
  { id: "payments", label: "Payments" },
  { id: "disputes", label: "Disputes" },
  { id: "experts", label: "Experts" },
  { id: "ai-quality", label: "AI Quality" },
  { id: "market-data", label: "Market Data" },
  { id: "settings", label: "Platform Settings" },
  { id: "audit-logs", label: "Audit Logs" },
] as const;

type OpsTab = (typeof OPS_TABS)[number]["id"];

function AdminOperationsInner() {
  const { d, isDark } = useTheme();
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawTab = searchParams.get("tab") || "overview";
  const activeTab: OpsTab = OPS_TABS.some(t => t.id === rawTab) ? (rawTab as OpsTab) : "overview";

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

      {/* Tab Switcher synced with sidebar ?tab= */}
      <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 8, marginBottom: 18, borderBottom: `1px solid ${d.border}` }}>
        {OPS_TABS.map((t) => {
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => router.push(t.id === "overview" ? "/admin/operations" : `/admin/operations?tab=${t.id}`)}
              style={{
                padding: "7px 12px", borderRadius: 7, border: "none",
                background: active ? primaryBtn : "transparent",
                color: active ? (isDark ? "#052e16" : "#fff") : d.textSub,
                fontFamily: PJS, fontWeight: active ? 700 : 600, fontSize: 12.5,
                cursor: "pointer", whiteSpace: "nowrap",
              }}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Focused Section Panel when a specific sidebar tab is selected */}
      {activeTab !== "overview" && (
        <div style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 14, padding: 20, marginBottom: 18, boxShadow: shadow(isDark, 1) }}>
          <h2 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 17, color: d.text, margin: "0 0 6px" }}>
            {OPS_TABS.find(t => t.id === activeTab)?.label}
          </h2>
          <p style={{ fontFamily: MRP, fontSize: 13, color: d.textMuted, margin: "0 0 12px" }}>
            {activeTab === "listings" && `${listingsCount} produce listing(s) currently tracked across the marketplace.`}
            {activeTab === "orders" && `${ordersCount} order(s) recorded. Verify fulfilment and dispatch milestones here.`}
            {activeTab === "payments" && `${paymentsCount} payment record(s) tracked. Only webhook-verified payments should mark orders paid.`}
            {activeTab === "disputes" && `${disputesCount} open dispute(s) requiring evidence review and admin resolution.`}
            {activeTab === "experts" && `${unresolvedCases} unresolved consultation case(s) currently queued across agronomists.`}
            {activeTab === "ai-quality" && "Monitor low-confidence diagnoses, chemical safety-gate blocks, and expert overrides."}
            {activeTab === "market-data" && `Current mandi feed status: ${marketStatus}. Stale or baseline prices are never labelled 'Best Verified'.`}
            {activeTab === "settings" && "Review environment integration keys below. Sensitive credentials must remain server-side."}
            {activeTab === "audit-logs" && "Use Export Audit Report PDF above to download a timestamped operations snapshot."}
          </p>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {activeTab === "listings" && (
              <button onClick={() => router.push("/marketplace")} style={{ padding: "8px 13px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontFamily: PJS, fontWeight: 600, fontSize: 12.5, cursor: "pointer" }}>
                Open Marketplace →
              </button>
            )}
            {activeTab === "experts" && (
              <button onClick={() => router.push("/expert/dashboard")} style={{ padding: "8px 13px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontFamily: PJS, fontWeight: 600, fontSize: 12.5, cursor: "pointer" }}>
                Open Expert Queue →
              </button>
            )}
            {activeTab === "market-data" && (
              <button onClick={() => router.push("/app/markets")} style={{ padding: "8px 13px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontFamily: PJS, fontWeight: 600, fontSize: 12.5, cursor: "pointer" }}>
                Inspect Mandi Prices →
              </button>
            )}
            {activeTab === "audit-logs" && (
              <button onClick={handleExportReport} style={{ padding: "8px 13px", borderRadius: 8, border: "none", background: primaryBtn, color: isDark ? "#052e16" : "#fff", fontFamily: PJS, fontWeight: 700, fontSize: 12.5, cursor: "pointer" }}>
                Download Audit Snapshot PDF
              </button>
            )}
          </div>
        </div>
      )}

      {/* KPI Strip */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(185px, 1fr))", gap: 12, marginBottom: 22 }}>
        {[
          { label: "Verification Queue", val: pendingDocs, icon: ShieldCheck, col: "#b45309", path: "/admin/verifications" },
          { label: "Produce Listings", val: listingsCount, icon: ShoppingBag, col: "#166534", path: "/admin/operations?tab=listings" },
          { label: "Orders / Payments", val: `${ordersCount} / ${paymentsCount}`, icon: IndianRupee, col: "#0f766e", path: "/admin/operations?tab=orders" },
          { label: "Disputes Open", val: disputesCount, icon: AlertTriangle, col: disputesCount > 0 ? "#b91c1c" : "#15803d", path: "/admin/operations?tab=disputes" },
          { label: "Unresolved Consults", val: unresolvedCases, icon: Activity, col: "#c2410c", path: "/admin/operations?tab=experts" },
          { label: "Market Data Feed", val: marketStatus, icon: Activity, col: marketStatus.includes("Live") ? "#15803d" : "#b45309", path: "/admin/operations?tab=market-data" },
        ].map(k => (
          <button
            key={k.label}
            type="button"
            onClick={() => router.push(k.path)}
            style={{
              background: d.card, border: `1px solid ${d.border}`, borderRadius: 12, padding: 16,
              boxShadow: shadow(isDark, 1), cursor: "pointer", textAlign: "left",
              transition: "border-color 0.15s, transform 0.15s",
            }}
            onMouseEnter={e => { e.currentTarget.style.borderColor = k.col; e.currentTarget.style.transform = "translateY(-1px)"; }}
            onMouseLeave={e => { e.currentTarget.style.borderColor = d.border; e.currentTarget.style.transform = "translateY(0)"; }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <span style={{ fontFamily: MRP, fontSize: 11.5, color: d.textMuted, fontWeight: 600 }}>{k.label}</span>
              <k.icon size={15} color={k.col} />
            </div>
            <p style={{ fontFamily: PJS, fontWeight: 800, fontSize: 19, color: d.text, margin: 0 }}>{k.val}</p>
          </button>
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

export default function AdminOperationsPage() {
  return (
    <Suspense fallback={<div style={{ padding: 24 }}>Loading operations console…</div>}>
      <AdminOperationsInner />
    </Suspense>
  );
}
