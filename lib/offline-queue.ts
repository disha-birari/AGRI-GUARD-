export interface OfflineQueueItem {
  id: string;
  kind: "scan" | "farm_record";
  payload: Record<string, unknown>;
  queuedAt: string;
}

const QUEUE_KEY = "agriguard_offline_sync_queue";

export function enqueueOfflineItem(
  kind: OfflineQueueItem["kind"],
  payload: Record<string, unknown>
): OfflineQueueItem {
  const item: OfflineQueueItem = {
    id: `oq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    kind,
    payload,
    queuedAt: new Date().toISOString(),
  };
  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(QUEUE_KEY);
      const list: OfflineQueueItem[] = raw ? JSON.parse(raw) : [];
      list.push(item);
      window.localStorage.setItem(QUEUE_KEY, JSON.stringify(list.slice(-50)));
    } catch {
      // Ignore storage error
    }
  }
  return item;
}

export function getOfflineQueue(): OfflineQueueItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(QUEUE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function clearOfflineQueue(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(QUEUE_KEY);
  } catch {
    // Ignore storage error
  }
}
