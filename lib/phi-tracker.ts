export interface PhiSprayRecord {
  chemical: string;
  phiDays: number;
  sprayedAt: string;
  safeHarvestAt: string;
}

function key(userId?: string | null) {
  return `agriguard_phi_${userId || "guest"}`;
}

export function recordChemicalSpray(
  userId: string | null | undefined,
  chemical: string,
  phiDays: number
): PhiSprayRecord {
  const now = new Date();
  const safeDate = new Date(now.getTime() + Math.max(0, phiDays) * 86400000);
  const record: PhiSprayRecord = {
    chemical,
    phiDays,
    sprayedAt: now.toISOString(),
    safeHarvestAt: safeDate.toISOString(),
  };
  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(key(userId));
      const list: PhiSprayRecord[] = raw ? JSON.parse(raw) : [];
      list.unshift(record);
      window.localStorage.setItem(key(userId), JSON.stringify(list.slice(0, 20)));
    } catch {
      // Ignore storage error
    }
  }
  return record;
}

export function evaluatePhiRecords(
  records: PhiSprayRecord[],
  nowMs: number = Date.now()
): {
  latest: PhiSprayRecord | null;
  daysRemaining: number;
  isSafeToHarvest: boolean;
  activeRecords: PhiSprayRecord[];
} {
  if (!records || records.length === 0) {
    return { latest: null, daysRemaining: 0, isSafeToHarvest: true, activeRecords: [] };
  }

  let binding: PhiSprayRecord | null = null;
  let maxSafeTs = -Infinity;
  const activeRecords: PhiSprayRecord[] = [];

  for (const rec of records) {
    const safeTs = new Date(rec.safeHarvestAt).getTime();
    if (!Number.isFinite(safeTs)) continue;
    if (safeTs > nowMs) activeRecords.push(rec);
    if (safeTs > maxSafeTs) {
      maxSafeTs = safeTs;
      binding = rec;
    }
  }

  if (!binding) {
    return { latest: null, daysRemaining: 0, isSafeToHarvest: true, activeRecords: [] };
  }

  const diffMs = maxSafeTs - nowMs;
  const daysRemaining = Math.max(0, Math.ceil(diffMs / 86400000));
  return {
    latest: binding,
    daysRemaining,
    isSafeToHarvest: daysRemaining === 0,
    activeRecords,
  };
}

export function getLatestPhiStatus(userId?: string | null): {
  latest: PhiSprayRecord | null;
  daysRemaining: number;
  isSafeToHarvest: boolean;
  activeRecords: PhiSprayRecord[];
} {
  if (typeof window === "undefined") {
    return { latest: null, daysRemaining: 0, isSafeToHarvest: true, activeRecords: [] };
  }
  try {
    const raw = window.localStorage.getItem(key(userId));
    const list: PhiSprayRecord[] = raw ? JSON.parse(raw) : [];
    return evaluatePhiRecords(list, Date.now());
  } catch {
    return { latest: null, daysRemaining: 0, isSafeToHarvest: true, activeRecords: [] };
  }
}
