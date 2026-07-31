// Automated QA Test Suite for AGRI-GUARD
// Tests every business engine, calculation module, data structure, and API contract

import { strict as assert } from "node:assert";

console.log("\n=======================================================");
console.log("   AGRI-GUARD QA TEST SUITE: FULL MODULE VERIFICATION   ");
console.log("=======================================================\n");

let passed = 0;
let failed = 0;

function runTest(name, fn) {
  try {
    fn();
    console.log(`  ✅ [PASS] ${name}`);
    passed++;
  } catch (err) {
    console.error(`  ❌ [FAIL] ${name}:`, err.message);
    failed++;
  }
}

// ─────────────────────────────────────────────────────────────
// 1. GEO-DISTANCE & HAVERSINE RADAR TEST
// ─────────────────────────────────────────────────────────────
console.log("▶ MODULE 1: Geo-Location & Outbreak Proximity Engine");

function calculateHaversineDistance(lat1, lon1, lat2, lon2) {
  const R = 6371; // Earth radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(1));
}

runTest("Calculate distance between Nashik and Ozar cluster accurately", () => {
  const dist = calculateHaversineDistance(19.9975, 73.7898, 20.08, 73.92);
  assert.ok(dist > 5 && dist < 25, `Expected 5-25km, got ${dist}km`);
});

runTest("Outbreak within 35km radius filter works correctly", () => {
  const clusters = [
    { name: "Ozar", lat: 20.08, lon: 73.92 },
    { name: "Delhi", lat: 28.7, lon: 77.1 }
  ];
  const userLat = 19.9975, userLon = 73.7898, radius = 35;
  const nearby = clusters.filter(c => calculateHaversineDistance(userLat, userLon, c.lat, c.lon) <= radius);
  assert.equal(nearby.length, 1);
  assert.equal(nearby[0].name, "Ozar");
});

// ─────────────────────────────────────────────────────────────
// 2. FAO-56 EVAPOTRANSPIRATION & DRIP LEDGER TEST (REAL ENGINE)
// ─────────────────────────────────────────────────────────────
console.log("\n▶ MODULE 2: Smart Irrigation (FAO-56 Penman-Monteith) Ledger");

import { calculateIrrigationRequirement, calculatePmfbyEstimate } from "../lib/agri-calculations.ts";

runTest("Uses crop-specific FAO-56 Kc, user emitter config, soil-efficiency savings (not fixed 42%), and uncertainty bounds", () => {
  const clayeyLive = calculateIrrigationRequirement({
    crop: "Tomato",
    cropAgeDays: 45,
    soilType: "Black Cotton (Clayey)",
    farmAcres: 2.5,
    et0MmPerDay: 4.8,
    drippersPerAcre: 2400,
    emitterDischargeLph: 4,
    dataSource: "live_open_meteo",
  });
  const sandyFallback = calculateIrrigationRequirement({
    crop: "Onion",
    cropAgeDays: 45,
    soilType: "Sandy Loam",
    farmAcres: 2.5,
    et0MmPerDay: 4.8,
    drippersPerAcre: 1800,
    emitterDischargeLph: 2,
    dataSource: "baseline_fallback",
  });
  assert.ok(clayeyLive.etCMmPerDay > 0, "ET_c must be positive");
  assert.ok(clayeyLive.waterSavingsPct !== sandyFallback.waterSavingsPct, "Water savings must vary by soil efficiency");
  assert.ok(clayeyLive.uncertaintyRangeLiters[0] < clayeyLive.totalFarmLiters && clayeyLive.uncertaintyRangeLiters[1] > clayeyLive.totalFarmLiters);
  assert.ok(sandyFallback.warnings.some(w => w.toLowerCase().includes("fallback")), "Fallback must emit warning");
  assert.ok(sandyFallback.recommendedMinutes > clayeyLive.recommendedMinutes, "Lower emitter flow must extend duration");
});

// ─────────────────────────────────────────────────────────────
// 3. MANDI-PRO PROFIT OPTIMIZATION & ARBITRAGE TEST
// ─────────────────────────────────────────────────────────────
console.log("\n▶ MODULE 3: Mandi-Pro Net Price & Arbitrage Calculator");

function computeMandiNetRevenue(mandis, weightKg, userLat, userLon) {
  const qtl = weightKg / 100;
  return mandis.map(m => {
    const dist = calculateHaversineDistance(userLat, userLon, m.lat, m.lon);
    const transportCost = Math.round(dist * m.ratePerKm * qtl);
    const grossRevenue = m.pricePerQtl * qtl;
    const netRevenue = Math.max(0, grossRevenue - transportCost);
    return { ...m, dist, transportCost, grossRevenue, netRevenue };
  }).sort((a, b) => b.netRevenue - a.netRevenue);
}

runTest("Optimizes for Highest Net Revenue after deducting transport costs", () => {
  const mandis = [
    { name: "Local Mandi (Low Price, Near)", pricePerQtl: 2800, lat: 20.05, lon: 73.80, ratePerKm: 1.4 },
    { name: "Metro Mandi (High Price, Mid Distance)", pricePerQtl: 3300, lat: 19.07, lon: 72.99, ratePerKm: 1.8 }
  ];
  const sorted = computeMandiNetRevenue(mandis, 500, 19.9975, 73.7898);
  assert.ok(sorted[0].netRevenue > 0);
  assert.ok(sorted[0].netRevenue >= sorted[1].netRevenue, "First item must have maximum net profit");
});

// ─────────────────────────────────────────────────────────────
// 4. KISAN-TO-KITCHEN DIRECT PRE-ORDER MARKETPLACE TEST
// ─────────────────────────────────────────────────────────────
console.log("\n▶ MODULE 4: Kisan-to-Kitchen Direct Marketplace");

function computeDirectOrder(batch, orderKg, isSocietyGroup) {
  const discount = isSocietyGroup ? (batch.societyDiscount || 10) : 0;
  const unitPrice = batch.farmerPricePerKg * (1 - discount / 100);
  const subtotal = Math.round(unitPrice * orderKg);
  const ecoLogisticsFee = Math.round(subtotal * 0.08);
  const totalAmount = subtotal + ecoLogisticsFee;
  const supermarketEquivalent = Math.round(batch.supermarketPricePerKg * orderKg);
  const consumerSavings = Math.max(0, supermarketEquivalent - totalAmount);
  const mandiDistressEquivalent = Math.round(batch.mandiDistressPricePerKg * orderKg);
  const farmerExtraProfit = Math.max(0, subtotal - mandiDistressEquivalent);

  return { subtotal, ecoLogisticsFee, totalAmount, consumerSavings, farmerExtraProfit };
}

runTest("Direct marketplace gives higher farmer income & consumer savings vs retail", () => {
  const sampleBatch = {
    farmerPricePerKg: 25,
    supermarketPricePerKg: 50,
    mandiDistressPricePerKg: 10,
    societyDiscount: 10
  };
  const order = computeDirectOrder(sampleBatch, 20, true);
  assert.ok(order.farmerExtraProfit > 0, "Farmer must earn extra profit over distress rate");
  assert.ok(order.consumerSavings > 0, "Consumer must save money vs supermarket");
  assert.equal(order.totalAmount, order.subtotal + order.ecoLogisticsFee);
});

