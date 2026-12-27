import { NextRequest, NextResponse } from "next/server";
import {
  calculateNetRealisation,
  compareMandiVsDirectOffer,
  getBestLabelEligibility,
} from "@/lib/mandi-realisation";

interface MandiLocation {
  id: string;
  name: string;
  state: string;
  lat: number;
  lon: number;
  basePriceMap: Record<string, number>; // Base price in INR per quintal
  transportCostPerQtlKm: number; // Transport cost in INR per quintal per km
}

const MANDIS: MandiLocation[] = [
  {
    id: "vashi",
    name: "Vashi APMC, Navi Mumbai",
    state: "Maharashtra",
    lat: 19.0771,
    lon: 72.9986,
    transportCostPerQtlKm: 1.8,
    basePriceMap: { Tomato: 3100, Onion: 2920, Potato: 2150, Chilli: 5200, Wheat: 2450, Rice: 2600, Cotton: 7100, Soybean: 4550, Garlic: 12400 }
  },
  {
    id: "pimpalgaon",
    name: "Pimpalgaon Baswant APMC, Nashik",
    state: "Maharashtra",
    lat: 20.1706,
    lon: 73.9856,
    transportCostPerQtlKm: 1.4,
    basePriceMap: { Tomato: 2980, Onion: 3050, Potato: 1980, Chilli: 4850, Wheat: 2320, Rice: 2400, Cotton: 6900, Soybean: 4400, Garlic: 11800 }
  },
  {
    id: "lasalgaon",
    name: "Lasalgaon Onion Mandi, Nashik",
    state: "Maharashtra",
    lat: 20.1478,
    lon: 74.2289,
    transportCostPerQtlKm: 1.5,
    basePriceMap: { Tomato: 2850, Onion: 3180, Potato: 2050, Chilli: 4700, Wheat: 2360, Rice: 2380, Cotton: 6850, Soybean: 4450, Garlic: 11900 }
  },
  {
    id: "pune",
    name: "Gultekdi Market Yard, Pune",
    state: "Maharashtra",
    lat: 18.4965,
    lon: 73.8687,
    transportCostPerQtlKm: 1.6,
    basePriceMap: { Tomato: 2920, Onion: 2880, Potato: 2200, Chilli: 5050, Wheat: 2400, Rice: 2550, Cotton: 7000, Soybean: 4480, Garlic: 12100 }
  },
  {
    id: "azadpur",
    name: "Azadpur Mandi, Delhi",
    state: "Delhi",
    lat: 28.7100,
    lon: 77.1700,
    transportCostPerQtlKm: 2.2,
    basePriceMap: { Tomato: 3250, Onion: 2950, Potato: 2350, Chilli: 5400, Wheat: 2520, Rice: 2700, Cotton: 7250, Soybean: 4600, Garlic: 13100 }
  },
  {
    id: "koyambedu",
    name: "Koyambedu Wholesale, Chennai",
    state: "Tamil Nadu",
    lat: 13.0694,
    lon: 80.1948,
    transportCostPerQtlKm: 2.4,
    basePriceMap: { Tomato: 2780, Onion: 2820, Potato: 2100, Chilli: 5300, Wheat: 2480, Rice: 2650, Cotton: 7150, Soybean: 4500, Garlic: 12600 }
  },
];

