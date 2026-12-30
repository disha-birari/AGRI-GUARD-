import { NextRequest, NextResponse } from "next/server";
import { requireServerAuth } from "@/lib/server-auth";
import { apiActionSchema, parseJsonBody } from "@/lib/api-schemas";
import {
  aggregateApprovedKg,
  computeProRataSettlement,
  type FpoContribution,
  type FpoSettlementResult,
} from "@/lib/fpo-aggregation";

interface OrgRecord {
  id: string;
  name: string;
  orgType: string;
  managerId: string;
  verified: boolean;
  district?: string;
}

interface OrgMember {
  orgId: string;
  userId: string;
  name: string;
  role: "manager" | "member";
  status: "invited" | "pending" | "approved" | "rejected";
}

interface AggBatch {
  id: string;
  orgId: string;
  crop: string;
  qualityGrade: string;
  askingPricePerKg: number;
  totalApprovedKg: number;
  status: "collecting" | "listed" | "ordered" | "settled";
}

const orgsStore: OrgRecord[] = [];
const membersStore: OrgMember[] = [];
const batchesStore: AggBatch[] = [];
const contribStore: FpoContribution[] = [];
const settlementsStore: { id: string; batchId: string; settledAt: string; result: FpoSettlementResult }[] = [];

export async function GET() {
  return NextResponse.json({
    organizations: orgsStore,
    members: membersStore,
    batches: batchesStore.map(b => ({
      ...b,
      contributions: contribStore.filter(c => c.batchId === b.id),
    })),
    settlements: settlementsStore,
    updatedAt: new Date().toISOString(),
  });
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

    if (action === "create_organization") {
      if (!body.name) return NextResponse.json({ error: "Organization name is required." }, { status: 400 });
      const org: OrgRecord = {
        id: `org-${Date.now()}`,
        name: String(body.name).trim(),
        orgType: String(body.orgType || "fpo"),
        managerId: String(body.managerId || "mgr-guest"),
        verified: false,
        district: body.district ? String(body.district) : undefined,
      };
      orgsStore.unshift(org);
      membersStore.push({ orgId: org.id, userId: org.managerId, name: String(body.managerName || "FPO Manager"), role: "manager", status: "approved" });
      return NextResponse.json({ success: true, organization: org });
    }

    if (action === "invite_member") {
      if (!body.orgId || !body.userId) return NextResponse.json({ error: "orgId and userId required." }, { status: 400 });
      const member: OrgMember = {
        orgId: String(body.orgId),
        userId: String(body.userId),
        name: String(body.name || "Member Farmer"),
        role: "member",
        status: "invited",
      };
      membersStore.push(member);
      return NextResponse.json({ success: true, member });
    }

    if (action === "approve_member") {
      const m = membersStore.find(x => x.orgId === body.orgId && x.userId === body.userId);
      if (!m) return NextResponse.json({ error: "Member not found." }, { status: 404 });
      m.status = "approved";
      return NextResponse.json({ success: true, member: m });
    }

    if (action === "create_batch") {
      if (!body.orgId || !body.crop || !body.askingPricePerKg) {
        return NextResponse.json({ error: "orgId, crop, and askingPricePerKg required." }, { status: 400 });
      }
      const batch: AggBatch = {
        id: `batch-${Date.now()}`,
        orgId: String(body.orgId),
        crop: String(body.crop).trim(),
        qualityGrade: String(body.qualityGrade || "Grade A"),
        askingPricePerKg: Number(body.askingPricePerKg),
        totalApprovedKg: 0,
        status: "collecting",
      };
      batchesStore.unshift(batch);
      return NextResponse.json({ success: true, batch });
    }

    if (action === "add_contribution") {
      const batch = batchesStore.find(b => b.id === body.batchId);
      if (!batch) return NextResponse.json({ error: "Batch not found." }, { status: 404 });
      const c: FpoContribution = {
        id: `cnt-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        batchId: batch.id,
        memberUserId: String(body.memberUserId),
        memberName: String(body.memberName || "Farmer"),
        quantityKg: Number(body.quantityKg),
        qualityGrade: String(body.qualityGrade || batch.qualityGrade),
        status: "pending",
      };
      contribStore.push(c);
      return NextResponse.json({ success: true, contribution: c });
    }

    if (action === "approve_contribution") {
      const c = contribStore.find(x => x.id === body.contributionId);
      if (!c) return NextResponse.json({ error: "Contribution not found." }, { status: 404 });
      c.status = "approved";
      const batch = batchesStore.find(b => b.id === c.batchId);
      if (batch) {
        batch.totalApprovedKg = aggregateApprovedKg(contribStore.filter(x => x.batchId === batch.id));
      }
      return NextResponse.json({ success: true, contribution: c, batch });
    }

    if (action === "publish_batch") {
      const batch = batchesStore.find(b => b.id === body.batchId);
      if (!batch) return NextResponse.json({ error: "Batch not found." }, { status: 404 });
      if (batch.totalApprovedKg <= 0) {
        return NextResponse.json({ error: "Approve at least one farmer contribution before listing." }, { status: 400 });
      }
      batch.status = "listed";
      return NextResponse.json({ success: true, batch });
    }

    if (action === "settle_batch") {
      const batch = batchesStore.find(b => b.id === body.batchId);
      if (!batch) return NextResponse.json({ error: "Batch not found." }, { status: 404 });
      const price = Number(body.agreedPricePerKg || batch.askingPricePerKg);
      const result = computeProRataSettlement(contribStore.filter(x => x.batchId === batch.id), price);
      batch.status = "settled";
      const record = { id: `FSTL-${Date.now().toString().slice(-6)}`, batchId: batch.id, settledAt: nowIso, result };
      settlementsStore.unshift(record);
      return NextResponse.json({ success: true, settlement: record, batch });
    }

    return NextResponse.json({ error: "Unknown FPO action." }, { status: 400 });
  } catch (err) {
    console.error("FPO POST error:", err);
    return NextResponse.json({ error: "Failed to process FPO request." }, { status: 500 });
  }
}
