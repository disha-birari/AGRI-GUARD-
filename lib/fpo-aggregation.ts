/**
 * Module K — FPO & Group Selling Aggregation and Pro-Rata Settlement Engine.
 * Example: 10 farmers × 500 kg = 5,000 kg bulk onion batch.
 */

export interface FpoContribution {
  id: string;
  batchId: string;
  memberUserId: string;
  memberName: string;
  quantityKg: number;
  qualityGrade: string;
  status: "pending" | "approved" | "rejected";
}

export interface FarmerPayoutSplit {
  memberUserId: string;
  memberName: string;
  quantityKg: number;
  sharePercent: number;
  payoutINR: number;
}

export interface FpoSettlementResult {
  totalApprovedKg: number;
  grossAmountINR: number;
  platformFeeINR: number;
  netDistributableINR: number;
  splits: FarmerPayoutSplit[];
}

export function aggregateApprovedKg(contributions: FpoContribution[]): number {
  return contributions
    .filter(c => c.status === "approved")
    .reduce((sum, c) => sum + Math.max(0, c.quantityKg), 0);
}

export function computeProRataSettlement(
  contributions: FpoContribution[],
  agreedPricePerKg: number,
  feeRate = 0.02
): FpoSettlementResult {
  const approved = contributions.filter(c => c.status === "approved" && c.quantityKg > 0);
  const totalApprovedKg = approved.reduce((sum, c) => sum + c.quantityKg, 0);

  if (totalApprovedKg <= 0 || agreedPricePerKg <= 0) {
    return {
      totalApprovedKg: 0,
      grossAmountINR: 0,
      platformFeeINR: 0,
      netDistributableINR: 0,
      splits: [],
    };
  }

  const grossAmountINR = Math.round(totalApprovedKg * agreedPricePerKg);
  const platformFeeINR = Math.round(grossAmountINR * feeRate);
  const netDistributableINR = Math.max(0, grossAmountINR - platformFeeINR);

  // Aggregate per member in case a farmer contributed multiple approved lots
  const byMember = new Map<string, { memberName: string; quantityKg: number }>();
  for (const c of approved) {
    const prev = byMember.get(c.memberUserId);
    byMember.set(c.memberUserId, {
      memberName: c.memberName,
      quantityKg: (prev?.quantityKg || 0) + c.quantityKg,
    });
  }

  const splits: FarmerPayoutSplit[] = Array.from(byMember.entries()).map(([memberUserId, m]) => {
    const ratio = m.quantityKg / totalApprovedKg;
    return {
      memberUserId,
      memberName: m.memberName,
      quantityKg: m.quantityKg,
      sharePercent: Number((ratio * 100).toFixed(2)),
      payoutINR: Math.floor(netDistributableINR * ratio),
    };
  });

  // Assign rounding remainder to the largest contributor so sum === netDistributableINR exactly
  const distributed = splits.reduce((s, x) => s + x.payoutINR, 0);
  const remainder = netDistributableINR - distributed;
  if (remainder > 0 && splits.length > 0) {
    let maxIdx = 0;
    for (let i = 1; i < splits.length; i++) {
      if (splits[i].quantityKg > splits[maxIdx].quantityKg) maxIdx = i;
    }
    splits[maxIdx].payoutINR += remainder;
  }

  return {
    totalApprovedKg,
    grossAmountINR,
    platformFeeINR,
    netDistributableINR,
    splits,
  };
}
