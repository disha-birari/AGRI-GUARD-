/**
 * Module A: Shared Identity, Multi-Role Access, Verification Badges,
 * Profile Completion Meter, Document Expiry Reminders & Action Gating.
 */

export type WorkspaceRole = "farmer" | "buyer" | "seller" | "expert" | "admin";

export type AppRole =
  | "farmer"
  | "buyer"
  | "input_seller"
  | "equipment_provider"
  | "agronomist"
  | "fpo"
  | "admin";

/**
 * Maps an auth/workspace Role ("seller", "expert", ...) or raw DB string
 * into the canonical Module A identity AppRole ("input_seller", "agronomist", ...).
 */
export function toAppRole(role?: string | null): AppRole {
  switch (String(role || "").trim().toLowerCase()) {
    case "buyer":
      return "buyer";
    case "seller":
    case "input_seller":
      return "input_seller";
    case "equipment_provider":
      return "equipment_provider";
    case "expert":
    case "agronomist":
      return "agronomist";
    case "fpo":
      return "fpo";
    case "admin":
      return "admin";
    default:
      return "farmer";
  }
}

/**
 * Maps a Module A identity AppRole or raw DB string back to the canonical
 * auth/workspace Role used by routing, AppLayout, and requireServerAuth.
 */
export function toWorkspaceRole(role?: string | null): WorkspaceRole {
  switch (String(role || "").trim().toLowerCase()) {
    case "buyer":
      return "buyer";
    case "seller":
    case "input_seller":
    case "equipment_provider":
      return "seller";
    case "expert":
    case "agronomist":
      return "expert";
    case "admin":
      return "admin";
    default:
      return "farmer";
  }
}

/**
 * Maps any workspace or identity role to a default verification document scope.
 */
export function toVerificationScope(
  role?: string | null
): VerificationDocRecord["roleScope"] {
  const appRole = toAppRole(role);
  if (appRole === "buyer" || appRole === "agronomist" || appRole === "equipment_provider" || appRole === "fpo") {
    return appRole;
  }
  return "input_seller";
}

export type BusinessEntityType =
  | "wholesaler"
  | "retailer"
  | "processor"
  | "exporter"
  | "hotel"
  | "institution"
  | "input_seller"
  | "equipment_provider"
  | "fpo";

export type VerificationStatus = "pending" | "approved" | "rejected" | "needs_correction";

export interface RoleMeta {
  id: AppRole;
  label: string;
  desc: string;
  requiresDocs: boolean;
  requiredDocHint: string;
}

export const MODULE_A_ROLES: RoleMeta[] = [
  {
    id: "farmer",
    label: "Farmer",
    desc: "Manage crops, diagnostics, drip irrigation, and sell harvests directly.",
    requiresDocs: false,
    requiredDocHint: "Phone verification recommended; land/Kisan ID optional.",
  },
  {
    id: "buyer",
    label: "Commercial Buyer",
    desc: "Wholesaler, retailer, processor, exporter, hotel, or institution sourcing harvests.",
    requiresDocs: true,
    requiredDocHint: "GSTIN certificate / trade licence required for large orders.",
  },
  {
    id: "input_seller",
    label: "Agri-Input Seller",
    desc: "List seeds, fertilizers, and bio-inputs for verified growers.",
    requiresDocs: true,
    requiredDocHint: "Seed/fertilizer/pesticide dealer licence required before listing.",
  },
  {
    id: "equipment_provider",
    label: "Equipment Provider",
    desc: "Rent out tractors, drones, sprayers, and harvesters on Krishi-Share.",
    requiresDocs: true,
    requiredDocHint: "Business ID / RC / ownership proof required to publish listings.",
  },
  {
    id: "agronomist",
    label: "Agronomist / Expert",
    desc: "Review escalated leaf scans and advise farmers with verified prescriptions.",
    requiresDocs: true,
    requiredDocHint: "Degree certificate / ICAR or university accreditation required.",
  },
  {
    id: "fpo",
    label: "FPO / Cooperative",
    desc: "Aggregate farmer produce, negotiate bulk contracts, and manage settlements.",
    requiresDocs: true,
    requiredDocHint: "FPO registration certificate / CIN required for FPO badge.",
  },
];

export const BUYER_BUSINESS_TYPES: { id: BusinessEntityType; label: string }[] = [
  { id: "wholesaler", label: "Wholesaler" },
  { id: "retailer", label: "Retailer" },
  { id: "processor", label: "Processor" },
  { id: "exporter", label: "Exporter" },
  { id: "hotel", label: "Hotel / Restaurant" },
  { id: "institution", label: "Institution" },
];

export interface VerificationDocRecord {
  id: string;
  userId: string;
  userName?: string;
  roleScope: "phone" | "buyer" | "input_seller" | "equipment_provider" | "agronomist" | "fpo";
  docType: string;
  fileName: string;
  storageBucket: string;
  storagePath: string;
  status: VerificationStatus;
  expiresAt?: string | null;
  reviewNotes?: string | null;
  reviewedAt?: string | null;
  createdAt: string;
}

export interface VerificationBadges {
  phoneVerified: boolean;
  businessVerified: boolean;
  expertVerified: boolean;
  fpoVerified: boolean;
}