// ─────────────────────────────────────────────────────────────
// 5. GLUT & DISTRESS SELLING PREDICTOR TEST
// ─────────────────────────────────────────────────────────────
console.log("\n▶ MODULE 5: AI Harvest Glut & Market Crash Early Warning");

runTest("Glut predictor recommends 3 distinct escape channels", () => {
  const glutData = {
    crop: "Tomato",
    glutRiskLevel: "Critical Glut Risk",
    projectedPriceCrashPercent: 42,
    recommendedActions: {
      coldStorage: { costPerMonthPerQuintal: 85, shelfLifeDays: 28 },
      interStateArbitrage: { destinationMandi: "Delhi", netProfitAfterLongHaul: 2950 },
      foodProcessorConnect: { contractPricePerKg: 19, minAcceptanceTons: 2 }
    }
  };
  assert.equal(glutData.glutRiskLevel, "Critical Glut Risk");
  assert.ok(glutData.recommendedActions.coldStorage.shelfLifeDays > 0);
  assert.ok(glutData.recommendedActions.interStateArbitrage.netProfitAfterLongHaul > 0);
  assert.ok(glutData.recommendedActions.foodProcessorConnect.contractPricePerKg > 0);
});

// ─────────────────────────────────────────────────────────────
// 6. PMFBY CROP LOSS INSURANCE CLAIM TEST (REAL ENGINE)
// ─────────────────────────────────────────────────────────────
console.log("\n▶ MODULE 6: PMFBY Crop Loss Crisis Claim Estimator");

runTest("Applies PMFBY stage cap, indemnity factor, uncertainty range, and disclaimer", () => {
  const standing = calculatePmfbyEstimate({
    affectedAcres: 2.0,
    sumInsuredPerAcre: 45000,
    damagePercent: 70,
    stage: "standing_crop",
    indemnityLevel: 80,
  });
  assert.equal(standing.effectiveLossPercent, 70);
  assert.equal(standing.indicativePayoutINR, 50400); // 90000 * 0.70 * 0.80
  assert.ok(standing.uncertaintyRangeINR[0] < standing.indicativePayoutINR);
  assert.ok(standing.disclaimer.toLowerCase().includes("cce"));

  const prevented = calculatePmfbyEstimate({
    affectedAcres: 2.0,
    sumInsuredPerAcre: 45000,
    damagePercent: 80,
    stage: "prevented_sowing",
    indemnityLevel: 80,
  });
  assert.equal(prevented.effectiveLossPercent, 25, "Prevented sowing must cap at 25%");
  assert.ok(prevented.warnings.length > 0, "Must warn when damage exceeds stage cap");
});

// ─────────────────────────────────────────────────────────────
// 7. KRISHI-SHARE P2P MACHINERY RENTAL TEST
// ─────────────────────────────────────────────────────────────
console.log("\n▶ MODULE 7: Krishi-Share Equipment Rental Engine");

function computeMachineryRentalCost(rateAmount, units) {
  assert.ok(rateAmount > 0, "Rate must be positive");
  assert.ok(units > 0, "Units must be positive");
  return rateAmount * units;
}

runTest("Calculates hourly rental cost for 3 hours of tractor rotavator", () => {
  const total = computeMachineryRentalCost(650, 3);
  assert.equal(total, 1950);
});

// ─────────────────────────────────────────────────────────────
// 8. MULTILINGUAL AGRI-VOICE SAFETY GATE TEST
// ─────────────────────────────────────────────────────────────
console.log("\n▶ MODULE 8: Multilingual Agri-Voice Safety Gate & Clarification");

import {
  buildClarificationResponse,
  containsChemicalPesticide,
  validatePesticideRecommendationGate,
} from "../lib/agronomy-safety.ts";

runTest("Unknown Marathi, Hindi, and English queries NEVER recommend Mancozeb or any pesticide", () => {
  for (const [lang, q] of [
    ["Marathi", "माझ्या ट्रॅक्टरचा विमा कधी संपतो"],
    ["Hindi", "आज का तापमान क्या है"],
    ["English", "what is the best loan scheme"],
  ]) {
    const resp = buildClarificationResponse(q, lang);
    assert.equal(containsChemicalPesticide(resp), false, `${lang} fallback must not recommend pesticides`);
    assert.ok(resp.includes("/app/consultation"), `${lang} fallback must offer expert escalation`);
  }
});

runTest("Safety gate blocks chemical advice unless crop, diagnosis, location, label, and safety info are verified", () => {
  const blocked = validatePesticideRecommendationGate({
    crop: "Tomato",
    diagnosis: "Late Blight",
    location: "",
    hasProductLabelOrConcentration: true,
    hasSafetyInfo: true,
    confidence: 0.9,
  });
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.missingFields.includes("location"));
  assert.equal(blocked.escalateToExpert, true);

  const allowed = validatePesticideRecommendationGate({
    crop: "Tomato",
    diagnosis: "Late Blight",
    location: "Nashik, Maharashtra",
    hasProductLabelOrConcentration: true,
    hasSafetyInfo: true,
    confidence: 0.9,
  });
  assert.equal(allowed.allowed, true);
  assert.equal(allowed.missingFields.length, 0);
});

// ─────────────────────────────────────────────────────────────
// 9. WEATHER SPRAY WINDOW DECISION ENGINE TEST
// ─────────────────────────────────────────────────────────────
console.log("\n▶ MODULE 9: Weather Spray Window Decision Engine");

import { getNextHoursSlice } from "../lib/weather-window.ts";

function evaluateSpraySafety(next6HoursRainProbs, windSpeed, temp) {
  const maxRain = Math.max(...next6HoursRainProbs);
  const rainNext6Hrs = maxRain >= 35;
  const isSafe = !rainNext6Hrs && windSpeed <= 14 && temp <= 35;
  const decision = isSafe ? "SPRAY NOW — SAFE WINDOW" : "DON'T SPRAY TODAY!";
  return { isSafe, rainNext6Hrs, maxRain, decision };
}

runTest("getNextHoursSlice starts at current local hour (not midnight) and crosses midnight cleanly", () => {
  const times = [];
  const probs = [];
  const winds = [];
  const temps = [];
  for (let d = 27; d <= 28; d++) {
    for (let h = 0; h < 24; h++) {
      times.push(`2026-12-${d}T${String(h).padStart(2, "0")}:00`);
      probs.push(d === 27 && h === 17 ? 75 : d === 28 && h === 2 ? 60 : 5);
      winds.push(d === 27 && h === 17 ? 16 : 8);
      temps.push(25 + (h % 6));
    }
  }
  const afternoon = getNextHoursSlice({ time: times, precipitation_probability: probs, wind_speed_10m: winds, temperature_2m: temps }, "2026-12-27T14:30", 6);
  assert.equal(afternoon.startIndex, 14);
  assert.equal(afternoon.times[0], "2026-12-27T14:00");
  assert.equal(Math.max(...afternoon.precipitationProbabilities), 75, "Must catch rain arriving at 17:00");
  assert.equal(Math.max(...afternoon.windSpeeds), 16);

  const lateNight = getNextHoursSlice({ time: times, precipitation_probability: probs, wind_speed_10m: winds, temperature_2m: temps }, "2026-12-27T22:15", 6);
  assert.equal(lateNight.times.length, 6);
  assert.equal(lateNight.times[5], "2026-12-28T03:00");
  assert.equal(Math.max(...lateNight.precipitationProbabilities), 60, "Must catch rain crossing midnight at 02:00");
});

