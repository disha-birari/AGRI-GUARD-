/**
 * Documented, validated agronomic calculation engine for AgriGuard.
 * All outputs include explicit assumptions, validation warnings,
 * methodology references, and uncertainty bounds.
 */

export type SoilCategory = "Black Cotton (Clayey)" | "Red Loamy" | "Sandy Loam";
export type DataSourceStatus = "live_open_meteo" | "baseline_fallback";

export interface CropKcSpec {
  init: number;
  mid: number;
  late: number;
  initEndDays: number;
  midEndDays: number;
  rootZoneMultiplier: number;
  reference: string;
}

export const CROP_KC_SPECS: Record<string, CropKcSpec> = {
  Tomato: { init: 0.6, mid: 1.15, late: 0.8, initEndDays: 25, midEndDays: 75, rootZoneMultiplier: 1.0, reference: "FAO-56 Table 12 (Tomato)" },
  Onion:  { init: 0.7, mid: 1.05, late: 0.75, initEndDays: 20, midEndDays: 70, rootZoneMultiplier: 0.9, reference: "FAO-56 Table 12 (Onion, dry)" },
  Wheat:  { init: 0.4, mid: 1.15, late: 0.4, initEndDays: 25, midEndDays: 80, rootZoneMultiplier: 1.0, reference: "FAO-56 Table 12 (Winter Wheat)" },
  Chilli: { init: 0.6, mid: 1.05, late: 0.9, initEndDays: 25, midEndDays: 75, rootZoneMultiplier: 0.95, reference: "FAO-56 Table 12 (Sweet Pepper/Chilli)" },
  Grapes: { init: 0.3, mid: 0.85, late: 0.45, initEndDays: 30, midEndDays: 95, rootZoneMultiplier: 1.1, reference: "FAO-56 Table 12 (Grapes, table)" },
};

const SOIL_PARAMS: Record<SoilCategory, { retentionFactor: number; dripEfficiency: number; floodEfficiency: number }> = {
  "Black Cotton (Clayey)": { retentionFactor: 0.85, dripEfficiency: 0.90, floodEfficiency: 0.60 },
  "Red Loamy":             { retentionFactor: 1.00, dripEfficiency: 0.88, floodEfficiency: 0.52 },
  "Sandy Loam":            { retentionFactor: 1.20, dripEfficiency: 0.85, floodEfficiency: 0.42 },
};

export interface IrrigationInput {
  crop: string;
  cropAgeDays: number;
  soilType: SoilCategory;
  farmAcres: number;
  et0MmPerDay: number;
  drippersPerAcre: number;
  emitterDischargeLph: number;
  dataSource: DataSourceStatus;
}

export interface IrrigationResult {
  cropKc: number;
  stageLabel: "Initial" | "Mid-Season / Flowering" | "Late / Maturity";
  etCMmPerDay: number;
  netLitersPerAcre: number;
  grossLitersPerAcre: number;
  totalFarmLiters: number;
  recommendedMinutes: number;
  floodBaselineLiters: number;
  waterSavedLiters: number;
  waterSavingsPct: number;
  electricityUnitsSavedKwh: number;
  uncertaintyRangeLiters: [number, number];
  dataSource: DataSourceStatus;
  methodology: string;
  assumptions: string[];
  warnings: string[];
}

