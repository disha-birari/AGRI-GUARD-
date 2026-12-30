import { NextRequest, NextResponse } from "next/server";
import { requireServerAuth } from "@/lib/server-auth";
import { apiActionSchema, parseJsonBody } from "@/lib/api-schemas";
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

const directBatches: DirectHarvestBatch[] = [];

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const filterCrop = searchParams.get("crop");
    const isOrganicOnly = searchParams.get("organic") === "true";

    let sourceBatches: DirectHarvestBatch[] = [...directBatches];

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
            farmerVillage: r.farmer_village || "",
            farmerDistrict: r.farmer_district || "",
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

    const uniqueFarmers = new Set(sourceBatches.map(b => b.farmerId)).size;
    const avgBoost = sourceBatches.length > 0
      ? Math.round(
          sourceBatches.reduce((acc, b) => acc + ((b.farmerPricePerKg - b.mandiDistressPricePerKg) / Math.max(1, b.mandiDistressPricePerKg)) * 100, 0) /
          sourceBatches.length
        )
      : 0;
    const avgSavings = sourceBatches.length > 0
      ? Math.round(
          sourceBatches.reduce((acc, b) => acc + ((b.supermarketPricePerKg - b.farmerPricePerKg) / Math.max(1, b.supermarketPricePerKg)) * 100, 0) /
          sourceBatches.length
        )
      : 0;

    return NextResponse.json({
      batches: filtered,
      totalBatches: filtered.length,
      platformImpact: {
        totalFarmersSupported: uniqueFarmers,
        avgFarmerEarningsBoostPercent: avgBoost,
        avgConsumerSavingsPercent: avgSavings,
        totalFoodMilesSavedKm: filtered.length * 120,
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
    const auth = await requireServerAuth(req);
    if (!auth.ok) return auth.response;
    const parsed = await parseJsonBody(req, apiActionSchema);
    if (!parsed.ok) return parsed.response;
    const body = parsed.data as Record<string, any>;

    // If farmer is creating a new direct harvest batch
    if (body.action === "create_batch") {
      const newBatch: DirectHarvestBatch = {
        id: `batch-${Date.now()}`,
        farmerId: body.farmerId || "f-user",
        farmerName: body.farmerName || "Farmer",
        farmerVillage: body.farmerVillage || "",
        farmerDistrict: body.farmerDistrict || "",
        farmerPhone: body.farmerPhone || "",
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
          directBatches.unshift(newBatch);
        }
      } else {
        directBatches.unshift(newBatch);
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

    let batch: DirectHarvestBatch | undefined = directBatches.find(b => b.id === batchId);
    if (!batch && supabase) {
      try {
        const { data: r } = await supabase.from("direct_batches").select("*").eq("id", batchId).maybeSingle();
        if (r) {
          batch = {
            id: r.id,
            farmerId: r.farmer_id || "f-user",
            farmerName: r.farmer_name,
            farmerVillage: r.farmer_village || "",
            farmerDistrict: r.farmer_district || "",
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
          };
        }
      } catch {
        // Ignore lookup error
      }
    }
    if (!batch) {
      return NextResponse.json({ error: "Selected harvest batch not found." }, { status: 404 });
    }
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