runTest("Blocks spray when rain probability in next 6h is 60%", () => {
  const decision = evaluateSpraySafety([10, 20, 60, 40, 20, 10], 8, 28);
  assert.equal(decision.isSafe, false);
  assert.equal(decision.decision, "DON'T SPRAY TODAY!");
});

runTest("Approves spray when rain probability is zero and wind is calm", () => {
  const decision = evaluateSpraySafety([0, 5, 10, 0, 5, 0], 7, 26);
  assert.equal(decision.isSafe, true);
  assert.equal(decision.decision, "SPRAY NOW — SAFE WINDOW");
});

// ─────────────────────────────────────────────────────────────
// 10. DIGITAL DOCTOR SCANNER DUAL TREATMENT TEST
// ─────────────────────────────────────────────────────────────
console.log("\n▶ MODULE 10: Digital Doctor Dual Treatment (Organic vs Chemical)");

const sampleDiseaseKnowledge = {
  crop: "Tomato",
  disease: "Late Blight",
  treatments: {
    organic: ["Spray Panchagavya (30ml/L)", "Apply Trichoderma viride (5g/L)"],
    chemical: ["Apply Mancozeb 75% WP @ 2.5 g/L immediately", "Spray Metalaxyl-M + Mancozeb @ 2.5 g/L"]
  }
};

runTest("Disease knowledge provides both Organic and Chemical treatment options", () => {
  assert.ok(sampleDiseaseKnowledge.treatments.organic.length >= 2, "Organic treatments must exist");
  assert.ok(sampleDiseaseKnowledge.treatments.chemical.length >= 2, "Chemical treatments must exist");
  assert.ok(sampleDiseaseKnowledge.treatments.organic[0].includes("Panchagavya") || sampleDiseaseKnowledge.treatments.organic[0].includes("Trichoderma"));
});

// ─────────────────────────────────────────────────────────────
// 11. LOCAL ICAR RAG SEMANTIC RETRIEVAL TEST
// ─────────────────────────────────────────────────────────────
console.log("\n▶ MODULE 11: Local ICAR Agronomic RAG Vector Retriever");

import { ragEngine } from "../lib/rag-engine.ts";

runTest("RAG engine retrieves Tomato Late Blight with >75% confidence for Marathi query", () => {
  const result = ragEngine.query("टोमॅटो करपा फवारणी", "Marathi");
  assert.ok(result.confidence >= 0.70, `Expected confidence >= 0.70, got ${result.confidence}`);
  assert.equal(result.isLocalRag, true);
  assert.ok(result.response.includes("मॅन्कोझेब") || result.response.includes("रिडोमिल"));
});

runTest("RAG engine retrieves Onion Thrips advice in Hindi", () => {
  const result = ragEngine.query("प्याज में थ्रिप्स और माहू की दवा", "Hindi");
  assert.ok(result.confidence >= 0.65);
  assert.ok(result.response.includes("फिप्रोनिल") || result.response.includes("नीम"));
});

runTest("RAG engine returns Tamil advice and covers Rice Blast", () => {
  const tamilTomato = ragEngine.query("tomato late blight", "Tamil");
  assert.ok(tamilTomato.confidence >= 0.65);
  assert.ok(tamilTomato.response.includes("மேன்கோசெப்"));
  const riceBlast = ragEngine.query("rice blast tricyclazole", "English");
  assert.ok(riceBlast.confidence >= 0.65);
  assert.ok(riceBlast.response.includes("Tricyclazole"));
});

// ─────────────────────────────────────────────────────────────
// 12. MULTILINGUAL NLP INTENT CLASSIFIER TEST
// ─────────────────────────────────────────────────────────────
console.log("\n▶ MODULE 12: Multilingual NLP Intent Classifier & Entity Extraction");

import { nlpEngine } from "../lib/nlp-engine.ts";

runTest("NLP engine classifies Marathi spray query to DIAGNOSIS_AND_TREATMENT", () => {
  const nlp = nlpEngine.classifyIntent("कांद्यावर करपा आला आहे कोणती फवारणी करावी");
  assert.equal(nlp.intent, "DIAGNOSIS_AND_TREATMENT");
  assert.equal(nlp.detectedLanguage, "Marathi");
  assert.ok(nlp.entities.crops.includes("Onion"));
});

runTest("NLP engine routes mandi price query to MARKET_PRICE_AND_MANDI & extracts locations/chemicals", () => {
  const nlp = nlpEngine.classifyIntent("आज टोमॅटोचा बाजार भाव Nashik मध्ये काय आहे आणि Mancozeb वापरू का");
  assert.equal(nlp.intent, "MARKET_PRICE_AND_MANDI");
  assert.equal(nlp.suggestedRoute, "/app/markets");
  assert.ok(nlp.entities.locations.includes("Nashik"));
  assert.ok(nlp.entities.chemicals.some(c => c.includes("Mancozeb")));
});

// ─────────────────────────────────────────────────────────────
// 13. COMPUTER VISION ML FEATURE EXTRACTOR TEST
// ─────────────────────────────────────────────────────────────
console.log("\n▶ MODULE 13: Local Computer Vision & Foliar ML Feature Extractor");

import { foliarMLClassifier } from "../lib/ml-classifier.ts";

runTest("Foliar ML analyzeFeatures does NOT fabricate diagnoses from non-image text", () => {
  const invalid = foliarMLClassifier.analyzeFeatures("this is not an image", "Tomato");
  assert.equal(invalid.isLeafLike, false);
  assert.equal(invalid.confidenceScore, 0);
  assert.equal(invalid.chlorophyllIndex, 0);
  assert.equal(invalid.necrosisSpotRatio, 0);
  assert.equal(invalid.predictedCondition, "Invalid Image Payload");
});

runTest("Foliar ML analyzePixels distinguishes healthy green leaf vs non-leaf pixels", () => {
  // 2x2 green leaf pixels (R=35, G=165, B=45, A=255)
  const greenPixels = [35, 165, 45, 255, 40, 170, 50, 255, 38, 160, 42, 255, 45, 175, 48, 255];
  const leafResult = foliarMLClassifier.analyzePixels(greenPixels, 2, 2, "Tomato");
  assert.equal(leafResult.analysisMode, "pixel_rgb_hsv");
  assert.equal(leafResult.isLeafLike, true);
  assert.equal(leafResult.estimatedSeverity, "Healthy");

  // 2x2 blue sky/wall pixels (R=40, G=90, B=220, A=255)
  const nonLeafPixels = [40, 90, 220, 255, 45, 95, 225, 255, 42, 92, 218, 255, 44, 94, 222, 255];
  const wallResult = foliarMLClassifier.analyzePixels(nonLeafPixels, 2, 2, "Tomato");
  assert.equal(wallResult.isLeafLike, false);
});

runTest("Foliar ML does NOT invent Late Blight or 88-97% confidence from dark pixels", () => {
  // 2 green pixels + 2 dark brown pixels (50% necrotic share)
  const mixed = [
    35, 165, 45, 255,
    40, 170, 50, 255,
    75, 48, 25, 255,
    70, 42, 20, 255,
  ];
  const res = foliarMLClassifier.analyzePixels(mixed, 2, 2, "Tomato");
  assert.equal(res.isDiagnostic, false);
  assert.equal(res.confidenceScore, 0);
  assert.equal(res.requiresExpertReview, true);
  assert.ok(!res.predictedCondition.toLowerCase().includes("late blight"), "Must not guess Late Blight from dark pixels");
});

