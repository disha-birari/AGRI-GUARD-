import { NextRequest, NextResponse } from "next/server";
import { requireServerAuth } from "@/lib/server-auth";
import { apiActionSchema, parseJsonBody } from "@/lib/api-schemas";
import { computeConsultationMetrics, type ConsultationCase } from "@/lib/consultation";

interface CaseMsg {
  id: string;
  caseId: string;
  senderId: string;
  senderRole: "farmer" | "expert" | "admin";
  body: string;
  createdAt: string;
}

const casesStore: ConsultationCase[] = [];
const messagesStore: CaseMsg[] = [];
const expertStatusStore = new Map<string, { verified: boolean; suspended: boolean }>();

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const scope = searchParams.get("scope");
    const userId = searchParams.get("userId");

    let cases = [...casesStore];
    if (scope === "farmer" && userId) {
      cases = cases.filter(c => c.farmerId === userId);
    } else if (scope === "expert" && userId) {
      cases = cases.filter(c => c.expertId === userId || c.status === "open");
    }

    const metrics = computeConsultationMetrics(casesStore);
    return NextResponse.json({
      cases,
      messages: messagesStore,
      metrics,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error("Consultations GET error:", err);
    return NextResponse.json({ error: "Failed to load consultations." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireServerAuth(req);
    if (!auth.ok) return auth.response;
    const parsed = await parseJsonBody(req, apiActionSchema);
    if (!parsed.ok) return parsed.response;
    const body = parsed.data as Record<string, any>;
    const action = parsed.data.action;
    const nowIso = new Date().toISOString();

    if (action === "create_case") {
      if (!body.crop || !body.question) {
        return NextResponse.json({ error: "crop and question are required." }, { status: 400 });
      }
      const record: ConsultationCase = {
        id: `CON-${Date.now().toString().slice(-6)}`,
        farmerId: String(body.farmerId || "farmer-guest"),
        farmerName: String(body.farmerName || "Farmer"),
        crop: String(body.crop).trim(),
        issueSummary: String(body.issueSummary || body.question).slice(0, 100),
        question: String(body.question).trim(),
        mode: body.mode === "paid" ? "paid" : "free",
        shareFarmRecords: Boolean(body.shareFarmRecords),
        status: "open",
        createdAt: nowIso,
      };
      casesStore.unshift(record);
      return NextResponse.json({ success: true, case: record });
    }

    if (action === "accept_case" || action === "decline_case" || action === "request_more_info") {
      const target = casesStore.find(c => c.id === body.caseId);
      if (!target) return NextResponse.json({ error: "Case not found." }, { status: 404 });
      if (!target.firstResponseAt) target.firstResponseAt = nowIso;
      if (action === "accept_case") {
        target.status = "accepted";
        target.expertId = String(body.expertId || "expert-guest");
        target.expertName = String(body.expertName || "Certified Agronomist");
      } else if (action === "decline_case") {
        target.status = "declined";
      } else {
        target.status = "info_requested";
      }
      return NextResponse.json({ success: true, case: target });
    }

    if (action === "submit_recommendation") {
      const target = casesStore.find(c => c.id === body.caseId);
      if (!target) return NextResponse.json({ error: "Case not found." }, { status: 404 });
      if (!body.recommendationText) {
        return NextResponse.json({ error: "recommendationText is required." }, { status: 400 });
      }
      if (!target.firstResponseAt) target.firstResponseAt = nowIso;
      target.recommendationText = String(body.recommendationText).trim();
      target.status = body.status === "follow_up" ? "follow_up" : "resolved";
      return NextResponse.json({ success: true, case: target });
    }

    if (action === "add_message") {
      const target = casesStore.find(c => c.id === body.caseId);
      if (!target) return NextResponse.json({ error: "Case not found." }, { status: 404 });
      if (!body.body) return NextResponse.json({ error: "Message body required." }, { status: 400 });
      const msg: CaseMsg = {
        id: `msg-${Date.now()}`,
        caseId: target.id,
        senderId: String(body.senderId || "user"),
        senderRole: body.senderRole === "expert" || body.senderRole === "admin" ? body.senderRole : "farmer",
        body: String(body.body).trim(),
        createdAt: nowIso,
      };
      if (msg.senderRole === "expert" && !target.firstResponseAt) target.firstResponseAt = nowIso;
      messagesStore.push(msg);
      return NextResponse.json({ success: true, message: msg });
    }

    if (action === "rate_case") {
      const target = casesStore.find(c => c.id === body.caseId);
      if (!target) return NextResponse.json({ error: "Case not found." }, { status: 404 });
      const rating = Number(body.rating);
      if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
        return NextResponse.json({ error: "Rating must be between 1 and 5." }, { status: 400 });
      }
      target.rating = Math.round(rating);
      target.farmerFeedback = body.feedback ? String(body.feedback).trim() : undefined;
      return NextResponse.json({ success: true, case: target });
    }

    if (action === "admin_toggle_expert") {
      if (!body.expertId) return NextResponse.json({ error: "expertId required." }, { status: 400 });
      const state = {
        verified: Boolean(body.verified),
        suspended: Boolean(body.suspended),
      };
      expertStatusStore.set(String(body.expertId), state);
      return NextResponse.json({ success: true, expertId: body.expertId, ...state });
    }

    return NextResponse.json({ error: "Unknown consultation action." }, { status: 400 });
  } catch (err) {
    console.error("Consultations POST error:", err);
    return NextResponse.json({ error: "Failed to process consultation action." }, { status: 500 });
  }
}
