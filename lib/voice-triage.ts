/**
 * Module O — Multilingual Voice-First Triage Helper.
 * Produces step-by-step clarifying questions (photo, onset date, crop, symptoms)
 * in Marathi, Hindi, and English before issuing diagnosis or routing.
 */

export interface VoiceTriageStep {
  missing: ("crop" | "photo" | "symptom_onset" | "symptoms")[];
  followUpQuestions: string[];
  nextRoute: string;
  requiresPhoto: boolean;
}

export function buildVoiceTriage(opts: {
  intent: string;
  detectedLanguage: string;
  crops: string[];
  hasPhoto?: boolean;
  hasOnsetDate?: boolean;
  query: string;
}): VoiceTriageStep | null {
  if (opts.intent !== "DIAGNOSIS_AND_TREATMENT") {
    return null;
  }

  const missing: VoiceTriageStep["missing"] = [];
  const followUpQuestions: string[] = [];
  const lang = opts.detectedLanguage;

  if (opts.crops.length === 0) {
    missing.push("crop");
    followUpQuestions.push(
      lang === "Marathi"
        ? "कृपया कोणत्या पिकाची समस्या आहे ते सांगा (उदा. टोमॅटो, कांदा, गहू)."
        : lang === "Hindi"
          ? "कृपया बताएं कि यह समस्या किस फसल में है (जैसे टमाटर, प्याज, गेहूं)।"
          : "Which crop is affected (e.g., tomato, onion, wheat)?"
    );
  }

  if (!opts.hasPhoto) {
    missing.push("photo");
    followUpQuestions.push(
      lang === "Marathi"
        ? "तपासणीसाठी कृपया दिवसाच्या उजेडात घेतलेला पानाचा स्पष्ट फोटो अपलोड करा."
        : lang === "Hindi"
          ? "जांच के लिए कृपया दिन की रोशनी में पत्ती की साफ फोटो अपलोड करें।"
          : "Please upload a clear daylight photo of the affected leaf or plant part."
    );
  }

  if (!opts.hasOnsetDate) {
    missing.push("symptom_onset");
    followUpQuestions.push(
      lang === "Marathi"
        ? "ही लक्षणे कधीपासून दिसू लागली आहेत आणि किती क्षेत्रावर पसरली आहेत?"
        : lang === "Hindi"
          ? "ये लक्षण कब से दिख रहे हैं और कितने हिस्से में फैले हैं?"
          : "When did these symptoms start, and how much of the plot is affected?"
    );
  }

  if (missing.length === 0) return null;

  return {
    missing,
    followUpQuestions,
    nextRoute: !opts.hasPhoto ? "/app/scanner" : "/app/consultation",
    requiresPhoto: !opts.hasPhoto,
  };
}