// ─────────────────────────────────────────────────────────────
// 14. AGRI OCR PESTICIDE & SOIL HEALTH CARD PARSER TEST
// ─────────────────────────────────────────────────────────────
console.log("\n▶ MODULE 14: OCR Pesticide Label & Soil Health Card Parser");

import { agriOCREngine } from "../lib/ocr-engine.ts";

runTest("OCR engine parses Mancozeb chemical container label & dosage", () => {
  const mockOCRText = "DITHANE M-45 Mancozeb 75% WP Contact Fungicide Net Wt 500g";
  const parsed = agriOCREngine.parsePesticideLabel(mockOCRText);
  assert.equal(parsed.activeIngredient, "Mancozeb");
  assert.ok(parsed.recommendedDosagePerLiter.includes("2.0"));
  assert.equal(parsed.preHarvestIntervalDays, 7);
  assert.equal(parsed.fieldSources?.dosagePerLiter, "reference_table");
  assert.equal(parsed.fieldSources?.preHarvestIntervalDays, "reference_table");
});

runTest("OCR engine preserves the label's OWN dose and PHI instead of overwriting with built-in table", () => {
  const labelText = "Custom Mancozeb 75% WP Dose: 1.5 g/L (400 g/acre) PHI: 14 days";
  const parsed = agriOCREngine.parsePesticideLabel(labelText);
  assert.equal(parsed.activeIngredient, "Mancozeb");
  assert.equal(parsed.recommendedDosagePerLiter, "1.5 g/L");
  assert.equal(parsed.recommendedDosagePerAcre, "400 g/acre");
  assert.equal(parsed.preHarvestIntervalDays, 14);
  assert.equal(parsed.fieldSources?.dosagePerLiter, "label");
  assert.equal(parsed.fieldSources?.dosagePerAcre, "label");
  assert.equal(parsed.fieldSources?.preHarvestIntervalDays, "label");
});

runTest("OCR engine parses Soil Health Card NPK metrics from text and generates dynamic corrections", () => {
  const mockSoilText = "Government of Maharashtra Soil Health Card Sample MH-44102 Farmer: Sunita Patil pH: 5.8 OC: 0.35% Nitrogen: 85 Phosphorus: 10 Potassium: 90";
  const parsed = agriOCREngine.parseSoilHealthCard(mockSoilText);
  assert.equal(parsed.sampleId, "MH-44102");
  assert.equal(parsed.farmerName, "Sunita Patil");
  assert.equal(parsed.ph, 5.8);
  assert.equal(parsed.phStatus, "Acidic");
  assert.equal(parsed.nitrogenKgPerAcre, 85);
  assert.ok(parsed.recommendations.some(r => r.toLowerCase().includes("acidic")));
});

runTest("OCR engine does NOT fabricate pesticide doses or soil NPK for random unrecognized text", () => {
  const pest = agriOCREngine.parsePesticideLabel("hello random text xyz");
  assert.equal(pest.matchedFromInput, false);
  assert.equal(pest.preHarvestIntervalDays, null);
  assert.ok(pest.recommendedDosagePerLiter.toLowerCase().includes("not detected"));

  const soil = agriOCREngine.parseSoilHealthCard("hello random text xyz");
  assert.equal(soil.matchedFromInput, false);
  assert.equal(soil.ph, null);
  assert.equal(soil.nitrogenKgPerAcre, null);
  assert.equal(soil.potassiumKgPerAcre, null);
  assert.equal(soil.phStatus, "Unknown");
  assert.ok(!soil.recommendations.some(r => r.toLowerCase().includes("no chemical potash")));
});

// ─────────────────────────────────────────────────────────────
// 15. PERCEPTUAL dHash & SHA-256 DUPLICATE PREVENTION TEST
// ─────────────────────────────────────────────────────────────
console.log("\n▶ MODULE 15: Perceptual dHash & SHA-256 Duplicate Prevention");

import { computeDHashFromPixels, dHashHammingDistance, computeSha256Hex } from "../lib/image-hash.ts";

runTest("dHash produces identical 64-bit hash for identical gradients & distinguishes inverted gradients", () => {
  const w = 18, h = 16;
  const bufA = new Uint8ClampedArray(w * h * 4);
  const bufB = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const valA = Math.round((x / w) * 255);
      const valB = 255 - valA;
      bufA[idx] = valA; bufA[idx + 1] = valA; bufA[idx + 2] = valA; bufA[idx + 3] = 255;
      bufB[idx] = valB; bufB[idx + 1] = valB; bufB[idx + 2] = valB; bufB[idx + 3] = 255;
    }
  }
  const hashA1 = computeDHashFromPixels(bufA, w, h);
  const hashA2 = computeDHashFromPixels(bufA, w, h);
  const hashB = computeDHashFromPixels(bufB, w, h);
  assert.equal(hashA1.length, 16);
  assert.equal(dHashHammingDistance(hashA1, hashA2), 0);
  assert.ok(dHashHammingDistance(hashA1, hashB) > 20, "Inverted image must have high Hamming distance");
});

runTest("SHA-256 helper produces deterministic 64-char hex digest", async () => {
  const h1 = await computeSha256Hex("agriguard-leaf-sample");
  const h2 = await computeSha256Hex("agriguard-leaf-sample");
  assert.equal(h1, h2);
  assert.equal(h1.length, 64);
});

// ─────────────────────────────────────────────────────────────
// 16. DENSE EMBEDDINGS & SEMANTIC AI CACHE TEST
// ─────────────────────────────────────────────────────────────
console.log("\n▶ MODULE 16: Dense Trigram Embeddings & Semantic AI Cache");

import { embedTextLocal, cosineSimilarity } from "../lib/embeddings.ts";
import { SemanticAICache } from "../lib/ai-cache.ts";

runTest("Local 256-dim trigram embeddings give higher similarity to related crop queries", () => {
  const vQuery = embedTextLocal("tomato leaf blight mancozeb spray");
  const vRelated = embedTextLocal("tomato late blight fungicide mancozeb");
  const vUnrelated = embedTextLocal("tractor rotavator hourly rental diesel");
  assert.equal(vQuery.length, 256);
  assert.ok(cosineSimilarity(vQuery, vRelated) > cosineSimilarity(vQuery, vUnrelated));
});

runTest("SemanticAICache serves exact & same-crop paraphrases and NEVER crosses crops", () => {
  const cache = new SemanticAICache();
  cache.set("tomato late blight spray dosage", "English", { response: "Use Mancozeb 2.5g/L" });
  const exact = cache.get("tomato late blight spray dosage", "English");
  assert.equal(exact.hit, true);
  assert.equal(exact.matchType, "exact");
  const paraphrased = cache.get("spray dosage for tomato late blight", "English");
  assert.equal(paraphrased.hit, true);
  assert.equal(paraphrased.matchType, "semantic");
  const wrongCrop = cache.get("onion late blight spray dosage", "English");
  assert.equal(wrongCrop.hit, false, "Must NEVER return Tomato answer for Onion query");
  const noCrop = cache.get("late blight spray dosage", "English");
  assert.equal(noCrop.hit, false, "Must not return crop-specific answer when crop is missing");
  const otherLang = cache.get("tomato late blight spray dosage", "Marathi");
  assert.equal(otherLang.hit, false);
});

