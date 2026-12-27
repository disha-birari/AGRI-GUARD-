"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import {
  Leaf, Camera, Mic, TrendingUp, Droplets, FileScan, ShieldCheck,
  ArrowRight, Menu, X, Sun, Moon, CheckCircle2, MapPin, Sprout, Users, BarChart3, ShoppingBag,
  Building2, Handshake, FileText, Truck, IndianRupee
} from "lucide-react";
import { useTheme } from "@/lib/context";
import { PJS, MRP, shadow } from "@/lib/ds";
import { BUYER_PROFILES, TRADE_STAGES } from "@/lib/trade-engine";
import { getNextHoursSlice } from "@/lib/weather-window";

const CAPABILITIES = [
  {
    spec: "Pixel CV + Gemini Vision",
    icon: Camera,
    accent: "#166534",
    title: "Digital Crop Doctor",
    desc: "Extracts foliar chlorophyll & necrosis metrics from leaf pixels, paired with dual organic and chemical treatment schedules.",
  },
  {
    spec: "BM25 RAG · 9 Languages",
    icon: Mic,
    accent: "#0f766e",
    title: "Agri-Voice & NLP Router",
    desc: "Speak or type in Hindi, Marathi, Tamil, Telugu, Kannada, Bengali, Gujarati, Punjabi, or English with instant module routing.",
  },
  {
    spec: "AGMARKNET Arbitrage",
    icon: TrendingUp,
    accent: "#c2410c",
    title: "Mandi-Pro & Glut Warning",
    desc: "Compares net realization across nearby mandis after transport deductions and flags regional oversupply risks early.",
  },
  {
    spec: "FAO-56 Penman-Monteith",
    icon: Droplets,
    accent: "#0369a1",
    title: "Smart Drip Ledger",
    desc: "Computes crop-stage Kc evapotranspiration deficits and logs every irrigation cycle to prevent over-watering.",
  },
  {
    spec: "Label & Soil Card Parser",
    icon: FileScan,
    accent: "#6d28d9",
    title: "OCR Agronomic Scanner",
    desc: "Reads pesticide container dosages, active ingredients, and Soil Health Card NPK/pH values into actionable corrections.",
  },
  {
    spec: "Direct Trade & PMFBY",
    icon: ShieldCheck,
    accent: "#15803d",
    title: "Kisan-to-Kitchen & Claims",
    desc: "Sell harvest batches directly to buyers, rent equipment via Krishi-Share, and estimate PMFBY crop-loss claims with GPS weather.",
  },
];

const WORKFLOW = [
  { num: "01", title: "Capture", desc: "Photograph a leaf, pesticide label, or Soil Health Card—or speak your question in your native language." },
  { num: "02", title: "Ground", desc: "AgriGuard cross-checks pixel diagnostics against ICAR agronomic protocols and live local weather." },
  { num: "03", title: "Act", desc: "Receive exact spray windows, FAO-56 drip schedules, or escalate complex cases to a live agronomist." },
  { num: "04", title: "Monetize", desc: "Route produce to the highest net-profit mandi or list direct farm batches without middleman leakage." },
];

