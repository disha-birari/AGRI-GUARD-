/**
 * Module F — Agronomist / Expert Consultation helpers & metrics.
 */

export type ConsultationStatus =
  | "open"
  | "accepted"
  | "declined"
  | "info_requested"
  | "follow_up"
  | "resolved";

export interface ConsultationCase {
  id: string;
  farmerId: string;
  farmerName: string;
  expertId?: string;
  expertName?: string;
  crop: string;
  issueSummary: string;
  question: string;
  mode: "free" | "paid";
  shareFarmRecords: boolean;
  status: ConsultationStatus;
  recommendationText?: string;
  rating?: number;
  farmerFeedback?: string;
  firstResponseAt?: string;
  createdAt: string;
}

export interface ConsultationMetrics {
  totalCases: number;
  unresolvedCount: number;
  followUpCount: number;
  resolvedCount: number;
  avgRating: number | null;
  avgResponseMinutes: number | null;
}

export function computeConsultationMetrics(cases: ConsultationCase[]): ConsultationMetrics {
  const unresolvedCount = cases.filter(c => c.status !== "resolved" && c.status !== "declined").length;
  const followUpCount = cases.filter(c => c.status === "follow_up").length;
  const resolvedCount = cases.filter(c => c.status === "resolved").length;

  const rated = cases.map(c => c.rating).filter((r): r is number => typeof r === "number" && r >= 1 && r <= 5);
  const avgRating = rated.length ? Number((rated.reduce((a, b) => a + b, 0) / rated.length).toFixed(2)) : null;

  const responseMins: number[] = [];
  for (const c of cases) {
    if (!c.firstResponseAt) continue;
    const diff = (new Date(c.firstResponseAt).getTime() - new Date(c.createdAt).getTime()) / 60000;
    if (Number.isFinite(diff) && diff >= 0) responseMins.push(diff);
  }
  const avgResponseMinutes = responseMins.length
    ? Math.round(responseMins.reduce((a, b) => a + b, 0) / responseMins.length)
    : null;

  return {
    totalCases: cases.length,
    unresolvedCount,
    followUpCount,
    resolvedCount,
    avgRating,
    avgResponseMinutes,
  };
}
