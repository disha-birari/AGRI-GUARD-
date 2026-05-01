// Multilingual NLP (Natural Language Processing) Intent Classifier & Entity Extractor
// Designed for Indian Agricultural queries across Marathi, Hindi, and English (including Romanized Hinglish/Marathlish)

export type FarmerIntent =
  | "DIAGNOSIS_AND_TREATMENT"
  | "WEATHER_AND_SPRAY_SAFETY"
  | "MARKET_PRICE_AND_MANDI"
  | "MACHINERY_RENTAL"
  | "DIRECT_FARM_SELLING"
  | "INSURANCE_CLAIM"
  | "IRRIGATION_AND_WATER"
  | "OCR_AND_SOIL_CARD"
  | "GENERAL_INQUIRY";

export interface NLPEntity {
  crops: string[];
  symptoms: string[];
  locations: string[];
  chemicals: string[];
  urgency: "high" | "medium" | "low";
}

export interface NLPAnalysisResult {
  intent: FarmerIntent;
  confidence: number;
  detectedLanguage: "Marathi" | "Hindi" | "English";
  entities: NLPEntity;
  cleanedTokens: string[];
  suggestedRoute?: string;
  actionLabel?: string;
}

const INDIAN_STOPWORDS = new Set([
  "आहे", "काय", "करावे", "कसे", "कोणती", "द्यावे", "टाकावे", "का", "वर", "मध्ये", "व", "आणि", "या", "ती",
  "है", "क्या", "करें", "कैसे", "कौनसा", "की", "का", "के", "में", "पर", "और", "से",
  "what", "is", "how", "to", "for", "the", "in", "on", "and", "or", "a", "an", "should", "i", "do"
]);

const CROP_DICTIONARY: Record<string, string> = {
  "tomato": "Tomato", "टमाटर": "Tomato", "टोमॅटो": "Tomato", "tamatar": "Tomato", "tamato": "Tomato", "टोमॅटोवर": "Tomato",
  "onion": "Onion", "कांदा": "Onion", "कांद्या": "Onion", "कांद्यावर": "Onion", "प्याज": "Onion", "kanda": "Onion", "pyaj": "Onion", "kandyavar": "Onion",
  "wheat": "Wheat", "गहू": "Wheat", "गव्हा": "Wheat", "गव्हावर": "Wheat", "गेहूं": "Wheat", "gahu": "Wheat", "gehun": "Wheat",
  "chilli": "Chilli", "मिरची": "Chilli", "मिरचीवर": "Chilli", "मिर्च": "Chilli", "mirchi": "Chilli",
  "potato": "Potato", "बटाटा": "Potato", "बटाट्यावर": "Potato", "आलू": "Potato", "batata": "Potato", "aalu": "Potato",
  "cotton": "Cotton", "कापूस": "Cotton", "कापसावर": "Cotton", "कपास": "Cotton", "kapus": "Cotton", "kapaas": "Cotton",
  "soybean": "Soybean", "सोयाबीन": "Soybean", "soya": "Soybean",
  "rice": "Rice", "paddy": "Rice", "भात": "Rice", "धान": "Rice",
  "grape": "Grapes", "grapes": "Grapes", "द्राक्ष": "Grapes", "अंगूर": "Grapes",
  "sugarcane": "Sugarcane", "ऊस": "Sugarcane", "गन्ना": "Sugarcane"
};