export function normalizeIndianPhone(input: string): string | null {
  const digits = input.replace(/\D/g, "");
  if (digits.length === 10 && /^[6-9]/.test(digits)) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith("91") && /^[6-9]/.test(digits.slice(2))) {
    return `+${digits}`;
  }
  return null;
}

export function isValidGstin(gstin: string): boolean {
  const trimmed = gstin.trim().toUpperCase();
  if (!trimmed) return true; // optional where not applicable
  return /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(trimmed);
}

export function computeVerificationBadges(
  phoneVerified: boolean,
  docs: VerificationDocRecord[]
): VerificationBadges {
  const approvedScopes = new Set(docs.filter(d => d.status === "approved").map(d => d.roleScope));
  return {
    phoneVerified,
    businessVerified:
      approvedScopes.has("buyer") ||
      approvedScopes.has("input_seller") ||
      approvedScopes.has("equipment_provider"),
    expertVerified: approvedScopes.has("agronomist"),
    fpoVerified: approvedScopes.has("fpo"),
  };
}

export interface ProfileCompletionInput {
  roles: AppRole[];
  name?: string;
  phone?: string;
  phoneVerified?: boolean;
  state?: string;
  district?: string;
  village?: string;
  farmSize?: string;
  crops?: string[];
  irrigationType?: string;
  soilType?: string;
  businessName?: string;
  businessType?: string;
  businessAddress?: string;
  gstin?: string;
  qualification?: string;
  specialization?: string;
  experienceYears?: number;
  docsSubmitted?: number;
}

export function computeProfileCompletion(input: ProfileCompletionInput): {
  percent: number;
  completed: number;
  total: number;
  missing: string[];
} {
  const checks: { label: string; ok: boolean }[] = [
    { label: "Full name", ok: Boolean(input.name?.trim()) },
    { label: "Phone number", ok: Boolean(input.phone?.trim()) },
    { label: "Phone verified (OTP)", ok: Boolean(input.phoneVerified) },
    { label: "State & district", ok: Boolean(input.state?.trim() && input.district?.trim()) },
  ];

  const roles = new Set(input.roles);
  if (roles.has("farmer")) {
    checks.push(
      { label: "Farm size", ok: Boolean(input.farmSize?.trim()) },
      { label: "Crops grown", ok: Boolean(input.crops && input.crops.length > 0) },
      { label: "Irrigation type", ok: Boolean(input.irrigationType?.trim()) },
      { label: "Soil type", ok: Boolean(input.soilType?.trim()) }
    );
  }
  if (roles.has("buyer") || roles.has("input_seller") || roles.has("equipment_provider") || roles.has("fpo")) {
    checks.push(
      { label: "Business / shop name", ok: Boolean(input.businessName?.trim()) },
      { label: "Business address", ok: Boolean(input.businessAddress?.trim()) },
      { label: "Verification document uploaded", ok: Boolean(input.docsSubmitted && input.docsSubmitted > 0) }
    );
  }
  if (roles.has("agronomist")) {
    checks.push(
      { label: "Agronomist qualification", ok: Boolean(input.qualification?.trim()) },
      { label: "Specialization", ok: Boolean(input.specialization?.trim()) },
      { label: "Certificate uploaded", ok: Boolean(input.docsSubmitted && input.docsSubmitted > 0) }
    );
  }

  const completed = checks.filter(c => c.ok).length;
  const total = checks.length;
  return {
    percent: total === 0 ? 0 : Math.round((completed / total) * 100),
    completed,
    total,
    missing: checks.filter(c => !c.ok).map(c => c.label),
  };
}

export function getExpiringDocuments(
  docs: VerificationDocRecord[],
  withinDays = 30,
  nowMs = Date.now()
): (VerificationDocRecord & { daysUntilExpiry: number; expired: boolean })[] {
  const out: (VerificationDocRecord & { daysUntilExpiry: number; expired: boolean })[] = [];
  for (const doc of docs) {
    if (!doc.expiresAt) continue;
    const expMs = new Date(doc.expiresAt).getTime();
    if (!Number.isFinite(expMs)) continue;
    const daysUntilExpiry = Math.ceil((expMs - nowMs) / 86400000);
    if (daysUntilExpiry <= withinDays) {
      out.push({ ...doc, daysUntilExpiry, expired: daysUntilExpiry < 0 });
    }
  }
  return out.sort((a, b) => a.daysUntilExpiry - b.daysUntilExpiry);
}

export function canPerformSensitiveAction(
  action: "post_listing" | "place_large_order" | "provide_expert_advice",
  badges: VerificationBadges
): { allowed: boolean; reason?: string } {
  if (action === "post_listing") {
    if (badges.businessVerified || badges.fpoVerified || badges.phoneVerified) return { allowed: true };
    return { allowed: false, reason: "Verify your phone number or business licence before posting listings." };
  }
  if (action === "place_large_order") {
    if (badges.businessVerified || badges.fpoVerified) return { allowed: true };
    return { allowed: false, reason: "Business or FPO verification is required for large commercial orders." };
  }
  if (action === "provide_expert_advice") {
    if (badges.expertVerified) return { allowed: true };
    return { allowed: false, reason: "Verified agronomist credentials are required before issuing expert advice." };
  }
  return { allowed: true };
}
