// OCR & Document Intelligence Engine (Pesticide Label & Soil Health Card Reader)
// Extracts chemical formulas, dilution rates, safety waiting periods, and NPK metrics locally

export type LabelFieldSource = "label" | "reference_table" | "missing";

export interface PesticideLabelData {
  tradeName: string;
  activeIngredient: string;
  formulation: string; // e.g. 75% WP, 17.8% SL
  recommendedDosagePerLiter: string;
  recommendedDosagePerAcre: string;
  preHarvestIntervalDays: number | null;
  safetyPrecautions: string[];
  antidoteNote: string;
  matchedFromInput: boolean;
  fieldSources?: {
    dosagePerLiter: LabelFieldSource;
    dosagePerAcre: LabelFieldSource;
    preHarvestIntervalDays: LabelFieldSource;
  };
}

export interface SoilHealthCardData {
  sampleId: string;
  farmerName: string;
  ph: number | null;
  organicCarbonPercent: number | null;
  nitrogenKgPerAcre: number | null;
  phosphorusKgPerAcre: number | null;
  potassiumKgPerAcre: number | null;
  phStatus: "Acidic" | "Optimal" | "Alkaline" | "Unknown";
  recommendations: string[];
  matchedFromInput: boolean;
}

const COMMON_PESTICIDE_PATTERNS: Record<string, Omit<PesticideLabelData, "matchedFromInput">> = {
  mancozeb: {
    tradeName: "Dithane M-45 / Indofil M-45",
    activeIngredient: "Mancozeb",
    formulation: "75% WP (Wettable Powder)",
    recommendedDosagePerLiter: "2.0 - 2.5 g / Liter of water",
    recommendedDosagePerAcre: "600 - 800 g / Acre (in 200L water)",
    preHarvestIntervalDays: 7,
    safetyPrecautions: [
      "Wear rubber gloves and mask during spray preparation",
      "Do not spray against the direction of the wind",
      "Keep away from livestock and water bodies"
    ],
    antidoteNote: "No specific antidote. Treat symptomatically with gastric lavage."
  },
  metalaxyl: {
    tradeName: "Ridomil Gold / Krilaxyl",
    activeIngredient: "Metalaxyl-M + Mancozeb",
    formulation: "68% WG / 72% WP",
    recommendedDosagePerLiter: "2.0 - 2.5 g / Liter of water",
    recommendedDosagePerAcre: "500 g / Acre (in 200L water)",
    preHarvestIntervalDays: 10,
    safetyPrecautions: [
      "Do not mix with strongly alkaline sprays like Bordeaux mixture",
      "Wear nitrile gloves and protective goggles during mixing"
    ],
    antidoteNote: "No specific antidote. Induce supportive respiratory and gastric care."
  },
  imidacloprid: {
    tradeName: "Confidor / Tata Mida",
    activeIngredient: "Imidacloprid",
    formulation: "17.8% SL (Soluble Liquid)",
    recommendedDosagePerLiter: "0.3 - 0.5 ml / Liter of water",
    recommendedDosagePerAcre: "60 - 80 ml / Acre (in 200L water)",
    preHarvestIntervalDays: 14,
    safetyPrecautions: [
      "Highly toxic to honeybees — do not spray during active pollination hours (9 AM - 1 PM)",
      "Wash hands thoroughly with soap after application"
    ],
    antidoteNote: "Administer activated charcoal slurry. Perform gastric lavage."
  },
  propiconazole: {
    tradeName: "Tilt / Bumper",
    activeIngredient: "Propiconazole",
    formulation: "25% EC (Emulsifiable Concentrate)",
    recommendedDosagePerLiter: "1.0 ml / Liter of water",
    recommendedDosagePerAcre: "200 ml / Acre (in 200L water)",
    preHarvestIntervalDays: 21,
    safetyPrecautions: [
      "Wear protective eyewear to avoid ocular irritation",
      "Store in cool, dry place away from direct sunlight"
    ],
    antidoteNote: "Treat symptomatically. Avoid fat or oil induction."
  },
  azoxystrobin: {
    tradeName: "Amistar / Amistar Top",
    activeIngredient: "Azoxystrobin",
    formulation: "23% SC (Suspension Concentrate)",
    recommendedDosagePerLiter: "1.0 ml / Liter of water",
    recommendedDosagePerAcre: "200 ml / Acre (in 200L water)",
    preHarvestIntervalDays: 7,
    safetyPrecautions: [
      "Do not exceed 2 consecutive sprays to avoid fungal resistance",
      "Toxic to aquatic organisms — avoid pond runoff"
    ],
    antidoteNote: "No specific antidote. Treat symptomatically."
  },
  fipronil: {
    tradeName: "Regent / Jump",
    activeIngredient: "Fipronil",
    formulation: "5% SC (Suspension Concentrate)",
    recommendedDosagePerLiter: "1.5 - 2.0 ml / Liter of water",
    recommendedDosagePerAcre: "300 - 400 ml / Acre (in 200L water)",
    preHarvestIntervalDays: 15,
    safetyPrecautions: [
      "Toxic to bees and fish — spray during late evening",
      "Wear full-sleeve clothing and respirator mask"
    ],
    antidoteNote: "Treat symptomatically. Control convulsions with benzodiazepines under medical supervision."
  },
  hexaconazole: {
    tradeName: "Contaf / Contaf Plus",
    activeIngredient: "Hexaconazole",
    formulation: "5% EC / 5% SC",
    recommendedDosagePerLiter: "1.0 - 2.0 ml / Liter of water",
    recommendedDosagePerAcre: "200 - 400 ml / Acre (in 200L water)",
    preHarvestIntervalDays: 14,
    safetyPrecautions: [
      "Add non-ionic sticker (0.5ml/L) on waxy onion leaves",
      "Do not spray during peak afternoon heat"
    ],
    antidoteNote: "No specific antidote. Perform gastric lavage and supportive therapy."
  },
  tebuconazole: {
    tradeName: "Folicur / Nativo",
    activeIngredient: "Tebuconazole",
    formulation: "25.9% EC",
    recommendedDosagePerLiter: "1.0 ml / Liter of water",
    recommendedDosagePerAcre: "200 ml / Acre (in 200L water)",
    preHarvestIntervalDays: 14,
    safetyPrecautions: [
      "Wear protective gloves and face shield",
      "Avoid spray drift onto neighboring crops"
    ],
    antidoteNote: "Treat symptomatically. Contact nearest Primary Health Center."
  },
  chlorothalonil: {
    tradeName: "Kavach / Bravo",
    activeIngredient: "Chlorothalonil",
    formulation: "75% WP (Wettable Powder)",
    recommendedDosagePerLiter: "2.0 g / Liter of water",
    recommendedDosagePerAcre: "400 - 500 g / Acre (in 200L water)",
    preHarvestIntervalDays: 7,
    safetyPrecautions: [
      "Strong eye and skin irritant — wear goggles and gloves",
      "Do not tank-mix with foliar oils"
    ],
    antidoteNote: "Wash exposed skin/eyes with plenty of water. Treat symptomatically."
  },
  neem: {
    tradeName: "Neemazal / Eco-Neem",
    activeIngredient: "Azadirachtin (Neem Oil)",
    formulation: "1500 - 10000 PPM EC (Botanical)",
    recommendedDosagePerLiter: "3.0 - 5.0 ml / Liter of water",
    recommendedDosagePerAcre: "600 - 1000 ml / Acre",
    preHarvestIntervalDays: 1,
    safetyPrecautions: [
      "Safe for honeybees and beneficial predators when sprayed in evening",
      "Shake bottle well and mix with mild soap emulsifier"
    ],
    antidoteNote: "Low mammalian toxicity. Rinse eyes/skin with clean water if irritated."
  }
};

