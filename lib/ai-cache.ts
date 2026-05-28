/**
 * Crop-Aware RAG-lite Semantic Query Cache
 * Serves exact matches and high-overlap same-crop paraphrases (Jaccard >= 0.80)
 * in <50ms without LLM calls. Never serves a cached answer across different crops.
 */

export interface CachedAIEntry {
  normalizedQuery: string;
  language: string;
  tokens: Set<string>;
  crops: Set<string>;
  payload: Record<string, unknown>;
  createdAt: number;
}

const CROP_ALIASES: Record<string, string[]> = {
  tomato: ["tomato", "tomatoes", "टोमॅटो", "टमाटर", "தக்காளி", "టమాటా"],
  onion: ["onion", "onions", "kanda", "कांदा", "प्याज", "வெங்காயம்"],
  wheat: ["wheat", "gahu", "गहू", "गेहूं", "गव्हावरील"],
  rice: ["rice", "paddy", "bhat", "dhan", "भात", "धान"],
  chilli: ["chilli", "chili", "mirchi", "मिरची", "मिर्च"],
  potato: ["potato", "batata", "aalu", "बटाटा", "आलू"],
  cotton: ["cotton", "kapus", "कापूस", "कपास"],
  soybean: ["soybean", "soya", "सोयाबीन"],
  grapes: ["grape", "grapes", "द्राक्ष", "अंगूर"],
  sugarcane: ["sugarcane", "cane", "ऊस", "गन्ना"],
  maize: ["maize", "corn", "मका", "मक्का"],
  garlic: ["garlic", "lasun", "लसूण", "लहसुन"],
  mango: ["mango", "आंबा", "आम"],
  banana: ["banana", "केळी", "केला"],
};

function extractCrops(text: string): Set<string> {
  const lower = text.toLowerCase();
  const found = new Set<string>();
  for (const [canonical, aliases] of Object.entries(CROP_ALIASES)) {
    if (aliases.some(a => lower.includes(a))) {
      found.add(canonical);
    }
  }
  return found;
}

function sameCropSet(a: Set<string>, b: Set<string>): boolean {
  if (a.size !== b.size) return false;
  for (const c of a) {
    if (!b.has(c)) return false;
  }
  return true;
}

function tokenizeForCache(text: string): Set<string> {
  const cleaned = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter(t => t.length >= 2);
  return new Set(cleaned);
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const t of a) {
    if (b.has(t)) intersection++;
  }
  const union = a.size + b.size - intersection;
  return union > 0 ? intersection / union : 0;
}

export class SemanticAICache {
  private entries: CachedAIEntry[] = [];
  private maxEntries: number;
  private ttlMs: number;

  constructor(maxEntries = 150, ttlMs = 1000 * 60 * 60 * 6) {
    this.maxEntries = maxEntries;
    this.ttlMs = ttlMs;
  }

  get(
    query: string,
    language: string,
    minJaccard = 0.8
  ): { hit: boolean; payload?: Record<string, unknown>; matchType?: "exact" | "semantic" } {
    const now = Date.now();
    this.entries = this.entries.filter(e => now - e.createdAt < this.ttlMs);

    const norm = query.toLowerCase().replace(/\s+/g, " ").trim();
    const qTokens = tokenizeForCache(norm);
    const qCrops = extractCrops(norm);

    // 1. Exact normalized match
    const exact = this.entries.find(e => e.language === language && e.normalizedQuery === norm);
    if (exact) {
      return { hit: true, payload: exact.payload, matchType: "exact" };
    }

    // 2. Strict crop-matched semantic Jaccard match (high threshold >= 0.80)
    let bestScore = 0;
    let bestEntry: CachedAIEntry | null = null;
    for (const e of this.entries) {
      if (e.language !== language) continue;
      if (!sameCropSet(qCrops, e.crops)) continue;
      const score = jaccard(qTokens, e.tokens);
      if (score >= minJaccard && score > bestScore) {
        bestScore = score;
        bestEntry = e;
      }
    }

    if (bestEntry) {
      return { hit: true, payload: bestEntry.payload, matchType: "semantic" };
    }
    return { hit: false };
  }

  set(query: string, language: string, payload: Record<string, unknown>): void {
    const norm = query.toLowerCase().replace(/\s+/g, " ").trim();
    if (!norm) return;
    this.entries.unshift({
      normalizedQuery: norm,
      language,
      tokens: tokenizeForCache(norm),
      crops: extractCrops(norm),
      payload,
      createdAt: Date.now(),
    });
    if (this.entries.length > this.maxEntries) {
      this.entries.length = this.maxEntries;
    }
  }

  clear(): void {
    this.entries = [];
  }
}

export const voiceSemanticCache = new SemanticAICache();
