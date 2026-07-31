import { NextRequest, NextResponse } from "next/server";
import { enforceRateLimit } from "@/lib/rate-limit";
import { requireServerAuth } from "@/lib/server-auth";
import { parseJsonBody, scanRequestSchema } from "@/lib/api-schemas";
import { foliarMLClassifier } from "@/lib/ml-classifier";
import { cleanJsonResponse, generateGeminiContent, resolveImageData } from "@/lib/gemini";

function buildNonLeafResponse(cropHint: string, mlFeatures: any, source: string) {
  return NextResponse.json({
    crop: cropHint,
    disease: "Not a leaf / low foliage signal",
    confidence: mlFeatures?.confidenceScore ?? 0,
    severity: "None",
    desc: "No clear green or yellow crop foliage was detected in this photo. Please frame a close-up of a crop leaf in daylight.",
    timeWindow: "Retake leaf photo",
    organicTreatments: [],
    chemicalTreatments: [],
    treatments: [],
    mlMetrics: {
      chlorophyllIndex: mlFeatures?.chlorophyllIndex ?? 0,
      chlorosisYellowIndex: mlFeatures?.chlorosisYellowIndex ?? 0,
      necrosisSpotRatio: mlFeatures?.necrosisSpotRatio ?? 0,
      foliageCoveragePercent: mlFeatures?.foliageCoveragePercent ?? 0,
      isLeafLike: false,
      source,
    },
  });
}

