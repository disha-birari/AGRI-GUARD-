/**
 * Agronomic Safety Gate for AI Advice.
 * Prevents unverified chemical pesticide recommendations from reaching farmers.
 * Unknown or incomplete queries MUST trigger clarification or expert escalation.
 */

export interface PesticideSafetyContext {
  crop?: string | null;
  diagnosis?: string | null;
  location?: string | null;
  hasProductLabelOrConcentration?: boolean;
  hasSafetyInfo?: boolean;
  confidence?: number;
}

export interface SafetyGateResult {
  allowed: boolean;
  requiresClarification: boolean;
  escalateToExpert: boolean;
  escalationRoute: "/app/consultation";
  missingFields: string[];
  reason: string;
}

export const BLOCKED_CHEMICAL_TERMS = [
  "mancozeb",
  "मॅनकोझेब",
  "मॅन्कोझेब",
  "मैंकोजेब",
  "chlorothalonil",
  "azoxystrobin",
  "fipronil",
  "carbendazim",
  "tricyclazole",
  "propiconazole",
  "hexaconazole",
  "dimethomorph",
  "profenofos",
  "emamectin",
  "diafenthiuron",
  "thiamethoxam",
  "ridomil",
  "metalaxyl",
  "cymoxanil",
];

export function containsChemicalPesticide(text: string): boolean {
  const lower = text.toLowerCase();
  return BLOCKED_CHEMICAL_TERMS.some(term => lower.includes(term));
}

export function validatePesticideRecommendationGate(
  ctx: PesticideSafetyContext
): SafetyGateResult {
  const missingFields: string[] = [];

  if (!ctx.crop || !ctx.crop.trim() || ctx.crop.trim().toLowerCase() === "general") {
    missingFields.push("crop");
  }
  if (!ctx.diagnosis || !ctx.diagnosis.trim()) {
    missingFields.push("diagnosis");
  }
  if (!ctx.location || !ctx.location.trim()) {
    missingFields.push("location");
  }
  if (!ctx.hasProductLabelOrConcentration) {
    missingFields.push("product_label_and_concentration");
  }
  if (!ctx.hasSafetyInfo) {
    missingFields.push("safety_and_phi_info");
  }
  if (typeof ctx.confidence === "number" && ctx.confidence < 0.65) {
    missingFields.push("high_confidence_match");
  }

  const allowed = missingFields.length === 0;
  return {
    allowed,
    requiresClarification: !allowed,
    escalateToExpert: !allowed,
    escalationRoute: "/app/consultation",
    missingFields,
    reason: allowed
      ? "All required safety checks passed."
      : `Chemical pesticide recommendation withheld. Missing verified: ${missingFields.join(", ")}.`,
  };
}

export function buildClarificationResponse(
  query: string,
  language: string = "English",
  missingFields: string[] = ["crop", "diagnosis", "product_label_and_concentration", "safety_and_phi_info"]
): string {
  const cleanQuery = query.trim().slice(0, 120);
  const missingNote = missingFields.join(", ");

  if (language === "Marathi") {
    return `तुमच्या प्रश्नासाठी ("${cleanQuery}") सुरक्षित कीटकनाशक किंवा बुरशीनाशक सल्ला देण्यासाठी पुरेशी माहिती नाही (${missingNote}). कृपया पिकाचे नाव, नेमकी लक्षणे किंवा पानाचा स्पष्ट फोटो शेअर करा. अचूक तपासणीसाठी कृपया तज्ञ कृषी सल्लागारांशी (/app/consultation) संपर्क साधा. पडताळणीशिवाय कोणतेही रासायनिक औषध फवारू नका.`;
  }

  if (language === "Hindi") {
    return `आपके प्रश्न ("${cleanQuery}") के लिए सुरक्षित दवा की सलाह देने हेतु पर्याप्त जानकारी उपलब्ध नहीं है (${missingNote})। कृपया फसल का नाम, सटीक लक्षण या पत्ती की स्पष्ट फोटो साझा करें। सटीक जांच के लिए कृषि विशेषज्ञ से (/app/consultation) परामर्श लें। बिना पुष्टि किसी भी रासायनिक कीटनाशक का छिड़काव न करें।`;
  }

  return `I cannot safely recommend a pesticide or dosage for "${cleanQuery}" because required details are not yet verified (${missingNote}). Please share the exact crop, observed symptoms (or upload a clear leaf photo in the Scanner), your location, and any product label before applying any chemical. For urgent issues, please escalate to a certified agronomist in Expert Consultation (/app/consultation).`;
}
