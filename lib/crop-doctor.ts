/**
 * Module E — Crop Doctor Decision-Support Engine.
 * Enforces non-chemical prevention first, strict gating for chemical options,
 * explicit uncertainty/differential causes, PPE & PHI warnings, and expert escalation.
 */

export type PlantPart = "leaf" | "stem" | "root" | "fruit" | "whole_plant";

export interface DiagnosisCaseInput {
  crop: string;
  variety?: string;
  plantPart: PlantPart;
  symptoms: string;
  symptomOnsetDate?: string;
  locationLabel?: string;
  growthStage?: string;
  confidence: number; // 0 to 1
  possibleIssue: string;
  jurisdictionVerified?: boolean;
  productLabelVerified?: boolean;
}

export interface DiagnosisDecisionSupport {
  possibleIssue: string;
  confidence: number;
  uncertaintyNote: string;
  needsMorePhotos: boolean;
  escalateToExpert: boolean;
  differentialCauses: string[];
  nonChemicalSteps: string[];
  chemicalOptionsAllowed: boolean;
  ppeWarnings: string[];
  phiWarning: string;
  whenToContactExpert: string;
  advisorySources: string[];
  advisoryDate: string;
}

export function buildDecisionSupportPlan(input: DiagnosisCaseInput): DiagnosisDecisionSupport {
  const conf = Math.max(0, Math.min(1, input.confidence));
  const missingContext = !input.crop?.trim() || !input.locationLabel?.trim() || !input.symptoms?.trim();
  const lowConfidence = conf < 0.7;

  const chemicalOptionsAllowed =
    !lowConfidence &&
    !missingContext &&
    Boolean(input.jurisdictionVerified) &&
    Boolean(input.productLabelVerified);

  const uncertaintyNote = lowConfidence
    ? `Low confidence (${Math.round(conf * 100)}%). Visual symptoms can overlap across pests, pathogens, and nutrient stress.`
    : `Moderate/high confidence (${Math.round(conf * 100)}%) — still confirm with field inspection before chemical use.`;

  return {
    possibleIssue: input.possibleIssue || `Unverified ${input.crop} ${input.plantPart} stress`,
    confidence: conf,
    uncertaintyNote,
    needsMorePhotos: lowConfidence,
    escalateToExpert: lowConfidence || missingContext,
    differentialCauses: [
      "Fungal or bacterial pathogen",
      "Insect/mite feeding injury",
      "Nutrient deficiency, salinity, or irrigation stress",
    ],
    nonChemicalSteps: [
      "Inspect lower and upper surfaces of affected plant parts in daylight.",
      "Prune and dispose of severely damaged tissue away from healthy beds.",
      "Improve airflow and avoid overhead evening watering.",
    ],
    chemicalOptionsAllowed,
    ppeWarnings: [
      "Wear chemical-resistant gloves, mask, and eye protection during mixing and spraying.",
      "Never spray against wind direction or when rain is expected within 6 hours.",
    ],
    phiWarning: "Strictly observe the Pre-Harvest Interval (PHI) printed on the product container before harvesting.",
    whenToContactExpert:
      "Escalate immediately if symptoms spread across >15% of the plot, confidence is below 70%, or diagnosis is uncertain.",
    advisorySources: [
      "ICAR Crop Protection Guidelines",
      "State Agricultural University (SAU) Package of Practices",
    ],
    advisoryDate: new Date().toISOString().slice(0, 10),
  };
}