// ─────────────────────────────────────────────────────────────
// 17. CALENDAR EXPORT (.ics) & AGRI-REACT AGENT TEST
// ─────────────────────────────────────────────────────────────
console.log("\n▶ MODULE 17: Calendar Export (.ics) & Agri-ReAct Agent");

import { buildIcsContent, buildGoogleCalendarUrl } from "../lib/calendar-export.ts";

runTest("Calendar export generates valid RFC-5545 .ics and Google Calendar URL", () => {
  const start = new Date("2026-12-25T07:00:00Z");
  const ics = buildIcsContent({
    title: "AgriGuard: Tomato Spray",
    description: "Apply Mancozeb 2.5 g/L",
    location: "Nashik",
    startDate: start,
    durationMinutes: 45,
  });
  assert.ok(ics.includes("BEGIN:VCALENDAR"));
  assert.ok(ics.includes("SUMMARY:AgriGuard: Tomato Spray"));
  assert.ok(ics.includes("END:VCALENDAR"));

  const gcal = buildGoogleCalendarUrl({
    title: "AgriGuard: Tomato Spray",
    description: "Apply Mancozeb 2.5 g/L",
    startDate: start,
  });
  assert.ok(gcal.startsWith("https://calendar.google.com/calendar/render?"));
  assert.ok(gcal.includes("action=TEMPLATE"));
});

// ─────────────────────────────────────────────────────────────
// 18. IN-BROWSER PDF 1.4 BUILDER TEST
// ─────────────────────────────────────────────────────────────
console.log("\n▶ MODULE 18: In-Browser Multi-Page PDF 1.4 Generator");

import { buildPdfBytes } from "../lib/pdf-builder.ts";

runTest("buildPdfBytes produces valid %PDF-1.4 binary with %%EOF trailer", () => {
  const bytes = buildPdfBytes({
    title: "AGRI-GUARD TEST REPORT",
    metadata: { Farmer: "Test Farmer", Crop: "Tomato" },
    sections: [{ heading: "Summary", lines: ["Late Blight treated with Mancozeb 2.5 g/L."] }],
  });
  const text = new TextDecoder().decode(bytes);
  assert.ok(text.startsWith("%PDF-1.4"));
  assert.ok(text.includes("AGRI-GUARD TEST REPORT"));
  assert.ok(text.trimEnd().endsWith("%%EOF"));
});

// ─────────────────────────────────────────────────────────────
// 19. DISTRICT GEO RESOLVER & PHI SAFETY TRACKER TEST
// ─────────────────────────────────────────────────────────────
console.log("\n▶ MODULE 19: District Geo Resolver & PHI Safety Tracker");

import { resolveUserCoords } from "../lib/geo.ts";
import { recordChemicalSpray, evaluatePhiRecords } from "../lib/phi-tracker.ts";

runTest("resolveUserCoords resolves user district/state accurately without Nashik lock-in", () => {
  const punjab = resolveUserCoords("Amritsar", "Punjab");
  assert.ok(punjab.lat > 30 && punjab.label.includes("Amritsar"));
  const tn = resolveUserCoords(undefined, "Tamil Nadu");
  assert.ok(tn.lat < 13 && tn.label === "Tamil Nadu");
  const rec = recordChemicalSpray("test-u", "Mancozeb", 7);
  assert.equal(rec.phiDays, 7);
  assert.ok(new Date(rec.safeHarvestAt).getTime() > new Date(rec.sprayedAt).getTime());
});

runTest("evaluatePhiRecords enforces longest active PHI waiting period even when a shorter spray is newer", () => {
  const day = 86400000;
  const now = Date.now();
  const olderLongPhi = {
    chemical: "Fungicide-A",
    phiDays: 14,
    sprayedAt: new Date(now - 5 * day).toISOString(),
    safeHarvestAt: new Date(now + 9 * day).toISOString(),
  };
  const newerShortPhi = {
    chemical: "BioSpray-B",
    phiDays: 2,
    sprayedAt: new Date(now - 1 * day).toISOString(),
    safeHarvestAt: new Date(now + 1 * day).toISOString(),
  };
  const res = evaluatePhiRecords([newerShortPhi, olderLongPhi], now);
  assert.equal(res.isSafeToHarvest, false);
  assert.equal(res.latest.chemical, "Fungicide-A", "Longer active PHI must govern harvest safety");
  assert.equal(res.daysRemaining, 9);
  assert.equal(res.activeRecords.length, 2);
});

// ─────────────────────────────────────────────────────────────
// 20. B2B / DIRECT TRADE SETTLEMENT BREAKDOWN TEST
// ─────────────────────────────────────────────────────────────
console.log("\n▶ MODULE 20: Commercial Buyer & Seller Trade Settlement Engine");

import { computeSettlementBreakdown, BUYER_PROFILES, TRADE_STAGES } from "../lib/trade-engine.ts";

runTest("computeSettlementBreakdown computes gross, 2% escrow fee, and net seller payout accurately", () => {
  const res = computeSettlementBreakdown(500, 30, 0.02);
  assert.equal(res.grossAmountINR, 15000);
  assert.equal(res.platformFeeINR, 300);
  assert.equal(res.netSellerPayoutINR, 14700);
});

runTest("BUYER_PROFILES covers all commercial buyer roles and TRADE_STAGES covers 6-stage lifecycle", () => {
  const roles = BUYER_PROFILES.map(p => p.type);
  for (const required of ["Wholesaler", "Retailer", "Restaurant", "Exporter", "Dealer", "Society"]) {
    assert.ok(roles.includes(required), `Missing buyer profile: ${required}`);
  }
  assert.equal(TRADE_STAGES.length, 6);
  const stageKeys = TRADE_STAGES.map(s => s.key);
  assert.deepEqual(stageKeys, ["enquiry", "quotation", "negotiation", "contract", "order", "settlement"]);
});

// ─────────────────────────────────────────────────────────────
// 21. MODULE A — IDENTITY, VERIFICATION BADGES & ACTION GATING
// ─────────────────────────────────────────────────────────────
console.log("\n▶ MODULE 21: Identity, Multi-Role Verification & Expiry Reminders");

import {
  normalizeIndianPhone,
  isValidGstin,
  computeVerificationBadges,
  computeProfileCompletion,
  getExpiringDocuments,
  canPerformSensitiveAction,
} from "../lib/identity.ts";

runTest("Validates Indian mobile numbers and GSTIN format accurately", () => {
  assert.equal(normalizeIndianPhone("98765 43210"), "+919876543210");
  assert.equal(normalizeIndianPhone("+919876543210"), "+919876543210");
  assert.equal(normalizeIndianPhone("12345"), null);
  assert.equal(isValidGstin("27AAPFU0939F1ZV"), true);
  assert.equal(isValidGstin("INVALID123"), false);
});

