"use client";

import { useState, useEffect } from "react";
import { 
  ShoppingBag, Sparkles, HeartHandshake, Truck, ShieldCheck, 
  MapPin, Clock, Users, ArrowRight, CheckCircle2, Leaf, 
  Percent, ChevronRight, Phone, AlertCircle, Download
} from "lucide-react";
import { useAuth, useTheme } from "@/lib/context";
import { PJS, MRP, shadow } from "@/lib/ds";
import { getLatestPhiStatus } from "@/lib/phi-tracker";
import { downloadPdfDocument } from "@/lib/pdf-builder";
import type { TradeEnquiry, TradeContract, TradeSettlement } from "@/lib/trade-engine";
import { toast } from "sonner";

export default function DirectMarketplacePage() {
  const { d, isDark } = useTheme();
  const { user } = useAuth();

  const [batches, setBatches] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterCrop, setFilterCrop] = useState("All");
  const [organicOnly, setOrganicOnly] = useState(false);
  const [selectedBatch, setSelectedBatch] = useState<any | null>(null);

  // Pre-order Form State
  const [orderKg, setOrderKg] = useState<number>(10);
  const [isSocietyGroup, setIsSocietyGroup] = useState(false);
  const [customerName, setCustomerName] = useState(user?.name || "");
  const [customerPhone, setCustomerPhone] = useState(user?.phone || "");
  const [customerAddress, setCustomerAddress] = useState(
    user?.village ? `${user.village}${user.district ? `, ${user.district}` : ""}` : user?.district || ""
  );
  const [submitting, setSubmitting] = useState(false);
  const [orderReceipt, setOrderReceipt] = useState<any | null>(null);

  // Farmer Listing Form State
  const [isListingModalOpen, setIsListingModalOpen] = useState(false);
  const [newCrop, setNewCrop] = useState("Tomatoes");
  const [newVariety, setNewVariety] = useState("Abhinav F1 Fresh");
  const [newAvailableKg, setNewAvailableKg] = useState(500);
  const [newFarmerPrice, setNewFarmerPrice] = useState(25);
  const [newSupermarketPrice, setNewSupermarketPrice] = useState(48);
  const [newBioCert, setNewBioCert] = useState<"100% Organic" | "Low-Residue Bio-Input" | "Natural Farming (SPNF)">("100% Organic");
  const [newHarvestSchedule, setNewHarvestSchedule] = useState("Tomorrow, 6:00 AM");
  const phiStatus = getLatestPhiStatus(user?.id);

  // Seller B2B Trade Desk State
  const [sellerTab, setSellerTab] = useState<"batches" | "enquiries" | "contracts" | "settlements">("batches");
  const [sellerEnquiries, setSellerEnquiries] = useState<TradeEnquiry[]>([]);
  const [sellerContracts, setSellerContracts] = useState<TradeContract[]>([]);
  const [sellerSettlements, setSellerSettlements] = useState<TradeSettlement[]>([]);
  const [quoteInputs, setQuoteInputs] = useState<Record<string, number>>({});
  const [quoteNotes, setQuoteNotes] = useState<Record<string, string>>({});

  const fetchSellerTrade = async () => {
    try {
      const uid = user?.id || "f1";
      const res = await fetch(`/api/trade?role=seller&userId=${encodeURIComponent(uid)}`);
      if (res.ok) {
        const json = await res.json();
        setSellerEnquiries(json.enquiries || []);
        setSellerContracts(json.contracts || []);
        setSellerSettlements(json.settlements || []);
      }
    } catch {
      // Ignore trade fetch errors
    }
  };

  useEffect(() => {
    fetchSellerTrade();
  }, [user?.id]);

  const handleSellerQuote = async (enq: TradeEnquiry) => {
    const price = quoteInputs[enq.id] ?? enq.quotedPricePerKg ?? enq.targetPricePerKg;
    const message = quoteNotes[enq.id]?.trim() || undefined;
    const action = enq.status === "Enquiry Sent" ? "send_quotation" : "counter_offer";
    const res = await fetch("/api/trade", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action,
        enquiryId: enq.id,
        actor: "seller",
        actorName: user?.name || "Farmer Seller",
        sellerId: user?.id || "f1",
        sellerName: user?.name || "Farmer Seller",
        quotedPricePerKg: price,
        pricePerKg: price,
        paymentTerms: "Escrow 100% on Delivery",
        message,
      }),
    });
    if (res.ok) {
      toast.success(`Quotation ₹${price}/kg sent to ${enq.buyerName}.`);
      setQuoteNotes(p => ({ ...p, [enq.id]: "" }));
      fetchSellerTrade();
    } else {
      const err = await res.json().catch(() => ({}));
      toast.error(err.error || "Failed to send quotation.");
    }
  };

  const handleSellerReject = async (enquiryId: string) => {
    const res = await fetch("/api/trade", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "reject_enquiry",
        enquiryId,
        actor: "seller",
        actorName: user?.name || "Farmer Seller",
        reason: "Seller declined enquiry.",
      }),
    });
    if (res.ok) {
      toast.success("Enquiry declined.");
      fetchSellerTrade();
    } else {
      toast.error("Failed to decline enquiry.");
    }
  };

  const handleSellerAccept = async (enquiryId: string) => {
    const res = await fetch("/api/trade", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "accept_and_sign",
        enquiryId,
        sellerId: user?.id || "f1",
        sellerName: user?.name || "Farmer Seller",
      }),
    });
    if (res.ok) {
      toast.success("Contract signed with buyer!");
      await fetchSellerTrade();
      setSellerTab("contracts");
    } else {
      const err = await res.json().catch(() => ({}));
      toast.error(err.error || "Failed to sign contract.");
    }
  };

  const handleSellerDispatch = async (contractId: string) => {
    const res = await fetch("/api/trade", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "update_order_status", contractId, orderStatus: "Dispatched" }),
    });
    if (res.ok) {
      toast.success("Order marked Dispatched.");
      fetchSellerTrade();
    } else {
      const err = await res.json().catch(() => ({}));
      toast.error(err.error || "Failed to update order status.");
    }
  };

  const fetchBatches = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/direct?crop=${encodeURIComponent(filterCrop)}&organic=${organicOnly}`);
      if (res.ok) {
        const json = await res.json();
        setBatches(json.batches || []);
      }
    } catch (err) {
      console.error("Failed to load direct harvest batches", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBatches();
  }, [filterCrop, organicOnly]);

  const handleCreateBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/direct", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_batch",
          farmerId: user?.id || "f-user",
          farmerName: user?.name || "Farmer",
          farmerVillage: user?.village || "",
          farmerDistrict: user?.district || "",
          farmerPhone: user?.phone || "",
          crop: newCrop,
          variety: newVariety,
          harvestSchedule: newHarvestSchedule,
          availableKg: newAvailableKg,
          minOrderKg: 5,
          farmerPricePerKg: newFarmerPrice,
          mandiDistressPricePerKg: Math.round(newFarmerPrice * 0.45),
          supermarketPricePerKg: newSupermarketPrice,
          bioCertification: newBioCert,
          pesticideFreeDays: 40,
          image: newCrop.toLowerCase().includes("onion") 
            ? "https://images.unsplash.com/photo-1618512496248-a07fe83aa8cb?w=600&auto=format&fit=crop"
            : newCrop.toLowerCase().includes("grape")
            ? "https://images.unsplash.com/photo-1537640538966-79f369143f8f?w=600&auto=format&fit=crop"
            : "https://images.unsplash.com/photo-1592924357228-91a4daadcfea?w=600&auto=format&fit=crop",
          societyGroupDiscountPercent: 10
        })
      });
      if (res.ok) {
        toast.success("Harvest batch published to marketplace!");
        setIsListingModalOpen(false);
        await fetchBatches();
      } else {
        toast.error("Could not publish harvest batch.");
      }
    } catch (err) {
      console.error("Failed to create batch", err);
    } finally {
      setSubmitting(false);
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBatch) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/direct", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          batchId: selectedBatch.id,
          customerName,
          customerPhone,
          customerAddress,
          orderKg,
          isSocietyGroupOrder: isSocietyGroup
        })
      });
      if (res.ok) {
        const json = await res.json();
        setOrderReceipt(json.receipt);
        setSelectedBatch(null);
        await fetchBatches();
      }
    } catch (err) {
      console.error("Order error", err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      {/* Header Banner */}
      <div style={{ marginBottom: 24, display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 14 }}>
        <div style={{ flex: 1, minWidth: 280 }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "4px 12px", borderRadius: 999, background: "rgba(69,99,72,0.1)", border: "1px solid rgba(69,99,72,0.25)", marginBottom: 8 }}>
            <Sparkles size={13} color="#456348" />
            <span style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: "#456348", textTransform: "uppercase", letterSpacing: "0.08em" }}>
              Enterprise Breakthrough: Kisan-to-Kitchen Direct
            </span>
          </div>
          <h1 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 26, color: d.text, margin: "0 0 6px" }}>
            🌱 Kisan-to-Kitchen — Direct Farm Pre-Order Marketplace
          </h1>
          <p style={{ fontFamily: MRP, fontSize: 14, color: d.textMuted, margin: 0 }}>
            Direct farm-to-doorstep connect. Farmers get <strong>+168% higher earnings</strong> than mandi distress rates, and consumers get <strong>farm-fresh produce 38% cheaper</strong> than supermarkets.
          </p>
        </div>

        {/* Farmer Action Button */}
        <button
          onClick={() => setIsListingModalOpen(true)}
          style={{
            padding: "10px 18px",
            borderRadius: 10,
            background: "#456348",
            color: "#fff",
            border: "none",
            fontFamily: PJS,
            fontWeight: 800,
            fontSize: 13,
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: 8,
            boxShadow: shadow(isDark, 1)
          }}
        >
          <Leaf size={16} />+ List My Harvest (Farmer)
        </button>
      </div>

      {/* Impact Stats Row */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12, marginBottom: 24 }}>
        {[
          { label: "Middleman Markup Eliminated", val: "0% Cut", desc: "100% transparent pricing", col: "#456348" },
          { label: "Farmer Extra Income", val: "+168%", desc: "vs APMC distress mandi rates", col: "#c4501a" },
          { label: "Consumer Savings", val: "38% Off", desc: "vs Supermarket retail prices", col: "#436464" },
          { label: "Farm-to-Plate Time", val: "<12 Hours", desc: "Zero chemical ripening", col: "#8b5e3c" },
        ].map((kpi, idx) => (
          <div key={idx} style={{ padding: "14px 16px", borderRadius: 14, background: d.card, border: `1px solid ${d.border}`, boxShadow: shadow(isDark, 1) }}>
            <p style={{ fontFamily: MRP, fontSize: 11, color: d.textMuted, margin: "0 0 2px" }}>{kpi.label}</p>
            <p style={{ fontFamily: PJS, fontWeight: 900, fontSize: 22, color: kpi.col, margin: "0 0 2px" }}>{kpi.val}</p>
            <p style={{ fontFamily: MRP, fontSize: 10, color: d.textMuted, margin: 0 }}>{kpi.desc}</p>
          </div>
        ))}
      </div>

      {/* Seller Trade Desk Tabs */}
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", background: d.bgAlt, padding: 4, borderRadius: 10, border: `1px solid ${d.border}`, marginBottom: 18 }}>
        {([
          { id: "batches",     label: `Harvest Batches (${batches.length})` },
          { id: "enquiries",   label: `Buyer Enquiries & Quotes (${sellerEnquiries.length})` },
          { id: "contracts",   label: `Contracts & Dispatch (${sellerContracts.length})` },
          { id: "settlements", label: `Settlements (${sellerSettlements.length})` },
        ] as const).map(t => (
          <button
            key={t.id}
            onClick={() => setSellerTab(t.id)}
            style={{
              flex: 1, minWidth: 140, padding: "9px 12px", borderRadius: 8, border: "none",
              background: sellerTab === t.id ? d.card : "transparent",
              color: sellerTab === t.id ? d.text : d.textMuted,
              fontFamily: PJS, fontWeight: 700, fontSize: 12.5, cursor: "pointer",
              boxShadow: sellerTab === t.id ? shadow(isDark, 1) : "none",
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {sellerTab === "enquiries" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 12, marginBottom: 28 }}>
          {sellerEnquiries.length === 0 ? (
            <div style={{ padding: 32, borderRadius: 12, background: d.card, border: `1px solid ${d.border}`, textAlign: "center" }}>
              <p style={{ fontFamily: MRP, fontSize: 13.5, color: d.textMuted, margin: 0 }}>
                No buyer enquiries yet. Wholesalers, retailers, and exporters can send RFQs on your harvest batches.
              </p>
            </div>
          ) : sellerEnquiries.map(enq => (
            <div key={enq.id} style={{ padding: 18, borderRadius: 12, background: d.card, border: `1px solid ${d.border}` }}>
              <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8, marginBottom: 10 }}>
                <div>
                  <span style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: d.textMuted }}>{enq.id} · {enq.buyerType}</span>
                  <h3 style={{ fontFamily: PJS, fontWeight: 700, fontSize: 16, color: d.text, margin: "2px 0" }}>
                    {enq.buyerName} wants {enq.quantityKg} kg {enq.crop}
                  </h3>
                  <p style={{ fontFamily: MRP, fontSize: 12, color: d.textMuted, margin: 0 }}>Delivery: {enq.deliveryLocation}</p>
                </div>
                <div style={{ textAlign: "right" }}>
                  <span style={{ padding: "3px 10px", borderRadius: 6, background: d.bgAlt, border: `1px solid ${d.border}`, fontFamily: PJS, fontWeight: 700, fontSize: 11.5, color: "#166534" }}>
                    {enq.status}
                  </span>
                  <p style={{ fontFamily: PJS, fontWeight: 800, fontSize: 14, color: d.text, margin: "6px 0 0" }}>
                    Target: ₹{enq.targetPricePerKg}/kg {enq.quotedPricePerKg ? `· Latest Quote: ₹${enq.quotedPricePerKg}/kg` : ""}
                  </p>
                </div>
              </div>
              {/* Negotiation Thread */}
              {enq.negotiations && enq.negotiations.length > 0 && (
                <div style={{ display: "flex", flexDirection: "column", gap: 6, padding: 12, borderRadius: 9, background: d.bgAlt, border: `1px solid ${d.border}`, marginBottom: 12 }}>
                  {enq.negotiations.map(n => (
                    <div key={n.id} style={{ display: "flex", justifyContent: "space-between", fontSize: 12, fontFamily: MRP, color: d.textSub }}>
                      <span><strong>{n.actor === "seller" ? "You" : n.actorName}:</strong> {n.message}</span>
                      <span style={{ fontWeight: 700 }}>₹{n.pricePerKg}/kg</span>
                    </div>
                  ))}
                </div>
              )}

              {enq.status !== "Contract Signed" && enq.status !== "Rejected" && (
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                  <input
                    type="number"
                    min={1}
                    value={quoteInputs[enq.id] ?? enq.quotedPricePerKg ?? enq.targetPricePerKg}
                    onChange={e => setQuoteInputs(p => ({ ...p, [enq.id]: Number(e.target.value) }))}
                    placeholder="₹/kg"
                    style={{ width: 105, padding: "8px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontFamily: MRP, fontSize: 13 }}
                  />
                  <input
                    type="text"
                    value={quoteNotes[enq.id] ?? ""}
                    onChange={e => setQuoteNotes(p => ({ ...p, [enq.id]: e.target.value }))}
                    placeholder="Optional note (e.g. harvest date, grade)"
                    style={{ flex: 1, minWidth: 180, padding: "8px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontFamily: MRP, fontSize: 12.5 }}
                  />
                  <button onClick={() => handleSellerQuote(enq)} style={{ padding: "8px 14px", borderRadius: 8, border: "none", background: "#166534", color: "#fff", fontFamily: PJS, fontWeight: 700, fontSize: 12.5, cursor: "pointer" }}>
                    {enq.status === "Enquiry Sent" ? "Send Quotation" : "Counter-Offer"}
                  </button>
                  <button onClick={() => handleSellerReject(enq.id)} style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid rgba(185,28,28,0.28)", background: "rgba(185,28,28,0.06)", color: "#b91c1c", fontFamily: PJS, fontWeight: 700, fontSize: 12.5, cursor: "pointer" }}>
                    Reject
                  </button>
                  <button onClick={() => handleSellerAccept(enq.id)} style={{ padding: "8px 14px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontFamily: PJS, fontWeight: 700, fontSize: 12.5, cursor: "pointer" }}>
                    Accept & Sign
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {sellerTab === "contracts" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 12, marginBottom: 28 }}>
          {sellerContracts.length === 0 ? (
            <div style={{ padding: 32, borderRadius: 12, background: d.card, border: `1px solid ${d.border}`, textAlign: "center" }}>
              <p style={{ fontFamily: MRP, fontSize: 13.5, color: d.textMuted, margin: 0 }}>No active seller contracts yet.</p>
            </div>
          ) : sellerContracts.map(c => (
            <div key={c.id} style={{ padding: 18, borderRadius: 12, background: d.card, border: `1px solid ${d.border}`, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
              <div>
                <span style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: d.textMuted }}>{c.id} · {c.orderStatus}</span>
                <h3 style={{ fontFamily: PJS, fontWeight: 700, fontSize: 15.5, color: d.text, margin: "2px 0" }}>
                  {c.crop} · {c.quantityKg} kg @ ₹{c.agreedPricePerKg}/kg (₹{c.totalValueINR.toLocaleString("en-IN")})
                </h3>
                <p style={{ fontFamily: MRP, fontSize: 12, color: d.textMuted, margin: 0 }}>Buyer: {c.buyerName} ({c.buyerType}) · {c.deliveryLocation}</p>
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
                {c.orderStatus === "Contract Signed" && (
                  <button onClick={() => handleSellerDispatch(c.id)} style={{ padding: "8px 14px", borderRadius: 8, border: "none", background: "#166534", color: "#fff", fontFamily: PJS, fontWeight: 700, fontSize: 12.5, cursor: "pointer" }}>
                    Mark Order Dispatched
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {sellerTab === "settlements" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 12, marginBottom: 28 }}>
          {sellerSettlements.length === 0 ? (
            <div style={{ padding: 32, borderRadius: 12, background: d.card, border: `1px solid ${d.border}`, textAlign: "center" }}>
              <p style={{ fontFamily: MRP, fontSize: 13.5, color: d.textMuted, margin: 0 }}>No settled payouts yet.</p>
            </div>
          ) : sellerSettlements.map(s => (
            <div key={s.id} style={{ padding: 18, borderRadius: 12, background: d.card, border: `1px solid ${d.border}`, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
              <div>
                <span style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: "#166534" }}>{s.id} · {s.status}</span>
                <h3 style={{ fontFamily: PJS, fontWeight: 700, fontSize: 15.5, color: d.text, margin: "2px 0" }}>
                  Net Payout: ₹{s.netSellerPayoutINR.toLocaleString("en-IN")} ({s.crop})
                </h3>
                <p style={{ fontFamily: MRP, fontSize: 12, color: d.textMuted, margin: 0 }}>
                  Gross: ₹{s.grossAmountINR.toLocaleString("en-IN")} · Fee: ₹{s.platformFeeINR.toLocaleString("en-IN")} · Buyer: {s.buyerName}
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
                style={{ padding: "8px 12px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontFamily: PJS, fontWeight: 700, fontSize: 12, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6 }}
              >
                <Download size={13} /> Receipt PDF
              </button>
            </div>
          ))}
        </div>
      )}

      {sellerTab === "batches" && (
      <>
      {/* Filter & Preferences Bar */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 20, padding: 14, borderRadius: 12, background: d.bgAlt, border: `1px solid ${d.border}` }}>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {["All", "Tomatoes", "Onions", "Capsicum", "Grapes"].map(c => (
            <button key={c} onClick={() => setFilterCrop(c)} style={{ padding: "6px 14px", borderRadius: 999, border: `1.5px solid ${filterCrop === c ? "#456348" : d.border}`, background: filterCrop === c ? "rgba(69,99,72,0.12)" : "transparent", color: filterCrop === c ? "#456348" : d.textSub, fontFamily: MRP, fontWeight: 700, fontSize: 12, cursor: "pointer" }}>
              {c}
            </button>
          ))}
        </div>

        <button 
          onClick={() => setOrganicOnly(!organicOnly)} 
          style={{ padding: "7px 16px", borderRadius: 8, border: `1px solid ${organicOnly ? "#456348" : d.border}`, background: organicOnly ? "#456348" : "transparent", color: organicOnly ? "#fff" : d.textSub, fontFamily: PJS, fontWeight: 700, fontSize: 12, cursor: "pointer", display: "flex", alignItems: "center", gap: 6 }}
        >
          <Leaf size={14} />Organic & Natural Only
        </button>
      </div>

      {!phiStatus.isSafeToHarvest && phiStatus.latest && (
        <div style={{ marginBottom: 16, padding: "10px 14px", borderRadius: 10, background: "rgba(194,65,12,0.08)", border: "1px solid rgba(194,65,12,0.28)", display: "flex", alignItems: "center", gap: 10 }}>
          <AlertCircle size={16} color="#c2410c" style={{ flexShrink: 0 }} />
          <p style={{ fontFamily: MRP, fontSize: 12.5, color: d.text, margin: 0 }}>
            <strong>PHI Safety Notice:</strong> Your last logged spray (<strong>{phiStatus.latest.chemical}</strong>) has <strong>{phiStatus.daysRemaining} day(s)</strong> remaining before safe harvest.
          </p>
        </div>
      )}

      {/* Harvest Batch Cards Grid */}
      {!loading && batches.length === 0 ? (
        <div style={{ padding: "40px 24px", borderRadius: 14, background: d.card, border: `1px solid ${d.border}`, textAlign: "center", marginBottom: 30 }}>
          <ShoppingBag size={28} color={d.textMuted} style={{ margin: "0 auto 10px" }} />
          <p style={{ fontFamily: PJS, fontWeight: 700, fontSize: 16, color: d.text, margin: "0 0 6px" }}>
            No live harvest batches listed yet
          </p>
          <p style={{ fontFamily: MRP, fontSize: 13, color: d.textMuted, margin: "0 0 18px" }}>
            Publish your fresh harvest batch so local buyers and housing societies can pre-order directly from your farm.
          </p>
          <button
            onClick={() => setIsListingModalOpen(true)}
            style={{ padding: "10px 18px", borderRadius: 8, background: "#166534", color: "#fff", border: "none", fontFamily: PJS, fontWeight: 700, fontSize: 13, cursor: "pointer" }}
          >
            + List Harvest Batch
          </button>
        </div>
      ) : (
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 18, marginBottom: 30 }}>
        {batches.map(batch => {
          const savingsPerKg = batch.supermarketPricePerKg - batch.farmerPricePerKg;
          return (
            <div 
              key={batch.id} 
              style={{ 
                borderRadius: 16, 
                background: d.card, 
                border: `1px solid ${d.border}`, 
                overflow: "hidden", 
                boxShadow: shadow(isDark, 1),
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between"
              }}
            >
              <div>
                {/* Batch Image & Tag */}
                <div style={{ position: "relative", height: 160, width: "100%" }}>
                  <img src={batch.image} alt={batch.crop} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  <span style={{ position: "absolute", top: 12, left: 12, background: "rgba(35,26,19,0.85)", backdropFilter: "blur(4px)", color: "#fff", padding: "3px 10px", borderRadius: 999, fontFamily: MRP, fontWeight: 800, fontSize: 10, display: "flex", alignItems: "center", gap: 4 }}>
                    <Clock size={11} color="#c4501a" /> Harvest: {batch.harvestSchedule}
                  </span>
                  <span style={{ position: "absolute", top: 12, right: 12, background: "#456348", color: "#fff", padding: "3px 10px", borderRadius: 999, fontFamily: MRP, fontWeight: 800, fontSize: 10 }}>
                    {batch.bioCertification}
                  </span>
                </div>

                {/* Card Content */}
                <div style={{ padding: 18 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 6 }}>
                    <div>
                      <h3 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 17, color: d.text, margin: "0 0 2px" }}>
                        {batch.crop}
                      </h3>
                      <p style={{ fontFamily: MRP, fontSize: 12, color: d.textMuted, margin: 0 }}>
                        {batch.variety}
                      </p>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <p style={{ fontFamily: PJS, fontWeight: 900, fontSize: 20, color: "#456348", margin: 0 }}>
                        ₹{batch.farmerPricePerKg}<span style={{ fontFamily: MRP, fontSize: 11, color: d.textMuted }}>/kg</span>
                      </p>
                      <p style={{ fontFamily: MRP, fontSize: 11, color: d.textMuted, textDecoration: "line-through", margin: 0 }}>
                        Retail: ₹{batch.supermarketPricePerKg}
                      </p>
                    </div>
                  </div>

                  {/* Farmer Credential */}
                  <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 10px", borderRadius: 8, background: d.bgAlt, marginBottom: 12 }}>
                    <MapPin size={13} color="#c4501a" />
                    <p style={{ fontFamily: MRP, fontSize: 11, color: d.textSub, margin: 0 }}>
                      Farmer: <strong>{batch.farmerName}</strong> · {batch.farmerVillage}, {batch.farmerDistrict}
                    </p>
                  </div>

                  {/* Benefit highlights */}
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                    <span style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: "#456348" }}>
                      ✓ Save ₹{savingsPerKg}/kg vs Mall
                    </span>
                    <span style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: "#c4501a" }}>
                      ★ {batch.availableKg} kg batch remaining
                    </span>
                  </div>
                </div>
              </div>

              {/* Action Button */}
              <div style={{ padding: "0 18px 18px" }}>
                <button 
                  onClick={() => { setSelectedBatch(batch); setOrderKg(batch.minOrderKg); }}
                  style={{ 
                    width: "100%", 
                    padding: "11px", 
                    borderRadius: 10, 
                    background: "#456348", 
                    color: "#fff", 
                    border: "none", 
                    fontFamily: PJS, 
                    fontWeight: 800, 
                    fontSize: 13, 
                    cursor: "pointer", 
                    display: "flex", 
                    alignItems: "center", 
                    justifyContent: "center", 
                    gap: 6 
                  }}
                >
                  <ShoppingBag size={15} />Pre-Order from Farmer (Min {batch.minOrderKg}kg) →
                </button>
              </div>
            </div>
          );
        })}
      </div>
      )}

      {/* Pre-Order Modal */}
      {selectedBatch && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", backdropFilter: "blur(4px)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100, padding: 16 }}>
          <div style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 18, width: "100%", maxWidth: 500, padding: 24, boxShadow: "0 20px 50px rgba(0,0,0,0.3)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 14 }}>
              <div>
                <span style={{ fontFamily: MRP, fontWeight: 800, fontSize: 10, color: "#456348", textTransform: "uppercase" }}>Direct Farm Pre-Order</span>
                <h2 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 19, color: d.text, margin: "2px 0 0" }}>{selectedBatch.crop}</h2>
                <p style={{ fontFamily: MRP, fontSize: 12, color: d.textMuted, margin: 0 }}>Farmer: {selectedBatch.farmerName} ({selectedBatch.farmerVillage})</p>
              </div>
              <button onClick={() => setSelectedBatch(null)} style={{ background: "transparent", border: "none", color: d.textMuted, fontSize: 18, cursor: "pointer" }}>✕</button>
            </div>

            <form onSubmit={handlePlaceOrder} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              
              {/* Order Weight Slider */}
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                  <label style={{ fontFamily: MRP, fontWeight: 700, fontSize: 12, color: d.text }}>Quantity (kg)</label>
                  <span style={{ fontFamily: PJS, fontWeight: 800, fontSize: 16, color: "#456348" }}>{orderKg} kg</span>
                </div>
                <input 
                  type="range" 
                  min={selectedBatch.minOrderKg} 
                  max={Math.min(200, selectedBatch.availableKg)} 
                  step={5} 
                  value={orderKg} 
                  onChange={e => setOrderKg(+e.target.value)} 
                  style={{ width: "100%", accentColor: "#456348" }} 
                />
              </div>

              {/* Society Bulk Toggle */}
              <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 12px", borderRadius: 8, background: isSocietyGroup ? "rgba(69,99,72,0.1)" : d.bgAlt, border: `1px solid ${isSocietyGroup ? "#456348" : d.border}` }}>
                <input type="checkbox" id="society" checked={isSocietyGroup} onChange={e => setIsSocietyGroup(e.target.checked)} style={{ accentColor: "#456348", cursor: "pointer" }} />
                <label htmlFor="society" style={{ fontFamily: MRP, fontSize: 12, color: d.text, cursor: "pointer" }}>
                  <strong>Housing Society / Group Buying</strong> (Extra {selectedBatch.societyGroupDiscountPercent}% bulk discount applied)
                </label>
              </div>

              {/* Delivery Details */}
              <div>
                <label style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: d.textMuted }}>Delivery Address / Society Name</label>
                <input 
                  type="text" 
                  value={customerAddress} 
                  onChange={e => setCustomerAddress(e.target.value)} 
                  required
                  style={{ width: "100%", padding: "9px 12px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgMuted, color: d.text, fontFamily: MRP, fontSize: 13, marginTop: 4, boxSizing: "border-box" }} 
                />
              </div>

              {/* Transparent Bill Breakdown */}
              {(() => {
                const discountPct = isSocietyGroup ? (selectedBatch.societyGroupDiscountPercent || 10) : 0;
                const unitPrice = selectedBatch.farmerPricePerKg * (1 - discountPct / 100);
                const subtotal = Math.round(unitPrice * orderKg);
                const fee = Math.round(subtotal * 0.08);
                const total = subtotal + fee;
                const retailTotal = Math.round(selectedBatch.supermarketPricePerKg * orderKg);
                const savings = Math.max(0, retailTotal - total);
                return (
                  <div style={{ padding: "12px 14px", borderRadius: 10, background: d.bgAlt, border: `1px solid ${d.border}` }}>
                    <p style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: d.textMuted, textTransform: "uppercase", margin: "0 0 6px" }}>Transparent Bill Breakdown</p>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, fontFamily: MRP, color: d.textSub, marginBottom: 2 }}>
                      <span>Farmer Payout (100% Direct):</span>
                      <strong>₹{subtotal}</strong>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, fontFamily: MRP, color: d.textSub, marginBottom: 4 }}>
                      <span>EV Eco-Delivery & Packaging (8%):</span>
                      <span>₹{fee}</span>
                    </div>
                    <div style={{ borderTop: `1px solid ${d.border}`, paddingTop: 6, display: "flex", justifyContent: "space-between", fontSize: 14, fontFamily: PJS, fontWeight: 800, color: d.text }}>
                      <span>Total Amount:</span>
                      <span style={{ color: "#456348" }}>₹{total}</span>
                    </div>
                    <p style={{ fontFamily: MRP, fontSize: 11, color: "#456348", margin: "6px 0 0", fontWeight: 700 }}>
                      🎉 You save ₹{savings} compared to supermarket retail!
                    </p>
                  </div>
                );
              })()}

              <button 
                type="submit" 
                disabled={submitting}
                style={{ width: "100%", padding: "12px", borderRadius: 10, background: "#456348", color: "#fff", border: "none", fontFamily: PJS, fontWeight: 800, fontSize: 14, cursor: "pointer" }}
              >
                {submitting ? "Locking Fresh Harvest..." : "Confirm Pre-Order (Pay on Delivery) →"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Order Success Receipt Modal */}
      {orderReceipt && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", backdropFilter: "blur(4px)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100, padding: 16 }}>
          <div style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 18, width: "100%", maxWidth: 460, padding: 24, textAlign: "center", boxShadow: "0 20px 50px rgba(0,0,0,0.3)" }}>
            <div style={{ width: 52, height: 52, borderRadius: "50%", background: "rgba(69,99,72,0.15)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 12px" }}>
              <CheckCircle2 size={30} color="#456348" />
            </div>
            <h2 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 20, color: d.text, margin: "0 0 4px" }}>
              Harvest Pre-Order Confirmed!
            </h2>
            <p style={{ fontFamily: MRP, fontSize: 13, color: d.textMuted, margin: "0 0 16px" }}>
              Order ID: <strong>{orderReceipt.orderId}</strong>
            </p>

            <div style={{ textAlign: "left", padding: "12px 16px", borderRadius: 12, background: d.bgAlt, border: `1px solid ${d.border}`, marginBottom: 18 }}>
              <p style={{ fontFamily: MRP, fontSize: 12, color: d.textSub, margin: "0 0 4px" }}>
                🌾 Farmer <strong>{orderReceipt.farmerName}</strong> will harvest your <strong>{orderReceipt.orderKg} kg of {orderReceipt.crop}</strong> at <strong>{orderReceipt.harvestSchedule}</strong>.
              </p>
              <p style={{ fontFamily: MRP, fontSize: 12, color: "#456348", margin: 0, fontWeight: 700 }}>
                🚚 Delivery straight to {orderReceipt.customerAddress} within 8 hours.
              </p>
            </div>

            <button onClick={() => setOrderReceipt(null)} style={{ width: "100%", padding: "11px", borderRadius: 8, background: "#456348", color: "#fff", border: "none", fontFamily: PJS, fontWeight: 700, fontSize: 13, cursor: "pointer" }}>
              Done & Return to Market
            </button>
          </div>
        </div>
      )}
      {/* Farmer Create Batch Listing Modal */}
      {isListingModalOpen && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", backdropFilter: "blur(4px)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100, padding: 16 }}>
          <div style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 18, width: "100%", maxWidth: 500, padding: 24, boxShadow: "0 20px 50px rgba(0,0,0,0.3)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 14 }}>
              <div>
                <span style={{ fontFamily: MRP, fontWeight: 800, fontSize: 10, color: "#456348", textTransform: "uppercase" }}>Farmer Direct Listing</span>
                <h2 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 19, color: d.text, margin: "2px 0 0" }}>List Fresh Harvest Batch</h2>
                <p style={{ fontFamily: MRP, fontSize: 12, color: d.textMuted, margin: 0 }}>Sell directly to households & societies at premium price</p>
              </div>
              <button onClick={() => setIsListingModalOpen(false)} style={{ background: "transparent", border: "none", color: d.textMuted, fontSize: 18, cursor: "pointer" }}>✕</button>
            </div>

            <form onSubmit={handleCreateBatch} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <div>
                  <label style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: d.textMuted }}>Crop Name</label>
                  <input type="text" value={newCrop} onChange={e => setNewCrop(e.target.value)} required placeholder="e.g. Tomatoes" style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgMuted, color: d.text, fontFamily: MRP, fontSize: 13, marginTop: 4, boxSizing: "border-box" }} />
                </div>
                <div>
                  <label style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: d.textMuted }}>Variety / Quality</label>
                  <input type="text" value={newVariety} onChange={e => setNewVariety(e.target.value)} required placeholder="e.g. Abhinav F1" style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgMuted, color: d.text, fontFamily: MRP, fontSize: 13, marginTop: 4, boxSizing: "border-box" }} />
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <div>
                  <label style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: d.textMuted }}>Harvest Quantity (kg)</label>
                  <input type="number" min={50} max={10000} value={newAvailableKg} onChange={e => setNewAvailableKg(+e.target.value)} required style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgMuted, color: d.text, fontFamily: MRP, fontSize: 13, marginTop: 4, boxSizing: "border-box" }} />
                </div>
                <div>
                  <label style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: d.textMuted }}>Your Price / kg (₹)</label>
                  <input type="number" min={5} max={500} value={newFarmerPrice} onChange={e => setNewFarmerPrice(+e.target.value)} required style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgMuted, color: d.text, fontFamily: MRP, fontSize: 13, marginTop: 4, boxSizing: "border-box" }} />
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <div>
                  <label style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: d.textMuted }}>Supermarket Retail Price (₹)</label>
                  <input type="number" min={10} max={1000} value={newSupermarketPrice} onChange={e => setNewSupermarketPrice(+e.target.value)} required style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgMuted, color: d.text, fontFamily: MRP, fontSize: 13, marginTop: 4, boxSizing: "border-box" }} />
                </div>
                <div>
                  <label style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: d.textMuted }}>Bio / Farming Type</label>
                  <select value={newBioCert} onChange={e => setNewBioCert(e.target.value as any)} style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgMuted, color: d.text, fontFamily: MRP, fontSize: 13, marginTop: 4, boxSizing: "border-box" }}>
                    <option>100% Organic</option>
                    <option>Natural Farming (SPNF)</option>
                    <option>Low-Residue Bio-Input</option>
                  </select>
                </div>
              </div>

              <div>
                <label style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: d.textMuted }}>Harvest Schedule Window</label>
                <input type="text" value={newHarvestSchedule} onChange={e => setNewHarvestSchedule(e.target.value)} required placeholder="e.g. Tomorrow, 6:00 AM" style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgMuted, color: d.text, fontFamily: MRP, fontSize: 13, marginTop: 4, boxSizing: "border-box" }} />
              </div>

              <button 
                type="submit" 
                disabled={submitting}
                style={{ marginTop: 6, width: "100%", padding: "11px", borderRadius: 8, background: "#456348", color: "#fff", border: "none", fontFamily: PJS, fontWeight: 800, fontSize: 13, cursor: "pointer" }}
              >
                {submitting ? "Publishing Batch..." : "Publish Harvest for Direct Pre-Orders →"}
              </button>
            </form>
          </div>
        </div>
      )}
      </>
      )}
    </div>
  );
}