export function calculateIrrigationRequirement(input: IrrigationInput): IrrigationResult {
  const warnings: string[] = [];
  const spec = CROP_KC_SPECS[input.crop] || CROP_KC_SPECS.Tomato;
  if (!CROP_KC_SPECS[input.crop]) {
    warnings.push(`Unknown crop "${input.crop}"; using Tomato FAO-56 Kc curve as proxy.`);
  }

  const soil = SOIL_PARAMS[input.soilType] || SOIL_PARAMS["Red Loamy"];
  const age = Math.max(1, Math.min(365, Math.round(input.cropAgeDays)));
  const acres = Math.max(0.1, Math.min(500, input.farmAcres));
  const et0 = Math.max(0.5, Math.min(15, input.et0MmPerDay));
  const drippers = Math.max(100, Math.min(20000, Math.round(input.drippersPerAcre)));
  const dischargeLph = Math.max(0.5, Math.min(32, input.emitterDischargeLph));

  if (input.farmAcres <= 0) warnings.push("Farm area must be positive; clamped to 0.1 acres.");
  if (input.drippersPerAcre <= 0) warnings.push("Drippers per acre must be positive; clamped to 100.");
  if (input.emitterDischargeLph <= 0) warnings.push("Emitter discharge must be positive; clamped to 0.5 L/h.");
  if (input.dataSource === "baseline_fallback") {
    warnings.push("Using baseline ET0 fallback because live Open-Meteo telemetry was unavailable.");
  }

  let cropKc = spec.late;
  let stageLabel: IrrigationResult["stageLabel"] = "Late / Maturity";
  if (age < spec.initEndDays) {
    cropKc = spec.init;
    stageLabel = "Initial";
  } else if (age < spec.midEndDays) {
    cropKc = spec.mid;
    stageLabel = "Mid-Season / Flowering";
  }

  // ET_c = ET_0 * Kc * soil adjustment * root-zone factor
  const etCMmPerDay = Number((et0 * cropKc * soil.retentionFactor * spec.rootZoneMultiplier).toFixed(2));
  // 1 mm over 1 acre (4,046.86 m²) = 4,046.86 L
  const netLitersPerAcre = Math.round(etCMmPerDay * 4046.86);
  // Gross applied accounts for drip application efficiency
  const grossLitersPerAcre = Math.round(netLitersPerAcre / soil.dripEfficiency);
  const totalFarmLiters = Math.round(grossLitersPerAcre * acres);

  // Flood baseline derived from soil-specific surface irrigation efficiency (NOT a fixed 42%)
  const floodBaselineLiters = Math.round((netLitersPerAcre / soil.floodEfficiency) * acres);
  const waterSavedLiters = Math.max(0, floodBaselineLiters - totalFarmLiters);
  const waterSavingsPct = floodBaselineLiters > 0 ? Number(((waterSavedLiters / floodBaselineLiters) * 100).toFixed(1)) : 0;

  const totalDischargeLphPerAcre = drippers * dischargeLph;
  const recommendedMinutes = Math.max(1, Math.round((grossLitersPerAcre / totalDischargeLphPerAcre) * 60));

  // Pump energy saving assumes ~0.65 kWh per 1,000 L pumped at typical 25m head
  const electricityUnitsSavedKwh = Number(((waterSavedLiters / 1000) * 0.65).toFixed(1));

  // Uncertainty band widens when using offline baseline ET0
  const uncertaintyRatio = input.dataSource === "live_open_meteo" ? 0.12 : 0.25;
  const uncertaintyRangeLiters: [number, number] = [
    Math.round(totalFarmLiters * (1 - uncertaintyRatio)),
    Math.round(totalFarmLiters * (1 + uncertaintyRatio)),
  ];

  return {
    cropKc,
    stageLabel,
    etCMmPerDay,
    netLitersPerAcre,
    grossLitersPerAcre,
    totalFarmLiters,
    recommendedMinutes,
    floodBaselineLiters,
    waterSavedLiters,
    waterSavingsPct,
    electricityUnitsSavedKwh,
    uncertaintyRangeLiters,
    dataSource: input.dataSource,
    methodology: `FAO-56 Penman-Monteith ETc = ET0 × Kc × soil_factor (${spec.reference}); gross = net / drip_efficiency.`,
    assumptions: [
      `Drip efficiency: ${Math.round(soil.dripEfficiency * 100)}% vs flood baseline: ${Math.round(soil.floodEfficiency * 100)}% (${input.soilType}).`,
      `System config: ${drippers} emitters/acre × ${dischargeLph} L/h (${totalDischargeLphPerAcre.toLocaleString("en-IN")} L/h/acre).`,
      `Uncertainty band: ±${Math.round(uncertaintyRatio * 100)}% (${input.dataSource === "live_open_meteo" ? "live Open-Meteo ET0" : "baseline ET0 fallback"}).`,
    ],
    warnings,
  };
}

