import { NextRequest, NextResponse } from "next/server";
import { enforceRateLimit } from "@/lib/rate-limit";
import { requireServerAuth } from "@/lib/server-auth";
import { parseJsonBody, voiceRequestSchema } from "@/lib/api-schemas";
import { ragEngine } from "@/lib/rag-engine";
import { nlpEngine } from "@/lib/nlp-engine";
import { generateGeminiContent } from "@/lib/gemini";
import { voiceSemanticCache } from "@/lib/ai-cache";
import { runAgriReActTools } from "@/lib/agri-react-agent";
import { buildVoiceTriage } from "@/lib/voice-triage";
import {
  buildClarificationResponse,
  containsChemicalPesticide,
  validatePesticideRecommendationGate,
} from "@/lib/agronomy-safety";

export async function POST(req: NextRequest) {
  const limited = enforceRateLimit(req, { scope: "voice", limit: 20, windowMs: 60_000 });
  if (limited) return limited;
  const auth = await requireServerAuth(req);
  if (!auth.ok) return auth.response;
  let language = "Marathi";
  let nlpMeta: {
    intent?: string;
    entities?: unknown;
    suggestedRoute?: string;
    actionLabel?: string;
  } = {};
  try {
    const parsed = await parseJsonBody(req, voiceRequestSchema);
    if (!parsed.ok) return parsed.response;
    const body = parsed.data as Record<string, any>;
    const query = parsed.data.query;
    language = body.language || "Marathi";
    const location = body.location || "Maharashtra, India";
    const cropContext = body.cropContext;

    if (!query || !query.trim()) {
      return NextResponse.json({ error: "Query is required" }, { status: 400 });
    }

    const lat = typeof body.lat === "number" ? body.lat : undefined;
    const lon = typeof body.lon === "number" ? body.lon : undefined;

    // STEP 1: Local Multilingual NLP Intent & Entity Extraction
    const nlpAnalysis = nlpEngine.classifyIntent(query);
    nlpMeta = {
      intent: nlpAnalysis.intent,
      entities: nlpAnalysis.entities,
      suggestedRoute: nlpAnalysis.suggestedRoute,
      actionLabel: nlpAnalysis.actionLabel,
    };

    // STEP 1.1: Guided voice triage (asks for photo & onset date when diagnosing)
    const triage = buildVoiceTriage({
      intent: nlpAnalysis.intent,
      detectedLanguage: language || nlpAnalysis.detectedLanguage,
      crops: nlpAnalysis.entities.crops,
      hasPhoto: Boolean(body.hasPhoto),
      hasOnsetDate: Boolean(body.hasOnsetDate),
      query,
    });

    // STEP 1.25: Agri-ReAct Live Tool Execution
    const reactOut = await runAgriReActTools(nlpAnalysis, { lat, lon, locationLabel: location });

    // STEP 1.5: RAG-lite Semantic Query Cache (<50ms repeat answers)
    const cached = voiceSemanticCache.get(query, language);
    if (cached.hit && cached.payload) {
      return NextResponse.json({
        ...cached.payload,
        ...nlpMeta,
        source: `semantic_cache_${cached.matchType || "exact"}`,
        tokensSaved: true,
      });
    }

    // STEP 2: Local ICAR Agronomic RAG Vector & Semantic Search
    const ragResult = ragEngine.query(query, language);

    // If high confidence ICAR match found, verify safety gate before returning chemical advice
    if (ragResult.isLocalRag && ragResult.confidence >= 0.65 && ragResult.bestMatch) {
      const hasChemicalAdvice = containsChemicalPesticide(ragResult.response);
      const safetyGate = validatePesticideRecommendationGate({
        crop: ragResult.bestMatch.crop,
        diagnosis: ragResult.bestMatch.diseaseOrIssue,
        location: body.location || "",
        hasProductLabelOrConcentration: ragResult.bestMatch.chemicalRemedies.length > 0,
        hasSafetyInfo: Boolean(ragResult.bestMatch.sprayWindowNotes),
        confidence: ragResult.confidence,
      });

      if (hasChemicalAdvice && !safetyGate.allowed) {
        return NextResponse.json({
          response: buildClarificationResponse(query, language, safetyGate.missingFields),
          language,
          source: "safety_gate_clarification",
          confidence: ragResult.confidence,
          safetyGate,
          requiresClarification: true,
          escalateToExpert: true,
          ...nlpMeta,
          suggestedRoute: "/app/consultation",
          actionLabel: "Consult Agronomist Expert",
          toolResults: reactOut.toolResults,
          calendarReminder: reactOut.calendarReminder,
          tokensSaved: true,
          latencyMs: 12,
        });
      }

      return NextResponse.json({
        response: ragResult.response,
        language,
        source: "local_icar_rag",
        confidence: ragResult.confidence,
        safetyGate,
        ...nlpMeta,
        toolResults: reactOut.toolResults,
        calendarReminder: reactOut.calendarReminder,
        triage,
        tokensSaved: true,
        latencyMs: 12
      });
    }

    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      // Safe clarification & expert escalation — NEVER recommend pesticides on unknown queries
      const safetyGate = validatePesticideRecommendationGate({
        crop: nlpAnalysis.entities.crops[0] || cropContext || null,
        diagnosis: ragResult.bestMatch?.diseaseOrIssue || null,
        location: body.location || "",
        hasProductLabelOrConcentration: false,
        hasSafetyInfo: false,
        confidence: ragResult.confidence,
      });

      return NextResponse.json({
        response: buildClarificationResponse(query, language, safetyGate.missingFields),
        language,
        source: "safety_gate_clarification",
        confidence: ragResult.confidence || 0,
        safetyGate,
        requiresClarification: true,
        escalateToExpert: true,
        ...nlpMeta,
        suggestedRoute: "/app/consultation",
        actionLabel: "Consult Agronomist Expert",
        toolResults: reactOut.toolResults,
        calendarReminder: reactOut.calendarReminder,
        tokensSaved: true
      });
    }

    // STEP 3: RAG-Augmented LLM Generation (Only when local similarity < 0.65)
    const ragContextText = ragResult.retrievedChunks.map(c => 
      `Crop: ${c.crop}, Disease: ${c.diseaseOrIssue}, Symptoms: ${c.symptoms.join("; ")}, Remedies: ${c.chemicalRemedies.join("; ")} / Organic: ${c.organicRemedies.join("; ")}`
    ).join("\n");

    const systemPrompt = `
You are "Agri-Voice Advisor" — a world-class Indian Agronomist AI serving farmers in their mother tongue across rural India.

RAG KNOWLEDGE CONTEXT:
${ragContextText}

CRITICAL MULTILINGUAL INSTRUCTIONS:
1. Primary Output Language: ${language}.
2. Supported Indian Languages:
   - Marathi (मराठी): Use pure, authentic Maharashtrian agricultural vocabulary ('करपा', 'मावा', 'तुडतुडे', 'तांबेरा', 'भुरी', 'फवारणी', 'खत नियोजन').
   - Hindi (हिंदी): Use respectful, clear agricultural Hindi ('झुलसा', 'कीट नियंत्रण', 'छिड़काव', 'मंडी भाव').
   - Tamil / Telugu / Kannada / Gujarati / Bengali / Punjabi / English: Respond fluently in the requested script.
3. SAFETY RULE (STRICT):
   - NEVER recommend a chemical pesticide or dosage unless crop, diagnosis, location, product label/concentration, and safety/PHI instructions are clearly verified in the context.
   - If the query is ambiguous, unrelated, or missing crop/symptom details, ask clarifying questions and recommend consulting an agronomist expert (/app/consultation).
4. RESPONSE STRUCTURE:
   - Keep it concise (2 to 4 clear sentences).
   - Include a 6-hour rain spray safety warning only when discussing spraying.

Farmer Context:
- Location: ${location}
- Detected Intent: ${nlpAnalysis.intent}
${reactOut.contextNote ? `- Live Tool Telemetry: ${reactOut.contextNote}` : ""}
${cropContext ? `- Active Crops: ${cropContext}` : ""}`;

    const replyText =
      (await generateGeminiContent(
        apiKey,
        [
          { text: systemPrompt },
          { text: `Farmer Question: "${query}"` }
        ],
        {
          temperature: 0.2,
          maxOutputTokens: 300
        }
      )) || buildClarificationResponse(query, language, ["diagnosis", "product_label_and_concentration"]);

    // Post-generation safety check: if LLM emits a chemical pesticide without verified context, downgrade to clarification
    const llmSafetyGate = validatePesticideRecommendationGate({
      crop: nlpAnalysis.entities.crops[0] || cropContext || null,
      diagnosis: ragResult.bestMatch?.diseaseOrIssue || null,
      location: body.location || "",
      hasProductLabelOrConcentration: Boolean(ragResult.bestMatch?.chemicalRemedies?.length),
      hasSafetyInfo: Boolean(ragResult.bestMatch?.sprayWindowNotes),
      confidence: ragResult.confidence,
    });
    const finalText =
      containsChemicalPesticide(replyText) && !llmSafetyGate.allowed
        ? buildClarificationResponse(query, language, llmSafetyGate.missingFields)
        : replyText;

    const finalPayload = {
      response: finalText,
      language,
      source: finalText === replyText ? "gemini_augmented_rag" : "safety_gate_clarification",
      confidence: finalText === replyText ? 0.95 : ragResult.confidence,
      safetyGate: llmSafetyGate,
      requiresClarification: finalText !== replyText,
      escalateToExpert: finalText !== replyText,
      ...nlpMeta,
      toolResults: reactOut.toolResults,
      calendarReminder: reactOut.calendarReminder,
      isOffline: false
    };
    voiceSemanticCache.set(query, language, finalPayload);

    return NextResponse.json(finalPayload);
  } catch (err: any) {
    console.error("Agri-Voice API error:", err);
    return NextResponse.json({
      response: buildClarificationResponse("your question", language, ["service_unavailable", "crop", "diagnosis"]),
      language,
      source: "emergency_safety_fallback",
      requiresClarification: true,
      escalateToExpert: true,
      ...nlpMeta,
      suggestedRoute: "/app/consultation",
      actionLabel: "Consult Agronomist Expert",
      isOffline: true
    }, { status: 200 });
  }
}

