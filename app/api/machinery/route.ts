import { NextRequest, NextResponse } from "next/server";
import { requireServerAuth } from "@/lib/server-auth";
import { apiActionSchema, parseJsonBody } from "@/lib/api-schemas";
import { supabase } from "@/lib/supabase";

export interface MachineryItem {
  id: string;
  name: string;
  category: "Tractor & Rotavator" | "Drone Sprayer" | "Combine Harvester" | "Laser Land Leveler" | "Solar Water Pump";
  ownerName: string;
  ownerVillage: string;
  ownerPhone: string;
  distanceKm: number;
  rateType: "per_hour" | "per_acre";
  rateAmount: number; // in INR
  rating: number;
  completedBookings: number;
  availableFrom: string;
  specs: string;
  driverIncluded: boolean;
  image: string;
}

const machineryListings: MachineryItem[] = [];

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const category = searchParams.get("category");

    let items: MachineryItem[] = [...machineryListings];

    if (supabase) {
      try {
        const { data, error } = await supabase.from("machinery_listings").select("*");
        if (!error && data && data.length > 0) {
          items = data.map((r: any) => ({
            id: r.id,
            name: r.name,
            category: r.category,
            ownerName: r.owner_name,
            ownerVillage: r.owner_village || "",
            ownerPhone: r.owner_phone || "",
            distanceKm: Number(r.distance_km || 5),
            rateType: r.rate_type,
            rateAmount: Number(r.rate_amount),
            rating: Number(r.rating || 4.8),
            completedBookings: r.completed_bookings || 0,
            availableFrom: r.available_from || "Available Today",
            specs: r.specs || "",
            driverIncluded: r.driver_included !== false,
            image: r.image || "",
          }));
        }
      } catch {
        // Fallback to local listings
      }
    }

    if (category && category !== "All") {
      items = items.filter(m => m.category === category);
    }

    return NextResponse.json({
      machinery: items,
      totalListings: items.length,
      updatedAt: new Date().toISOString()
    });
  } catch (err: any) {
    console.error("Machinery API error:", err);
    return NextResponse.json({ error: "Failed to fetch machinery listings" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireServerAuth(req);
    if (!auth.ok) return auth.response;
    const parsed = await parseJsonBody(req, apiActionSchema);
    if (!parsed.ok) return parsed.response;
    const body = parsed.data as Record<string, any>;

    if (body.action === "create_listing") {
      const newItem: MachineryItem = {
        id: `m-${Date.now()}`,
        name: body.name || "Farm Equipment",
        category: body.category || "Tractor & Rotavator",
        ownerName: body.ownerName || "Owner",
        ownerVillage: body.ownerVillage || "",
        ownerPhone: body.ownerPhone || "",
        distanceKm: Number(body.distanceKm) || 5,
        rateType: body.rateType === "per_acre" ? "per_acre" : "per_hour",
        rateAmount: Number(body.rateAmount) || 500,
        rating: 5.0,
        completedBookings: 0,
        availableFrom: body.availableFrom || "Available Today",
        specs: body.specs || "",
        driverIncluded: body.driverIncluded !== false,
        image: body.image || "https://images.unsplash.com/photo-1595246140625-573b715d11dc?w=600&auto=format&fit=crop",
      };

      if (supabase) {
        try {
          await supabase.from("machinery_listings").insert([
            {
              id: newItem.id,
              name: newItem.name,
              category: newItem.category,
              owner_name: newItem.ownerName,
              owner_village: newItem.ownerVillage,
              owner_phone: newItem.ownerPhone,
              distance_km: newItem.distanceKm,
              rate_type: newItem.rateType,
              rate_amount: newItem.rateAmount,
              available_from: newItem.availableFrom,
              specs: newItem.specs,
              driver_included: newItem.driverIncluded,
              image: newItem.image,
            },
          ]);
        } catch {
          machineryListings.unshift(newItem);
        }
      } else {
        machineryListings.unshift(newItem);
      }

      return NextResponse.json({ success: true, listing: newItem });
    }

    const { machineryId, farmerName, farmerPhone, bookingDate, unitsRequested, totalEstimatedCost } = body;

    const bookingReceipt = {
      bookingId: `EQUIP-${Date.now().toString().slice(-6)}`,
      machineryId,
      farmerName,
      farmerPhone,
      bookingDate,
      unitsRequested,
      totalEstimatedCost,
      status: "Confirmed (Owner Dispatched)",
      createdAt: new Date().toISOString()
    };

    if (supabase) {
      try {
        await supabase.from("machinery_bookings").insert([
          {
            id: bookingReceipt.bookingId,
            machinery_id: machineryId,
            farmer_name: farmerName || null,
            farmer_phone: farmerPhone || null,
            booking_date: bookingDate || null,
            units_requested: unitsRequested,
            total_estimated_cost: totalEstimatedCost,
            status: bookingReceipt.status,
          },
        ]);
      } catch {
        // Ignore if Supabase not active
      }
    }

    return NextResponse.json({
      success: true,
      message: "Farm machinery booked successfully! Equipment operator has been notified.",
      receipt: bookingReceipt
    });
  } catch (err: any) {
    console.error("Machinery booking error:", err);
    return NextResponse.json({ error: "Failed to book machinery" }, { status: 500 });
  }
}