export async function POST(req: NextRequest) {
  const limited = enforceRateLimit(req, { scope: "scan", limit: 15, windowMs: 60_000 });
  if (limited) return limited;
  const auth = await requireServerAuth(req);
  if (!auth.ok) return auth.response;
  let cropHint = "Crop";
  let mlFeatures: any = null;
  let hasPixelMetrics = false;
  try {
    const parsed = await parseJsonBody(req, scanRequestSchema);
    if (!parsed.ok) return parsed.response;
    const body = parsed.data as Record<string, any>;
    const { image, pixelMetrics } = body;
    cropHint = body.cropHint || "Crop";
    if (!image || typeof image !== "string") {
      return NextResponse.json({ error: "Missing image data" }, { status: 400 });
    }

    const trimmedImage = image.trim();
    const isValidImageFormat =
      /^data:image\/[a-zA-Z0-9.+-]+;base64,[A-Za-z0-9+/=\s]+$/.test(trimmedImage) ||
      /^https?:\/\/\S+$/i.test(trimmedImage);

    if (!isValidImageFormat) {
      return NextResponse.json(
        { error: "Invalid image data. Please upload or capture a valid crop leaf photo (data:image/* or http/https URL)." },
        { status: 400 }
      );
    }

    // STEP 1: Use real decoded pixel metrics from client canvas when available
    hasPixelMetrics = Boolean(
      pixelMetrics &&
      typeof pixelMetrics.chlorophyllIndex === "number" &&
      pixelMetrics.analysisMode === "pixel_rgb_hsv"
    );
    mlFeatures = hasPixelMetrics
      ? pixelMetrics
      : foliarMLClassifier.analyzeFeatures(trimmedImage, cropHint);

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      if (!hasPixelMetrics) {
        return NextResponse.json(
          { error: "Diagnosis unavailable: no browser pixel metrics were provided and GEMINI_API_KEY is not configured." },
          { status: 422 }
        );
      }

      if (!mlFeatures.isLeafLike) {
        return buildNonLeafResponse(cropHint, mlFeatures, "pixel_rgb_hsv");
      }

      // Pixel-only screening CANNOT confirm a pathogen or justify chemical pesticide advice.
      // Return screening metrics and escalate to Vision AI or an agronomist expert.
      return NextResponse.json({
        crop: cropHint,
        disease: mlFeatures.predictedCondition,
        confidence: 0,
        severity: mlFeatures.estimatedSeverity,
        isDiagnostic: false,
        requiresExpertReview: true,
        escalateToExpert: true,
        suggestedRoute: "/app/consultation",
        desc: `Pixel screening (pixel_rgb_hsv) measured ${mlFeatures.necrosisSpotRatio}% dark/necrotic pixels, ${mlFeatures.chlorosisYellowIndex ?? 0}% yellowing, and ${mlFeatures.chlorophyllIndex}% greenness. Color ratios alone cannot confirm a disease or justify chemical sprays—please verify with Vision AI or a certified agronomist.`,
        timeWindow: "Verify before spraying",
        organicTreatments: [],
        chemicalTreatments: [],
        treatments: [],
        mlMetrics: {
          chlorophyllIndex: mlFeatures.chlorophyllIndex,
          chlorosisYellowIndex: mlFeatures.chlorosisYellowIndex,
          necrosisSpotRatio: mlFeatures.necrosisSpotRatio,
          foliageCoveragePercent: mlFeatures.foliageCoveragePercent,
          isLeafLike: mlFeatures.isLeafLike,
          source: "pixel_screening_only"
        }
      });
    }

    const resolvedImage = await resolveImageData(image);
    if (!resolvedImage) {
      throw new Error("Could not resolve image payload for Gemini Vision");
    }

    const cvTelemetryLine = hasPixelMetrics
      ? `Pre-computed Pixel CV telemetry: Foliage Coverage ${mlFeatures.foliageCoveragePercent}% (isLeafLike=${mlFeatures.isLeafLike}), Necrosis ${mlFeatures.necrosisSpotRatio}%, Chlorosis ${mlFeatures.chlorosisYellowIndex}%, Chlorophyll ${mlFeatures.chlorophyllIndex}%.`
      : `No client-side pixel CV metrics were provided; inspect the image pixels directly.`;

    const promptText = `
      Analyze this crop leaf photo carefully for Indian agricultural conditions.
      ${cvTelemetryLine}
      First verify that the photo actually shows plant foliage; if it does not show a plant or leaf, note that clearly in "desc".
      Identify the crop type, disease or pathogen status, AI confidence score, and severity level.
      Provide structured dual-track treatment recommendations:
      1. Organic Natural Remedies (e.g. Jeevamrutha, Neem oil emulsion, Trichoderma, wood ash, bio-fungicides).
      2. Chemical Pesticide & Fungicide Remedies with exact Indian agricultural dilution rates (e.g. Mancozeb 75% WP @ 2.5g/L, Metalaxyl, Chlorothalonil).
      
      Respond ONLY with a valid JSON object matching this structure:
      {
        "crop": "Tomato" | "Onion" | "Wheat" | "Chilli" | "Potato" | "Cotton" | "Soybean" | "Rice" | "Other",
        "disease": "disease name" or "Healthy",
        "confidence": number between 75 and 99,
        "severity": "High" | "Medium" | "Low" | "None",
        "desc": "Short, clear diagnosis description in 1-2 sentences",
        "timeWindow": "Action window (e.g. Act within 24-48 hours)",
        "organicTreatments": ["organic step 1", "organic step 2", "organic step 3"],
        "chemicalTreatments": ["chemical step 1 with dosage", "chemical step 2 with dosage", "chemical step 3"],
        "treatments": ["primary treatment 1", "primary treatment 2", "primary treatment 3"]
      }
      Do not return any markdown code wrapping (no \`\`\`json). Return only raw JSON.
    `;

    const responseText = await generateGeminiContent(
      apiKey,
      [
        { text: promptText },
        {
          inlineData: {
            mimeType: resolvedImage.mimeType,
            data: resolvedImage.base64Data,
          },
        },
      ],
      { responseMimeType: "application/json" }
    );

    const parsedData = JSON.parse(cleanJsonResponse(responseText));
    const geminiDisease = String(parsedData.disease || "");
    if (
      (hasPixelMetrics && !mlFeatures.isLeafLike) ||
      /not a (?:plant )?leaf|no (?:plant|leaf)|not plant|unrecognized/i.test(geminiDisease)
    ) {
      return buildNonLeafResponse(
        cropHint,
        mlFeatures,
        hasPixelMetrics ? "hybrid_cv_gemini" : "gemini_vision_only"
      );
    }

    return NextResponse.json({
      ...parsedData,
      mlMetrics: hasPixelMetrics
        ? {
            chlorophyllIndex: mlFeatures.chlorophyllIndex,
            chlorosisYellowIndex: mlFeatures.chlorosisYellowIndex,
            necrosisSpotRatio: mlFeatures.necrosisSpotRatio,
            foliageCoveragePercent: mlFeatures.foliageCoveragePercent,
            isLeafLike: mlFeatures.isLeafLike,
            source: "hybrid_cv_gemini",
          }
        : {
            source: "gemini_vision_only",
          },
    });
  } catch (err: any) {
    console.error("Scanning API fallback:", err);
    if (!hasPixelMetrics || !mlFeatures) {
      return NextResponse.json(
        { error: "Vision diagnosis failed and no decoded pixel metrics were available. Please upload a valid crop leaf photo." },
        { status: 502 }
      );
    }

    if (!mlFeatures.isLeafLike) {
      return buildNonLeafResponse(cropHint, mlFeatures, "local_icar_rag_fallback");
    }

    const condition = mlFeatures.predictedCondition || "Unverified Foliage Signal (Requires Expert Review)";

    return NextResponse.json({
      crop: cropHint,
      disease: condition,
      confidence: 0,
      severity: mlFeatures.estimatedSeverity,
      isDiagnostic: false,
      requiresExpertReview: true,
      escalateToExpert: true,
      suggestedRoute: "/app/consultation",
      desc: `Vision AI was unavailable. Pixel screening measured ${mlFeatures.necrosisSpotRatio}% dark/necrotic pixels, ${mlFeatures.chlorosisYellowIndex ?? 0}% yellowing, and ${mlFeatures.chlorophyllIndex}% greenness. No chemical treatment is recommended without verified diagnosis.`,
      timeWindow: "Verify before spraying",
      organicTreatments: [],
      chemicalTreatments: [],
      treatments: [],
      mlMetrics: {
        chlorophyllIndex: mlFeatures.chlorophyllIndex,
        chlorosisYellowIndex: mlFeatures.chlorosisYellowIndex,
        necrosisSpotRatio: mlFeatures.necrosisSpotRatio,
        foliageCoveragePercent: mlFeatures.foliageCoveragePercent,
        isLeafLike: mlFeatures.isLeafLike,
        source: "pixel_screening_fallback",
      },
    }, { status: 200 });
  }
}