const LOCATION_DICTIONARY: Record<string, string> = {
  "nashik": "Nashik", "नाशिक": "Nashik",
  "lasalgaon": "Lasalgaon", "लासलगाव": "Lasalgaon",
  "pimpalgaon": "Pimpalgaon", "पिंपळगाव": "Pimpalgaon",
  "vashi": "Vashi APMC", "वाशी": "Vashi APMC",
  "pune": "Pune", "पुणे": "Pune",
  "igatpuri": "Igatpuri", "इगतपुरी": "Igatpuri",
  "dindori": "Dindori", "दिंडोरी": "Dindori",
  "sinnar": "Sinnar", "सिन्नर": "Sinnar",
  "niphad": "Niphad", "निफाड": "Niphad",
  "ozar": "Ozar", "ओझर": "Ozar",
  "nagpur": "Nagpur", "नागपूर": "Nagpur",
  "mumbai": "Mumbai", "मुंबई": "Mumbai",
  "delhi": "Delhi", "azadpur": "Azadpur Mandi", "दिल्ली": "Delhi",
  "maharashtra": "Maharashtra", "महाराष्ट्र": "Maharashtra",
  "punjab": "Punjab", "पंजाब": "Punjab",
  "gujarat": "Gujarat", "गुजरात": "Gujarat"
};

const CHEMICAL_DICTIONARY: Record<string, string> = {
  "mancozeb": "Mancozeb 75% WP", "मॅन्कोझेब": "Mancozeb 75% WP", "मॅनकोझेब": "Mancozeb 75% WP", "मैंकोजेब": "Mancozeb 75% WP",
  "ridomil": "Ridomil Gold (Metalaxyl+Mancozeb)", "रिडोमिल": "Ridomil Gold", "metalaxyl": "Metalaxyl-M",
  "propiconazole": "Propiconazole 25% EC", "tilt": "Tilt (Propiconazole)", "प्रोपिकोनाझोल": "Propiconazole",
  "imidacloprid": "Imidacloprid 17.8% SL", "confidor": "Confidor",
  "fipronil": "Fipronil 5% SC", "फिप्रोनिल": "Fipronil 5% SC",
  "hexaconazole": "Hexaconazole 5% EC", "हेक्झाकोनॅझोल": "Hexaconazole 5% EC",
  "tebuconazole": "Tebuconazole 25.9% EC", "folicur": "Folicur",
  "azoxystrobin": "Azoxystrobin 23% SC", "amistar": "Amistar",
  "chlorothalonil": "Chlorothalonil 75% WP",
  "carbendazim": "Carbendazim 50% WP", "कार्बेन्डाझिम": "Carbendazim 50% WP",
  "tricyclazole": "Tricyclazole 75% WP",
  "trichoderma": "Trichoderma viride", "ट्रायकोडर्मा": "Trichoderma viride",
  "neem": "Neem Oil / Azadirachtin", "नीम": "Neem Oil", "कडुनिंब": "Neem Oil",
  "jeevamrutha": "Jeevamrutha", "जिवामृत": "Jeevamrutha", "जीवामृत": "Jeevamrutha",
  "panchagavya": "Panchagavya", "पंचगव्य": "Panchagavya",
  "dashaparni": "Dashaparni Ark", "दशपर्णी": "Dashaparni Ark",
  "19:19:19": "19:19:19 Water Soluble NPK", "npk": "NPK Fertilizer", "urea": "Urea", "यूरिया": "Urea",
  "sulfur": "Wettable Sulfur 80% WP", "गंधक": "Wettable Sulfur"
};

