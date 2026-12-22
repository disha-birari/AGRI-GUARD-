"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import type { ReactNode, CSSProperties } from "react";
import { Camera, CloudRain, IndianRupee, Award, Radar, ArrowRight, FileScan, Droplets, ShoppingBag, TrendingDown, Tractor, ShieldAlert, Mic } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { useAuth, useTheme } from "@/lib/context";
import { db } from "@/lib/db";
import { resolveUserCoords } from "@/lib/geo";
import { PJS, MRP, shadow } from "@/lib/ds";

function Card({ children, style = {} }: { children: ReactNode; style?: CSSProperties }) {
  const { d, isDark } = useTheme();
  return (
    <div style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 12, padding: 20, boxShadow: shadow(isDark, 1), ...style }}>
      {children}
    </div>
  );
}

function SectionLabel({ children }: { children: string }) {
  const { d } = useTheme();
  return (
    <p style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: d.textMuted, textTransform: "uppercase", letterSpacing: "0.08em", margin: "0 0 12px" }}>
      {children}
    </p>
  );
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, [string, string]> = {
    treated:    ["#15803d", "rgba(21,128,61,0.12)"],
    consulting: ["#c2410c", "rgba(194,65,12,0.12)"],
    healthy:    ["#0f766e", "rgba(15,118,110,0.12)"],
    high:       ["#b91c1c", "rgba(185,28,28,0.10)"],
    medium:     ["#c2410c", "rgba(194,65,12,0.10)"],
    low:        ["#15803d", "rgba(21,128,61,0.10)"],
  };
  const [col, bg] = map[status.toLowerCase()] ?? ["#6f766f", "rgba(111,118,111,0.12)"];
  return (
    <span style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: col, background: bg, padding: "3px 9px", borderRadius: 6, textTransform: "capitalize" }}>
      {status}
    </span>
  );
}

