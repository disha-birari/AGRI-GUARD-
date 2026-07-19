import { NextRequest, NextResponse } from "next/server";
import { enforceRateLimit } from "@/lib/rate-limit";
import { requireServerAuth } from "@/lib/server-auth";
import { ocrRequestSchema, parseJsonBody } from "@/lib/api-schemas";
import { agriOCREngine } from "@/lib/ocr-engine";
import { cleanJsonResponse, generateGeminiContent, resolveImageData } from "@/lib/gemini";

export async function POST(req: NextRequest) {
  const limited = enforceRateLimit(req, { scope: "ocr", limit: 15, windowMs: 60_000 });
  if (limited) return limited;
  const auth = await requireServerAuth(req);
  if (!auth.ok) return auth.response;
  try {
    const parsed = await parseJsonBody(req, ocrRequestSchema);
    if (!parsed.ok) return parsed.response;
    const body = parsed.data as Record<string, any>;
    const mode = body.mode === "soil_card" ? "soil_card" : "pesticide";
    const image: string | undefined = body.image;
    const rawText: string | undefined = body.rawText;

    if (!image && (!rawText || !rawText.trim())) {
      return NextResponse.json(
        { error: "Provide an image or OCR text to parse." },
        { status: 400 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY;

    // Image OCR via Gemini Vision + AgriOCREngine enrichment
    if (image && apiKey) {
      try {
        const resolved = await resolveImageData(image);
        if (resolved) {
          const prompt =
            mode === "pesticide"
              ? `Read this agricultural pesticide/fungicide bottle or packet label carefully. Extract all visible text and return ONLY raw JSON:
{
  "extractedText": "full text read from the label",
  "tradeName": "product brand name",
  "activeIngredient": "active chemical ingredient",
  "formulation": "e.g. 75% WP, 17.8% SL",
  "recommendedDosagePerLiter": "dosage per liter of water",
  "recommendedDosagePerAcre": "dosage per acre",
  "preHarvestIntervalDays": number,
  "safetyPrecautions": ["precaution 1", "precaution 2"]
}`
              : `Read this Indian Government Soil Health Card / soil test report carefully. Extract all text and numeric metrics and return ONLY raw JSON:
{
  "extractedText": "full text read from the card",
  "sampleId": "sample ID",
  "farmerName": "farmer name",
  "ph": number,
  "organicCarbonPercent": number,
  "nitrogenKgPerAcre": number,
  "phosphorusKgPerAcre": number,
  "potassiumKgPerAcre": number
}`;

          const rawResp = await generateGeminiContent(
            apiKey,
            [
              { text: prompt },
              {
                inlineData: {
                  mimeType: resolved.mimeType,
                  data: resolved.base64Data,
                },
              },
            ],
            { responseMimeType: "application/json" }
          );

          const parsed = JSON.parse(cleanJsonResponse(rawResp));
          const extractedText = parsed.extractedText || rawText || "";

          if (mode === "pesticide") {
            const localParsed = agriOCREngine.parsePesticideLabel(
              `${parsed.tradeName || ""} ${parsed.activeIngredient || ""} ${parsed.formulation || ""} ${extractedText}`
            );
            return NextResponse.json({
              mode,
              source: "gemini_vision_ocr",
              extractedText,
              data: {
                ...localParsed,
                tradeName: parsed.tradeName || localParsed.tradeName,
                activeIngredient: parsed.activeIngredient || localParsed.activeIngredient,
                formulation: parsed.formulation || localParsed.formulation,
                recommendedDosagePerLiter:
                  parsed.recommendedDosagePerLiter || localParsed.recommendedDosagePerLiter,
                recommendedDosagePerAcre:
                  parsed.recommendedDosagePerAcre || localParsed.recommendedDosagePerAcre,
                preHarvestIntervalDays:
                  typeof parsed.preHarvestIntervalDays === "number"
                    ? parsed.preHarvestIntervalDays
                    : localParsed.preHarvestIntervalDays,
                safetyPrecautions:
                  Array.isArray(parsed.safetyPrecautions) && parsed.safetyPrecautions.length > 0
                    ? parsed.safetyPrecautions
                    : localParsed.safetyPrecautions,
              },
            });
          }

          const localSoil = agriOCREngine.parseSoilHealthCard(
            `Sample ${parsed.sampleId || ""} Farmer ${parsed.farmerName || ""} pH ${parsed.ph ?? ""} OC ${parsed.organicCarbonPercent ?? ""} N ${parsed.nitrogenKgPerAcre ?? ""} P ${parsed.phosphorusKgPerAcre ?? ""} K ${parsed.potassiumKgPerAcre ?? ""} ${extractedText}`
          );
          return NextResponse.json({
            mode,
            source: "gemini_vision_ocr",
            extractedText,
            data: localSoil,
          });
        }
      } catch (visionErr) {
        console.warn("Gemini OCR fallback to local parser:", visionErr);
      }
    }

    const cleanRaw = rawText?.trim();
    if (!cleanRaw) {
      return NextResponse.json(
        {
          error:
            mode === "pesticide"
              ? "Could not extract text from the label image. Please upload a clearer photo or paste the label text."
              : "Could not extract text from the Soil Health Card. Please upload a clearer photo or paste the card text.",
        },
        { status: 400 }
      );
    }

    const data =
      mode === "pesticide"
        ? agriOCREngine.parsePesticideLabel(cleanRaw)
        : agriOCREngine.parseSoilHealthCard(cleanRaw);

    return NextResponse.json({
      mode,
      source: "local_ocr_engine",
      extractedText: cleanRaw,
      data,
    });
  } catch (err: any) {
    console.error("OCR API error:", err);
    return NextResponse.json({ error: "Failed to parse OCR input" }, { status: 500 });
  }
}
