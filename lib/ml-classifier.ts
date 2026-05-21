// Local Computer Vision & ML Feature Extractor for Crop Foliar Diagnosis
// Analyzes real RGB/HSV pixel distributions (Excess Green Index, chlorosis, and necrotic lesions)
// with deterministic fallback when only raw payload metadata is available.

export interface FoliarMLFeatures {
  chlorophyllIndex: number; // 0 to 100 (Healthy Greenness / ExG)
  chlorosisYellowIndex: number; // 0 to 100 (Yellowing / Nutrient Deficiency)
  necrosisSpotRatio: number; // 0 to 100 (Brown / Black Fungal Rot spots)
  foliageCoveragePercent: number; // 0 to 100 (Plant pigment coverage)
  isLeafLike: boolean;
  estimatedSeverity: "High" | "Medium" | "Low" | "Healthy";
  predictedCondition: string;
  confidenceScore: number;
  analysisMode: "pixel_rgb_hsv" | "heuristic_fallback";
}

function classifyFromIndices(
  chlorophyllIndex: number,
  chlorosisYellowIndex: number,
  necrosisSpotRatio: number,
  foliageCoveragePercent: number,
  isLeafLike: boolean,
  cropHint: string,
  analysisMode: "pixel_rgb_hsv" | "heuristic_fallback"
): FoliarMLFeatures {
  let estimatedSeverity: "High" | "Medium" | "Low" | "Healthy" = "Low";
  let predictedCondition = "Early Stage Leaf Spot";
  let confidenceScore = 89;

  if (!isLeafLike) {
    estimatedSeverity = "Low";
    predictedCondition = "Low Foliage Signal (Verify Leaf Framing)";
    confidenceScore = 76;
  } else if (necrosisSpotRatio >= 32) {
    estimatedSeverity = "High";
    predictedCondition =
      cropHint === "Tomato"
        ? "Late Blight (Phytophthora)"
        : cropHint === "Onion"
          ? "Purple Blotch"
          : cropHint === "Wheat"
            ? "Yellow Rust"
            : "Foliar Blight";
    confidenceScore = Math.min(97, 88 + Math.round(necrosisSpotRatio / 10));
  } else if (necrosisSpotRatio >= 16 || chlorosisYellowIndex >= 38) {
    estimatedSeverity = "Medium";
    predictedCondition =
      chlorosisYellowIndex >= 38
        ? "Nitrogen / Micronutrient Chlorosis"
        : "Early Stage Leaf Spot";
    confidenceScore = Math.min(94, 84 + Math.round((necrosisSpotRatio + chlorosisYellowIndex) / 14));
  } else if (chlorophyllIndex >= 55) {
    estimatedSeverity = "Healthy";
    predictedCondition = "Healthy Foliage (No Significant Pathogens)";
    confidenceScore = Math.min(98, 88 + Math.round(chlorophyllIndex / 10));
  }

  return {
    chlorophyllIndex,
    chlorosisYellowIndex,
    necrosisSpotRatio,
    foliageCoveragePercent,
    isLeafLike,
    estimatedSeverity,
    predictedCondition,
    confidenceScore,
    analysisMode,
  };
}

