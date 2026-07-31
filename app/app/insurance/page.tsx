"use client";

import { useState, useEffect } from "react";
import { 
  ShieldAlert, Camera, CheckCircle, Download, FileText
} from "lucide-react";
import { useAuth, useTheme } from "@/lib/context";
import { db } from "@/lib/db";
import { resolveUserCoords } from "@/lib/geo";
import { calculatePmfbyEstimate, type PmfbyStage, type IndemnityLevel } from "@/lib/agri-calculations";
import { PJS, MRP, shadow } from "@/lib/ds";
import { downloadPdfDocument } from "@/lib/pdf-builder";

export default function CropInsuranceLossPage() {
  const { d, isDark } = useTheme();
  const { user } = useAuth();

  const [perilType, setPerilType] = useState("Hailstorm Damage (Lodging & Shatter)");
  const [crop, setCrop] = useState("Tomato (Horticulture)");
  const [affectedAcres, setAffectedAcres] = useState(2.0);
  const [sumInsuredPerAcre, setSumInsuredPerAcre] = useState(45000);
  const [damageEstimatedPercent, setDamageEstimatedPercent] = useState(70);
  const [stage, setStage] = useState<PmfbyStage>("standing_crop");
  const [indemnityLevel, setIndemnityLevel] = useState<IndemnityLevel>(80);
  const [uploadedImage, setUploadedImage] = useState<string | null>(null);
  const [claimGenerated, setClaimGenerated] = useState<string | null>(null);
  const [coords, setCoords] = useState<{ lat: number; lon: number } | null>(null);
  const [liveWeatherStamp, setLiveWeatherStamp] = useState<string>("Fetching live satellite precipitation...");

  useEffect(() => {
    const fallback = resolveUserCoords(user?.district, user?.state);
    const fallbackLat = fallback.lat;
    const fallbackLon = fallback.lon;

    const loadWeather = async (lat: number, lon: number) => {
      try {
        const res = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&daily=precipitation_sum&timezone=auto`);
        if (res.ok) {
          const json = await res.json();
          const rainMm = json.daily?.precipitation_sum?.[0] ?? 0;
          setLiveWeatherStamp(`Live Open-Meteo Telemetry: ${rainMm}mm 24h precipitation`);
        }
      } catch {
        setLiveWeatherStamp("Satellite telemetry unavailable offline");
      }
    };

    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        pos => {
          const c = { lat: Number(pos.coords.latitude.toFixed(4)), lon: Number(pos.coords.longitude.toFixed(4)) };
          setCoords(c);
          loadWeather(c.lat, c.lon);
        },
        () => {
          setCoords({ lat: fallbackLat, lon: fallbackLon });
          loadWeather(fallbackLat, fallbackLon);
        }
      );
    } else {
      setCoords({ lat: fallbackLat, lon: fallbackLon });
      loadWeather(fallbackLat, fallbackLon);
    }
  }, []);

  const estimate = calculatePmfbyEstimate({
    affectedAcres,
    sumInsuredPerAcre,
    damagePercent: damageEstimatedPercent,
    stage,
    indemnityLevel,
  });
  const estimatedCompensation = estimate.indicativePayoutINR;

  const handleGenerateClaim = async () => {
    const saved = await db.createInsuranceClaim({
      user_id: user?.id || null,
      perilType,
      crop,
      affectedAcres,
      sumInsuredPerAcre,
      damagePercent: damageEstimatedPercent,
      estimatedCompensation,
      lat: coords?.lat,
      lon: coords?.lon,
    });
    setClaimGenerated(saved.id || `PMFBY-${Math.round(estimatedCompensation / 100)}`);
  };

  const handleDownloadDossier = () => {
    downloadPdfDocument(
      {
        title: "AGRI-GUARD - PMFBY CROP LOSS CLAIM DOSSIER",
        subtitle: "Pradhan Mantri Fasal Bima Yojana Assessment Record",
        metadata: {
          "Claim Reference": claimGenerated || "DRAFT",
          Farmer: user?.name || "Registered Farmer",
          Location: `${user?.village ? `${user.village}, ` : ""}${user?.district || "District"}, ${user?.state || "India"}`,
          Coordinates: coords ? `${coords.lat} N, ${coords.lon} E` : "GPS Pending",
          "Weather Telemetry": liveWeatherStamp,
        },
        sections: [
          {
            heading: "Claim Assessment Summary",
            lines: [
              `Peril / Calamity: ${perilType}`,
              `Insured Crop: ${crop}`,
              `Damaged Area: ${affectedAcres} Acres`,
              `Sum Insured per Acre: INR ${sumInsuredPerAcre.toLocaleString("en-IN")}`,
              `Estimated Crop Loss: ${damageEstimatedPercent}% (Effective under stage cap: ${estimate.effectiveLossPercent}%)`,
              `Loss Stage: ${stage.replace(/_/g, " ")} | Indemnity Level: ${indemnityLevel}%`,
              `Indicative Compensation: INR ${estimatedCompensation.toLocaleString("en-IN")}`,
              `Uncertainty Range (±20%): INR ${estimate.uncertaintyRangeINR[0].toLocaleString("en-IN")} – INR ${estimate.uncertaintyRangeINR[1].toLocaleString("en-IN")}`,
            ],
          },
          {
            heading: "Methodology & Disclaimer",
            lines: [
              estimate.methodology,
              estimate.disclaimer,
            ],
          },
          {
            heading: "Field Evidence & Verification",
            lines: [
              `Geo-tagged Field Photo Attached: ${uploadedImage ? "Yes" : "Pending upload"}`,
              "Generated via AgriGuard PMFBY Loss Estimator.",
            ],
          },
        ],
      },
      `PMFBY-Claim-Dossier-${crop.split(" ")[0].toLowerCase()}.pdf`
    );
  };

  return (
    <div>
      {/* Header Banner */}
      <div style={{ marginBottom: 24 }}>
        <div style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "4px 12px", borderRadius: 999, background: "rgba(186,26,26,0.1)", border: "1px solid rgba(186,26,26,0.25)", marginBottom: 8 }}>
          <ShieldAlert size={13} color="#ba1a1a" />
          <span style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: "#ba1a1a", textTransform: "uppercase", letterSpacing: "0.08em" }}>
            Breakthrough: Instant PMFBY Crop Loss Claim Estimator
          </span>
        </div>
        <h1 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 26, color: d.text, margin: "0 0 6px" }}>
          🛡️ AI Crop Crisis & Hailstorm Loss Assessment (PMFBY)
        </h1>
        <p style={{ fontFamily: MRP, fontSize: 14, color: d.textMuted, margin: 0 }}>
          Fast-track your Pradhan Mantri Fasal Bima Yojana insurance claim. Geo-tag field damage photos, calculate loss compensation, and generate a standardized claim dossier in seconds.
        </p>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 16 }}>
        
        {/* Left Column: Loss Incident Input */}
        <div style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 16, padding: 20, boxShadow: shadow(isDark, 1) }}>
          <h3 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 16, color: d.text, margin: "0 0 14px" }}>
            Crisis Event Details
          </h3>

          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div>
              <label style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: d.textMuted }}>Calamity / Peril Type</label>
              <select value={perilType} onChange={e => setPerilType(e.target.value)} style={{ width: "100%", padding: "9px 12px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgMuted, color: d.text, fontFamily: MRP, fontSize: 13, marginTop: 4 }}>
                <option>Hailstorm Damage (Lodging & Shatter)</option>
                <option>Unseasonal Heavy Rainfall / Inundation</option>
                <option>Severe Drought / Dry Spell</option>
                <option>Pest / Epidemic Outbreak</option>
              </select>
            </div>

            <div>
              <label style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: d.textMuted }}>Insured Crop</label>
              <select value={crop} onChange={e => setCrop(e.target.value)} style={{ width: "100%", padding: "9px 12px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgMuted, color: d.text, fontFamily: MRP, fontSize: 13, marginTop: 4 }}>
                <option>Tomato (Horticulture)</option>
                <option>Onion (Kharif/Rabi)</option>
                <option>Wheat (Rabi Foodgrain)</option>
                <option>Cotton (Commercial)</option>
                <option>Grapes (Perennial)</option>
              </select>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <div>
                <label style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: d.textMuted }}>Damaged Area (Acres)</label>
                <input type="number" min={0.5} max={50} step={0.5} value={affectedAcres} onChange={e => setAffectedAcres(+e.target.value)} style={{ width: "100%", padding: "9px 12px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgMuted, color: d.text, fontFamily: MRP, fontSize: 13, marginTop: 4, boxSizing: "border-box" }} />
              </div>
              <div>
                <label style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: d.textMuted }}>Sum Insured/Acre (₹)</label>
                <input type="number" step={5000} value={sumInsuredPerAcre} onChange={e => setSumInsuredPerAcre(+e.target.value)} style={{ width: "100%", padding: "9px 12px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgMuted, color: d.text, fontFamily: MRP, fontSize: 13, marginTop: 4, boxSizing: "border-box" }} />
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <div>
                <label style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: d.textMuted }}>PMFBY Loss Stage</label>
                <select value={stage} onChange={e => setStage(e.target.value as PmfbyStage)} style={{ width: "100%", padding: "9px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgMuted, color: d.text, fontFamily: MRP, fontSize: 12.5, marginTop: 4 }}>
                  <option value="standing_crop">Standing Crop (100% cap)</option>
                  <option value="mid_season_adversity">Mid-Season Adversity (50% cap)</option>
                  <option value="prevented_sowing">Prevented Sowing (25% cap)</option>
                  <option value="post_harvest">Post-Harvest (14d window)</option>
                </select>
              </div>
              <div>
                <label style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: d.textMuted }}>Indemnity Level</label>
                <select value={indemnityLevel} onChange={e => setIndemnityLevel(Number(e.target.value) as IndemnityLevel)} style={{ width: "100%", padding: "9px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgMuted, color: d.text, fontFamily: MRP, fontSize: 12.5, marginTop: 4 }}>
                  <option value={70}>70% (Low Risk)</option>
                  <option value={80}>80% (Moderate Risk)</option>
                  <option value={90}>90% (High Risk)</option>
                </select>
              </div>
            </div>

            <div>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                <label style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: d.textMuted }}>Estimated Damage Percentage</label>
                <span style={{ fontFamily: PJS, fontWeight: 800, fontSize: 14, color: "#ba1a1a" }}>{damageEstimatedPercent}% Crop Loss</span>
              </div>
              <input type="range" min={20} max={100} value={damageEstimatedPercent} onChange={e => setDamageEstimatedPercent(+e.target.value)} style={{ width: "100%", accentColor: "#ba1a1a" }} />
            </div>

            <button 
              onClick={handleGenerateClaim}
              style={{ width: "100%", padding: "12px", borderRadius: 8, background: "#ba1a1a", color: "#fff", border: "none", fontFamily: PJS, fontWeight: 700, fontSize: 13, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}
            >
              <FileText size={15} />Generate PMFBY Claim Dossier →
            </button>
          </div>
        </div>

        {/* Right Column: Compensation & Claim Dossier Preview */}
        <div style={{ background: "linear-gradient(135deg, rgba(186,26,26,0.1) 0%, rgba(196,80,26,0.04) 100%)", border: "1.5px solid rgba(186,26,26,0.25)", borderRadius: 16, padding: 22, boxShadow: shadow(isDark, 1), display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
          <div>
            <span style={{ fontFamily: MRP, fontWeight: 800, fontSize: 11, color: "#ba1a1a", background: "rgba(186,26,26,0.15)", padding: "3px 10px", borderRadius: 4, textTransform: "uppercase" }}>
              Instant Loss Compensation Assessment
            </span>

            <h2 style={{ fontFamily: PJS, fontWeight: 900, fontSize: 26, color: "#ba1a1a", margin: "10px 0 2px" }}>
              ₹{estimatedCompensation.toLocaleString("en-IN")}
            </h2>
            <p style={{ fontFamily: MRP, fontSize: 13, color: d.textSub, margin: "0 0 8px" }}>
              Indicative payout on <strong>{affectedAcres} acres of {crop}</strong> (effective loss: {estimate.effectiveLossPercent}%, indemnity: {indemnityLevel}%)
            </p>
            <p style={{ fontFamily: MRP, fontSize: 11.5, color: d.textMuted, margin: "0 0 14px" }}>
              Range (±20% CCE variance): <strong>₹{estimate.uncertaintyRangeINR[0].toLocaleString("en-IN")} – ₹{estimate.uncertaintyRangeINR[1].toLocaleString("en-IN")}</strong>
            </p>
            {estimate.warnings.length > 0 && (
              <div style={{ padding: "8px 12px", borderRadius: 8, background: "rgba(194,65,12,0.08)", border: "1px solid rgba(194,65,12,0.28)", marginBottom: 12 }}>
                {estimate.warnings.map(w => (
                  <p key={w} style={{ fontFamily: MRP, fontSize: 11.5, color: "#c2410c", margin: 0 }}>{w}</p>
                ))}
              </div>
            )}
            <p style={{ fontFamily: MRP, fontSize: 11, color: d.textMuted, margin: "0 0 12px", lineHeight: 1.45 }}>
              {estimate.disclaimer}
            </p>

            <div style={{ padding: "14px 16px", borderRadius: 12, background: d.card, border: `1px solid ${d.border}`, marginBottom: 16 }}>
              <p style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: d.textMuted, textTransform: "uppercase", margin: "0 0 6px" }}>Geo-Tagged Telemetry Evidence</p>
              {uploadedImage && (
                <div style={{ marginBottom: 10, borderRadius: 10, overflow: "hidden", border: `1px solid ${d.border}`, height: 120 }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={uploadedImage} alt="Field damage evidence" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                </div>
              )}
              <p style={{ fontFamily: MRP, fontSize: 12, color: d.textSub, margin: "0 0 3px" }}>
                📍 Coordinates: <strong>{coords ? `${coords.lat}° N, ${coords.lon}° E` : "Detecting GPS..."} ({user?.district || "Live Plot"})</strong>
              </p>
              <p style={{ fontFamily: MRP, fontSize: 12, color: d.textSub, margin: "0 0 3px" }}>
                🌦️ <strong>{liveWeatherStamp}</strong>
              </p>
              <p style={{ fontFamily: MRP, fontSize: 12, color: "#456348", margin: 0, fontWeight: 700 }}>
                ✓ Pre-filled for PMFBY Portal / Agriculture Insurance Company (AIC)
              </p>
            </div>

            {claimGenerated && (
              <div style={{ padding: "12px 14px", borderRadius: 10, background: "rgba(69,99,72,0.12)", border: "1px solid rgba(69,99,72,0.3)", marginBottom: 14, display: "flex", alignItems: "center", gap: 8 }}>
                <CheckCircle size={16} color="#456348" />
                <p style={{ fontFamily: MRP, fontWeight: 700, fontSize: 12, color: "#456348", margin: 0 }}>
                  Dossier Saved for {user?.name || "Farmer"} — Ref #{claimGenerated}
                </p>
              </div>
            )}
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <label style={{ width: "100%", padding: "9px 12px", borderRadius: 8, border: `1px dashed ${d.border}`, background: d.card, color: d.textSub, fontFamily: MRP, fontWeight: 600, fontSize: 12, cursor: "pointer", textAlign: "center", boxSizing: "border-box" }}>
              <Camera size={14} style={{ display: "inline", marginRight: 6, verticalAlign: "middle" }} />
              Upload Geo-Tagged Field Photo
              <input
                type="file"
                accept="image/*"
                style={{ display: "none" }}
                onChange={e => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onloadend = () => setUploadedImage(reader.result as string);
                  reader.readAsDataURL(file);
                }}
              />
            </label>
            <button 
              onClick={handleDownloadDossier}
              style={{ width: "100%", padding: "12px", borderRadius: 8, background: "#456348", color: "#fff", border: "none", fontFamily: PJS, fontWeight: 700, fontSize: 13, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}
            >
              <Download size={15} />Download Official Claim Dossier
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
