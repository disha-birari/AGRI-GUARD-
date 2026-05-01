import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export interface DirectHarvestBatch {
  id: string;
  farmerId: string;
  farmerName: string;
  farmerVillage: string;
  farmerDistrict: string;
  farmerPhone: string;
  crop: string;
  variety: string;
  harvestSchedule: string; // e.g. "Tomorrow, 6:00 AM"
  hoursFromHarvest: number; // e.g. 8 (hours to kitchen delivery)
  availableKg: number;
  minOrderKg: number;
  farmerPricePerKg: number; // e.g. 24
  mandiDistressPricePerKg: number; // e.g. 9
  supermarketPricePerKg: number; // e.g. 45
  bioCertification: "100% Organic" | "Low-Residue Bio-Input" | "Natural Farming (SPNF)";
  pesticideFreeDays: number; // Days since last natural spray
  rating: number;
  reviewsCount: number;
  image: string;
  societyGroupDiscountPercent: number; // e.g. 10% off for orders > 50kg
}

const LIVE_HARVEST_BATCHES: DirectHarvestBatch[] = [
  {
    id: "batch-101",
    farmerId: "f-1",
    farmerName: "Ramesh Tukaram Kumar",
    farmerVillage: "Dindori",
    farmerDistrict: "Nashik",
    farmerPhone: "+91 98231 44520",
    crop: "Vine-Ripened Tomatoes",
    variety: "Abhinav F1 (Juicy & Thick Skin)",
    harvestSchedule: "Tomorrow, 5:30 AM",
    hoursFromHarvest: 6,
    availableKg: 850,
    minOrderKg: 5,
    farmerPricePerKg: 24,
    mandiDistressPricePerKg: 9,
    supermarketPricePerKg: 46,
    bioCertification: "100% Organic",
    pesticideFreeDays: 45,
    rating: 4.9,
    reviewsCount: 64,
    image: "https://images.unsplash.com/photo-1592924357228-91a4daadcfea?w=600&auto=format&fit=crop",
    societyGroupDiscountPercent: 12
  },
  {
    id: "batch-102",
    farmerId: "f-2",
    farmerName: "Sunita Dnyaneshwar Patil",
    farmerVillage: "Pimpalgaon",
    farmerDistrict: "Nashik",
    farmerPhone: "+91 97654 21098",
    crop: "Fresh Red Lasalgaon Onions",
    variety: "Gavran Summer Red",
    harvestSchedule: "Harvested Today",
    hoursFromHarvest: 12,
    availableKg: 1600,
    minOrderKg: 10,
    farmerPricePerKg: 28,
    mandiDistressPricePerKg: 14,
    supermarketPricePerKg: 52,
    bioCertification: "Natural Farming (SPNF)",
    pesticideFreeDays: 60,
    rating: 4.8,
    reviewsCount: 112,
    image: "https://images.unsplash.com/photo-1618512496248-a07fe83aa8cb?w=600&auto=format&fit=crop",
    societyGroupDiscountPercent: 10
  },
  {
    id: "batch-103",
    farmerId: "f-3",
    farmerName: "Balasaheb Shinde",
    farmerVillage: "Ozar",
    farmerDistrict: "Nashik",
    farmerPhone: "+91 94222 78100",
    crop: "Crisp Green Capsicum / Bell Pepper",
    variety: "Indra F1 Hybrid",
    harvestSchedule: "Tomorrow, 7:00 AM",
    hoursFromHarvest: 8,
    availableKg: 400,
    minOrderKg: 3,
    farmerPricePerKg: 42,
    mandiDistressPricePerKg: 20,
    supermarketPricePerKg: 85,
    bioCertification: "Low-Residue Bio-Input",
    pesticideFreeDays: 30,
    rating: 4.9,
    reviewsCount: 38,
    image: "https://images.unsplash.com/photo-1563565375-f3fdfdbefa83?w=600&auto=format&fit=crop",
    societyGroupDiscountPercent: 15
  },
  {
    id: "batch-104",
    farmerId: "f-4",
    farmerName: "Anandrao Jadhav",
    farmerVillage: "Niphad",
    farmerDistrict: "Nashik",
    farmerPhone: "+91 98811 32904",
    crop: "Tender Seedless Green Grapes",
    variety: "Thompson Seedless (Export Grade)",
    harvestSchedule: "Harvesting in 2 Days",
    hoursFromHarvest: 14,
    availableKg: 1200,
    minOrderKg: 4,
    farmerPricePerKg: 65,
    mandiDistressPricePerKg: 32,
    supermarketPricePerKg: 130,
    bioCertification: "100% Organic",
    pesticideFreeDays: 50,
    rating: 5.0,
    reviewsCount: 89,
    image: "https://images.unsplash.com/photo-1537640538966-79f369143f8f?w=600&auto=format&fit=crop",
    societyGroupDiscountPercent: 10
  }
];

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const filterCrop = searchParams.get("crop");
    const isOrganicOnly = searchParams.get("organic") === "true";

    let sourceBatches: DirectHarvestBatch[] = [...LIVE_HARVEST_BATCHES];

    if (supabase) {
      try {
        const { data, error } = await supabase
          .from("direct_batches")
          .select("*")
          .order("created_at", { ascending: false });
        if (!error && data && data.length > 0) {
          sourceBatches = data.map((r: any) => ({
            id: r.id,
            farmerId: r.farmer_id || "f-user",
            farmerName: r.farmer_name,
            farmerVillage: r.farmer_village || "Nashik",
            farmerDistrict: r.farmer_district || "Nashik",
            farmerPhone: r.farmer_phone || "",
            crop: r.crop,
            variety: r.variety || "",
            harvestSchedule: r.harvest_schedule || "Tomorrow Morning",
            hoursFromHarvest: r.hours_from_harvest || 8,
            availableKg: Number(r.available_kg),
            minOrderKg: Number(r.min_order_kg || 5),
            farmerPricePerKg: Number(r.farmer_price_per_kg),
            mandiDistressPricePerKg: Number(r.mandi_distress_price_per_kg || 10),
            supermarketPricePerKg: Number(r.supermarket_price_per_kg || 50),
            bioCertification: r.bio_certification || "100% Organic",
            pesticideFreeDays: r.pesticide_free_days || 30,
            rating: Number(r.rating || 5.0),
            reviewsCount: r.reviews_count || 0,
            image: r.image || "https://images.unsplash.com/photo-1592924357228-91a4daadcfea?w=600&auto=format&fit=crop",
            societyGroupDiscountPercent: Number(r.society_group_discount_percent || 10),
          }));
        }
      } catch {
        // Fallback to local array
      }
    }

    let filtered = sourceBatches;

    if (filterCrop && filterCrop !== "All") {
      filtered = filtered.filter(b => b.crop.toLowerCase().includes(filterCrop.toLowerCase()));
    }
    if (isOrganicOnly) {
      filtered = filtered.filter(b => b.bioCertification === "100% Organic" || b.bioCertification === "Natural Farming (SPNF)");
    }

    return NextResponse.json({
      batches: filtered,
      totalBatches: filtered.length,
      platformImpact: {
        totalFarmersSupported: 148,
        avgFarmerEarningsBoostPercent: 168,
        avgConsumerSavingsPercent: 38,
        totalFoodMilesSavedKm: 42000,
      },
      updatedAt: new Date().toISOString()
    });
  } catch (err: any) {
    console.error("Direct marketplace API error:", err);
    return NextResponse.json({ error: "Failed to fetch harvest batches" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    // If farmer is creating a new direct harvest batch
    if (body.action === "create_batch") {
      const newBatch: DirectHarvestBatch = {
        id: `batch-${Date.now()}`,
        farmerId: body.farmerId || "f-user",
        farmerName: body.farmerName || "Farmer",
        farmerVillage: body.farmerVillage || "Nashik Rural",
        farmerDistrict: body.farmerDistrict || "Nashik",
        farmerPhone: body.farmerPhone || "+91 98765 43210",
        crop: body.crop || "Fresh Produce",
        variety: body.variety || "Local High-Yield",
        harvestSchedule: body.harvestSchedule || "Tomorrow Morning",
        hoursFromHarvest: body.hoursFromHarvest || 8,
        availableKg: Number(body.availableKg) || 500,
        minOrderKg: Number(body.minOrderKg) || 5,
        farmerPricePerKg: Number(body.farmerPricePerKg) || 30,
        mandiDistressPricePerKg: Number(body.mandiDistressPricePerKg) || 12,
        supermarketPricePerKg: Number(body.supermarketPricePerKg) || 55,
        bioCertification: body.bioCertification || "100% Organic",
        pesticideFreeDays: Number(body.pesticideFreeDays) || 30,
        rating: 5.0,
        reviewsCount: 1,
        image: body.image || "https://images.unsplash.com/photo-1592924357228-91a4daadcfea?w=600&auto=format&fit=crop",
        societyGroupDiscountPercent: Number(body.societyGroupDiscountPercent) || 10
      };

      if (supabase) {
        try {
          await supabase.from("direct_batches").insert([
            {
              id: newBatch.id,
              farmer_name: newBatch.farmerName,
              farmer_village: newBatch.farmerVillage,
              farmer_district: newBatch.farmerDistrict,
              farmer_phone: newBatch.farmerPhone,
              crop: newBatch.crop,
              variety: newBatch.variety,
              harvest_schedule: newBatch.harvestSchedule,
              hours_from_harvest: newBatch.hoursFromHarvest,
              available_kg: newBatch.availableKg,
              min_order_kg: newBatch.minOrderKg,
              farmer_price_per_kg: newBatch.farmerPricePerKg,
              mandi_distress_price_per_kg: newBatch.mandiDistressPricePerKg,
              supermarket_price_per_kg: newBatch.supermarketPricePerKg,
              bio_certification: newBatch.bioCertification,
              pesticide_free_days: newBatch.pesticideFreeDays,
              image: newBatch.image,
              society_group_discount_percent: newBatch.societyGroupDiscountPercent,
            },
          ]);
        } catch {
          LIVE_HARVEST_BATCHES.unshift(newBatch);
        }
      } else {
        LIVE_HARVEST_BATCHES.unshift(newBatch);
      }

      return NextResponse.json({
        success: true,
        message: "Harvest batch listed successfully for direct consumer pre-orders!",
        batch: newBatch
      });
    }

    // Customer pre-order placement
    const { batchId, customerName, customerPhone, customerAddress, orderKg, isSocietyGroupOrder } = body;

    if (!batchId || !orderKg || orderKg <= 0) {
      return NextResponse.json({ error: "Invalid order parameters" }, { status: 400 });
    }

    const batch = LIVE_HARVEST_BATCHES.find(b => b.id === batchId) || LIVE_HARVEST_BATCHES[0];
    if (orderKg > batch.availableKg) {
      return NextResponse.json(
        { error: `Only ${batch.availableKg} kg remaining in this batch.` },
        { status: 400 }
      );
    }
    batch.availableKg = Math.max(0, batch.availableKg - Number(orderKg));
    const unitPrice = isSocietyGroupOrder 
      ? batch.farmerPricePerKg * (1 - batch.societyGroupDiscountPercent / 100)
      : batch.farmerPricePerKg;

    const subtotal = Math.round(unitPrice * orderKg);
    const ecoLogisticsFee = Math.round(subtotal * 0.08); // 8% EV transport & eco-crate fee
    const totalAmount = subtotal + ecoLogisticsFee;
    const supermarketEquivalent = Math.round(batch.supermarketPricePerKg * orderKg);
    const consumerSavings = Math.max(0, supermarketEquivalent - totalAmount);
    const farmerEarned = Math.round(unitPrice * orderKg);
    const mandiDistressEquivalent = Math.round(batch.mandiDistressPricePerKg * orderKg);
    const farmerExtraProfit = Math.max(0, farmerEarned - mandiDistressEquivalent);

    const orderReceipt = {
      orderId: `AG-DIRECT-${Date.now().toString().slice(-6)}`,
      batchId: batch.id,
      crop: batch.crop,
      variety: batch.variety,
      farmerName: batch.farmerName,
      farmerPhone: batch.farmerPhone,
      customerName,
      customerPhone,
      customerAddress,
      orderKg,
      unitPrice,
      subtotal,
      ecoLogisticsFee,
      totalAmount,
      supermarketEquivalent,
      consumerSavings,
      farmerEarned,
      farmerExtraProfit,
      harvestSchedule: batch.harvestSchedule,
      expectedDelivery: "Same day within 8 hours of harvest",
      status: "Harvest Confirmed & Escrow Locked",
      createdAt: new Date().toISOString()
    };

    if (supabase) {
      try {
        await supabase.from("direct_orders").insert([
          {
            id: orderReceipt.orderId,
            batch_id: batch.id,
            customer_name: customerName || null,
            customer_phone: customerPhone || null,
            customer_address: customerAddress || null,
            order_kg: orderKg,
            total_amount: totalAmount,
            status: orderReceipt.status,
          },
        ]);
        await supabase
          .from("direct_batches")
          .update({ available_kg: batch.availableKg })
          .eq("id", batch.id);
      } catch {
        // Ignore if Supabase not active
      }
    }

    return NextResponse.json({
      success: true,
      message: "Pre-order successfully confirmed! Fresh harvest will be dispatched straight from the farm.",
      receipt: orderReceipt
    });
  } catch (err: any) {
    console.error("Direct order placement error:", err);
    return NextResponse.json({ error: "Failed to place direct pre-order" }, { status: 500 });
  }
}
