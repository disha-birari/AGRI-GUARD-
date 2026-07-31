"use client";

import { useState, useEffect } from "react";
import { Search, MapPin, IndianRupee, AlertTriangle } from "lucide-react";
import { useRouter } from "next/navigation";
import PublicShell from "@/components/PublicShell";
import { useTheme } from "@/lib/context";
import { PJS, MRP, shadow } from "@/lib/ds";

const CROPS = ["Tomato", "Onion", "Potato", "Chilli", "Wheat", "Rice", "Cotton", "Soybean", "Garlic"];

export default function PublicMandiPricesPage() {
  const { d, isDark } = useTheme();
  const router = useRouter();

  const [crop, setCrop] = useState("Tomato");
  const [weight, setWeight] = useState(500);
  const [stateFilter, setStateFilter] = useState("All");
  const [searchTerm, setSearchTerm] = useState("");
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch(`/api/markets?crop=${encodeURIComponent(crop)}&weight=${weight}`)
      .then(r => (r.ok ? r.json() : null))
      .then(json => {
        if (active) {
          setData(json);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [crop, weight]);

  const markets = (data?.markets || []).filter((m: any) => {
    if (stateFilter !== "All" && m.state !== stateFilter) return false;
    if (searchTerm && !`${m.name} ${m.state}`.toLowerCase().includes(searchTerm.toLowerCase())) return false;
    return true;
  });

  return (
    <PublicShell>
      <section className="tabular-nums" style={{ maxWidth: 1160, margin: "0 auto", padding: "56px 24px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 14, marginBottom: 24 }}>
          <div>
            <p style={{ fontFamily: MRP, fontWeight: 700, fontSize: 12, color: d.primary, letterSpacing: "0.08em", textTransform: "uppercase", margin: "0 0 8px" }}>
              Market Intelligence
            </p>
            <h1 style={{ fontFamily: PJS, fontWeight: 800, fontSize: "clamp(28px, 3.6vw, 40px)", color: d.text, margin: "0 0 6px" }}>
              Mandi Prices & Net Realisation
            </h1>
            <p style={{ fontFamily: MRP, fontSize: 14.5, color: d.textSub, margin: 0 }}>
              Compare modal prices, distance, and estimated transport deductions across major APMCs.
            </p>
          </div>
          <button onClick={() => router.push("/login")} style={{ padding: "10px 18px", borderRadius: 8, border: "none", background: d.accent, color: "#fff", fontFamily: PJS, fontWeight: 700, fontSize: 13.5, cursor: "pointer" }}>
            Open Full Calculator & Alerts
          </button>
        </div>

        {/* Filters */}
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 18 }}>
          <select value={crop} onChange={e => setCrop(e.target.value)} style={{ padding: "10px 12px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.card, color: d.text, fontSize: 13.5, fontFamily: PJS, fontWeight: 700 }}>
            {CROPS.map(c => <option key={c}>{c}</option>)}
          </select>
          <select value={stateFilter} onChange={e => setStateFilter(e.target.value)} style={{ padding: "10px 12px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.card, color: d.text, fontSize: 13.5 }}>
            <option value="All">All States</option>
            <option>Maharashtra</option>
            <option>Delhi</option>
            <option>Tamil Nadu</option>
          </select>
          <div style={{ position: "relative", flex: 1, minWidth: 200 }}>
            <Search size={14} color={d.textMuted} style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)" }} />
            <input value={searchTerm} onChange={e => setSearchTerm(e.target.value)} placeholder="Search mandi or district..." style={{ width: "100%", padding: "10px 10px 10px 32px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.card, color: d.text, fontSize: 13.5, boxSizing: "border-box" }} />
          </div>
          <input type="number" min={100} step={100} value={weight} onChange={e => setWeight(Math.max(100, Number(e.target.value) || 100))} aria-label="Weight in kg" style={{ width: 120, padding: "10px 12px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.card, color: d.text, fontSize: 13.5 }} />
        </div>

        {/* Source & Disclaimer */}
        {data && (
          <div style={{ padding: 12, borderRadius: 10, background: d.bgAlt, border: `1px solid ${d.border}`, marginBottom: 18, display: "flex", alignItems: "center", gap: 8 }}>
            <AlertTriangle size={15} color={d.accent} style={{ flexShrink: 0 }} />
            <p style={{ fontFamily: MRP, fontSize: 12.5, color: d.textSub, margin: 0 }}>
              <strong>Source:</strong> {data.source === "live_agmarknet" ? "Live AGMARKNET" : "Reference APMC Baseline"} (±{data.uncertaintyPct}% uncertainty) · {data.disclaimer}
            </p>
          </div>
        )}

        {/* Results */}
        {loading ? (
          <p style={{ fontFamily: MRP, fontSize: 14, color: d.textMuted }}>Loading mandi rates…</p>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))", gap: 14 }}>
            {markets.map((m: any) => (
              <div key={m.id} style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 12, padding: 18, boxShadow: shadow(isDark, 1) }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8, marginBottom: 8 }}>
                  <div>
                    <h2 style={{ fontFamily: PJS, fontWeight: 700, fontSize: 15.5, color: d.text, margin: 0 }}>{m.name}</h2>
                    <p style={{ fontFamily: MRP, fontSize: 12, color: d.textMuted, margin: "2px 0 0", display: "flex", alignItems: "center", gap: 4 }}>
                      <MapPin size={12} /> {m.state} · {m.km} km
                    </p>
                  </div>
                  <span style={{ fontFamily: PJS, fontWeight: 800, fontSize: 17, color: d.primary, display: "inline-flex", alignItems: "center" }}>
                    <IndianRupee size={14} />{m.price}/qtl
                  </span>
                </div>
                <p style={{ fontFamily: MRP, fontSize: 12.5, color: d.textSub, margin: 0 }}>
                  Est. Net ({weight} kg): <strong>₹{Number(m.netRevenue).toLocaleString("en-IN")}</strong> · Transport: ₹{Number(m.transportCost).toLocaleString("en-IN")}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </PublicShell>
  );
}
