/**
 * Module I — Soil Health Card NPK Deficit, Fertiliser Recommendation
 * and Estimated vs Actual Irrigation Water Usage Comparison.
 */

export interface CropNutrientTarget {
  nKgPerAcre: number;
  pKgPerAcre: number;
  kKgPerAcre: number;
  reference: string;
}

export const CROP_NUTRIENT_TARGETS: Record<string, CropNutrientTarget> = {
  Tomato: { nKgPerAcre: 80, pKgPerAcre: 40, kKgPerAcre: 40, reference: "ICAR Horticulture Standard (Hybrid Tomato)" },
  Onion:  { nKgPerAcre: 50, pKgPerAcre: 25, kKgPerAcre: 25, reference: "DOGR / ICAR Onion Package" },
  Wheat:  { nKgPerAcre: 60, pKgPerAcre: 30, kKgPerAcre: 20, reference: "IIWBR Wheat Standard" },
  Chilli: { nKgPerAcre: 60, pKgPerAcre: 30, kKgPerAcre: 30, reference: "ICAR Chilli Package" },
  Grapes: { nKgPerAcre: 70, pKgPerAcre: 35, kKgPerAcre: 60, reference: "NRC Grapes Standard" },
};

export interface FertilizerPlanInput {
  crop: string;
  areaAcres: number;
  soilPh?: number | null;
  availableNKgPerAcre?: number | null;
  availablePKgPerAcre?: number | null;
  availableKKgPerAcre?: number | null;
}

export interface FertilizerPlanResult {
  crop: string;
  areaAcres: number;
  recommendedNKg: number;
  recommendedPKg: number;
  recommendedKKg: number;
  ureaKg: number; // 46% N
  sspKg: number;  // 16% P2O5
  mopKg: number;  // 60% K2O
  phNote: string;
  warnings: string[];
  reference: string;
}

export function computeFertilizerPlan(input: FertilizerPlanInput): FertilizerPlanResult {
  const warnings: string[] = [];
  const target = CROP_NUTRIENT_TARGETS[input.crop] || CROP_NUTRIENT_TARGETS.Tomato;
  if (!CROP_NUTRIENT_TARGETS[input.crop]) {
    warnings.push(`Unknown crop "${input.crop}"; using Tomato nutrient target as baseline.`);
  }
  const acres = Math.max(0.1, input.areaAcres);

  const hasSoilTest =
    typeof input.availableNKgPerAcre === "number" ||
    typeof input.availablePKgPerAcre === "number" ||
    typeof input.availableKKgPerAcre === "number";

  if (!hasSoilTest) {
    warnings.push("No Soil Health Card NPK values supplied — recommendation uses unadjusted crop target. Upload a soil test before applying fertilisers.");
  }

  // Subtract 50% of measured soil-available NPK credit (conservative agronomic credit factor)
  const nCredit = typeof input.availableNKgPerAcre === "number" ? Math.max(0, input.availableNKgPerAcre * 0.35) : 0;
  const pCredit = typeof input.availablePKgPerAcre === "number" ? Math.max(0, input.availablePKgPerAcre * 0.35) : 0;
  const kCredit = typeof input.availableKKgPerAcre === "number" ? Math.max(0, input.availableKKgPerAcre * 0.35) : 0;

  const netNPerAcre = Math.max(0, target.nKgPerAcre - nCredit);
  const netPPerAcre = Math.max(0, target.pKgPerAcre - pCredit);
  const netKPerAcre = Math.max(0, target.kKgPerAcre - kCredit);

  const recommendedNKg = Number((netNPerAcre * acres).toFixed(1));
  const recommendedPKg = Number((netPPerAcre * acres).toFixed(1));
  const recommendedKKg = Number((netKPerAcre * acres).toFixed(1));

  // Practical fertiliser conversions: Urea (46% N), SSP (16% P2O5), MOP (60% K2O)
  const ureaKg = Number((recommendedNKg / 0.46).toFixed(1));
  const sspKg = Number((recommendedPKg / 0.16).toFixed(1));
  const mopKg = Number((recommendedKKg / 0.6).toFixed(1));

  let phNote = "Soil pH not provided — verify pH (6.5–7.5 ideal) for nutrient uptake.";
  if (typeof input.soilPh === "number") {
    if (input.soilPh < 6.0) phNote = `Acidic soil (pH ${input.soilPh}): apply agricultural lime before basal fertiliser to improve P uptake.`;
    else if (input.soilPh > 8.0) phNote = `Alkaline soil (pH ${input.soilPh}): consider gypsum + organic compost to reduce micronutrient lock-out.`;
    else phNote = `Soil pH ${input.soilPh} is within optimal nutrient availability range.`;
  }

  return {
    crop: input.crop,
    areaAcres: acres,
    recommendedNKg,
    recommendedPKg,
    recommendedKKg,
    ureaKg,
    sspKg,
    mopKg,
    phNote,
    warnings,
    reference: target.reference,
  };
}

export function compareWaterUsage(
  estimatedLiters: number,
  actualLiters: number
): { varianceLiters: number; variancePct: number; status: "on_target" | "over_irrigated" | "under_irrigated" } {
  const est = Math.max(1, estimatedLiters);
  const varianceLiters = Math.round(actualLiters - estimatedLiters);
  const variancePct = Number(((varianceLiters / est) * 100).toFixed(1));

  let status: "on_target" | "over_irrigated" | "under_irrigated" = "on_target";
  if (variancePct > 15) status = "over_irrigated";
  else if (variancePct < -15) status = "under_irrigated";

  return { varianceLiters, variancePct, status };
}