const INTENT_KEYWORDS: Record<FarmerIntent, string[]> = {
  DIAGNOSIS_AND_TREATMENT: [
    "करपा", "रोग", "औषध", "फवारणी", "डाग", "पिवळी", "मावा", "तुडतुडे", "कीड", "अळी", "तांबेरा",
    "बीमारी", "दवा", "छिड़काव", "धब्बा", "पीली", "माहू", "इल्ली", "झुलसा", "कीटनाशक",
    "spray", "disease", "medicine", "fungicide", "pesticide", "blight", "spots", "yellow", "curl", "remedy"
  ],
  WEATHER_AND_SPRAY_SAFETY: [
    "पाऊस", "हवामान", "वारा", "ऊन", "ढग", "फवारणी वेळ",
    "बारिश", "मौसम", "हवा", "धूप", "बादल", "छिड़काव का समय",
    "rain", "weather", "forecast", "wind", "spray time", "cloudy", "temperature"
  ],
  MARKET_PRICE_AND_MANDI: [
    "भाव", "दर", "बाजार", "मार्केट", "मंडी", "किंमत", "विक्री",
    "दाम", "रेट", "बाजार भाव", "मंडी रेट", "बिक्री",
    "price", "rate", "mandi", "market", "apmc", "sell", "earning"
  ],
  MACHINERY_RENTAL: [
    "ट्रॅक्टर", "रोटाव्हेटर", "ड्रोन", "भाड्याने", "मशीन", "यंत्र",
    "ट्रैक्टर", "किराये", "ड्रोन स्प्रेयर", "मशीनरी",
    "tractor", "drone", "rent", "harvester", "rotavator", "machinery"
  ],
  DIRECT_FARM_SELLING: [
    "थेट विक्री", "ग्राहक", "सोसायटी", "किचन",
    "सीधी बिक्री", "ग्राहक", "किचन",
    "direct sell", "consumer", "society", "pre-order", "kitchen"
  ],
  INSURANCE_CLAIM: [
    "विमा", "नुकसान", "गारपीट", "भरपाई", "दावा", "पीएमएफबीवाय",
    "बीमा", "नुकसान", "ओलावृष्टि", "मुआवजा", "क्लेम",
    "insurance", "loss", "hailstorm", "flood", "pmfby", "compensation", "claim"
  ],
  IRRIGATION_AND_WATER: [
    "ठिबक", "पाणी", "सिंचन", "मोटार", "ड्रिप",
    "ड्रिप", "पानी", "सिंचाई",
    "drip", "irrigation", "water", "schedule", "liters"
  ],
  OCR_AND_SOIL_CARD: [
    "माती परीक्षण", "मृदा आरोग्य", "लेबल", "बॉटल",
    "मृदा स्वास्थ्य कार्ड", "मिट्टी जांच", "दवा की बोतल",
    "soil health card", "soil test", "ocr", "label", "dosage label", "ph"
  ],
  GENERAL_INQUIRY: ["शेती", "कृषी", "सल्ला", "krishi", "kisan", "help"]
};

export class NLPEngine {
  public tokenize(text: string): string[] {
    return text
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .split(/\s+/)
      .filter(w => w.length > 1 && !INDIAN_STOPWORDS.has(w));
  }

  public detectLanguage(text: string): "Marathi" | "Hindi" | "English" {
    const hasDevanagari = /[\u0900-\u097F]/.test(text);
    if (!hasDevanagari) return "English";

    const marathiMarkers = ["आहे", "करावे", "कोणती", "पडली", "झाली", "कांद्यावरील", "टोमॅटोची", "गव्हावरील", "फवारावे"];
    const isMarathi = marathiMarkers.some(m => text.includes(m));
    return isMarathi ? "Marathi" : "Hindi";
  }

  public extractEntities(text: string): NLPEntity {
    const lower = text.toLowerCase();
    const detectedCrops: string[] = [];
    const detectedSymptoms: string[] = [];
    const detectedLocations: string[] = [];
    const detectedChemicals: string[] = [];

    Object.keys(CROP_DICTIONARY).forEach(key => {
      if (lower.includes(key) && !detectedCrops.includes(CROP_DICTIONARY[key])) {
        detectedCrops.push(CROP_DICTIONARY[key]);
      }
    });

    Object.keys(LOCATION_DICTIONARY).forEach(key => {
      if (lower.includes(key) && !detectedLocations.includes(LOCATION_DICTIONARY[key])) {
        detectedLocations.push(LOCATION_DICTIONARY[key]);
      }
    });

    Object.keys(CHEMICAL_DICTIONARY).forEach(key => {
      if (lower.includes(key) && !detectedChemicals.includes(CHEMICAL_DICTIONARY[key])) {
        detectedChemicals.push(CHEMICAL_DICTIONARY[key]);
      }
    });

    const symptomList = [
      "blight", "yellow", "curl", "spots", "thrips", "rust", "rot", "mildew",
      "करपा", "पिवळी", "चुरडा", "डाग", "मावा", "तांबेरा", "भुरी", "झुलसा", "थ्रिप्स"
    ];
    symptomList.forEach(s => {
      if (lower.includes(s) && !detectedSymptoms.includes(s)) {
        detectedSymptoms.push(s);
      }
    });

    let urgency: "high" | "medium" | "low" = "medium";
    if (
      lower.includes("तातडीने") ||
      lower.includes("लगेच") ||
      lower.includes("urgent") ||
      lower.includes("तुरंत") ||
      lower.includes("emergency") ||
      lower.includes("गंभीर")
    ) {
      urgency = "high";
    }

    return {
      crops: detectedCrops.length > 0 ? detectedCrops : ["General"],
      symptoms: detectedSymptoms,
      locations: detectedLocations,
      chemicals: detectedChemicals,
      urgency
    };
  }