// ---------------------------------------------------------------------
// PMFBY Crop Loss Insurance Estimator (Indicative, Stage-Aware)
// ---------------------------------------------------------------------
export type PmfbyStage = "standing_crop" | "mid_season_adversity" | "prevented_sowing" | "post_harvest";
export type IndemnityLevel = 70 | 80 | 90;

export interface PmfbyInput {
  affectedAcres: number;
  sumInsuredPerAcre: number;
  damagePercent: number;
  stage: PmfbyStage;
  indemnityLevel: IndemnityLevel;
}

export interface PmfbyResult {
  grossSumInsured: number;
  stageCapPercent: number;
  effectiveLossPercent: number;
  indicativePayoutINR: number;
  uncertaintyRangeINR: [number, number];
  methodology: string;
  disclaimer: string;
  warnings: string[];
}

const PMFBY_STAGE_CAPS: Record<PmfbyStage, { cap: number; label: string }> = {
  standing_crop:        { cap: 100, label: "Standing Crop / Localized Calamity" },
  post_harvest:         { cap: 100, label: "Post-Harvest Losses (within 14 days of harvest)" },
  mid_season_adversity: { cap: 50,  label: "Mid-Season Adversity (on-account up to 25% of sum insured, indicative cap 50%)" },
  prevented_sowing:     { cap: 25,  label: "Prevented Sowing / Failed Germination (capped at 25%)" },
};

export function calculatePmfbyEstimate(input: PmfbyInput): PmfbyResult {
  const warnings: string[] = [];
  const acres = Math.max(0, Math.min(200, input.affectedAcres));
  const sumInsured = Math.max(0, Math.min(500000, input.sumInsuredPerAcre));
  const rawDamage = Math.max(0, Math.min(100, input.damagePercent));

  if (input.affectedAcres <= 0) warnings.push("Affected acreage must be greater than 0.");
  if (input.sumInsuredPerAcre <= 0) warnings.push("Sum insured per acre must be greater than 0.");

  const stageInfo = PMFBY_STAGE_CAPS[input.stage] || PMFBY_STAGE_CAPS.standing_crop;
  const effectiveLossPercent = Math.min(rawDamage, stageInfo.cap);

  if (rawDamage > stageInfo.cap) {
    warnings.push(`Damage (${rawDamage}%) exceeds PMFBY stage cap (${stageInfo.cap}%) for ${input.stage.replace(/_/g, " ")}.`);
  }

  // Indemnity factor adjusts for threshold yield level (70/80/90%) as a proxy
  const indemnityFactor = input.indemnityLevel / 100;
  const grossSumInsured = Math.round(acres * sumInsured);
  const indicativePayoutINR = Math.round(grossSumInsured * (effectiveLossPercent / 100) * indemnityFactor);

  // Field surveyor / CCE variance uncertainty band (±20%)
  const uncertaintyRangeINR: [number, number] = [
    Math.round(indicativePayoutINR * 0.8),
    Math.round(indicativePayoutINR * 1.2),
  ];

  return {
    grossSumInsured,
    stageCapPercent: stageInfo.cap,
    effectiveLossPercent,
    indicativePayoutINR,
    uncertaintyRangeINR,
    methodology: `PMFBY Indicative = (Acres × Sum Insured/Acre) × min(Damage%, Stage Cap ${stageInfo.cap}%) × Indemnity Factor (${input.indemnityLevel}%).`,
    disclaimer: "Indicative estimate only. Official PMFBY payouts are determined by state government Crop Cutting Experiments (CCE) and authorized insurance surveyor verification.",
    warnings,
  };
}
