/**
 * Dense Vector Embeddings & Local 256-dim Trigram Fallback
 * Supports Gemini `gemini-embedding-001` online with deterministic Unicode-safe local fallback.
 */

function fnv1a32(str: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * Generates a deterministic L2-normalized 256-dim vector using word + character-trigram hashing.
 * Works across English, Devanagari (Hindi/Marathi), Tamil, Telugu, Kannada, Gujarati, Bengali, and Punjabi.
 */
export function embedTextLocal(text: string, dims = 256): number[] {
  const vec = new Array<number>(dims).fill(0);
  const normalized = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!normalized) return vec;

  const words = normalized.split(" ");
  for (const w of words) {
    if (!w) continue;
    const wh = fnv1a32(`w:${w}`);
    vec[wh % dims] += 2.0;

    // Character trigrams for morphological & transliteration resilience
    const padded = `^${w}$`;
    for (let i = 0; i <= padded.length - 3; i++) {
      const tri = padded.slice(i, i + 3);
      const th = fnv1a32(`t:${tri}`);
      vec[th % dims] += 0.8;
    }
  }

  let norm = 0;
  for (let i = 0; i < dims; i++) norm += vec[i] * vec[i];
  const mag = Math.sqrt(norm);
  if (mag > 0) {
    for (let i = 0; i < dims; i++) vec[i] /= mag;
  }
  return vec;
}

/**
 * Cosine similarity between two vectors. Returns 0 if dimensions mismatch or zero-norm.
 */
export function cosineSimilarity(a: number[], b: number[]): number {
  if (!a.length || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom > 0 ? dot / denom : 0;
}

/**
 * Generates a dense embedding via Gemini `gemini-embedding-001` when an API key is available,
 * falling back cleanly to `embedTextLocal`.
 */
export async function embedText(text: string, apiKey?: string): Promise<{ vector: number[]; provider: "gemini" | "local_trigram" }> {
  if (apiKey) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:embedContent?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            content: { parts: [{ text }] },
          }),
          signal: AbortSignal.timeout(6000),
        }
      );
      if (res.ok) {
        const json = await res.json();
        const values = json?.embedding?.values;
        if (Array.isArray(values) && values.length > 0) {
          return { vector: values, provider: "gemini" };
        }
      }
    } catch {
      // Fallback to local embedding
    }
  }
  return { vector: embedTextLocal(text), provider: "local_trigram" };
}
