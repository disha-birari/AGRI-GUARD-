"use client";

import { useState, useRef } from "react";
import {
  FileScan,
  FlaskConical,
  Sprout,
  Upload,
  ShieldAlert,
  Clock,
  Sparkles,
  CheckCircle,
  AlertTriangle,
  Download,
} from "lucide-react";
import { useTheme, useAuth } from "@/lib/context";
import { PJS, MRP, shadow } from "@/lib/ds";
import type { PesticideLabelData, SoilHealthCardData } from "@/lib/ocr-engine";
import { extractTextWithTesseract, extractTextFromPdf, type ClientOcrProgress } from "@/lib/client-ocr";
import { computeSha256Hex, computeImageDHash, findDuplicateImage, recordImageHash } from "@/lib/image-hash";
import { downloadPdfDocument } from "@/lib/pdf-builder";
import { recordChemicalSpray } from "@/lib/phi-tracker";

type OCRMode = "pesticide" | "soil_card";

export default function AgriOCRPage() {
  const { d, isDark } = useTheme();
  const { user } = useAuth();
  const fileRef = useRef<HTMLInputElement>(null);

  const [mode, setMode] = useState<OCRMode>("pesticide");
  const [image, setImage] = useState<string | null>(null);
  const [rawText, setRawText] = useState("");
  const [loading, setLoading] = useState(false);
  const [ocrProgress, setOcrProgress] = useState<ClientOcrProgress | null>(null);
  const [duplicateNote, setDuplicateNote] = useState<string | null>(null);
  const [pendingHashes, setPendingHashes] = useState<{ contentHash: string; dHash?: string } | null>(null);
  const [source, setSource] = useState<string | null>(null);
  const [pesticideData, setPesticideData] = useState<PesticideLabelData | null>(null);
  const [soilData, setSoilData] = useState<SoilHealthCardData | null>(null);
  const [error, setError] = useState("");

  const handleFile = async (file: File) => {
    setError("");
    setDuplicateNote(null);

    try {
      const buf = await file.arrayBuffer();
      const contentHash = await computeSha256Hex(buf);

      if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
        const { text, previewImage } = await extractTextFromPdf(file, setOcrProgress);
        if (previewImage) setImage(previewImage);
        const dHash = previewImage ? await computeImageDHash(previewImage) : undefined;
        setPendingHashes({ contentHash, dHash });
        const dup = findDuplicateImage(user?.id, contentHash, dHash);
        if (dup.isDuplicate) {
          setDuplicateNote(`${dup.reason} (${dup.matchedLabel || "previous upload"}).`);
        }

        if (text) {
          setRawText(text);
        } else if (previewImage) {
          const ocrText = await extractTextWithTesseract(previewImage, "eng", setOcrProgress);
          if (ocrText) setRawText(ocrText);
        }
        setOcrProgress(null);
        return;
      }

      const reader = new FileReader();
      reader.onloadend = async () => {
        const dataUrl = reader.result as string;
        setImage(dataUrl);
        const dHash = await computeImageDHash(dataUrl);
        setPendingHashes({ contentHash, dHash });
        const dup = findDuplicateImage(user?.id, contentHash, dHash);
        if (dup.isDuplicate) {
          setDuplicateNote(`${dup.reason} (${dup.matchedLabel || "previous upload"}).`);
        }
        try {
          const extracted = await extractTextWithTesseract(dataUrl, "eng", setOcrProgress);
          if (extracted) setRawText(extracted);
        } catch {
          // Allow Gemini Vision on server to attempt extraction if client WASM fails
        } finally {
          setOcrProgress(null);
        }
      };
      reader.readAsDataURL(file);
    } catch {
      setOcrProgress(null);
      setError("Failed to read file. Please try another image or PDF.");
    }
  };

  const runOCR = async (overrideText?: string) => {
    const textToSend = overrideText !== undefined ? overrideText : rawText;
    if (!image && !textToSend.trim()) {
      setError("Upload a photo or enter/select label or soil card text first.");
      return;
    }

    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/ocr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          image: overrideText ? undefined : image || undefined,
          rawText: textToSend.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "OCR parsing failed");

      setSource(json.source || "local_ocr_engine");
      if (json.extractedText && !rawText) {
        setRawText(json.extractedText);
      }
      if (mode === "pesticide") {
        setPesticideData(json.data);
        setSoilData(null);
        if (json.data?.matchedFromInput && typeof json.data?.preHarvestIntervalDays === "number") {
          recordChemicalSpray(
            user?.id,
            json.data.activeIngredient || json.data.tradeName || "Agrochemical",
            json.data.preHarvestIntervalDays
          );
        }
      } else {
        setSoilData(json.data);
        setPesticideData(null);
      }
      if (pendingHashes) {
        recordImageHash(user?.id, {
          contentHash: pendingHashes.contentHash,
          dHash: pendingHashes.dHash,
          label: mode === "pesticide" ? json.data?.tradeName || "Pesticide Label" : `Soil Card ${json.data?.sampleId || ""}`,
          createdAt: new Date().toISOString(),
        });
      }
    } catch (err: any) {
      setError(err.message || "Failed to parse OCR document.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      {/* Header */}
      <div style={{ marginBottom: 20 }}>
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            padding: "4px 12px",
            borderRadius: 999,
            background: "rgba(124,58,237,0.1)",
            border: "1px solid rgba(124,58,237,0.25)",
            marginBottom: 8,
          }}
        >
          <Sparkles size={12} color="#7c3aed" />
          <span
            style={{
              fontFamily: MRP,
              fontWeight: 700,
              fontSize: 11,
              color: "#7c3aed",
              textTransform: "uppercase",
              letterSpacing: "0.08em",
            }}
          >
            Agri-OCR · Gemini Vision + Local Safety Parser
          </span>
        </div>
        <h1 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 25, color: d.text, margin: "0 0 4px" }}>
          Pesticide Label & Soil Health Card Reader
        </h1>
        <p style={{ fontFamily: MRP, fontSize: 14, color: d.textMuted, margin: 0 }}>
          Scan any agrochemical bottle label for exact dosage & pre-harvest safety days, or parse a Soil Health Card for custom NPK & pH corrections.
        </p>
      </div>

      {/* Mode Switcher */}
      <div
        style={{
          display: "flex",
          gap: 6,
          marginBottom: 20,
          background: d.bgMuted,
          borderRadius: 12,
          padding: 4,
          maxWidth: 460,
        }}
      >
        <button
          onClick={() => {
            setMode("pesticide");
            setPesticideData(null);
            setSoilData(null);
            setError("");
          }}
          style={{
            flex: 1,
            padding: "9px 14px",
            borderRadius: 9,
            border: "none",
            background: mode === "pesticide" ? d.card : "transparent",
            color: mode === "pesticide" ? "#c4501a" : d.textMuted,
            fontFamily: PJS,
            fontWeight: 700,
            fontSize: 13,
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
            boxShadow: mode === "pesticide" ? shadow(isDark, 1) : "none",
          }}
        >
          <FlaskConical size={15} />
          Pesticide Label Reader
        </button>
        <button
          onClick={() => {
            setMode("soil_card");
            setPesticideData(null);
            setSoilData(null);
            setError("");
          }}
          style={{
            flex: 1,
            padding: "9px 14px",
            borderRadius: 9,
            border: "none",
            background: mode === "soil_card" ? d.card : "transparent",
            color: mode === "soil_card" ? "#456348" : d.textMuted,
            fontFamily: PJS,
            fontWeight: 700,
            fontSize: 13,
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
            boxShadow: mode === "soil_card" ? shadow(isDark, 1) : "none",
          }}
        >
          <Sprout size={15} />
          Soil Health Card
        </button>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 20 }}>
        {/* Left: Upload + Text Input */}
        <div
          style={{
            background: d.card,
            border: `1px solid ${d.border}`,
            borderRadius: 16,
            padding: 20,
            boxShadow: shadow(isDark, 1),
            display: "flex",
            flexDirection: "column",
            gap: 14,
          }}
        >
          <div
            onClick={() => fileRef.current?.click()}
            style={{
              border: `2px dashed ${image ? "#456348" : d.border}`,
              borderRadius: 12,
              padding: image ? 0 : 28,
              textAlign: "center",
              cursor: "pointer",
              overflow: "hidden",
              background: d.bgAlt,
            }}
          >
            {image ? (
              <div style={{ position: "relative" }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={image} alt="Uploaded document" style={{ width: "100%", height: 190, objectFit: "cover", display: "block" }} />
                <button
                  type="button"
                  onClick={e => {
                    e.stopPropagation();
                    setImage(null);
                  }}
                  style={{
                    position: "absolute",
                    top: 8,
                    right: 8,
                    padding: "4px 10px",
                    borderRadius: 6,
                    background: "rgba(0,0,0,0.65)",
                    color: "#fff",
                    border: "none",
                    fontSize: 11,
                    cursor: "pointer",
                  }}
                >
                  Remove Photo
                </button>
              </div>
            ) : (
              <div>
                <Upload size={22} color="#7c3aed" style={{ margin: "0 auto 8px" }} />
                <p style={{ fontFamily: PJS, fontWeight: 700, fontSize: 14, color: d.text, margin: "0 0 3px" }}>
                  Upload {mode === "pesticide" ? "Pesticide Bottle Photo" : "Soil Health Card (Photo or PDF)"}
                </p>
                <p style={{ fontFamily: MRP, fontSize: 12, color: d.textMuted, margin: 0 }}>
                  Runs offline Tesseract.js WASM + PDF parser in browser, enriched by Gemini Vision
                </p>
              </div>
            )}
          </div>
          {ocrProgress && (
            <div style={{ padding: "8px 12px", borderRadius: 8, background: d.bgAlt, border: `1px solid ${d.border}` }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11.5, fontFamily: MRP, fontWeight: 600, color: d.textSub, marginBottom: 4 }}>
                <span>{ocrProgress.message}</span>
                <span>{ocrProgress.progress}%</span>
              </div>
              <div style={{ height: 4, borderRadius: 999, background: d.bgMuted, overflow: "hidden" }}>
                <div style={{ width: `${ocrProgress.progress}%`, height: "100%", background: "#166534", transition: "width 0.2s" }} />
              </div>
            </div>
          )}
          {duplicateNote && (
            <div style={{ padding: "8px 12px", borderRadius: 8, background: "rgba(194,65,12,0.08)", border: "1px solid rgba(194,65,12,0.25)" }}>
              <p style={{ fontFamily: MRP, fontSize: 12, color: "#c2410c", margin: 0 }}>
                Duplicate notice: {duplicateNote}
              </p>
            </div>
          )}
          <input
            ref={fileRef}
            type="file"
            accept="image/*,application/pdf"
            style={{ display: "none" }}
            onChange={e => e.target.files?.[0] && handleFile(e.target.files[0])}
          />

          <div>
            <label style={{ fontFamily: MRP, fontWeight: 700, fontSize: 12, color: d.textSub, display: "block", marginBottom: 6 }}>
              Or Paste / Edit OCR Text Directly
            </label>
            <textarea
              rows={3}
              value={rawText}
              onChange={e => setRawText(e.target.value)}
              placeholder={
                mode === "pesticide"
                  ? "e.g. DITHANE M-45 Mancozeb 75% WP Contact Fungicide 500g"
                  : "e.g. Sample MH-44102 pH: 5.9 OC: 0.42% Nitrogen: 92 Phosphorus: 11 Potassium: 98"
              }
              style={{
                width: "100%",
                padding: "10px 12px",
                borderRadius: 10,
                border: `1.5px solid ${d.border}`,
                background: d.bgMuted,
                color: d.text,
                fontFamily: MRP,
                fontSize: 13,
                outline: "none",
                boxSizing: "border-box",
              }}
            />
          </div>

          {error && (
            <div style={{ padding: "10px 12px", borderRadius: 8, background: "rgba(186,26,26,0.08)", border: "1px solid rgba(186,26,26,0.25)" }}>
              <p style={{ fontFamily: MRP, fontSize: 12, color: "#ba1a1a", margin: 0 }}>{error}</p>
            </div>
          )}

          <button
            type="button"
            onClick={() => runOCR()}
            disabled={loading}
            style={{
              width: "100%",
              padding: "12px",
              borderRadius: 10,
              background: loading ? d.border : "#7c3aed",
              color: "#fff",
              border: "none",
              fontFamily: PJS,
              fontWeight: 800,
              fontSize: 14,
              cursor: loading ? "not-allowed" : "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
            }}
          >
            <FileScan size={16} />
            {loading ? "Extracting & Analyzing..." : mode === "pesticide" ? "Parse Pesticide Label" : "Parse Soil Health Card"}
          </button>
        </div>

        {/* Right: Structured Output */}
        <div
          style={{
            background: d.card,
            border: `1px solid ${d.border}`,
            borderRadius: 16,
            padding: 20,
            boxShadow: shadow(isDark, 1),
          }}
        >
          {!pesticideData && !soilData && (
            <div style={{ textAlign: "center", padding: "48px 16px" }}>
              <FileScan size={36} color="#7c3aed" style={{ margin: "0 auto 12px" }} />
              <p style={{ fontFamily: PJS, fontWeight: 800, fontSize: 16, color: d.text, margin: "0 0 6px" }}>
                Ready for Document Intelligence
              </p>
              <p style={{ fontFamily: MRP, fontSize: 13, color: d.textMuted, margin: 0 }}>
                Upload a photo or pick a sample on the left to extract safe dilution dosages or custom soil NPK remedies.
              </p>
            </div>
          )}

          {pesticideData && (
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {!pesticideData.matchedFromInput && (
                <div style={{ padding: "10px 12px", borderRadius: 8, background: "rgba(194,65,12,0.1)", border: "1px solid rgba(194,65,12,0.3)", display: "flex", gap: 8, alignItems: "flex-start" }}>
                  <AlertTriangle size={15} color="#c2410c" style={{ marginTop: 2, flexShrink: 0 }} />
                  <p style={{ fontFamily: MRP, fontSize: 12, color: "#c2410c", margin: 0 }}>
                    <strong>Unverified Input:</strong> No known agrochemical, dosage, or formulation was detected in the text. Do not mix or spray without reading the physical container label.
                  </p>
                </div>
              )}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                <div>
                  <span style={{ fontFamily: MRP, fontWeight: 800, fontSize: 10, color: "#c4501a", textTransform: "uppercase" }}>
                    {source === "gemini_vision_ocr" ? "Gemini Vision OCR" : "Local Chemical Parser"}
                  </span>
                  <h2 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 20, color: d.text, margin: "2px 0" }}>
                    {pesticideData.activeIngredient}
                  </h2>
                  <p style={{ fontFamily: MRP, fontSize: 12, color: d.textMuted, margin: 0 }}>
                    {pesticideData.tradeName} · {pesticideData.formulation}
                  </p>
                </div>
                <span
                  style={{
                    padding: "4px 10px",
                    borderRadius: 999,
                    background: "rgba(186,26,26,0.1)",
                    color: "#ba1a1a",
                    fontFamily: PJS,
                    fontWeight: 700,
                    fontSize: 11,
                    display: "flex",
                    alignItems: "center",
                    gap: 4,
                  }}
                >
                  <Clock size={12} /> PHI: {pesticideData.preHarvestIntervalDays !== null ? `${pesticideData.preHarvestIntervalDays} days` : "Not detected"}
                </span>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <div style={{ padding: 12, borderRadius: 10, background: d.bgAlt, border: `1px solid ${d.border}` }}>
                  <p style={{ fontFamily: MRP, fontSize: 11, color: d.textMuted, margin: "0 0 2px" }}>Dosage / Liter</p>
                  <p style={{ fontFamily: PJS, fontWeight: 800, fontSize: 14, color: "#456348", margin: 0 }}>
                    {pesticideData.recommendedDosagePerLiter}
                  </p>
                </div>
                <div style={{ padding: 12, borderRadius: 10, background: d.bgAlt, border: `1px solid ${d.border}` }}>
                  <p style={{ fontFamily: MRP, fontSize: 11, color: d.textMuted, margin: "0 0 2px" }}>Dosage / Acre</p>
                  <p style={{ fontFamily: PJS, fontWeight: 800, fontSize: 14, color: "#c4501a", margin: 0 }}>
                    {pesticideData.recommendedDosagePerAcre}
                  </p>
                </div>
              </div>

              <div>
                <p style={{ fontFamily: PJS, fontWeight: 700, fontSize: 13, color: d.text, margin: "0 0 8px" }}>
                  Safety Precautions
                </p>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {pesticideData.safetyPrecautions.map((s, idx) => (
                    <div key={idx} style={{ display: "flex", gap: 8, alignItems: "flex-start", padding: "8px 10px", borderRadius: 8, background: d.bgAlt }}>
                      <ShieldAlert size={14} color="#c4501a" style={{ marginTop: 2, flexShrink: 0 }} />
                      <p style={{ fontFamily: MRP, fontSize: 12, color: d.textSub, margin: 0 }}>{s}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div style={{ padding: "10px 12px", borderRadius: 8, background: "rgba(186,26,26,0.08)", border: "1px solid rgba(186,26,26,0.2)" }}>
                <p style={{ fontFamily: MRP, fontSize: 12, color: "#ba1a1a", margin: 0 }}>
                  <strong>Antidote / Medical Note:</strong> {pesticideData.antidoteNote}
                </p>
              </div>
            </div>
          )}

          {soilData && (
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {!soilData.matchedFromInput && (
                <div style={{ padding: "10px 12px", borderRadius: 8, background: "rgba(194,65,12,0.1)", border: "1px solid rgba(194,65,12,0.3)", display: "flex", gap: 8, alignItems: "flex-start" }}>
                  <AlertTriangle size={15} color="#c2410c" style={{ marginTop: 2, flexShrink: 0 }} />
                  <p style={{ fontFamily: MRP, fontSize: 12, color: "#c2410c", margin: 0 }}>
                    <strong>No Soil Metrics Detected:</strong> No pH, Organic Carbon, or NPK numbers were found in the input. Upload a clearer Soil Health Card photo or paste the card values.
                  </p>
                </div>
              )}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                <div>
                  <span style={{ fontFamily: MRP, fontWeight: 800, fontSize: 10, color: "#456348", textTransform: "uppercase" }}>
                    {source === "gemini_vision_ocr" ? "Gemini Vision OCR" : "Local Soil Card Parser"} · {soilData.sampleId}
                  </span>
                  <h2 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 20, color: d.text, margin: "2px 0" }}>
                    {soilData.farmerName}
                  </h2>
                </div>
                <span
                  style={{
                    padding: "4px 10px",
                    borderRadius: 999,
                    background: soilData.phStatus === "Optimal" ? "rgba(69,99,72,0.12)" : "rgba(196,80,26,0.12)",
                    color: soilData.phStatus === "Optimal" ? "#456348" : "#c4501a",
                    fontFamily: PJS,
                    fontWeight: 700,
                    fontSize: 11,
                  }}
                >
                  pH {soilData.ph !== null ? soilData.ph : "N/A"} ({soilData.phStatus})
                </span>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))", gap: 10 }}>
                {[
                  { label: "Organic Carbon", val: soilData.organicCarbonPercent !== null ? `${soilData.organicCarbonPercent}%` : "Not detected", warn: soilData.organicCarbonPercent !== null && soilData.organicCarbonPercent < 0.5 },
                  { label: "Nitrogen (N)", val: soilData.nitrogenKgPerAcre !== null ? `${soilData.nitrogenKgPerAcre} kg/ac` : "Not detected", warn: soilData.nitrogenKgPerAcre !== null && soilData.nitrogenKgPerAcre < 120 },
                  { label: "Phosphorus (P)", val: soilData.phosphorusKgPerAcre !== null ? `${soilData.phosphorusKgPerAcre} kg/ac` : "Not detected", warn: soilData.phosphorusKgPerAcre !== null && soilData.phosphorusKgPerAcre < 14 },
                  { label: "Potassium (K)", val: soilData.potassiumKgPerAcre !== null ? `${soilData.potassiumKgPerAcre} kg/ac` : "Not detected", warn: soilData.potassiumKgPerAcre !== null && soilData.potassiumKgPerAcre < 110 },
                ].map(m => (
                  <div key={m.label} style={{ padding: 10, borderRadius: 10, background: d.bgAlt, border: `1px solid ${d.border}` }}>
                    <p style={{ fontFamily: MRP, fontSize: 10, color: d.textMuted, margin: "0 0 2px" }}>{m.label}</p>
                    <p style={{ fontFamily: PJS, fontWeight: 800, fontSize: 15, color: m.warn ? "#c4501a" : "#456348", margin: 0 }}>
                      {m.val}
                    </p>
                  </div>
                ))}
              </div>

              <div>
                <p style={{ fontFamily: PJS, fontWeight: 700, fontSize: 13, color: d.text, margin: "0 0 8px" }}>
                  Recommended Soil Corrections
                </p>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {soilData.recommendations.map((rec, idx) => (
                    <div key={idx} style={{ display: "flex", gap: 8, alignItems: "flex-start", padding: "9px 11px", borderRadius: 8, background: "rgba(69,99,72,0.08)", border: "1px solid rgba(69,99,72,0.2)" }}>
                      {soilData.phStatus === "Optimal" ? (
                        <CheckCircle size={14} color="#456348" style={{ marginTop: 2, flexShrink: 0 }} />
                      ) : (
                        <AlertTriangle size={14} color="#c4501a" style={{ marginTop: 2, flexShrink: 0 }} />
                      )}
                      <p style={{ fontFamily: MRP, fontSize: 12, color: d.textSub, margin: 0 }}>{rec}</p>
                    </div>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  downloadPdfDocument(
                    {
                      title: "AGRI-GUARD - SOIL HEALTH CARD AMENDMENT PLAN",
                      subtitle: `Sample ID: ${soilData.sampleId || "N/A"} | Farmer: ${soilData.farmerName || user?.name || "Registered Farmer"}`,
                      metadata: {
                        "Soil pH": `${soilData.ph ?? "Not detected"} (${soilData.phStatus})`,
                        "Organic Carbon": soilData.organicCarbonPercent !== null ? `${soilData.organicCarbonPercent}%` : "Not detected",
                        "Nitrogen (N)": soilData.nitrogenKgPerAcre !== null ? `${soilData.nitrogenKgPerAcre} kg/acre` : "Not detected",
                        "Phosphorus (P)": soilData.phosphorusKgPerAcre !== null ? `${soilData.phosphorusKgPerAcre} kg/acre` : "Not detected",
                        "Potassium (K)": soilData.potassiumKgPerAcre !== null ? `${soilData.potassiumKgPerAcre} kg/acre` : "Not detected",
                      },
                      sections: [
                        {
                          heading: "Recommended Soil Corrections & Fertilizer Dosage",
                          lines: soilData.recommendations,
                        },
                      ],
                    },
                    `Soil-Amendment-Plan-${soilData.sampleId || "report"}.pdf`
                  )
                }
                style={{ width: "100%", padding: "10px 14px", borderRadius: 9, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontFamily: PJS, fontWeight: 700, fontSize: 12.5, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}
              >
                <Download size={14} /> Export Soil Amendment Plan (.pdf)
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