// Haversine formula for exact distance in km
function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // Earth radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const crop = (searchParams.get("crop") || "Tomato").trim();
    const rawWeight = Number(searchParams.get("weight") ?? 500);
    const weight = Number.isFinite(rawWeight) ? rawWeight : 500;
    const rawLat = Number(searchParams.get("lat") ?? 19.9975);
    const rawLon = Number(searchParams.get("lon") ?? 73.7898);
    const userLat = Number.isFinite(rawLat) && rawLat >= -90 && rawLat <= 90 ? rawLat : 19.9975;
    const userLon = Number.isFinite(rawLon) && rawLon >= -180 && rawLon <= 180 ? rawLon : 73.7898;

    if (weight <= 0 || weight > 1000000) {
      return NextResponse.json({ error: "weight must be between 1 and 1,000,000 kg." }, { status: 400 });
    }

    const quintals = weight / 100;
    const loadingPerQtl = Math.max(0, Number(searchParams.get("loadingPerQtl") ?? 25));
    const commissionPercent = Math.max(0, Number(searchParams.get("commissionPct") ?? 2));
    const packagingPerQtl = Math.max(0, Number(searchParams.get("packagingPerQtl") ?? 40));
    const otherCostsTotal = Math.max(0, Number(searchParams.get("otherCosts") ?? 0));
    const directOfferPerQtl = searchParams.get("directOfferPerQtl") ? Number(searchParams.get("directOfferPerQtl")) : null;

    // Optional live AGMARKNET integration when DATA_GOV_API_KEY is configured
    const dataGovKey = process.env.DATA_GOV_API_KEY;
    const liveAgmarknetMap: Record<string, number> = {};
    let source = "reference_apmc_baseline";
    if (dataGovKey) {
      try {
        const res = await fetch(
          `https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070?api-key=${encodeURIComponent(dataGovKey)}&format=json&limit=25&filters[commodity]=${encodeURIComponent(crop)}`,
          { next: { revalidate: 900 } }
        );
        if (res.ok) {
          const json = await res.json();
          const records = Array.isArray(json.records) ? json.records : [];
          for (const rec of records) {
            const mName = String(rec.market || "").toLowerCase();
            const modal = Number(rec.modal_price);
            if (mName && !Number.isNaN(modal) && modal > 0) {
              liveAgmarknetMap[mName] = modal;
            }
          }
          if (Object.keys(liveAgmarknetMap).length > 0) {
            source = "live_agmarknet";
          }
        }
      } catch {
        // Keep reference APMC baseline when AGMARKNET is unreachable
      }
    }

    const marketsData = MANDIS.map((mandi) => {
      const basePrice = mandi.basePriceMap[crop] || 2500;
      const matchedLiveKey = Object.keys(liveAgmarknetMap).find(k => mandi.name.toLowerCase().includes(k));
      const livePrice = matchedLiveKey ? liveAgmarknetMap[matchedLiveKey] : basePrice;
      const distanceKm = calculateDistance(userLat, userLon, mandi.lat, mandi.lon);

      const transportCost = Math.round(distanceKm * mandi.transportCostPerQtlKm * quintals);
      const breakdown = calculateNetRealisation({
        quintals,
        modalPricePerQtl: livePrice,
        transportTotal: transportCost,
        loadingPerQtl,
        commissionPercent,
        packagingPerQtl,
        otherCostsTotal,
      });

      const delta = Math.round(livePrice - basePrice);
      const demandStatus = delta > 50 ? "Surge" : delta > 0 ? "Firm" : "Reference";

      return {
        id: mandi.id,
        name: mandi.name,
        state: mandi.state,
        lat: mandi.lat,
        lon: mandi.lon,
        km: distanceKm,
        price: livePrice,
        minPrice: Math.round(livePrice * 0.9),
        modalPrice: livePrice,
        maxPrice: Math.round(livePrice * 1.1),
        delta,
        demand: demandStatus,
        grossRevenue: breakdown.saleValue,
        transportCost: breakdown.deductions.transport,
        transportCostPerQtl: Math.round(distanceKm * mandi.transportCostPerQtlKm),
        deductions: breakdown.deductions,
        netRevenue: breakdown.netRealisation,
        netPerQtl: breakdown.netPerQtl,
      };
    });

    // Sort by Net Profit (Revenue minus transport)
    marketsData.sort((a, b) => b.netRevenue - a.netRevenue);

    const bestMarket = marketsData[0];
    const lowestMarket = marketsData[marketsData.length - 1];
    const netAdvantage = bestMarket.netRevenue - lowestMarket.netRevenue;

    const uncertaintyPct = source === "live_agmarknet" ? 3 : 10;
    const confidence = source === "live_agmarknet" ? "high" : "low_reference_baseline";
    const isFresh = source === "live_agmarknet";
    const bestLabel = getBestLabelEligibility(source, isFresh);
    const directOfferComparison =
      directOfferPerQtl !== null && Number.isFinite(directOfferPerQtl) && directOfferPerQtl > 0
        ? compareMandiVsDirectOffer(bestMarket.netRevenue, quintals, directOfferPerQtl)
        : null;

    return NextResponse.json({
      crop,
      weightKg: weight,
      quintals,
      source,
      isFresh,
      confidence,
      uncertaintyPct,
      canLabelBest: bestLabel.canLabelBest,
      recommendationLabel: bestLabel.label,
      deductionAssumptions: { loadingPerQtl, commissionPercent, packagingPerQtl, otherCostsTotal },
      directOfferComparison,
      disclaimer:
        source === "live_agmarknet"
          ? "Prices reflect latest AGMARKNET modal prices. Verify loading, commission, packaging, and other local mandi deductions."
          : "Reference APMC baseline used because DATA_GOV_API_KEY is not configured or AGMARKNET returned no matching records. Do not treat as a verified best rate.",
      markets: marketsData,
      bestMarket,
      netAdvantage,
      updatedAt: new Date().toISOString(),
    });
  } catch (err: any) {
    console.error("Market pricing API error:", err);
    return NextResponse.json({ error: "Failed to compute market rates" }, { status: 500 });
  }
}
