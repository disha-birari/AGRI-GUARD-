const GEMINI_MODELS = [
  "gemini-flash-lite-latest",
  "gemini-flash-latest",
  "gemini-3.1-flash-lite-preview",
];

export interface GeminiPart {
  text?: string;
  inlineData?: {
    mimeType: string;
    data: string;
  };
}

export async function resolveImageData(
  image: string
): Promise<{ mimeType: string; base64Data: string } | null> {
  const mimeTypeMatch = image.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,/);
  if (mimeTypeMatch) {
    return {
      mimeType: mimeTypeMatch[1],
      base64Data: image.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, ""),
    };
  }

  if (image.startsWith("https://") || image.startsWith("http://")) {
    const imgRes = await fetch(image, { signal: AbortSignal.timeout(8000) });
    if (!imgRes.ok) return null;
    const arrayBuffer = await imgRes.arrayBuffer();
    const mimeType = imgRes.headers.get("content-type")?.split(";")[0] || "image/jpeg";
    const base64Data = Buffer.from(arrayBuffer).toString("base64");
    return { mimeType, base64Data };
  }

  return null;
}

export function cleanJsonResponse(raw: string): string {
  return raw
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```$/i, "")
    .trim();
}

export async function generateGeminiContent(
  apiKey: string,
  parts: GeminiPart[],
  generationConfig?: Record<string, unknown>
): Promise<string> {
  let lastError: Error | null = null;

  for (const model of GEMINI_MODELS) {
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts }],
            ...(generationConfig ? { generationConfig } : {}),
          }),
          signal: AbortSignal.timeout(15000),
        }
      );

      if (!response.ok) {
        lastError = new Error(`Gemini model ${model} responded with status ${response.status}`);
        continue;
      }

      const data = await response.json();
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (text) {
        return text;
      }
      lastError = new Error(`Gemini model ${model} returned empty content`);
    } catch (err: any) {
      lastError = err instanceof Error ? err : new Error(String(err));
    }
  }

  // Multi-provider failover for text-only prompts: Groq -> OpenRouter
  const hasImage = parts.some(p => Boolean(p.inlineData));
  const combinedPrompt = parts.map(p => p.text || "").filter(Boolean).join("\n\n");

  if (!hasImage && combinedPrompt) {
    const groqKey = process.env.GROQ_API_KEY;
    if (groqKey) {
      try {
        const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${groqKey}` },
          body: JSON.stringify({
            model: "llama-3.3-70b-versatile",
            messages: [{ role: "user", content: combinedPrompt }],
            temperature: 0.2,
          }),
          signal: AbortSignal.timeout(15000),
        });
        if (res.ok) {
          const json = await res.json();
          const text = json?.choices?.[0]?.message?.content;
          if (text) return text;
        }
      } catch (err: any) {
        lastError = err instanceof Error ? err : new Error(String(err));
      }
    }

    const openRouterKey = process.env.OPENROUTER_API_KEY;
    if (openRouterKey) {
      try {
        const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${openRouterKey}` },
          body: JSON.stringify({
            model: "google/gemini-2.0-flash-001",
            messages: [{ role: "user", content: combinedPrompt }],
          }),
          signal: AbortSignal.timeout(15000),
        });
        if (res.ok) {
          const json = await res.json();
          const text = json?.choices?.[0]?.message?.content;
          if (text) return text;
        }
      } catch (err: any) {
        lastError = err instanceof Error ? err : new Error(String(err));
      }
    }
  }

  throw lastError || new Error("All LLM providers failed");
}
