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

export function getLatestPhiStatus(userId?: string | null): {
  latest: PhiSprayRecord | null;
  daysRemaining: number;
  isSafeToHarvest: boolean;
} {
  if (typeof window === "undefined") {
    return { latest: null, daysRemaining: 0, isSafeToHarvest: true };
  }
  try {
    const raw = window.localStorage.getItem(key(userId));
    const list: PhiSprayRecord[] = raw ? JSON.parse(raw) : [];
    const latest = list[0] || null;
    if (!latest) return { latest: null, daysRemaining: 0, isSafeToHarvest: true };
    const diffMs = new Date(latest.safeHarvestAt).getTime() - Date.now();
    const daysRemaining = Math.max(0, Math.ceil(diffMs / 86400000));
    return {
      latest,
      daysRemaining,
      isSafeToHarvest: daysRemaining === 0,
    };
  } catch {
    return { latest: null, daysRemaining: 0, isSafeToHarvest: true };
  }
}