function parseMetricOrNull(text: string, patterns: RegExp[]): number | null {
  for (const re of patterns) {
    const m = text.match(re);
    if (m && m[1]) {
      const val = Number.parseFloat(m[1]);
      if (Number.isFinite(val)) return val;
    }
  }
  return null;
}

export class AgriOCREngine {
  // Parse pesticide container label from OCR text stream.
  // Always prefers values printed directly on the label; only fills missing fields from the reference table.
  public parsePesticideLabel(rawText: string): PesticideLabelData {
    const trimmed = rawText.trim();
    const lower = trimmed.toLowerCase();

    // Extract values directly printed on the label FIRST
    const dosageMatch = trimmed.match(/(\d+(?:\.\d+)?(?:\s*[-–]\s*\d+(?:\.\d+)?)?\s*(?:g|gm|ml)\s*\/\s*(?:l|lit|liter|litre))/i);
    const acreDosageMatch = trimmed.match(/(\d+(?:\.\d+)?(?:\s*[-–]\s*\d+(?:\.\d+)?)?\s*(?:g|gm|kg|ml)\s*\/\s*acre)/i);
    const phiMatch = trimmed.match(/(?:phi|waiting(?:\s+period)?|pre-harvest(?:\s+interval)?)[^\d]{0,20}(\d+)\s*days?/i);
    const formulationMatch = trimmed.match(/\b(\d+(?:\.\d+)?%\s*(?:WP|WG|SL|EC|SC|SP|WDG|OD|PPM))\b/i);

    const labelDosagePerLiter = dosageMatch ? dosageMatch[1].trim() : null;
    const labelDosagePerAcre = acreDosageMatch ? acreDosageMatch[1].trim() : null;
    const labelPhiDays = phiMatch ? Number.parseInt(phiMatch[1], 10) : null;

    for (const chemicalKey of Object.keys(COMMON_PESTICIDE_PATTERNS)) {
      if (lower.includes(chemicalKey)) {
        const base = COMMON_PESTICIDE_PATTERNS[chemicalKey];
        return {
          ...base,
          formulation: formulationMatch ? `${formulationMatch[1].toUpperCase()} (Detected)` : base.formulation,
          recommendedDosagePerLiter: labelDosagePerLiter ?? base.recommendedDosagePerLiter,
          recommendedDosagePerAcre: labelDosagePerAcre ?? base.recommendedDosagePerAcre,
          preHarvestIntervalDays: labelPhiDays ?? base.preHarvestIntervalDays,
          matchedFromInput: true,
          fieldSources: {
            dosagePerLiter: labelDosagePerLiter ? "label" : "reference_table",
            dosagePerAcre: labelDosagePerAcre ? "label" : "reference_table",
            preHarvestIntervalDays: labelPhiDays !== null ? "label" : "reference_table",
          },
        };
      }
    }

    const matched = Boolean(labelDosagePerLiter || labelDosagePerAcre || labelPhiDays !== null || formulationMatch);

    return {
      tradeName: matched ? (trimmed.split(/\r?\n/)[0]?.slice(0, 60) || "Agrochemical Label") : "Unrecognized Input",
      activeIngredient: matched
        ? "Unlisted Agrochemical Formulation (Verify Label)"
        : "No Registered Agrochemical Detected",
      formulation: formulationMatch ? formulationMatch[1].toUpperCase() : "Not detected",
      recommendedDosagePerLiter: labelDosagePerLiter ?? "Not detected on label — do not guess dosage",
      recommendedDosagePerAcre: labelDosagePerAcre ?? "Not detected on label — verify container instructions",
      preHarvestIntervalDays: labelPhiDays,
      safetyPrecautions: [
        "Use protective face shield and rubber gloves",
        "Maintain minimum waiting period shown on container before crop harvest",
        "Never spray against wind direction or before expected rainfall"
      ],
      antidoteNote: "Contact nearest Primary Health Center (PHC) with the container label.",
      matchedFromInput: matched,
      fieldSources: {
        dosagePerLiter: labelDosagePerLiter ? "label" : "missing",
        dosagePerAcre: labelDosagePerAcre ? "label" : "missing",
        preHarvestIntervalDays: labelPhiDays !== null ? "label" : "missing",
      },
    };
  }

