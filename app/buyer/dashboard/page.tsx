"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import {
  ShoppingBag, FileText, Handshake, IndianRupee, CheckCircle2,
  Send, Download, Plus, PackageCheck, Building2, Search, Bookmark
} from "lucide-react";
import { useAuth, useTheme } from "@/lib/context";
import { PJS, MRP, shadow } from "@/lib/ds";
import { downloadPdfDocument } from "@/lib/pdf-builder";
import { BUYER_PROFILES, type BuyerType, type TradeEnquiry, type TradeContract, type TradeSettlement } from "@/lib/trade-engine";
import { toast } from "sonner";

type BuyerTab = "marketplace" | "saved" | "rfqs" | "quotes" | "contracts" | "tracking" | "settlements" | "reviews";

function BuyerDashboardInner() {
  const { d, isDark } = useTheme();
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const router = useRouter();

  const rawTab = searchParams.get("tab");
  const activeTab: BuyerTab =
    rawTab === "saved" || rawTab === "rfqs" || rawTab === "quotes" || rawTab === "contracts" || rawTab === "tracking" || rawTab === "settlements" || rawTab === "reviews"
      ? rawTab
      : "marketplace";

  const [searchQuery, setSearchQuery] = useState("");
  const [savedIds, setSavedIds] = useState<string[]>([]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem("agriguard_saved_batches");
      if (raw) setSavedIds(JSON.parse(raw));
    } catch {}
  }, []);

  const toggleSaved = (id: string) => {
    setSavedIds(prev => {
      const next = prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id];
      try { window.localStorage.setItem("agriguard_saved_batches", JSON.stringify(next)); } catch {}
      return next;
    });
  };

  const [buyerType, setBuyerType] = useState<BuyerType>(user?.buyerType || "Wholesaler");
  const [batches, setBatches] = useState<any[]>([]);
  const [enquiries, setEnquiries] = useState<TradeEnquiry[]>([]);
  const [contracts, setContracts] = useState<TradeContract[]>([]);
  const [settlements, setSettlements] = useState<TradeSettlement[]>([]);
  const [loading, setLoading] = useState(true);

  // RFQ Modal State
  const [rfqOpen, setRfqOpen] = useState(false);
  const [rfqBatch, setRfqBatch] = useState<any | null>(null);
  const [rfqCrop, setRfqCrop] = useState("Tomato");
  const [rfqQty, setRfqQty] = useState(500);
  const [rfqTargetPrice, setRfqTargetPrice] = useState(26);
  const [rfqDelivery, setRfqDelivery] = useState(user?.district ? `${user.district}, ${user.state || ""}` : "APMC / Warehouse");
  const [rfqNotes, setRfqNotes] = useState("");

  // Counter-offer inputs keyed by enquiryId
  const [counterPrices, setCounterPrices] = useState<Record<string, number>>({});
  const [counterNotes, setCounterNotes] = useState<Record<string, string>>({});

  const activeBuyerMeta = BUYER_PROFILES.find(p => p.type === buyerType) || BUYER_PROFILES[0];

  useEffect(() => {
    if (user?.buyerType) setBuyerType(user.buyerType);
  }, [user?.buyerType]);

  const primaryBtn = isDark ? "#34d399" : "#166534";
  const primaryText = isDark ? "#052e16" : "#ffffff";

  const loadAll = async () => {
    setLoading(true);
    try {
      const uid = user?.id || "b1";
      const [bRes, tRes] = await Promise.all([
        fetch("/api/direct"),
        fetch(`/api/trade?role=buyer&userId=${encodeURIComponent(uid)}`),
      ]);
      if (bRes.ok) {
        const bJson = await bRes.json();
        setBatches(bJson.batches || []);
      }
      if (tRes.ok) {
        const tJson = await tRes.json();
        setEnquiries(tJson.enquiries || []);
        setContracts(tJson.contracts || []);
        setSettlements(tJson.settlements || []);
      }
    } catch (err) {
      console.error("Buyer dashboard load error:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [user?.id]);

  const openEnquiryModal = (batch?: any) => {
    setRfqBatch(batch || null);
    setRfqCrop(batch?.crop || "Tomato");
    setRfqQty(batch ? Math.max(50, batch.minOrderKg * 10) : 500);
    setRfqTargetPrice(batch?.farmerPricePerKg || 26);
    setRfqNotes("");
    setRfqOpen(true);
  };

  const handleSendEnquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/trade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_enquiry",
          buyerId: user?.id || "b1",
          buyerName: user?.name || "Commercial Buyer",
          buyerType,
          sellerId: rfqBatch?.farmerId || "any",
          sellerName: rfqBatch?.farmerName || "Verified Farmer",
          batchId: rfqBatch?.id,
          crop: rfqCrop,
          quantityKg: rfqQty,
          targetPricePerKg: rfqTargetPrice,
          deliveryLocation: rfqDelivery,
          notes: rfqNotes,
        }),
      });
      if (res.ok) {
        toast.success("Trade enquiry (RFQ) sent to grower.");
        setRfqOpen(false);
        await loadAll();
        router.replace("/buyer/dashboard?tab=rfqs");
      }
    } catch {
      toast.error("Failed to send enquiry.");
    }
  };

  const handleCounterOffer = async (enq: TradeEnquiry) => {
    const price = counterPrices[enq.id] ?? enq.quotedPricePerKg ?? enq.targetPricePerKg;
    const message = counterNotes[enq.id]?.trim() || undefined;
    const res = await fetch("/api/trade", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "counter_offer",
        enquiryId: enq.id,
        actor: "buyer",
        actorName: user?.name || "Buyer",
        pricePerKg: price,
        quantityKg: enq.quantityKg,
        message,
      }),
    });
    if (res.ok) {
      toast.success(`Counter-offer ₹${price}/kg submitted.`);
      setCounterNotes(p => ({ ...p, [enq.id]: "" }));
      loadAll();
    } else {
      const err = await res.json().catch(() => ({}));
      toast.error(err.error || "Failed to submit counter-offer.");
    }
  };

  const handleRejectEnquiry = async (enquiryId: string) => {
    const res = await fetch("/api/trade", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "reject_enquiry",
        enquiryId,
        actor: "buyer",
        actorName: user?.name || "Buyer",
        reason: "Buyer declined quotation.",
      }),
    });
    if (res.ok) {
      toast.success("Enquiry declined.");
      loadAll();
    } else {
      toast.error("Failed to decline enquiry.");
    }
  };

  const handleAcceptAndSign = async (enquiryId: string) => {
    const res = await fetch("/api/trade", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "accept_and_sign", enquiryId }),
    });
    if (res.ok) {
      toast.success("Trade contract signed!");
      await loadAll();
      router.replace("/buyer/dashboard?tab=contracts");
    } else {
      const err = await res.json().catch(() => ({}));
      toast.error(err.error || "Failed to sign contract.");
    }
  };

  const handleConfirmDelivery = async (contractId: string) => {
    const res = await fetch("/api/trade", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "update_order_status", contractId, orderStatus: "Delivered" }),
    });
    if (res.ok) {
      toast.success("Delivery confirmed. Ready for settlement release.");
      loadAll();
    } else {
      const err = await res.json().catch(() => ({}));
      toast.error(err.error || "Failed to confirm delivery.");
    }
  };

  const handleSettle = async (contractId: string) => {
    const res = await fetch("/api/trade", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "settle_contract", contractId }),
    });
    if (res.ok) {
      toast.success("Escrow settlement released to seller.");
      await loadAll();
      router.replace("/buyer/dashboard?tab=settlements");
    } else {
      const err = await res.json().catch(() => ({}));
      toast.error(err.error || "Failed to release settlement.");
    }
  };

  const totalSettledINR = settlements.reduce((sum, s) => sum + s.grossAmountINR, 0);

  return (
    <div className="tabular-nums">
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 14, marginBottom: 22 }}>
        <div>
          <h1 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 25, color: d.text, margin: "0 0 4px", letterSpacing: "-0.02em" }}>
            Commercial Buyer & Trade Desk
          </h1>
          <p style={{ fontFamily: MRP, fontSize: 13.5, color: d.textMuted, margin: 0 }}>
            Send RFQs, negotiate quotes, execute contracts, track dispatch, and release escrow settlements.
          </p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "6px 10px", borderRadius: 8, background: d.card, border: `1px solid ${d.border}` }}>
            <Building2 size={14} color={primaryBtn} />
            <select
              value={buyerType}
              onChange={e => setBuyerType(e.target.value as BuyerType)}
              aria-label="Buyer type"
              style={{ border: "none", background: "transparent", color: d.text, fontFamily: PJS, fontWeight: 700, fontSize: 12.5, outline: "none", cursor: "pointer" }}
            >
              {(["Wholesaler", "Retailer", "Restaurant", "Exporter", "Dealer", "Society"] as BuyerType[]).map(bt => (
                <option key={bt} value={bt} style={{ background: d.card, color: d.text }}>{bt}</option>
              ))}
            </select>
          </div>
          <button
            onClick={() => openEnquiryModal()}
            style={{ padding: "9px 15px", borderRadius: 8, background: primaryBtn, color: primaryText, border: "none", fontFamily: PJS, fontWeight: 700, fontSize: 13, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6 }}
          >
            <Plus size={15} /> New Crop Enquiry (RFQ)
          </button>
        </div>
      </div>

      {/* Prominent Search Bar FIRST — find produce without jargon */}
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 18 }}>
        <div style={{ position: "relative", flex: 1, minWidth: 240 }}>
          <Search size={16} color={d.textMuted} style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)" }} />
          <input
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search produce by crop, variety, district, or grower..."
            style={{ width: "100%", padding: "12px 14px 12px 40px", borderRadius: 10, border: `1px solid ${d.border}`, background: d.card, color: d.text, fontFamily: MRP, fontSize: 14, outline: "none", boxSizing: "border-box" }}
          />
        </div>
        <button
          onClick={() => openEnquiryModal()}
          style={{ padding: "12px 18px", borderRadius: 10, border: "none", background: d.accent, color: "#fff", fontFamily: PJS, fontWeight: 700, fontSize: 13.5, cursor: "pointer" }}
        >
          Request Custom Quote
        </button>
      </div>

      {/* Active Buyer Channel Context */}
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 10, padding: "10px 14px", borderRadius: 10, background: d.bgAlt, border: `1px solid ${d.border}`, marginBottom: 18 }}>
        <p style={{ fontFamily: MRP, fontSize: 12.5, color: d.textSub, margin: 0 }}>
          <strong style={{ color: d.text }}>{activeBuyerMeta.type} Channel:</strong> {activeBuyerMeta.workflowSummary}
        </p>
        <div style={{ display: "flex", gap: 12, fontSize: 11.5, fontFamily: MRP, color: d.textMuted }}>
          <span>Typical Lot: <strong style={{ color: d.text }}>{activeBuyerMeta.typicalVolume}</strong></span>
          <span>Terms: <strong style={{ color: primaryBtn }}>{activeBuyerMeta.defaultTerms}</strong></span>
        </div>
      </div>

      {/* KPI Strip */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 12, marginBottom: 20 }}>
        {[
          { label: "Active Enquiries", val: enquiries.length, icon: FileText, col: "#0f766e" },
          { label: "Signed Contracts", val: contracts.length, icon: Handshake, col: "#166534" },
          { label: "In Transit / Delivered", val: contracts.filter(c => c.orderStatus === "Dispatched" || c.orderStatus === "Delivered").length, icon: PackageCheck, col: "#c2410c" },
          { label: "Total Settled", val: `₹${totalSettledINR.toLocaleString("en-IN")}`, icon: IndianRupee, col: "#15803d" },
        ].map(k => (
          <div key={k.label} style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 12, padding: 16, boxShadow: shadow(isDark, 1) }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <span style={{ fontFamily: MRP, fontSize: 11.5, color: d.textMuted, fontWeight: 600 }}>{k.label}</span>
              <k.icon size={15} color={k.col} />
            </div>
            <p style={{ fontFamily: PJS, fontWeight: 800, fontSize: 21, color: d.text, margin: 0 }}>{k.val}</p>
          </div>
        ))}
      </div>

      {/* Tab Bar */}
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", background: d.bgAlt, padding: 4, borderRadius: 10, border: `1px solid ${d.border}`, marginBottom: 20 }}>
        {([
          { id: "marketplace", label: `Harvest Catalog (${batches.length})` },
          { id: "rfqs",        label: `Enquiries & Quotes (${enquiries.length})` },
          { id: "contracts",   label: `Contracts & Orders (${contracts.length})` },
          { id: "settlements", label: `Settlements (${settlements.length})` },
        ] as const).map(t => (
          <button
            key={t.id}
            onClick={() => router.replace(t.id === "marketplace" ? "/buyer/dashboard" : `/buyer/dashboard?tab=${t.id}`)}
            style={{
              flex: 1, minWidth: 140, padding: "9px 14px", borderRadius: 8, border: "none",
              background: activeTab === t.id ? d.card : "transparent",
              color: activeTab === t.id ? d.text : d.textMuted,
              fontFamily: PJS, fontWeight: 700, fontSize: 12.5, cursor: "pointer",
              boxShadow: activeTab === t.id ? shadow(isDark, 1) : "none",
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: Marketplace / Overview (Recommended Produce -> Recent Quotations -> Open Orders) */}
      {(activeTab === "marketplace" || activeTab === "saved") && (() => {
        const visibleBatches = batches.filter(b => {
          if (activeTab === "saved" && !savedIds.includes(b.id)) return false;
          if (!searchQuery.trim()) return true;
          const q = searchQuery.toLowerCase();
          return `${b.crop} ${b.variety} ${b.farmerName} ${b.farmerDistrict || ""}`.toLowerCase().includes(q);
        });
        return (
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            {visibleBatches.length === 0 && !loading ? (
              <div style={{ padding: "40px 24px", borderRadius: 12, background: d.card, border: `1px solid ${d.border}`, textAlign: "center" }}>
                <ShoppingBag size={28} color={d.textMuted} style={{ margin: "0 auto 10px" }} />
                <p style={{ fontFamily: PJS, fontWeight: 700, fontSize: 16, color: d.text, margin: "0 0 6px" }}>
                  {activeTab === "saved" ? "No saved produce listings yet" : "No matching harvest batches"}
                </p>
                <p style={{ fontFamily: MRP, fontSize: 13, color: d.textMuted, margin: "0 0 18px" }}>
                  Post a direct crop enquiry (RFQ) to receive quotations from registered growers.
                </p>
                <button onClick={() => openEnquiryModal()} style={{ padding: "10px 18px", borderRadius: 8, background: primaryBtn, color: primaryText, border: "none", fontFamily: PJS, fontWeight: 700, fontSize: 13, cursor: "pointer" }}>
                  + Post Open Crop Enquiry
                </button>
              </div>
            ) : (
              <div>
                <h2 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 16, color: d.text, margin: "0 0 12px" }}>
                  {activeTab === "saved" ? `Saved Listings (${visibleBatches.length})` : `Recommended Produce (${visibleBatches.length})`}
                </h2>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 14 }}>
                  {visibleBatches.map(b => {
                    const isSaved = savedIds.includes(b.id);
                    return (
                      <div key={b.id} style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 12, padding: 18, boxShadow: shadow(isDark, 1), display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 14 }}>
                        <div>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
                            <div>
                              <h3 style={{ fontFamily: PJS, fontWeight: 700, fontSize: 16, color: d.text, margin: 0 }}>{b.crop}</h3>
                              <p style={{ fontFamily: MRP, fontSize: 12, color: d.textMuted, margin: 0 }}>{b.variety} · {b.bioCertification}</p>
                            </div>
                            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                              <span style={{ fontFamily: PJS, fontWeight: 800, fontSize: 17, color: primaryBtn }}>₹{b.farmerPricePerKg}/kg</span>
                              <button onClick={() => toggleSaved(b.id)} aria-label="Save listing" style={{ background: "transparent", border: "none", cursor: "pointer", color: isSaved ? d.accent : d.textMuted, padding: 2 }}>
                                <Bookmark size={16} />
                              </button>
                            </div>
                          </div>
                          <p style={{ fontFamily: MRP, fontSize: 12.5, color: d.textSub, margin: "0 0 6px" }}>
                            Grower: <strong>{b.farmerName}</strong> {b.farmerDistrict ? `· ${b.farmerDistrict}` : ""}
                          </p>
                          <p style={{ fontFamily: MRP, fontSize: 12, color: d.textMuted, margin: 0 }}>
                            Available: {b.availableKg} kg · Harvest: {b.harvestSchedule}
                          </p>
                        </div>
                        <button
                          onClick={() => openEnquiryModal(b)}
                          style={{ width: "100%", padding: "10px", borderRadius: 8, background: primaryBtn, color: primaryText, border: "none", fontFamily: PJS, fontWeight: 700, fontSize: 13, cursor: "pointer" }}
                        >
                          Send Enquiry / Request Quote
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Recent Quotations & Open Orders Snapshot */}
            {activeTab === "marketplace" && (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 14 }}>
                <div style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 12, padding: 18 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                    <h3 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 15, color: d.text, margin: 0 }}>Recent Quotations ({enquiries.length})</h3>
                    <button onClick={() => router.replace("/buyer/dashboard?tab=rfqs")} style={{ background: "transparent", border: "none", color: primaryBtn, fontFamily: PJS, fontWeight: 700, fontSize: 12, cursor: "pointer" }}>View all →</button>
                  </div>
                  {enquiries.length === 0 ? (
                    <p style={{ fontFamily: MRP, fontSize: 12.5, color: d.textMuted, margin: 0 }}>No quotations yet.</p>
                  ) : enquiries.slice(0, 3).map(e => (
                    <div key={e.id} style={{ padding: "8px 0", borderTop: `1px solid ${d.border}`, display: "flex", justifyContent: "space-between", fontSize: 12.5, fontFamily: MRP }}>
                      <span>{e.crop} ({e.quantityKg} kg)</span>
                      <strong style={{ color: primaryBtn }}>{e.quotedPricePerKg ? `₹${e.quotedPricePerKg}/kg` : e.status}</strong>
                    </div>
                  ))}
                </div>
                <div style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 12, padding: 18 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                    <h3 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 15, color: d.text, margin: 0 }}>Open Orders ({contracts.length})</h3>
                    <button onClick={() => router.replace("/buyer/dashboard?tab=contracts")} style={{ background: "transparent", border: "none", color: primaryBtn, fontFamily: PJS, fontWeight: 700, fontSize: 12, cursor: "pointer" }}>View all →</button>
                  </div>
                  {contracts.length === 0 ? (
                    <p style={{ fontFamily: MRP, fontSize: 12.5, color: d.textMuted, margin: 0 }}>No open orders yet.</p>
                  ) : contracts.slice(0, 3).map(c => (
                    <div key={c.id} style={{ padding: "8px 0", borderTop: `1px solid ${d.border}`, display: "flex", justifyContent: "space-between", fontSize: 12.5, fontFamily: MRP }}>
                      <span>{c.crop} · ₹{c.totalValueINR.toLocaleString("en-IN")}</span>
                      <strong style={{ color: d.accent }}>{c.orderStatus}</strong>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* TAB 2: Enquiries & Negotiations */}
      {(activeTab === "rfqs" || activeTab === "quotes") && (
        enquiries.length === 0 ? (
          <div style={{ padding: 36, borderRadius: 12, background: d.card, border: `1px solid ${d.border}`, textAlign: "center" }}>
            <p style={{ fontFamily: MRP, fontSize: 13.5, color: d.textMuted, margin: 0 }}>
              No enquiries yet. Click "New Crop Enquiry (RFQ)" to start a trade negotiation.
            </p>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {enquiries.map(enq => (
              <div key={enq.id} style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 12, padding: 18, boxShadow: shadow(isDark, 1) }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 10, marginBottom: 12 }}>
                  <div>
                    <span style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: d.textMuted }}>{enq.id} · {enq.buyerType}</span>
                    <h3 style={{ fontFamily: PJS, fontWeight: 700, fontSize: 16, color: d.text, margin: "2px 0" }}>
                      {enq.crop} · {enq.quantityKg} kg
                    </h3>
                    <p style={{ fontFamily: MRP, fontSize: 12, color: d.textSub, margin: 0 }}>
                      Seller: <strong>{enq.sellerName}</strong> · Delivery: {enq.deliveryLocation}
                    </p>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <span style={{ padding: "3px 10px", borderRadius: 6, background: d.bgAlt, border: `1px solid ${d.border}`, fontFamily: PJS, fontWeight: 700, fontSize: 11.5, color: primaryBtn }}>
                      {enq.status}
                    </span>
                    <p style={{ fontFamily: PJS, fontWeight: 800, fontSize: 15, color: d.text, margin: "6px 0 0" }}>
                      {enq.quotedPricePerKg ? `Quoted: ₹${enq.quotedPricePerKg}/kg` : `Target: ₹${enq.targetPricePerKg}/kg`}
                    </p>
                  </div>
                </div>

                {/* Negotiation Thread */}
                <div style={{ display: "flex", flexDirection: "column", gap: 6, padding: 12, borderRadius: 9, background: d.bgAlt, border: `1px solid ${d.border}`, marginBottom: 12 }}>
                  {enq.negotiations.map(n => (
                    <div key={n.id} style={{ display: "flex", justifyContent: "space-between", fontSize: 12, fontFamily: MRP, color: d.textSub }}>
                      <span><strong>{n.actor === "buyer" ? "You" : n.actorName}:</strong> {n.message}</span>
                      <span style={{ fontWeight: 700 }}>₹{n.pricePerKg}/kg</span>
                    </div>
                  ))}
                </div>

                {enq.status !== "Contract Signed" && enq.status !== "Rejected" && (
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                    <input
                      type="number"
                      min={1}
                      value={counterPrices[enq.id] ?? enq.quotedPricePerKg ?? enq.targetPricePerKg}
                      onChange={e => setCounterPrices(p => ({ ...p, [enq.id]: Number(e.target.value) }))}
                      placeholder="₹/kg"
                      style={{ width: 105, padding: "8px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontFamily: MRP, fontSize: 13 }}
                    />
                    <input
                      type="text"
                      value={counterNotes[enq.id] ?? ""}
                      onChange={e => setCounterNotes(p => ({ ...p, [enq.id]: e.target.value }))}
                      placeholder="Optional note (e.g. packaging / pickup date)"
                      style={{ flex: 1, minWidth: 180, padding: "8px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontFamily: MRP, fontSize: 12.5 }}
                    />
                    <button
                      onClick={() => handleCounterOffer(enq)}
                      style={{ padding: "8px 14px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontFamily: PJS, fontWeight: 700, fontSize: 12.5, cursor: "pointer" }}
                    >
                      Counter-Offer
                    </button>
                    <button
                      onClick={() => handleRejectEnquiry(enq.id)}
                      style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid rgba(185,28,28,0.28)", background: "rgba(185,28,28,0.06)", color: "#b91c1c", fontFamily: PJS, fontWeight: 700, fontSize: 12.5, cursor: "pointer" }}
                    >
                      Reject
                    </button>
                    <button
                      onClick={() => handleAcceptAndSign(enq.id)}
                      style={{ padding: "8px 16px", borderRadius: 8, border: "none", background: primaryBtn, color: primaryText, fontFamily: PJS, fontWeight: 700, fontSize: 12.5, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6 }}
                    >
                      <Handshake size={14} /> Accept & Sign
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )
      )}

      {/* TAB 3: Contracts, Orders & Delivery Tracking */}
      {(activeTab === "contracts" || activeTab === "tracking" || activeTab === "reviews") && (
        contracts.length === 0 ? (
          <div style={{ padding: 36, borderRadius: 12, background: d.card, border: `1px solid ${d.border}`, textAlign: "center" }}>
            <p style={{ fontFamily: MRP, fontSize: 13.5, color: d.textMuted, margin: 0 }}>
              No signed contracts yet. Accept a quotation in Enquiries & Quotes to generate a binding contract.
            </p>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {contracts.map(c => (
              <div key={c.id} style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 12, padding: 18, boxShadow: shadow(isDark, 1) }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 10, marginBottom: 12 }}>
                  <div>
                    <span style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: d.textMuted }}>{c.id} · {c.paymentTerms}</span>
                    <h3 style={{ fontFamily: PJS, fontWeight: 700, fontSize: 16, color: d.text, margin: "2px 0" }}>
                      {c.crop} · {c.quantityKg} kg @ ₹{c.agreedPricePerKg}/kg
                    </h3>
                    <p style={{ fontFamily: MRP, fontSize: 12, color: d.textSub, margin: 0 }}>
                      Seller: <strong>{c.sellerName}</strong> · Delivery: {c.deliveryLocation}
                    </p>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <span style={{ padding: "3px 10px", borderRadius: 6, background: d.bgAlt, border: `1px solid ${d.border}`, fontFamily: PJS, fontWeight: 700, fontSize: 11.5, color: primaryBtn }}>
                      {c.orderStatus}
                    </span>
                    <p style={{ fontFamily: PJS, fontWeight: 800, fontSize: 17, color: d.text, margin: "6px 0 0" }}>
                      ₹{c.totalValueINR.toLocaleString("en-IN")}
                    </p>
                  </div>
                </div>
                {/* Order Status Progress */}
                <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 6, marginBottom: 14 }}>
                  {(["Contract Signed", "Dispatched", "Delivered", "Settled"] as const).map((step, sIdx) => {
                    const orderIdx = ["Contract Signed", "Dispatched", "Delivered", "Settled"].indexOf(c.orderStatus);
                    const reached = sIdx <= orderIdx;
                    return (
                      <div key={step} style={{ padding: "5px 8px", borderRadius: 6, background: reached ? (isDark ? "rgba(52,211,153,0.14)" : "#dcfce7") : d.bgAlt, border: `1px solid ${reached ? primaryBtn : d.border}`, textAlign: "center" }}>
                        <span style={{ fontFamily: MRP, fontWeight: 700, fontSize: 10.5, color: reached ? primaryBtn : d.textMuted }}>{step}</span>
                      </div>
                    );
                  })}
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button
                    onClick={() =>
                      downloadPdfDocument({
                        title: "AGRI-GUARD - COMMERCIAL TRADE CONTRACT",
                        subtitle: `Contract ${c.id} | ${c.buyerType}`,
                        metadata: {
                          Buyer: `${c.buyerName} (${c.buyerType})`,
                          Seller: c.sellerName,
                          Crop: c.crop,
                          Quantity: `${c.quantityKg} kg`,
                          "Agreed Price": `INR ${c.agreedPricePerKg}/kg`,
                          "Total Contract Value": `INR ${c.totalValueINR.toLocaleString("en-IN")}`,
                          "Payment Terms": c.paymentTerms,
                        },
                        sections: [{ heading: "Delivery & Quality", lines: [`Destination: ${c.deliveryLocation}`, `Current Order Status: ${c.orderStatus}`] }],
                      }, `Contract-${c.id}.pdf`)
                    }
                    style={{ padding: "8px 12px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontFamily: PJS, fontWeight: 700, fontSize: 12, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6 }}
                  >
                    <Download size={13} /> Contract PDF
                  </button>
                  {c.orderStatus !== "Delivered" && c.orderStatus !== "Settled" && (
                    <button
                      onClick={() => handleConfirmDelivery(c.id)}
                      style={{ padding: "8px 14px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontFamily: PJS, fontWeight: 700, fontSize: 12, cursor: "pointer" }}
                    >
                      Confirm Delivery Received
                    </button>
                  )}
                  {c.orderStatus === "Delivered" && (
                    <button
                      onClick={() => handleSettle(c.id)}
                      style={{ marginLeft: "auto", padding: "8px 16px", borderRadius: 8, border: "none", background: primaryBtn, color: primaryText, fontFamily: PJS, fontWeight: 700, fontSize: 12.5, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6 }}
                    >
                      <CheckCircle2 size={14} /> Release Escrow Settlement
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {/* TAB 4: Settlements */}
      {activeTab === "settlements" && (
        settlements.length === 0 ? (
          <div style={{ padding: 36, borderRadius: 12, background: d.card, border: `1px solid ${d.border}`, textAlign: "center" }}>
            <p style={{ fontFamily: MRP, fontSize: 13.5, color: d.textMuted, margin: 0 }}>
              No settlements released yet. Confirm delivery on a signed contract to settle payment.
            </p>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {settlements.map(s => (
              <div key={s.id} style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 12, padding: 18, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
                <div>
                  <span style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: primaryBtn }}>{s.id} · {s.status}</span>
                  <h3 style={{ fontFamily: PJS, fontWeight: 700, fontSize: 15.5, color: d.text, margin: "2px 0" }}>
                    {s.crop} · Contract {s.contractId}
                  </h3>
                  <p style={{ fontFamily: MRP, fontSize: 12, color: d.textMuted, margin: 0 }}>
                    Gross: ₹{s.grossAmountINR.toLocaleString("en-IN")} · Platform Fee (2%): ₹{s.platformFeeINR.toLocaleString("en-IN")} · Net Seller Payout: ₹{s.netSellerPayoutINR.toLocaleString("en-IN")}
                  </p>
                </div>
                <button
                  onClick={() =>
                    downloadPdfDocument({
                      title: "AGRI-GUARD - ESCROW SETTLEMENT RECEIPT",
                      subtitle: `Settlement ${s.id}`,
                      metadata: {
                        Contract: s.contractId,
                        Buyer: s.buyerName,
                        Seller: s.sellerName,
                        Crop: s.crop,
                        "Gross Amount": `INR ${s.grossAmountINR.toLocaleString("en-IN")}`,
                        "Platform Fee (2%)": `INR ${s.platformFeeINR.toLocaleString("en-IN")}`,
                        "Net Seller Payout": `INR ${s.netSellerPayoutINR.toLocaleString("en-IN")}`,
                      },
                      sections: [{ heading: "Settlement Status", lines: [`Status: ${s.status}`, `Settled At: ${s.settledAt}`] }],
                    }, `Settlement-${s.id}.pdf`)
                  }
                  style={{ padding: "8px 14px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontFamily: PJS, fontWeight: 700, fontSize: 12, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6 }}
                >
                  <Download size={13} /> Receipt PDF
                </button>
              </div>
            ))}
          </div>
        )
      )}

      {/* RFQ Modal */}
      {rfqOpen && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.55)", backdropFilter: "blur(4px)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100, padding: 16 }}>
          <div style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 14, width: "100%", maxWidth: 460, padding: 24 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <h2 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 18, color: d.text, margin: 0 }}>Send Trade Enquiry (RFQ)</h2>
              <button onClick={() => setRfqOpen(false)} style={{ background: "transparent", border: "none", color: d.textMuted, fontSize: 18, cursor: "pointer" }}>✕</button>
            </div>
            <form onSubmit={handleSendEnquiry} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <input value={rfqCrop} onChange={e => setRfqCrop(e.target.value)} placeholder="Crop (e.g. Tomato, Onion)" required style={{ width: "100%", padding: "10px 12px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontFamily: MRP, fontSize: 13, boxSizing: "border-box" }} />
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <input type="number" min={10} value={rfqQty} onChange={e => setRfqQty(Number(e.target.value))} placeholder="Quantity (kg)" required style={{ width: "100%", padding: "10px 12px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontFamily: MRP, fontSize: 13, boxSizing: "border-box" }} />
                <input type="number" min={1} value={rfqTargetPrice} onChange={e => setRfqTargetPrice(Number(e.target.value))} placeholder="Target ₹/kg" required style={{ width: "100%", padding: "10px 12px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontFamily: MRP, fontSize: 13, boxSizing: "border-box" }} />
              </div>
              <input value={rfqDelivery} onChange={e => setRfqDelivery(e.target.value)} placeholder="Delivery Warehouse / Mandi" required style={{ width: "100%", padding: "10px 12px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontFamily: MRP, fontSize: 13, boxSizing: "border-box" }} />
              <textarea rows={2} value={rfqNotes} onChange={e => setRfqNotes(e.target.value)} placeholder="Quality grade, packaging, or payment terms notes" style={{ width: "100%", padding: "10px 12px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontFamily: MRP, fontSize: 13, boxSizing: "border-box" }} />
              <button type="submit" style={{ width: "100%", padding: 11, borderRadius: 8, border: "none", background: primaryBtn, color: primaryText, fontFamily: PJS, fontWeight: 700, fontSize: 13.5, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
                <Send size={14} /> Submit Trade Enquiry
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function BuyerDashboardPage() {
  return (
    <Suspense fallback={<div style={{ padding: 24 }}>Loading buyer trade desk…</div>}>
      <BuyerDashboardInner />
    </Suspense>
  );
}