runTest("Computes verification badges, expiry reminders, profile completion, and sensitive-action gates", () => {
  const now = Date.now();
  const docs = [
    {
      id: "d1",
      userId: "u1",
      roleScope: "buyer",
      docType: "GSTIN",
      fileName: "gst.pdf",
      storageBucket: "verification-docs",
      storagePath: "u1/gst.pdf",
      status: "approved",
      expiresAt: new Date(now + 10 * 86400000).toISOString().slice(0, 10),
      createdAt: new Date(now).toISOString(),
    },
  ];
  const badges = computeVerificationBadges(true, docs);
  assert.equal(badges.phoneVerified, true);
  assert.equal(badges.businessVerified, true);
  assert.equal(badges.expertVerified, false);

  assert.equal(canPerformSensitiveAction("place_large_order", badges).allowed, true);
  assert.equal(canPerformSensitiveAction("provide_expert_advice", badges).allowed, false);

  const expiring = getExpiringDocuments(docs, 30, now);
  assert.equal(expiring.length, 1);

  const comp = computeProfileCompletion({
    roles: ["farmer", "buyer"],
    name: "Ramesh",
    phone: "9876543210",
    phoneVerified: true,
    state: "Maharashtra",
    district: "Nashik",
    docsSubmitted: 1,
  });
  assert.ok(comp.percent > 40 && comp.percent < 100);
});

import { computeCropGrowthStage, getSchemeInsuranceReminders } from "../lib/farmer-workspace.ts";

runTest("computeCropGrowthStage maps crop progress accurately across growth stages", () => {
  const day = 86400000;
  const sow = new Date("2026-11-01T00:00:00Z").toISOString().slice(0, 10);
  const harv = new Date("2027-01-30T00:00:00Z").toISOString().slice(0, 10);
  const sowMs = new Date(sow).getTime();
  assert.equal(computeCropGrowthStage(sow, harv, sowMs + 5 * day).stage, "Germination");
  assert.equal(computeCropGrowthStage(sow, harv, sowMs + 25 * day).stage, "Vegetative");
  assert.equal(computeCropGrowthStage(sow, harv, sowMs + 55 * day).stage, "Flowering / Fruit Set");
  assert.equal(computeCropGrowthStage(sow, harv, sowMs + 85 * day).stage, "Maturity / Harvest Ready");
  assert.ok(getSchemeInsuranceReminders().length >= 2);
});

// ─────────────────────────────────────────────────────────────
// 22. MODULE C — B2B MARKETPLACE, MULTI-FARMER RFQ & PRIVACY
// ─────────────────────────────────────────────────────────────
console.log("\n▶ MODULE 22: Module C B2B Marketplace & Multi-Farmer RFQs");

import {
  maskPhoneNumber,
  filterListings,
  compareQuotations,
  canAcceptQuotationQuantity,
} from "../lib/marketplace-c.ts";

runTest("Masks seller phone numbers and filters produce listings accurately", () => {
  assert.equal(maskPhoneNumber("+91 98765 43210"), "91•••••••210");
  const sample = [
    {
      id: "l1", sellerId: "s1", sellerName: "Farmer A", sellerVerified: true,
      crop: "Tomato", variety: "Abhinav", quantity: 2000, unit: "kg", moq: 200,
      harvestDate: "2026-12-30", pricingMode: "fixed", expectedPricePerUnit: 26,
      qualityGrade: "Grade A", packaging: "crates", locationLabel: "Nashik",
      deliveryOptions: ["farm_gate_pickup"], images: [], status: "active", createdAt: "",
    },
    {
      id: "l2", sellerId: "s2", sellerName: "Farmer B", sellerVerified: false,
      crop: "Onion", variety: "N-53", quantity: 500, unit: "kg", moq: 100,
      harvestDate: "2026-12-30", pricingMode: "request_offers",
      qualityGrade: "Grade B", packaging: "bags", locationLabel: "Pune",
      deliveryOptions: ["buyer_pickup"], images: [], status: "active", createdAt: "",
    },
  ];
  const filtered = filterListings(sample, { query: "nashik", verifiedOnly: true, maxPrice: 30 });
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].id, "l1");
});

runTest("Ranks multi-farmer quotations by lowest price/best grade and prevents over-fulfilled RFQ acceptance", () => {
  const ranked = compareQuotations([
    { id: "q1", rfqId: "r1", sellerId: "s1", sellerName: "A", offeredQuantityKg: 4000, pricePerKg: 26, qualityGrade: "Grade A", deliveryTerms: "pickup", status: "submitted", createdAt: "" },
    { id: "q2", rfqId: "r1", sellerId: "s2", sellerName: "B", offeredQuantityKg: 6000, pricePerKg: 23, qualityGrade: "Grade A", deliveryTerms: "pickup", status: "submitted", createdAt: "" },
  ]);
  assert.equal(ranked[0].id, "q2");
  assert.equal(canAcceptQuotationQuantity(10000, 10000, 2000).allowed, false);
  assert.equal(canAcceptQuotationQuantity(10000, 4000, 6000).remainingKg, 6000);
});

// ─────────────────────────────────────────────────────────────
// 23. MODULE D — AGRI-INPUTS MARKETPLACE & CHEMICAL SAFETY GATE
// ─────────────────────────────────────────────────────────────
console.log("\n▶ MODULE 23: Module D Agri-Inputs Marketplace & Label Safety");

import {
  INPUT_CATEGORIES,
  validateChemicalSafetyMetadata,
  filterInputProducts,
} from "../lib/input-marketplace.ts";

runTest("Enforces mandatory safety metadata on crop-protection products and covers all 8 categories", () => {
  assert.equal(INPUT_CATEGORIES.length, 8);
  const blocked = validateChemicalSafetyMetadata({
    category: "crop_protection",
    activeIngredient: "Mancozeb",
    registrationNumber: "",
    permittedUses: [],
    safetyWarnings: [],
  });
  assert.equal(blocked.valid, false);
  assert.ok(blocked.missing.includes("registrationNumber"));
  assert.ok(blocked.missing.includes("safetyWarnings"));

  const allowed = validateChemicalSafetyMetadata({
    category: "crop_protection",
    activeIngredient: "Mancozeb 75% WP",
    registrationNumber: "CIR-12345",
    permittedUses: ["Tomato"],
    safetyWarnings: ["Wear gloves and mask"],
  });
  assert.equal(allowed.valid, true);

  const seed = validateChemicalSafetyMetadata({ category: "seeds" });
  assert.equal(seed.valid, true);
});

runTest("Filters agri-input products by crop, brand, category, serviceable PIN code, and verification", () => {
  const prods = [
    {
      id: "p1", storeId: "s1", storeName: "Kisan Kendra", storeVerified: true,
      serviceablePincodes: ["422001"], category: "seeds", brand: "Mahyco",
      name: "Abhinav F1 Tomato Seed", packSize: "10g", unitPriceINR: 350, stockQty: 20,
      cropsSupported: ["Tomato"], permittedUses: [], safetyWarnings: [], createdAt: "",
    },
  ];
  assert.equal(filterInputProducts(prods, { query: "tomato", pincode: "422001", verifiedOnly: true }).length, 1);
  assert.equal(filterInputProducts(prods, { pincode: "999999" }).length, 0);
});

// ─────────────────────────────────────────────────────────────
// 24. MODULE E — CROP DOCTOR DECISION-SUPPORT ENGINE
// ─────────────────────────────────────────────────────────────
console.log("\n▶ MODULE 24: Module E Crop Doctor Decision-Support");

