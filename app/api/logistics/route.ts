import { NextRequest, NextResponse } from "next/server";
import { requireServerAuth } from "@/lib/server-auth";
import { apiActionSchema, parseJsonBody } from "@/lib/api-schemas";
import { computeWeightDiscrepancy, estimateTransportCost, type ShipmentStatus, type VehicleType } from "@/lib/logistics";

interface Shipment {
  id: string;
  requesterId: string;
  pickupAddress: string;
  deliveryAddress: string;
  distanceKm: number;
  vehicleType: VehicleType;
  requiredCapacityKg: number;
  estimatedCostINR: number;
  pickupWeightKg?: number;
  deliveryWeightKg?: number;
  driverName?: string;
  driverPhone?: string;
  podPhotoUrl?: string;
  status: ShipmentStatus;
  events: { type: string; notes: string; createdAt: string }[];
  createdAt: string;
}

interface TransportQuote {
  id: string;
  shipmentId: string;
  transporterName: string;
  quotedCostINR: number;
  etaHours: number;
  status: "submitted" | "accepted" | "rejected";
}

const shipmentsStore: Shipment[] = [];
const quotesStore: TransportQuote[] = [];

export async function GET() {
  return NextResponse.json({
    shipments: shipmentsStore.map(s => ({
      ...s,
      quotes: quotesStore.filter(q => q.shipmentId === s.id).sort((a, b) => a.quotedCostINR - b.quotedCostINR),
    })),
    updatedAt: new Date().toISOString(),
  });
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

    if (action === "create_shipment") {
      if (!body.pickupAddress || !body.deliveryAddress || !body.requiredCapacityKg) {
        return NextResponse.json({ error: "pickupAddress, deliveryAddress, and requiredCapacityKg required." }, { status: 400 });
      }
      const distanceKm = Math.max(1, Number(body.distanceKm || 50));
      const vehicleType = (body.vehicleType || "mini_truck") as VehicleType;
      const shipment: Shipment = {
        id: `SHP-${Date.now().toString().slice(-6)}`,
        requesterId: String(body.requesterId || "user-guest"),
        pickupAddress: String(body.pickupAddress).trim(),
        deliveryAddress: String(body.deliveryAddress).trim(),
        distanceKm,
        vehicleType,
        requiredCapacityKg: Number(body.requiredCapacityKg),
        estimatedCostINR: estimateTransportCost(distanceKm, vehicleType),
        status: "requested",
        events: [{ type: "requested", notes: "Transport requested.", createdAt: nowIso }],
        createdAt: nowIso,
      };
      shipmentsStore.unshift(shipment);
      return NextResponse.json({ success: true, shipment });
    }

    if (action === "submit_quote") {
      const shipment = shipmentsStore.find(s => s.id === body.shipmentId);
      if (!shipment) return NextResponse.json({ error: "Shipment not found." }, { status: 404 });
      const quote: TransportQuote = {
        id: `TQ-${Date.now().toString().slice(-5)}`,
        shipmentId: shipment.id,
        transporterName: String(body.transporterName || "Verified Transporter"),
        quotedCostINR: Number(body.quotedCostINR),
        etaHours: Number(body.etaHours || 6),
        status: "submitted",
      };
      quotesStore.push(quote);
      shipment.status = "quoted";
      return NextResponse.json({ success: true, quote, shipment });
    }

    if (action === "accept_quote") {
      const quote = quotesStore.find(q => q.id === body.quoteId);
      if (!quote) return NextResponse.json({ error: "Quote not found." }, { status: 404 });
      const shipment = shipmentsStore.find(s => s.id === quote.shipmentId);
      if (!shipment) return NextResponse.json({ error: "Shipment not found." }, { status: 404 });
      quote.status = "accepted";
      shipment.status = "assigned";
      shipment.driverName = String(body.driverName || "Assigned Driver");
      shipment.driverPhone = String(body.driverPhone || "");
      shipment.events.push({ type: "assigned", notes: `Assigned ${quote.transporterName} (₹${quote.quotedCostINR}).`, createdAt: nowIso });
      return NextResponse.json({ success: true, quote, shipment });
    }

    if (action === "record_event") {
      const shipment = shipmentsStore.find(s => s.id === body.shipmentId);
      if (!shipment) return NextResponse.json({ error: "Shipment not found." }, { status: 404 });
      const status = String(body.status || "in_transit") as ShipmentStatus;
      if (body.pickupWeightKg != null) shipment.pickupWeightKg = Number(body.pickupWeightKg);
      if (body.deliveryWeightKg != null) shipment.deliveryWeightKg = Number(body.deliveryWeightKg);
      if (body.podPhotoUrl) shipment.podPhotoUrl = String(body.podPhotoUrl);

      let discrepancy = null;
      if (shipment.pickupWeightKg != null && shipment.deliveryWeightKg != null) {
        discrepancy = computeWeightDiscrepancy(shipment.pickupWeightKg, shipment.deliveryWeightKg);
        shipment.status = discrepancy.hasDiscrepancy ? "discrepancy" : status;
      } else {
        shipment.status = status;
      }
      shipment.events.push({ type: shipment.status, notes: String(body.notes || `Status updated to ${shipment.status}.`), createdAt: nowIso });
      return NextResponse.json({ success: true, shipment, discrepancy });
    }

    return NextResponse.json({ error: "Unknown logistics action." }, { status: 400 });
  } catch (err) {
    console.error("Logistics POST error:", err);
    return NextResponse.json({ error: "Failed to process logistics request." }, { status: 500 });
  }
}
