import { NextRequest, NextResponse } from "next/server";
import { enforceRateLimit } from "@/lib/rate-limit";
import { requireServerAuth } from "@/lib/server-auth";

const WHISPER_LANG_MAP: Record<string, string> = {
  Marathi: "mr",
  Hindi: "hi",
  English: "en",
  Tamil: "ta",
  Telugu: "te",
  Kannada: "kn",
  Gujarati: "gu",
  Bengali: "bn",
  Punjabi: "pa",
};

export async function POST(req: NextRequest) {
  const limited = enforceRateLimit(req, { scope: "transcribe", limit: 15, windowMs: 60_000 });
  if (limited) return limited;
  const auth = await requireServerAuth(req);
  if (!auth.ok) return auth.response;
  try {
    const groqKey = process.env.GROQ_API_KEY;
    if (!groqKey) {
      return NextResponse.json(
        { error: "Whisper transcription requires GROQ_API_KEY in .env.local. Use Chrome/Edge mic or type your query." },
        { status: 503 }
      );
    }

    const formData = await req.formData();
    const audio = formData.get("audio");
    const language = String(formData.get("language") || "English");

    if (!audio || !(audio instanceof Blob)) {
      return NextResponse.json({ error: "Audio recording is required." }, { status: 400 });
    }

    const langCode = WHISPER_LANG_MAP[language] || "en";
    const models = ["whisper-large-v3-turbo", "whisper-large-v3"];

    for (const model of models) {
      const forward = new FormData();
      forward.append("file", audio, "voice.webm");
      forward.append("model", model);
      forward.append("language", langCode);
      forward.append("response_format", "verbose_json");

      const res = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
        method: "POST",
        headers: { Authorization: `Bearer ${groqKey}` },
        body: forward,
        signal: AbortSignal.timeout(20000),
      });

      if (res.ok) {
        const json = await res.json();
        return NextResponse.json({
          text: (json.text || "").trim(),
          language,
          model,
        });
      }
    }

    return NextResponse.json({ error: "Whisper transcription failed." }, { status: 502 });
  } catch (err: any) {
    console.error("Transcribe API error:", err);
    return NextResponse.json({ error: "Failed to transcribe audio." }, { status: 500 });
  }
}
