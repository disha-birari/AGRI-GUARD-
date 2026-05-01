import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(1));
}

const REGIONAL_OUTBREAK_CLUSTERS = [
  { id: "c1", crop: "Tomato", disease: "Late Blight", lat: 20.0800, lon: 73.9200, location: "Ozar / Niphad Belt", severity: "high", cases: 18, advice: "High humidity will accelerate fungal spore spread. Spray preventive Trichoderma viride (5g/L) or Mancozeb today." },
  { id: "c2", crop: "Onion", disease: "Purple Blotch", lat: 20.1200, lon: 73.8100, location: "Dindori Agricultural Zone", severity: "medium", cases: 11, advice: "Morning dew index is high. Apply sulfur dust @ 3g/L or neem emulsion." },
  { id: "c3", crop: "Chilli", disease: "Leaf Curl / Thrips", lat: 19.8500, lon: 74.0100, location: "Sinnar Border", severity: "medium", cases: 14, advice: "Install yellow and blue sticky traps across field perimeter to monitor vector entry." },
  { id: "c4", crop: "Wheat", disease: "Early Rust", lat: 20.2500, lon: 74.1500, location: "Chandwad Hills", severity: "low", cases: 5, advice: "Check underside of wheat leaves for yellow-orange pustules." },
];

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const userLat = Number(searchParams.get("lat")) || 19.9975;
    const userLon = Number(searchParams.get("lon")) || 73.7898;
    const radiusKm = Number(searchParams.get("radius")) || 35;

    let clusters = [...REGIONAL_OUTBREAK_CLUSTERS];

    if (supabase) {
      try {
        const { data, error } = await supabase
          .from("community_outbreaks")
          .select("*")
          .order("created_at", { ascending: false });
        if (!error && data && data.length > 0) {
          clusters = data.map((row: any) => ({
            id: row.id,
            crop: row.crop,
            disease: row.disease,
            lat: Number(row.lat),
            lon: Number(row.lon),
            location: row.location,
            severity: row.severity,
            cases: row.cases || 1,
            advice: row.advice || "",
          }));
        }
      } catch {
        // Fallback to default clusters
      }
    }

    const outbreaksWithDistance = clusters
      .map(cluster => {
        const distance = calculateDistance(userLat, userLon, cluster.lat, cluster.lon);
        return {
          ...cluster,
          distanceKm: distance,
          isWithinRadius: distance <= radiusKm,
          reportedTime: "Live telemetry",
        };
      })
      .filter(c => c.isWithinRadius)
      .sort((a, b) => a.distanceKm - b.distanceKm);

    return NextResponse.json({
      userCoordinates: { lat: userLat, lon: userLon },
      radiusKm,
      totalOutbreaksNearby: outbreaksWithDistance.length,
      alerts: outbreaksWithDistance,
      updatedAt: new Date().toISOString(),
    });
  } catch (err: any) {
    console.error("Community Outbreak Radar API error:", err);
    return NextResponse.json({ error: "Failed to fetch community outbreak alerts" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { crop, disease, severity, lat, lon, location, advice } = body;

    if (!crop || !disease) {
      return NextResponse.json({ error: "Crop and disease are required" }, { status: 400 });
    }

    const latNum = Number(lat) || 19.9975 + (Math.random() - 0.5) * 0.15;
    const lonNum = Number(lon) || 73.7898 + (Math.random() - 0.5) * 0.15;

    const newOutbreak = {
      id: `c-${Date.now()}`,
      crop,
      disease,
      lat: latNum,
      lon: lonNum,
      location: location || "Nearby Farm Cluster",
      severity: severity || "medium",
      cases: 1,
      advice: advice || `Outbreak of ${disease} in ${crop} detected. Clean tools and monitor moisture.`
    };

    if (supabase) {
      try {
        await supabase.from("community_outbreaks").insert([newOutbreak]);
      } catch {
        REGIONAL_OUTBREAK_CLUSTERS.unshift(newOutbreak);
      }
    } else {
      REGIONAL_OUTBREAK_CLUSTERS.unshift(newOutbreak);
    }

    return NextResponse.json({
      success: true,
      alert: newOutbreak
    });
  } catch (err: any) {
    console.error("Failed to post outbreak:", err);
    return NextResponse.json({ error: "Failed to report outbreak" }, { status: 500 });
  }
}
