export interface RecordedHashEntry {
  contentHash: string;
  dHash?: string;
  label: string;
  createdAt: string;
}

/**
 * Computes a SHA-256 hex digest using Web Crypto (browser & Node 20+).
 */
export async function computeSha256Hex(input: string | ArrayBuffer): Promise<string> {
  const bytes =
    typeof input === "string"
      ? new TextEncoder().encode(input)
      : new Uint8Array(input);
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    // Fallback deterministic FNV-1a hex if subtle is unavailable
    let h = 0x811c9dc5;
    for (let i = 0; i < bytes.length; i++) {
      h ^= bytes[i];
      h = Math.imul(h, 0x01000193);
    }
    return (h >>> 0).toString(16).padStart(8, "0");
  }
  const digest = await subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map(b => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Pure 64-bit difference hash (dHash) over an RGBA pixel buffer.
 * Resamples/samples a 9x8 grid and compares adjacent horizontal luminance values.
 * Returns a 16-character hex string (64 bits).
 */
export function computeDHashFromPixels(
  rgba: Uint8ClampedArray | number[],
  width: number,
  height: number
): string {
  if (width < 9 || height < 8) return "0000000000000000";

  const luma = (x: number, y: number): number => {
    const px = Math.min(width - 1, Math.max(0, Math.floor((x / 9) * width)));
    const py = Math.min(height - 1, Math.max(0, Math.floor((y / 8) * height)));
    const idx = (py * width + px) * 4;
    const r = rgba[idx] ?? 0;
    const g = rgba[idx + 1] ?? 0;
    const b = rgba[idx + 2] ?? 0;
    return 0.299 * r + 0.587 * g + 0.114 * b;
  };

  let hex = "";
  let nibble = 0;
  let bitCount = 0;

  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const left = luma(x, y);
      const right = luma(x + 1, y);
      nibble = (nibble << 1) | (left > right ? 1 : 0);
      bitCount++;
      if (bitCount === 4) {
        hex += nibble.toString(16);
        nibble = 0;
        bitCount = 0;
      }
    }
  }
  return hex.padEnd(16, "0");
}

/**
 * Computes Hamming distance (0..64) between two 16-char hex dHashes.
 */
export function dHashHammingDistance(hexA: string, hexB: string): number {
  if (!hexA || !hexB || hexA.length !== 16 || hexB.length !== 16) return 64;
  let dist = 0;
  for (let i = 0; i < 16; i++) {
    const xor = parseInt(hexA[i], 16) ^ parseInt(hexB[i], 16);
    dist += (xor & 1) + ((xor >> 1) & 1) + ((xor >> 2) & 1) + ((xor >> 3) & 1);
  }
  return dist;
}

/**
 * Browser helper: draws an image onto a 9x8 canvas and returns its 64-bit dHash.
 */
export async function computeImageDHash(imageSrc: string): Promise<string | undefined> {
  if (typeof window === "undefined") return undefined;
  return new Promise(resolve => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const w = 36;
        const h = 32;
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) return resolve(undefined);
        ctx.drawImage(img, 0, 0, w, h);
        const data = ctx.getImageData(0, 0, w, h).data;
        resolve(computeDHashFromPixels(data, w, h));
      } catch {
        resolve(undefined);
      }
    };
    img.onerror = () => resolve(undefined);
    img.src = imageSrc;
  });
}

function hashStorageKey(userId?: string | null) {
  return `agriguard_hashes_${userId || "guest"}`;
}

export function findDuplicateImage(
  userId: string | null | undefined,
  contentHash: string,
  dHash?: string
): { isDuplicate: boolean; reason?: string; matchedLabel?: string } {
  if (typeof window === "undefined") return { isDuplicate: false };
  try {
    const raw = window.localStorage.getItem(hashStorageKey(userId));
    const list: RecordedHashEntry[] = raw ? JSON.parse(raw) : [];
    for (const item of list) {
      if (item.contentHash === contentHash) {
        return { isDuplicate: true, reason: "Exact image already saved", matchedLabel: item.label };
      }
      if (dHash && item.dHash && dHashHammingDistance(dHash, item.dHash) <= 6) {
        return { isDuplicate: true, reason: "Visually similar photo already saved", matchedLabel: item.label };
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return { isDuplicate: false };
}

export function recordImageHash(
  userId: string | null | undefined,
  entry: RecordedHashEntry
): void {
  if (typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(hashStorageKey(userId));
    const list: RecordedHashEntry[] = raw ? JSON.parse(raw) : [];
    list.unshift(entry);
    window.localStorage.setItem(hashStorageKey(userId), JSON.stringify(list.slice(0, 100)));
  } catch {
    // Ignore storage write errors
  }
}
