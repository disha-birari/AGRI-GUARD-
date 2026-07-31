/**
 * Module N — Verified Government Schemes & Insurance Information.
 * All scheme entries link directly to official .gov.in portals.
 * Loss estimates are NEVER official PMFBY claims or payout guarantees.
 */

export type SchemeCategory =
  | "income_support"
  | "crop_insurance"
  | "irrigation"
  | "credit"
  | "soil_health"
  | "market_access";

export interface GovSchemeRecord {
  slug: string;
  title: string;
  state: string;
  category: SchemeCategory;
  farmerCategories: string[];
  summary: string;
  eligibilityChecklist: string[];
  requiredDocuments: string[];
  officialUrl: string;
  deadlineNote: string;
  reviewDueDate: string;
  approved: boolean;
}

export const OFFICIAL_SCHEMES: GovSchemeRecord[] = [
  {
    slug: "pmfby",
    title: "Pradhan Mantri Fasal Bima Yojana (PMFBY)",
    state: "All India",
    category: "crop_insurance",
    farmerCategories: ["Loanee", "Non-Loanee", "Small & Marginal", "Tenant Farmers"],
    summary: "Government-supported crop insurance covering yield losses from non-preventable natural calamities and localized perils.",
    eligibilityChecklist: [
      "Enrolled for notified crop in notified area before seasonal cut-off date",
      "Report localized calamity (hailstorm, inundation, landslide) within 72 hours",
    ],
    requiredDocuments: ["Aadhaar Card", "Land Record (7/12 / Khatauni)", "Bank Passbook", "Sowing Certificate"],
    officialUrl: "https://pmfby.gov.in/",
    deadlineNote: "Check Kharif/Rabi cut-off dates for your district on pmfby.gov.in",
    reviewDueDate: "2027-06-30",
    approved: true,
  },
  {
    slug: "pm-kisan",
    title: "PM-KISAN Samman Nidhi",
    state: "All India",
    category: "income_support",
    farmerCategories: ["Landholding Farmer Families", "Small & Marginal"],
    summary: "Direct income support scheme transferring ₹6,000 per year in three equal instalments to eligible landholding farmer families.",
    eligibilityChecklist: [
      "Cultivable landholding recorded in state land records",
      "e-KYC completed and Aadhaar-seeded bank account active",
    ],
    requiredDocuments: ["Aadhaar Card", "Land Ownership Records", "Bank Account Details"],
    officialUrl: "https://pmkisan.gov.in/",
    deadlineNote: "Rolling registration; e-KYC required before each instalment",
    reviewDueDate: "2027-06-30",
    approved: true,
  },
  {
    slug: "pmksy-pdmc",
    title: "PMKSY — Per Drop More Crop (Micro Irrigation)",
    state: "All India",
    category: "irrigation",
    farmerCategories: ["All Farmers", "Small & Marginal", "Women Farmers"],
    summary: "Financial assistance/subsidy for adopting drip and sprinkler micro-irrigation systems to improve water-use efficiency.",
    eligibilityChecklist: [
      "Valid agricultural land record and assured water source",
      "Apply through state agriculture / horticulture portal before installation",
    ],
    requiredDocuments: ["Aadhaar Card", "7/12 / Land Record", "Quotation from empaneled vendor", "Bank Passbook"],
    officialUrl: "https://pmksy.gov.in/",
    deadlineNote: "Depends on annual state district target allocation",
    reviewDueDate: "2027-03-31",
    approved: true,
  },
  {
    slug: "soil-health-card",
    title: "Soil Health Card Scheme",
    state: "All India",
    category: "soil_health",
    farmerCategories: ["All Farmers"],
    summary: "Periodic soil testing covering macro/micronutrients and pH with crop-wise nutrient advisory.",
    eligibilityChecklist: ["Cultivable farm plot registered with state agriculture department"],
    requiredDocuments: ["Farmer ID / Aadhaar", "Plot survey number"],
    officialUrl: "https://soilhealth.dac.gov.in/",
    deadlineNote: "Ongoing testing cycles",
    reviewDueDate: "2027-06-30",
    approved: true,
  },
  {
    slug: "enam",
    title: "e-NAM (National Agriculture Market)",
    state: "All India",
    category: "market_access",
    farmerCategories: ["All Farmers", "FPOs", "Traders"],
    summary: "Pan-India electronic trading portal connecting APMC mandis for transparent bidding, assaying, and online settlement.",
    eligibilityChecklist: ["Farmer, FPO, or licensed trader operating in an e-NAM integrated mandi"],
    requiredDocuments: ["Aadhaar / ID Proof", "Bank Account & IFSC", "Mandi Registration (for traders)"],
    officialUrl: "https://enam.gov.in/",
    deadlineNote: "Open registration year-round",
    reviewDueDate: "2027-06-30",
    approved: true,
  },
];

export const PMFBY_CLAIM_DOCUMENT_CHECKLIST = [
  "Copy of active PMFBY policy / application receipt",
  "Intimation of localized loss submitted within 72 hours (Crop Insurance App / helpline / bank)",
  "Geo-tagged field damage photographs",
  "Land record (7/12 / Khatauni) and sowing confirmation",
  "Aadhaar-linked bank passbook copy",
];

export function filterSchemes(
  schemes: GovSchemeRecord[],
  filters: { state?: string; category?: string; farmerCategory?: string; query?: string; approvedOnly?: boolean }
): GovSchemeRecord[] {
  const q = (filters.query || "").trim().toLowerCase();
  return schemes.filter(s => {
    if (filters.approvedOnly !== false && !s.approved) return false;
    if (filters.state && filters.state !== "All India" && s.state !== "All India" && s.state.toLowerCase() !== filters.state.toLowerCase()) {
      return false;
    }
    if (filters.category && s.category !== filters.category) return false;
    if (filters.farmerCategory && !s.farmerCategories.some(fc => fc.toLowerCase().includes(filters.farmerCategory!.toLowerCase()))) {
      return false;
    }
    if (q && !`${s.title} ${s.summary} ${s.category}`.toLowerCase().includes(q)) return false;
    return true;
  });
}

export function getSchemesNeedingReview(
  schemes: GovSchemeRecord[],
  withinDays = 30,
  nowMs = Date.now()
): GovSchemeRecord[] {
  return schemes.filter(s => {
    const dueMs = new Date(s.reviewDueDate).getTime();
    if (!Number.isFinite(dueMs)) return false;
    return (dueMs - nowMs) / 86400000 <= withinDays;
  });
}