export default function Landing() {
  const router = useRouter();
  const { isDark, toggle, d } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [telemetry, setTelemetry] = useState<{
    sprayStatus: string;
    sprayLive: boolean;
    et0: string | null;
    et0Live: boolean;
    bestMandiPrice: string | null;
    mandiSource: string;
    updatedAt: string | null;
  }>({
    sprayStatus: "CHECKING WEATHER…",
    sprayLive: false,
    et0: null,
    et0Live: false,
    bestMandiPrice: null,
    mandiSource: "Loading…",
    updatedAt: null,
  });

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    let active = true;
    async function loadPublicTelemetry() {
      let sprayStatus = "OFFLINE — CHECK LOCAL FORECAST";
      let sprayLive = false;
      let et0: string | null = null;
      let et0Live = false;
      let bestMandiPrice: string | null = null;
      let mandiSource = "Baseline unavailable";

      try {
        const wRes = await fetch(
          "https://api.open-meteo.com/v1/forecast?latitude=19.9975&longitude=73.7898&current=temperature_2m,wind_speed_10m&hourly=precipitation_probability,wind_speed_10m&daily=et0_fao_evapotranspiration&forecast_days=2&timezone=auto"
        );
        if (wRes.ok) {
          const wJson = await wRes.json();
          const window6h = getNextHoursSlice(wJson.hourly, wJson.current?.time, 6);
          const probs: number[] = window6h.precipitationProbabilities;
          const winds: number[] = window6h.windSpeeds;
          const maxRain = probs.length ? Math.max(...probs) : 0;
          const maxWind = winds.length ? Math.max(...winds) : 0;
          sprayStatus = maxRain < 35 && maxWind < 15 ? `SPRAY WINDOW: CLEAR (${maxRain}% rain)` : `HOLD SPRAY (${maxRain}% rain)`;
          sprayLive = true;
          const apiEt0 = wJson.daily?.et0_fao_evapotranspiration?.[0];
          if (typeof apiEt0 === "number" && apiEt0 > 0) {
            et0 = `${apiEt0.toFixed(1)} mm/day`;
            et0Live = true;
          }
        }
      } catch {
        // Keep honest offline state
      }

      try {
        const mRes = await fetch("/api/markets?crop=Tomato&weight=500&lat=19.9975&lon=73.7898");
        if (mRes.ok) {
          const mJson = await mRes.json();
          if (mJson.bestMarket?.price) {
            bestMandiPrice = `₹${Number(mJson.bestMarket.price).toLocaleString("en-IN")}/qtl`;
            mandiSource = mJson.source === "live_agmarknet" ? "Live AGMARKNET" : "Reference APMC baseline";
          }
        }
      } catch {
        // Keep honest offline state
      }

      if (active) {
        setTelemetry({
          sprayStatus,
          sprayLive,
          et0,
          et0Live,
          bestMandiPrice,
          mandiSource,
          updatedAt: new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }),
        });
      }
    }
    loadPublicTelemetry();
    return () => { active = false; };
  }, []);

  const primaryBtn = isDark ? "#34d399" : "#166534";
  const primaryText = isDark ? "#052e16" : "#ffffff";

  return (
    <div style={{ fontFamily: MRP, background: d.bg, color: d.text, minHeight: "100vh" }}>
      {/* Top Navigation */}
      <header
        style={{
          position: "sticky",
          top: 0,
          zIndex: 50,
          borderBottom: scrolled ? `1px solid ${d.border}` : "1px solid transparent",
          background: scrolled ? (isDark ? "rgba(12,17,14,0.88)" : "rgba(247,247,244,0.88)") : d.bg,
          backdropFilter: scrolled ? "blur(14px)" : "none",
          transition: "background 0.2s, border-color 0.2s",
        }}
      >
        <div style={{ maxWidth: 1240, margin: "0 auto", padding: "0 24px", height: 68, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
          <button
            onClick={() => router.push("/")}
            style={{ display: "flex", alignItems: "center", gap: 10, background: "transparent", border: "none", cursor: "pointer", padding: 0 }}
          >
            <div style={{ width: 32, height: 32, borderRadius: 8, background: "#166534", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Leaf size={16} color="#fff" />
            </div>
            <span style={{ fontFamily: PJS, fontWeight: 800, fontSize: 18, color: d.text, letterSpacing: "-0.02em" }}>
              AgriGuard
            </span>
          </button>

          <nav className="hidden lg:flex" style={{ gap: 22, alignItems: "center" }}>
            {[
              { label: "Marketplace", href: "/marketplace" },
              { label: "Crop Doctor", href: "/crop-doctor" },
              { label: "Mandi Prices", href: "/mandi-prices" },
              { label: "Services", href: "/services" },
              { label: "About", href: "/about" },
              { label: "Help", href: "/help" },
            ].map((item) => (
              <button
                key={item.href}
                onClick={() => router.push(item.href)}
                style={{ background: "transparent", border: "none", cursor: "pointer", padding: 0, fontFamily: MRP, fontWeight: 600, fontSize: 14, color: d.textSub }}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <button
              onClick={toggle}
              aria-label="Toggle theme"
              style={{
                width: 36, height: 36, borderRadius: 8,
                border: `1px solid ${d.border}`, background: d.card,
                cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: d.textSub,
              }}
            >
              {isDark ? <Sun size={15} /> : <Moon size={15} />}
            </button>
            <button
              onClick={() => router.push("/login")}
              className="hidden md:inline-flex"
              style={{
                padding: "8px 16px", borderRadius: 8, border: `1px solid ${d.border}`,
                background: d.card, color: d.text, fontFamily: PJS, fontWeight: 600, fontSize: 13.5, cursor: "pointer",
              }}
            >
              Sign in
            </button>
            <button
              onClick={() => router.push("/signup")}
              className="hidden md:inline-flex"
              style={{
                padding: "8px 18px", borderRadius: 8, border: "none",
                background: d.accent, color: "#ffffff", fontFamily: PJS, fontWeight: 700, fontSize: 13.5, cursor: "pointer",
                alignItems: "center", gap: 6,
              }}
            >
              Get started <ArrowRight size={14} />
            </button>
            <button
              className="md:hidden"
              onClick={() => setMenuOpen(!menuOpen)}
              aria-label="Toggle menu"
              style={{ background: "transparent", border: "none", cursor: "pointer", color: d.text, padding: 4 }}
            >
              {menuOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <div style={{ background: d.card, borderTop: `1px solid ${d.border}`, padding: "16px 24px 20px" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 12, marginBottom: 16 }}>
              <a href="#capabilities" onClick={() => setMenuOpen(false)} style={{ color: d.textSub, textDecoration: "none", fontWeight: 600, fontSize: 14 }}>Capabilities</a>
              <a href="#workflow" onClick={() => setMenuOpen(false)} style={{ color: d.textSub, textDecoration: "none", fontWeight: 600, fontSize: 14 }}>Workflow</a>
              <a href="#marketplace" onClick={() => setMenuOpen(false)} style={{ color: d.textSub, textDecoration: "none", fontWeight: 600, fontSize: 14 }}>Marketplace</a>
              <a href="#portals" onClick={() => setMenuOpen(false)} style={{ color: d.textSub, textDecoration: "none", fontWeight: 600, fontSize: 14 }}>Portals</a>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <button onClick={() => router.push("/login")} style={{ padding: 11, borderRadius: 8, border: `1px solid ${d.border}`, background: "transparent", color: d.text, fontFamily: PJS, fontWeight: 600, fontSize: 14, cursor: "pointer" }}>
                Sign in
              </button>
              <button onClick={() => router.push("/signup")} style={{ padding: 11, borderRadius: 8, border: "none", background: primaryBtn, color: primaryText, fontFamily: PJS, fontWeight: 700, fontSize: 14, cursor: "pointer" }}>
                Get started
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section style={{ borderBottom: `1px solid ${d.border}` }}>
        <div style={{ maxWidth: 1240, margin: "0 auto", padding: "56px 24px 72px" }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 48, alignItems: "center" }}>
            {/* Left Copy */}
            <div>
              <div style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "5px 12px", borderRadius: 6, border: `1px solid ${d.border}`, background: d.card, marginBottom: 24 }}>
                <span style={{ width: 7, height: 7, borderRadius: "50%", background: primaryBtn }} />
                <span style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11.5, color: d.textSub, letterSpacing: "0.04em", textTransform: "uppercase" }}>
                  Precision Agronomy · 9 Indian Languages
                </span>
              </div>

              <h1 style={{ fontFamily: PJS, fontWeight: 800, fontSize: "clamp(36px, 4.6vw, 56px)", lineHeight: 1.06, letterSpacing: "-0.03em", color: d.text, margin: "0 0 20px" }}>
                Clinical crop diagnostics. Smarter mandi decisions.
              </h1>

              <p style={{ fontFamily: MRP, fontSize: 16.5, lineHeight: 1.65, color: d.textSub, margin: "0 0 32px", maxWidth: 500 }}>
                AgriGuard pairs pixel-level foliar analysis and ICAR-grounded multilingual voice guidance with real-time mandi arbitrage, FAO-56 drip scheduling, and Soil Health Card OCR.
              </p>

              <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginBottom: 40 }}>
                <button
                  onClick={() => router.push("/signup")}
                  style={{
                    display: "inline-flex", alignItems: "center", gap: 8,
                    padding: "13px 24px", borderRadius: 8, border: "none",
                    background: primaryBtn, color: primaryText,
                    fontFamily: PJS, fontWeight: 700, fontSize: 14.5, cursor: "pointer",
                  }}
                >
                  Open Farmer Workspace <ArrowRight size={15} />
                </button>
                <button
                  onClick={() => router.push("/login")}
                  style={{
                    display: "inline-flex", alignItems: "center", gap: 8,
                    padding: "13px 22px", borderRadius: 8,
                    border: `1px solid ${d.border}`, background: d.card, color: d.text,
                    fontFamily: PJS, fontWeight: 600, fontSize: 14.5, cursor: "pointer",
                  }}
                >
                  Explore Live Demo
                </button>
              </div>

              <div className="tabular-nums" style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 16, paddingTop: 24, borderTop: `1px solid ${d.border}` }}>
                {[
                  { val: "14 Crops", label: "ICAR RAG knowledge base" },
                  { val: "9 Languages", label: "Regional voice & UI support" },
                  { val: "FAO-56", label: "Penman-Monteith irrigation" },
                ].map((m) => (
                  <div key={m.val}>
                    <p style={{ fontFamily: PJS, fontWeight: 800, fontSize: 18, color: d.text, margin: "0 0 2px", letterSpacing: "-0.01em" }}>{m.val}</p>
                    <p style={{ fontFamily: MRP, fontSize: 12.5, color: d.textMuted, margin: 0 }}>{m.label}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Right Visual Frame */}
            <div style={{ position: "relative", borderRadius: 16, overflow: "hidden", border: `1px solid ${d.border}`, background: d.card, boxShadow: shadow(isDark, 3) }}>
              <div style={{ position: "relative", height: 420 }}>
                <Image
                  src="https://images.unsplash.com/photo-1464226184884-fa280b87c399?w=900&h=680&fit=crop&auto=format"
                  alt="Fresh agricultural harvest in field"
                  fill
                  priority
                  style={{ objectFit: "cover" }}
                />
                <div style={{ position: "absolute", inset: 0, background: "linear-gradient(to top, rgba(12,17,14,0.86) 0%, rgba(12,17,14,0.22) 55%, transparent 100%)" }} />

                {/* Top telemetry badge */}
                <div style={{ position: "absolute", top: 16, left: 16, right: 16, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <div style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "6px 11px", borderRadius: 7, background: "rgba(12,17,14,0.78)", backdropFilter: "blur(10px)", border: "1px solid rgba(255,255,255,0.14)" }}>
                    <MapPin size={12} color={telemetry.sprayLive ? "#34d399" : "#fbbf24"} />
                    <span style={{ fontFamily: MRP, fontSize: 11.5, fontWeight: 600, color: "#f3f5f3" }}>
                      Nashik Ref. Station · {telemetry.sprayLive ? "Open-Meteo Live" : "Sample / Offline"}
                      {telemetry.updatedAt ? ` · ${telemetry.updatedAt}` : ""}
                    </span>
                  </div>
                  <div style={{ padding: "6px 11px", borderRadius: 7, background: "rgba(12,17,14,0.78)", backdropFilter: "blur(10px)", border: "1px solid rgba(255,255,255,0.14)" }}>
                    <span style={{ fontFamily: MRP, fontSize: 11, fontWeight: 700, color: telemetry.sprayLive ? "#34d399" : "#fbbf24" }}>
                      {telemetry.sprayStatus}
                    </span>
                  </div>
                </div>

                {/* Bottom diagnostic HUD */}
                <div
                  className="tabular-nums"
                  style={{
                    position: "absolute", bottom: 16, left: 16, right: 16,
                    background: isDark ? "rgba(19,27,22,0.92)" : "rgba(255,255,255,0.95)",
                    backdropFilter: "blur(12px)",
                    border: `1px solid ${d.border}`,
                    borderRadius: 12,
                    padding: "16px 18px",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, marginBottom: 12 }}>
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
                        <CheckCircle2 size={14} color={primaryBtn} />
                        <span style={{ fontFamily: PJS, fontWeight: 700, fontSize: 13.5, color: d.text }}>Illustrative Scan Preview · Tomato</span>
                      </div>
                      <p style={{ fontFamily: MRP, fontSize: 11.5, color: d.textMuted, margin: 0 }}>
                        Demo UI only — chemical advice requires verified crop, label & agronomist review
                      </p>
                    </div>
                    <span style={{ fontFamily: PJS, fontWeight: 800, fontSize: 10.5, padding: "4px 8px", borderRadius: 6, background: isDark ? "rgba(251,191,36,0.16)" : "#fef3c7", color: isDark ? "#fbbf24" : "#92400e", whiteSpace: "nowrap" }}>
                      SAMPLE DATA
                    </span>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10, paddingTop: 10, borderTop: `1px solid ${d.border}` }}>
                    <div>
                      <p style={{ fontSize: 10.5, color: d.textMuted, margin: "0 0 2px" }}>Scan Confidence</p>
                      <p style={{ fontFamily: PJS, fontWeight: 700, fontSize: 13.5, color: d.text, margin: 0 }}>Sample Only</p>
                      <p style={{ fontSize: 9.5, color: d.textMuted, margin: "2px 0 0" }}>Upload leaf to run</p>
                    </div>
                    <div>
                      <p style={{ fontSize: 10.5, color: d.textMuted, margin: "0 0 2px" }}>Best Mandi (Tomato)</p>
                      <p style={{ fontFamily: PJS, fontWeight: 700, fontSize: 13.5, color: d.text, margin: 0 }}>
                        {telemetry.bestMandiPrice || "—"}
                      </p>
                      <p style={{ fontSize: 9.5, color: d.textMuted, margin: "2px 0 0" }}>{telemetry.mandiSource}</p>
                    </div>
                    <div>
                      <p style={{ fontSize: 10.5, color: d.textMuted, margin: "0 0 2px" }}>Reference ET₀</p>
                      <p style={{ fontFamily: PJS, fontWeight: 700, fontSize: 13.5, color: d.text, margin: 0 }}>
                        {telemetry.et0 || "—"}
                      </p>
                      <p style={{ fontSize: 9.5, color: d.textMuted, margin: "2px 0 0" }}>
                        {telemetry.et0Live ? "Open-Meteo Live" : "Unavailable offline"}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities Grid */}
      <section id="capabilities" style={{ maxWidth: 1240, margin: "0 auto", padding: "80px 24px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 16, marginBottom: 40 }}>
          <div>
            <p style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11.5, color: primaryBtn, letterSpacing: "0.08em", textTransform: "uppercase", margin: "0 0 8px" }}>
              Platform Architecture
            </p>
            <h2 style={{ fontFamily: PJS, fontWeight: 800, fontSize: "clamp(26px, 3.4vw, 36px)", letterSpacing: "-0.025em", color: d.text, margin: 0 }}>
              Every agronomic tool in one unified system.
            </h2>
          </div>
          <p style={{ fontFamily: MRP, fontSize: 14.5, color: d.textMuted, maxWidth: 420, margin: 0, lineHeight: 1.6 }}>
            Built with per-user data isolation, offline-ready fallbacks, and live weather and market APIs.
          </p>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(310px, 1fr))", gap: 16 }}>
          {CAPABILITIES.map((cap) => (
            <div
              key={cap.title}
              style={{
                padding: 24,
                borderRadius: 12,
                border: `1px solid ${d.border}`,
                background: d.card,
                boxShadow: shadow(isDark, 1),
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
              }}
            >
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
                  <div style={{ width: 38, height: 38, borderRadius: 9, background: `${cap.accent}14`, border: `1px solid ${cap.accent}28`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <cap.icon size={18} color={cap.accent} />
                  </div>
                  <span style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: d.textMuted, padding: "3px 9px", borderRadius: 6, background: d.bgAlt, border: `1px solid ${d.border}` }}>
                    {cap.spec}
                  </span>
                </div>
                <h3 style={{ fontFamily: PJS, fontWeight: 700, fontSize: 17, color: d.text, margin: "0 0 8px", letterSpacing: "-0.01em" }}>
                  {cap.title}
                </h3>
                <p style={{ fontFamily: MRP, fontSize: 13.5, color: d.textSub, lineHeight: 1.6, margin: 0 }}>
                  {cap.desc}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Workflow Band */}
      <section id="workflow" style={{ borderTop: `1px solid ${d.border}`, borderBottom: `1px solid ${d.border}`, background: d.bgAlt }}>
        <div style={{ maxWidth: 1240, margin: "0 auto", padding: "72px 24px" }}>
          <div style={{ marginBottom: 40 }}>
            <p style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11.5, color: primaryBtn, letterSpacing: "0.08em", textTransform: "uppercase", margin: "0 0 8px" }}>
              Field-to-Market Loop
            </p>
            <h2 style={{ fontFamily: PJS, fontWeight: 800, fontSize: "clamp(24px, 3vw, 34px)", letterSpacing: "-0.025em", color: d.text, margin: 0 }}>
              How AgriGuard works on the ground.
            </h2>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 20 }}>
            {WORKFLOW.map((step) => (
              <div key={step.num} style={{ padding: 22, borderRadius: 12, border: `1px solid ${d.border}`, background: d.card }}>
                <p style={{ fontFamily: PJS, fontWeight: 800, fontSize: 12, color: primaryBtn, margin: "0 0 12px", letterSpacing: "0.06em" }}>
                  STEP {step.num}
                </p>
                <h3 style={{ fontFamily: PJS, fontWeight: 700, fontSize: 18, color: d.text, margin: "0 0 8px" }}>
                  {step.title}
                </h3>
                <p style={{ fontFamily: MRP, fontSize: 13.5, color: d.textSub, lineHeight: 1.6, margin: 0 }}>
                  {step.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Commercial Marketplace & Trading System */}
      <section id="marketplace" style={{ maxWidth: 1240, margin: "0 auto", padding: "80px 24px 0" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 16, marginBottom: 32 }}>
          <div>
            <p style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11.5, color: primaryBtn, letterSpacing: "0.08em", textTransform: "uppercase", margin: "0 0 8px" }}>
              B2B & Direct Trading System
            </p>
            <h2 style={{ fontFamily: PJS, fontWeight: 800, fontSize: "clamp(24px, 3vw, 34px)", letterSpacing: "-0.025em", color: d.text, margin: 0 }}>
              Complete role-based harvest marketplace.
            </h2>
          </div>
          <button
            onClick={() => router.push("/login")}
            style={{
              display: "inline-flex", alignItems: "center", gap: 7,
              padding: "10px 18px", borderRadius: 8, border: "none",
              background: primaryBtn, color: primaryText,
              fontFamily: PJS, fontWeight: 700, fontSize: 13.5, cursor: "pointer",
            }}
          >
            Launch Trade Desk <ArrowRight size={14} />
          </button>
        </div>

        {/* 6-Stage End-to-End Trade Lifecycle */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))", gap: 10, marginBottom: 28 }}>
          {TRADE_STAGES.map((stage, idx) => {
            const StageIcon = [FileText, IndianRupee, Handshake, ShieldCheck, Truck, CheckCircle2][idx] || FileText;
            return (
              <div key={stage.key} style={{ padding: 16, borderRadius: 12, border: `1px solid ${d.border}`, background: d.card, boxShadow: shadow(isDark, 1) }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
                  <span style={{ fontFamily: PJS, fontWeight: 800, fontSize: 11, color: primaryBtn, letterSpacing: "0.05em" }}>
                    0{idx + 1}
                  </span>
                  <StageIcon size={15} color={primaryBtn} />
                </div>
                <p style={{ fontFamily: PJS, fontWeight: 700, fontSize: 14, color: d.text, margin: "0 0 4px" }}>{stage.label}</p>
                <p style={{ fontFamily: MRP, fontSize: 12, color: d.textMuted, lineHeight: 1.5, margin: 0 }}>{stage.desc}</p>
              </div>
            );
          })}
        </div>

        {/* Buyer Personas Grid */}
        <div style={{ marginBottom: 14 }}>
          <p style={{ fontFamily: PJS, fontWeight: 700, fontSize: 14, color: d.text, margin: "0 0 12px" }}>
            Dedicated buyer workflows built for every commercial channel
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))", gap: 14 }}>
            {BUYER_PROFILES.map((bp) => (
              <div key={bp.type} style={{ padding: 18, borderRadius: 12, border: `1px solid ${d.border}`, background: d.bgAlt, display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 10 }}>
                <div>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 8 }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 7, fontFamily: PJS, fontWeight: 700, fontSize: 15, color: d.text }}>
                      <Building2 size={15} color={primaryBtn} /> {bp.type}
                    </span>
                    <span style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: primaryBtn, padding: "2px 8px", borderRadius: 6, background: isDark ? "rgba(52,211,153,0.12)" : "#dcfce7" }}>
                      {bp.typicalVolume}
                    </span>
                  </div>
                  <p style={{ fontFamily: MRP, fontSize: 12.5, color: d.textSub, lineHeight: 1.55, margin: "0 0 8px" }}>
                    {bp.workflowSummary}
                  </p>
                </div>
                <p style={{ fontFamily: MRP, fontSize: 11.5, color: d.textMuted, margin: 0 }}>
                  Default terms: <strong style={{ color: d.text }}>{bp.defaultTerms}</strong>
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Role Portals */}
      <section id="portals" style={{ maxWidth: 1240, margin: "0 auto", padding: "80px 24px" }}>
        <div style={{ marginBottom: 36 }}>
          <p style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11.5, color: primaryBtn, letterSpacing: "0.08em", textTransform: "uppercase", margin: "0 0 8px" }}>
            Role-Isolated Workspaces
          </p>
            <h2 style={{ fontFamily: PJS, fontWeight: 800, fontSize: "clamp(24px, 3vw, 34px)", letterSpacing: "-0.025em", color: d.text, margin: 0 }}>
              Dedicated portals for sellers, commercial buyers, experts, and admins.
            </h2>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 16 }}>
            {[
              { icon: Sprout, title: "Farmer & Seller Portal", desc: "Crop diagnostics, OCR soil/label parser, voice advisor, drip ledger, and seller trade desk to quote and settle harvest batches.", cta: "Open Farmer Portal" },
              { icon: ShoppingBag, title: "Buyer & Commercial Trade", desc: "Built for Wholesalers, Retailers, Restaurants, Exporters, and Dealers: send enquiries, negotiate quotes, sign contracts, and settle orders.", cta: "Open Buyer Trade Desk" },
              { icon: Users, title: "Agronomist Expert Portal", desc: "Review escalated leaf scans, verify AI treatment plans, export prescriptions, and chat live with farmers.", cta: "Open Expert Portal" },
              { icon: BarChart3, title: "Operations Admin", desc: "Monitor real-time platform scan telemetry, registered user roles, and regional coverage.", cta: "Open Admin Console" },
            ].map((p) => (
            <div key={p.title} style={{ padding: 24, borderRadius: 12, border: `1px solid ${d.border}`, background: d.card, display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 20 }}>
              <div>
                <div style={{ width: 36, height: 36, borderRadius: 8, background: d.bgAlt, border: `1px solid ${d.border}`, display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 16 }}>
                  <p.icon size={17} color={primaryBtn} />
                </div>
                <h3 style={{ fontFamily: PJS, fontWeight: 700, fontSize: 17, color: d.text, margin: "0 0 8px" }}>{p.title}</h3>
                <p style={{ fontFamily: MRP, fontSize: 13.5, color: d.textSub, lineHeight: 1.6, margin: 0 }}>{p.desc}</p>
              </div>
              <button
                onClick={() => router.push("/login")}
                style={{
                  alignSelf: "flex-start", display: "inline-flex", alignItems: "center", gap: 6,
                  background: "transparent", border: "none", padding: 0, cursor: "pointer",
                  fontFamily: PJS, fontWeight: 700, fontSize: 13.5, color: primaryBtn,
                }}
              >
                {p.cta} <ArrowRight size={14} />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Testimonials */}
      <section style={{ maxWidth: 1240, margin: "0 auto", padding: "0 24px 80px" }}>
        <div style={{ marginBottom: 28 }}>
          <p style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11.5, color: primaryBtn, letterSpacing: "0.08em", textTransform: "uppercase", margin: "0 0 8px" }}>
            Early Pilot Feedback
          </p>
          <h2 style={{ fontFamily: PJS, fontWeight: 800, fontSize: "clamp(24px, 3vw, 32px)", letterSpacing: "-0.025em", color: d.text, margin: 0 }}>
            Trusted by growers, FPOs, and commercial buyers.
          </h2>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 16 }}>
          {[
            {
              quote: "Combining 500 kg onion lots across our FPO members into a single 5-tonne wholesale listing gave us direct buyer quotes in two days.",
              author: "FPO Manager · Nashik Cluster",
            },
            {
              quote: "Seeing the exact mandi transport, loading, and commission deductions side-by-side before dispatching saved us from selling at a loss.",
              author: "Vegetable Grower · Pune District",
            },
            {
              quote: "Verified grower profiles and clear quality grades let our procurement team post bulk RFQs with confidence.",
              author: "Wholesale Buyer · Navi Mumbai APMC",
            },
          ].map(t => (
            <div key={t.author} style={{ padding: 22, borderRadius: 12, border: `1px solid ${d.border}`, background: d.card }}>
              <p style={{ fontFamily: MRP, fontSize: 14, color: d.textSub, lineHeight: 1.65, margin: "0 0 14px" }}>
                &ldquo;{t.quote}&rdquo;
              </p>
              <p style={{ fontFamily: PJS, fontWeight: 700, fontSize: 12.5, color: primaryBtn, margin: 0 }}>{t.author}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Editorial Footer */}
      <footer style={{ borderTop: `1px solid ${d.border}`, background: d.card, padding: "40px 24px" }}>
        <div style={{ maxWidth: 1240, margin: "0 auto", display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 20 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ width: 28, height: 28, borderRadius: 7, background: "#166534", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Leaf size={14} color="#fff" />
            </div>
            <span style={{ fontFamily: PJS, fontWeight: 800, fontSize: 16, color: d.text }}>AgriGuard</span>
            <span style={{ fontFamily: MRP, fontSize: 12.5, color: d.textMuted, marginLeft: 8 }}>
              Precision Agronomy & Market Intelligence
            </span>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 18 }}>
            <button onClick={() => router.push("/about")} style={{ background: "transparent", border: "none", cursor: "pointer", fontFamily: MRP, fontSize: 13, fontWeight: 600, color: d.textSub }}>About</button>
            <button onClick={() => router.push("/marketplace")} style={{ background: "transparent", border: "none", cursor: "pointer", fontFamily: MRP, fontSize: 13, fontWeight: 600, color: d.textSub }}>Marketplace</button>
            <button onClick={() => router.push("/crop-doctor")} style={{ background: "transparent", border: "none", cursor: "pointer", fontFamily: MRP, fontSize: 13, fontWeight: 600, color: d.textSub }}>Crop Doctor</button>
            <button onClick={() => router.push("/mandi-prices")} style={{ background: "transparent", border: "none", cursor: "pointer", fontFamily: MRP, fontSize: 13, fontWeight: 600, color: d.textSub }}>Mandi Prices</button>
            <button onClick={() => router.push("/services")} style={{ background: "transparent", border: "none", cursor: "pointer", fontFamily: MRP, fontSize: 13, fontWeight: 600, color: d.textSub }}>Services</button>
            <button onClick={() => router.push("/help")} style={{ background: "transparent", border: "none", cursor: "pointer", fontFamily: MRP, fontSize: 13, fontWeight: 600, color: d.textSub }}>Help</button>
            <button onClick={() => router.push("/login")} style={{ background: "transparent", border: "none", cursor: "pointer", fontFamily: MRP, fontSize: 13, fontWeight: 600, color: d.textSub }}>Sign in</button>
            <button onClick={() => router.push("/signup")} style={{ background: "transparent", border: "none", cursor: "pointer", fontFamily: MRP, fontSize: 13, fontWeight: 700, color: d.accent }}>Create account</button>
          </div>
        </div>
      </footer>
    </div>
  );
}
