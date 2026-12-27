"use client";

import { useRouter } from "next/navigation";
import { Droplets, Tractor, Users, Truck, Building2, ArrowRight } from "lucide-react";
import PublicShell from "@/components/PublicShell";
import { useTheme } from "@/lib/context";
import { PJS, MRP, shadow } from "@/lib/ds";

const SERVICES = [
  {
    icon: Droplets,
    title: "Irrigation, Soil & Fertiliser Planner",
    desc: "FAO-56 evapotranspiration schedules, Soil Health Card OCR parsing, and NPK fertiliser calculations with clear assumptions.",
    cta: "Open Irrigation Planner",
    href: "/login",
  },
  {
    icon: Tractor,
    title: "Krishi-Share Equipment Rental",
    desc: "Rent tractors, rotavators, sprayers, harvesters, and agri-drones from verified owners with calendar availability checks.",
    cta: "Browse Equipment",
    href: "/login",
  },
  {
    icon: Users,
    title: "Agronomist Expert Consultation",
    desc: "Escalate uncertain crop issues to verified plant pathologists and receive written treatment plans in your language.",
    cta: "Consult an Expert",
    href: "/login",
  },
  {
    icon: Truck,
    title: "Logistics & Delivery Tracking",
    desc: "Request verified transporters, compare quotes, record pickup/delivery weights, and upload proof of delivery.",
    cta: "Book Transport",
    href: "/login",
  },
  {
    icon: Building2,
    title: "FPO & Group Selling",
    desc: "Aggregate small-farmer harvests by crop and grade into bulk wholesale lots with transparent pro-rata payouts.",
    cta: "Manage FPO Lots",
    href: "/login",
  },
];

export default function ServicesPage() {
  const { d, isDark } = useTheme();
  const router = useRouter();

  return (
    <PublicShell>
      <section style={{ maxWidth: 1160, margin: "0 auto", padding: "64px 24px" }}>
        <p style={{ fontFamily: MRP, fontWeight: 700, fontSize: 12, color: d.primary, letterSpacing: "0.08em", textTransform: "uppercase", margin: "0 0 10px" }}>
          Platform Services
        </p>
        <h1 style={{ fontFamily: PJS, fontWeight: 800, fontSize: "clamp(32px, 4vw, 44px)", color: d.text, margin: "0 0 14px" }}>
          End-to-end farm operations & trade services.
        </h1>
        <p style={{ fontFamily: MRP, fontSize: 16, color: d.textSub, maxWidth: 700, margin: "0 0 40px", lineHeight: 1.65 }}>
          Every operational service connects directly to your farm ledger, verification profile, and marketplace orders.
        </p>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 18 }}>
          {SERVICES.map(s => (
            <div key={s.title} style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 14, padding: 24, boxShadow: shadow(isDark, 1), display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 16 }}>
              <div>
                <div style={{ width: 40, height: 40, borderRadius: 9, background: `${d.primary}15`, display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 14 }}>
                  <s.icon size={19} color={d.primary} />
                </div>
                <h2 style={{ fontFamily: PJS, fontWeight: 700, fontSize: 18, color: d.text, margin: "0 0 8px" }}>{s.title}</h2>
                <p style={{ fontFamily: MRP, fontSize: 13.5, color: d.textSub, lineHeight: 1.6, margin: 0 }}>{s.desc}</p>
              </div>
              <button onClick={() => router.push(s.href)} style={{ alignSelf: "flex-start", display: "inline-flex", alignItems: "center", gap: 6, background: "transparent", border: "none", padding: 0, cursor: "pointer", fontFamily: PJS, fontWeight: 700, fontSize: 13.5, color: d.accent }}>
                {s.cta} <ArrowRight size={14} />
              </button>
            </div>
          ))}
        </div>
      </section>
    </PublicShell>
  );
}