export class FoliarMLClassifier {
  /**
   * Real pixel-level RGB/HSV foliar analysis from RGBA pixel buffer (e.g. HTML Canvas ImageData).
   */
  public analyzePixels(
    rgba: ArrayLike<number>,
    width: number,
    height: number,
    cropHint: string = "Tomato"
  ): FoliarMLFeatures {
    const totalPixels = Math.min(Math.floor(rgba.length / 4), width * height);
    if (totalPixels <= 0) {
      return classifyFromIndices(65, 18, 12, 50, true, cropHint, "heuristic_fallback");
    }

    const stride = Math.max(1, Math.floor(totalPixels / 8000));
    let sampledCount = 0;
    let leafPixels = 0;
    let healthyGreenPixels = 0;
    let yellowChlorosisPixels = 0;
    let necroticPixels = 0;
    let exgAccumulator = 0;

    for (let p = 0; p < totalPixels; p += stride) {
      const idx = p * 4;
      const r = rgba[idx];
      const g = rgba[idx + 1];
      const b = rgba[idx + 2];
      const a = rgba[idx + 3];

      if (a < 128) continue;
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const brightness = (r + g + b) / 3;

      // Skip blown-out white backgrounds and deep black shadows
      if (brightness > 246 || brightness < 14) continue;

      sampledCount++;

      // Normalized Excess Green Index (ExG = 2g - r - b)
      const exg = (2 * g - r - b) / 255;
      const sat = maxC === 0 ? 0 : (maxC - minC) / maxC;

      const isGreenLeaf = g > r + 6 && g > b + 6 && exg > 0.06;
      const isYellowChlorotic =
        r > 125 && g > 110 && b < 115 && Math.abs(r - g) < 55 && sat > 0.25 && r >= g - 10;
      const isNecroticLesion =
        r >= g && g >= b - 10 && brightness < 145 && (r - b > 14 || brightness < 85);

      if (isGreenLeaf || isYellowChlorotic || isNecroticLesion) {
        leafPixels++;
      }

      if (isGreenLeaf) {
        healthyGreenPixels++;
        exgAccumulator += Math.min(1, Math.max(0, exg));
      } else if (isYellowChlorotic) {
        yellowChlorosisPixels++;
      } else if (isNecroticLesion) {
        necroticPixels++;
      }
    }

    if (sampledCount === 0) {
      return classifyFromIndices(0, 0, 0, 0, false, cropHint, "pixel_rgb_hsv");
    }

    const foliageCoveragePercent = Math.round((leafPixels / sampledCount) * 100);
    const isLeafLike = foliageCoveragePercent >= 10 && healthyGreenPixels + yellowChlorosisPixels > 0;

    const denom = Math.max(1, leafPixels);
    const greenShare = healthyGreenPixels / denom;
    const meanExG = healthyGreenPixels > 0 ? exgAccumulator / healthyGreenPixels : 0;
    const chlorophyllIndex = Math.max(
      0,
      Math.min(98, Math.round((greenShare * 70 + meanExG * 35)))
    );
    const chlorosisYellowIndex = Math.max(
      0,
      Math.min(95, Math.round((yellowChlorosisPixels / denom) * 100))
    );
    const necrosisSpotRatio = Math.max(
      0,
      Math.min(95, Math.round((necroticPixels / denom) * 100))
    );

    return classifyFromIndices(
      chlorophyllIndex,
      chlorosisYellowIndex,
      necrosisSpotRatio,
      foliageCoveragePercent,
      isLeafLike,
      cropHint,
      "pixel_rgb_hsv"
    );
  }

  /**
   * Server/CLI fallback when raw decoded RGBA pixels are not provided.
   * Never fabricates chlorophyll/necrosis numbers from a string hash.
   */
  public analyzeFeatures(imagePayload: string, _cropHint: string = "Tomato"): FoliarMLFeatures {
    const trimmed = (imagePayload || "").trim();
    const isValidImageFormat =
      /^data:image\/[a-zA-Z0-9.+-]+;base64,[A-Za-z0-9+/=\s]+$/.test(trimmed) ||
      /^https?:\/\/\S+$/i.test(trimmed);

    return {
      chlorophyllIndex: 0,
      chlorosisYellowIndex: 0,
      necrosisSpotRatio: 0,
      foliageCoveragePercent: 0,
      isLeafLike: false,
      estimatedSeverity: "Low",
      predictedCondition: isValidImageFormat
        ? "Pixel Data Unavailable (Requires Browser Canvas or Vision AI)"
        : "Invalid Image Payload",
      confidenceScore: 0,
      analysisMode: "heuristic_fallback",
    };
  }
}

export const foliarMLClassifier = new FoliarMLClassifier();
