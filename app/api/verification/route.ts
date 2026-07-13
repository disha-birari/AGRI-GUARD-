import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { requireServerAuth } from "@/lib/server-auth";
import { adminReviewDocSchema, apiActionSchema, parseJsonBody, saveRolesSchema, validatePayload } from "@/lib/api-schemas";
import {
  computeVerificationBadges,
  getExpiringDocuments,
  isValidGstin,
  type AppRole,
  type VerificationDocRecord,
  type VerificationStatus,
} from "@/lib/identity";

const docsStore: VerificationDocRecord[] = [];
const phoneVerifiedMap = new Map<string, boolean>();
const rolesMap = new Map<string, AppRole[]>();
const businessProfileMap = new Map<string, Record<string, unknown>>();

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const scope = searchParams.get("scope");
    const auth = await requireServerAuth(req, scope === "admin" ? ["admin"] : undefined);
    if (!auth.ok) return auth.response;
    const userId =
      auth.user.mode === "supabase" ? auth.user.id : searchParams.get("userId") || auth.user.id;

    let docs = [...docsStore];
    if (supabase) {
      try {
        const query =
          scope === "admin"
            ? supabase.from("verification_documents").select("*").order("created_at", { ascending: false })
            : supabase.from("verification_documents").select("*").eq("user_id", userId).order("created_at", { ascending: false });
        const { data, error } = await query;
        if (!error && data) {
          docs = data.map((r: any) => ({
            id: r.id,
            userId: r.user_id,
            roleScope: r.role_scope,
            docType: r.doc_type,
            fileName: r.file_name,
            storageBucket: r.storage_bucket,
            storagePath: r.storage_path,
            status: r.status,
            expiresAt: r.expires_at,
            reviewNotes: r.review_notes,
            reviewedAt: r.reviewed_at,
            createdAt: r.created_at,
          }));
        }
      } catch {
        // Fallback to in-memory store
      }
    }

    if (scope === "admin") {
      return NextResponse.json({
        documents: docs,
        pendingCount: docs.filter(d => d.status === "pending").length,
        updatedAt: new Date().toISOString(),
      });
    }

    const userDocs = docs.filter(d => d.userId === userId);
    const phoneVerified = phoneVerifiedMap.get(userId) || false;
    const badges = computeVerificationBadges(phoneVerified, userDocs);
    const expiringDocuments = getExpiringDocuments(userDocs, 30);

    return NextResponse.json({
      userId,
      roles: rolesMap.get(userId) || [],
      businessProfile: businessProfileMap.get(userId) || null,
      documents: userDocs,
      badges,
      expiringDocuments,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error("Verification GET error:", err);
    return NextResponse.json({ error: "Failed to load verification status" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const parsed = await parseJsonBody(req, apiActionSchema);
    if (!parsed.ok) return parsed.response;
    const body = parsed.data as Record<string, any>;
    const action = parsed.data.action;
    const auth = await requireServerAuth(req, action === "admin_review" ? ["admin"] : undefined);
    if (!auth.ok) return auth.response;
    const verifiedUserId =
      auth.user.mode === "supabase" ? auth.user.id : String(body.userId || auth.user.id);
    const nowIso = new Date().toISOString();

    if (action === "mark_phone_verified") {
      const userId = verifiedUserId;
      phoneVerifiedMap.set(userId, true);
      if (supabase) {
        try {
          await supabase.from("profiles").update({ phone_verified: true }).eq("id", userId);
        } catch {
          // Ignore if schema migration not yet applied
        }
      }
      return NextResponse.json({ success: true, phoneVerified: true });
    }

    if (action === "save_roles") {
      const userId = verifiedUserId;
      const rolesCheck = validatePayload(body, saveRolesSchema);
      if (!rolesCheck.ok) return rolesCheck.response;
      const safeRoles = (rolesCheck.data.roles as AppRole[]).filter(r => r !== "admin");
      if (safeRoles.length === 0) {
        return NextResponse.json({ error: "Select at least one role." }, { status: 400 });
      }
      rolesMap.set(userId, safeRoles);
      return NextResponse.json({ success: true, roles: safeRoles });
    }

    if (action === "save_business_profile") {
      const userId = String(body.userId || "guest");
      const gstin = String(body.gstin || "").trim().toUpperCase();
      if (gstin && !isValidGstin(gstin)) {
        return NextResponse.json({ error: "Invalid GSTIN format (expected 15-character Indian GSTIN)." }, { status: 400 });
      }
      const profile = {
        userId,
        businessName: String(body.businessName || "").trim(),
        businessType: String(body.businessType || "wholesaler"),
        businessAddress: String(body.businessAddress || "").trim(),
        gstin: gstin || null,
        categories: Array.isArray(body.categories) ? body.categories : [],
        expectedVolume: String(body.expectedVolume || "").trim(),
        updatedAt: nowIso,
      };
      businessProfileMap.set(userId, profile);
      return NextResponse.json({ success: true, businessProfile: profile });
    }

    if (action === "submit_document") {
      const { userId, userName, roleScope, docType, fileName, expiresAt } = body;
      if (!userId || !roleScope || !docType || !fileName) {
        return NextResponse.json(
          { error: "userId, roleScope, docType, and fileName are required." },
          { status: 400 }
        );
      }
      const record: VerificationDocRecord = {
        id: `doc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        userId: String(userId),
        userName: userName ? String(userName) : undefined,
        roleScope,
        docType: String(docType),
        fileName: String(fileName),
        storageBucket: "verification-docs",
        storagePath: `${userId}/${Date.now()}-${String(fileName).replace(/[^a-zA-Z0-9._-]/g, "_")}`,
        status: "pending",
        expiresAt: expiresAt || null,
        reviewNotes: null,
        reviewedAt: null,
        createdAt: nowIso,
      };
      docsStore.unshift(record);
      if (supabase) {
        try {
          await supabase.from("verification_documents").insert([
            {
              user_id: record.userId,
              role_scope: record.roleScope,
              doc_type: record.docType,
              file_name: record.fileName,
              storage_bucket: record.storageBucket,
              storage_path: record.storagePath,
              status: record.status,
              expires_at: record.expiresAt,
            },
          ]);
        } catch {
          // Fallback to in-memory store
        }
      }
      return NextResponse.json({ success: true, document: record });
    }

    if (action === "admin_review") {
      const reviewCheck = validatePayload(body, adminReviewDocSchema);
      if (!reviewCheck.ok) return reviewCheck.response;
      const { docId, status, reviewNotes } = reviewCheck.data;
      if ((status === "rejected" || status === "needs_correction") && !String(reviewNotes || "").trim()) {
        return NextResponse.json(
          { error: "Provide a clear reason when rejecting or requesting corrections." },
          { status: 400 }
        );
      }

      const target = docsStore.find(d => d.id === docId);
      if (target) {
        target.status = status;
        target.reviewNotes = reviewNotes ? String(reviewNotes).trim() : null;
        target.reviewedAt = nowIso;
      }
      if (supabase) {
        try {
          await supabase
            .from("verification_documents")
            .update({
              status,
              review_notes: reviewNotes ? String(reviewNotes).trim() : null,
              reviewed_at: nowIso,
            })
            .eq("id", docId);
        } catch {
          // Ignore if schema migration not yet applied
        }
      }
      if (!target && !supabase) {
        return NextResponse.json({ error: "Document not found." }, { status: 404 });
      }
      return NextResponse.json({ success: true, document: target || { id: docId, status, reviewNotes } });
    }

    return NextResponse.json({ error: "Unknown verification action." }, { status: 400 });
  } catch (err) {
    console.error("Verification POST error:", err);
    return NextResponse.json({ error: "Failed to process verification request." }, { status: 500 });
  }
}