  // Parse Government Soil Health Card values from OCR text
  public parseSoilHealthCard(rawText: string): SoilHealthCardData {
    const text = rawText || "";

    const sampleMatch = text.match(/(?:sample(?:\s*id)?|shc)[\s:#-]*([A-Z]{2,4}-?\d{3,8})/i);
    const farmerMatch = text.match(
      /farmer(?:\s*name)?[\s:-]+([A-Za-z][A-Za-z .]{1,35}?)(?=\s+(?:pH|OC|Organic|Nitrogen|Phosphor|Potassium|Sample|N\s*:|P\s*:|K\s*:|\d)|\r|\n|$)/i
    );

    const ph = parseMetricOrNull(text, [/\bpH\b[\s:=]*([0-9]+(?:\.[0-9]+)?)/i]);
    const organicCarbonPercent = parseMetricOrNull(
      text,
      [/(?:organic\s*carbon|\bOC\b)[\s:=]*([0-9]+(?:\.[0-9]+)?)\s*%?/i]
    );
    const nitrogenKgPerAcre = parseMetricOrNull(
      text,
      [/(?:available\s*)?nitrogen[\s:=]*([0-9]+(?:\.[0-9]+)?)/i, /\bN\b[\s:=]+([0-9]+(?:\.[0-9]+)?)/i]
    );
    const phosphorusKgPerAcre = parseMetricOrNull(
      text,
      [/(?:available\s*)?phosphor(?:us|ous)[\s:=]*([0-9]+(?:\.[0-9]+)?)/i, /\bP\b[\s:=]+([0-9]+(?:\.[0-9]+)?)/i]
    );
    const potassiumKgPerAcre = parseMetricOrNull(
      text,
      [/(?:available\s*)?potassium[\s:=]*([0-9]+(?:\.[0-9]+)?)/i, /\bK\b[\s:=]+([0-9]+(?:\.[0-9]+)?)/i]
    );

    const matchedFromInput =
      ph !== null ||
      organicCarbonPercent !== null ||
      nitrogenKgPerAcre !== null ||
      phosphorusKgPerAcre !== null ||
      potassiumKgPerAcre !== null;

    const phStatus: SoilHealthCardData["phStatus"] =
      ph === null ? "Unknown" : ph < 6.5 ? "Acidic" : ph > 7.5 ? "Alkaline" : "Optimal";

    const recommendations: string[] = [];

    if (!matchedFromInput) {
      recommendations.push(
        "No Soil Health Card pH or NPK metrics were detected in this input. Upload a clearer card photo or paste text containing pH, OC, N, P, and K values."
      );
    } else {
      if (ph !== null) {
        if (ph < 6.5) {
          recommendations.push(
            `Soil is acidic (pH ${ph}). Apply agricultural lime (200-300 kg/acre) before sowing to normalize nutrient uptake.`
          );
        } else if (ph > 7.5) {
          recommendations.push(
            `Soil is alkaline (pH ${ph}). Apply Gypsum @ 200 kg/acre along with elemental sulfur and organic compost.`
          );
        }
      }

      if (organicCarbonPercent !== null) {
        if (organicCarbonPercent < 0.5) {
          recommendations.push(
            `Low Organic Carbon (${organicCarbonPercent}%). Incorporate 3-4 tons/acre enriched FYM or green manure (Dhaincha).`
          );
        } else {
          recommendations.push(
            `Apply 2 tons/acre enriched Farm Yard Manure (FYM) to maintain Organic Carbon (${organicCarbonPercent}%).`
          );
        }
      }

      if (nitrogenKgPerAcre !== null && nitrogenKgPerAcre < 120) {
        recommendations.push(
          `Nitrogen is low (${nitrogenKgPerAcre} kg/acre). Split Urea application into 3 stages and drench Jeevamrutha (200L/acre).`
        );
      }

      if (phosphorusKgPerAcre !== null && phosphorusKgPerAcre < 14) {
        recommendations.push(
          `Phosphorus is deficient (${phosphorusKgPerAcre} kg/acre). Apply Single Super Phosphate (SSP) + PSB bio-fertilizer at basal dose.`
        );
      }

      if (potassiumKgPerAcre !== null) {
        if (potassiumKgPerAcre >= 180) {
          recommendations.push(
            `No chemical Potash required this season as soil reserve is sufficient (${potassiumKgPerAcre} kg/acre >= 180 kg/acre).`
          );
        } else if (potassiumKgPerAcre < 110) {
          recommendations.push(
            `Potassium is low (${potassiumKgPerAcre} kg/acre). Apply Sulphate of Potash (SOP) @ 25-35 kg/acre before flowering.`
          );
        }
      }

      if (recommendations.length === 0) {
        recommendations.push(
          "Detected soil metrics are within balanced agronomic ranges. Maintain drip fertigation with balanced 19:19:19 NPK during vegetative growth."
        );
      }
    }

    return {
      sampleId: sampleMatch ? sampleMatch[1].toUpperCase() : "Not detected",
      farmerName: farmerMatch ? farmerMatch[1].trim() : "Not specified",
      ph: ph !== null ? Number(ph.toFixed(2)) : null,
      organicCarbonPercent: organicCarbonPercent !== null ? Number(organicCarbonPercent.toFixed(2)) : null,
      nitrogenKgPerAcre: nitrogenKgPerAcre !== null ? Math.round(nitrogenKgPerAcre) : null,
      phosphorusKgPerAcre: phosphorusKgPerAcre !== null ? Math.round(phosphorusKgPerAcre) : null,
      potassiumKgPerAcre: potassiumKgPerAcre !== null ? Math.round(potassiumKgPerAcre) : null,
      phStatus,
      recommendations,
      matchedFromInput,
    };
  }
}

export const agriOCREngine = new AgriOCREngine();
