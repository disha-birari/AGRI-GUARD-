"use client";

import { useState, useEffect, type FormEvent } from "react";
import {
  Search, ShieldCheck, MapPin, Phone, Plus, Send, Handshake,
  AlertTriangle, PackageCheck, SlidersHorizontal, ShoppingBag
} from "lucide-react";
import { useAuth, useTheme } from "@/lib/context";
import { PJS, MRP, shadow } from "@/lib/ds";
import {
  maskPhoneNumber,
  type DeliveryOption,
  type MarketplaceOrder,
  type MultiFarmerRfq,
  type ProduceListing,
  type QualityGrade,
  type RfqQuotation,
} from "@/lib/marketplace-c";
import { toast } from "sonner";

type RfqWithQuotes = MultiFarmerRfq & { quotations: RfqQuotation[] };

export default function MarketplacePage() {
  const { user } = useAuth();
  const { d, isDark } = useTheme();

  const [tab, setTab] = useState<"listings" | "rfqs" | "orders">("listings");
  const [listings, setListings] = useState<ProduceListing[]>([]);
  const [rfqs, setRfqs] = useState<RfqWithQuotes[]>([]);
  const [orders, setOrders] = useState<MarketplaceOrder[]>([]);
  const [selected, setSelected] = useState<ProduceListing | null>(null);

  // Filters (left panel)
  const [q, setQ] = useState("");
  const [location, setLocation] = useState("");
  const [grade, setGrade] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [minQty, setMinQty] = useState("");
  const [delivery, setDelivery] = useState<DeliveryOption | "">("");
  const [verifiedOnly, setVerifiedOnly] = useState(false);

  // Modals
  const [showListingModal, setShowListingModal] = useState(false);
  const [showRfqModal, setShowRfqModal] = useState(false);
  const [quoteTargetRfq, setQuoteTargetRfq] = useState<RfqWithQuotes | null>(null);

  // Listing form
  const [lCrop, setLCrop] = useState("Tomato");
  const [lVariety, setLVariety] = useState("Abhinav F1");
  const [lQty, setLQty] = useState(2000);
  const [lUnit, setLUnit] = useState<"kg" | "quintal" | "tonne">("kg");
  const [lMoq, setLMoq] = useState(200);
  const [lPricingMode, setLPricingMode] = useState<"fixed" | "request_offers">("fixed");
  const [lPrice, setLPrice] = useState(26);
  const [lGrade, setLGrade] = useState<QualityGrade>("Grade A");
  const [lLocation, setLLocation] = useState(user?.district || "Nashik, Maharashtra");
  const [lPackaging, setLPackaging] = useState("25 kg crates");

  // RFQ form
  const [rCrop, setRCrop] = useState("Onion");
  const [rQty, setRQty] = useState(10000);
  const [rGrade, setRGrade] = useState<QualityGrade>("Grade A");
  const [rDest, setRDest] = useState("Vashi APMC, Navi Mumbai");

  // Quotation form
  const [qQty, setQQty] = useState(3000);
  const [qPrice, setQPrice] = useState(24);
  const [qTerms, setQTerms] = useState("Farm-gate pickup");

  const primaryBtn = isDark ? "#34d399" : "#166534";
  const primaryText = isDark ? "#052e16" : "#ffffff";

  const loadMarketplace = async () => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (location) params.set("location", location);
    if (grade) params.set("grade", grade);
    if (maxPrice) params.set("maxPrice", maxPrice);
    if (minQty) params.set("minQty", minQty);
    if (delivery) params.set("delivery", delivery);
    if (verifiedOnly) params.set("verifiedOnly", "true");

    try {
      const res = await fetch(`/api/marketplace?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setListings(json.listings || []);
        setRfqs(json.rfqs || []);
        setOrders(json.orders || []);
        if (!selected && json.listings?.length > 0) setSelected(json.listings[0]);
      }
    } catch {
      // Ignore network errors
    }
  };

  useEffect(() => {
    loadMarketplace();
  }, [q, location, grade, maxPrice, minQty, delivery, verifiedOnly]);

  const handlePublishListing = async (e: FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/marketplace", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create_listing",
        sellerId: user?.id || "farmer-guest",
        sellerName: user?.name || "Verified Grower",
        sellerPhone: user?.phone,
        sellerVerified: Boolean(user?.role === "farmer" || user?.role === "admin"),
        crop: lCrop,
        variety: lVariety,
        quantity: lQty,
        unit: lUnit,
        moq: lMoq,
        pricingMode: lPricingMode,
        expectedPricePerUnit: lPricingMode === "fixed" ? lPrice : undefined,
        qualityGrade: lGrade,
        packaging: lPackaging,
        locationLabel: lLocation,
        deliveryOptions: ["farm_gate_pickup", "arranged_transport"],
      }),
    });
    if (res.ok) {
      toast.success("Produce listing published!");
      setShowListingModal(false);
      loadMarketplace();
    } else {
      const err = await res.json().catch(() => ({}));
      toast.error(err.error || "Could not publish listing.");
    }
  };

  const handleCreateRfq = async (e: FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/marketplace", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create_rfq",
        buyerId: user?.id || "buyer-guest",
        buyerName: user?.name || "Commercial Buyer",
        crop: rCrop,
        requiredQuantityKg: rQty,
        qualitySpec: rGrade,
        deliveryDestination: rDest,
      }),
    });
    if (res.ok) {
      toast.success("Bulk RFQ posted for farmers & FPOs!");
      setShowRfqModal(false);
      setTab("rfqs");
      loadMarketplace();
    }
  };

  const handleSubmitQuote = async (e: FormEvent) => {
    e.preventDefault();
    if (!quoteTargetRfq) return;
    const res = await fetch("/api/marketplace", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "submit_quotation",
        rfqId: quoteTargetRfq.id,
        sellerId: user?.id || `seller-${Date.now()}`,
        sellerName: user?.name || "Farmer / FPO",
        offeredQuantityKg: qQty,
        pricePerKg: qPrice,
        qualityGrade: quoteTargetRfq.qualitySpec,
        deliveryTerms: qTerms,
      }),
    });
    if (res.ok) {
      toast.success("Quotation submitted!");
      setQuoteTargetRfq(null);
      loadMarketplace();
    }
  };

  const handleAcceptQuote = async (quotationId: string) => {
    const res = await fetch("/api/marketplace", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "accept_quotation", quotationId }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast.error(json.error || "Could not accept quotation.");
      return;
    }
    toast.success(`Order ${json.order.id} created (payment pending webhook verification).`);
    setTab("orders");
    loadMarketplace();
  };

  const handleOrderEvent = async (orderId: string, eventType: string) => {
    const res = await fetch("/api/marketplace", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "record_order_event", orderId, eventType }),
    });
    if (res.ok) {
      toast.success(`Recorded ${eventType.replace(/_/g, " ")}.`);
      loadMarketplace();
    }
  };

  return (
    <div style={{ maxWidth: 1320, margin: "0 auto", padding: "24px 20px" }}>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 12, marginBottom: 20 }}>
        <div>
          <h1 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 26, color: d.text, margin: "0 0 4px", letterSpacing: "-0.02em" }}>
            AgriGuard B2B Produce Marketplace
          </h1>
          <p style={{ fontFamily: MRP, fontSize: 13.5, color: d.textMuted, margin: 0 }}>
            Discover verified growers, post bulk multi-farmer RFQs, compare quotations, and track delivery & settlement.
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button onClick={() => setShowRfqModal(true)} style={{ padding: "9px 14px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.card, color: d.text, fontFamily: PJS, fontWeight: 700, fontSize: 12.5, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6 }}>
            <Send size={14} /> Post Bulk RFQ
          </button>
          <button onClick={() => setShowListingModal(true)} style={{ padding: "9px 15px", borderRadius: 8, border: "none", background: primaryBtn, color: primaryText, fontFamily: PJS, fontWeight: 700, fontSize: 12.5, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6 }}>
            <Plus size={14} /> Publish Produce Listing
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", background: d.bgAlt, padding: 4, borderRadius: 10, border: `1px solid ${d.border}`, marginBottom: 20 }}>
        {([
          { id: "listings", label: `Produce Listings (${listings.length})` },
          { id: "rfqs",     label: `Multi-Farmer RFQs (${rfqs.length})` },
          { id: "orders",   label: `Orders & Fulfillment (${orders.length})` },
        ] as const).map(t => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            style={{
              flex: 1, minWidth: 150, padding: "9px 12px", borderRadius: 8, border: "none",
              background: tab === t.id ? d.card : "transparent",
              color: tab === t.id ? d.text : d.textMuted,
              fontFamily: PJS, fontWeight: 700, fontSize: 12.5, cursor: "pointer",
              boxShadow: tab === t.id ? shadow(isDark, 1) : "none",
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: 3-Column IndiaMART-style Layout */}
      {tab === "listings" && (
        <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr_300px] gap-4">
          {/* Left Filter Panel */}
          <aside style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 12, padding: 16, height: "fit-content" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 12 }}>
              <SlidersHorizontal size={15} color={primaryBtn} />
              <strong style={{ fontFamily: PJS, fontSize: 14, color: d.text }}>Filters</strong>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <div style={{ position: "relative" }}>
                <Search size={14} color={d.textMuted} style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)" }} />
                <input value={q} onChange={e => setQ(e.target.value)} placeholder="Crop, variety..." style={{ width: "100%", padding: "8px 10px 8px 30px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontFamily: MRP, fontSize: 12.5, boxSizing: "border-box" }} />
              </div>
              <input value={location} onChange={e => setLocation(e.target.value)} placeholder="Location (e.g. Nashik)" style={{ padding: "8px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontFamily: MRP, fontSize: 12.5 }} />
              <select value={grade} onChange={e => setGrade(e.target.value)} style={{ padding: "8px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontFamily: MRP, fontSize: 12.5 }}>
                <option value="">All Grades</option>
                <option>Export Grade</option><option>Grade A</option><option>Grade B</option><option>Grade C</option>
              </select>
              <select value={delivery} onChange={e => setDelivery(e.target.value as any)} style={{ padding: "8px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontFamily: MRP, fontSize: 12.5 }}>
                <option value="">Any Delivery</option>
                <option value="farm_gate_pickup">Farm-gate pickup</option>
                <option value="buyer_pickup">Buyer pickup</option>
                <option value="arranged_transport">Arranged transport</option>
              </select>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                <input type="number" value={minQty} onChange={e => setMinQty(e.target.value)} placeholder="Min qty" style={{ padding: "7px 8px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontFamily: MRP, fontSize: 12 }} />
                <input type="number" value={maxPrice} onChange={e => setMaxPrice(e.target.value)} placeholder="Max ₹" style={{ padding: "7px 8px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontFamily: MRP, fontSize: 12 }} />
              </div>
              <label style={{ display: "flex", alignItems: "center", gap: 6, fontFamily: MRP, fontSize: 12, color: d.textSub, cursor: "pointer" }}>
                <input type="checkbox" checked={verifiedOnly} onChange={e => setVerifiedOnly(e.target.checked)} />
                Verified sellers only
              </label>
            </div>
          </aside>

          {/* Center Produce Cards */}
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {listings.length === 0 ? (
              <div style={{ padding: 40, borderRadius: 12, background: d.card, border: `1px solid ${d.border}`, textAlign: "center" }}>
                <ShoppingBag size={28} color={d.textMuted} style={{ margin: "0 auto 10px" }} />
                <p style={{ fontFamily: PJS, fontWeight: 700, fontSize: 15, color: d.text, margin: "0 0 6px" }}>No matching produce listings</p>
                <p style={{ fontFamily: MRP, fontSize: 13, color: d.textMuted, margin: "0 0 14px" }}>
                  Publish a harvest listing or post a bulk RFQ so farmers & FPOs can send quotations.
                </p>
              </div>
            ) : listings.map(l => (
              <div
                key={l.id}
                onClick={() => setSelected(l)}
                style={{
                  padding: 16, borderRadius: 12, background: d.card,
                  border: `1.5px solid ${selected?.id === l.id ? primaryBtn : d.border}`,
                  cursor: "pointer", boxShadow: shadow(isDark, 1),
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8, marginBottom: 6 }}>
                  <div>
                    <h3 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 16, color: d.text, margin: 0 }}>
                      {l.crop} · <span style={{ fontWeight: 600, color: d.textSub }}>{l.variety}</span>
                    </h3>
                    <p style={{ fontFamily: MRP, fontSize: 12, color: d.textMuted, margin: "2px 0 0", display: "flex", alignItems: "center", gap: 4 }}>
                      <MapPin size={12} /> {l.locationLabel} · {l.qualityGrade} · Harvest: {l.harvestDate}
                    </p>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <p style={{ fontFamily: PJS, fontWeight: 800, fontSize: 16, color: primaryBtn, margin: 0 }}>
                      {l.pricingMode === "fixed" ? `₹${l.expectedPricePerUnit}/${l.unit}` : "Request Offers"}
                    </p>
                    <p style={{ fontFamily: MRP, fontSize: 11.5, color: d.textMuted, margin: 0 }}>
                      {l.quantity.toLocaleString("en-IN")} {l.unit} · MOQ {l.moq}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Right Seller & Enquiry Panel */}
          <aside style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 12, padding: 18, height: "fit-content" }}>
            {selected ? (
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6 }}>
                  <span style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: d.textMuted, textTransform: "uppercase" }}>Selected Listing</span>
                  {selected.sellerVerified && (
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 3, fontFamily: PJS, fontWeight: 700, fontSize: 10.5, color: primaryBtn }}>
                      <ShieldCheck size={12} /> Verified
                    </span>
                  )}
                </div>
                <h2 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 18, color: d.text, margin: "0 0 4px" }}>{selected.crop} ({selected.variety})</h2>
                <p style={{ fontFamily: MRP, fontSize: 12.5, color: d.textSub, margin: "0 0 12px" }}>
                  Seller: <strong>{selected.sellerName}</strong><br />
                  Location: {selected.locationLabel}<br />
                  Packaging: {selected.packaging}
                </p>
                <p style={{ fontFamily: MRP, fontSize: 12, color: d.textMuted, display: "flex", alignItems: "center", gap: 5, margin: "0 0 14px" }}>
                  <Phone size={13} /> {maskPhoneNumber(selected.sellerPhone)}
                </p>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  <button
                    onClick={() => { setRCrop(selected.crop); setRQty(Math.max(selected.moq, 500)); setShowRfqModal(true); }}
                    style={{ width: "100%", padding: 10, borderRadius: 8, border: "none", background: primaryBtn, color: primaryText, fontFamily: PJS, fontWeight: 700, fontSize: 13, cursor: "pointer" }}
                  >
                    Send Enquiry / Request Quotation
                  </button>
                </div>
              </div>
            ) : (
              <p style={{ fontFamily: MRP, fontSize: 12.5, color: d.textMuted, margin: 0 }}>
                Select a produce listing to view seller details, masked contact, and enquiry options.
              </p>
            )}
          </aside>
        </div>
      )}

      {/* TAB 2: Multi-Farmer Bulk RFQs */}
      {tab === "rfqs" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {rfqs.length === 0 ? (
            <div style={{ padding: 36, borderRadius: 12, background: d.card, border: `1px solid ${d.border}`, textAlign: "center" }}>
              <p style={{ fontFamily: MRP, fontSize: 13.5, color: d.textMuted, margin: 0 }}>
                No bulk RFQs posted yet. Click &ldquo;Post Bulk RFQ&rdquo; to invite multiple farmers and FPOs to quote.
              </p>
            </div>
          ) : rfqs.map(rfq => (
            <div key={rfq.id} style={{ padding: 18, borderRadius: 12, background: d.card, border: `1px solid ${d.border}` }}>
              <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 10, marginBottom: 12 }}>
                <div>
                  <span style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: d.textMuted, textTransform: "uppercase" }}>
                    {rfq.id} · {rfq.status.replace(/_/g, " ")}
                  </span>
                  <h3 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 17, color: d.text, margin: "2px 0" }}>
                    Need {rfq.requiredQuantityKg.toLocaleString("en-IN")} kg {rfq.crop} ({rfq.qualitySpec})
                  </h3>
                  <p style={{ fontFamily: MRP, fontSize: 12, color: d.textSub, margin: 0 }}>
                    Buyer: {rfq.buyerName} · Destination: {rfq.deliveryDestination} · Filled: {rfq.acceptedQuantityKg.toLocaleString("en-IN")} kg
                  </p>
                </div>
                {rfq.status !== "fulfilled" && (
                  <button
                    onClick={() => { setQuoteTargetRfq(rfq); setQQty(Math.min(3000, Math.max(100, rfq.requiredQuantityKg - rfq.acceptedQuantityKg))); }}
                    style={{ alignSelf: "flex-start", padding: "8px 14px", borderRadius: 8, border: "none", background: primaryBtn, color: primaryText, fontFamily: PJS, fontWeight: 700, fontSize: 12.5, cursor: "pointer" }}
                  >
                    + Submit Farmer Quote
                  </button>
                )}
              </div>

              {rfq.quotations.length > 0 && (
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {rfq.quotations.map(qt => (
                    <div key={qt.id} style={{ padding: 12, borderRadius: 9, background: d.bgAlt, border: `1px solid ${d.border}`, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                      <div>
                        <strong style={{ fontFamily: PJS, fontSize: 13.5, color: d.text }}>{qt.sellerName}</strong>
                        <p style={{ fontFamily: MRP, fontSize: 12, color: d.textSub, margin: 0 }}>
                          {qt.offeredQuantityKg.toLocaleString("en-IN")} kg @ <strong>₹{qt.pricePerKg}/kg</strong> · {qt.qualityGrade} · {qt.deliveryTerms}
                        </p>
                      </div>
                      {qt.status === "accepted" ? (
                        <span style={{ fontFamily: PJS, fontWeight: 700, fontSize: 11.5, color: primaryBtn }}>Accepted</span>
                      ) : (
                        <button onClick={() => handleAcceptQuote(qt.id)} style={{ padding: "7px 12px", borderRadius: 7, border: "none", background: primaryBtn, color: primaryText, fontFamily: PJS, fontWeight: 700, fontSize: 12, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 5 }}>
                          <Handshake size={13} /> Accept & Order
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* TAB 3: Orders & Events */}
      {tab === "orders" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {orders.length === 0 ? (
            <div style={{ padding: 36, borderRadius: 12, background: d.card, border: `1px solid ${d.border}`, textAlign: "center" }}>
              <p style={{ fontFamily: MRP, fontSize: 13.5, color: d.textMuted, margin: 0 }}>No marketplace orders yet.</p>
            </div>
          ) : orders.map(o => (
            <div key={o.id} style={{ padding: 18, borderRadius: 12, background: d.card, border: `1px solid ${d.border}` }}>
              <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8, marginBottom: 10 }}>
                <div>
                  <span style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: d.textMuted }}>
                    {o.id} · Fulfillment: {o.fulfillmentStatus} · Payment: {o.paymentStatus}
                  </span>
                  <h3 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 16, color: d.text, margin: "2px 0" }}>
                    {o.crop} · {o.quantityKg.toLocaleString("en-IN")} kg @ ₹{o.unitPriceINR}/kg (Total ₹{o.totalINR.toLocaleString("en-IN")})
                  </h3>
                </div>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  <button onClick={() => handleOrderEvent(o.id, "pickup")} style={{ padding: "6px 10px", borderRadius: 7, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontSize: 11.5, fontFamily: PJS, fontWeight: 700, cursor: "pointer" }}>Pickup</button>
                  <button onClick={() => handleOrderEvent(o.id, "quality_check")} style={{ padding: "6px 10px", borderRadius: 7, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontSize: 11.5, fontFamily: PJS, fontWeight: 700, cursor: "pointer" }}>QC Pass</button>
                  <button onClick={() => handleOrderEvent(o.id, "delivered")} style={{ padding: "6px 10px", borderRadius: 7, border: "none", background: primaryBtn, color: primaryText, fontSize: 11.5, fontFamily: PJS, fontWeight: 700, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 4 }}>
                    <PackageCheck size={13} /> Delivered
                  </button>
                  <button onClick={() => handleOrderEvent(o.id, "discrepancy")} style={{ padding: "6px 10px", borderRadius: 7, border: "1px solid rgba(185,28,28,0.3)", background: "rgba(185,28,28,0.06)", color: "#b91c1c", fontSize: 11.5, fontFamily: PJS, fontWeight: 700, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 4 }}>
                    <AlertTriangle size={13} /> Discrepancy
                  </button>
                </div>
              </div>
              <p style={{ fontFamily: MRP, fontSize: 11.5, color: d.textMuted, margin: 0 }}>
                Payment status is updated only via verified server-side payment gateway webhooks.
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Listing Modal */}
      {showListingModal && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.55)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 120, padding: 16 }}>
          <form onSubmit={handlePublishListing} style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 14, width: "100%", maxWidth: 460, padding: 22, display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h2 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 18, color: d.text, margin: 0 }}>Publish Produce Listing</h2>
              <button type="button" onClick={() => setShowListingModal(false)} style={{ background: "transparent", border: "none", color: d.textMuted, fontSize: 18, cursor: "pointer" }}>✕</button>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <input required value={lCrop} onChange={e => setLCrop(e.target.value)} placeholder="Crop" style={{ padding: "9px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontSize: 13 }} />
              <input value={lVariety} onChange={e => setLVariety(e.target.value)} placeholder="Variety" style={{ padding: "9px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontSize: 13 }} />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
              <input type="number" min={1} value={lQty} onChange={e => setLQty(Number(e.target.value))} placeholder="Qty" style={{ padding: "9px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontSize: 13 }} />
              <select value={lUnit} onChange={e => setLUnit(e.target.value as any)} style={{ padding: "9px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontSize: 13 }}>
                <option value="kg">kg</option><option value="quintal">quintal</option><option value="tonne">tonne</option>
              </select>
              <input type="number" min={1} value={lMoq} onChange={e => setLMoq(Number(e.target.value))} placeholder="MOQ" style={{ padding: "9px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontSize: 13 }} />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <select value={lPricingMode} onChange={e => setLPricingMode(e.target.value as any)} style={{ padding: "9px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontSize: 13 }}>
                <option value="fixed">Fixed expected price</option>
                <option value="request_offers">Request offers</option>
              </select>
              {lPricingMode === "fixed" && (
                <input type="number" min={1} value={lPrice} onChange={e => setLPrice(Number(e.target.value))} placeholder="₹/unit" style={{ padding: "9px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontSize: 13 }} />
              )}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <select value={lGrade} onChange={e => setLGrade(e.target.value as any)} style={{ padding: "9px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontSize: 13 }}>
                <option>Grade A</option><option>Grade B</option><option>Grade C</option><option>Export Grade</option>
              </select>
              <input value={lPackaging} onChange={e => setLPackaging(e.target.value)} placeholder="Packaging" style={{ padding: "9px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontSize: 13 }} />
            </div>
            <input required value={lLocation} onChange={e => setLLocation(e.target.value)} placeholder="Farm / collection-centre location" style={{ padding: "9px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontSize: 13 }} />
            <button type="submit" style={{ padding: 11, borderRadius: 8, border: "none", background: primaryBtn, color: primaryText, fontFamily: PJS, fontWeight: 700, fontSize: 13.5, cursor: "pointer" }}>Publish Listing</button>
          </form>
        </div>
      )}

      {/* Bulk RFQ Modal */}
      {showRfqModal && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.55)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 120, padding: 16 }}>
          <form onSubmit={handleCreateRfq} style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 14, width: "100%", maxWidth: 440, padding: 22, display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h2 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 18, color: d.text, margin: 0 }}>Post Bulk RFQ (Multi-Farmer)</h2>
              <button type="button" onClick={() => setShowRfqModal(false)} style={{ background: "transparent", border: "none", color: d.textMuted, fontSize: 18, cursor: "pointer" }}>✕</button>
            </div>
            <input required value={rCrop} onChange={e => setRCrop(e.target.value)} placeholder="Crop (e.g. Onion)" style={{ padding: "9px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontSize: 13 }} />
            <input type="number" min={50} value={rQty} onChange={e => setRQty(Number(e.target.value))} placeholder="Required quantity (kg)" style={{ padding: "9px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontSize: 13 }} />
            <select value={rGrade} onChange={e => setRGrade(e.target.value as any)} style={{ padding: "9px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontSize: 13 }}>
              <option>Grade A</option><option>Grade B</option><option>Export Grade</option>
            </select>
            <input required value={rDest} onChange={e => setRDest(e.target.value)} placeholder="Delivery destination" style={{ padding: "9px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontSize: 13 }} />
            <button type="submit" style={{ padding: 11, borderRadius: 8, border: "none", background: primaryBtn, color: primaryText, fontFamily: PJS, fontWeight: 700, fontSize: 13.5, cursor: "pointer" }}>Post RFQ</button>
          </form>
        </div>
      )}

      {/* Quote Modal */}
      {quoteTargetRfq && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.55)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 120, padding: 16 }}>
          <form onSubmit={handleSubmitQuote} style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 14, width: "100%", maxWidth: 420, padding: 22, display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h2 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 17, color: d.text, margin: 0 }}>Quote for {quoteTargetRfq.crop}</h2>
              <button type="button" onClick={() => setQuoteTargetRfq(null)} style={{ background: "transparent", border: "none", color: d.textMuted, fontSize: 18, cursor: "pointer" }}>✕</button>
            </div>
            <input type="number" min={1} value={qQty} onChange={e => setQQty(Number(e.target.value))} placeholder="Offered quantity (kg)" style={{ padding: "9px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontSize: 13 }} />
            <input type="number" min={1} value={qPrice} onChange={e => setQPrice(Number(e.target.value))} placeholder="Price per kg (₹)" style={{ padding: "9px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontSize: 13 }} />
            <input value={qTerms} onChange={e => setQTerms(e.target.value)} placeholder="Delivery terms" style={{ padding: "9px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontSize: 13 }} />
            <button type="submit" style={{ padding: 11, borderRadius: 8, border: "none", background: primaryBtn, color: primaryText, fontFamily: PJS, fontWeight: 700, fontSize: 13.5, cursor: "pointer" }}>Submit Quotation</button>
          </form>
        </div>
      )}
    </div>
  );
}