  public classifyIntent(query: string): NLPAnalysisResult {
    const tokens = this.tokenize(query);
    const lang = this.detectLanguage(query);
    const entities = this.extractEntities(query);

    const intentScores: Record<FarmerIntent, number> = {
      DIAGNOSIS_AND_TREATMENT: 0,
      WEATHER_AND_SPRAY_SAFETY: 0,
      MARKET_PRICE_AND_MANDI: 0,
      MACHINERY_RENTAL: 0,
      DIRECT_FARM_SELLING: 0,
      INSURANCE_CLAIM: 0,
      IRRIGATION_AND_WATER: 0,
      OCR_AND_SOIL_CARD: 0,
      GENERAL_INQUIRY: 0.1
    };

    (Object.keys(INTENT_KEYWORDS) as FarmerIntent[]).forEach(intent => {
      const keywords = INTENT_KEYWORDS[intent];
      keywords.forEach(kw => {
        if (query.toLowerCase().includes(kw.toLowerCase())) {
          intentScores[intent] += 2.0;
        }
      });
      tokens.forEach(tok => {
        if (keywords.some(k => k.toLowerCase().includes(tok))) {
          intentScores[intent] += 1.0;
        }
      });
    });

    let topIntent: FarmerIntent = "GENERAL_INQUIRY";
    let maxScore = 0;

    (Object.keys(intentScores) as FarmerIntent[]).forEach(intent => {
      if (intentScores[intent] > maxScore) {
        maxScore = intentScores[intent];
        topIntent = intent;
      }
    });

    const routeMap: Partial<Record<FarmerIntent, { route: string; label: string }>> = {
      DIAGNOSIS_AND_TREATMENT: { route: "/app/scanner", label: "Open Digital Doctor Scanner" },
      WEATHER_AND_SPRAY_SAFETY: { route: "/app/weather", label: "Check 6-Hour Spray Window" },
      MARKET_PRICE_AND_MANDI: { route: "/app/markets", label: "View Live Mandi-Pro Rates" },
      MACHINERY_RENTAL: { route: "/app/machinery", label: "Rent Farm Machinery" },
      DIRECT_FARM_SELLING: { route: "/app/direct", label: "Open Kisan-to-Kitchen Direct" },
      INSURANCE_CLAIM: { route: "/app/insurance", label: "Estimate PMFBY Claim" },
      IRRIGATION_AND_WATER: { route: "/app/irrigation", label: "Open Smart Drip Ledger" },
      OCR_AND_SOIL_CARD: { route: "/app/ocr", label: "Open OCR Label & Soil Reader" }
    };

    const confidence = Math.min(0.99, Number((0.6 + (maxScore * 0.08)).toFixed(2)));
    const action = routeMap[topIntent];

    return {
      intent: topIntent,
      confidence,
      detectedLanguage: lang,
      entities,
      cleanedTokens: tokens,
      suggestedRoute: action?.route,
      actionLabel: action?.label
    };
  }
}

export const nlpEngine = new NLPEngine();