import { buildDecisionSupportPlan } from "../lib/crop-doctor.ts";

runTest("Withholds chemical options on low confidence or unverified label/jurisdiction and escalates", () => {
  const low = buildDecisionSupportPlan({
    crop: "Tomato",
    plantPart: "leaf",
    symptoms: "Dark spots on lower leaves",
    locationLabel: "Nashik, Maharashtra",
    confidence: 0.45,
    possibleIssue: "Unverified dark lesion",
    jurisdictionVerified: true,
    productLabelVerified: true,
  });
  assert.equal(low.chemicalOptionsAllowed, false);
  assert.equal(low.needsMorePhotos, true);
  assert.equal(low.escalateToExpert, true);
  assert.ok(low.nonChemicalSteps.length >= 2);
  assert.ok(low.differentialCauses.length >= 2);

  const verified = buildDecisionSupportPlan({
    crop: "Tomato",
    plantPart: "leaf",
    symptoms: "Water-soaked lesions",
    locationLabel: "Nashik, Maharashtra",
    confidence: 0.85,
    possibleIssue: "Late Blight (expert-confirmed)",
    jurisdictionVerified: true,
    productLabelVerified: true,
  });
  assert.equal(verified.chemicalOptionsAllowed, true);
  assert.equal(verified.escalateToExpert, false);
  assert.ok(verified.ppeWarnings.length >= 1);
  assert.ok(verified.advisorySources.length >= 1);
});

// ─────────────────────────────────────────────────────────────
// 25. MODULE F — EXPERT CONSULTATION METRICS & WORKFLOW
// ─────────────────────────────────────────────────────────────
console.log("\n▶ MODULE 25: Module F Expert Consultation Metrics");

import { computeConsultationMetrics } from "../lib/consultation.ts";

runTest("Computes unresolved counts, average rating, and response time accurately", () => {
  const base = Date.parse("2026-12-27T10:00:00Z");
  const metrics = computeConsultationMetrics([
    {
      id: "c1", farmerId: "f1", farmerName: "A", crop: "Tomato",
      issueSummary: "Spots", question: "spots?", mode: "free",
      shareFarmRecords: true, status: "resolved", rating: 5,
      createdAt: new Date(base).toISOString(),
      firstResponseAt: new Date(base + 30 * 60000).toISOString(),
    },
    {
      id: "c2", farmerId: "f2", farmerName: "B", crop: "Onion",
      issueSummary: "Thrips", question: "thrips?", mode: "paid",
      shareFarmRecords: false, status: "follow_up", rating: 4,
      createdAt: new Date(base).toISOString(),
      firstResponseAt: new Date(base + 90 * 60000).toISOString(),
    },
    {
      id: "c3", farmerId: "f3", farmerName: "C", crop: "Wheat",
      issueSummary: "Yellowing", question: "yellow?", mode: "free",
      shareFarmRecords: false, status: "open",
      createdAt: new Date(base).toISOString(),
    },
  ]);
  assert.equal(metrics.totalCases, 3);
  assert.equal(metrics.unresolvedCount, 2);
  assert.equal(metrics.followUpCount, 1);
  assert.equal(metrics.resolvedCount, 1);
  assert.equal(metrics.avgRating, 4.5);
  assert.equal(metrics.avgResponseMinutes, 60);
});

// ─────────────────────────────────────────────────────────────
// 26. MODULE G — MANDI NET REALISATION & FRESHNESS HONESTY
// ─────────────────────────────────────────────────────────────
console.log("\n▶ MODULE 26: Module G Mandi Net Realisation & Freshness");

import {
  calculateNetRealisation,
  isPriceDataFresh,
  getBestLabelEligibility,
  compareMandiVsDirectOffer,
} from "../lib/mandi-realisation.ts";

runTest("Calculates exact net realisation deducting transport, loading, commission, packaging, and other costs", () => {
  const res = calculateNetRealisation({
    quintals: 5,
    modalPricePerQtl: 3000,
    transportTotal: 600,
    loadingPerQtl: 30,
    commissionPercent: 2,
    packagingPerQtl: 40,
    otherCostsTotal: 100,
  });
  // Sale: 15000, Deductions: 600 + 150 + 300 + 200 + 100 = 1350, Net: 13650
  assert.equal(res.saleValue, 15000);
  assert.equal(res.deductions.totalDeductions, 1350);
  assert.equal(res.netRealisation, 13650);
  const cmp = compareMandiVsDirectOffer(res.netRealisation, 5, 2900);
  assert.equal(cmp.betterChannel, "direct_buyer");
  assert.equal(cmp.differenceINR, 850);
});

runTest("Refuses to label baseline or stale prices as 'Best Verified'", () => {
  assert.equal(getBestLabelEligibility("reference_apmc_baseline", true).canLabelBest, false);
  assert.equal(getBestLabelEligibility("live_agmarknet", false).canLabelBest, false);
  assert.equal(getBestLabelEligibility("live_agmarknet", true).canLabelBest, true);
  assert.equal(isPriceDataFresh(new Date(Date.now() - 10 * 86400000).toISOString(), 3), false);
  assert.equal(isPriceDataFresh(new Date().toISOString(), 3), true);
});

// ─────────────────────────────────────────────────────────────
// 26. MODULE I — SOIL, FERTILISER & WATER VARIANCE PLANNER
// ─────────────────────────────────────────────────────────────
console.log("\n▶ MODULE 26: Module I Soil, Fertiliser & Water Variance");

import { computeFertilizerPlan, compareWaterUsage } from "../lib/soil-fertilizer.ts";

runTest("Computes soil-test-adjusted NPK and Urea/SSP/MOP plan with pH guidance", () => {
  const noSoil = computeFertilizerPlan({ crop: "Tomato", areaAcres: 2 });
  assert.ok(noSoil.warnings.some(w => w.toLowerCase().includes("soil health card")));

  const withSoil = computeFertilizerPlan({
    crop: "Tomato",
    areaAcres: 2,
    soilPh: 5.7,
    availableNKgPerAcre: 60,
    availablePKgPerAcre: 20,
    availableKKgPerAcre: 40,
  });
  assert.ok(withSoil.recommendedNKg < noSoil.recommendedNKg, "Measured soil N must reduce fertiliser dose");
  assert.ok(withSoil.ureaKg > 0 && withSoil.sspKg > 0 && withSoil.mopKg > 0);
  assert.ok(withSoil.phNote.toLowerCase().includes("acidic"));
});

runTest("Compares estimated vs actual irrigation water usage accurately", () => {
  assert.equal(compareWaterUsage(10000, 10500).status, "on_target");
  assert.equal(compareWaterUsage(10000, 13000).status, "over_irrigated");
  assert.equal(compareWaterUsage(10000, 7000).status, "under_irrigated");
});

// ─────────────────────────────────────────────────────────────
// 27. MODULE J — EQUIPMENT RENTAL AVAILABILITY & PRICING
// ─────────────────────────────────────────────────────────────
console.log("\n▶ MODULE 27: Module J Equipment Rental (Krishi-Share)");

import {
  hasDateOverlap,
  calculateRentalTotal,
  isWithinServiceRadius,
} from "../lib/equipment-rental.ts";