export default function MainDashboard() {
  const router = useRouter();
  const { user } = useAuth();
  const { d, isDark } = useTheme();

  const [scans, setScans] = useState<any[]>([]);
  const [nearestAlert, setNearestAlert] = useState<any | null>(null);
  const [bestMarket, setBestMarket] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  const primaryBtn = isDark ? "#34d399" : "#166534";
  const primaryText = isDark ? "#052e16" : "#ffffff";

  useEffect(() => {
    let active = true;
    async function loadData() {
      try {
        const primaryCrop = user?.crops?.[0] || "Tomato";
        const fallbackCoords = resolveUserCoords(user?.district, user?.state);
        const [fetchedScans, communityRes, marketRes] = await Promise.all([
          db.getScans(user?.id),
          fetch(`/api/community?lat=${fallbackCoords.lat}&lon=${fallbackCoords.lon}&radius=35`).then(r => (r.ok ? r.json() : null)).catch(() => null),
          fetch(`/api/markets?crop=${encodeURIComponent(primaryCrop)}&weight=500&lat=${fallbackCoords.lat}&lon=${fallbackCoords.lon}`).then(r => (r.ok ? r.json() : null)).catch(() => null),
        ]);
        if (active) {
          setScans(fetchedScans);
          setNearestAlert(communityRes?.alerts?.[0] || null);
          setBestMarket(marketRes?.bestMarket || null);
        }
      } catch (err) {
        console.error("Failed to load dashboard data", err);
      } finally {
        if (active) setLoading(false);
      }
    }
    loadData();
    return () => { active = false; };
  }, [user?.id, user?.crops]);

  const lastScan = scans[0] || null;

  const healthChartData = scans
    .slice(0, 7)
    .reverse()
    .map((s, idx) => ({
      date: s.date ? String(s.date).slice(0, 6) : `Scan ${idx + 1}`,
      healthy: s.disease === "Healthy" ? 1 : 0,
      diseased: s.disease === "Healthy" ? 0 : 1,
    }));

  const totalScans = scans.length;
  const diseasedStopped = scans.filter(s => s.disease !== "Healthy").length;
  const estimatedYieldSavedKg = diseasedStopped * 240;
  const estimatedProfitBoost = diseasedStopped * 7200;

  const coreActions = [
    {
      eyebrow: "Diagnostics",
      title: "Digital Doctor",
      desc: "Scan a leaf for pixel-level disease analysis with organic and chemical treatment schedules.",
      icon: Camera,
      color: "#166534",
      path: "/app/scanner",
      buttonText: "Open Scanner",
    },
    {
      eyebrow: "Advisory",
      title: "Weather & Spray Window",
      desc: "Check hyperlocal rain probability, wind speed, and safe spraying windows before mixing.",
      icon: CloudRain,
      color: "#0f766e",
      path: "/app/weather",
      buttonText: "Check Window",
    },
    {
      eyebrow: "Markets",
      title: "Mandi-Pro Arbitrage",
      desc: "Compare net harvest realization across nearby APMCs after transport costs.",
      icon: IndianRupee,
      color: "#c2410c",
      path: "/app/markets",
      buttonText: "Compare Mandis",
    },
  ];

  const workspaceTools = [
    { title: "OCR Label & Soil", desc: "Dosage & NPK card parser", path: "/app/ocr", icon: FileScan, col: "#6d28d9" },
    { title: "Agri-Voice", desc: "9-language ICAR advisor", path: "/app/voice", icon: Mic, col: "#0f766e" },
    { title: "Smart Drip Ledger", desc: "FAO-56 water scheduling", path: "/app/irrigation", icon: Droplets, col: "#0369a1" },
    { title: "Kisan-to-Kitchen", desc: "Direct harvest listings", path: "/app/direct", icon: ShoppingBag, col: "#15803d" },
    { title: "Glut Early Warning", desc: "14-day crash forecast", path: "/app/glut-forecast", icon: TrendingDown, col: "#b91c1c" },
    { title: "Krishi-Share Rent", desc: "P2P tractor & drone rental", path: "/app/machinery", icon: Tractor, col: "#c2410c" },
    { title: "PMFBY Loss Claim", desc: "Weather-backed claim estimator", path: "/app/insurance", icon: ShieldAlert, col: "#b45309" },
  ];

  return (
    <div className="tabular-nums">
      {/* Executive Header */}
      <div style={{ marginBottom: 24, display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 14 }}>
        <div>
          <h1 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 25, color: d.text, margin: "0 0 4px", letterSpacing: "-0.02em" }}>
            Welcome back, {user?.name?.split(" ")[0] || "Farmer"}
          </h1>
          <p style={{ fontFamily: MRP, fontSize: 13.5, color: d.textMuted, margin: 0 }}>
            {user?.village ? `${user.village}, ` : ""}{user?.district || "Nashik"} · {new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}
          </p>
        </div>

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button
            onClick={() => router.push("/app/history")}
            style={{
              padding: "9px 14px", borderRadius: 8, background: d.card, border: `1px solid ${d.border}`,
              color: d.text, fontFamily: PJS, fontWeight: 600, fontSize: 13, cursor: "pointer",
              display: "inline-flex", alignItems: "center", gap: 7,
            }}
          >
            <Award size={15} color={primaryBtn} /> Season Report
          </button>
          <button
            onClick={() => router.push("/app/scanner")}
            style={{
              padding: "9px 16px", borderRadius: 8, background: primaryBtn, border: "none",
              color: primaryText, fontFamily: PJS, fontWeight: 700, fontSize: 13, cursor: "pointer",
              display: "inline-flex", alignItems: "center", gap: 7,
            }}
          >
            <Camera size={15} /> Scan Crop Leaf
          </button>
        </div>
      </div>

      {/* Primary 3 Workflows */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 14, marginBottom: 20 }}>
        {coreActions.map((item) => (
          <Card key={item.title} style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 16 }}>
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                <span style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: d.textMuted, textTransform: "uppercase", letterSpacing: "0.08em" }}>
                  {item.eyebrow}
                </span>
                <div style={{ width: 34, height: 34, borderRadius: 8, background: `${item.color}14`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <item.icon size={17} color={item.color} />
                </div>
              </div>
              <h2 style={{ fontFamily: PJS, fontWeight: 700, fontSize: 17, color: d.text, margin: "0 0 6px", letterSpacing: "-0.01em" }}>
                {item.title}
              </h2>
              <p style={{ fontFamily: MRP, fontSize: 13, color: d.textSub, margin: 0, lineHeight: 1.55 }}>
                {item.desc}
              </p>
            </div>
            <button
              onClick={() => router.push(item.path)}
              style={{
                alignSelf: "flex-start", display: "inline-flex", alignItems: "center", gap: 6,
                background: "transparent", border: "none", padding: 0, cursor: "pointer",
                fontFamily: PJS, fontWeight: 700, fontSize: 13, color: item.color,
              }}
            >
              {item.buttonText} <ArrowRight size={14} />
            </button>
          </Card>
        ))}
      </div>

      {/* Live Telemetry Row */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 14, marginBottom: 20 }}>
        {/* Outbreak Radar */}
        <Card>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
              <Radar size={15} color="#b91c1c" />
              <SectionLabel>Community Outbreak Radar</SectionLabel>
            </div>
            {nearestAlert && (
              <span style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: "#b91c1c", background: "rgba(185,28,28,0.1)", padding: "2px 8px", borderRadius: 6 }}>
                {nearestAlert.distanceKm} km away
              </span>
            )}
          </div>

          {nearestAlert ? (
            <>
              <p style={{ fontFamily: PJS, fontWeight: 700, fontSize: 15.5, color: d.text, margin: "0 0 4px" }}>
                {nearestAlert.crop}: {nearestAlert.disease}
              </p>
              <p style={{ fontFamily: MRP, fontSize: 12, color: d.textMuted, margin: "0 0 10px" }}>
                {nearestAlert.location} · {nearestAlert.reportedTime || "Live"}
              </p>
              <p style={{ fontFamily: MRP, fontSize: 13, color: d.textSub, margin: "0 0 14px", lineHeight: 1.5 }}>
                <strong>Recommended action:</strong> {nearestAlert.advice}
              </p>
            </>
          ) : (
            <p style={{ fontFamily: MRP, fontSize: 13, color: d.textMuted, margin: "0 0 14px" }}>
              {loading ? "Checking nearby outbreak radar…" : "No active outbreaks reported within 35 km."}
            </p>
          )}

          <button
            onClick={() => router.push("/app/notifications")}
            style={{ width: "100%", padding: "9px 12px", borderRadius: 8, background: d.bgAlt, border: `1px solid ${d.border}`, color: d.text, fontFamily: PJS, fontWeight: 600, fontSize: 12.5, cursor: "pointer" }}
          >
            View All Nearby Alerts
          </button>
        </Card>

        {/* Recent Leaf Scan */}
        <Card>
          <SectionLabel>Recent Leaf Diagnosis</SectionLabel>
          {lastScan ? (
            <div style={{ display: "flex", gap: 14, alignItems: "flex-start", marginBottom: 14 }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`https://images.unsplash.com/${lastScan.img || "photo-1416879595882-3373a0480b5b"}?w=80&h=80&fit=crop&auto=format`} alt="" style={{ width: 56, height: 56, borderRadius: 9, objectFit: "cover", flexShrink: 0, border: `1px solid ${d.border}` }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8, marginBottom: 4 }}>
                  <p style={{ fontFamily: PJS, fontWeight: 700, fontSize: 15, color: d.text, margin: 0 }}>{lastScan.disease}</p>
                  <StatusBadge status={lastScan.status} />
                </div>
                <p style={{ fontFamily: MRP, fontSize: 12, color: d.textSub, margin: "0 0 8px" }}>
                  Crop: <strong>{lastScan.crop}</strong> · {lastScan.date}
                </p>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <div style={{ flex: 1, height: 5, borderRadius: 999, background: d.bgMuted, overflow: "hidden" }}>
                    <div style={{ width: `${lastScan.confidence}%`, height: "100%", borderRadius: 999, background: lastScan.confidence >= 90 ? "#15803d" : "#c2410c" }} />
                  </div>
                  <span style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11.5, color: d.textMuted }}>{lastScan.confidence}%</span>
                </div>
              </div>
            </div>
          ) : (
            <p style={{ fontFamily: MRP, fontSize: 13, color: d.textMuted, margin: "0 0 14px" }}>
              {loading ? "Loading your scan history…" : "No scans saved yet. Scan a crop leaf to start your farm health record."}
            </p>
          )}
          <button
            onClick={() => router.push("/app/scanner")}
            style={{ width: "100%", padding: "9px 12px", borderRadius: 8, background: d.bgAlt, border: `1px solid ${d.border}`, color: d.text, fontFamily: PJS, fontWeight: 600, fontSize: 12.5, cursor: "pointer" }}
          >
            {lastScan ? "Open Treatment Plan" : "Scan Your First Leaf"}
          </button>
        </Card>

        {/* Mandi Leader */}
        <Card>
          <SectionLabel>Mandi-Pro Price Leader</SectionLabel>
          {bestMarket ? (
            <>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 10 }}>
                <div>
                  <p style={{ fontFamily: PJS, fontWeight: 700, fontSize: 16, color: d.text, margin: 0 }}>{bestMarket.name.split(",")[0]}</p>
                  <p style={{ fontFamily: MRP, fontSize: 12, color: d.textMuted, margin: 0 }}>{bestMarket.km} km away · {bestMarket.demand}</p>
                </div>
                <div style={{ textAlign: "right" }}>
                  <p style={{ fontFamily: PJS, fontWeight: 800, fontSize: 18, color: d.text, margin: 0 }}>₹{bestMarket.price}/qtl</p>
                  <p style={{ fontFamily: MRP, fontSize: 11.5, color: bestMarket.delta >= 0 ? "#15803d" : "#b91c1c", fontWeight: 700, margin: 0 }}>
                    {bestMarket.delta >= 0 ? `+${bestMarket.delta}` : bestMarket.delta} vs base
                  </p>
                </div>
              </div>
              <div style={{ padding: "9px 12px", borderRadius: 8, background: d.bgAlt, border: `1px solid ${d.border}`, display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                <span style={{ fontFamily: MRP, fontSize: 12, color: d.textSub }}>Est. net on 500 kg:</span>
                <span style={{ fontFamily: PJS, fontWeight: 800, fontSize: 13.5, color: primaryBtn }}>₹{Number(bestMarket.netRevenue || 0).toLocaleString("en-IN")}</span>
              </div>
            </>
          ) : (
            <p style={{ fontFamily: MRP, fontSize: 13, color: d.textMuted, margin: "0 0 14px" }}>
              Loading live APMC market rates…
            </p>
          )}
          <button
            onClick={() => router.push("/app/markets")}
            style={{ width: "100%", padding: "9px 12px", borderRadius: 8, background: d.bgAlt, border: `1px solid ${d.border}`, color: d.text, fontFamily: PJS, fontWeight: 600, fontSize: 12.5, cursor: "pointer" }}
          >
            Compare All Mandis
          </button>
        </Card>
      </div>

      {/* Crop Health Trend & Season Value */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 14, marginBottom: 20 }}>
        <Card>
          <SectionLabel>Crop Health Trend</SectionLabel>
          {healthChartData.length > 0 ? (
            <div style={{ width: "100%", height: 165 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={healthChartData} margin={{ top: 4, right: 8, bottom: 0, left: -24 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={d.border} />
                  <XAxis dataKey="date" tick={{ fontFamily: MRP, fontSize: 10.5, fill: d.textMuted }} tickLine={false} axisLine={false} />
                  <YAxis tick={{ fontFamily: MRP, fontSize: 10.5, fill: d.textMuted }} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 8, fontFamily: MRP, fontSize: 12 }} />
                  <Line type="monotone" dataKey="healthy" stroke="#15803d" strokeWidth={2} dot={false} name="Healthy" />
                  <Line type="monotone" dataKey="diseased" stroke="#c2410c" strokeWidth={2} dot={false} name="Diseased" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div style={{ height: 165, display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center" }}>
              <p style={{ fontFamily: MRP, fontSize: 13, color: d.textMuted, margin: 0 }}>
                Your crop health chart populates automatically after you save leaf scans.
              </p>
            </div>
          )}
        </Card>

        <Card style={{ display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <SectionLabel>Season Impact Summary</SectionLabel>
              <span style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11.5, color: primaryBtn }}>
                {totalScans} Saved Scan{totalScans === 1 ? "" : "s"}
              </span>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 14 }}>
              <div style={{ padding: "12px", borderRadius: 9, background: d.bgAlt, border: `1px solid ${d.border}` }}>
                <p style={{ fontFamily: MRP, fontSize: 11.5, color: d.textMuted, margin: 0 }}>Est. Yield Saved</p>
                <p style={{ fontFamily: PJS, fontWeight: 800, fontSize: 19, color: d.text, margin: "4px 0 0" }}>{estimatedYieldSavedKg} kg</p>
              </div>
              <div style={{ padding: "12px", borderRadius: 9, background: d.bgAlt, border: `1px solid ${d.border}` }}>
                <p style={{ fontFamily: MRP, fontSize: 11.5, color: d.textMuted, margin: 0 }}>Est. Value Protected</p>
                <p style={{ fontFamily: PJS, fontWeight: 800, fontSize: 19, color: primaryBtn, margin: "4px 0 0" }}>+₹{estimatedProfitBoost.toLocaleString("en-IN")}</p>
              </div>
            </div>
          </div>

          <button
            onClick={() => router.push("/app/history")}
            style={{ width: "100%", padding: "9px 12px", borderRadius: 8, background: d.bgAlt, border: `1px solid ${d.border}`, color: d.text, fontFamily: PJS, fontWeight: 600, fontSize: 12.5, cursor: "pointer" }}
          >
            Open Full Season Report
          </button>
        </Card>
      </div>

      {/* Specialized Farm Tools */}
      <div>
        <SectionLabel>Specialized Farm Modules</SectionLabel>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 10 }}>
          {workspaceTools.map((tool) => (
            <button
              key={tool.path}
              onClick={() => router.push(tool.path)}
              style={{
                padding: "13px 14px", borderRadius: 10, background: d.card, border: `1px solid ${d.border}`,
                cursor: "pointer", textAlign: "left", display: "flex", alignItems: "center", gap: 12,
                transition: "border-color 0.15s",
              }}
              onMouseEnter={e => (e.currentTarget.style.borderColor = tool.col)}
              onMouseLeave={e => (e.currentTarget.style.borderColor = d.border)}
            >
              <div style={{ width: 34, height: 34, borderRadius: 8, background: `${tool.col}14`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                <tool.icon size={16} color={tool.col} />
              </div>
              <div style={{ minWidth: 0 }}>
                <p style={{ fontFamily: PJS, fontWeight: 700, fontSize: 13, color: d.text, margin: "0 0 1px" }}>{tool.title}</p>
                <p style={{ fontFamily: MRP, fontSize: 11.5, color: d.textMuted, margin: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{tool.desc}</p>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
