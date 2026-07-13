"use client";

import { useState, useEffect } from "react";
import type { ElementType } from "react";
import { Camera, Mic, CheckCircle, Clock, ExternalLink, Award, TrendingUp, Sprout, FlaskConical, Download, Plus } from "lucide-react";
import { useAuth, useTheme } from "@/lib/context";
import { db, type FarmRecord } from "@/lib/db";
import { PJS, MRP, shadow } from "@/lib/ds";
import { downloadPdfDocument } from "@/lib/pdf-builder";

type Tab = "scans" | "voice" | "records" | "season";

const STATUS_STYLE: Record<string, [string, string]> = {
  treated:    ["#456348", "rgba(69,99,72,0.12)"],
  consulting: ["#c4501a", "rgba(196,80,26,0.12)"],
  healthy:    ["#436464", "rgba(67,100,100,0.12)"],
};

export default function HistoryAndSeasonReport() {
  const { d, isDark } = useTheme();
  const { user } = useAuth();
  const [tab, setTab] = useState<Tab>("scans");
  const [expanded, setExpanded] = useState<string | null>(null);

  const [scans, setScans] = useState<any[]>([]);
  const [voiceLogs, setVoiceLogs] = useState<any[]>([]);
  const [farmRecords, setFarmRecords] = useState<FarmRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [newRecType, setNewRecType] = useState<FarmRecord["type"]>("Fertilizer");
  const [newRecNote, setNewRecNote] = useState("");
  const [plotFilter, setPlotFilter] = useState("");

  useEffect(() => {
    let active = true;
    async function loadData() {
      try {
        const [fetchedScans, fetchedVoice, fetchedRecords] = await Promise.all([
          db.getScans(user?.id),
          db.getVoiceLogs(user?.id),
          db.getFarmRecords(user?.id),
        ]);
        if (active) {
          setScans(fetchedScans);
          setVoiceLogs(fetchedVoice);
          setFarmRecords(fetchedRecords);
        }
      } catch (err) {
        console.error("Failed to load history lists", err);
      } finally {
        if (active) setLoading(false);
      }
    }
    loadData();
    return () => { active = false; };
  }, [user?.id]);

  const handleAddRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRecNote.trim()) return;
    const created = await db.createFarmRecord({
      user_id: user?.id || null,
      type: newRecType,
      note: newRecNote.trim(),
    });
    setFarmRecords(prev => [created, ...prev]);
    setNewRecNote("");
  };

  // Dynamic Season Analytics computed solely from this user's data
  const totalScans = scans.length;
  const healthyScans = scans.filter(s => s.disease === "Healthy" || s.status === "healthy").length;
  const healthyPercent = totalScans > 0 ? Math.round((healthyScans / totalScans) * 100) : 0;
  const diseasesStopped = scans.filter(s => s.disease !== "Healthy" && s.status !== "healthy").length;
  const estimatedYieldSavedKg = diseasesStopped * 240;
  const netGainINR = diseasesStopped * 7200 + farmRecords.filter(r => r.type === "Harvest").length * 5000;
  const organicRecords = farmRecords.filter(r => r.note.toLowerCase().includes("organic") || r.note.toLowerCase().includes("neem") || r.note.toLowerCase().includes("jeevamrutha") || r.note.toLowerCase().includes("drip")).length;
  const organicPercent = farmRecords.length > 0 ? Math.round((organicRecords / farmRecords.length) * 100) : 0;
  const chemicalPercent = farmRecords.length > 0 ? 100 - organicPercent : 0;

  const tabs: { id: Tab; label: string; icon: ElementType }[] = [
    { id: "scans",   label: `Scan History (${scans.length})`,   icon: Camera },
    { id: "season",  label: "Season Report",  icon: Award },
    { id: "voice",   label: `Voice Queries (${voiceLogs.length})`,  icon: Mic },
    { id: "records", label: `Farm Records (${farmRecords.length})`,   icon: CheckCircle },
  ];

  return (
    <div>
      {/* Flow Header */}
      <div style={{ marginBottom: 20 }}>
        <div style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "4px 12px", borderRadius: 999, background: "rgba(69,99,72,0.08)", border: "1px solid rgba(69,99,72,0.2)", marginBottom: 8 }}>
          <span style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: "#456348", textTransform: "uppercase", letterSpacing: "0.08em" }}>
            Flow: Save to History → Personal Season Report
          </span>
        </div>
        <h1 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 24, color: d.text, margin: "0 0 4px" }}>
          Farm History & Season Report
        </h1>
        <p style={{ fontFamily: MRP, fontSize: 14, color: d.textMuted, margin: 0 }}>
          Your personal leaf diagnoses, AI voice consultations, and seasonal performance computed from your own farm records.
        </p>
      </div>

      {/* Tabs */}
      <div style={{ display: "flex", gap: 6, marginBottom: 20, background: d.bgMuted, borderRadius: 12, padding: 4, overflowX: "auto" }}>
        {tabs.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)} style={{ flex: 1, minWidth: 120, padding: "9px 12px", borderRadius: 9, border: "none", background: tab === t.id ? d.card : "transparent", color: tab === t.id ? (t.id === "season" ? "#c4501a" : d.text) : d.textMuted, fontFamily: PJS, fontWeight: 700, fontSize: 13, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 6, boxShadow: tab === t.id ? shadow(isDark, 1) : "none", transition: "all 0.2s" }}>
            <t.icon size={15} color={tab === t.id && t.id === "season" ? "#c4501a" : undefined} />
            {t.label}
          </button>
        ))}
      </div>

      {/* ── SEASON REPORT ── */}
      {tab === "season" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{
            background: "linear-gradient(135deg, rgba(196,80,26,0.12) 0%, rgba(69,99,72,0.1) 100%)",
            border: "1.5px solid rgba(196,80,26,0.25)",
            borderRadius: 16,
            padding: 22,
            boxShadow: shadow(isDark, 1)
          }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 12, marginBottom: 16 }}>
              <div>
                <span style={{ fontFamily: MRP, fontWeight: 800, fontSize: 11, color: "#c4501a", background: "rgba(196,80,26,0.15)", padding: "2px 8px", borderRadius: 4, textTransform: "uppercase" }}>
                  Live Account Analytics
                </span>
                <h2 style={{ fontFamily: PJS, fontWeight: 900, fontSize: 22, color: d.text, margin: "6px 0 2px" }}>
                  {new Date().getFullYear()} · Personal Farm Performance
                </h2>
                <p style={{ fontFamily: MRP, fontSize: 13, color: d.textSub, margin: 0 }}>
                  Farmer: <strong>{user?.name || "Registered Farmer"}</strong>
                  {user?.district ? ` · ${user?.village ? `${user.village}, ` : ""}${user.district}` : ""}
                </p>
              </div>

              <button
                onClick={() =>
                  downloadPdfDocument(
                    {
                      title: "AGRI-GUARD - SEASON FARM REPORT",
                      subtitle: `${new Date().getFullYear()} Personal Farm Health & Yield Ledger`,
                      metadata: {
                        Farmer: user?.name || "Registered Farmer",
                        Location: user?.district ? `${user?.village ? `${user.village}, ` : ""}${user.district}` : "India",
                        "Total Leaf Scans": String(totalScans),
                        "Healthy Scan Rate": `${healthyPercent}%`,
                      },
                      sections: [
                        {
                          heading: "Season Impact Metrics",
                          lines: [
                            `Estimated Value Protected: INR ${netGainINR.toLocaleString("en-IN")}`,
                            `Estimated Yield Saved: ${estimatedYieldSavedKg} kg`,
                            `Issues Detected & Actioned: ${diseasesStopped}`,
                            `Organic vs Chemical Input Split: ${organicPercent}% Organic / ${chemicalPercent}% Chemical`,
                          ],
                        },
                        {
                          heading: "Recent Leaf Diagnoses",
                          lines:
                            scans.length > 0
                              ? scans.slice(0, 12).map((s: any) => `${s.date || ""} | ${s.crop} - ${s.disease} (${s.confidence}% conf, ${s.status})`)
                              : ["No leaf scans recorded yet."],
                        },
                        {
                          heading: "Farm Operations Log",
                          lines:
                            farmRecords.length > 0
                              ? farmRecords.slice(0, 12).map(r => `${r.date || ""} | [${r.type}] ${r.note}`)
                              : ["No farm records logged yet."],
                        },
                      ],
                    },
                    "AgriGuard-Season-Report.pdf"
                  )
                }
                style={{ padding: "8px 16px", borderRadius: 8, background: "#c4501a", color: "#fff", border: "none", fontFamily: PJS, fontWeight: 700, fontSize: 12, cursor: "pointer", display: "flex", alignItems: "center", gap: 6 }}
              >
                <Download size={14} />Export Report PDF
              </button>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 12 }}>
              {[
                { label: "Est. Value Protected", val: `₹${netGainINR.toLocaleString("en-IN")}`, desc: "From saved diagnoses & harvests", col: "#456348" },
                { label: "Est. Crop Saved", val: `${estimatedYieldSavedKg} kg`, desc: "Yield loss prevented", col: "#c4501a" },
                { label: "Healthy Scans", val: `${healthyPercent}%`, desc: `${totalScans} Total leaf scans`, col: "#436464" },
                { label: "Issues Detected", val: `${diseasesStopped}`, desc: "Flagged for treatment", col: "#8b5e3c" },
              ].map((kpi, idx) => (
                <div key={idx} style={{ padding: "12px 14px", borderRadius: 12, background: d.card, border: `1px solid ${d.border}` }}>
                  <p style={{ fontFamily: MRP, fontSize: 11, color: d.textMuted, margin: "0 0 2px" }}>{kpi.label}</p>
                  <p style={{ fontFamily: PJS, fontWeight: 900, fontSize: 20, color: kpi.col, margin: "0 0 2px" }}>{kpi.val}</p>
                  <p style={{ fontFamily: MRP, fontSize: 10, color: d.textMuted, margin: 0 }}>{kpi.desc}</p>
                </div>
              ))}
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 16 }}>
            <div style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 14, padding: 20, boxShadow: shadow(isDark, 1) }}>
              <p style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: d.textMuted, textTransform: "uppercase", letterSpacing: "0.1em", margin: "0 0 14px" }}>
                Logged Practice Distribution
              </p>
              <div style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 16 }}>
                <div style={{ flex: 1 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                    <span style={{ fontFamily: PJS, fontWeight: 700, fontSize: 13, color: "#456348", display: "flex", alignItems: "center", gap: 4 }}>
                      <Sprout size={14} />Bio / Drip
                    </span>
                    <span style={{ fontFamily: PJS, fontWeight: 800, fontSize: 13, color: "#456348" }}>{organicPercent}%</span>
                  </div>
                  <div style={{ height: 8, borderRadius: 999, background: d.bgMuted, overflow: "hidden" }}>
                    <div style={{ width: `${organicPercent}%`, height: "100%", background: "#456348", borderRadius: 999 }} />
                  </div>
                </div>

                <div style={{ flex: 1 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                    <span style={{ fontFamily: PJS, fontWeight: 700, fontSize: 13, color: "#c4501a", display: "flex", alignItems: "center", gap: 4 }}>
                      <FlaskConical size={14} />Other Inputs
                    </span>
                    <span style={{ fontFamily: PJS, fontWeight: 800, fontSize: 13, color: "#c4501a" }}>{chemicalPercent}%</span>
                  </div>
                  <div style={{ height: 8, borderRadius: 999, background: d.bgMuted, overflow: "hidden" }}>
                    <div style={{ width: `${chemicalPercent}%`, height: "100%", background: "#c4501a", borderRadius: 999 }} />
                  </div>
                </div>
              </div>
              <p style={{ fontFamily: MRP, fontSize: 12, color: d.textMuted, margin: 0 }}>
                Calculated dynamically from your {farmRecords.length} logged farm activities.
              </p>
            </div>

            <div style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 14, padding: 20, boxShadow: shadow(isDark, 1) }}>
              <p style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: d.textMuted, textTransform: "uppercase", letterSpacing: "0.1em", margin: "0 0 14px" }}>
                Recent Activity Timeline
              </p>
              {farmRecords.length === 0 && scans.length === 0 ? (
                <p style={{ fontFamily: MRP, fontSize: 13, color: d.textMuted, margin: 0 }}>
                  Save scans or log farm records to build your personal season timeline.
                </p>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  {farmRecords.slice(0, 4).map((r, i) => (
                    <div key={r.id || i} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <div style={{ width: 28, height: 28, borderRadius: "50%", background: r.type === "Harvest" ? "rgba(196,80,26,0.15)" : "rgba(69,99,72,0.15)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                        {r.type === "Harvest" ? <TrendingUp size={14} color="#c4501a" /> : <CheckCircle size={14} color="#456348" />}
                      </div>
                      <div style={{ flex: 1 }}>
                        <p style={{ fontFamily: PJS, fontWeight: 700, fontSize: 13, color: d.text, margin: 0 }}>{r.type}: {r.note}</p>
                        <p style={{ fontFamily: MRP, fontSize: 11, color: d.textMuted, margin: 0 }}>{r.date}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Scans Tab */}
      {tab === "scans" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {scans.length > 0 && (
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <input
                value={plotFilter}
                onChange={e => setPlotFilter(e.target.value)}
                placeholder="Filter by plot tag or crop (e.g. Plot A, Tomato)…"
                style={{ flex: 1, padding: "9px 12px", borderRadius: 9, border: `1px solid ${d.border}`, background: d.card, color: d.text, fontFamily: MRP, fontSize: 13, outline: "none" }}
              />
            </div>
          )}
          {loading && <p style={{ fontFamily: MRP, fontSize: 13, color: d.textMuted }}>Loading scan history…</p>}
          {!loading && scans.length === 0 && (
            <div style={{ padding: 28, textAlign: "center", borderRadius: 14, background: d.card, border: `1px solid ${d.border}` }}>
              <p style={{ fontFamily: MRP, fontSize: 13, color: d.textMuted, margin: 0 }}>
                No scans saved for your account yet. Use Digital Doctor to scan a leaf and save it here.
              </p>
            </div>
          )}
          {scans
            .filter(s => {
              if (!plotFilter.trim()) return true;
              const q = plotFilter.toLowerCase();
              return `${s.crop || ""} ${s.disease || ""} ${s.treatment_summary || ""}`.toLowerCase().includes(q);
            })
            .map(scan => {
            const [col, bg] = STATUS_STYLE[scan.status] ?? ["#8b7168", "rgba(139,113,104,0.1)"];
            const isExp = expanded === scan.id;
            const imgId = scan.img?.startsWith("http")
              ? scan.img
              : `https://images.unsplash.com/${scan.img?.startsWith("photo-") ? scan.img : `photo-${scan.img || "1416879595882-3373a0480b5b"}`}?w=64&h=64&fit=crop&auto=format`;
            return (
              <div key={scan.id} style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 14, overflow: "hidden", boxShadow: shadow(isDark, 1) }}>
                <div
                  role="button"
                  tabIndex={0}
                  aria-expanded={isExp}
                  onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setExpanded(isExp ? null : scan.id); } }}
                  style={{ display: "flex", gap: 14, alignItems: "center", padding: "16px 18px", cursor: "pointer" }}
                  onClick={() => setExpanded(isExp ? null : scan.id)}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={imgId} alt={`${scan.crop || "Crop"} — ${scan.disease || "scan"}`} style={{ width: 56, height: 56, borderRadius: 10, objectFit: "cover", flexShrink: 0 }} />
                  <div style={{ flex: 1 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 4 }}>
                      <p style={{ fontFamily: PJS, fontWeight: 700, fontSize: 15, color: d.text, margin: 0 }}>{scan.disease}</p>
                      <span style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: col, background: bg, padding: "3px 10px", borderRadius: 999 }}>{scan.status}</span>
                    </div>
                    <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                      <p style={{ fontFamily: MRP, fontSize: 12, color: d.textMuted, margin: 0 }}>{scan.crop}</p>
                      <div style={{ width: 3, height: 3, borderRadius: "50%", background: d.textMuted }} />
                      <p style={{ fontFamily: MRP, fontSize: 12, color: d.textMuted, margin: 0 }}>{scan.date}</p>
                      <div style={{ width: 3, height: 3, borderRadius: "50%", background: d.textMuted }} />
                      <p style={{ fontFamily: MRP, fontSize: 12, color: scan.confidence >= 90 ? "#456348" : "#c4501a", margin: 0, fontWeight: 700 }}>{scan.confidence}% conf.</p>
                    </div>
                  </div>
                  <ExternalLink size={14} color={d.textMuted} />
                </div>
                {isExp && (
                  <div style={{ padding: "12px 18px 16px", borderTop: `1px solid ${d.border}`, background: isDark ? "rgba(255,248,245,0.02)" : d.bgAlt }}>
                    <p style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: d.textMuted, textTransform: "uppercase", letterSpacing: "0.1em", margin: "0 0 8px" }}>Details</p>
                    <p style={{ fontFamily: MRP, fontSize: 13, color: d.textSub, margin: "0 0 6px" }}>Severity: <strong>{scan.severity}</strong> · AI Confidence: <strong style={{ color: scan.confidence >= 90 ? "#456348" : "#c4501a" }}>{scan.confidence}%</strong></p>
                    <p style={{ fontFamily: MRP, fontSize: 12, color: d.textMuted, margin: 0 }}>
                      {scan.treatment_summary || "Treatment logged · Synced to Season Report"}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Voice Tab */}
      {tab === "voice" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {voiceLogs.length === 0 && (
            <div style={{ padding: 28, textAlign: "center", borderRadius: 14, background: d.card, border: `1px solid ${d.border}` }}>
              <p style={{ fontFamily: MRP, fontSize: 13, color: d.textMuted, margin: 0 }}>
                No Agri-Voice consultations saved for your account yet.
              </p>
            </div>
          )}
          {voiceLogs.map(log => (
            <div key={log.id} style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 14, padding: 18, boxShadow: shadow(isDark, 1) }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <div style={{ width: 32, height: 32, borderRadius: "50%", background: "rgba(67,100,100,0.12)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <Mic size={14} color="#436464" />
                  </div>
                  <div>
                    <p style={{ fontFamily: MRP, fontWeight: 700, fontSize: 13, color: d.text, margin: "0 0 1px" }}>{log.query}</p>
                    <p style={{ fontFamily: MRP, fontSize: 11, color: d.textMuted, margin: 0 }}>{log.date} · {log.lang}</p>
                  </div>
                </div>
              </div>
              <div style={{ padding: "10px 14px", borderRadius: 10, background: isDark ? "rgba(255,248,245,0.04)" : d.bgMuted, border: `1px solid ${d.border}` }}>
                <p style={{ fontFamily: MRP, fontSize: 13, color: d.textSub, margin: 0, lineHeight: 1.55 }}>{log.response}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Farm Records Tab */}
      {tab === "records" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <form onSubmit={handleAddRecord} style={{ display: "flex", gap: 8, flexWrap: "wrap", background: d.card, border: `1px solid ${d.border}`, borderRadius: 14, padding: 14, boxShadow: shadow(isDark, 1) }}>
            <select
              value={newRecType}
              onChange={e => setNewRecType(e.target.value as FarmRecord["type"])}
              style={{ padding: "8px 12px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgMuted, color: d.text, fontFamily: MRP, fontSize: 13 }}
            >
              <option value="Fertilizer">Fertilizer</option>
              <option value="Irrigation">Irrigation</option>
              <option value="Treatment">Treatment</option>
              <option value="Harvest">Harvest</option>
              <option value="Planting">Planting</option>
            </select>
            <input
              type="text"
              value={newRecNote}
              onChange={e => setNewRecNote(e.target.value)}
              placeholder="Log activity (e.g. Applied 19:19:19 NPK 5kg/acre on Tomato)..."
              style={{ flex: 1, minWidth: 220, padding: "8px 12px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgMuted, color: d.text, fontFamily: MRP, fontSize: 13, outline: "none" }}
            />
            <button type="submit" style={{ padding: "8px 16px", borderRadius: 8, background: "#456348", color: "#fff", border: "none", fontFamily: PJS, fontWeight: 700, fontSize: 13, cursor: "pointer", display: "flex", alignItems: "center", gap: 5 }}>
              <Plus size={14} />Add Record
            </button>
          </form>

          {farmRecords.length === 0 && (
            <div style={{ padding: 28, textAlign: "center", borderRadius: 14, background: d.card, border: `1px solid ${d.border}` }}>
              <p style={{ fontFamily: MRP, fontSize: 13, color: d.textMuted, margin: 0 }}>
                No farm records logged yet. Add your fertilizer, irrigation, or harvest logs above.
              </p>
            </div>
          )}

          {farmRecords.map(r => {
            const typeColors: Record<string, string> = { Fertilizer: "#436464", Irrigation: "#456348", Treatment: "#c4501a", Harvest: "#8b5e3c", Planting: "#456348" };
            const col = typeColors[r.type] ?? "#8b7168";
            return (
              <div key={r.id} style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 14, padding: "14px 18px", display: "flex", gap: 14, alignItems: "flex-start", boxShadow: shadow(isDark, 1) }}>
                <div style={{ width: 38, height: 38, borderRadius: 10, background: `${col}14`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <Clock size={16} color={col} />
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                    <span style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: col, background: `${col}12`, padding: "2px 9px", borderRadius: 999 }}>{r.type}</span>
                    <span style={{ fontFamily: MRP, fontSize: 11, color: d.textMuted }}>{r.date}</span>
                  </div>
                  <p style={{ fontFamily: MRP, fontSize: 13, color: d.textSub, margin: 0, lineHeight: 1.5 }}>{r.note}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
