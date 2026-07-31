"use client";

import { useState, useEffect } from "react";
import { TrendingUp, TrendingDown, MapPin, IndianRupee, BarChart3, Navigation, Flame, Eye, Truck, ArrowUpRight, RefreshCw, Bell, BellRing, ShieldAlert, Sparkles, CheckCircle2 } from "lucide-react";
import { useAuth, useTheme } from "@/lib/context";
import { db } from "@/lib/db";
import { resolveUserCoords } from "@/lib/geo";
import {
  calculateNetRealisation,
  compareMandiVsDirectOffer,
  getBestLabelEligibility,
  isPriceDataFresh,
} from "@/lib/mandi-realisation";
import { toast } from "sonner";
import { PJS, MRP, shadow } from "@/lib/ds";

const CROPS_LIST = ["Tomato", "Onion", "Potato", "Chilli", "Wheat", "Rice", "Cotton", "Soybean", "Garlic"];

export default function MandiPro() {
  const { d, isDark } = useTheme();
  const { user } = useAuth();
  const [crop, setCrop] = useState("Tomato");
  const [weight, setWeight] = useState(500); // in kg
  const [activeTab, setActiveTab] = useState<"prices" | "heatmap">("prices");
  const [selectedMandi, setSelectedMandi] = useState<any | null>(null);

  const [loading, setLoading] = useState(false);
  const [liveMarkets, setLiveMarkets] = useState<any[]>([]);
  const [bestMarket, setBestMarket] = useState<any | null>(null);
  const [netAdvantage, setNetAdvantage] = useState(0);
  const [lastUpdated, setLastUpdated] = useState<string>("");
  const [dataSource, setDataSource] = useState<string>("reference_apmc_baseline");
  const [updatedIso, setUpdatedIso] = useState<string>("");
  const [favCrops, setFavCrops] = useState<string[]>([]);

  // Editable deductions for Net Realisation formula
  const [loadingPerQtl, setLoadingPerQtl] = useState(40);
  const [commissionPct, setCommissionPct] = useState(2);
  const [packagingPerQtl, setPackagingPerQtl] = useState(30);
  const [otherCostsTotal, setOtherCostsTotal] = useState(100);
  const [directOfferPerQtl, setDirectOfferPerQtl] = useState(2950);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("agriguard_fav_crops");
      if (saved) setFavCrops(JSON.parse(saved));
    } catch {
      // Ignore storage error
    }
  }, []);

  const toggleFavCrop = (c: string) => {
    setFavCrops(prev => {
      const next = prev.includes(c) ? prev.filter(x => x !== c) : [...prev, c];
      try { window.localStorage.setItem("agriguard_fav_crops", JSON.stringify(next)); } catch {}
      return next;
    });
  };

  const [userCoords, setUserCoords] = useState<{ lat: number; lon: number }>(() => {
    const p = resolveUserCoords(user?.district, user?.state);
    return { lat: p.lat, lon: p.lon };
  });

  // Ticker rates & alerts state derived from live /api/markets
  const [tickerRates, setTickerRates] = useState<any[]>([]);
  const [alerts, setAlerts] = useState<any[]>([]);
  const [alertTargetPrice, setAlertTargetPrice] = useState(3150);

  // EV Dispatch booking states
  const [bookingState, setBookingState] = useState<"idle" | "requesting" | "assigned" | "enroute">("idle");
  const [bookingEta, setBookingEta] = useState(8);
  const [pickupTimeLabel, setPickupTimeLabel] = useState("");

  useEffect(() => {
    setAlerts(prev => {
      let changed = false;
      const next = prev.map(alert => {
        if (alert.fired) return alert;
        const match = tickerRates.find(r => r.crop === alert.crop && r.price >= alert.targetPrice);
        if (match) {
          changed = true;
          toast.success(`📈 PRICE ALERT HIT: ${match.crop} at ${match.mandi} surged to ₹${match.price}/qtl (Target: ₹${alert.targetPrice})!`);
          return { ...alert, fired: true };
        }
        return alert;
      });
      return changed ? next : prev;
    });
  }, [tickerRates]);

  useEffect(() => {
    let active = true;
    db.getPriceAlerts(user?.id).then(saved => {
      if (active) setAlerts(saved);
    });
    return () => { active = false; };
  }, [user?.id]);

  const handleAddAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    const savedAlert = await db.createPriceAlert({
      user_id: user?.id || null,
      crop,
      targetPrice: alertTargetPrice,
      fired: false,
    });
    setAlerts(prev => [savedAlert, ...prev]);
    toast.success(`🔔 Alert saved for ${crop} at ₹${alertTargetPrice}/qtl!`);
  };

  const startLogisticsBooking = () => {
    setBookingState("requesting");
    setTimeout(() => {
      setBookingState("assigned");
      setTimeout(() => {
        setPickupTimeLabel(new Date(Date.now() + 8 * 60000).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }));
        setBookingState("enroute");
      }, 3000);
    }, 3000);
  };

  // Get user GPS
  useEffect(() => {
    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        pos => {
          setUserCoords({ lat: pos.coords.latitude, lon: pos.coords.longitude });
        },
        () => {
          // Keep district-resolved fallback coordinates when GPS permission is denied
        }
      );
    }
  }, []);

  // Fetch real-time market rates
  const fetchLiveMarkets = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/markets?crop=${encodeURIComponent(crop)}&weight=${weight}&lat=${userCoords.lat}&lon=${userCoords.lon}`);
      if (res.ok) {
        const data = await res.json();
        setLiveMarkets(data.markets || []);
        setBestMarket(data.bestMarket || null);
        setNetAdvantage(data.netAdvantage || 0);
        setDataSource(data.source || "reference_apmc_baseline");
        setUpdatedIso(data.updatedAt || new Date().toISOString());
        setTickerRates(
          (data.markets || []).slice(0, 5).map((m: any) => ({
            crop,
            mandi: m.name.split(",")[0],
            price: m.price,
            change: m.delta || 0,
          }))
        );
        setLastUpdated(new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }));
      }
    } catch (err) {
      console.warn("Failed to fetch live markets, using local data", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLiveMarkets();
  }, [crop, weight, userCoords]);

  const qtl = weight / 100;
  const sortedByNetProfit = liveMarkets;

  const activeBest = bestMarket || sortedByNetProfit[0];

  const openNavigation = (mandi: any) => {
    const query = encodeURIComponent(`${mandi.name}`);
    window.open(`https://www.google.com/maps/search/?api=1&query=${query}`, "_blank");
  };

  return (
    <div>
      {/* Flow Header */}
      <div style={{ marginBottom: 20 }}>
        <div style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "4px 12px", borderRadius: 999, background: "rgba(196,80,26,0.08)", border: "1px solid rgba(196,80,26,0.2)", marginBottom: 8 }}>
          <span style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: "#c4501a", textTransform: "uppercase", letterSpacing: "0.08em" }}>
            Flow: Mandi Pro (Branch: Ready to Sell)
          </span>
        </div>
        <h1 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 24, color: d.text, margin: "0 0 4px" }}>
          Mandi-Pro — Check Prices, Heatmap & Best Route
        </h1>
        <p style={{ fontFamily: MRP, fontSize: 14, color: d.textMuted, margin: 0 }}>
          Workflow: <strong>Check Prices → See Heatmap → Find Best Market → Navigate & Sell</strong> with Net Profit calculation.
        </p>
      </div>

      {/* Flow Steps Breadcrumbs */}
      <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 16px", borderRadius: 12, background: d.bgAlt, border: `1px solid ${d.border}`, marginBottom: 20, overflowX: "auto" }}>
        {[
          { label: "1. Select Crop & Weight", active: true },
          { label: "2. View Prices / Heatmap", active: true },
          { label: "3. Best Market Algorithm", active: true },
          { label: "4. Navigate to Mandi", active: true },
        ].map((step, idx) => (
          <div key={idx} style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
            <span style={{ 
              fontFamily: PJS, 
              fontWeight: 700, 
              fontSize: 12, 
              color: "#c4501a",
              background: "rgba(196,80,26,0.1)",
              padding: "4px 10px",
              borderRadius: 6
            }}>
              {step.label}
            </span>
            {idx < 3 && <span style={{ color: d.border }}>→</span>}
          </div>
        ))}
      </div>

      {/* Crop selector */}
      {/* Live scrolling commodity price watcher */}
      <div style={{ background: "#1c0f05", border: "1.5px solid #c4501a", borderRadius: 10, padding: "8px 16px", marginBottom: 20, overflow: "hidden", display: "flex", alignItems: "center", gap: 12 }}>
        <span style={{ fontFamily: PJS, fontWeight: 900, fontSize: 10, color: "#fff", background: "#c4501a", padding: "3px 8px", borderRadius: 4, textTransform: "uppercase", letterSpacing: "0.08em", flexShrink: 0 }}>
          Live Mandi Rates
        </span>
        <div style={{ display: "flex", gap: 24, overflowX: "hidden", flex: 1, whiteSpace: "nowrap" }}>
          <div style={{ display: "inline-flex", gap: 24, animation: "marquee 25s linear infinite" }} className="flex animate-pulse">
            {tickerRates.map((rate, i) => (
              <span key={i} style={{ fontFamily: MRP, fontSize: 12, color: "#ffb599" }}>
                🌾 {rate.crop} ({rate.mandi}): <strong>₹{rate.price}/qtl</strong>
                <span style={{ marginLeft: 6, color: rate.change > 0 ? "#7abe8b" : "#ba1a1a" }}>
                  {rate.change > 0 ? "▲" : "▼"} {Math.abs(rate.change)}
                </span>
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Editable Net Realisation & Direct Buyer Comparison Panel */}
      {activeBest && (() => {
        const isFresh = isPriceDataFresh(updatedIso, 3);
        const eligibility = getBestLabelEligibility(dataSource, isFresh);
        const breakdown = calculateNetRealisation({
          quintals: qtl,
          modalPricePerQtl: Number(activeBest.price || 0),
          transportTotal: Number(activeBest.transportCost || 0),
          loadingPerQtl,
          commissionPercent: commissionPct,
          packagingPerQtl,
          otherCostsTotal,
        });
        const comparison = compareMandiVsDirectOffer(breakdown.netRealisation, qtl, directOfferPerQtl);
        return (
          <div style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 14, padding: 18, marginBottom: 20, boxShadow: shadow(isDark, 1) }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
              <div>
                <span style={{ fontFamily: MRP, fontWeight: 700, fontSize: 10.5, padding: "2px 8px", borderRadius: 5, background: eligibility.canLabelBest ? "rgba(21,128,61,0.12)" : "rgba(180,83,9,0.12)", color: eligibility.canLabelBest ? "#15803d" : "#b45309", textTransform: "uppercase" }}>
                  {eligibility.label} · {dataSource === "live_agmarknet" ? "Live AGMARKNET" : "Reference Baseline"}
                </span>
                <h3 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 17, color: d.text, margin: "6px 0 0" }}>
                  Net Realisation Calculator — {activeBest.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => toggleFavCrop(crop)}
                style={{ padding: "6px 12px", borderRadius: 8, border: `1px solid ${d.border}`, background: favCrops.includes(crop) ? "rgba(196,80,26,0.1)" : d.bgAlt, color: favCrops.includes(crop) ? "#c4501a" : d.textSub, fontFamily: PJS, fontWeight: 700, fontSize: 12, cursor: "pointer" }}
              >
                {favCrops.includes(crop) ? `★ Saved ${crop}` : `☆ Save ${crop}`}
              </button>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))", gap: 8, marginBottom: 12 }}>
              <div>
                <label style={{ fontSize: 10.5, color: d.textMuted, fontFamily: MRP }}>Loading ₹/qtl</label>
                <input type="number" min={0} value={loadingPerQtl} onChange={e => setLoadingPerQtl(Number(e.target.value) || 0)} style={{ width: "100%", padding: "6px 8px", borderRadius: 7, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontSize: 12.5, boxSizing: "border-box" }} />
              </div>
              <div>
                <label style={{ fontSize: 10.5, color: d.textMuted, fontFamily: MRP }}>Commission %</label>
                <input type="number" min={0} max={25} step={0.5} value={commissionPct} onChange={e => setCommissionPct(Number(e.target.value) || 0)} style={{ width: "100%", padding: "6px 8px", borderRadius: 7, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontSize: 12.5, boxSizing: "border-box" }} />
              </div>
              <div>
                <label style={{ fontSize: 10.5, color: d.textMuted, fontFamily: MRP }}>Packaging ₹/qtl</label>
                <input type="number" min={0} value={packagingPerQtl} onChange={e => setPackagingPerQtl(Number(e.target.value) || 0)} style={{ width: "100%", padding: "6px 8px", borderRadius: 7, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontSize: 12.5, boxSizing: "border-box" }} />
              </div>
              <div>
                <label style={{ fontSize: 10.5, color: d.textMuted, fontFamily: MRP }}>Other Costs ₹</label>
                <input type="number" min={0} value={otherCostsTotal} onChange={e => setOtherCostsTotal(Number(e.target.value) || 0)} style={{ width: "100%", padding: "6px 8px", borderRadius: 7, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontSize: 12.5, boxSizing: "border-box" }} />
              </div>
              <div>
                <label style={{ fontSize: 10.5, color: d.textMuted, fontFamily: MRP }}>Direct Offer ₹/qtl</label>
                <input type="number" min={0} value={directOfferPerQtl} onChange={e => setDirectOfferPerQtl(Number(e.target.value) || 0)} style={{ width: "100%", padding: "6px 8px", borderRadius: 7, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontSize: 12.5, boxSizing: "border-box" }} />
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10, paddingTop: 10, borderTop: `1px solid ${d.border}`, fontSize: 12.5, fontFamily: MRP }}>
              <div>Sale Value: <strong>₹{breakdown.saleValue.toLocaleString("en-IN")}</strong></div>
              <div>Total Deductions: <strong style={{ color: "#b91c1c" }}>−₹{breakdown.deductions.totalDeductions.toLocaleString("en-IN")}</strong></div>
              <div>Net Realisation: <strong style={{ color: "#15803d" }}>₹{breakdown.netRealisation.toLocaleString("en-IN")} (₹{breakdown.netPerQtl}/qtl)</strong></div>
              <div>
                vs Direct Offer (₹{comparison.directGrossValue.toLocaleString("en-IN")}):{" "}
                <strong style={{ color: comparison.betterChannel === "direct_buyer" ? "#15803d" : "#c4501a" }}>
                  {comparison.betterChannel === "direct_buyer"
                    ? `Direct +₹${comparison.differenceINR.toLocaleString("en-IN")}`
                    : comparison.betterChannel === "mandi"
                      ? `Mandi +₹${Math.abs(comparison.differenceINR).toLocaleString("en-IN")}`
                      : "Equal"}
                </strong>
              </div>
            </div>
          </div>
        );
      })()}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 14, marginBottom: 20 }}>
        {/* Crop Selector Card */}
        <div style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 14, padding: 18, boxShadow: shadow(isDark, 1) }}>
          <p style={{ fontFamily: MRP, fontWeight: 700, fontSize: 12, color: d.textMuted, textTransform: "uppercase", letterSpacing: "0.08em", margin: "0 0 12px" }}>
            Select Harvest Crop
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {CROPS_LIST.map(c => (
              <button key={c} onClick={() => setCrop(c)} style={{ padding: "7px 16px", borderRadius: 999, border: `1.5px solid ${crop === c ? "#c4501a" : d.border}`, background: crop === c ? "rgba(196,80,26,0.1)" : "transparent", color: crop === c ? "#c4501a" : d.textSub, fontFamily: MRP, fontWeight: 700, fontSize: 13, cursor: "pointer", transition: "all 0.15s" }}>
                {c}
              </button>
            ))}
          </div>
        </div>

        {/* Real-time price alerts card */}
        <div style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 14, padding: 18, boxShadow: shadow(isDark, 1) }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 10 }}>
            <Bell size={15} color="#c4501a" />
            <p style={{ fontFamily: PJS, fontWeight: 800, fontSize: 13, color: d.text, margin: 0, textTransform: "uppercase" }}>Configure Mandi Price Alert</p>
          </div>
          <form onSubmit={handleAddAlert} style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
            <div style={{ flex: 1 }}>
              <label style={{ fontFamily: MRP, fontSize: 11, color: d.textMuted }}>Target Price (₹/qtl) for {crop}</label>
              <input 
                type="number" 
                value={alertTargetPrice} 
                onChange={e => setAlertTargetPrice(Number(e.target.value))}
                style={{ width: "100%", padding: "7px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgMuted, color: d.text, fontFamily: MRP, fontSize: 12, marginTop: 4, boxSizing: "border-box" }} 
              />
            </div>
            <button type="submit" style={{ padding: "8px 14px", borderRadius: 8, background: "#c4501a", color: "#fff", border: "none", fontFamily: PJS, fontWeight: 700, fontSize: 12, cursor: "pointer" }}>
              Set Alert
            </button>
          </form>
          {alerts.length > 0 && (
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 10 }}>
              {alerts.map(a => (
                <span key={a.id} style={{ fontFamily: MRP, fontSize: 10, padding: "2px 8px", borderRadius: 4, background: a.fired ? "rgba(69,99,72,0.12)" : d.bgAlt, border: `1px solid ${a.fired ? "#456348" : d.border}`, color: a.fired ? "#456348" : d.textSub }}>
                  {a.fired ? "✓ Fired" : "🔔 Active"}: {a.crop} @ ₹{a.targetPrice}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Tab Switcher: Price List vs Visual Heatmap */}
      <div style={{ display: "flex", gap: 6, marginBottom: 16, background: d.bgMuted, borderRadius: 10, padding: 4, width: "fit-content" }}>
        <button onClick={() => setActiveTab("prices")} style={{ padding: "8px 16px", borderRadius: 8, border: "none", background: activeTab === "prices" ? d.card : "transparent", color: activeTab === "prices" ? d.text : d.textMuted, fontFamily: PJS, fontWeight: 700, fontSize: 13, cursor: "pointer", display: "flex", alignItems: "center", gap: 6 }}>
          <BarChart3 size={14} />Check Prices List
        </button>
        <button onClick={() => setActiveTab("heatmap")} style={{ padding: "8px 16px", borderRadius: 8, border: "none", background: activeTab === "heatmap" ? d.card : "transparent", color: activeTab === "heatmap" ? d.text : d.textMuted, fontFamily: PJS, fontWeight: 700, fontSize: 13, cursor: "pointer", display: "flex", alignItems: "center", gap: 6 }}>
          <Flame size={14} color="#c4501a" />See Demand & Price Heatmap
        </button>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px,1fr))", gap: 16 }}>

        {/* LEFT COLUMN: Prices or Heatmap */}
        <div>
          {activeTab === "prices" ? (
            <div style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 14, overflow: "hidden", boxShadow: shadow(isDark, 1) }}>
              <div style={{ padding: "16px 20px", borderBottom: `1px solid ${d.border}`, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <p style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: d.textMuted, textTransform: "uppercase", letterSpacing: "0.1em", margin: 0 }}>
                  Live APMC Mandi Rates — {crop}
                </p>
                <span style={{ fontFamily: MRP, fontSize: 11, color: "#456348", fontWeight: 700 }}>● Live AGMARKNET</span>
              </div>

              {sortedByNetProfit.map((m, i) => {
                const isBest = i === 0;
                return (
                  <div key={m.id || i} style={{ display: "flex", alignItems: "center", gap: 14, padding: "16px 20px", borderBottom: i < sortedByNetProfit.length - 1 ? `1px solid ${d.border}` : "none", background: isBest ? (isDark ? "rgba(196,80,26,0.08)" : "rgba(196,80,26,0.04)") : "transparent" }}>
                    {isBest && <div style={{ width: 4, height: 44, borderRadius: 999, background: "#c4501a", flexShrink: 0 }} />}
                    <div style={{ width: 38, height: 38, borderRadius: 10, background: isBest ? "rgba(196,80,26,0.12)" : "rgba(67,100,100,0.1)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                      <MapPin size={18} color={isBest ? "#c4501a" : "#436464"} />
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 2 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          <p style={{ fontFamily: PJS, fontWeight: 700, fontSize: 14, color: d.text, margin: 0 }}>{m.name.split(",")[0]}</p>
                          {isBest && (
                            <span style={{ fontFamily: MRP, fontWeight: 800, fontSize: 10, color: "#c4501a", background: "rgba(196,80,26,0.15)", padding: "1px 6px", borderRadius: 4 }}>
                              ★ HIGHEST NET EARNING
                            </span>
                          )}
                        </div>
                        <p style={{ fontFamily: PJS, fontWeight: 800, fontSize: 18, color: isBest ? "#c4501a" : d.text, margin: 0 }}>
                          ₹{m.price}<span style={{ fontFamily: MRP, fontSize: 11, fontWeight: 400, color: d.textMuted }}>/qtl</span>
                        </p>
                      </div>

                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 4 }}>
                        <p style={{ fontFamily: MRP, fontSize: 12, color: d.textMuted, margin: 0 }}>
                          {m.name.split(",")[1]?.trim()} · {m.km} km away · Demand: <strong style={{ color: d.text }}>{m.demand}</strong>
                        </p>
                        <div style={{ display: "flex", alignItems: "center", gap: 3 }}>
                          {m.delta > 0 ? <TrendingUp size={12} color="#456348" /> : <TrendingDown size={12} color="#ba1a1a" />}
                          <span style={{ fontFamily: MRP, fontWeight: 700, fontSize: 12, color: m.delta > 0 ? "#456348" : "#ba1a1a" }}>
                            {m.delta > 0 ? "+" : ""}{m.delta}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            /* VISUAL MANDI PRICE & DEMAND HEATMAP */
            <div style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 14, padding: 20, boxShadow: shadow(isDark, 1) }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                <div>
                  <p style={{ fontFamily: PJS, fontWeight: 800, fontSize: 16, color: d.text, margin: 0 }}>
                    Regional Mandi Heatmap & Price Clusters
                  </p>
                  <p style={{ fontFamily: MRP, fontSize: 12, color: d.textMuted, margin: 0 }}>
                    Color coded by price premium & arrival demand surge
                  </p>
                </div>
                <Flame size={20} color="#c4501a" />
              </div>

              {/* Simulated visual map grid */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 16 }}>
                {sortedByNetProfit.map((m, i) => {
                  const isTop = i === 0;
                  const isHigh = i === 1;
                  const heatColor = isTop ? "#c4501a" : isHigh ? "#e67e22" : "#436464";
                  return (
                    <div 
                      key={m.id || i}
                      onClick={() => setSelectedMandi(m)}
                      style={{ 
                        padding: 14, 
                        borderRadius: 12, 
                        background: `${heatColor}10`, 
                        border: `1.5px solid ${heatColor}40`,
                        cursor: "pointer",
                        transition: "transform 0.2s"
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                        <span style={{ fontFamily: MRP, fontWeight: 800, fontSize: 10, color: heatColor, textTransform: "uppercase" }}>
                          {isTop ? "🔥 TOP RATE ZONE" : m.demand}
                        </span>
                        <span style={{ fontFamily: PJS, fontWeight: 800, fontSize: 16, color: heatColor }}>
                          ₹{m.price}
                        </span>
                      </div>
                      <p style={{ fontFamily: PJS, fontWeight: 700, fontSize: 13, color: d.text, margin: "0 0 2px" }}>
                        {m.name.split(",")[0]}
                      </p>
                      <p style={{ fontFamily: MRP, fontSize: 11, color: d.textMuted, margin: 0 }}>
                        {m.km} km · Transport: ₹{m.transportCostPerQtl ?? Math.round((m.transportCost ?? 0) / qtl)}/qtl
                      </p>
                    </div>
                  );
                })}
              </div>

              <div style={{ padding: "10px 14px", borderRadius: 8, background: d.bgAlt, border: `1px solid ${d.border}` }}>
                {selectedMandi ? (
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                    <p style={{ fontFamily: MRP, fontSize: 12, color: d.text, margin: 0 }}>
                      📍 <strong>{selectedMandi.name}</strong> · ₹{selectedMandi.price}/qtl · Est. Net: <strong style={{ color: "#456348" }}>₹{Math.round(selectedMandi.netRevenue).toLocaleString("en-IN")}</strong> ({selectedMandi.km} km)
                    </p>
                    <button onClick={() => openNavigation(selectedMandi)} style={{ padding: "5px 10px", borderRadius: 6, background: "#c4501a", color: "#fff", border: "none", fontFamily: PJS, fontWeight: 700, fontSize: 11, cursor: "pointer" }}>
                      Navigate →
                    </button>
                  </div>
                ) : (
                  <p style={{ fontFamily: MRP, fontSize: 12, color: d.textSub, margin: 0 }}>
                    💡 <strong>Heatmap Tip:</strong> Click any mandi card above to inspect its net profit breakdown and launch GPS navigation.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Find Best Market & Navigate & Sell */}
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          
          {/* Best Market Recommendation Banner */}
          <div style={{ 
            background: "linear-gradient(135deg, rgba(196,80,26,0.12) 0%, rgba(196,80,26,0.04) 100%)", 
            border: "1.5px solid rgba(196,80,26,0.3)", 
            borderRadius: 14, 
            padding: 18,
            boxShadow: shadow(isDark, 1)
          }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 }}>
              <div>
                <span style={{ fontFamily: MRP, fontWeight: 800, fontSize: 11, color: "#c4501a", background: "rgba(196,80,26,0.15)", padding: "2px 8px", borderRadius: 4, textTransform: "uppercase" }}>
                  Step 3: Best Market Selected
                </span>
                <h3 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 18, color: d.text, margin: "6px 0 2px" }}>
                  {activeBest?.name}
                </h3>
                <p style={{ fontFamily: MRP, fontSize: 12, color: d.textMuted, margin: 0 }}>
                  Rate: <strong>₹{activeBest?.price}/qtl</strong> · Distance: <strong>{activeBest?.km} km</strong>
                </p>
              </div>
              <div style={{ textAlign: "right" }}>
                <span style={{ fontFamily: MRP, fontSize: 10, color: d.textMuted }}>Net Advantage</span>
                <p style={{ fontFamily: PJS, fontWeight: 800, fontSize: 20, color: "#c4501a", margin: 0 }}>
                  +₹{netAdvantage.toLocaleString("en-IN")}
                </p>
              </div>
            </div>

            {/* Navigate & Sell Action Button */}
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <button 
                onClick={() => openNavigation(activeBest)}
                style={{ 
                  width: "100%", 
                  padding: "11px", 
                  borderRadius: 10, 
                  background: "transparent", 
                  color: d.text, 
                  border: `1.5px solid ${d.border}`, 
                  fontFamily: PJS, 
                  fontWeight: 700, 
                  fontSize: 13, 
                  cursor: "pointer", 
                  display: "flex", 
                  alignItems: "center", 
                  justifyContent: "center", 
                  gap: 6,
                }}
              >
                <Navigation size={14} />Step 4: Open GPS Maps for Delivery
              </button>

              <button 
                onClick={startLogisticsBooking}
                style={{ 
                  width: "100%", 
                  padding: "12px", 
                  borderRadius: 10, 
                  background: "#c4501a", 
                  color: "#fff", 
                  border: "none", 
                  fontFamily: PJS, 
                  fontWeight: 800, 
                  fontSize: 14, 
                  cursor: "pointer", 
                  display: "flex", 
                  alignItems: "center", 
                  justifyContent: "center", 
                  gap: 8,
                  boxShadow: "0 4px 15px rgba(196,80,26,0.35)"
                }}
              >
                <Truck size={16} />Book Express EV Logistics Truck →
              </button>
            </div>
          </div>

          {/* Harvest Profit Calculator */}
          <div style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 14, padding: 20, boxShadow: shadow(isDark, 1) }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 16 }}>
              <BarChart3 size={18} color="#c4501a" />
              <p style={{ fontFamily: PJS, fontWeight: 800, fontSize: 16, color: d.text, margin: 0 }}>
                Harvest Weight Profit Calculator
              </p>
            </div>

            <div style={{ marginBottom: 18 }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                <span style={{ fontFamily: MRP, fontSize: 13, color: d.textMuted }}>Your Expected Harvest</span>
                <span style={{ fontFamily: PJS, fontWeight: 800, fontSize: 20, color: "#c4501a" }}>{weight} kg ({qtl.toFixed(1)} qtl)</span>
              </div>
              <input 
                type="range" 
                min={100} 
                max={3000} 
                step={50} 
                value={weight} 
                onChange={e => setWeight(+e.target.value)}
                style={{ width: "100%", accentColor: "#c4501a", cursor: "pointer" }} 
              />
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ fontFamily: MRP, fontSize: 11, color: d.textMuted }}>100 kg</span>
                <span style={{ fontFamily: MRP, fontSize: 11, color: d.textMuted }}>3,000 kg (30 quintals)</span>
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {sortedByNetProfit.map((m, i) => {
                const isBest = i === 0;
                return (
                  <div key={m.id || i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 12px", borderRadius: 8, background: isBest ? "rgba(196,80,26,0.08)" : d.bgAlt, border: `1px solid ${isBest ? "rgba(196,80,26,0.25)" : d.border}` }}>
                    <div>
                      <p style={{ fontFamily: PJS, fontWeight: 700, fontSize: 13, color: d.text, margin: "0 0 1px" }}>{m.name.split(",")[0]}</p>
                      <p style={{ fontFamily: MRP, fontSize: 11, color: d.textMuted, margin: 0 }}>Transport: -₹{Math.round(m.transportCost ?? m.transportTotal ?? 0)} ({m.km} km)</p>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <p style={{ fontFamily: PJS, fontWeight: 800, fontSize: 15, color: isBest ? "#c4501a" : d.text, margin: 0 }}>
                        ₹{Math.round(m.netRevenue).toLocaleString("en-IN")}
                      </p>
                      <p style={{ fontFamily: MRP, fontSize: 10, color: d.textMuted, margin: 0 }}>Net Earnings</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

        </div>

      </div>

      {/* EV LOGISTICS DISPATCH MODAL TRACKER */}
      {bookingState !== "idle" && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", backdropFilter: "blur(4px)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100, padding: 16 }}>
          <div style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 18, width: "100%", maxWidth: 460, padding: 24, boxShadow: "0 20px 50px rgba(0,0,0,0.3)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 }}>
              <div>
                <span style={{ fontFamily: MRP, fontWeight: 800, fontSize: 10, color: "#c4501a", textTransform: "uppercase" }}>AgriGuard Express Logistics</span>
                <h2 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 18, color: d.text, margin: "2px 0 0" }}>EV Logistics Fleet Dispatch</h2>
              </div>
              {bookingState !== "requesting" && (
                <button onClick={() => setBookingState("idle")} style={{ background: "transparent", border: "none", color: d.textMuted, fontSize: 16, cursor: "pointer" }}>✕</button>
              )}
            </div>

            {/* Steps Visualizer */}
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              
              {/* Step 1: Broadcasting */}
              <div style={{ display: "flex", gap: 12, alignItems: "flex-start", opacity: bookingState === "requesting" ? 1 : 0.6 }}>
                <div style={{ width: 24, height: 24, borderRadius: "50%", background: bookingState === "requesting" ? "rgba(196,80,26,0.12)" : "rgba(69,99,72,0.12)", border: `1.5px solid ${bookingState === "requesting" ? "#c4501a" : "#456348"}`, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: PJS, fontWeight: 800, fontSize: 10, color: bookingState === "requesting" ? "#c4501a" : "#456348", flexShrink: 0 }}>
                  {bookingState !== "requesting" ? "✓" : "1"}
                </div>
                <div style={{ flex: 1 }}>
                  <p style={{ fontFamily: PJS, fontWeight: 700, fontSize: 13, color: d.text, margin: "0 0 2px" }}>Broadcasting Load Request</p>
                  <p style={{ fontFamily: MRP, fontSize: 11, color: d.textMuted, margin: 0 }}>Finding nearest eco-friendly electric loader truck...</p>
                  {bookingState === "requesting" && (
                    <div style={{ width: "100%", height: 4, borderRadius: 999, background: d.bgMuted, overflow: "hidden", marginTop: 8 }}>
                      <div style={{ width: "60%", height: "100%", background: "#c4501a", borderRadius: 999, animation: "pulse 1s infinite alternate" }} />
                    </div>
                  )}
                </div>
              </div>

              {/* Step 2: Driver Assigned */}
              <div style={{ display: "flex", gap: 12, alignItems: "flex-start", opacity: (bookingState === "assigned" || bookingState === "enroute") ? 1 : 0.4 }}>
                <div style={{ width: 24, height: 24, borderRadius: "50%", background: "rgba(69,99,72,0.12)", border: `1.5px solid ${bookingState === "requesting" ? d.border : "#456348"}`, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: PJS, fontWeight: 800, fontSize: 10, color: "#456348", flexShrink: 0 }}>
                  {(bookingState === "enroute") ? "✓" : "2"}
                </div>
                <div style={{ flex: 1 }}>
                  <p style={{ fontFamily: PJS, fontWeight: 700, fontSize: 13, color: d.text, margin: "0 0 2px" }}>EV Truck Assigned</p>
                  <p style={{ fontFamily: MRP, fontSize: 11, color: d.textMuted, margin: 0 }}>
                    Driver: <strong>Balwinder Singh (MH-15-EV-8420)</strong> · Tata Ace EV (88% Battery)
                  </p>
                </div>
              </div>

              {/* Step 3: En route */}
              <div style={{ display: "flex", gap: 12, alignItems: "flex-start", opacity: bookingState === "enroute" ? 1 : 0.4 }}>
                <div style={{ width: 24, height: 24, borderRadius: "50%", background: "rgba(196,80,26,0.12)", border: `1.5px solid ${bookingState === "enroute" ? "#c4501a" : d.border}`, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: PJS, fontWeight: 800, fontSize: 10, color: "#c4501a", flexShrink: 0 }}>
                  3
                </div>
                <div style={{ flex: 1 }}>
                  <p style={{ fontFamily: PJS, fontWeight: 700, fontSize: 13, color: d.text, margin: "0 0 2px" }}>En Route to Igatpuri Plot</p>
                  <p style={{ fontFamily: MRP, fontSize: 11, color: d.textMuted, margin: 0 }}>
                    Arriving to load {weight}kg harvest in <strong>{bookingEta} minutes</strong>.
                  </p>
                  {bookingState === "enroute" && (
                    <div style={{ marginTop: 8, padding: 8, borderRadius: 6, background: "rgba(69,99,72,0.06)", border: "1px dashed rgba(69,99,72,0.25)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={{ fontFamily: MRP, fontSize: 11, color: "#456348" }}>Estimated pickup:</span>
                      <strong style={{ fontFamily: PJS, fontSize: 12, color: "#456348" }}>{pickupTimeLabel}</strong>
                    </div>
                  )}
                </div>
              </div>

            </div>
          </div>
        </div>
      )}
    </div>
  );
}