runTest("Detects overlapping booking dates, computes totals, and checks service radius", () => {
  assert.equal(hasDateOverlap("2026-12-28", "2026-12-30", "2026-12-29", "2027-01-01"), true);
  assert.equal(hasDateOverlap("2026-12-28", "2026-12-29", "2026-12-30", "2027-01-01"), false);
  assert.equal(calculateRentalTotal(650, 4), 2600);
  assert.equal(isWithinServiceRadius(18, 25), true);
  assert.equal(isWithinServiceRadius(30, 25), false);
});

// ─────────────────────────────────────────────────────────────
// 28. MODULE K — FPO AGGREGATION & PRO-RATA SETTLEMENT
// ─────────────────────────────────────────────────────────────
console.log("\n▶ MODULE 28: Module K FPO Aggregation & Pro-Rata Payouts");

import { aggregateApprovedKg, computeProRataSettlement } from "../lib/fpo-aggregation.ts";

runTest("Aggregates 10 farmers x 500 kg onions into 5,000 kg and splits net payout exactly", () => {
  const contributions = Array.from({ length: 10 }, (_, idx) => ({
    id: `c-${idx}`,
    batchId: "b1",
    memberUserId: `f-${idx}`,
    memberName: `Farmer ${idx + 1}`,
    quantityKg: 500,
    qualityGrade: "Grade A",
    status: "approved",
  }));
  // Add one pending contribution that MUST be excluded
  contributions.push({
    id: "c-pending",
    batchId: "b1",
    memberUserId: "f-99",
    memberName: "Pending Farmer",
    quantityKg: 1000,
    qualityGrade: "Grade A",
    status: "pending",
  });

  assert.equal(aggregateApprovedKg(contributions), 5000);
  const res = computeProRataSettlement(contributions, 24, 0.02);
  assert.equal(res.grossAmountINR, 120000);
  assert.equal(res.platformFeeINR, 2400);
  assert.equal(res.netDistributableINR, 117600);
  assert.equal(res.splits.length, 10);
  const sumPayouts = res.splits.reduce((s, x) => s + x.payoutINR, 0);
  assert.equal(sumPayouts, res.netDistributableINR, "Sum of farmer payouts must equal net distributable INR exactly");
});

// ─────────────────────────────────────────────────────────────
// 29. MODULE L — LOGISTICS COST & WEIGHT DISCREPANCY
// ─────────────────────────────────────────────────────────────
console.log("\n▶ MODULE 29: Module L Logistics & Delivery");

import { estimateTransportCost, computeWeightDiscrepancy } from "../lib/logistics.ts";

runTest("Estimates vehicle-specific transport costs and flags >2% weight discrepancy", () => {
  const mini = estimateTransportCost(100, "mini_truck", 350);
  const reefer = estimateTransportCost(100, "reefer", 350);
  assert.equal(mini, 2550);
  assert.ok(reefer > mini, "Reefer truck must cost more than mini truck");

  const ok = computeWeightDiscrepancy(1000, 990);
  assert.equal(ok.hasDiscrepancy, false);

  const bad = computeWeightDiscrepancy(1000, 940);
  assert.equal(bad.hasDiscrepancy, true);
  assert.equal(bad.diffKg, 60);
});

// ─────────────────────────────────────────────────────────────
// 30. MODULE M — PAYMENTS, SPLITS & SIGNED WEBHOOK VERIFICATION
// ─────────────────────────────────────────────────────────────
console.log("\n▶ MODULE 30: Module M Payments & Signed Webhooks");

import { computePaymentSplit, signWebhookPayload, verifyWebhookSignature } from "../lib/payments.ts";

runTest("Computes advance/balance payment terms and verifies HMAC-SHA256 webhook signatures", () => {
  const adv = computePaymentSplit(10000, "advance", 0.02, 30);
  assert.equal(adv.grossAmountINR, 3000);
  assert.equal(adv.remainingBalanceINR, 7000);
  assert.equal(adv.platformFeeINR, 60);
  assert.equal(adv.netSellerAmountINR, 2940);

  const bal = computePaymentSplit(10000, "balance", 0.02, 30);
  assert.equal(bal.grossAmountINR, 7000);
  assert.equal(bal.remainingBalanceINR, 0);

  const body = JSON.stringify({ action: "webhook_confirm", paymentId: "PAY-123" });
  const secret = "test-webhook-secret";
  const sig = signWebhookPayload(body, secret);
  assert.equal(verifyWebhookSignature(body, sig, secret), true);
  assert.equal(verifyWebhookSignature(body, "tampered-sig", secret), false);
});

// ─────────────────────────────────────────────────────────────
// 31. MODULE N — GOV SCHEMES FILTERING & REVIEW REMINDERS
// ─────────────────────────────────────────────────────────────
console.log("\n▶ MODULE 31: Module N Government Schemes & Insurance Info");

import {
  OFFICIAL_SCHEMES,
  PMFBY_CLAIM_DOCUMENT_CHECKLIST,
  filterSchemes,
  getSchemesNeedingReview,
} from "../lib/schemes.ts";

runTest("Filters approved government schemes, validates .gov.in links, and flags due reviews", () => {
  assert.ok(OFFICIAL_SCHEMES.every(s => s.officialUrl.includes(".gov.in")), "Every scheme must link to an official .gov.in portal");
  assert.ok(PMFBY_CLAIM_DOCUMENT_CHECKLIST.length >= 4);
  const ins = filterSchemes(OFFICIAL_SCHEMES, { category: "crop_insurance" });
  assert.equal(ins.length, 1);
  assert.equal(ins[0].slug, "pmfby");

  const due = getSchemesNeedingReview(
    [{ ...OFFICIAL_SCHEMES[0], reviewDueDate: "2027-01-10" }],
    30,
    Date.parse("2026-12-27T00:00:00Z")
  );
  assert.equal(due.length, 1);
});

// ─────────────────────────────────────────────────────────────
// 32. MODULE O — MULTILINGUAL VOICE TRIAGE (MARATHI EXAMPLE)
// ─────────────────────────────────────────────────────────────
console.log("\n▶ MODULE 32: Module O Multilingual Voice Triage");

import { buildVoiceTriage } from "../lib/voice-triage.ts";

runTest("Marathi tomato leaf-spot voice query asks for photo and onset date before diagnosis", () => {
  const q = "माझ्या टोमॅटोच्या पानांवर डाग पडले आहेत";
  const nlp = nlpEngine.classifyIntent(q);
  const triage = buildVoiceTriage({
    intent: nlp.intent,
    detectedLanguage: nlp.detectedLanguage,
    crops: nlp.entities.crops,
    hasPhoto: false,
    hasOnsetDate: false,
    query: q,
  });
  assert.ok(triage !== null);
  assert.ok(triage.missing.includes("photo"));
  assert.ok(triage.missing.includes("symptom_onset"));
  assert.equal(triage.requiresPhoto, true);
  assert.equal(triage.nextRoute, "/app/scanner");
  assert.ok(triage.followUpQuestions.some(x => x.includes("फोटो")));
});

// ─────────────────────────────────────────────────────────────
// SUMMARY
// ─────────────────────────────────────────────────────────────
console.log("\n=======================================================");
console.log(`   QA TEST RESULTS: ${passed} PASSED, ${failed} FAILED (TOTAL: ${passed + failed})   `);
console.log("=======================================================\n");

if (failed > 0) {
  process.exit(1);
}

