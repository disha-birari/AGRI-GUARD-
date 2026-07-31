import { NextRequest, NextResponse } from "next/server";
import { requireServerAuth } from "@/lib/server-auth";
import { apiActionSchema, parseJsonBody } from "@/lib/api-schemas";
import {
  calculateRentalTotal,
  hasDateOverlap,
  type EquipmentItem,
  type RentalBooking,
  type RentalReview,
} from "@/lib/equipment-rental";

const equipmentStore: EquipmentItem[] = [];
const bookingsStore: RentalBooking[] = [];
const reviewsStore: RentalReview[] = [];

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const category = searchParams.get("category");
    const equipment = category ? equipmentStore.filter(e => e.category === category) : equipmentStore;
    return NextResponse.json({
      equipment,
      bookings: bookingsStore,
      reviews: reviewsStore,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error("Rentals GET error:", err);
    return NextResponse.json({ error: "Failed to load equipment rentals." }, { status: 500 });
  }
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

    if (action === "list_equipment") {
      if (!body.name || !body.rateINR || Number(body.rateINR) <= 0) {
        return NextResponse.json({ error: "name and positive rateINR are required." }, { status: 400 });
      }
      const item: EquipmentItem = {
        id: `eq-${Date.now()}`,
        ownerId: String(body.ownerId || "owner-guest"),
        ownerName: String(body.ownerName || "Equipment Owner"),
        ownerVerified: Boolean(body.ownerVerified),
        name: String(body.name).trim(),
        category: body.category || "tractor",
        rateType: body.rateType || "hourly",
        rateINR: Number(body.rateINR),
        locationLabel: String(body.locationLabel || "District Hub"),
        serviceRadiusKm: Math.max(1, Number(body.serviceRadiusKm || 25)),
        active: true,
      };
      equipmentStore.unshift(item);
      return NextResponse.json({ success: true, equipment: item });
    }

    if (action === "request_booking") {
      const eq = equipmentStore.find(e => e.id === body.equipmentId);
      if (!eq) return NextResponse.json({ error: "Equipment not found." }, { status: 404 });
      const { startDate, endDate, units } = body;
      if (!startDate || !endDate || !units) {
        return NextResponse.json({ error: "startDate, endDate, and units are required." }, { status: 400 });
      }

      const conflict = bookingsStore.find(
        b =>
          b.equipmentId === eq.id &&
          ["accepted", "confirmed", "dispatched"].includes(b.status) &&
          hasDateOverlap(startDate, endDate, b.startDate, b.endDate)
      );
      if (conflict) {
        return NextResponse.json(
          { error: `Equipment unavailable from ${conflict.startDate} to ${conflict.endDate}.` },
          { status: 409 }
        );
      }

      const booking: RentalBooking = {
        id: `RB-${Date.now().toString().slice(-6)}`,
        equipmentId: eq.id,
        renterId: String(body.renterId || "renter-guest"),
        ownerId: eq.ownerId,
        startDate: String(startDate),
        endDate: String(endDate),
        units: Number(units),
        totalINR: calculateRentalTotal(eq.rateINR, Number(units)),
        paymentStatus: "pending",
        status: "requested",
        createdAt: nowIso,
      };
      bookingsStore.unshift(booking);
      return NextResponse.json({ success: true, booking });
    }

    if (action === "owner_accept" || action === "update_status") {
      const booking = bookingsStore.find(b => b.id === body.bookingId);
      if (!booking) return NextResponse.json({ error: "Booking not found." }, { status: 404 });
      if (action === "owner_accept") {
        booking.status = "accepted";
      } else if (["confirmed", "dispatched", "returned", "cancelled"].includes(body.status)) {
        booking.status = body.status;
      } else {
        return NextResponse.json({ error: "Invalid rental status." }, { status: 400 });
      }
      return NextResponse.json({ success: true, booking });
    }

    if (action === "raise_damage_dispute") {
      const booking = bookingsStore.find(b => b.id === body.bookingId);
      if (!booking) return NextResponse.json({ error: "Booking not found." }, { status: 404 });
      booking.status = "disputed";
      booking.damageNotes = String(body.damageNotes || "Damage reported.");
      return NextResponse.json({ success: true, booking });
    }

    if (action === "submit_review") {
      const booking = bookingsStore.find(b => b.id === body.bookingId);
      if (!booking) return NextResponse.json({ error: "Booking not found." }, { status: 404 });
      const rating = Number(body.rating);
      if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
        return NextResponse.json({ error: "Rating must be between 1 and 5." }, { status: 400 });
      }
      const review: RentalReview = {
        id: `rv-${Date.now()}`,
        bookingId: booking.id,
        reviewerId: String(body.reviewerId || booking.renterId),
        rating: Math.round(rating),
        comment: String(body.comment || "").trim(),
        createdAt: nowIso,
      };
      reviewsStore.unshift(review);
      return NextResponse.json({ success: true, review });
    }

    return NextResponse.json({ error: "Unknown rental action." }, { status: 400 });
  } catch (err) {
    console.error("Rentals POST error:", err);
    return NextResponse.json({ error: "Failed to process rental action." }, { status: 500 });
  }
}
