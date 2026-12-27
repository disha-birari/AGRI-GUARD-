/**
 * Module G — Dedicated Net Realisation Calculation Service.
 *
 * Net realisation = Sale value - (transport + loading + commission + packaging + other costs)
 *
 * Never calls a price "best" unless data is fresh AND live-sourced.
 */

export interface DeductionInput {
  quintals: number;
  modalPricePerQtl: number;
  transportTotal: number;
  loadingPerQtl: number;
  commissionPercent: number;
  packagingPerQtl: number;
  otherCostsTotal: number;
}

export interface NetRealisationBreakdown {
  saleValue: number;
  deductions: {
    transport: number;
    loading: number;
    commission: number;
    packaging: number;
    otherCosts: number;
    totalDeductions: number;
  };
  netRealisation: number;
  netPerQtl: number;
}

export function calculateNetRealisation(input: DeductionInput): NetRealisationBreakdown {
  const qtl = Math.max(0, input.quintals);
  const price = Math.max(0, input.modalPricePerQtl);
  const saleValue = Math.round(qtl * price);

  const transport = Math.max(0, Math.round(input.transportTotal));
  const loading = Math.max(0, Math.round(qtl * Math.max(0, input.loadingPerQtl)));
  const commission = Math.max(0, Math.round(saleValue * (Math.max(0, input.commissionPercent) / 100)));
  const packaging = Math.max(0, Math.round(qtl * Math.max(0, input.packagingPerQtl)));
  const otherCosts = Math.max(0, Math.round(input.otherCostsTotal));

  const totalDeductions = transport + loading + commission + packaging + otherCosts;
  const netRealisation = Math.max(0, saleValue - totalDeductions);
  const netPerQtl = qtl > 0 ? Math.round(netRealisation / qtl) : 0;

  return {
    saleValue,
    deductions: { transport, loading, commission, packaging, otherCosts, totalDeductions },
    netRealisation,
    netPerQtl,
  };
}

export function isPriceDataFresh(
  priceDateIso: string | undefined,
  maxAgeDays = 3,
  nowMs = Date.now()
): boolean {
  if (!priceDateIso) return false;
  const ts = new Date(priceDateIso).getTime();
  if (!Number.isFinite(ts)) return false;
  return (nowMs - ts) / 86400000 <= maxAgeDays;
}

export function getBestLabelEligibility(source: string, isFresh: boolean): {
  canLabelBest: boolean;
  label: string;
} {
  if (source === "live_agmarknet" && isFresh) {
    return { canLabelBest: true, label: "Best Verified Net Realisation" };
  }
  return { canLabelBest: false, label: "Highest Estimate (Verify Live Mandi Rate)" };
}

export function compareMandiVsDirectOffer(
  mandiNetRealisation: number,
  quintals: number,
  directOfferPerQtl: number
): {
  directGrossValue: number;
  differenceINR: number;
  betterChannel: "direct_buyer" | "mandi" | "equal";
} {
  const directGrossValue = Math.round(Math.max(0, quintals) * Math.max(0, directOfferPerQtl));
  const differenceINR = directGrossValue - mandiNetRealisation;
  const betterChannel = differenceINR > 0 ? "direct_buyer" : differenceINR < 0 ? "mandi" : "equal";
  return { directGrossValue, differenceINR, betterChannel };
}
