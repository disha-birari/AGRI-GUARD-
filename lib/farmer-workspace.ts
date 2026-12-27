/**
 * Offline-ready Farmer Workspace data layer (farms, fields, crop cycles, activities).
 * Persists per-user records in localStorage for instant PWA offline entry.
 */

export type ActivityType = "sowing" | "irrigation" | "fertiliser" | "spraying" | "pruning" | "harvesting";
export type ShareScope = "none" | "agronomist" | "buyer" | "both";

export interface FarmRecord {
  id: string;
  userId: string;
  name: string;
  state: string;
  district: string;
  village?: string;
  totalAcres: number;
  createdAt: string;
}

export interface FieldRecord {
  id: string;
  farmId: string;
  name: string;
  areaAcres: number;
  soilType: string;
  irrigationType: string;
  centerLat?: number;
  centerLon?: number;
  boundaryCoords?: [number, number][]; // [lat, lon] polygon vertices
  createdAt: string;
}

export interface CropCycleRecord {
  id: string;
  fieldId?: string;
  crop: string;
  variety: string;
  sowingDate: string; // YYYY-MM-DD
  expectedHarvestDate: string; // YYYY-MM-DD
  areaAcres: number;
  status: "active" | "harvested" | "failed";
  createdAt: string;
}

export interface FarmActivityRecord {
  id: string;
  fieldId?: string;
  cropCycleId?: string;
  activityType: ActivityType;
  title: string;
  notes: string;
  photoDataUrl?: string;
  scheduledFor?: string; // YYYY-MM-DD
  completed: boolean;
  sharedWith: ShareScope;
  createdAt: string;
}

export interface FarmerWorkspaceData {
  farms: FarmRecord[];
  fields: FieldRecord[];
  cropCycles: CropCycleRecord[];
  activities: FarmActivityRecord[];
}

function storageKey(userId?: string | null) {
  return `agriguard_workspace_${userId || "guest"}`;
}

export function loadFarmerWorkspace(userId?: string | null): FarmerWorkspaceData {
  if (typeof window === "undefined") {
    return { farms: [], fields: [], cropCycles: [], activities: [] };
  }
  try {
    const raw = window.localStorage.getItem(storageKey(userId));
    if (!raw) return { farms: [], fields: [], cropCycles: [], activities: [] };
    const parsed = JSON.parse(raw) as Partial<FarmerWorkspaceData>;
    return {
      farms: Array.isArray(parsed.farms) ? parsed.farms : [],
      fields: Array.isArray(parsed.fields) ? parsed.fields : [],
      cropCycles: Array.isArray(parsed.cropCycles) ? parsed.cropCycles : [],
      activities: Array.isArray(parsed.activities) ? parsed.activities : [],
    };
  } catch {
    return { farms: [], fields: [], cropCycles: [], activities: [] };
  }
}

export function saveFarmerWorkspace(userId: string | null | undefined, data: FarmerWorkspaceData): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(storageKey(userId), JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

export function computeCropGrowthStage(
  sowingDate: string,
  expectedHarvestDate?: string,
  nowMs: number = Date.now()
): { daysSinceSowing: number; stage: "Germination" | "Vegetative" | "Flowering / Fruit Set" | "Maturity / Harvest Ready"; progressPct: number } {
  const sowMs = new Date(sowingDate).getTime();
  if (!Number.isFinite(sowMs)) {
    return { daysSinceSowing: 0, stage: "Germination", progressPct: 0 };
  }
  const daysSinceSowing = Math.max(0, Math.floor((nowMs - sowMs) / 86400000));
  const harvMs = expectedHarvestDate ? new Date(expectedHarvestDate).getTime() : sowMs + 90 * 86400000;
  const totalDays = Math.max(1, Math.round((harvMs - sowMs) / 86400000));
  const progressPct = Math.max(0, Math.min(100, Math.round((daysSinceSowing / totalDays) * 100)));

  let stage: "Germination" | "Vegetative" | "Flowering / Fruit Set" | "Maturity / Harvest Ready" = "Germination";
  if (progressPct >= 80) stage = "Maturity / Harvest Ready";
  else if (progressPct >= 45) stage = "Flowering / Fruit Set";
  else if (progressPct >= 15) stage = "Vegetative";

  return { daysSinceSowing, stage, progressPct };
}

export function getSchemeInsuranceReminders(): { id: string; title: string; detail: string; actionPath: string }[] {
  return [
    {
      id: "pmfby",
      title: "PMFBY Crop Insurance",
      detail: "Report localized weather/hailstorm damage within 72 hours to stay eligible for claims.",
      actionPath: "/app/insurance",
    },
    {
      id: "shc",
      title: "Soil Health Card Check",
      detail: "Upload your Soil Health Card to verify NPK and pH before basal fertilizer application.",
      actionPath: "/app/ocr",
    },
  ];
}
